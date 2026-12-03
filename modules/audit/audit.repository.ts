import { ObjectId, type Document, type Sort } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import { parseUserAgentSummary } from "./audit.privacy";
import type {
  AuditActivityPoint,
  AuditDistributionItem,
  AuditLogEntity,
  AuditQueryParams,
  AuditSortOption,
  AuditStats,
} from "./audit.types";

const COLLECTION = "audit_logs";

function resolveSafeTimeZone(tz?: string): string {
  const candidate =
    tz?.trim() || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  try {
    Intl.DateTimeFormat("en-US", { timeZone: candidate });
    return candidate;
  } catch {
    return "UTC";
  }
}

function formatDateKeyInTz(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function mapDoc(doc: Document): AuditLogEntity {
  const userAgent =
    typeof doc.userAgent === "string" ? doc.userAgent : undefined;
  const actor = (doc.actor ?? {}) as AuditLogEntity["actor"];
  const actorType =
    actor.type ??
    (actor.userId
      ? "authenticated"
      : doc.category === "security" && !actor.emailMasked
        ? "system"
        : "anonymous");

  return {
    id: doc._id.toString(),
    timestamp: String(doc.timestamp ?? new Date().toISOString()),
    category: doc.category ?? "security",
    action: doc.action ?? "unknown",
    method: doc.method ?? "GET",
    path: doc.path ?? "",
    statusCode: Number(doc.statusCode ?? 200),
    outcome: doc.outcome ?? "success",
    actor: {
      ...actor,
      type: actorType,
    },
    target: doc.target,
    requestId: typeof doc.requestId === "string" ? doc.requestId : undefined,
    ipMasked: doc.ipMasked,
    userAgent,
    clientInfo: doc.clientInfo ?? parseUserAgentSummary(userAgent),
    securityContext: doc.securityContext,
    durationMs: Number(doc.durationMs ?? 0),
    errorCode: doc.errorCode,
    requestMeta: doc.requestMeta,
    responseMeta: doc.responseMeta,
    metadata: doc.metadata,
  };
}

function getSortSpec(sort?: AuditSortOption): Sort {
  switch (sort) {
    case "oldest":
      return { timestamp: 1 };
    case "slowest":
      return { durationMs: -1, timestamp: -1 };
    case "newest":
    default:
      return { timestamp: -1 };
  }
}

export class AuditRepository {
  async insert(
    entry: Omit<AuditLogEntity, "id"> & { createdAtDate: Date }
  ): Promise<void> {
    const db = await getDb();
    await db.collection(COLLECTION).insertOne(entry);
  }

  async findById(id: string): Promise<AuditLogEntity | null> {
    if (!ObjectId.isValid(id)) return null;
    const db = await getDb();
    const doc = await db
      .collection(COLLECTION)
      .findOne({ _id: new ObjectId(id) });
    return doc ? mapDoc(doc) : null;
  }

  async findPaginated(params: AuditQueryParams): Promise<{
    items: AuditLogEntity[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const db = await getDb();
    const page = Math.max(1, Math.floor(params.page ?? 1));
    const limit = Math.min(100, Math.max(1, Math.floor(params.limit ?? 20)));

    const filter: Record<string, unknown> = {};
    if (params.category) filter.category = params.category;
    if (params.outcome) filter.outcome = params.outcome;
    if (params.search) {
      filter.$or = [
        { action: { $regex: params.search, $options: "i" } },
        { path: { $regex: params.search, $options: "i" } },
        { "actor.userId": { $regex: params.search, $options: "i" } },
        { "target.resourceId": { $regex: params.search, $options: "i" } },
        { errorCode: { $regex: params.search, $options: "i" } },
      ];
    }

    const col = db.collection(COLLECTION);
    const hasFilter = Object.keys(filter).length > 0;
    const [total, docs] = await Promise.all([
      hasFilter ? col.countDocuments(filter) : col.estimatedDocumentCount(),
      col
        .find(filter)
        .sort(getSortSpec(params.sort))
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items: docs.map(mapDoc),
      total,
      page,
      limit,
      totalPages,
    };
  }

  async getStats(timeZone?: string): Promise<AuditStats> {
    const db = await getDb();
    const col = db.collection(COLLECTION);
    const safeTz = resolveSafeTimeZone(timeZone);
    const sevenDaysAgo = new Date(
      Date.now() - 8 * 24 * 60 * 60 * 1000
    ).toISOString();

    const [
      totalEvents,
      successCount,
      deniedCount,
      errorCount,
      activityRaw,
      distributionRaw,
    ] = await Promise.all([
      col.estimatedDocumentCount(),
      col.countDocuments({ outcome: "success" }),
      col.countDocuments({ outcome: "denied" }),
      col.countDocuments({ outcome: "error" }),
      col
        .aggregate<{ _id: string; count: number }>([
          { $match: { timestamp: { $gte: sevenDaysAgo } } },
          {
            $group: {
              _id: {
                $dateToString: {
                  format: "%Y-%m-%d",
                  date: { $dateFromString: { dateString: "$timestamp" } },
                  timezone: safeTz,
                },
              },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ])
        .toArray(),
      col
        .aggregate<{ _id: string; count: number; category: string }>([
          {
            $group: {
              _id: "$action",
              count: { $sum: 1 },
              category: { $first: "$category" },
            },
          },
          { $sort: { count: -1 } },
          { $limit: 5 },
        ])
        .toArray(),
    ]);

    const countsByDay = new Map(activityRaw.map((pt) => [pt._id, pt.count]));
    const activityOverTime: AuditActivityPoint[] = [];
    const nowMs = Date.now();
    for (let offset = 6; offset >= 0; offset--) {
      const dayDate = new Date(nowMs - offset * 24 * 60 * 60 * 1000);
      const dayKey = formatDateKeyInTz(dayDate, safeTz);
      const labelDate = new Date(`${dayKey}T00:00:00Z`);
      const label = Number.isNaN(labelDate.getTime())
        ? dayKey
        : labelDate.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            timeZone: "UTC",
          });
      activityOverTime.push({
        label,
        value: countsByDay.get(dayKey) ?? 0,
      });
    }

    const eventDistribution: AuditDistributionItem[] = distributionRaw.map(
      (item) => ({
        name: item._id || "unknown",
        value: item.count,
        subtitle: item.category,
      })
    );

    return {
      totalEvents,
      successCount,
      deniedCount,
      errorCount,
      activityOverTime,
      eventDistribution,
    };
  }
}

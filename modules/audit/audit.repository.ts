import type { Document, Sort } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import type {
  AuditActivityPoint,
  AuditDistributionItem,
  AuditLogEntity,
  AuditQueryParams,
  AuditSortOption,
  AuditStats,
} from "./audit.types";

const COLLECTION = "audit_logs";

function mapDoc(doc: Document): AuditLogEntity {
  return {
    id: doc._id.toString(),
    timestamp: String(doc.timestamp ?? new Date().toISOString()),
    category: doc.category ?? "security",
    action: doc.action ?? "unknown",
    method: doc.method ?? "GET",
    path: doc.path ?? "",
    statusCode: Number(doc.statusCode ?? 200),
    outcome: doc.outcome ?? "success",
    actor: doc.actor ?? {},
    target: doc.target,
    ipMasked: doc.ipMasked,
    userAgent: doc.userAgent,
    durationMs: Number(doc.durationMs ?? 0),
    errorCode: doc.errorCode,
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

  async getStats(): Promise<AuditStats> {
    const db = await getDb();
    const col = db.collection(COLLECTION);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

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
              _id: { $substr: ["$timestamp", 0, 10] }, // YYYY-MM-DD
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          { $limit: 7 },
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

    const activityOverTime: AuditActivityPoint[] = activityRaw.map((pt) => {
      const dateObj = new Date(`${pt._id}T00:00:00Z`);
      const label = Number.isNaN(dateObj.getTime())
        ? pt._id
        : dateObj.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            timeZone: "UTC",
          });
      return {
        label,
        value: pt.count,
      };
    });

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

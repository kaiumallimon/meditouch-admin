import type { Document } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import type {
  AuditLogEntity,
  AuditQueryParams,
  PaginatedAuditResult,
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

export class AuditRepository {
  async insert(
    entry: Omit<AuditLogEntity, "id"> & { createdAtDate: Date }
  ): Promise<void> {
    const db = await getDb();
    await db.collection(COLLECTION).insertOne(entry);
  }

  async findPaginated(params: AuditQueryParams): Promise<PaginatedAuditResult> {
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
        .sort({ timestamp: -1 })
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
}

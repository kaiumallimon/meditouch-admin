import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

export const GET = withAudit(
  { category: "operations", action: "emergency.list_mine", resourceType: "emergency" },
  async (req: NextRequest) => {
    try {
      const actor = await requireRole(req.headers, ROLES.USER);
      const db = await getDb();

      const docs = await db
        .collection("emergencies")
        .find({ userId: actor.userId })
        .sort({ requestTime: -1 })
        .limit(50)
        .toArray();

      const emergencies = docs.map((doc) => ({
        id: doc._id.toString(),
        userId: doc.userId ?? "",
        service: doc.service ?? "Emergency Assistance",
        note: doc.note ?? "",
        status: doc.status === "done" ? "done" : "pending",
        userPhone: doc.userPhone ?? "",
        location: {
          lat: Number(doc.location?.lat ?? 23.8103),
          lng: Number(doc.location?.lng ?? 90.4125),
          address: doc.location?.address ?? "",
        },
        requestTime: doc.requestTime ?? doc.createdAt ?? new Date().toISOString(),
      }));

      return ok({ emergencies });
    } catch (error) {
      return fail(error);
    }
  }
);

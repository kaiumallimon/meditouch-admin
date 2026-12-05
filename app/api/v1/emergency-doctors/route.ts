import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

export const GET = withAudit(
  {
    category: "operations",
    action: "emergency_doctors.list",
    resourceType: "emergency_doctor",
  },
  async (req: NextRequest) => {
    try {
      await requireAnyRole(req.headers, [ROLES.USER, ROLES.DOCTOR, ROLES.ADMIN]);
      const search = req.nextUrl.searchParams.get("search")?.trim() ?? "";
      const district = req.nextUrl.searchParams.get("district")?.trim() ?? "";

      const query: Record<string, unknown> = {};
      if (search) {
        query.$or = [
          { name: { $regex: search, $options: "i" } },
          { specialization: { $regex: search, $options: "i" } },
          { hospital: { $regex: search, $options: "i" } },
          { district: { $regex: search, $options: "i" } },
        ];
      }
      if (district) {
        query.district = { $regex: district, $options: "i" };
      }

      const db = await getDb();
      const docs = await db
        .collection("emergency_doctors")
        .find(query)
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();

      const doctors = docs.map((doc) => ({
        id: doc._id.toString(),
        name: doc.name ?? "",
        email: doc.email ?? "",
        phone: doc.phone ?? "",
        specialization: doc.specialization ?? "",
        hospital: doc.hospital ?? "",
        district: doc.district ?? "",
        gender: doc.gender ?? "Other",
        image: doc.image ?? "",
      }));

      return ok({ doctors });
    } catch (error) {
      return fail(error);
    }
  }
);

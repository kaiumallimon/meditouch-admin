import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

export const GET = withAudit(
  { category: "operations", action: "nurses.list_public", resourceType: "nurse" },
  async (req: NextRequest) => {
    try {
      await requireAnyRole(req.headers, [ROLES.USER, ROLES.DOCTOR, ROLES.ADMIN]);
      const search = req.nextUrl.searchParams.get("search")?.trim() ?? "";
      const district = req.nextUrl.searchParams.get("district")?.trim() ?? "";
      const gender = req.nextUrl.searchParams.get("gender")?.trim() ?? "";

      const query: Record<string, unknown> = { status: "active" };
      if (search) {
        query.$or = [
          { name: { $regex: search, $options: "i" } },
          { district: { $regex: search, $options: "i" } },
          { "degrees.degree": { $regex: search, $options: "i" } },
        ];
      }
      if (district) {
        query.district = { $regex: district, $options: "i" };
      }
      if (gender) {
        query.gender = gender;
      }

      const db = await getDb();
      const docs = await db
        .collection("nurses")
        .find(query)
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();

      const nurses = docs.map((doc) => ({
        id: doc._id.toString(),
        name: doc.name ?? "",
        email: doc.email ?? "",
        phone: doc.phone ?? "",
        district: doc.district ?? "",
        charge: Number(doc.charge ?? 0),
        gender: doc.gender ?? "Other",
        image: doc.image ?? "",
        degrees: Array.isArray(doc.degrees) ? doc.degrees : [],
        status: doc.status ?? "active",
      }));

      const districts = Array.from(
        new Set(nurses.map((n) => n.district).filter(Boolean))
      ).sort();

      return ok({ nurses, districts });
    } catch (error) {
      return fail(error);
    }
  }
);

import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

export const GET = withAudit(
  { category: "operations", action: "health_tips.list", resourceType: "health_tip" },
  async (req: NextRequest) => {
    try {
      await requireAnyRole(req.headers, [ROLES.USER, ROLES.DOCTOR, ROLES.ADMIN]);
      const category = req.nextUrl.searchParams.get("category")?.trim() ?? "";
      const search = req.nextUrl.searchParams.get("search")?.trim() ?? "";

      const query: Record<string, unknown> = {};
      if (category && category !== "All") {
        query.category = category;
      }
      if (search) {
        query.$or = [
          { title: { $regex: search, $options: "i" } },
          { body: { $regex: search, $options: "i" } },
          { authorName: { $regex: search, $options: "i" } },
        ];
      }

      const db = await getDb();
      const docs = await db
        .collection("health_tips")
        .find(query)
        .sort({ createdAt: -1 })
        .limit(50)
        .toArray();

      const tips = docs.map((doc) => ({
        id: doc._id.toString(),
        title: doc.title ?? "",
        category: doc.category ?? "Wellness",
        body: doc.body ?? "",
        imageUrl: doc.imageUrl ?? "",
        authorId: doc.authorId ?? "",
        authorName: doc.authorName ?? "MediTouch Doctor",
        authorSpecialization: doc.authorSpecialization ?? "",
        createdAt: doc.createdAt ?? new Date().toISOString(),
      }));

      return ok({ tips });
    } catch (error) {
      return fail(error);
    }
  }
);

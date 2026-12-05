import { ObjectId } from "mongodb";
import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { AppError, fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  phone: z.string().trim().max(30).optional().default(""),
});

export const GET = withAudit(
  { category: "user", action: "user.profile.read", resourceType: "user" },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      return ok({ profile: user, panel: "flutter_user" });
    } catch (error) {
      return fail(error);
    }
  }
);

export const PATCH = withAudit(
  { category: "user", action: "user.profile.update", resourceType: "user" },
  async (req: NextRequest) => {
    try {
      const actor = await requireRole(req.headers, ROLES.USER);
      const body = await req.json();
      const input = updateProfileSchema.parse(body);

      if (!ObjectId.isValid(actor.userId)) {
        throw new AppError(400, "Invalid user id", "INVALID_ID");
      }

      const db = await getDb();
      await db.collection("user").updateOne(
        { _id: new ObjectId(actor.userId) },
        {
          $set: {
            name: input.name,
            phone: input.phone,
            updatedAt: new Date(),
          },
        }
      );

      return ok({
        profile: {
          ...actor,
          name: input.name,
          phone: input.phone,
        },
      });
    } catch (error) {
      return fail(error);
    }
  }
);

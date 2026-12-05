import { ObjectId } from "mongodb";
import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { AppError, fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

const createMemberSchema = z.object({
  name: z.string().trim().min(2).max(100),
  relation: z.string().trim().min(2).max(50),
  age: z.number().int().min(0).max(120),
  gender: z.enum(["Male", "Female", "Other"]).default("Other"),
  bloodGroup: z.string().trim().max(10).optional().default(""),
});

export const GET = withAudit(
  { category: "user", action: "user.family_members.list", resourceType: "family_member" },
  async (req: NextRequest) => {
    try {
      const actor = await requireRole(req.headers, ROLES.USER);
      const db = await getDb();

      const docs = await db
        .collection("family_members")
        .find({ userId: actor.userId })
        .sort({ createdAt: -1 })
        .toArray();

      const members = docs.map((doc) => ({
        id: doc._id.toString(),
        name: doc.name ?? "",
        relation: doc.relation ?? "",
        age: Number(doc.age ?? 0),
        gender: doc.gender ?? "Other",
        bloodGroup: doc.bloodGroup ?? "",
        createdAt: doc.createdAt ?? new Date().toISOString(),
      }));

      return ok({ members });
    } catch (error) {
      return fail(error);
    }
  }
);

export const POST = withAudit(
  { category: "user", action: "user.family_members.create", resourceType: "family_member" },
  async (req: NextRequest) => {
    try {
      const actor = await requireRole(req.headers, ROLES.USER);
      const body = await req.json();
      const input = createMemberSchema.parse(body);

      const db = await getDb();
      const now = new Date().toISOString();
      const doc = {
        userId: actor.userId,
        name: input.name,
        relation: input.relation,
        age: input.age,
        gender: input.gender,
        bloodGroup: input.bloodGroup,
        createdAt: now,
        updatedAt: now,
      };

      const res = await db.collection("family_members").insertOne(doc);

      return ok(
        {
          member: {
            id: res.insertedId.toString(),
            ...doc,
          },
        },
        201
      );
    } catch (error) {
      return fail(error);
    }
  }
);

export const DELETE = withAudit(
  { category: "user", action: "user.family_members.delete", resourceType: "family_member" },
  async (req: NextRequest) => {
    try {
      const actor = await requireRole(req.headers, ROLES.USER);
      const id = req.nextUrl.searchParams.get("id") ?? "";
      if (!ObjectId.isValid(id)) {
        throw new AppError(400, "Invalid member ID", "INVALID_ID");
      }

      const db = await getDb();
      const res = await db.collection("family_members").deleteOne({
        _id: new ObjectId(id),
        userId: actor.userId,
      });

      if (res.deletedCount === 0) {
        throw new AppError(404, "Family member not found", "NOT_FOUND");
      }

      return ok({ deleted: true });
    } catch (error) {
      return fail(error);
    }
  }
);

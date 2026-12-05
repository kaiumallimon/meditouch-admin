import { ObjectId } from "mongodb";
import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { AppError, fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

const createCommentSchema = z.object({
  text: z.string().trim().min(1).max(1000),
});

export const POST = withAudit(
  { category: "operations", action: "community.posts.comment", resourceType: "community_post" },
  async (
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
  ) => {
    try {
      const actor = await requireAnyRole(req.headers, [ROLES.USER, ROLES.DOCTOR, ROLES.ADMIN]);
      const { id } = await context.params;
      if (!ObjectId.isValid(id)) {
        throw new AppError(400, "Invalid post ID", "INVALID_ID");
      }

      const body = await req.json();
      const input = createCommentSchema.parse(body);

      const db = await getDb();
      const userDoc = ObjectId.isValid(actor.userId)
        ? await db.collection("user").findOne({ _id: new ObjectId(actor.userId) })
        : null;

      const comment = {
        id: new ObjectId().toString(),
        authorId: actor.userId,
        authorName: userDoc?.name ?? actor.name ?? "Member",
        authorRole: actor.role ?? "user",
        text: input.text,
        createdAt: new Date().toISOString(),
      };

      const res = await db.collection("community_posts").updateOne(
        { _id: new ObjectId(id) },
        { $push: { comments: comment } as never }
      );

      if (res.matchedCount === 0) {
        throw new AppError(404, "Post not found", "POST_NOT_FOUND");
      }

      return ok({ comment }, 201);
    } catch (error) {
      return fail(error);
    }
  }
);

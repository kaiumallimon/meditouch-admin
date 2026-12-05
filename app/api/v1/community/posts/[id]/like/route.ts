import { ObjectId } from "mongodb";
import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { AppError, fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

export const POST = withAudit(
  { category: "operations", action: "community.posts.toggle_like", resourceType: "community_post" },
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

      const db = await getDb();
      const col = db.collection("community_posts");
      const post = await col.findOne({ _id: new ObjectId(id) });
      if (!post) {
        throw new AppError(404, "Post not found", "POST_NOT_FOUND");
      }

      const likes = Array.isArray(post.likes) ? (post.likes as string[]) : [];
      const alreadyLiked = likes.includes(actor.userId);

      await col.updateOne(
        { _id: new ObjectId(id) },
        alreadyLiked
          ? { $pull: { likes: actor.userId } as never }
          : { $addToSet: { likes: actor.userId } }
      );

      return ok({
        isLiked: !alreadyLiked,
        likesCount: alreadyLiked ? Math.max(0, likes.length - 1) : likes.length + 1,
      });
    } catch (error) {
      return fail(error);
    }
  }
);

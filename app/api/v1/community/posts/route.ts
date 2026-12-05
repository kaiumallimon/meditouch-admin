import { ObjectId } from "mongodb";
import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

const createPostSchema = z.object({
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(5).max(3000),
  category: z.string().trim().min(2).max(60).default("General"),
});

export const GET = withAudit(
  { category: "operations", action: "community.posts.list", resourceType: "community_post" },
  async (req: NextRequest) => {
    try {
      const actor = await requireAnyRole(req.headers, [ROLES.USER, ROLES.DOCTOR, ROLES.ADMIN]);
      const db = await getDb();

      const docs = await db
        .collection("community_posts")
        .find({})
        .sort({ createdAt: -1 })
        .limit(50)
        .toArray();

      const posts = docs.map((doc) => {
        const likes = Array.isArray(doc.likes) ? (doc.likes as string[]) : [];
        const comments = Array.isArray(doc.comments) ? doc.comments : [];
        return {
          id: doc._id.toString(),
          authorId: doc.authorId ?? "",
          authorName: doc.authorName ?? "Member",
          authorRole: doc.authorRole ?? "user",
          title: doc.title ?? "",
          body: doc.body ?? "",
          category: doc.category ?? "General",
          likesCount: likes.length,
          isLiked: likes.includes(actor.userId),
          commentsCount: comments.length,
          comments: comments.slice(-10),
          createdAt: doc.createdAt ?? new Date().toISOString(),
        };
      });

      return ok({ posts });
    } catch (error) {
      return fail(error);
    }
  }
);

export const POST = withAudit(
  { category: "operations", action: "community.posts.create", resourceType: "community_post" },
  async (req: NextRequest) => {
    try {
      const actor = await requireAnyRole(req.headers, [ROLES.USER, ROLES.DOCTOR, ROLES.ADMIN]);
      const body = await req.json();
      const input = createPostSchema.parse(body);

      const db = await getDb();
      const userDoc = ObjectId.isValid(actor.userId)
        ? await db.collection("user").findOne({ _id: new ObjectId(actor.userId) })
        : null;

      const now = new Date().toISOString();
      const doc = {
        authorId: actor.userId,
        authorName: userDoc?.name ?? actor.name ?? "Member",
        authorRole: actor.role ?? "user",
        title: input.title,
        body: input.body,
        category: input.category,
        likes: [] as string[],
        comments: [] as Array<Record<string, unknown>>,
        createdAt: now,
        updatedAt: now,
      };

      const res = await db.collection("community_posts").insertOne(doc);

      return ok(
        {
          post: {
            id: res.insertedId.toString(),
            authorId: doc.authorId,
            authorName: doc.authorName,
            authorRole: doc.authorRole,
            title: doc.title,
            body: doc.body,
            category: doc.category,
            likesCount: 0,
            isLiked: false,
            commentsCount: 0,
            comments: [],
            createdAt: doc.createdAt,
          },
        },
        201
      );
    } catch (error) {
      return fail(error);
    }
  }
);

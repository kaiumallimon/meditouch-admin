import { ObjectId } from "mongodb";
import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

const createTipSchema = z.object({
  title: z.string().trim().min(3).max(160),
  category: z.string().trim().min(2).max(60).default("Wellness"),
  body: z.string().trim().min(10).max(4000),
  imageUrl: z.string().trim().max(500).optional().default(""),
});

export const POST = withAudit(
  { category: "doctor", action: "doctor.health_tip.create", resourceType: "health_tip" },
  async (req: NextRequest) => {
    try {
      const actor = await requireAnyRole(req.headers, [ROLES.DOCTOR, ROLES.ADMIN]);
      const body = await req.json();
      const input = createTipSchema.parse(body);

      const db = await getDb();
      const [userDoc, doctorDoc] = await Promise.all([
        ObjectId.isValid(actor.userId)
          ? db.collection("user").findOne({ _id: new ObjectId(actor.userId) })
          : null,
        db.collection("doctors").findOne({ userId: actor.userId }),
      ]);

      const now = new Date().toISOString();
      const doc = {
        title: input.title,
        category: input.category,
        body: input.body,
        imageUrl: input.imageUrl,
        authorId: actor.userId,
        authorName: doctorDoc?.name ?? userDoc?.name ?? actor.name ?? "Doctor",
        authorSpecialization: doctorDoc?.specialization ?? "Specialist",
        createdAt: now,
        updatedAt: now,
      };

      const res = await db.collection("health_tips").insertOne(doc);

      return ok(
        {
          tip: {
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

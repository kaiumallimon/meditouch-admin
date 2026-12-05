import { ObjectId } from "mongodb";
import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { AppError, fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  review: z.string().trim().max(600).optional().default(""),
});

export const POST = withAudit(
  { category: "doctor", action: "appointment.review.create", resourceType: "doctor_review" },
  async (
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
  ) => {
    try {
      const actor = await requireRole(req.headers, ROLES.USER);
      const { id } = await context.params;
      if (!ObjectId.isValid(id)) {
        throw new AppError(400, "Invalid appointment ID", "INVALID_ID");
      }

      const body = await req.json();
      const input = createReviewSchema.parse(body);

      const db = await getDb();
      const appointment = await db
        .collection("appointments")
        .findOne({ _id: new ObjectId(id) });
      if (!appointment) {
        throw new AppError(404, "Appointment not found", "APPOINTMENT_NOT_FOUND");
      }
      if (appointment.userId !== actor.userId) {
        throw new AppError(403, "Forbidden", "FORBIDDEN");
      }

      const doctorId = String(appointment.doctorId ?? "");
      if (!doctorId) {
        throw new AppError(400, "Appointment has no doctor", "INVALID_APPOINTMENT");
      }

      const userDoc = ObjectId.isValid(actor.userId)
        ? await db.collection("user").findOne({ _id: new ObjectId(actor.userId) })
        : null;

      const now = new Date().toISOString();
      await db.collection("doctor_reviews").updateOne(
        { appointmentId: id },
        {
          $set: {
            appointmentId: id,
            doctorId,
            userId: actor.userId,
            patientName: userDoc?.name ?? actor.name ?? "Patient",
            patientImage: userDoc?.image ?? "",
            rating: input.rating,
            review: input.review,
            updatedAt: now,
          },
          $setOnInsert: {
            createdAt: now,
          },
        },
        { upsert: true }
      );

      // Recompute aggregate rating for doctor
      const agg = await db
        .collection("doctor_reviews")
        .aggregate<{ _id: string; avgRating: number; reviewCount: number }>([
          { $match: { doctorId } },
          {
            $group: {
              _id: "$doctorId",
              avgRating: { $avg: "$rating" },
              reviewCount: { $sum: 1 },
            },
          },
        ])
        .toArray();

      const avgRating = agg[0] ? Number(agg[0].avgRating.toFixed(1)) : input.rating;
      const reviewCount = agg[0] ? agg[0].reviewCount : 1;

      if (ObjectId.isValid(doctorId)) {
        await db.collection("doctors").updateOne(
          { _id: new ObjectId(doctorId) },
          { $set: { avgRating, reviewCount, updatedAt: now } }
        );
      }

      return ok({
        review: {
          appointmentId: id,
          doctorId,
          rating: input.rating,
          review: input.review,
        },
        avgRating,
        reviewCount,
      });
    } catch (error) {
      return fail(error);
    }
  }
);

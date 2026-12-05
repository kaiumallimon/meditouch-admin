import { ObjectId } from "mongodb";
import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

export const GET = withAudit(
  { category: "doctor", action: "doctor.reviews.list", resourceType: "doctor_review" },
  async (
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
  ) => {
    try {
      await requireAnyRole(req.headers, [ROLES.USER, ROLES.DOCTOR, ROLES.ADMIN]);
      const { id } = await context.params;
      const db = await getDb();

      const [docs, doctor] = await Promise.all([
        db
          .collection("doctor_reviews")
          .find({ doctorId: id })
          .sort({ updatedAt: -1 })
          .limit(30)
          .toArray(),
        ObjectId.isValid(id)
          ? db.collection("doctors").findOne({ _id: new ObjectId(id) })
          : null,
      ]);

      const reviews = docs.map((doc) => ({
        id: doc._id.toString(),
        appointmentId: doc.appointmentId ?? "",
        patientName: doc.patientName ?? "Patient",
        patientImage: doc.patientImage ?? "",
        rating: Number(doc.rating ?? 5),
        review: doc.review ?? "",
        createdAt: doc.updatedAt ?? doc.createdAt ?? new Date().toISOString(),
      }));

      return ok({
        avgRating: Number(doctor?.avgRating ?? 0),
        reviewCount: Number(doctor?.reviewCount ?? reviews.length),
        reviews,
      });
    } catch (error) {
      return fail(error);
    }
  }
);

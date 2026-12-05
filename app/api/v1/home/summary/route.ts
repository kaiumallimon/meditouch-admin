import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

export const GET = withAudit(
  { category: "operations", action: "home.summary.read", resourceType: "user" },
  async (req: NextRequest) => {
    try {
      const actor = await requireAnyRole(req.headers, [ROLES.USER]);
      const db = await getDb();

      const [nextAppt, latestRx, topDocs, featuredMeds] = await Promise.all([
        db
          .collection("appointments")
          .find({
            patientUserId: actor.userId,
            status: { $in: ["pending", "in_progress"] },
          })
          .sort({ date: 1, serialNumber: 1 })
          .limit(1)
          .next(),
        db
          .collection("prescriptions")
          .find({ patientUserId: actor.userId })
          .sort({ updatedAt: -1 })
          .limit(1)
          .next(),
        db
          .collection("doctors")
          .find({ isSuspended: { $ne: true } })
          .sort({ experienceYears: -1, createdAt: -1 })
          .limit(6)
          .toArray(),
        db
          .collection("medicines")
          .find({ isAvailable: { $ne: false } })
          .sort({ createdAt: -1 })
          .limit(6)
          .toArray(),
      ]);

      return ok({
        upcomingAppointment: nextAppt
          ? {
              id: String(nextAppt._id),
              doctorId: String(nextAppt.doctorId ?? ""),
              doctorName: String(nextAppt.doctorName ?? "Doctor"),
              doctorSpecialization: String(
                nextAppt.doctorSpecialization ?? ""
              ),
              doctorImage: String(nextAppt.doctorImage ?? ""),
              date: String(nextAppt.date ?? ""),
              serialNumber: Number(nextAppt.serialNumber ?? 1),
              estimatedTime: String(nextAppt.estimatedTime ?? ""),
              status: String(nextAppt.status ?? "pending"),
            }
          : null,
        latestPrescription: latestRx
          ? {
              id: String(latestRx._id),
              appointmentId: String(latestRx.appointmentId ?? ""),
              doctorName: String(latestRx.doctorName ?? "Doctor"),
              diagnosis: String(latestRx.diagnosis ?? ""),
              medicineCount: Array.isArray(latestRx.medicines)
                  ? latestRx.medicines.length
                  : 0,
              updatedAt:
                latestRx.updatedAt instanceof Date
                  ? latestRx.updatedAt.toISOString()
                  : String(latestRx.updatedAt ?? ""),
            }
          : null,
        topDoctors: topDocs.map((d) => ({
          id: String(d._id),
          name: String(d.name ?? "Doctor"),
          specialization: String(d.specialization ?? ""),
          hospitalAffiliation: String(d.hospitalAffiliation ?? ""),
          experienceYears: Number(d.experienceYears ?? 0),
          visitingFee: Number(d.visitingFee ?? 0),
          image: String(d.image ?? ""),
        })),
        featuredMedicines: featuredMeds.map((m) => ({
          id: String(m._id),
          name: String(m.name ?? m.medicineName ?? "Medicine"),
          genericName: String(m.genericName ?? ""),
          dosageForm: String(m.dosageForm ?? ""),
          unitPrice: Number(m.unitPrice ?? 0),
          image: String(m.image ?? ""),
          inStock: Number(m.stockCount ?? 0) > 0,
        })),
      });
    } catch (error) {
      return fail(error);
    }
  }
);

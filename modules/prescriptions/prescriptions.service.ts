import { ObjectId, type Document } from "mongodb";
import { z } from "zod";
import { getDb } from "@/core/db/mongodb";
import { AppError } from "@/core/http/response";
import { pushNotificationService } from "@/modules/notifications/push.service";

const PRESCRIPTIONS_COLLECTION = "prescriptions";
const APPOINTMENTS_COLLECTION = "appointments";

export const prescriptionMedicineSchema = z.object({
  medicineId: z.string().trim().optional().default(""),
  name: z.string().trim().min(1, "Medicine name is required").max(200),
  genericName: z.string().trim().max(200).optional().default(""),
  dosageForm: z.string().trim().max(100).optional().default(""),
  dosage: z.string().trim().max(80).optional().default("1+0+1"),
  timing: z.string().trim().max(80).optional().default("After Meal"),
  duration: z.string().trim().max(80).optional().default("7 days"),
  instructions: z.string().trim().max(300).optional().default(""),
});

export const prescriptionTestSchema = z.object({
  name: z.string().trim().min(1, "Test name is required").max(200),
  note: z.string().trim().max(300).optional().default(""),
});

export const vitalsSchema = z
  .object({
    bp: z.string().trim().max(40).optional().default(""),
    pulse: z.string().trim().max(40).optional().default(""),
    temp: z.string().trim().max(40).optional().default(""),
    spo2: z.string().trim().max(40).optional().default(""),
    weight: z.string().trim().max(40).optional().default(""),
  })
  .optional()
  .default({ bp: "", pulse: "", temp: "", spo2: "", weight: "" });

export const upsertPrescriptionSchema = z.object({
  appointmentId: z.string().trim().min(1, "appointmentId is required"),
  complaints: z.string().trim().max(1000).optional().default(""),
  diagnosis: z.string().trim().max(1000).optional().default(""),
  vitals: vitalsSchema,
  medicines: z.array(prescriptionMedicineSchema).max(30).default([]),
  tests: z.array(prescriptionTestSchema).max(30).default([]),
  advice: z.string().trim().max(2000).optional().default(""),
  followUpDate: z.string().trim().max(40).optional().default(""),
});

export interface PrescriptionEntity {
  id: string;
  appointmentId: string;
  doctorId: string;
  doctorUserId: string;
  patientUserId: string;
  doctorName: string;
  doctorSpecialization: string;
  patientName: string;
  appointmentDate: string;
  complaints: string;
  diagnosis: string;
  vitals: {
    bp: string;
    pulse: string;
    temp: string;
    spo2: string;
    weight: string;
  };
  medicines: Array<{
    medicineId: string;
    name: string;
    genericName: string;
    dosageForm: string;
    dosage: string;
    timing: string;
    duration: string;
    instructions: string;
  }>;
  tests: Array<{ name: string; note: string }>;
  advice: string;
  followUpDate: string;
  createdAt: string;
  updatedAt: string;
}

function mapPrescription(doc: Document): PrescriptionEntity {
  const v = (doc.vitals as Record<string, unknown> | undefined) ?? {};
  const meds = Array.isArray(doc.medicines) ? doc.medicines : [];
  const tests = Array.isArray(doc.tests) ? doc.tests : [];

  return {
    id: String(doc._id),
    appointmentId: String(doc.appointmentId ?? ""),
    doctorId: String(doc.doctorId ?? ""),
    doctorUserId: String(doc.doctorUserId ?? ""),
    patientUserId: String(doc.patientUserId ?? ""),
    doctorName: String(doc.doctorName ?? "Doctor"),
    doctorSpecialization: String(doc.doctorSpecialization ?? ""),
    patientName: String(doc.patientName ?? "Patient"),
    appointmentDate: String(doc.appointmentDate ?? ""),
    complaints: String(doc.complaints ?? ""),
    diagnosis: String(doc.diagnosis ?? ""),
    vitals: {
      bp: String(v.bp ?? ""),
      pulse: String(v.pulse ?? ""),
      temp: String(v.temp ?? ""),
      spo2: String(v.spo2 ?? ""),
      weight: String(v.weight ?? ""),
    },
    medicines: meds.map((m) => {
      const item = m as Record<string, unknown>;
      return {
        medicineId: String(item.medicineId ?? ""),
        name: String(item.name ?? ""),
        genericName: String(item.genericName ?? ""),
        dosageForm: String(item.dosageForm ?? ""),
        dosage: String(item.dosage ?? "1+0+1"),
        timing: String(item.timing ?? "After Meal"),
        duration: String(item.duration ?? "7 days"),
        instructions: String(item.instructions ?? ""),
      };
    }),
    tests: tests.map((t) => {
      const item = t as Record<string, unknown>;
      return {
        name: String(item.name ?? ""),
        note: String(item.note ?? ""),
      };
    }),
    advice: String(doc.advice ?? ""),
    followUpDate: String(doc.followUpDate ?? ""),
    createdAt:
      doc.createdAt instanceof Date
        ? doc.createdAt.toISOString()
        : String(doc.createdAt ?? new Date().toISOString()),
    updatedAt:
      doc.updatedAt instanceof Date
        ? doc.updatedAt.toISOString()
        : String(doc.updatedAt ?? new Date().toISOString()),
  };
}

export class PrescriptionsService {
  async upsertPrescription(params: {
    doctorUserId: string;
    rawInput: unknown;
  }): Promise<PrescriptionEntity> {
    const input = upsertPrescriptionSchema.parse(params.rawInput);
    if (!ObjectId.isValid(input.appointmentId)) {
      throw new AppError(400, "Invalid appointmentId", "INVALID_ID");
    }

    const db = await getDb();
    const appt = await db
      .collection(APPOINTMENTS_COLLECTION)
      .findOne({ _id: new ObjectId(input.appointmentId) });

    if (!appt) {
      throw new AppError(404, "Appointment not found", "APPOINTMENT_NOT_FOUND");
    }
    if (String(appt.doctorUserId ?? "") !== params.doctorUserId) {
      throw new AppError(
        403,
        "Only the assigned doctor can issue a prescription for this appointment.",
        "FORBIDDEN"
      );
    }

    const now = new Date();
    const patientUserId = String(appt.patientUserId ?? "");
    const doctorName = String(appt.doctorName ?? "Doctor");

    await db.collection(PRESCRIPTIONS_COLLECTION).updateOne(
      { appointmentId: input.appointmentId },
      {
        $set: {
          appointmentId: input.appointmentId,
          doctorId: String(appt.doctorId ?? ""),
          doctorUserId: params.doctorUserId,
          patientUserId,
          doctorName,
          doctorSpecialization: String(appt.doctorSpecialization ?? ""),
          patientName: String(appt.patientName ?? "Patient"),
          appointmentDate: String(appt.date ?? ""),
          complaints: input.complaints,
          diagnosis: input.diagnosis,
          vitals: input.vitals,
          medicines: input.medicines,
          tests: input.tests,
          advice: input.advice,
          followUpDate: input.followUpDate,
          updatedAt: now,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      { upsert: true }
    );

    const saved = await db
      .collection(PRESCRIPTIONS_COLLECTION)
      .findOne({ appointmentId: input.appointmentId });

    if (patientUserId) {
      pushNotificationService
        .sendPrescriptionReadyPushNotification({
          recipientUserId: patientUserId,
          appointmentId: input.appointmentId,
          doctorName,
        })
        .catch((err) => {
          console.error("[prescriptions] Push notification failed:", err);
        });
    }

    return mapPrescription(saved!);
  }

  async getByAppointment(params: {
    appointmentId: string;
    actorUserId: string;
  }): Promise<PrescriptionEntity | null> {
    if (!ObjectId.isValid(params.appointmentId)) {
      throw new AppError(400, "Invalid appointmentId", "INVALID_ID");
    }
    const db = await getDb();
    const appt = await db
      .collection(APPOINTMENTS_COLLECTION)
      .findOne({ _id: new ObjectId(params.appointmentId) });

    if (!appt) {
      throw new AppError(404, "Appointment not found", "APPOINTMENT_NOT_FOUND");
    }

    const isParticipant =
      String(appt.doctorUserId ?? "") === params.actorUserId ||
      String(appt.patientUserId ?? "") === params.actorUserId;
    if (!isParticipant) {
      throw new AppError(403, "Forbidden", "FORBIDDEN");
    }

    const doc = await db
      .collection(PRESCRIPTIONS_COLLECTION)
      .findOne({ appointmentId: params.appointmentId });

    return doc ? mapPrescription(doc) : null;
  }

  async listPatientPrescriptions(
    patientUserId: string
  ): Promise<PrescriptionEntity[]> {
    const db = await getDb();
    const docs = await db
      .collection(PRESCRIPTIONS_COLLECTION)
      .find({ patientUserId })
      .sort({ updatedAt: -1 })
      .limit(50)
      .toArray();
    return docs.map(mapPrescription);
  }
}

export const prescriptionsService = new PrescriptionsService();

import { z } from "zod";
import { ObjectId, type Document } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import { AppError } from "@/core/http/response";

const SCHEDULES_COLLECTION = "doctor_schedules";
const APPOINTMENTS_COLLECTION = "appointments";
const DOCTORS_COLLECTION = "doctors";

export const WEEK_DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export type WeekDay = (typeof WEEK_DAYS)[number];

const DEFAULT_AVAILABLE_DAYS: WeekDay[] = ["mon", "tue", "wed", "thu", "fri"];

export const updateDoctorScheduleSchema = z.object({
  availableDays: z
    .array(z.enum(WEEK_DAYS))
    .min(1, "Select at least one appointment day of the week")
    .default(DEFAULT_AVAILABLE_DAYS)
    .transform((days) => {
      const unique = new Set(days);
      return WEEK_DAYS.filter((d) => unique.has(d));
    }),
  startTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Start time must be HH:mm"),
  avgConsultMinutes: z.coerce.number().int().min(5).max(120).default(15),
  maxPatientsPerDay: z.coerce.number().int().min(1).max(200).default(30),
  isAcceptingBookings: z.boolean().default(true),
});

export interface DoctorScheduleConfig {
  doctorId: string;
  userId: string;
  availableDays: WeekDay[];
  startTime: string; // HH:mm (24h)
  avgConsultMinutes: number;
  maxPatientsPerDay: number;
  isAcceptingBookings: boolean;
  updatedAt: string;
}

export type AppointmentStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "cancelled";

export interface DoctorAppointmentEntity {
  id: string;
  doctorId: string;
  doctorUserId: string;
  patientUserId: string;
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  date: string;
  serialNumber: number;
  estimatedTime: string;
  status: AppointmentStatus;
  patientNote: string;
  visitingFee: number;
  paymentStatus: string;
  createdAt: string;
}

function mapAppointment(doc: Document): DoctorAppointmentEntity {
  return {
    id: String(doc._id),
    doctorId: String(doc.doctorId ?? ""),
    doctorUserId: String(doc.doctorUserId ?? ""),
    patientUserId: String(doc.patientUserId ?? ""),
    patientName: String(doc.patientName ?? "Patient"),
    patientEmail: String(doc.patientEmail ?? ""),
    patientPhone: String(doc.patientPhone ?? ""),
    date: String(doc.date ?? ""),
    serialNumber: Number(doc.serialNumber ?? 1),
    estimatedTime: String(doc.estimatedTime ?? "10:00 AM"),
    status: (doc.status as AppointmentStatus) ?? "pending",
    patientNote: String(doc.patientNote ?? ""),
    visitingFee: Number(doc.visitingFee ?? 0),
    paymentStatus: String(doc.paymentStatus ?? "Unpaid"),
    createdAt:
      doc.createdAt instanceof Date
        ? doc.createdAt.toISOString()
        : String(doc.createdAt ?? new Date().toISOString()),
  };
}

export class DoctorPanelService {
  private async findDoctorDocByUserId(userId: string): Promise<Document | null> {
    const db = await getDb();
    return db.collection(DOCTORS_COLLECTION).findOne({ userId });
  }

  async getSchedule(userId: string): Promise<DoctorScheduleConfig> {
    const db = await getDb();
    const doc = await db
      .collection(SCHEDULES_COLLECTION)
      .findOne({ userId });
    const doctorDoc = await this.findDoctorDocByUserId(userId);
    const doctorId = doctorDoc ? String(doctorDoc._id) : userId;

    if (!doc) {
      return {
        doctorId,
        userId,
        availableDays: [...DEFAULT_AVAILABLE_DAYS],
        startTime: "10:00",
        avgConsultMinutes: 15,
        maxPatientsPerDay: 30,
        isAcceptingBookings: true,
        updatedAt: new Date(0).toISOString(),
      };
    }

    const rawDays = Array.isArray(doc.availableDays)
      ? doc.availableDays.filter((d): d is WeekDay =>
          (WEEK_DAYS as readonly string[]).includes(String(d))
        )
      : [];

    return {
      doctorId: String(doc.doctorId ?? doctorId),
      userId,
      availableDays: rawDays.length > 0 ? rawDays : [...DEFAULT_AVAILABLE_DAYS],
      startTime: String(doc.startTime ?? "10:00"),
      avgConsultMinutes: Number(doc.avgConsultMinutes ?? 15),
      maxPatientsPerDay: Number(doc.maxPatientsPerDay ?? 30),
      isAcceptingBookings: doc.isAcceptingBookings !== false,
      updatedAt:
        doc.updatedAt instanceof Date
          ? doc.updatedAt.toISOString()
          : new Date().toISOString(),
    };
  }

  async updateSchedule(
    userId: string,
    rawInput: unknown
  ): Promise<DoctorScheduleConfig> {
    const input = updateDoctorScheduleSchema.parse(rawInput);
    const db = await getDb();
    const doctorDoc = await this.findDoctorDocByUserId(userId);
    const doctorId = doctorDoc ? String(doctorDoc._id) : userId;
    const now = new Date();

    await db.collection(SCHEDULES_COLLECTION).updateOne(
      { userId },
      {
        $set: {
          doctorId,
          userId,
          availableDays: input.availableDays,
          startTime: input.startTime,
          avgConsultMinutes: input.avgConsultMinutes,
          maxPatientsPerDay: input.maxPatientsPerDay,
          isAcceptingBookings: input.isAcceptingBookings,
          updatedAt: now,
        },
      },
      { upsert: true }
    );

    return {
      doctorId,
      userId,
      ...input,
      updatedAt: now.toISOString(),
    };
  }

  async listAppointments(
    userId: string,
    date?: string
  ): Promise<DoctorAppointmentEntity[]> {
    const db = await getDb();
    const doctorDoc = await this.findDoctorDocByUserId(userId);
    const doctorId = doctorDoc ? String(doctorDoc._id) : userId;

    const filter: Record<string, unknown> = {
      $or: [{ doctorUserId: userId }, { doctorId }],
    };
    if (date) {
      filter.date = date;
    }

    const docs = await db
      .collection(APPOINTMENTS_COLLECTION)
      .find(filter)
      .sort({ date: 1, serialNumber: 1 })
      .toArray();

    return docs.map(mapAppointment);
  }

  async updateAppointmentStatus(
    userId: string,
    appointmentId: string,
    status: AppointmentStatus
  ): Promise<DoctorAppointmentEntity> {
    if (!ObjectId.isValid(appointmentId)) {
      throw new AppError(404, "Appointment not found", "APPOINTMENT_NOT_FOUND");
    }
    const db = await getDb();
    const doctorDoc = await this.findDoctorDocByUserId(userId);
    const doctorId = doctorDoc ? String(doctorDoc._id) : userId;

    const updated = await db
      .collection(APPOINTMENTS_COLLECTION)
      .findOneAndUpdate(
        {
          _id: new ObjectId(appointmentId),
          $or: [{ doctorUserId: userId }, { doctorId }],
        },
        { $set: { status, updatedAt: new Date() } },
        { returnDocument: "after" }
      );

    if (!updated) {
      throw new AppError(404, "Appointment not found", "APPOINTMENT_NOT_FOUND");
    }
    return mapAppointment(updated);
  }
}

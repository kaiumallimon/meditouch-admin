import { ObjectId, type Document } from "mongodb";
import { z } from "zod";
import { getDb } from "@/core/db/mongodb";
import { AppError } from "@/core/http/response";
import {
  WEEK_DAYS,
  type DoctorScheduleConfig,
  type WeekDay,
} from "@/modules/doctor-panel/doctor-panel.service";

const DOCTORS_COLLECTION = "doctors";
const SCHEDULES_COLLECTION = "doctor_schedules";
const APPOINTMENTS_COLLECTION = "appointments";
const USERS_COLLECTION = "user";

const DEFAULT_AVAILABLE_DAYS: WeekDay[] = ["mon", "tue", "wed", "thu", "fri"];

export interface PublicDoctorEntity {
  id: string;
  userId: string;
  name: string;
  specialization: string;
  hospitalAffiliation: string;
  district: string;
  experienceYears: number;
  visitingFee: number;
  image: string;
  bio: string;
  languages: string;
  degrees: Array<{ institution: string; passedYear: string; degree: string }>;
  schedule: {
    availableDays: WeekDay[];
    startTime: string;
    avgConsultMinutes: number;
    maxPatientsPerDay: number;
    isAcceptingBookings: boolean;
  };
}

export interface ExistingUserBookingSummary {
  id: string;
  serialNumber: number;
  estimatedTime: string;
  status: string;
}

export interface DoctorQueueSummary {
  doctor: PublicDoctorEntity;
  date: string;
  dayOfWeek: WeekDay;
  isAvailableDay: boolean;
  isAcceptingBookings: boolean;
  bookedCount: number;
  maxPatientsPerDay: number;
  remainingSlots: number;
  nextSerialNumber: number;
  estimatedTime: string;
  approxEndTime: string;
  existingUserAppointment: ExistingUserBookingSummary | null;
}

export interface UserAppointmentEntity {
  id: string;
  doctorId: string;
  doctorUserId: string;
  doctorName: string;
  doctorSpecialization: string;
  doctorImage: string;
  patientUserId: string;
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  date: string;
  serialNumber: number;
  estimatedTime: string;
  status: "pending" | "in_progress" | "completed" | "cancelled";
  patientNote: string;
  visitingFee: number;
  paymentMethod: string;
  paymentStatus: string;
  bkashPaymentId?: string;
  bkashTrxId?: string;
  createdAt: string;
}

export const createAppointmentBkashSchema = z.object({
  doctorId: z.string().trim().min(1, "Doctor is required"),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  patientNote: z.string().trim().max(400).optional(),
});

function formatMinutesTo12Hour(totalMinutes: number): string {
  const dayOffset = Math.floor(totalMinutes / (24 * 60));
  const wrapped = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const hour24 = Math.floor(wrapped / 60);
  const min = wrapped % 60;
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const minStr = String(min).padStart(2, "0");
  return `${hour12}:${minStr} ${period}${dayOffset > 0 ? ` (+${dayOffset}d)` : ""}`;
}

function parseStartTimeMinutes(startTime: string): number {
  const [hStr, mStr] = startTime.split(":");
  const h = Number(hStr ?? 10);
  const m = Number(mStr ?? 0);
  return (Number.isFinite(h) ? h : 10) * 60 + (Number.isFinite(m) ? m : 0);
}

function getWeekDayFromIsoDate(isoDate: string): WeekDay {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return WEEK_DAYS[dt.getUTCDay()] ?? "mon";
}

function getTodayIsoDate(): string {
  // Use Asia/Dhaka (+06:00) or UTC date cleanly; compare YYYY-MM-DD strings
  const now = new Date(Date.now() + 6 * 60 * 60 * 1000);
  return now.toISOString().slice(0, 10);
}

function mapSchedule(doc?: Document | null): DoctorScheduleConfig["availableDays"] extends infer _
  ? PublicDoctorEntity["schedule"]
  : never {
  const rawDays = Array.isArray(doc?.availableDays)
    ? doc.availableDays.filter((d): d is WeekDay =>
        (WEEK_DAYS as readonly string[]).includes(String(d))
      )
    : [];
  return {
    availableDays: rawDays.length > 0 ? rawDays : [...DEFAULT_AVAILABLE_DAYS],
    startTime: String(doc?.startTime ?? "10:00"),
    avgConsultMinutes: Number(doc?.avgConsultMinutes ?? 15),
    maxPatientsPerDay: Number(doc?.maxPatientsPerDay ?? 30),
    isAcceptingBookings: doc?.isAcceptingBookings !== false,
  };
}

function mapPublicDoctor(
  doc: Document,
  scheduleDoc?: Document | null
): PublicDoctorEntity {
  const degrees = Array.isArray(doc.degrees)
    ? doc.degrees.map((d: Record<string, unknown>) => ({
        institution: String(d?.institution ?? ""),
        passedYear: String(d?.passedYear ?? ""),
        degree: String(d?.degree ?? ""),
      }))
    : [];

  return {
    id: String(doc._id),
    userId: String(doc.userId ?? ""),
    name: String(doc.name ?? "Doctor"),
    specialization: String(doc.specialization ?? "General Physician"),
    hospitalAffiliation: String(doc.hospitalAffiliation ?? ""),
    district: String(doc.district ?? ""),
    experienceYears: Number(doc.experienceYears ?? 0),
    visitingFee: Number(doc.visitingFee ?? 0),
    image: String(doc.image ?? ""),
    bio: String(doc.bio ?? ""),
    languages: String(doc.languages ?? ""),
    degrees,
    schedule: mapSchedule(scheduleDoc),
  };
}

function mapUserAppointment(doc: Document): UserAppointmentEntity {
  return {
    id: String(doc._id),
    doctorId: String(doc.doctorId ?? ""),
    doctorUserId: String(doc.doctorUserId ?? ""),
    doctorName: String(doc.doctorName ?? "Doctor"),
    doctorSpecialization: String(doc.doctorSpecialization ?? ""),
    doctorImage: String(doc.doctorImage ?? ""),
    patientUserId: String(doc.patientUserId ?? ""),
    patientName: String(doc.patientName ?? "Patient"),
    patientEmail: String(doc.patientEmail ?? ""),
    patientPhone: String(doc.patientPhone ?? ""),
    date: String(doc.date ?? ""),
    serialNumber: Number(doc.serialNumber ?? 1),
    estimatedTime: String(doc.estimatedTime ?? "10:00 AM"),
    status: (doc.status as UserAppointmentEntity["status"]) ?? "pending",
    patientNote: String(doc.patientNote ?? ""),
    visitingFee: Number(doc.visitingFee ?? 0),
    paymentMethod: String(doc.paymentMethod ?? "bKash"),
    paymentStatus: String(doc.paymentStatus ?? "Paid"),
    bkashPaymentId: doc.bkashPaymentId ? String(doc.bkashPaymentId) : undefined,
    bkashTrxId: doc.bkashTrxId ? String(doc.bkashTrxId) : undefined,
    createdAt:
      doc.createdAt instanceof Date
        ? doc.createdAt.toISOString()
        : String(doc.createdAt ?? new Date().toISOString()),
  };
}

export class AppointmentsService {
  async listPublicDoctors(params: {
    search?: string;
    specialization?: string;
    sort?: string;
    page?: number;
    limit?: number;
  }) {
    const db = await getDb();
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(50, Math.max(1, params.limit ?? 20));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = { status: "active" };
    if (params.specialization && params.specialization.trim()) {
      filter.specialization = params.specialization.trim();
    }
    if (params.search && params.search.trim()) {
      const rx = new RegExp(params.search.trim(), "i");
      filter.$or = [
        { name: rx },
        { specialization: rx },
        { hospitalAffiliation: rx },
        { district: rx },
      ];
    }

    let sortObj: Record<string, 1 | -1> = { name: 1 };
    if (params.sort === "fee_asc") sortObj = { visitingFee: 1 };
    else if (params.sort === "fee_desc") sortObj = { visitingFee: -1 };
    else if (params.sort === "newest") sortObj = { createdAt: -1 };

    const [docs, total, specializationsRaw] = await Promise.all([
      db
        .collection(DOCTORS_COLLECTION)
        .find(filter)
        .sort(sortObj)
        .skip(skip)
        .limit(limit)
        .toArray(),
      db.collection(DOCTORS_COLLECTION).countDocuments(filter),
      db
        .collection(DOCTORS_COLLECTION)
        .distinct("specialization", { status: "active" }),
    ]);

    const userIds = docs.map((d) => String(d.userId ?? "")).filter(Boolean);
    const scheduleDocs =
      userIds.length > 0
        ? await db
            .collection(SCHEDULES_COLLECTION)
            .find({ userId: { $in: userIds } })
            .toArray()
        : [];
    const scheduleByUserId = new Map(
      scheduleDocs.map((s) => [String(s.userId), s])
    );

    const doctors = docs.map((doc) =>
      mapPublicDoctor(doc, scheduleByUserId.get(String(doc.userId ?? "")))
    );

    const specializations = specializationsRaw
      .map((s) => String(s ?? "").trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));

    return {
      doctors,
      specializations,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  private async findActiveDoctor(doctorId: string): Promise<{
    doctorDoc: Document;
    scheduleDoc: Document | null;
    doctor: PublicDoctorEntity;
  }> {
    if (!ObjectId.isValid(doctorId)) {
      throw new AppError(404, "Doctor not found", "DOCTOR_NOT_FOUND");
    }
    const db = await getDb();
    const doctorDoc = await db.collection(DOCTORS_COLLECTION).findOne({
      _id: new ObjectId(doctorId),
      status: "active",
    });
    if (!doctorDoc) {
      throw new AppError(404, "Doctor not found", "DOCTOR_NOT_FOUND");
    }
    const scheduleDoc = await db
      .collection(SCHEDULES_COLLECTION)
      .findOne({ userId: String(doctorDoc.userId ?? "") });

    return {
      doctorDoc,
      scheduleDoc,
      doctor: mapPublicDoctor(doctorDoc, scheduleDoc),
    };
  }

  async getDoctorQueue(
    doctorId: string,
    date: string,
    userId?: string
  ): Promise<DoctorQueueSummary> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new AppError(400, "Date must be YYYY-MM-DD", "INVALID_DATE");
    }
    const { doctor } = await this.findActiveDoctor(doctorId);
    const db = await getDb();

    const dayOfWeek = getWeekDayFromIsoDate(date);
    const isAvailableDay = doctor.schedule.availableDays.includes(dayOfWeek);

    const [activeBookings, highestSerialDoc, existingDoc] = await Promise.all([
      db.collection(APPOINTMENTS_COLLECTION).countDocuments({
        doctorId: doctor.id,
        date,
        status: { $ne: "cancelled" },
      }),
      db
        .collection(APPOINTMENTS_COLLECTION)
        .find({ doctorId: doctor.id, date })
        .sort({ serialNumber: -1 })
        .limit(1)
        .next(),
      userId
        ? db.collection(APPOINTMENTS_COLLECTION).findOne({
            doctorId: doctor.id,
            patientUserId: userId,
            date,
            status: { $ne: "cancelled" },
          })
        : Promise.resolve(null),
    ]);

    const nextSerialNumber =
      (highestSerialDoc ? Number(highestSerialDoc.serialNumber ?? 0) : 0) + 1;
    const startMins = parseStartTimeMinutes(doctor.schedule.startTime);
    const estimatedTime = formatMinutesTo12Hour(
      startMins + (nextSerialNumber - 1) * doctor.schedule.avgConsultMinutes
    );
    const approxEndTime = formatMinutesTo12Hour(
      startMins +
        doctor.schedule.maxPatientsPerDay * doctor.schedule.avgConsultMinutes
    );

    const remainingSlots = Math.max(
      0,
      doctor.schedule.maxPatientsPerDay - activeBookings
    );

    return {
      doctor,
      date,
      dayOfWeek,
      isAvailableDay,
      isAcceptingBookings: doctor.schedule.isAcceptingBookings,
      bookedCount: activeBookings,
      maxPatientsPerDay: doctor.schedule.maxPatientsPerDay,
      remainingSlots,
      nextSerialNumber,
      estimatedTime,
      approxEndTime,
      existingUserAppointment: existingDoc
        ? {
            id: String(existingDoc._id),
            serialNumber: Number(existingDoc.serialNumber ?? 1),
            estimatedTime: String(existingDoc.estimatedTime ?? ""),
            status: String(existingDoc.status ?? "pending"),
          }
        : null,
    };
  }

  async validateBookingEligibility(params: {
    userId: string;
    doctorId: string;
    date: string;
  }): Promise<DoctorQueueSummary> {
    if (params.date < getTodayIsoDate()) {
      throw new AppError(
        400,
        "Cannot book an appointment in the past.",
        "PAST_DATE"
      );
    }

    const queue = await this.getDoctorQueue(params.doctorId, params.date);
    if (!queue.isAcceptingBookings) {
      throw new AppError(
        400,
        "This doctor is currently not accepting new appointments.",
        "BOOKINGS_PAUSED"
      );
    }
    if (!queue.isAvailableDay) {
      throw new AppError(
        400,
        "The doctor does not see patients on the selected day of the week.",
        "UNAVAILABLE_DAY"
      );
    }
    if (queue.remainingSlots <= 0) {
      throw new AppError(
        400,
        "All appointment slots for this date are full.",
        "QUEUE_FULL"
      );
    }

    const db = await getDb();
    const existing = await db.collection(APPOINTMENTS_COLLECTION).findOne({
      doctorId: queue.doctor.id,
      patientUserId: params.userId,
      date: params.date,
      status: { $ne: "cancelled" },
    });
    if (existing) {
      throw new AppError(
        409,
        `You already have Serial #${existing.serialNumber} with this doctor on ${params.date}.`,
        "ALREADY_BOOKED"
      );
    }

    return queue;
  }

  async createConfirmedAppointment(params: {
    userId: string;
    userEmail: string;
    userName: string;
    doctorId: string;
    date: string;
    patientNote?: string;
    bkashPaymentId: string;
    bkashTrxId?: string;
  }): Promise<UserAppointmentEntity> {
    const db = await getDb();
    const col = db.collection(APPOINTMENTS_COLLECTION);

    // Idempotency: return existing appointment if already created for this bKash payment
    const existingByPayment = await col.findOne({
      bkashPaymentId: params.bkashPaymentId,
    });
    if (existingByPayment) {
      return mapUserAppointment(existingByPayment);
    }

    const queue = await this.getDoctorQueue(params.doctorId, params.date);

    // Look up patient phone if stored on user document
    let patientPhone = "";
    if (ObjectId.isValid(params.userId)) {
      const userDoc = await db
        .collection(USERS_COLLECTION)
        .findOne({ _id: new ObjectId(params.userId) });
      if (userDoc?.phone) patientPhone = String(userDoc.phone);
    } else {
      const userDoc = await db
        .collection(USERS_COLLECTION)
        .findOne({ id: params.userId });
      if (userDoc?.phone) patientPhone = String(userDoc.phone);
    }

    const serialNumber = queue.nextSerialNumber;
    const startMins = parseStartTimeMinutes(queue.doctor.schedule.startTime);
    const estimatedTime = formatMinutesTo12Hour(
      startMins + (serialNumber - 1) * queue.doctor.schedule.avgConsultMinutes
    );

    const now = new Date();
    const doc = {
      doctorId: queue.doctor.id,
      doctorUserId: queue.doctor.userId,
      doctorName: queue.doctor.name,
      doctorSpecialization: queue.doctor.specialization,
      doctorImage: queue.doctor.image,
      patientUserId: params.userId,
      patientName: params.userName,
      patientEmail: params.userEmail,
      patientPhone,
      date: params.date,
      serialNumber,
      estimatedTime,
      status: "pending" as const,
      patientNote: (params.patientNote ?? "").trim(),
      visitingFee: queue.doctor.visitingFee,
      paymentMethod: "bKash",
      paymentStatus: "Paid",
      bkashPaymentId: params.bkashPaymentId,
      ...(params.bkashTrxId ? { bkashTrxId: params.bkashTrxId } : {}),
      createdAt: now,
      updatedAt: now,
    };

    const inserted = await col.insertOne(doc);
    return mapUserAppointment({ _id: inserted.insertedId, ...doc });
  }

  async listUserAppointments(userId: string): Promise<UserAppointmentEntity[]> {
    const db = await getDb();
    const docs = await db
      .collection(APPOINTMENTS_COLLECTION)
      .find({ patientUserId: userId })
      .sort({ date: -1, serialNumber: 1, createdAt: -1 })
      .toArray();
    return docs.map(mapUserAppointment);
  }

  async getUserAppointmentById(
    userId: string,
    appointmentId: string
  ): Promise<UserAppointmentEntity> {
    if (!ObjectId.isValid(appointmentId)) {
      throw new AppError(404, "Appointment not found", "APPOINTMENT_NOT_FOUND");
    }
    const db = await getDb();
    const doc = await db.collection(APPOINTMENTS_COLLECTION).findOne({
      _id: new ObjectId(appointmentId),
      patientUserId: userId,
    });
    if (!doc) {
      throw new AppError(404, "Appointment not found", "APPOINTMENT_NOT_FOUND");
    }
    return mapUserAppointment(doc);
  }
}

import { ObjectId, type Document } from "mongodb";
import { z } from "zod";
import { getDb } from "@/core/db/mongodb";
import { AppError } from "@/core/http/response";
import type { AppRole } from "@/core/rbac/roles";
import { pushNotificationService } from "@/modules/notifications/push.service";
import { presenceService, type UserPresenceInfo } from "./presence.service";

const CONVERSATIONS_COLLECTION = "conversations";
const MESSAGES_COLLECTION = "messages";
const APPOINTMENTS_COLLECTION = "appointments";
const DOCTORS_COLLECTION = "doctors";
const USERS_COLLECTION = "user";

const FOLLOW_UP_WINDOW_DAYS = 7;

export const createConversationSchema = z.object({
  doctorId: z.string().trim().optional(),
  doctorUserId: z.string().trim().optional(),
  patientUserId: z.string().trim().optional(),
});

export const attachmentSchema = z.object({
  kind: z.enum(["image", "document"]).default("image"),
  title: z.string().trim().max(200).default("Photo"),
  url: z.string().trim().url("Invalid attachment URL"),
  subtitle: z.string().trim().max(200).optional(),
});

export type ChatAttachmentEntity = z.infer<typeof attachmentSchema>;

export const sendMessageSchema = z
  .object({
    text: z
      .string()
      .trim()
      .max(10000, "Message is too long (max 10,000 characters)")
      .default(""),
    attachments: z.array(attachmentSchema).max(10).default([]),
  })
  .refine((d) => d.text.length > 0 || d.attachments.length > 0, {
    message: "Message or attachment is required",
  });

export interface ChatConversationEntity {
  id: string;
  patientUserId: string;
  doctorUserId: string;
  doctorId: string;
  patientName: string;
  doctorName: string;
  doctorSpecialization: string;
  doctorImage: string;
  lastAppointmentId: string;
  lastAppointmentDate: string;
  lastAppointmentStatus: string;
  lastAppointmentSerial: number;
  lastMessageText: string;
  lastMessageAt: string | null;
  lastMessageSenderId: string;
  unreadByPatient: number;
  unreadByDoctor: number;
  isPeerOnline: boolean;
  peerLastSeenAt: string | null;
  canSend: boolean;
  readOnlyReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessageEntity {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderRole: "user" | "doctor";
  text: string;
  attachments: ChatAttachmentEntity[];
  readAt: string | null;
  createdAt: string;
}

function mapMessage(doc: Document): ChatMessageEntity {
  const rawAtts = Array.isArray(doc.attachments) ? doc.attachments : [];
  const attachments: ChatAttachmentEntity[] = rawAtts
    .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === "object"))
    .map((a) => ({
      kind: (a.kind === "document" ? "document" : "image") as
        | "image"
        | "document",
      title: String(a.title ?? "Photo"),
      url: String(a.url ?? ""),
      ...(a.subtitle ? { subtitle: String(a.subtitle) } : {}),
    }))
    .filter((a) => a.url.length > 0);

  return {
    id: String(doc._id),
    conversationId: String(doc.conversationId ?? ""),
    senderUserId: String(doc.senderUserId ?? ""),
    senderRole: doc.senderRole === "doctor" ? "doctor" : "user",
    text: String(doc.text ?? ""),
    attachments,
    readAt:
      doc.readAt instanceof Date
        ? doc.readAt.toISOString()
        : doc.readAt
          ? String(doc.readAt)
          : null,
    createdAt:
      doc.createdAt instanceof Date
        ? doc.createdAt.toISOString()
        : String(doc.createdAt ?? new Date().toISOString()),
  };
}

function computeMessagingAccess(latestAppt: Document | null): {
  canSend: boolean;
  readOnlyReason: string | null;
} {
  if (!latestAppt || latestAppt.status === "cancelled") {
    return {
      canSend: false,
      readOnlyReason: "Book an appointment to message this doctor.",
    };
  }

  if (latestAppt.status === "pending" || latestAppt.status === "in_progress") {
    return { canSend: true, readOnlyReason: null };
  }

  // Completed: allow 7-day follow-up window from updatedAt or appointment date
  const refDate =
    latestAppt.updatedAt instanceof Date
      ? latestAppt.updatedAt
      : latestAppt.createdAt instanceof Date
        ? latestAppt.createdAt
        : new Date();
  const ageMs = Date.now() - refDate.getTime();
  const maxMs = FOLLOW_UP_WINDOW_DAYS * 24 * 60 * 60 * 1000;

  if (ageMs <= maxMs) {
    return { canSend: true, readOnlyReason: null };
  }

  return {
    canSend: false,
    readOnlyReason:
      "7-day post-consultation follow-up window ended. Book a new appointment to continue messaging.",
  };
}

function mapConversation(
  doc: Document,
  access: { canSend: boolean; readOnlyReason: string | null },
  viewerRole: AppRole,
  presence?: UserPresenceInfo
): ChatConversationEntity {
  const isPeerOnline = presence?.isOnline ?? false;
  const peerLastSeenAt = presence?.lastSeenAt ?? null;

  return {
    id: String(doc._id),
    patientUserId: String(doc.patientUserId ?? ""),
    doctorUserId: String(doc.doctorUserId ?? ""),
    doctorId: String(doc.doctorId ?? ""),
    patientName: String(doc.patientName ?? "Patient"),
    doctorName: String(doc.doctorName ?? "Doctor"),
    doctorSpecialization: String(doc.doctorSpecialization ?? ""),
    doctorImage: String(doc.doctorImage ?? ""),
    lastAppointmentId: String(doc.lastAppointmentId ?? ""),
    lastAppointmentDate: String(doc.lastAppointmentDate ?? ""),
    lastAppointmentStatus: String(doc.lastAppointmentStatus ?? "pending"),
    lastAppointmentSerial: Number(doc.lastAppointmentSerial ?? 1),
    lastMessageText: String(doc.lastMessageText ?? ""),
    lastMessageAt:
      doc.lastMessageAt instanceof Date
        ? doc.lastMessageAt.toISOString()
        : doc.lastMessageAt
          ? String(doc.lastMessageAt)
          : null,
    lastMessageSenderId: String(doc.lastMessageSenderId ?? ""),
    unreadByPatient: Number(doc.unreadByPatient ?? 0),
    unreadByDoctor: Number(doc.unreadByDoctor ?? 0),
    isPeerOnline,
    peerLastSeenAt,
    canSend: access.canSend,
    readOnlyReason: access.readOnlyReason,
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

export class MessagingService {
  private async findLatestNonCancelledAppointment(
    patientUserId: string,
    doctorUserId: string,
    doctorId?: string
  ): Promise<Document | null> {
    const db = await getDb();
    const orDoctor: Record<string, unknown>[] = [{ doctorUserId }];
    if (doctorId) {
      orDoctor.push({ doctorId });
    }
    return db
      .collection(APPOINTMENTS_COLLECTION)
      .find({
        patientUserId,
        $or: orDoctor,
        status: { $ne: "cancelled" },
      })
      .sort({ date: -1, createdAt: -1 })
      .limit(1)
      .next();
  }

  private async resolveDoctorInfo(params: {
    doctorId?: string;
    doctorUserId?: string;
  }): Promise<{
    doctorId: string;
    doctorUserId: string;
    doctorName: string;
    doctorSpecialization: string;
    doctorImage: string;
  }> {
    const db = await getDb();
    let doctorDoc: Document | null = null;
    if (params.doctorId && ObjectId.isValid(params.doctorId)) {
      doctorDoc = await db
        .collection(DOCTORS_COLLECTION)
        .findOne({ _id: new ObjectId(params.doctorId) });
    }
    if (!doctorDoc && params.doctorUserId) {
      doctorDoc = await db
        .collection(DOCTORS_COLLECTION)
        .findOne({ userId: params.doctorUserId });
    }
    if (!doctorDoc) {
      throw new AppError(404, "Doctor not found", "DOCTOR_NOT_FOUND");
    }
    return {
      doctorId: String(doctorDoc._id),
      doctorUserId: String(doctorDoc.userId ?? params.doctorUserId ?? ""),
      doctorName: String(doctorDoc.name ?? "Doctor"),
      doctorSpecialization: String(doctorDoc.specialization ?? ""),
      doctorImage: String(doctorDoc.image ?? ""),
    };
  }

  async listConversations(
    userId: string,
    role: AppRole
  ): Promise<{ conversations: ChatConversationEntity[]; totalUnread: number }> {
    const db = await getDb();
    const filter =
      role === "doctor" ? { doctorUserId: userId } : { patientUserId: userId };

    const docs = await db
      .collection(CONVERSATIONS_COLLECTION)
      .find(filter)
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .toArray();

    const peerIds = docs.map((d) =>
      role === "doctor"
        ? String(d.patientUserId ?? "")
        : String(d.doctorUserId ?? "")
    );
    const presenceMap = await presenceService.getPresenceMap(peerIds);

    const conversations: ChatConversationEntity[] = [];
    let totalUnread = 0;

    for (const doc of docs) {
      const latestAppt = await this.findLatestNonCancelledAppointment(
        String(doc.patientUserId ?? ""),
        String(doc.doctorUserId ?? ""),
        String(doc.doctorId ?? "")
      );
      const access = computeMessagingAccess(latestAppt);
      const peerId =
        role === "doctor"
          ? String(doc.patientUserId ?? "")
          : String(doc.doctorUserId ?? "");
      const entity = mapConversation(
        doc,
        access,
        role,
        presenceMap.get(peerId)
      );
      if (latestAppt) {
        entity.lastAppointmentId = String(latestAppt._id);
        entity.lastAppointmentDate = String(latestAppt.date ?? "");
        entity.lastAppointmentStatus = String(latestAppt.status ?? "pending");
        entity.lastAppointmentSerial = Number(latestAppt.serialNumber ?? 1);
      }
      totalUnread +=
        role === "doctor" ? entity.unreadByDoctor : entity.unreadByPatient;
      conversations.push(entity);
    }

    return { conversations, totalUnread };
  }

  async getOrCreateConversation(params: {
    actorUserId: string;
    actorRole: AppRole;
    actorName: string;
    rawInput: unknown;
  }): Promise<ChatConversationEntity> {
    const input = createConversationSchema.parse(params.rawInput);
    const db = await getDb();

    let patientUserId = params.actorUserId;
    let patientName = params.actorName;
    let doctorInfo: Awaited<ReturnType<typeof this.resolveDoctorInfo>>;

    if (params.actorRole === "doctor") {
      if (!input.patientUserId) {
        throw new AppError(400, "patientUserId is required", "MISSING_PATIENT");
      }
      patientUserId = input.patientUserId;
      doctorInfo = await this.resolveDoctorInfo({
        doctorUserId: params.actorUserId,
        doctorId: input.doctorId,
      });

      if (ObjectId.isValid(patientUserId)) {
        const pDoc = await db
          .collection(USERS_COLLECTION)
          .findOne({ _id: new ObjectId(patientUserId) });
        if (pDoc?.name) patientName = String(pDoc.name);
      }
    } else {
      if (!input.doctorId && !input.doctorUserId) {
        throw new AppError(400, "doctorId is required", "MISSING_DOCTOR");
      }
      doctorInfo = await this.resolveDoctorInfo({
        doctorId: input.doctorId,
        doctorUserId: input.doctorUserId,
      });
    }

    const latestAppt = await this.findLatestNonCancelledAppointment(
      patientUserId,
      doctorInfo.doctorUserId,
      doctorInfo.doctorId
    );
    if (!latestAppt) {
      throw new AppError(
        403,
        "You must have a booked appointment with this doctor to start messaging.",
        "APPOINTMENT_REQUIRED"
      );
    }

    if (latestAppt.patientName && params.actorRole === "doctor") {
      patientName = String(latestAppt.patientName);
    }

    const col = db.collection(CONVERSATIONS_COLLECTION);
    const existing = await col.findOne({
      patientUserId,
      doctorUserId: doctorInfo.doctorUserId,
    });

    const access = computeMessagingAccess(latestAppt);
    const now = new Date();
    const peerId =
      params.actorRole === "doctor" ? patientUserId : doctorInfo.doctorUserId;
    const presenceMap = await presenceService.getPresenceMap([peerId]);

    if (existing) {
      await col.updateOne(
        { _id: existing._id },
        {
          $set: {
            lastAppointmentId: String(latestAppt._id),
            lastAppointmentDate: String(latestAppt.date ?? ""),
            lastAppointmentStatus: String(latestAppt.status ?? "pending"),
            lastAppointmentSerial: Number(latestAppt.serialNumber ?? 1),
            doctorName: doctorInfo.doctorName,
            doctorSpecialization: doctorInfo.doctorSpecialization,
            doctorImage: doctorInfo.doctorImage,
            updatedAt: now,
          },
        }
      );
      const refreshed = await col.findOne({ _id: existing._id });
      return mapConversation(
        refreshed ?? existing,
        access,
        params.actorRole,
        presenceMap.get(peerId)
      );
    }

    const doc = {
      patientUserId,
      doctorUserId: doctorInfo.doctorUserId,
      doctorId: doctorInfo.doctorId,
      patientName,
      doctorName: doctorInfo.doctorName,
      doctorSpecialization: doctorInfo.doctorSpecialization,
      doctorImage: doctorInfo.doctorImage,
      lastAppointmentId: String(latestAppt._id),
      lastAppointmentDate: String(latestAppt.date ?? ""),
      lastAppointmentStatus: String(latestAppt.status ?? "pending"),
      lastAppointmentSerial: Number(latestAppt.serialNumber ?? 1),
      lastMessageText: "",
      lastMessageAt: null as Date | null,
      lastMessageSenderId: "",
      unreadByPatient: 0,
      unreadByDoctor: 0,
      createdAt: now,
      updatedAt: now,
    };

    const inserted = await col.insertOne(doc);
    return mapConversation(
      { _id: inserted.insertedId, ...doc },
      access,
      params.actorRole,
      presenceMap.get(peerId)
    );
  }

  private async assertParticipant(conversationId: string, userId: string) {
    if (!ObjectId.isValid(conversationId)) {
      throw new AppError(404, "Conversation not found", "CONVERSATION_NOT_FOUND");
    }
    const db = await getDb();
    const conv = await db
      .collection(CONVERSATIONS_COLLECTION)
      .findOne({ _id: new ObjectId(conversationId) });
    if (!conv) {
      throw new AppError(404, "Conversation not found", "CONVERSATION_NOT_FOUND");
    }
    if (conv.patientUserId !== userId && conv.doctorUserId !== userId) {
      throw new AppError(403, "Forbidden", "FORBIDDEN");
    }
    return conv;
  }

  async listMessages(params: {
    conversationId: string;
    userId: string;
    after?: string;
    limit?: number;
  }): Promise<{ messages: ChatMessageEntity[]; conversation: ChatConversationEntity }> {
    const conv = await this.assertParticipant(params.conversationId, params.userId);
    const db = await getDb();
    const limit = Math.min(100, Math.max(1, params.limit ?? 50));

    const filter: Record<string, unknown> = {
      conversationId: params.conversationId,
    };
    if (params.after) {
      const afterDate = new Date(params.after);
      if (!Number.isNaN(afterDate.getTime())) {
        filter.createdAt = { $gt: afterDate };
      }
    }

    const docs = await db
      .collection(MESSAGES_COLLECTION)
      .find(filter)
      .sort({ createdAt: 1 })
      .limit(limit)
      .toArray();

    const latestAppt = await this.findLatestNonCancelledAppointment(
      String(conv.patientUserId ?? ""),
      String(conv.doctorUserId ?? ""),
      String(conv.doctorId ?? "")
    );
    const access = computeMessagingAccess(latestAppt);

    const viewerRole: AppRole =
      conv.doctorUserId === params.userId ? "doctor" : "user";
    const peerId =
      viewerRole === "doctor"
        ? String(conv.patientUserId ?? "")
        : String(conv.doctorUserId ?? "");
    const presenceMap = await presenceService.getPresenceMap([peerId]);

    return {
      messages: docs.map(mapMessage),
      conversation: mapConversation(
        conv,
        access,
        viewerRole,
        presenceMap.get(peerId)
      ),
    };
  }

  async getConversationDetails(params: {
    conversationId: string;
    userId: string;
  }): Promise<{
    peer: {
      name: string;
      subtitle: string;
      image: string;
      email: string;
      phone: string;
      hospitalAffiliation: string;
      district: string;
      experienceYears: number;
      visitingFee: number;
      isOnline: boolean;
      lastSeenAt: string | null;
    };
    upcomingAppointments: Array<{
      id: string;
      date: string;
      serialNumber: number;
      estimatedTime: string;
      status: string;
      patientNote: string;
      visitingFee: number;
    }>;
    pastAppointments: Array<{
      id: string;
      date: string;
      serialNumber: number;
      estimatedTime: string;
      status: string;
      patientNote: string;
      visitingFee: number;
    }>;
  }> {
    const conv = await this.assertParticipant(params.conversationId, params.userId);
    const db = await getDb();

    const viewerIsDoctor = conv.doctorUserId === params.userId;
    const patientUserId = String(conv.patientUserId ?? "");
    const doctorUserId = String(conv.doctorUserId ?? "");
    const doctorId = String(conv.doctorId ?? "");
    const peerId = viewerIsDoctor ? patientUserId : doctorUserId;

    const presenceMap = await presenceService.getPresenceMap([peerId]);
    const presence = presenceMap.get(peerId);

    let peerName = viewerIsDoctor
      ? String(conv.patientName ?? "Patient")
      : String(conv.doctorName ?? "Doctor");
    let peerSubtitle = viewerIsDoctor
      ? "Patient"
      : String(conv.doctorSpecialization ?? "Specialist");
    let peerImage = viewerIsDoctor ? "" : String(conv.doctorImage ?? "");
    let peerEmail = "";
    let peerPhone = "";
    let hospitalAffiliation = "";
    let district = "";
    let experienceYears = 0;
    let visitingFee = 0;

    if (viewerIsDoctor) {
      if (ObjectId.isValid(patientUserId)) {
        const u = await db
          .collection(USERS_COLLECTION)
          .findOne({ _id: new ObjectId(patientUserId) });
        if (u) {
          if (u.name) peerName = String(u.name);
          if (u.email) peerEmail = String(u.email);
          if (u.phone) peerPhone = String(u.phone);
          if (u.image) peerImage = String(u.image);
        }
      }
    } else {
      const docFilter: Record<string, unknown>[] = [];
      if (ObjectId.isValid(doctorId)) {
        docFilter.push({ _id: new ObjectId(doctorId) });
      }
      if (doctorUserId) {
        docFilter.push({ userId: doctorUserId });
      }
      if (docFilter.length > 0) {
        const d = await db
          .collection(DOCTORS_COLLECTION)
          .findOne({ $or: docFilter });
        if (d) {
          if (d.name) peerName = String(d.name);
          if (d.specialization) peerSubtitle = String(d.specialization);
          if (d.image) peerImage = String(d.image);
          if (d.hospitalAffiliation) {
            hospitalAffiliation = String(d.hospitalAffiliation);
          }
          if (d.district) district = String(d.district);
          experienceYears = Number(d.experienceYears ?? 0);
          visitingFee = Number(d.visitingFee ?? 0);
        }
      }
    }

    const orDoctor: Record<string, unknown>[] = [];
    if (doctorUserId) orDoctor.push({ doctorUserId });
    if (doctorId) orDoctor.push({ doctorId });

    const apptDocs =
      orDoctor.length > 0 && patientUserId
        ? await db
            .collection(APPOINTMENTS_COLLECTION)
            .find({
              patientUserId,
              $or: orDoctor,
            })
            .sort({ date: -1, serialNumber: -1 })
            .limit(40)
            .toArray()
        : [];

    const mapAppt = (a: Document) => ({
      id: String(a._id),
      date: String(a.date ?? ""),
      serialNumber: Number(a.serialNumber ?? 1),
      estimatedTime: String(a.estimatedTime ?? ""),
      status: String(a.status ?? "pending"),
      patientNote: String(a.patientNote ?? ""),
      visitingFee: Number(a.visitingFee ?? 0),
    });

    const upcomingAppointments = apptDocs
      .filter((a) => a.status === "pending" || a.status === "in_progress")
      .map(mapAppt)
      .reverse();

    const pastAppointments = apptDocs
      .filter((a) => a.status === "completed" || a.status === "cancelled")
      .map(mapAppt);

    return {
      peer: {
        name: peerName,
        subtitle: peerSubtitle,
        image: peerImage,
        email: peerEmail,
        phone: peerPhone,
        hospitalAffiliation,
        district,
        experienceYears,
        visitingFee,
        isOnline: presence?.isOnline ?? false,
        lastSeenAt: presence?.lastSeenAt ?? null,
      },
      upcomingAppointments,
      pastAppointments,
    };
  }

  async getPartnerUserIds(userId: string, role: AppRole): Promise<string[]> {
    const db = await getDb();
    const filter =
      role === "doctor" ? { doctorUserId: userId } : { patientUserId: userId };
    const docs = await db
      .collection(CONVERSATIONS_COLLECTION)
      .find(filter, { projection: { patientUserId: 1, doctorUserId: 1 } })
      .toArray();
    return docs
      .map((d) =>
        role === "doctor"
          ? String(d.patientUserId ?? "")
          : String(d.doctorUserId ?? "")
      )
      .filter(Boolean);
  }

  async sendMessage(params: {
    conversationId: string;
    senderUserId: string;
    senderRole: AppRole;
    rawInput: unknown;
  }): Promise<ChatMessageEntity> {
    const input = sendMessageSchema.parse(params.rawInput);
    const conv = await this.assertParticipant(
      params.conversationId,
      params.senderUserId
    );

    const latestAppt = await this.findLatestNonCancelledAppointment(
      String(conv.patientUserId ?? ""),
      String(conv.doctorUserId ?? ""),
      String(conv.doctorId ?? "")
    );
    const access = computeMessagingAccess(latestAppt);
    if (!access.canSend) {
      throw new AppError(
        403,
        access.readOnlyReason ?? "Messaging is closed for this appointment.",
        "MESSAGING_LOCKED"
      );
    }

    const db = await getDb();
    const now = new Date();
    const senderRole: "user" | "doctor" =
      params.senderRole === "doctor" ? "doctor" : "user";

    const msgDoc = {
      conversationId: params.conversationId,
      senderUserId: params.senderUserId,
      senderRole,
      text: input.text,
      attachments: input.attachments,
      readAt: null as Date | null,
      createdAt: now,
    };

    const inserted = await db.collection(MESSAGES_COLLECTION).insertOne(msgDoc);
    const message = mapMessage({ _id: inserted.insertedId, ...msgDoc });

    const previewText =
      input.text.length > 0
        ? input.text
        : input.attachments.length === 1
          ? "📷 Photo"
          : `📷 ${input.attachments.length} Photos`;

    const unreadInc =
      senderRole === "doctor"
        ? { unreadByPatient: 1 }
        : { unreadByDoctor: 1 };

    await db.collection(CONVERSATIONS_COLLECTION).updateOne(
      { _id: conv._id },
      {
        $set: {
          lastMessageText: previewText,
          lastMessageAt: now,
          lastMessageSenderId: params.senderUserId,
          updatedAt: now,
        },
        $inc: unreadInc,
      }
    );

    const recipientRole: "user" | "doctor" =
      senderRole === "doctor" ? "user" : "doctor";
    const recipientUserId =
      recipientRole === "user"
        ? String(conv.patientUserId ?? "")
        : String(conv.doctorUserId ?? "");
    const senderName =
      senderRole === "doctor"
        ? String(conv.doctorName ?? "Doctor")
        : String(conv.patientName ?? "Patient");

    if (recipientUserId) {
      pushNotificationService
        .sendMessagePushNotification({
          recipientUserId,
          recipientRole,
          senderName,
          conversationId: params.conversationId,
          messageId: message.id,
          previewText,
        })
        .catch((err) => {
          console.error("[messaging] Failed to send push notification:", err);
        });
    }

    return message;
  }

  async markAsRead(params: {
    conversationId: string;
    userId: string;
    role: AppRole;
  }): Promise<void> {
    const conv = await this.assertParticipant(params.conversationId, params.userId);
    const db = await getDb();
    const now = new Date();

    const result = await db.collection(MESSAGES_COLLECTION).updateMany(
      {
        conversationId: params.conversationId,
        senderUserId: { $ne: params.userId },
        readAt: null,
      },
      { $set: { readAt: now } }
    );

    const resetField =
      params.role === "doctor"
        ? { unreadByDoctor: 0 }
        : { unreadByPatient: 0 };

    await db
      .collection(CONVERSATIONS_COLLECTION)
      .updateOne({ _id: conv._id }, { $set: resetField });

    if (result.modifiedCount > 0) {
      const peerId =
        params.role === "doctor"
          ? String(conv.patientUserId ?? "")
          : String(conv.doctorUserId ?? "");
      if (peerId) {
        pushNotificationService
          .sendSilentDataEvent({
            recipientUserId: peerId,
            data: {
              type: "message.read",
              conversationId: params.conversationId,
              readerUserId: params.userId,
              readAt: now.toISOString(),
            },
          })
          .catch((err) => {
            console.error("[messaging] Failed to send read sync:", err);
          });
      }
    }
  }
}

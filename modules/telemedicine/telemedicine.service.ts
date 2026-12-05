import { RtcRole, RtcTokenBuilder } from "agora-token";
import { ObjectId, type Document } from "mongodb";
import { z } from "zod";
import { getDb } from "@/core/db/mongodb";
import { AppError } from "@/core/http/response";
import type { AppRole } from "@/core/rbac/roles";
import { pushNotificationService } from "@/modules/notifications/push.service";

const APPOINTMENTS_COLLECTION = "appointments";
const CALL_SESSIONS_COLLECTION = "call_sessions";
const TOKEN_TTL_SECONDS = 3600;

export const initiateCallSchema = z.object({
  appointmentId: z.string().trim().min(1, "appointmentId is required"),
  callType: z.enum(["video", "audio"]).default("video"),
});

export const endCallSchema = z.object({
  action: z.enum(["reject", "end", "miss"]).default("end"),
});

export interface CallTokenResponse {
  callSessionId: string;
  appId: string;
  channelName: string;
  token: string;
  uid: number;
  appointmentId: string;
  callType: "video" | "audio";
  serialNumber: number;
  peerName: string;
  peerImage: string;
  status: string;
}

export interface NotifyNextResponse {
  notified: boolean;
  nextAppointmentId?: string;
  nextSerialNumber?: number;
  nextPatientName?: string;
  message: string;
}

function getAgoraCredentials(): { appId: string; appCertificate: string } {
  const appId = process.env.AGORA_APP_ID?.trim() ?? "";
  const appCertificate = process.env.AGORA_APP_CERTIFICATE?.trim() ?? "";
  if (!appId || !appCertificate) {
    throw new AppError(
      500,
      "Agora credentials are not configured on the server.",
      "AGORA_NOT_CONFIGURED"
    );
  }
  return { appId, appCertificate };
}

function buildAgoraToken(channelName: string, uid: number): {
  appId: string;
  token: string;
} {
  const { appId, appCertificate } = getAgoraCredentials();
  const token = RtcTokenBuilder.buildTokenWithUid(
    appId,
    appCertificate,
    channelName,
    uid,
    RtcRole.PUBLISHER,
    TOKEN_TTL_SECONDS,
    TOKEN_TTL_SECONDS
  );
  return { appId, token };
}

function toObjectId(id: string, label = "ID"): ObjectId {
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, `Invalid ${label}.`, "INVALID_ID");
  }
  return new ObjectId(id);
}

export class TelemedicineService {
  private async findAppointmentOrThrow(appointmentId: string): Promise<Document> {
    const db = await getDb();
    const doc = await db
      .collection(APPOINTMENTS_COLLECTION)
      .findOne({ _id: toObjectId(appointmentId, "appointmentId") });
    if (!doc) {
      throw new AppError(404, "Appointment not found.", "APPOINTMENT_NOT_FOUND");
    }
    return doc;
  }

  /**
   * Doctor-only: initiates a video/audio consultation call for an appointment.
   * Patients cannot call this endpoint at any cost.
   */
  async initiateCall(params: {
    doctorUserId: string;
    rawInput: unknown;
  }): Promise<CallTokenResponse> {
    const input = initiateCallSchema.parse(params.rawInput);
    const appt = await this.findAppointmentOrThrow(input.appointmentId);

    if (String(appt.doctorUserId ?? "") !== params.doctorUserId) {
      throw new AppError(
        403,
        "Only the assigned doctor can start this consultation call.",
        "FORBIDDEN"
      );
    }

    const apptStatus = String(appt.status ?? "pending");
    if (apptStatus !== "pending" && apptStatus !== "in_progress") {
      throw new AppError(
        403,
        `Cannot start a call for a ${apptStatus} appointment.`,
        "APPOINTMENT_NOT_CALLABLE"
      );
    }

    const db = await getDb();
    const now = new Date();

    if (apptStatus === "pending") {
      await db.collection(APPOINTMENTS_COLLECTION).updateOne(
        { _id: appt._id },
        { $set: { status: "in_progress", updatedAt: now } }
      );
    }

    const channelName = `appt_${input.appointmentId}`;
    const doctorUid = 1;
    const { appId, token } = buildAgoraToken(channelName, doctorUid);

    const patientUserId = String(appt.patientUserId ?? "");
    const doctorName = String(appt.doctorName ?? "Doctor");
    const doctorImage = String(appt.doctorImage ?? "");
    const patientName = String(appt.patientName ?? "Patient");
    const serialNumber = Number(appt.serialNumber ?? 1);

    const sessionDoc = {
      appointmentId: input.appointmentId,
      channelName,
      callType: input.callType,
      initiatorUserId: params.doctorUserId,
      doctorUserId: params.doctorUserId,
      patientUserId,
      serialNumber,
      status: "ringing",
      createdAt: now,
      updatedAt: now,
    };

    const inserted = await db
      .collection(CALL_SESSIONS_COLLECTION)
      .insertOne(sessionDoc);
    const callSessionId = inserted.insertedId.toString();

    if (patientUserId) {
      pushNotificationService
        .sendIncomingCallPushNotification({
          recipientUserId: patientUserId,
          callSessionId,
          appointmentId: input.appointmentId,
          channelName,
          callType: input.callType,
          callerName: doctorName,
          callerImage: doctorImage,
          serialNumber,
        })
        .catch((err) => {
          console.error("[telemedicine] Incoming call push failed:", err);
        });
    }

    return {
      callSessionId,
      appId,
      channelName,
      token,
      uid: doctorUid,
      appointmentId: input.appointmentId,
      callType: input.callType,
      serialNumber,
      peerName: patientName,
      peerImage: "",
      status: "ringing",
    };
  }

  /**
   * Doctor or Patient participant joins an active/ringing call session.
   */
  async joinCall(params: {
    callSessionId: string;
    actorUserId: string;
    actorRole: AppRole;
  }): Promise<CallTokenResponse> {
    const db = await getDb();
    const session = await db
      .collection(CALL_SESSIONS_COLLECTION)
      .findOne({ _id: toObjectId(params.callSessionId, "callSessionId") });

    if (!session) {
      throw new AppError(404, "Call session not found.", "CALL_NOT_FOUND");
    }

    const doctorUserId = String(session.doctorUserId ?? "");
    const patientUserId = String(session.patientUserId ?? "");
    if (
      params.actorUserId !== doctorUserId &&
      params.actorUserId !== patientUserId
    ) {
      throw new AppError(403, "Access denied to this call.", "FORBIDDEN");
    }

    const status = String(session.status ?? "");
    if (status !== "ringing" && status !== "active") {
      throw new AppError(
        410,
        "This call has already ended.",
        "CALL_ALREADY_ENDED"
      );
    }

    const now = new Date();
    if (status === "ringing") {
      await db.collection(CALL_SESSIONS_COLLECTION).updateOne(
        { _id: session._id },
        {
          $set: {
            status: "active",
            startedAt: now,
            updatedAt: now,
          },
        }
      );

      pushNotificationService
        .sendSilentDataEvent({
          recipientUserId: doctorUserId,
          data: {
            type: "call.accepted",
            callSessionId: params.callSessionId,
            appointmentId: String(session.appointmentId ?? ""),
            acceptedByUserId: params.actorUserId,
          },
        })
        .catch((err) => {
          console.error("[telemedicine] call.accepted sync failed:", err);
        });
    }

    const appt = await this.findAppointmentOrThrow(
      String(session.appointmentId ?? "")
    );
    const isDoctor =
      params.actorRole === "doctor" || params.actorUserId === doctorUserId;
    const uid = isDoctor ? 1 : 2;
    const channelName = String(session.channelName ?? "");
    const { appId, token } = buildAgoraToken(channelName, uid);

    return {
      callSessionId: params.callSessionId,
      appId,
      channelName,
      token,
      uid,
      appointmentId: String(session.appointmentId ?? ""),
      callType: session.callType === "audio" ? "audio" : "video",
      serialNumber: Number(session.serialNumber ?? appt.serialNumber ?? 1),
      peerName: isDoctor
        ? String(appt.patientName ?? "Patient")
        : String(appt.doctorName ?? "Doctor"),
      peerImage: isDoctor ? "" : String(appt.doctorImage ?? ""),
      status: "active",
    };
  }

  /**
   * Ends, rejects, or marks a call session as missed.
   */
  async updateCallStatus(params: {
    callSessionId: string;
    actorUserId: string;
    rawInput: unknown;
  }): Promise<{ status: string; durationSeconds: number }> {
    const input = endCallSchema.parse(params.rawInput);
    const db = await getDb();
    const session = await db
      .collection(CALL_SESSIONS_COLLECTION)
      .findOne({ _id: toObjectId(params.callSessionId, "callSessionId") });

    if (!session) {
      throw new AppError(404, "Call session not found.", "CALL_NOT_FOUND");
    }

    const doctorUserId = String(session.doctorUserId ?? "");
    const patientUserId = String(session.patientUserId ?? "");
    if (
      params.actorUserId !== doctorUserId &&
      params.actorUserId !== patientUserId
    ) {
      throw new AppError(403, "Access denied to this call.", "FORBIDDEN");
    }

    const currentStatus = String(session.status ?? "");
    if (
      currentStatus === "ended" ||
      currentStatus === "rejected" ||
      currentStatus === "missed"
    ) {
      return {
        status: currentStatus,
        durationSeconds: Number(session.durationSeconds ?? 0),
      };
    }

    const nextStatus =
      input.action === "reject"
        ? "rejected"
        : input.action === "miss"
          ? "missed"
          : "ended";

    const now = new Date();
    const startedAt =
      session.startedAt instanceof Date ? session.startedAt : null;
    const durationSeconds = startedAt
      ? Math.max(0, Math.round((now.getTime() - startedAt.getTime()) / 1000))
      : 0;

    await db.collection(CALL_SESSIONS_COLLECTION).updateOne(
      { _id: session._id },
      {
        $set: {
          status: nextStatus,
          endedAt: now,
          endedByUserId: params.actorUserId,
          durationSeconds,
          updatedAt: now,
        },
      }
    );

    const eventType = nextStatus === "rejected" ? "call.rejected" : "call.ended";
    const peerUserId =
      params.actorUserId === doctorUserId ? patientUserId : doctorUserId;
    if (peerUserId) {
      pushNotificationService
        .sendSilentDataEvent({
          recipientUserId: peerUserId,
          data: {
            type: eventType,
            callSessionId: params.callSessionId,
            appointmentId: String(session.appointmentId ?? ""),
            status: nextStatus,
            durationSeconds: String(durationSeconds),
            endedByUserId: params.actorUserId,
          },
        })
        .catch((err) => {
          console.error(`[telemedicine] ${eventType} sync failed:`, err);
        });
    }

    return { status: nextStatus, durationSeconds };
  }

  /**
   * Doctor-only: notifies the next pending serial patient (~5 mins before call).
   */
  async notifyNextPatient(params: {
    currentAppointmentId: string;
    doctorUserId: string;
  }): Promise<NotifyNextResponse> {
    const current = await this.findAppointmentOrThrow(
      params.currentAppointmentId
    );
    if (String(current.doctorUserId ?? "") !== params.doctorUserId) {
      throw new AppError(403, "Forbidden", "FORBIDDEN");
    }

    const db = await getDb();
    const nextAppt = await db
      .collection(APPOINTMENTS_COLLECTION)
      .find({
        doctorId: current.doctorId,
        date: current.date,
        status: "pending",
        serialNumber: { $gt: Number(current.serialNumber ?? 0) },
      })
      .sort({ serialNumber: 1 })
      .limit(1)
      .next();

    if (!nextAppt) {
      return {
        notified: false,
        message: "No pending patient remaining in today's queue.",
      };
    }

    const now = new Date();
    await db.collection(APPOINTMENTS_COLLECTION).updateOne(
      { _id: nextAppt._id },
      { $set: { notifiedNextAt: now, updatedAt: now } }
    );

    const nextAppointmentId = nextAppt._id.toString();
    const nextSerialNumber = Number(nextAppt.serialNumber ?? 1);
    const nextPatientName = String(nextAppt.patientName ?? "Patient");
    const nextPatientUserId = String(nextAppt.patientUserId ?? "");
    const doctorName = String(current.doctorName ?? "Doctor");

    if (nextPatientUserId) {
      pushNotificationService
        .sendUpNextAppointmentPushNotification({
          recipientUserId: nextPatientUserId,
          appointmentId: nextAppointmentId,
          doctorName,
          serialNumber: nextSerialNumber,
        })
        .catch((err) => {
          console.error("[telemedicine] Notify-next push failed:", err);
        });
    }

    return {
      notified: true,
      nextAppointmentId,
      nextSerialNumber,
      nextPatientName,
      message: `Notified Serial #${nextSerialNumber} (${nextPatientName}).`,
    };
  }
}

export const telemedicineService = new TelemedicineService();

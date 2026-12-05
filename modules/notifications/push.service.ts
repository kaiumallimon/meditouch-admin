import { z } from "zod";
import { getDb } from "@/core/db/mongodb";
import { getFirebaseMessaging } from "@/core/firebase/firebase-admin";

const DEVICE_TOKENS_COLLECTION = "device_tokens";

export const registerDeviceSchema = z.object({
  token: z.string().trim().min(10, "Invalid FCM token"),
  platform: z.enum(["android", "ios", "web"]).default("android"),
});

export const unregisterDeviceSchema = z.object({
  token: z.string().trim().min(10, "Invalid FCM token"),
});

export class PushNotificationService {
  async registerDeviceToken(params: {
    userId: string;
    rawInput: unknown;
  }): Promise<void> {
    const input = registerDeviceSchema.parse(params.rawInput);
    const db = await getDb();
    const now = new Date();

    await db.collection(DEVICE_TOKENS_COLLECTION).updateOne(
      { token: input.token },
      {
        $set: {
          userId: params.userId,
          platform: input.platform,
          updatedAt: now,
        },
        $setOnInsert: {
          token: input.token,
          createdAt: now,
        },
      },
      { upsert: true }
    );
  }

  async unregisterDeviceToken(params: {
    userId: string;
    rawInput: unknown;
  }): Promise<void> {
    const input = unregisterDeviceSchema.parse(params.rawInput);
    const db = await getDb();
    await db.collection(DEVICE_TOKENS_COLLECTION).deleteOne({
      token: input.token,
      userId: params.userId,
    });
  }

  private async sendToUserTokens(params: {
    recipientUserId: string;
    title: string;
    body: string;
    data: Record<string, string>;
    tag: string;
  }): Promise<void> {
    const messaging = getFirebaseMessaging();
    if (!messaging) return;

    const db = await getDb();
    const docs = await db
      .collection(DEVICE_TOKENS_COLLECTION)
      .find({ userId: params.recipientUserId })
      .project({ token: 1 })
      .toArray();

    const tokens = docs
      .map((d) => String(d.token ?? ""))
      .filter((t) => t.length > 0);
    if (tokens.length === 0) return;

    const response = await messaging.sendEachForMulticast({
      tokens,
      notification: {
        title: params.title,
        body: params.body,
      },
      data: params.data,
      android: {
        priority: "high",
        notification: {
          channelId: "meditouch_messages",
          tag: params.tag,
          sound: "default",
          clickAction: "FLUTTER_NOTIFICATION_CLICK",
        },
      },
      apns: {
        payload: {
          aps: {
            sound: "default",
            threadId: params.tag,
          },
        },
      },
    });

    const staleTokens: string[] = [];
    response.responses.forEach((res, idx) => {
      if (res.success) return;
      const code = res.error?.code;
      if (
        code === "messaging/registration-token-not-registered" ||
        code === "messaging/invalid-registration-token"
      ) {
        staleTokens.push(tokens[idx]);
      }
    });

    if (staleTokens.length > 0) {
      await db.collection(DEVICE_TOKENS_COLLECTION).deleteMany({
        token: { $in: staleTokens },
      });
    }
  }

  /**
   * Sends a silent data-only FCM message (no system tray notification)
   * for foreground real-time sync (read receipts, call state, presence).
   */
  async sendSilentDataEvent(params: {
    recipientUserId: string;
    data: Record<string, string>;
  }): Promise<void> {
    const messaging = getFirebaseMessaging();
    if (!messaging) return;

    const db = await getDb();
    const docs = await db
      .collection(DEVICE_TOKENS_COLLECTION)
      .find({ userId: params.recipientUserId })
      .project({ token: 1 })
      .toArray();

    const tokens = docs
      .map((d) => String(d.token ?? ""))
      .filter((t) => t.length > 0);
    if (tokens.length === 0) return;

    const response = await messaging.sendEachForMulticast({
      tokens,
      data: params.data,
      android: { priority: "high" },
      apns: {
        headers: { "apns-priority": "5" },
        payload: { aps: { contentAvailable: true } },
      },
    });

    const staleTokens: string[] = [];
    response.responses.forEach((res, idx) => {
      if (res.success) return;
      const code = res.error?.code;
      if (
        code === "messaging/registration-token-not-registered" ||
        code === "messaging/invalid-registration-token"
      ) {
        staleTokens.push(tokens[idx]);
      }
    });

    if (staleTokens.length > 0) {
      await db.collection(DEVICE_TOKENS_COLLECTION).deleteMany({
        token: { $in: staleTokens },
      });
    }
  }

  async sendMessagePushNotification(params: {
    recipientUserId: string;
    recipientRole: "user" | "doctor";
    senderName: string;
    conversationId: string;
    messageId: string;
    previewText: string;
  }): Promise<void> {
    await this.sendToUserTokens({
      recipientUserId: params.recipientUserId,
      title: params.senderName,
      body: params.previewText,
      tag: params.conversationId,
      data: {
        type: "chat_message",
        conversationId: params.conversationId,
        messageId: params.messageId,
        senderName: params.senderName,
        recipientRole: params.recipientRole,
      },
    });
  }

  async sendIncomingCallPushNotification(params: {
    recipientUserId: string;
    callSessionId: string;
    appointmentId: string;
    channelName: string;
    callType: "video" | "audio";
    callerName: string;
    callerImage: string;
    serialNumber: number;
  }): Promise<void> {
    const label =
      params.callType === "video"
        ? "Incoming Video Consultation"
        : "Incoming Audio Consultation";
    await this.sendToUserTokens({
      recipientUserId: params.recipientUserId,
      title: params.callerName,
      body: `${label} · Serial #${params.serialNumber}`,
      tag: `call_${params.callSessionId}`,
      data: {
        type: "incoming_call",
        callSessionId: params.callSessionId,
        appointmentId: params.appointmentId,
        channelName: params.channelName,
        callType: params.callType,
        callerName: params.callerName,
        callerImage: params.callerImage,
        serialNumber: String(params.serialNumber),
      },
    });
  }

  async sendUpNextAppointmentPushNotification(params: {
    recipientUserId: string;
    appointmentId: string;
    doctorName: string;
    serialNumber: number;
  }): Promise<void> {
    await this.sendToUserTokens({
      recipientUserId: params.recipientUserId,
      title: `${params.doctorName} — Your turn is next`,
      body: `Your consultation (Serial #${params.serialNumber}) will start within 5 minutes. Please stay ready.`,
      tag: `appt_next_${params.appointmentId}`,
      data: {
        type: "appointment_up_next",
        appointmentId: params.appointmentId,
        doctorName: params.doctorName,
        serialNumber: String(params.serialNumber),
      },
    });
  }

  async sendPrescriptionReadyPushNotification(params: {
    recipientUserId: string;
    appointmentId: string;
    doctorName: string;
  }): Promise<void> {
    await this.sendToUserTokens({
      recipientUserId: params.recipientUserId,
      title: `${params.doctorName} issued your e-Prescription`,
      body: "Tap to view your prescribed medicines, tests, and advice.",
      tag: `rx_${params.appointmentId}`,
      data: {
        type: "prescription_ready",
        appointmentId: params.appointmentId,
        doctorName: params.doctorName,
      },
    });
  }
}

export const pushNotificationService = new PushNotificationService();

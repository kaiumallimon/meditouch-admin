import { getDb } from "@/core/db/mongodb";
import type { AppRole } from "@/core/rbac/roles";
import { pushNotificationService } from "@/modules/notifications/push.service";

const PRESENCE_COLLECTION = "user_presence";
const CONVERSATIONS_COLLECTION = "conversations";
const ONLINE_TTL_MS = 50_000;

export interface UserPresenceInfo {
  isOnline: boolean;
  lastSeenAt: string | null;
}

export class PresenceService {
  async touchPresence(params: {
    userId: string;
    role: AppRole;
    isOnline: boolean;
  }): Promise<UserPresenceInfo> {
    const db = await getDb();
    const now = new Date();
    const existing = await db
      .collection(PRESENCE_COLLECTION)
      .findOne({ userId: params.userId });

    const wasOnline =
      existing != null &&
      existing.isOnline === true &&
      existing.lastSeenAt instanceof Date &&
      now.getTime() - existing.lastSeenAt.getTime() < ONLINE_TTL_MS;

    await db.collection(PRESENCE_COLLECTION).updateOne(
      { userId: params.userId },
      {
        $set: {
          userId: params.userId,
          isOnline: params.isOnline,
          lastSeenAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );

    const lastSeenIso = now.toISOString();

    if (wasOnline !== params.isOnline) {
      this.broadcastPresenceToPartners(
        params.userId,
        params.role,
        params.isOnline,
        lastSeenIso
      ).catch((err) => {
        console.error("[presence] Broadcast failed:", err);
      });
    }

    return {
      isOnline: params.isOnline,
      lastSeenAt: params.isOnline ? null : lastSeenIso,
    };
  }

  async getPresenceMap(
    userIds: string[]
  ): Promise<Map<string, UserPresenceInfo>> {
    const unique = Array.from(new Set(userIds.filter(Boolean)));
    const result = new Map<string, UserPresenceInfo>();
    if (unique.length === 0) return result;

    const db = await getDb();
    const docs = await db
      .collection(PRESENCE_COLLECTION)
      .find({ userId: { $in: unique } })
      .toArray();

    const nowMs = Date.now();
    for (const doc of docs) {
      const uid = String(doc.userId ?? "");
      if (!uid) continue;
      const lastSeen =
        doc.lastSeenAt instanceof Date ? doc.lastSeenAt : null;
      const isOnline =
        doc.isOnline === true &&
        lastSeen != null &&
        nowMs - lastSeen.getTime() < ONLINE_TTL_MS;

      result.set(uid, {
        isOnline,
        lastSeenAt: !isOnline && lastSeen ? lastSeen.toISOString() : null,
      });
    }
    return result;
  }

  private async broadcastPresenceToPartners(
    userId: string,
    role: AppRole,
    isOnline: boolean,
    lastSeenAt: string
  ): Promise<void> {
    const db = await getDb();
    const field = role === "doctor" ? "doctorUserId" : "patientUserId";
    const docs = await db
      .collection(CONVERSATIONS_COLLECTION)
      .find({ [field]: userId })
      .project({ patientUserId: 1, doctorUserId: 1 })
      .toArray();

    const partnerIds = docs
      .map((d) =>
        role === "doctor"
          ? String(d.patientUserId ?? "")
          : String(d.doctorUserId ?? "")
      )
      .filter(Boolean);

    if (partnerIds.length === 0) return;

    await Promise.allSettled(
      partnerIds.map((partnerId) =>
        pushNotificationService.sendSilentDataEvent({
          recipientUserId: partnerId,
          data: {
            type: "presence.updated",
            userId,
            isOnline: String(isOnline),
            lastSeenAt,
          },
        })
      )
    );
  }
}

export const presenceService = new PresenceService();

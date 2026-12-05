import { getDb } from "@/core/db/mongodb";

const CALL_SESSIONS_COLLECTION = "call_sessions";
const APPOINTMENTS_COLLECTION = "appointments";
const FREE_TIER_MINUTES_PER_MONTH = 10_000;

export interface DailyAgoraUsagePoint {
  date: string;
  calls: number;
  billedMinutes: number;
}

export interface AgoraSessionRow {
  id: string;
  appointmentId: string;
  channelName: string;
  doctorName: string;
  patientName: string;
  serialNumber: number;
  callType: "video" | "audio";
  status: string;
  durationSeconds: number;
  billedMinutes: number;
  createdAt: string;
}

export interface AgoraUsageSummary {
  isConfigured: boolean;
  freeTierLimitMinutes: number;
  monthBilledMinutes: number;
  monthCallMinutes: number;
  remainingFreeMinutes: number;
  freeTierPercent: number;
  totalCallsMonth: number;
  completedCallsMonth: number;
  activeCallsNow: number;
  missedOrRejectedMonth: number;
  videoCallsMonth: number;
  audioCallsMonth: number;
  dailyUsage: DailyAgoraUsagePoint[];
  recentSessions: AgoraSessionRow[];
}

export class AgoraUsageService {
  async getUsageSummary(): Promise<AgoraUsageSummary> {
    const db = await getDb();
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

    const [monthDocs, recentDocs] = await Promise.all([
      db
        .collection(CALL_SESSIONS_COLLECTION)
        .find({ createdAt: { $gte: monthStart } })
        .sort({ createdAt: 1 })
        .toArray(),
      db
        .collection(CALL_SESSIONS_COLLECTION)
        .find({})
        .sort({ createdAt: -1 })
        .limit(25)
        .toArray(),
    ]);

    const apptIds = Array.from(
      new Set(
        recentDocs
          .map((d) => String(d.appointmentId ?? ""))
          .filter(Boolean)
      )
    );

    const apptMap = new Map<
      string,
      { doctorName: string; patientName: string; serialNumber: number }
    >();

    if (apptIds.length > 0) {
      const { ObjectId } = await import("mongodb");
      const validIds = apptIds
        .filter((id) => ObjectId.isValid(id))
        .map((id) => new ObjectId(id));
      if (validIds.length > 0) {
        const appts = await db
          .collection(APPOINTMENTS_COLLECTION)
          .find({ _id: { $in: validIds } })
          .project({ doctorName: 1, patientName: 1, serialNumber: 1 })
          .toArray();
        for (const a of appts) {
          apptMap.set(String(a._id), {
            doctorName: String(a.doctorName ?? "Doctor"),
            patientName: String(a.patientName ?? "Patient"),
            serialNumber: Number(a.serialNumber ?? 1),
          });
        }
      }
    }

    let monthSeconds = 0;
    let completedCallsMonth = 0;
    let activeCallsNow = 0;
    let missedOrRejectedMonth = 0;
    let videoCallsMonth = 0;
    let audioCallsMonth = 0;
    const dailyMap = new Map<string, { calls: number; seconds: number }>();

    for (const doc of monthDocs) {
      const status = String(doc.status ?? "");
      const callType = doc.callType === "audio" ? "audio" : "video";
      const dur = Math.max(0, Number(doc.durationSeconds ?? 0));
      monthSeconds += dur;

      if (callType === "audio") audioCallsMonth++;
      else videoCallsMonth++;

      if (status === "ended") completedCallsMonth++;
      else if (status === "active" || status === "ringing") activeCallsNow++;
      else if (status === "missed" || status === "rejected") {
        missedOrRejectedMonth++;
      }

      const created =
        doc.createdAt instanceof Date ? doc.createdAt : new Date();
      const dayKey = created.toISOString().slice(0, 10);
      const prev = dailyMap.get(dayKey) ?? { calls: 0, seconds: 0 };
      prev.calls += 1;
      prev.seconds += dur;
      dailyMap.set(dayKey, prev);
    }

    const monthCallMinutes = Math.round((monthSeconds / 60) * 10) / 10;
    // Agora bills per participant (2 participants in 1-on-1 telemedicine)
    const monthBilledMinutes = Math.ceil((monthSeconds * 2) / 60);
    const remainingFreeMinutes = Math.max(
      0,
      FREE_TIER_MINUTES_PER_MONTH - monthBilledMinutes
    );
    const freeTierPercent = Math.min(
      100,
      Math.round((monthBilledMinutes / FREE_TIER_MINUTES_PER_MONTH) * 1000) / 10
    );

    const dailyUsage: DailyAgoraUsagePoint[] = Array.from(dailyMap.entries()).map(
      ([date, val]) => ({
        date,
        calls: val.calls,
        billedMinutes: Math.ceil((val.seconds * 2) / 60),
      })
    );

    const recentSessions: AgoraSessionRow[] = recentDocs.map((doc) => {
      const apptId = String(doc.appointmentId ?? "");
      const apptInfo = apptMap.get(apptId);
      const dur = Math.max(0, Number(doc.durationSeconds ?? 0));
      const created =
        doc.createdAt instanceof Date
          ? doc.createdAt.toISOString()
          : String(doc.createdAt ?? new Date().toISOString());

      return {
        id: String(doc._id),
        appointmentId: apptId,
        channelName: String(doc.channelName ?? ""),
        doctorName: apptInfo?.doctorName ?? "Doctor",
        patientName: apptInfo?.patientName ?? "Patient",
        serialNumber: Number(doc.serialNumber ?? apptInfo?.serialNumber ?? 1),
        callType: doc.callType === "audio" ? "audio" : "video",
        status: String(doc.status ?? "ended"),
        durationSeconds: dur,
        billedMinutes: dur > 0 ? Math.ceil((dur * 2) / 60) : 0,
        createdAt: created,
      };
    });

    const isConfigured = Boolean(
      process.env.AGORA_APP_ID?.trim() &&
        process.env.AGORA_APP_CERTIFICATE?.trim()
    );

    return {
      isConfigured,
      freeTierLimitMinutes: FREE_TIER_MINUTES_PER_MONTH,
      monthBilledMinutes,
      monthCallMinutes,
      remainingFreeMinutes,
      freeTierPercent,
      totalCallsMonth: monthDocs.length,
      completedCallsMonth,
      activeCallsNow,
      missedOrRejectedMonth,
      videoCallsMonth,
      audioCallsMonth,
      dailyUsage,
      recentSessions,
    };
  }
}

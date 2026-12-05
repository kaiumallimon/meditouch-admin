export interface RealtimeMessageEvent {
  type:
    | "message.new"
    | "message.read"
    | "conversation.updated"
    | "presence.updated"
    | "call.incoming"
    | "call.accepted"
    | "call.rejected"
    | "call.ended"
    | "appointment.up_next";
  payload: Record<string, unknown>;
}

type Listener = (event: RealtimeMessageEvent) => void;

class MessagingBroker {
  private readonly listeners = new Map<string, Set<Listener>>();
  private readonly lastSeen = new Map<string, string>();

  isUserOnline(userId: string): boolean {
    return (this.listeners.get(userId)?.size ?? 0) > 0;
  }

  getLastSeenAt(userId: string): string | null {
    return this.lastSeen.get(userId) ?? null;
  }

  subscribe(
    userId: string,
    listener: Listener,
    onPresenceChange?: (isOnline: boolean, lastSeenAt: string | null) => void
  ): () => void {
    const wasOnline = this.isUserOnline(userId);
    let set = this.listeners.get(userId);
    if (!set) {
      set = new Set<Listener>();
      this.listeners.set(userId, set);
    }
    set.add(listener);

    if (!wasOnline && onPresenceChange) {
      onPresenceChange(true, null);
    }

    return () => {
      const current = this.listeners.get(userId);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) {
        this.listeners.delete(userId);
        const nowIso = new Date().toISOString();
        this.lastSeen.set(userId, nowIso);
        if (onPresenceChange) {
          onPresenceChange(false, nowIso);
        }
      }
    };
  }

  publishToUsers(userIds: string[], event: RealtimeMessageEvent): void {
    const unique = new Set(userIds.filter(Boolean));
    for (const userId of unique) {
      const set = this.listeners.get(userId);
      if (!set) continue;
      for (const listener of set) {
        try {
          listener(event);
        } catch {
          // Ignore individual broken stream listeners
        }
      }
    }
  }
}

const globalForBroker = globalThis as unknown as {
  __meditouchMessagingBroker?: MessagingBroker;
};

export const messagingBroker =
  globalForBroker.__meditouchMessagingBroker ?? new MessagingBroker();

if (process.env.NODE_ENV !== "production") {
  globalForBroker.__meditouchMessagingBroker = messagingBroker;
}

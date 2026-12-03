import { getDb } from "@/core/db/mongodb";
import { ROLES } from "@/core/rbac/roles";
import type {
  AdminAnalyticsSummary,
  DailyRevenuePoint,
} from "./analytics.types";

export class AnalyticsRepository {
  async getSummary(): Promise<AdminAnalyticsSummary> {
    const db = await getDb();

    const [
      totalDoctors,
      totalAgents,
      totalUsers,
      pendingEmergencies,
      pendingOrders,
      revenueOrders,
    ] = await Promise.all([
      db.collection("doctors").countDocuments(),
      db.collection("agents").countDocuments(),
      db.collection("user").countDocuments({ role: ROLES.USER }),
      db.collection("emergencies").countDocuments({ status: "pending" }),
      db.collection("orders").countDocuments({ orderStatus: "Pending" }),
      db
        .collection("orders")
        .find(
          { paymentMethod: "bKash" },
          { projection: { totalPrice: 1, orderDate: 1 } }
        )
        .toArray(),
    ]);

    let totalRevenue = 0;
    const now = new Date();
    const currentYear = now.getUTCFullYear();
    const currentMonth = now.getUTCMonth();
    const dailyMap = new Map<string, number>();

    for (const order of revenueOrders) {
      const price = Number(order.totalPrice ?? 0);
      if (Number.isFinite(price)) {
        totalRevenue += price;
      }

      if (order.orderDate) {
        const parsed = new Date(order.orderDate);
        if (
          !Number.isNaN(parsed.getTime()) &&
          parsed.getUTCFullYear() === currentYear &&
          parsed.getUTCMonth() === currentMonth
        ) {
          const dayKey = parsed.toISOString().slice(0, 10);
          dailyMap.set(dayKey, (dailyMap.get(dayKey) ?? 0) + price);
        }
      }
    }

    const dailyRevenue: DailyRevenuePoint[] = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, revenue]) => ({ date, revenue }));

    return {
      totalRevenue,
      totalAgents,
      totalUsers,
      totalDoctors,
      pendingEmergencies,
      pendingOrders,
      dailyRevenue,
    };
  }
}

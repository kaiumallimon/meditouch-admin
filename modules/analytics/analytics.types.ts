export interface DailyRevenuePoint {
  date: string;
  revenue: number;
}

export interface AdminAnalyticsSummary {
  totalRevenue: number;
  totalAgents: number;
  totalUsers: number;
  totalDoctors: number;
  pendingEmergencies: number;
  pendingOrders: number;
  dailyRevenue: DailyRevenuePoint[];
}

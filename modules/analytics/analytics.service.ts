import { AnalyticsRepository } from "./analytics.repository";
import type { AdminAnalyticsSummary } from "./analytics.types";

export class AnalyticsService {
  constructor(private readonly repo = new AnalyticsRepository()) {}

  async getDashboardSummary(): Promise<AdminAnalyticsSummary> {
    return this.repo.getSummary();
  }
}

import { AppError } from "@/core/http/response";
import { EmergenciesRepository } from "./emergencies.repository";
import { updateEmergencyStatusSchema } from "./emergencies.schema";
import type { EmergencyEntity, EmergencyStatus } from "./emergencies.types";

export class EmergenciesService {
  constructor(private readonly repo = new EmergenciesRepository()) {}

  async list(search?: string): Promise<{
    items: EmergencyEntity[];
    pendingCount: number;
  }> {
    const [items, pendingCount] = await Promise.all([
      this.repo.findAll(search?.trim()),
      this.repo.countPending(),
    ]);
    return { items, pendingCount };
  }

  async updateStatus(
    id: string,
    status: EmergencyStatus
  ): Promise<EmergencyEntity> {
    const parsed = updateEmergencyStatusSchema.parse({ status });
    const updated = await this.repo.updateStatus(id, parsed.status);
    if (!updated) {
      throw new AppError(404, "Emergency request not found", "NOT_FOUND");
    }
    return updated;
  }
}

import { AppError } from "@/core/http/response";
import { MedicinesRepository } from "./medicines.repo";
import { medicinesQuerySchema, type MedicinesQueryInput } from "./medicines.schema";
import type {
  MedicineDetailEntity,
  PaginatedMedicinesResult,
} from "./medicines.types";

export class MedicinesService {
  constructor(private readonly repo = new MedicinesRepository()) {}

  async listPaginated(
    rawQuery: Partial<Record<keyof MedicinesQueryInput, unknown>>
  ): Promise<PaginatedMedicinesResult> {
    const parsed = medicinesQuerySchema.parse(rawQuery);
    return this.repo.findPaginated(parsed);
  }

  async getMedicineDetail(idOrSlug: string): Promise<MedicineDetailEntity> {
    const detail = await this.repo.findDetailByIdOrSlug(idOrSlug);
    if (!detail) {
      throw new AppError(404, "Medicine not found", "NOT_FOUND");
    }
    return detail;
  }
}

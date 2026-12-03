import { AppError } from "@/core/http/response";
import { verifyEmailDeliverability } from "@/core/validation/email";
import { NursesRepository } from "./nurses.repository";
import {
  createNurseSchema,
  updateNurseSchema,
  type CreateNurseInput,
  type UpdateNurseInput,
} from "./nurses.schema";
import type { NurseEntity } from "./nurses.types";

export class NursesService {
  constructor(private readonly repo = new NursesRepository()) {}

  async list(search?: string): Promise<NurseEntity[]> {
    return this.repo.findAll(search?.trim());
  }

  async create(input: CreateNurseInput): Promise<NurseEntity> {
    const parsed = createNurseSchema.parse(input);
    const emailCheck = await verifyEmailDeliverability(parsed.email);
    if (!emailCheck.valid) {
      throw new AppError(400, emailCheck.reason || "Invalid email", "INVALID_EMAIL");
    }

    const now = new Date().toISOString();
    return this.repo.create({
      ...parsed,
      email: parsed.email.toLowerCase(),
      createdAt: now,
      updatedAt: now,
    });
  }

  async update(id: string, input: UpdateNurseInput): Promise<NurseEntity> {
    const parsed = updateNurseSchema.parse(input);
    const updated = await this.repo.update(id, parsed);
    if (!updated) {
      throw new AppError(404, "Nurse not found", "NOT_FOUND");
    }
    return updated;
  }

  async remove(id: string): Promise<void> {
    const deleted = await this.repo.delete(id);
    if (!deleted) {
      throw new AppError(404, "Nurse not found", "NOT_FOUND");
    }
  }
}

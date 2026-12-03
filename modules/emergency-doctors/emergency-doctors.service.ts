import { AppError } from "@/core/http/response";
import { verifyEmailDeliverability } from "@/core/validation/email";
import { EmergencyDoctorsRepository } from "./emergency-doctors.repository";
import {
  createEmergencyDoctorSchema,
  updateEmergencyDoctorSchema,
  type CreateEmergencyDoctorInput,
  type UpdateEmergencyDoctorInput,
} from "./emergency-doctors.schema";
import type { EmergencyDoctorEntity } from "./emergency-doctors.types";

export class EmergencyDoctorsService {
  constructor(private readonly repo = new EmergencyDoctorsRepository()) {}

  async list(search?: string): Promise<EmergencyDoctorEntity[]> {
    return this.repo.findAll(search?.trim());
  }

  async create(input: CreateEmergencyDoctorInput): Promise<EmergencyDoctorEntity> {
    const parsed = createEmergencyDoctorSchema.parse(input);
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

  async update(
    id: string,
    input: UpdateEmergencyDoctorInput
  ): Promise<EmergencyDoctorEntity> {
    const parsed = updateEmergencyDoctorSchema.parse(input);
    const updated = await this.repo.update(id, parsed);
    if (!updated) {
      throw new AppError(404, "Emergency doctor not found", "NOT_FOUND");
    }
    return updated;
  }

  async remove(id: string): Promise<void> {
    const deleted = await this.repo.delete(id);
    if (!deleted) {
      throw new AppError(404, "Emergency doctor not found", "NOT_FOUND");
    }
  }
}

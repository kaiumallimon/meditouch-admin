import { createPanelAccount } from "@/core/auth/create-account";
import { AppError } from "@/core/http/response";
import { sendCredentialsEmail } from "@/core/mail/mailer";
import { ROLES } from "@/core/rbac/roles";
import { verifyEmailDeliverability } from "@/core/validation/email";
import { NursesRepository } from "./nurses.repository";
import {
  createNurseSchema,
  editNurseIdentitySchema,
  setNurseStatusSchema,
  updateNurseSchema,
  type CreateNurseInput,
  type EditNurseIdentityInput,
  type SetNurseStatusInput,
  type UpdateNurseInput,
} from "./nurses.schema";
import type {
  NurseEntity,
  NurseSortOption,
  PaginatedNursesResult,
} from "./nurses.types";

export class NursesService {
  constructor(private readonly repo = new NursesRepository()) {}

  async listPaginated(params: {
    page?: number;
    limit?: number;
    search?: string;
    district?: string;
    sort?: NurseSortOption;
  }): Promise<PaginatedNursesResult> {
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(params.limit) || 10));
    return this.repo.findPaginated({
      page,
      limit,
      search: params.search?.trim(),
      district: params.district,
      sort: params.sort ?? "newest",
    });
  }

  async getNurse(id: string): Promise<NurseEntity> {
    const nurse = await this.repo.findById(id);
    if (!nurse) {
      throw new AppError(404, "Nurse not found", "NOT_FOUND");
    }
    return nurse;
  }

  async createNurse(input: CreateNurseInput): Promise<{
    nurse: NurseEntity;
    emailSent: boolean;
    emailNote?: string;
  }> {
    const parsed = createNurseSchema.parse(input);
    const emailCheck = await verifyEmailDeliverability(parsed.email);
    if (!emailCheck.valid) {
      throw new AppError(
        400,
        emailCheck.reason || "Invalid email",
        "INVALID_EMAIL"
      );
    }

    const { userId, temporaryPassword } = await createPanelAccount({
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone,
      image: parsed.image || undefined,
      role: ROLES.USER,
    });

    const now = new Date().toISOString();
    const nurse = await this.repo.create({
      userId,
      name: parsed.name,
      email: parsed.email.toLowerCase(),
      phone: parsed.phone,
      district: parsed.district,
      charge: parsed.charge,
      gender: parsed.gender,
      dob: parsed.dob,
      image: parsed.image || "",
      degrees: parsed.degrees,
      status: "active",
      createdAt: now,
      updatedAt: now,
    });

    const mailRes = await sendCredentialsEmail({
      to: nurse.email,
      name: nurse.name,
      roleLabel: "Nurse",
      temporaryPassword,
    }).catch((err: unknown) => ({
      sent: false,
      reason: err instanceof Error ? err.message : "Email dispatch failed",
    }));

    return {
      nurse,
      emailSent: mailRes.sent,
      emailNote: mailRes.reason,
    };
  }

  async updateNurse(id: string, input: UpdateNurseInput): Promise<NurseEntity> {
    const parsed = updateNurseSchema.parse(input);
    const updated = await this.repo.update(id, parsed);
    if (!updated) {
      throw new AppError(404, "Nurse not found", "NOT_FOUND");
    }
    return updated;
  }

  async setNurseStatus(
    id: string,
    input: SetNurseStatusInput
  ): Promise<NurseEntity> {
    const parsed = setNurseStatusSchema.parse(input);
    const updated = await this.repo.setStatus(id, parsed.status);
    if (!updated) {
      throw new AppError(404, "Nurse not found", "NOT_FOUND");
    }
    return updated;
  }

  async updateNurseIdentity(
    id: string,
    input: EditNurseIdentityInput
  ): Promise<NurseEntity> {
    const parsed = editNurseIdentitySchema.parse(input);
    const updated = await this.repo.updateIdentity(id, parsed);
    if (!updated) {
      throw new AppError(404, "Nurse not found", "NOT_FOUND");
    }
    return updated;
  }

  async deleteNurse(id: string): Promise<void> {
    const deleted = await this.repo.delete(id);
    if (!deleted) {
      throw new AppError(404, "Nurse not found", "NOT_FOUND");
    }
  }
}

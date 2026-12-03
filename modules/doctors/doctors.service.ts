import { createPanelAccount } from "@/core/auth/create-account";
import { AppError } from "@/core/http/response";
import { sendCredentialsEmail } from "@/core/mail/mailer";
import { ROLES } from "@/core/rbac/roles";
import { verifyEmailDeliverability } from "@/core/validation/email";
import { DoctorsRepository } from "./doctors.repository";
import {
  createDoctorSchema,
  editDoctorIdentitySchema,
  setDoctorStatusSchema,
  updateDoctorSchema,
  type CreateDoctorInput,
  type EditDoctorIdentityInput,
  type SetDoctorStatusInput,
  type UpdateDoctorInput,
} from "./doctors.schema";
import type {
  DoctorEntity,
  DoctorQueryParams,
  PaginatedDoctorsResult,
} from "./doctors.types";

export class DoctorsService {
  constructor(private readonly repo = new DoctorsRepository()) {}

  async listDoctors(search?: string): Promise<DoctorEntity[]> {
    return this.repo.findAll(search?.trim());
  }

  async listPaginated(
    params: DoctorQueryParams
  ): Promise<PaginatedDoctorsResult> {
    const [pageResult, stats] = await Promise.all([
      this.repo.findPaginated({
        ...params,
        search: params.search?.trim(),
      }),
      this.repo.getStats(),
    ]);

    return {
      ...pageResult,
      stats,
    };
  }

  async getDoctor(id: string): Promise<DoctorEntity> {
    const doc = await this.repo.findById(id);
    if (!doc) {
      throw new AppError(404, "Doctor not found", "NOT_FOUND");
    }
    return doc;
  }

  async createDoctor(input: CreateDoctorInput): Promise<{
    doctor: DoctorEntity;
    emailSent: boolean;
    emailNote?: string;
  }> {
    const parsed = createDoctorSchema.parse(input);

    const emailCheck = await verifyEmailDeliverability(parsed.email);
    if (!emailCheck.valid) {
      throw new AppError(
        400,
        emailCheck.reason || "Invalid email address",
        "INVALID_EMAIL"
      );
    }

    const { userId, temporaryPassword } = await createPanelAccount({
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone,
      image: parsed.image || undefined,
      role: ROLES.DOCTOR,
    });

    const now = new Date().toISOString();
    const doctor = await this.repo.create({
      userId,
      name: parsed.name,
      email: parsed.email.toLowerCase(),
      phone: parsed.phone,
      district: parsed.district,
      dob: parsed.dob,
      gender: parsed.gender,
      degrees: parsed.degrees,
      licenseId: parsed.licenseId,
      specialization: parsed.specialization,
      visitingFee: parsed.visitingFee,
      image: parsed.image || "",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });

    const mailRes = await sendCredentialsEmail({
      to: doctor.email,
      name: doctor.name,
      roleLabel: "Doctor",
      temporaryPassword,
    }).catch((err: unknown) => ({
      sent: false,
      reason: err instanceof Error ? err.message : "Email dispatch failed",
    }));

    return {
      doctor,
      emailSent: mailRes.sent,
      emailNote: mailRes.reason,
    };
  }

  async updateDoctor(id: string, input: UpdateDoctorInput): Promise<DoctorEntity> {
    const parsed = updateDoctorSchema.parse(input);
    const updated = await this.repo.update(id, parsed);
    if (!updated) {
      throw new AppError(404, "Doctor not found", "NOT_FOUND");
    }
    return updated;
  }

  async setDoctorStatus(
    id: string,
    input: SetDoctorStatusInput
  ): Promise<DoctorEntity> {
    const parsed = setDoctorStatusSchema.parse(input);
    const updated = await this.repo.setStatus(id, parsed.status);
    if (!updated) {
      throw new AppError(404, "Doctor not found", "NOT_FOUND");
    }
    return updated;
  }

  async updateDoctorIdentity(
    id: string,
    input: EditDoctorIdentityInput
  ): Promise<DoctorEntity> {
    const parsed = editDoctorIdentitySchema.parse(input);
    const updated = await this.repo.updateIdentity(id, parsed);
    if (!updated) {
      throw new AppError(404, "Doctor not found", "NOT_FOUND");
    }
    return updated;
  }

  async deleteDoctor(id: string): Promise<void> {
    const deleted = await this.repo.delete(id);
    if (!deleted) {
      throw new AppError(404, "Doctor not found", "NOT_FOUND");
    }
  }
}

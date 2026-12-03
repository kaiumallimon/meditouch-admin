import { createPanelAccount } from "@/core/auth/create-account";
import { AppError } from "@/core/http/response";
import {
  sendCredentialsEmail,
  sendDoctorApplicationDeclinedEmail,
  sendDoctorApplicationReceivedEmail,
} from "@/core/mail/mailer";
import { ROLES } from "@/core/rbac/roles";
import { verifyEmailDeliverability } from "@/core/validation/email";
import { DoctorsRepository } from "@/modules/doctors/doctors.repository";
import { DoctorApplicationsRepository } from "./doctor-applications.repository";
import {
  declineDoctorApplicationSchema,
  submitDoctorApplicationSchema,
  type SubmitDoctorApplicationInput,
} from "./doctor-applications.schema";
import type {
  DoctorApplicationEntity,
  DoctorApplicationSortOption,
  DoctorApplicationStatus,
  PaginatedDoctorApplicationsResult,
} from "./doctor-applications.types";

export class DoctorApplicationsService {
  constructor(
    private readonly repo = new DoctorApplicationsRepository(),
    private readonly doctorsRepo = new DoctorsRepository()
  ) {}

  async submitApplication(input: SubmitDoctorApplicationInput): Promise<{
    application: DoctorApplicationEntity;
    emailSent: boolean;
  }> {
    const parsed = submitDoctorApplicationSchema.parse(input);
    const emailCheck = await verifyEmailDeliverability(parsed.email);
    if (!emailCheck.valid) {
      throw new AppError(
        400,
        emailCheck.reason || "Invalid email address",
        "INVALID_EMAIL"
      );
    }

    const nidDigits = parsed.nationalIdNumber.replace(/[\s-]/g, "");
    const checks = await this.repo.runPreChecks({
      email: parsed.email,
      licenseId: parsed.licenseId,
      nationalIdNumber: nidDigits,
      licenseExpiryDate: parsed.licenseExpiryDate,
    });

    if (!checks.emailAvailable) {
      throw new AppError(
        409,
        "An account or pending application already exists for this email address.",
        "EMAIL_TAKEN"
      );
    }
    if (!checks.licenseAvailable) {
      throw new AppError(
        409,
        "A doctor or pending application with this medical license ID already exists.",
        "LICENSE_TAKEN"
      );
    }
    if (!checks.nidAvailable) {
      throw new AppError(
        409,
        "A pending application with this National ID already exists.",
        "NID_TAKEN"
      );
    }

    const now = new Date().toISOString();
    const application = await this.repo.create({
      name: parsed.name,
      email: parsed.email.toLowerCase(),
      phone: parsed.phone,
      district: parsed.district,
      dob: parsed.dob,
      gender: parsed.gender,
      degrees: parsed.degrees,
      licenseId: parsed.licenseId,
      licensingAuthority: parsed.licensingAuthority,
      licenseIssueDate: parsed.licenseIssueDate,
      licenseExpiryDate: parsed.licenseExpiryDate,
      nationalIdNumber: nidDigits,
      specialization: parsed.specialization,
      visitingFee: parsed.visitingFee,
      hospitalAffiliation: parsed.hospitalAffiliation,
      experienceYears: parsed.experienceYears,
      languages: parsed.languages,
      bio: parsed.bio ?? "",
      image: parsed.image || "",
      licenseDocumentUrl: parsed.licenseDocumentUrl,
      nidDocumentUrl: parsed.nidDocumentUrl,
      certificateDocumentUrls: parsed.certificateDocumentUrls ?? [],
      acceptedTerms: true,
      status: "pending",
      verificationChecks: checks,
      createdAt: now,
      updatedAt: now,
    });

    const mailRes = await sendDoctorApplicationReceivedEmail({
      to: application.email,
      name: application.name,
      licenseId: application.licenseId,
    }).catch(() => ({ sent: false }));

    return {
      application,
      emailSent: mailRes.sent,
    };
  }

  async listPaginated(params: {
    page?: number;
    limit?: number;
    status?: DoctorApplicationStatus | "all";
    search?: string;
    sort?: DoctorApplicationSortOption;
  }): Promise<PaginatedDoctorApplicationsResult> {
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(params.limit) || 10));
    return this.repo.findPaginated({
      page,
      limit,
      status: params.status ?? "all",
      search: params.search?.trim(),
      sort: params.sort ?? "newest",
    });
  }

  async getApplication(id: string): Promise<DoctorApplicationEntity> {
    const app = await this.repo.findById(id);
    if (!app) {
      throw new AppError(404, "Doctor application not found", "NOT_FOUND");
    }

    if (app.status === "pending") {
      const liveChecks = await this.repo.runPreChecks({
        email: app.email,
        licenseId: app.licenseId,
        nationalIdNumber: app.nationalIdNumber,
        licenseExpiryDate: app.licenseExpiryDate,
        excludeApplicationId: app.id,
      });
      return { ...app, verificationChecks: liveChecks };
    }

    return app;
  }

  async approveApplication(
    id: string,
    reviewer: { userId: string; name: string }
  ): Promise<{
    application: DoctorApplicationEntity;
    doctorId: string;
    emailSent: boolean;
    emailNote?: string;
  }> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new AppError(404, "Doctor application not found", "NOT_FOUND");
    }
    if (existing.status !== "pending") {
      throw new AppError(
        409,
        `Application has already been ${existing.status}.`,
        "ALREADY_REVIEWED"
      );
    }

    const { userId, temporaryPassword } = await createPanelAccount({
      name: existing.name,
      email: existing.email,
      phone: existing.phone,
      image: existing.image || undefined,
      role: ROLES.DOCTOR,
    });

    const now = new Date().toISOString();
    const doctor = await this.doctorsRepo.create({
      userId,
      name: existing.name,
      email: existing.email.toLowerCase(),
      phone: existing.phone,
      district: existing.district,
      dob: existing.dob,
      gender: existing.gender,
      degrees: existing.degrees,
      licenseId: existing.licenseId,
      specialization: existing.specialization,
      visitingFee: existing.visitingFee,
      image: existing.image || "",
      status: "active",
      licensingAuthority: existing.licensingAuthority,
      licenseIssueDate: existing.licenseIssueDate,
      licenseExpiryDate: existing.licenseExpiryDate,
      nationalIdNumber: existing.nationalIdNumber,
      hospitalAffiliation: existing.hospitalAffiliation,
      experienceYears: existing.experienceYears,
      languages: existing.languages,
      bio: existing.bio,
      licenseDocumentUrl: existing.licenseDocumentUrl,
      nidDocumentUrl: existing.nidDocumentUrl,
      certificateDocumentUrls: existing.certificateDocumentUrls,
      applicationId: existing.id,
      reviewedByName: reviewer.name,
      reviewedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    const updatedApp = await this.repo.markApproved(id, {
      approvedDoctorId: doctor.id,
      reviewedBy: reviewer.userId,
      reviewedByName: reviewer.name,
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
      application: updatedApp ?? {
        ...existing,
        status: "approved",
        approvedDoctorId: doctor.id,
      },
      doctorId: doctor.id,
      emailSent: mailRes.sent,
      emailNote: mailRes.reason,
    };
  }

  async declineApplication(
    id: string,
    rawInput: { reason: string },
    reviewer: { userId: string; name: string }
  ): Promise<{
    application: DoctorApplicationEntity;
    emailSent: boolean;
    emailNote?: string;
  }> {
    const parsed = declineDoctorApplicationSchema.parse(rawInput);
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new AppError(404, "Doctor application not found", "NOT_FOUND");
    }
    if (existing.status !== "pending") {
      throw new AppError(
        409,
        `Application has already been ${existing.status}.`,
        "ALREADY_REVIEWED"
      );
    }

    const updatedApp = await this.repo.markDeclined(id, {
      reason: parsed.reason,
      reviewedBy: reviewer.userId,
      reviewedByName: reviewer.name,
    });

    const mailRes = await sendDoctorApplicationDeclinedEmail({
      to: existing.email,
      name: existing.name,
      reason: parsed.reason,
    }).catch((err: unknown) => ({
      sent: false,
      reason: err instanceof Error ? err.message : "Email dispatch failed",
    }));

    return {
      application: updatedApp ?? {
        ...existing,
        status: "declined",
        rejectionReason: parsed.reason,
      },
      emailSent: mailRes.sent,
      emailNote: mailRes.reason,
    };
  }
}

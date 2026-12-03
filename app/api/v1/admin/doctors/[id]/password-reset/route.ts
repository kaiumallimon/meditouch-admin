import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { auth } from "@/core/auth/auth";
import { AppError, fail, ok } from "@/core/http/response";
import { isSmtpConfigured } from "@/core/mail/mailer";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { maskEmail } from "@/modules/audit/audit.privacy";
import { DoctorsRepository } from "@/modules/doctors/doctors.repository";

const doctorsRepo = new DoctorsRepository();

export const POST = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "security",
    action: "doctors.password_reset",
    resourceType: "doctor",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req: NextRequest, context) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.DOCTORS_WRITE);
      const { id } = await context.params;
      const doctor = await doctorsRepo.findById(id);
      if (!doctor) {
        throw new AppError(404, "Doctor not found", "NOT_FOUND");
      }

      if (!isSmtpConfigured()) {
        throw new AppError(
          503,
          "SMTP is not configured in .env; cannot send password reset email.",
          "SMTP_NOT_CONFIGURED"
        );
      }

      const baseUrl =
        process.env.BETTER_AUTH_URL ||
        req.nextUrl.origin ||
        "http://localhost:3000";

      await auth.api.requestPasswordReset({
        body: {
          email: doctor.email.toLowerCase(),
          redirectTo: `${baseUrl}/reset-password`,
        },
        headers: req.headers,
      });

      return ok({
        sent: true,
        emailMasked: maskEmail(doctor.email),
      });
    } catch (error) {
      return fail(error);
    }
  }
);

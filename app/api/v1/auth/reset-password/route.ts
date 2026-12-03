import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { auth } from "@/core/auth/auth";
import { AppError, fail, ok } from "@/core/http/response";

const resetPasswordSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export const POST = withAudit(
  { category: "auth", action: "auth.reset_password", resourceType: "auth" },
  async (req: NextRequest) => {
    try {
      const body = await req.json();
      const parsed = resetPasswordSchema.parse(body);

      const res = await auth.api.resetPassword({
        body: {
          token: parsed.token,
          newPassword: parsed.newPassword,
        },
        headers: req.headers,
      });

      if (!res) {
        throw new AppError(
          400,
          "Invalid or expired password reset token",
          "INVALID_RESET_TOKEN"
        );
      }

      return ok({
        message: "Password has been reset successfully. You can now sign in.",
      });
    } catch (error) {
      return fail(error);
    }
  }
);

import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { auth } from "@/core/auth/auth";
import { fail, ok } from "@/core/http/response";

const forgotPasswordSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  redirectTo: z.string().url().optional(),
});

export const POST = withAudit(
  { category: "auth", action: "auth.forgot_password", resourceType: "auth" },
  async (req: NextRequest) => {
    try {
      const body = await req.json();
      const parsed = forgotPasswordSchema.parse(body);
      const baseUrl =
        process.env.BETTER_AUTH_URL ||
        req.nextUrl.origin ||
        "http://localhost:3000";

      await auth.api
        .requestPasswordReset({
          body: {
            email: parsed.email.toLowerCase(),
            redirectTo: parsed.redirectTo || `${baseUrl}/reset-password`,
          },
          headers: req.headers,
        })
        .catch(() => {});

      // Always return a generic success response to prevent account enumeration
      return ok({
        message:
          "If an account exists for this email, a password reset link has been sent.",
      });
    } catch (error) {
      return fail(error);
    }
  }
);

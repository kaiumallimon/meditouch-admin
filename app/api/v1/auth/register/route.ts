import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { auth } from "@/core/auth/auth";
import { AppError, fail } from "@/core/http/response";
import { PANELS, ROLES } from "@/core/rbac/roles";
import { verifyEmailDeliverability } from "@/core/validation/email";

const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  phone: z.string().min(6).max(20).optional(),
  panel: z.literal(PANELS.FLUTTER_USER).default(PANELS.FLUTTER_USER),
});

export const POST = withAudit(
  { category: "auth", action: "auth.register", resourceType: "user" },
  async (req: NextRequest) => {
    try {
    const body = await req.json();
    const parsed = registerSchema.parse(body);

    const emailCheck = await verifyEmailDeliverability(parsed.email);
    if (!emailCheck.valid) {
      throw new AppError(
        400,
        emailCheck.reason || "Invalid email address",
        "INVALID_EMAIL"
      );
    }

    const authResponse = await auth.api.signUpEmail({
      body: {
        name: parsed.name,
        email: parsed.email,
        password: parsed.password,
        phone: parsed.phone,
      },
      headers: req.headers,
      asResponse: true,
    });

    if (!authResponse.ok) {
      const errBody = await authResponse.json().catch(() => ({}));
      throw new AppError(
        authResponse.status,
        (errBody as { message?: string }).message || "Registration failed",
        "REGISTRATION_FAILED"
      );
    }

    const data = (await authResponse.json()) as {
      token?: string;
      user?: {
        id: string;
        email: string;
        name: string;
        role?: string;
      };
    };

    const bearerToken =
      authResponse.headers.get("set-auth-token") || data.token || null;

    return NextResponse.json(
      {
        success: true,
        data: {
          user: { ...data.user, role: data.user?.role ?? ROLES.USER },
          token: bearerToken,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return fail(error);
  }
  }
);

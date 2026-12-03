import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { auth } from "@/core/auth/auth";
import { AppError, fail } from "@/core/http/response";
import {
  isRoleAllowedForPanel,
  isValidPanel,
  PANELS,
} from "@/core/rbac/roles";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  panel: z.enum([PANELS.WEB_ADMIN, PANELS.FLUTTER_USER, PANELS.FLUTTER_DOCTOR]),
  rememberMe: z.boolean().optional().default(true),
});

export const POST = withAudit(
  { category: "auth", action: "auth.login", resourceType: "session" },
  async (req: NextRequest) => {
    try {
    const body = await req.json();
    const parsed = loginSchema.parse(body);

    if (!isValidPanel(parsed.panel)) {
      throw new AppError(400, "Invalid panel identifier", "INVALID_PANEL");
    }

    const authResponse = await auth.api.signInEmail({
      body: {
        email: parsed.email,
        password: parsed.password,
        rememberMe: parsed.rememberMe,
      },
      headers: req.headers,
      asResponse: true,
    });

    if (!authResponse.ok) {
      const errBody = await authResponse.json().catch(() => ({}));
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_CREDENTIALS",
            message:
              (errBody as { message?: string }).message ||
              "Invalid email or password",
          },
        },
        { status: authResponse.status }
      );
    }

    const data = (await authResponse.json()) as {
      token?: string;
      user?: {
        id: string;
        email: string;
        name: string;
        role?: string;
        suspended?: boolean;
        image?: string | null;
      };
    };

    const userRole = data.user?.role;

    if (data.user?.suspended || !isRoleAllowedForPanel(userRole, parsed.panel)) {
      // Immediately revoke the session so no valid token or cookie persists
      const bearerToken =
        authResponse.headers.get("set-auth-token") || data.token;
      const setCookieHeader = authResponse.headers.get("set-cookie");
      const revokeHeaders = new Headers();
      if (bearerToken) {
        revokeHeaders.set("authorization", `Bearer ${bearerToken}`);
      }
      if (setCookieHeader) {
        revokeHeaders.set("cookie", setCookieHeader);
      }
      if (bearerToken || setCookieHeader) {
        await auth.api.signOut({ headers: revokeHeaders }).catch(() => {});
      }

      if (data.user?.suspended) {
        throw new AppError(
          403,
          "Your account has been suspended. Please contact an administrator.",
          "ACCOUNT_SUSPENDED"
        );
      }

      throw new AppError(
        403,
        `Forbidden: '${userRole ?? "unknown"}' accounts cannot sign in to '${parsed.panel}'.`,
        "FORBIDDEN_PANEL"
      );
    }

    const bearerToken =
      authResponse.headers.get("set-auth-token") || data.token || null;

    const response = NextResponse.json(
      {
        success: true,
        data: {
          user: data.user,
          token: parsed.panel === PANELS.WEB_ADMIN ? undefined : bearerToken,
          panel: parsed.panel,
        },
      },
      { status: 200 }
    );

    // Forward all Better Auth Set-Cookie headers individually for web_admin
    if (parsed.panel === PANELS.WEB_ADMIN) {
      const cookies = authResponse.headers.getSetCookie();
      for (const cookie of cookies) {
        response.headers.append("set-cookie", cookie);
      }
    }

    return response;
  } catch (error) {
    return fail(error);
  }
  }
);

import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { bearer } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { createLazyMongoDb } from "@/core/db/mongodb";
import { sendPasswordResetEmail } from "@/core/mail/mailer";
import { ROLES } from "@/core/rbac/roles";

export const auth = betterAuth({
  database: mongodbAdapter(createLazyMongoDb()),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    resetPasswordTokenExpiresIn: 3600,
    async sendResetPassword({ user, url }) {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl: url,
      }).catch(() => {});
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: true,
        defaultValue: ROLES.USER,
        input: false, // Prevents public sign-up from self-assigning 'admin' or 'doctor'
      },
      adminRole: {
        type: "string",
        required: false,
        input: false,
      },
      suspended: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },
      phone: {
        type: "string",
        required: false,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5, // 5 minutes signed cookie cache
    },
  },
  plugins: [bearer(), nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;

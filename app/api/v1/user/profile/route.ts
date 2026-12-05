import { ObjectId } from "mongodb";
import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { AppError, fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  phone: z.string().trim().max(30).optional().default(""),
  gender: z.enum(["Male", "Female", "Other", ""]).optional().default(""),
  dob: z.string().trim().max(30).optional().default(""),
  bloodGroup: z.string().trim().max(10).optional().default(""),
  address: z.string().trim().max(300).optional().default(""),
  kyc: z
    .object({
      documentType: z.enum(["NID", "Passport", "Driving License"]).optional(),
      documentNumber: z.string().trim().max(60).optional(),
    })
    .optional(),
});

export const GET = withAudit(
  { category: "user", action: "user.profile.read", resourceType: "user" },
  async (req: NextRequest) => {
    try {
      const actor = await requireRole(req.headers, ROLES.USER);
      const db = await getDb();
      const userDoc = ObjectId.isValid(actor.userId)
        ? await db.collection("user").findOne({ _id: new ObjectId(actor.userId) })
        : null;

      return ok({
        profile: {
          userId: actor.userId,
          name: userDoc?.name ?? actor.name ?? "",
          email: userDoc?.email ?? actor.email ?? "",
          phone: userDoc?.phone ?? "",
          gender: userDoc?.gender ?? "",
          dob: userDoc?.dob ?? "",
          bloodGroup: userDoc?.bloodGroup ?? "",
          address: userDoc?.address ?? "",
          image: userDoc?.image ?? "",
          kyc: userDoc?.kyc
            ? {
                documentType: userDoc.kyc.documentType ?? "NID",
                documentNumber: userDoc.kyc.documentNumber ?? "",
                status: userDoc.kyc.status ?? "unverified",
                submittedAt: userDoc.kyc.submittedAt ?? "",
              }
            : {
                documentType: "NID",
                documentNumber: "",
                status: "unverified",
                submittedAt: "",
              },
        },
        panel: "flutter_user",
      });
    } catch (error) {
      return fail(error);
    }
  }
);

export const PATCH = withAudit(
  { category: "user", action: "user.profile.update", resourceType: "user" },
  async (req: NextRequest) => {
    try {
      const actor = await requireRole(req.headers, ROLES.USER);
      const body = await req.json();
      const input = updateProfileSchema.parse(body);

      if (!ObjectId.isValid(actor.userId)) {
        throw new AppError(400, "Invalid user id", "INVALID_ID");
      }

      const db = await getDb();
      const existing = await db
        .collection("user")
        .findOne({ _id: new ObjectId(actor.userId) });

      const now = new Date();
      let nextKyc = existing?.kyc ?? {
        documentType: "NID",
        documentNumber: "",
        status: "unverified",
        submittedAt: "",
      };

      if (input.kyc) {
        const docNum = (input.kyc.documentNumber ?? "").trim();
        const docType = input.kyc.documentType ?? nextKyc.documentType ?? "NID";
        if (docNum.length > 0) {
          nextKyc = {
            documentType: docType,
            documentNumber: docNum,
            status: nextKyc.status === "verified" ? "verified" : "pending",
            submittedAt: nextKyc.submittedAt || now.toISOString(),
          };
        } else {
          nextKyc = {
            documentType: docType,
            documentNumber: "",
            status: "unverified",
            submittedAt: "",
          };
        }
      }

      await db.collection("user").updateOne(
        { _id: new ObjectId(actor.userId) },
        {
          $set: {
            name: input.name,
            phone: input.phone,
            gender: input.gender,
            dob: input.dob,
            bloodGroup: input.bloodGroup,
            address: input.address,
            kyc: nextKyc,
            updatedAt: now,
          },
        }
      );

      return ok({
        profile: {
          userId: actor.userId,
          name: input.name,
          email: existing?.email ?? actor.email ?? "",
          phone: input.phone,
          gender: input.gender,
          dob: input.dob,
          bloodGroup: input.bloodGroup,
          address: input.address,
          image: existing?.image ?? "",
          kyc: nextKyc,
        },
      });
    } catch (error) {
      return fail(error);
    }
  }
);

import { ObjectId } from "mongodb";
import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { AppError, fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

const createEmergencySchema = z.object({
  service: z.string().trim().min(2).max(120).default("Emergency Assistance"),
  phone: z.string().trim().max(30).optional(),
  note: z.string().trim().max(500).optional(),
  location: z.object({
    lat: z.number().min(-90).max(90).default(23.8103),
    lng: z.number().min(-180).max(180).default(90.4125),
    address: z.string().trim().max(300).optional(),
  }),
});

export const POST = withAudit(
  { category: "operations", action: "emergency.create", resourceType: "emergency" },
  async (req: NextRequest) => {
    try {
      const actor = await requireRole(req.headers, ROLES.USER);
      const body = await req.json();
      const input = createEmergencySchema.parse(body);

      const db = await getDb();
      const userDoc = ObjectId.isValid(actor.userId)
        ? await db.collection("user").findOne({ _id: new ObjectId(actor.userId) })
        : null;

      const savedPhone = String(userDoc?.phone ?? "").trim();
      if (!savedPhone) {
        throw new AppError(
          400,
          "Please save your mobile number in your profile before using Emergency SOS.",
          "PHONE_REQUIRED"
        );
      }

      const now = new Date().toISOString();
      const doc = {
        userId: actor.userId,
        userName: userDoc?.name ?? actor.name ?? "Patient",
        userEmail: userDoc?.email ?? actor.email ?? "",
        userPhone: savedPhone,
        userImage: userDoc?.image ?? "",
        service: input.service,
        note: input.note ?? "",
        status: "pending" as const,
        location: {
          lat: input.location.lat,
          lng: input.location.lng,
          address: input.location.address ?? "",
        },
        requestTime: now,
        createdAt: now,
        updatedAt: now,
      };

      const res = await db.collection("emergencies").insertOne(doc);

      return ok(
        {
          emergency: {
            id: res.insertedId.toString(),
            ...doc,
          },
        },
        201
      );
    } catch (error) {
      return fail(error);
    }
  }
);

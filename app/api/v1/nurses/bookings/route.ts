import { ObjectId } from "mongodb";
import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { AppError, fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

const createNurseBookingSchema = z.object({
  nurseId: z.string().trim().min(1),
  startDate: z.string().trim().min(4).max(40),
  days: z.number().int().min(1).max(60).default(1),
  shift: z.enum(["day", "night", "full_day"]).default("full_day"),
  address: z.string().trim().min(3).max(300),
  phone: z.string().trim().min(6).max(30),
  notes: z.string().trim().max(500).optional().default(""),
});

export const GET = withAudit(
  { category: "operations", action: "nurse_booking.list_mine", resourceType: "nurse_booking" },
  async (req: NextRequest) => {
    try {
      const actor = await requireRole(req.headers, ROLES.USER);
      const db = await getDb();

      const docs = await db
        .collection("nurse_bookings")
        .find({ userId: actor.userId })
        .sort({ createdAt: -1 })
        .limit(50)
        .toArray();

      const bookings = docs.map((doc) => ({
        id: doc._id.toString(),
        nurseId: doc.nurseId ?? "",
        nurseName: doc.nurseName ?? "",
        nurseImage: doc.nurseImage ?? "",
        nursePhone: doc.nursePhone ?? "",
        nurseDistrict: doc.nurseDistrict ?? "",
        dailyCharge: Number(doc.dailyCharge ?? 0),
        days: Number(doc.days ?? 1),
        totalCharge: Number(doc.totalCharge ?? 0),
        shift: doc.shift ?? "full_day",
        startDate: doc.startDate ?? "",
        address: doc.address ?? "",
        phone: doc.phone ?? "",
        notes: doc.notes ?? "",
        status: doc.status ?? "pending",
        createdAt: doc.createdAt ?? new Date().toISOString(),
      }));

      return ok({ bookings });
    } catch (error) {
      return fail(error);
    }
  }
);

export const POST = withAudit(
  { category: "operations", action: "nurse_booking.create", resourceType: "nurse_booking" },
  async (req: NextRequest) => {
    try {
      const actor = await requireRole(req.headers, ROLES.USER);
      const body = await req.json();
      const input = createNurseBookingSchema.parse(body);

      if (!ObjectId.isValid(input.nurseId)) {
        throw new AppError(400, "Invalid nurse ID", "INVALID_NURSE_ID");
      }

      const db = await getDb();
      const nurse = await db.collection("nurses").findOne({
        _id: new ObjectId(input.nurseId),
        status: "active",
      });
      if (!nurse) {
        throw new AppError(404, "Nurse not found or unavailable", "NURSE_NOT_FOUND");
      }

      const userDoc = ObjectId.isValid(actor.userId)
        ? await db.collection("user").findOne({ _id: new ObjectId(actor.userId) })
        : null;

      const dailyCharge = Number(nurse.charge ?? 0);
      const totalCharge = dailyCharge * input.days;
      const now = new Date().toISOString();

      const doc = {
        userId: actor.userId,
        userName: userDoc?.name ?? actor.name ?? "Patient",
        userEmail: userDoc?.email ?? actor.email ?? "",
        nurseId: nurse._id.toString(),
        nurseName: nurse.name ?? "",
        nurseImage: nurse.image ?? "",
        nursePhone: nurse.phone ?? "",
        nurseDistrict: nurse.district ?? "",
        dailyCharge,
        days: input.days,
        totalCharge,
        shift: input.shift,
        startDate: input.startDate,
        address: input.address,
        phone: input.phone,
        notes: input.notes,
        status: "pending",
        createdAt: now,
        updatedAt: now,
      };

      const res = await db.collection("nurse_bookings").insertOne(doc);

      return ok(
        {
          booking: {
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

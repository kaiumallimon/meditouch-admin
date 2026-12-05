import { getDb } from "@/core/db/mongodb";
import { AppError } from "@/core/http/response";
import {
  AppointmentsService,
  type UserAppointmentEntity,
} from "@/modules/appointments/appointments.service";
import {
  CheckoutService,
  type DeliveryType,
  type UserOrderEntity,
} from "@/modules/checkout/checkout.service";

interface BkashSessionDoc {
  paymentID: string;
  sessionType?: "order" | "appointment";
  userId: string;
  addressId: string;
  deliveryType: DeliveryType;
  doctorId?: string;
  appointmentDate?: string;
  patientNote?: string;
  expectedAmount: number;
  status: "pending" | "completed" | "failed";
  orderId?: string;
  appointmentId?: string;
  createdAt: Date;
}

export class BkashService {
  private readonly checkoutService = new CheckoutService();
  private readonly appointmentsService = new AppointmentsService();

  private async parseBkashJson(
    res: Response,
    stage: string
  ): Promise<Record<string, unknown>> {
    const raw = await res.text();
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      const cleaned = raw.replace(/[\u0000-\u001F]+/g, " ").trim();
      try {
        return JSON.parse(cleaned) as Record<string, unknown>;
      } catch {
        throw new AppError(
          502,
          `bKash ${stage} returned invalid response (${res.status}): ${cleaned.slice(0, 140)}`,
          "BKASH_INVALID_RESPONSE"
        );
      }
    }
  }

  private getConfig() {
    const baseUrl =
      process.env.BKASH_BASE_URL ||
      "https://tokenized.sandbox.bka.sh/v1.2.0-beta";
    const username = process.env.BKASH_USERNAME || "";
    const password = process.env.BKASH_PASSWORD || "";
    const appKey = process.env.BKASH_APP_KEY || "";
    const appSecret = process.env.BKASH_APP_SECRET || "";

    if (!username || !password || !appKey || !appSecret) {
      throw new AppError(
        500,
        "bKash credentials are not configured in server .env.",
        "BKASH_NOT_CONFIGURED"
      );
    }

    return { baseUrl, username, password, appKey, appSecret };
  }

  private async grantToken(): Promise<string> {
    const cfg = this.getConfig();
    const res = await fetch(`${cfg.baseUrl}/tokenized/checkout/token/grant`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        username: cfg.username,
        password: cfg.password,
      },
      body: JSON.stringify({
        app_key: cfg.appKey,
        app_secret: cfg.appSecret,
      }),
    });

    const json = await this.parseBkashJson(res, "token/grant");
    if (!res.ok || !json?.id_token) {
      throw new AppError(
        502,
        String(
          json?.statusMessage || "Failed to authenticate with bKash gateway."
        ),
        "BKASH_GRANT_FAILED"
      );
    }
    return String(json.id_token);
  }

  async createPayment(params: {
    userId: string;
    addressId: string;
    deliveryType: DeliveryType;
    callbackUrl: string;
  }) {
    const cfg = this.getConfig();
    const prepared = await this.checkoutService.prepareCheckout(
      params.userId,
      params.addressId,
      params.deliveryType
    );

    const idToken = await this.grantToken();
    const invoice = `MT-${Date.now()}`;
    // Testing override: always charge 1.00 BDT via bKash gateway
    const amountStr = "1.00";

    const res = await fetch(`${cfg.baseUrl}/tokenized/checkout/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: idToken,
        "X-App-Key": cfg.appKey,
      },
      body: JSON.stringify({
        mode: "0011",
        payerReference: params.userId,
        callbackURL: params.callbackUrl,
        amount: amountStr,
        currency: "BDT",
        intent: "sale",
        merchantInvoiceNumber: invoice,
      }),
    });

    const json = await this.parseBkashJson(res, "checkout/create");
    if (!res.ok || !json?.paymentID || !json?.bkashURL) {
      throw new AppError(
        502,
        String(json?.statusMessage || "Unable to initiate bKash payment."),
        "BKASH_CREATE_FAILED"
      );
    }

    const db = await getDb();
    await db.collection<BkashSessionDoc>("bkash_sessions").insertOne({
      paymentID: String(json.paymentID),
      userId: params.userId,
      addressId: params.addressId,
      deliveryType: prepared.deliveryType,
      expectedAmount: prepared.totalPayable,
      status: "pending",
      createdAt: new Date(),
    });

    return {
      paymentID: String(json.paymentID),
      bkashURL: String(json.bkashURL),
      callbackURL: params.callbackUrl,
      amount: prepared.totalPayable,
    };
  }

  async executePayment(params: {
    userId: string;
    userEmail: string;
    userName: string;
    paymentID: string;
  }): Promise<UserOrderEntity> {
    const cfg = this.getConfig();
    const db = await getDb();
    const col = db.collection<BkashSessionDoc>("bkash_sessions");

    const sessionDoc = await col.findOne({
      paymentID: params.paymentID,
      userId: params.userId,
    });
    if (!sessionDoc) {
      throw new AppError(
        404,
        "bKash payment session not found.",
        "BKASH_SESSION_NOT_FOUND"
      );
    }

    if (sessionDoc.status === "completed" && sessionDoc.orderId) {
      return this.checkoutService.getUserOrderById(
        params.userId,
        sessionDoc.orderId
      );
    }

    const idToken = await this.grantToken();
    const res = await fetch(`${cfg.baseUrl}/tokenized/checkout/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: idToken,
        "X-App-Key": cfg.appKey,
      },
      body: JSON.stringify({ paymentID: params.paymentID }),
    });

    const json = await this.parseBkashJson(res, "checkout/execute");
    if (
      !res.ok ||
      json?.statusCode !== "0000" ||
      json?.transactionStatus !== "Completed"
    ) {
      await col.updateOne(
        { paymentID: params.paymentID },
        { $set: { status: "failed" } }
      );
      throw new AppError(
        400,
        String(json?.statusMessage || "bKash payment was not completed."),
        "BKASH_EXECUTE_FAILED"
      );
    }

    const order = await this.checkoutService.createOrderFromCart({
      userId: params.userId,
      userEmail: params.userEmail,
      userName: params.userName,
      addressId: sessionDoc.addressId,
      deliveryType: sessionDoc.deliveryType,
      paymentMethodLabel: "bKash",
      paymentStatus: "Paid",
      bkashPaymentId: params.paymentID,
      bkashTrxId: json?.trxID ? String(json.trxID) : undefined,
      idempotencyKey: `bkash_${params.paymentID}`,
    });

    await col.updateOne(
      { paymentID: params.paymentID },
      { $set: { status: "completed", orderId: order.id } }
    );

    return order;
  }

  async createAppointmentPayment(params: {
    userId: string;
    doctorId: string;
    date: string;
    patientNote?: string;
    callbackUrl: string;
  }) {
    const cfg = this.getConfig();
    const queue = await this.appointmentsService.validateBookingEligibility({
      userId: params.userId,
      doctorId: params.doctorId,
      date: params.date,
    });

    const idToken = await this.grantToken();
    const invoice = `MTA-${Date.now()}`;
    // Testing override: always charge 1.00 BDT via bKash gateway
    const amountStr = "1.00";

    const res = await fetch(`${cfg.baseUrl}/tokenized/checkout/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: idToken,
        "X-App-Key": cfg.appKey,
      },
      body: JSON.stringify({
        mode: "0011",
        payerReference: params.userId,
        callbackURL: params.callbackUrl,
        amount: amountStr,
        currency: "BDT",
        intent: "sale",
        merchantInvoiceNumber: invoice,
      }),
    });

    const json = await this.parseBkashJson(res, "checkout/create");
    if (!res.ok || !json?.paymentID || !json?.bkashURL) {
      throw new AppError(
        502,
        String(json?.statusMessage || "Unable to initiate bKash payment."),
        "BKASH_CREATE_FAILED"
      );
    }

    const db = await getDb();
    await db.collection<BkashSessionDoc>("bkash_sessions").insertOne({
      paymentID: String(json.paymentID),
      sessionType: "appointment",
      userId: params.userId,
      addressId: "",
      deliveryType: "inside_dhaka",
      doctorId: queue.doctor.id,
      appointmentDate: params.date,
      patientNote: params.patientNote ?? "",
      expectedAmount: queue.doctor.visitingFee,
      status: "pending",
      createdAt: new Date(),
    });

    return {
      paymentID: String(json.paymentID),
      bkashURL: String(json.bkashURL),
      callbackURL: params.callbackUrl,
      amount: queue.doctor.visitingFee,
    };
  }

  async executeAppointmentPayment(params: {
    userId: string;
    userEmail: string;
    userName: string;
    paymentID: string;
  }): Promise<UserAppointmentEntity> {
    const cfg = this.getConfig();
    const db = await getDb();
    const col = db.collection<BkashSessionDoc>("bkash_sessions");

    const sessionDoc = await col.findOne({
      paymentID: params.paymentID,
      userId: params.userId,
      sessionType: "appointment",
    });
    if (!sessionDoc || !sessionDoc.doctorId || !sessionDoc.appointmentDate) {
      throw new AppError(
        404,
        "bKash appointment payment session not found.",
        "BKASH_SESSION_NOT_FOUND"
      );
    }

    if (sessionDoc.status === "completed" && sessionDoc.appointmentId) {
      return this.appointmentsService.getUserAppointmentById(
        params.userId,
        sessionDoc.appointmentId
      );
    }

    const idToken = await this.grantToken();
    const res = await fetch(`${cfg.baseUrl}/tokenized/checkout/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: idToken,
        "X-App-Key": cfg.appKey,
      },
      body: JSON.stringify({ paymentID: params.paymentID }),
    });

    const json = await this.parseBkashJson(res, "checkout/execute");
    if (
      !res.ok ||
      json?.statusCode !== "0000" ||
      json?.transactionStatus !== "Completed"
    ) {
      await col.updateOne(
        { paymentID: params.paymentID },
        { $set: { status: "failed" } }
      );
      throw new AppError(
        400,
        String(json?.statusMessage || "bKash payment was not completed."),
        "BKASH_EXECUTE_FAILED"
      );
    }

    const appointment =
      await this.appointmentsService.createConfirmedAppointment({
        userId: params.userId,
        userEmail: params.userEmail,
        userName: params.userName,
        doctorId: sessionDoc.doctorId,
        date: sessionDoc.appointmentDate,
        patientNote: sessionDoc.patientNote,
        bkashPaymentId: params.paymentID,
        bkashTrxId: json?.trxID ? String(json.trxID) : undefined,
      });

    await col.updateOne(
      { paymentID: params.paymentID },
      { $set: { status: "completed", appointmentId: appointment.id } }
    );

    return appointment;
  }
}

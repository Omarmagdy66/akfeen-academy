import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@workspace/db";
import {
  paymentsTable,
  subscriptionsTable,
  packagesTable,
  notificationsTable,
  usersTable,
  type Payment,
} from "@workspace/db/schema";
import { sendEmail, sendWhatsApp } from "./delivery";

export interface PaymentGatewayConfig {
  stripeEnabled: boolean;
  moyasarEnabled: boolean;
  bankTransferEnabled: boolean;
  currency: string;
}

export function generateInvoiceNumber(): string {
  return `INV-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export function generateCertificateCode(): string {
  return `AKF-${new Date().getFullYear()}-${crypto.randomBytes(10).toString("hex").toUpperCase()}`;
}

export function getPaymentGatewayConfig(): PaymentGatewayConfig {
  return {
    stripeEnabled: Boolean(process.env.STRIPE_SECRET_KEY),
    moyasarEnabled: Boolean(process.env.MOYASAR_SECRET_KEY),
    bankTransferEnabled: true,
    currency: "SAR",
  };
}

export async function createStripeCheckoutSession(params: {
  paymentId: number;
  invoiceNumber: string;
  packageName: string;
  amountSar: number;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ id: string; url: string }> {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }

  const form = new URLSearchParams({
    mode: "payment",
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    customer_email: params.customerEmail,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "sar",
    "line_items[0][price_data][unit_amount]": String(
      Math.round(params.amountSar * 100),
    ),
    "line_items[0][price_data][product_data][name]": params.packageName,
    "metadata[paymentId]": String(params.paymentId),
    "metadata[invoiceNumber]": params.invoiceNumber,
  });

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  });

  const json = (await res.json().catch(() => ({}))) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };

  if (!res.ok || !json.id || !json.url) {
    throw new Error(json.error?.message ?? "تعذر إنشاء جلسة الدفع عبر Stripe");
  }

  return { id: json.id, url: json.url };
}

export function verifyStripeSignature(
  rawBody: Buffer,
  sigHeader: string,
  secret: string,
  toleranceSeconds = 300,
): boolean {
  try {
    if (!secret || !sigHeader) return false;
    const parts = sigHeader.split(",");
    let timestamp = "";
    const signatures: string[] = [];
    for (const part of parts) {
      const [k, v] = part.trim().split("=");
      if (k === "t" && v) timestamp = v;
      if (k === "v1" && v) signatures.push(v);
    }
    if (!/^\d+$/.test(timestamp) || signatures.length === 0) return false;

    const ts = Number(timestamp);
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (
      !Number.isSafeInteger(ts) ||
      Math.abs(nowSeconds - ts) > toleranceSeconds
    ) {
      return false;
    }

    const payload = `${timestamp}.${rawBody.toString("utf8")}`;
    const expected = crypto
      .createHmac("sha256", secret)
      .update(payload)
      .digest("hex");
    const expectedBuf = Buffer.from(expected, "hex");

    return signatures.some((sig) => {
      if (!/^[a-f0-9]+$/i.test(sig)) return false;
      const sigBuf = Buffer.from(sig, "hex");
      if (sigBuf.length !== expectedBuf.length) return false;
      return crypto.timingSafeEqual(sigBuf, expectedBuf);
    });
  } catch {
    return false;
  }
}

export async function activateSubscriptionForPayment(
  paymentId: number,
  extra?: { providerRef?: string | null; notes?: string | null },
): Promise<Payment | null> {
  const now = new Date();
  const endDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const updated = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(paymentsTable)
      .where(eq(paymentsTable.id, paymentId))
      .for("update")
      .limit(1);
    if (!existing) return null;

    if (existing.status !== "pending") {
      return { activated: false, payment: existing };
    }

    let subscriptionId = existing.subscriptionId;

    if (subscriptionId) {
      await tx
        .update(subscriptionsTable)
        .set({
          status: "active",
          startDate: now,
          endDate,
          updatedAt: now,
        })
        .where(eq(subscriptionsTable.id, subscriptionId));
    } else if (existing.packageId) {
      const [sub] = await tx
        .insert(subscriptionsTable)
        .values({
          studentId: existing.studentId,
          packageId: existing.packageId,
          status: "active",
          startDate: now,
          endDate,
        })
        .returning({ id: subscriptionsTable.id });
      subscriptionId = sub?.id ?? null;
    }

    const [paidPayment] = await tx
      .update(paymentsTable)
      .set({
        status: "paid",
        paidAt: existing.paidAt ?? now,
        subscriptionId,
        ...(extra?.providerRef !== undefined
          ? { providerRef: extra.providerRef }
          : {}),
        ...(extra?.notes !== undefined ? { notes: extra.notes } : {}),
        updatedAt: now,
      })
      .where(eq(paymentsTable.id, paymentId))
      .returning();

    await tx.insert(notificationsTable).values({
      userId: existing.studentId,
      type: "subscription",
      title: "تم تفعيل اشتراكك بنجاح",
      body: `تم تأكيد سداد الفاتورة رقم ${existing.invoiceNumber} وتفعيل الاشتراك لمدة 30 يوماً.`,
    });

    return { activated: true, payment: paidPayment };
  });

  if (!updated) return null;

  if (updated.activated) {
    try {
      const [[student], [pkg]] = await Promise.all([
        db
          .select({
            id: usersTable.id,
            name: usersTable.name,
            email: usersTable.email,
            phone: usersTable.phone,
          })
          .from(usersTable)
          .where(eq(usersTable.id, updated.payment.studentId))
          .limit(1),
        updated.payment.packageId
          ? db
              .select({ name: packagesTable.name })
              .from(packagesTable)
              .where(eq(packagesTable.id, updated.payment.packageId))
              .limit(1)
          : Promise.resolve([undefined]),
      ]);

      if (student) {
        const pkgLabel = pkg?.name ? `باقة ${pkg.name}` : "الاشتراك";
        const body = `السلام عليكم ${student.name}،\nتم تأكيد سداد الفاتورة رقم ${updated.payment.invoiceNumber} بقيمة ${Number(updated.payment.amount)} ${updated.payment.currency}.\nتم تفعيل ${pkgLabel} لمدة 30 يوماً بنجاح.\nبارك الله في رحلتك مع القرآن الكريم.`;
        await sendEmail({
          to: student.email,
          subject: `إيصال سداد وتفعيل الاشتراك — ${updated.payment.invoiceNumber}`,
          text: body,
          template: "payment_receipt",
          userId: student.id,
        });
        if (student.phone) {
          await sendWhatsApp({
            to: student.phone,
            body: `أكاديمية عاكفين: تم تأكيد سداد الفاتورة ${updated.payment.invoiceNumber} (${Number(updated.payment.amount)} ${updated.payment.currency}) وتفعيل ${pkgLabel} لمدة 30 يوماً.`,
            template: "payment_receipt",
            userId: student.id,
          });
        }
      }
    } catch {
      // Non-fatal
    }
  }

  return updated.payment;
}

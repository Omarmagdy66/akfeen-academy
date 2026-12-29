import { Router, type Request, type Response } from "express";
import { eq, and, desc, inArray, gte, lte, count, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@workspace/db";
import {
  paymentsTable,
  teacherPayoutsTable,
  subscriptionsTable,
  packagesTable,
  usersTable,
  teacherProfilesTable,
  studentParentRelationsTable,
  sessionsTable,
  notificationsTable,
  academySettingsTable,
  discountCouponsTable,
} from "@workspace/db/schema";
import { requireAuth, requireRole } from "../middlewares/auth";
import {
  parsePositiveInt,
  isParentOfStudent,
  canAccessStudent,
} from "../lib/helpers";
import {
  generateInvoiceNumber,
  getPaymentGatewayConfig,
  createStripeCheckoutSession,
  verifyStripeSignature,
  activateSubscriptionForPayment,
} from "../lib/payments";
import { getAppBaseUrl, sendEmail, sendWhatsApp } from "../lib/delivery";

const router = Router();

export async function stripeWebhookHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const sig = req.headers["stripe-signature"];

  if (!secret || typeof sig !== "string" || !Buffer.isBuffer(req.body)) {
    res.status(400).json({ error: "Invalid Stripe webhook signature" });
    return;
  }

  if (!verifyStripeSignature(req.body, sig, secret)) {
    res.status(400).json({ error: "Invalid Stripe webhook signature" });
    return;
  }

  let event: {
    id?: string;
    type?: string;
    data?: {
      object?: {
        id?: string;
        payment_status?: string;
        amount_total?: number;
        currency?: string;
        metadata?: { paymentId?: string };
      };
    };
  };
  try {
    event = JSON.parse(req.body.toString("utf8"));
  } catch {
    res.status(400).json({ error: "Invalid JSON payload" });
    return;
  }

  if (event.type === "checkout.session.completed") {
    const obj = event.data?.object;
    const rawPaymentId = obj?.metadata?.paymentId;
    const paymentId = parsePositiveInt(rawPaymentId);
    if (paymentId && obj?.payment_status === "paid") {
      const [paymentRow] = await db
        .select()
        .from(paymentsTable)
        .where(eq(paymentsTable.id, paymentId))
        .limit(1);

      if (paymentRow && paymentRow.provider === "stripe") {
        const expectedAmount = Math.round(Number(paymentRow.amount) * 100);
        const amountOk =
          typeof obj.amount_total === "number" &&
          obj.amount_total === expectedAmount;
        const currencyOk =
          typeof obj.currency === "string" &&
          obj.currency.toLowerCase() === paymentRow.currency.toLowerCase();
        const refOk =
          typeof obj.id === "string" &&
          (!paymentRow.providerRef || paymentRow.providerRef === obj.id);

        if (amountOk && currencyOk && refOk) {
          await activateSubscriptionForPayment(paymentId, {
            providerRef: obj.id,
          });
        }
      }
    }
  }

  res.json({ received: true });
}

router.get("/billing/my", requireRole("student", "parent"), async (req, res) => {
  const userId = req.session.userId!;
  const role = req.session.role!;

  let studentIds: number[] = [];
  if (role === "student") {
    studentIds = [userId];
  } else {
    const links = await db
      .select({ studentId: studentParentRelationsTable.studentId })
      .from(studentParentRelationsTable)
      .where(eq(studentParentRelationsTable.parentId, userId));
    studentIds = links.map((l) => l.studentId);
  }

  if (studentIds.length === 0) {
    res.json({
      subscriptions: [],
      payments: [],
      gateways: getPaymentGatewayConfig(),
    });
    return;
  }

  const [subscriptions, payments] = await Promise.all([
    db
      .select({
        id: subscriptionsTable.id,
        studentId: subscriptionsTable.studentId,
        studentName: usersTable.name,
        packageId: subscriptionsTable.packageId,
        packageName: packagesTable.name,
        priceMonthly: packagesTable.priceMonthly,
        sessionsPerWeek: packagesTable.sessionsPerWeek,
        sessionDurationMinutes: packagesTable.sessionDurationMinutes,
        startDate: subscriptionsTable.startDate,
        endDate: subscriptionsTable.endDate,
        status: subscriptionsTable.status,
        createdAt: subscriptionsTable.createdAt,
      })
      .from(subscriptionsTable)
      .innerJoin(usersTable, eq(usersTable.id, subscriptionsTable.studentId))
      .innerJoin(
        packagesTable,
        eq(packagesTable.id, subscriptionsTable.packageId),
      )
      .where(inArray(subscriptionsTable.studentId, studentIds))
      .orderBy(desc(subscriptionsTable.createdAt)),
    db
      .select({
        id: paymentsTable.id,
        invoiceNumber: paymentsTable.invoiceNumber,
        studentId: paymentsTable.studentId,
        studentName: usersTable.name,
        payerId: paymentsTable.payerId,
        subscriptionId: paymentsTable.subscriptionId,
        packageId: paymentsTable.packageId,
        packageName: packagesTable.name,
        amount: paymentsTable.amount,
        couponCode: paymentsTable.couponCode,
        discountAmount: paymentsTable.discountAmount,
        currency: paymentsTable.currency,
        provider: paymentsTable.provider,
        providerRef: paymentsTable.providerRef,
        status: paymentsTable.status,
        notes: paymentsTable.notes,
        paidAt: paymentsTable.paidAt,
        createdAt: paymentsTable.createdAt,
      })
      .from(paymentsTable)
      .innerJoin(usersTable, eq(usersTable.id, paymentsTable.studentId))
      .leftJoin(packagesTable, eq(packagesTable.id, paymentsTable.packageId))
      .where(inArray(paymentsTable.studentId, studentIds))
      .orderBy(desc(paymentsTable.createdAt)),
  ]);

  res.json({
    subscriptions,
    payments,
    gateways: getPaymentGatewayConfig(),
  });
});

function computeCouponPricing(
  coupon: typeof discountCouponsTable.$inferSelect,
  packageId: number,
  originalAmount: number,
  provider?: "stripe" | "moyasar" | "bank_transfer",
): { ok: true; discountAmount: number; finalAmount: number } | { ok: false; error: string } {
  if (!coupon.isActive) {
    return { ok: false, error: "كود الخصم غير فعّال حالياً" };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= Date.now()) {
    return { ok: false, error: "انتهت صلاحية كود الخصم" };
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return { ok: false, error: "تم استنفاد الحد الأقصى لاستخدام كود الخصم" };
  }
  if (coupon.packageId !== null && coupon.packageId !== packageId) {
    return { ok: false, error: "كود الخصم غير مخصص لهذه الباقة" };
  }
  if (coupon.minAmount !== null && originalAmount < Number(coupon.minAmount)) {
    return {
      ok: false,
      error: `الحد الأدنى للاستفادة من الكوبون هو ${Number(coupon.minAmount)} ر.س`,
    };
  }

  const rawDiscount =
    coupon.discountType === "percent"
      ? (originalAmount * Number(coupon.discountValue)) / 100
      : Number(coupon.discountValue);
  const roundedDiscount = Math.min(
    originalAmount,
    Math.max(0, Math.round(rawDiscount * 100) / 100),
  );
  const minPayable =
    provider === "stripe" || provider === "moyasar" ? 1.0 : 0.0;
  const finalAmount = Math.max(
    minPayable,
    Math.round((originalAmount - roundedDiscount) * 100) / 100,
  );
  const effectiveDiscount = Math.round((originalAmount - finalAmount) * 100) / 100;
  return { ok: true, discountAmount: effectiveDiscount, finalAmount };
}

router.post(
  "/billing/validate-coupon",
  requireRole("student", "parent"),
  async (req, res) => {
    const parsed = z
      .object({
        code: z.string().trim().min(1).max(50),
        packageId: z.number().int().positive(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "يرجى إدخال كود خصم صالح" });
      return;
    }

    const code = parsed.data.code.toUpperCase();
    const [pkg] = await db
      .select()
      .from(packagesTable)
      .where(
        and(
          eq(packagesTable.id, parsed.data.packageId),
          eq(packagesTable.isActive, true),
        ),
      )
      .limit(1);
    if (!pkg) {
      res.status(404).json({ error: "الباقة غير موجودة" });
      return;
    }

    const [coupon] = await db
      .select()
      .from(discountCouponsTable)
      .where(eq(discountCouponsTable.code, code))
      .limit(1);
    if (!coupon) {
      res.status(404).json({ error: "كود الخصم غير صحيح" });
      return;
    }

    const originalAmount = Number(pkg.priceMonthly);
    const pricing = computeCouponPricing(coupon, pkg.id, originalAmount);
    if (!pricing.ok) {
      res.status(400).json({ error: pricing.error });
      return;
    }

    res.json({
      valid: true,
      coupon: {
        id: coupon.id,
        code: coupon.code,
        title: coupon.title,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
      },
      originalAmount,
      discountAmount: pricing.discountAmount,
      finalAmount: pricing.finalAmount,
    });
  },
);

const checkoutSchema = z.object({
  packageId: z.number().int().positive(),
  studentId: z.number().int().positive().optional(),
  provider: z.enum(["stripe", "moyasar", "bank_transfer"]),
  reference: z.string().trim().max(255).optional(),
  notes: z.string().trim().max(1000).optional(),
  couponCode: z.string().trim().max(50).optional(),
});

router.post(
  "/billing/checkout",
  requireRole("student", "parent"),
  async (req, res) => {
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "بيانات غير صالحة" });
      return;
    }

    const userId = req.session.userId!;
    const role = req.session.role!;
    let targetStudentId = userId;

    if (role === "parent") {
      if (!parsed.data.studentId) {
        res.status(400).json({ error: "يرجى تحديد الابن المطلوب الاشتراك له" });
        return;
      }
      const allowed = await isParentOfStudent(userId, parsed.data.studentId);
      if (!allowed) {
        res.status(403).json({ error: "غير مصرح بالاشتراك لهذا الطالب" });
        return;
      }
      targetStudentId = parsed.data.studentId;
    }

    const [pkg] = await db
      .select()
      .from(packagesTable)
      .where(
        and(
          eq(packagesTable.id, parsed.data.packageId),
          eq(packagesTable.isActive, true),
        ),
      )
      .limit(1);
    if (!pkg) {
      res.status(404).json({ error: "الباقة غير موجودة أو غير متاحة" });
      return;
    }

    const gateways = getPaymentGatewayConfig();
    if (parsed.data.provider === "stripe" && !gateways.stripeEnabled) {
      res.status(400).json({
        error: "بوابة Stripe غير مفعّلة حالياً، يمكنك استخدام التحويل البنكي",
      });
      return;
    }
    if (parsed.data.provider === "moyasar" && !gateways.moyasarEnabled) {
      res.status(400).json({
        error: "بوابة Moyasar غير مفعّلة حالياً، يمكنك استخدام التحويل البنكي",
      });
      return;
    }

    const normalizedRef = parsed.data.reference
      ? parsed.data.reference.trim().toUpperCase()
      : null;

    if (parsed.data.provider === "bank_transfer") {
      if (normalizedRef) {
        const [dupRef] = await db
          .select({ id: paymentsTable.id })
          .from(paymentsTable)
          .where(
            and(
              eq(paymentsTable.provider, "bank_transfer"),
              eq(paymentsTable.providerRef, normalizedRef),
            ),
          )
          .limit(1);
        if (dupRef) {
          res.status(409).json({ error: "رقم مرجع التحويل البنكي مستخدم مسبقاً" });
          return;
        }
      }
      const [pendingCnt] = await db
        .select({ count: count() })
        .from(paymentsTable)
        .where(
          and(
            eq(paymentsTable.studentId, targetStudentId),
            eq(paymentsTable.status, "pending"),
            eq(paymentsTable.provider, "bank_transfer"),
          ),
        );
      if ((pendingCnt?.count ?? 0) >= 2) {
        res.status(409).json({
          error: "لديك طلبات تحويل بنكي قيد المراجعة بالفعل، يرجى انتظار تأكيد الإدارة",
        });
        return;
      }
    }

    const invoiceNumber = generateInvoiceNumber();
    const normalizedCouponCode = parsed.data.couponCode
      ? parsed.data.couponCode.trim().toUpperCase()
      : null;

    let created: typeof paymentsTable.$inferSelect;
    try {
      created = await db.transaction(async (tx) => {
        const originalAmount = Number(pkg.priceMonthly);
        let finalAmount = originalAmount;
        let discountAmount = 0;
        let appliedCode: string | null = null;

        if (normalizedCouponCode) {
          const lockedRows = await tx
            .select()
            .from(discountCouponsTable)
            .where(eq(discountCouponsTable.code, normalizedCouponCode))
            .for("update");
          const coupon = lockedRows[0];
          if (!coupon) {
            throw Object.assign(new Error("كود الخصم غير صحيح"), {
              statusCode: 400,
            });
          }
          const pricing = computeCouponPricing(
            coupon,
            pkg.id,
            originalAmount,
            parsed.data.provider,
          );
          if (!pricing.ok) {
            throw Object.assign(new Error(pricing.error), { statusCode: 400 });
          }
          finalAmount = pricing.finalAmount;
          discountAmount = pricing.discountAmount;
          appliedCode = coupon.code;
          await tx
            .update(discountCouponsTable)
            .set({ usedCount: sql`${discountCouponsTable.usedCount} + 1` })
            .where(eq(discountCouponsTable.id, coupon.id));
        }

        const [sub] = await tx
          .insert(subscriptionsTable)
          .values({
            studentId: targetStudentId,
            packageId: pkg.id,
            status: "pending_payment",
          })
          .returning();

        const [payment] = await tx
          .insert(paymentsTable)
          .values({
            invoiceNumber,
            studentId: targetStudentId,
            payerId: userId,
            subscriptionId: sub.id,
            packageId: pkg.id,
            amount: finalAmount.toFixed(2),
            couponCode: appliedCode,
            discountAmount: discountAmount.toFixed(2),
            currency: "SAR",
            provider: parsed.data.provider,
            providerRef: normalizedRef,
            status: "pending",
            notes: parsed.data.notes || null,
          })
          .returning();

        return payment;
      });
    } catch (err: unknown) {
      const e = err as { statusCode?: number; message?: string };
      if (e?.statusCode === 400) {
        res.status(400).json({ error: e.message ?? "كود الخصم غير صالح" });
        return;
      }
      throw err;
    }

    if (parsed.data.provider === "stripe") {
      try {
        const [payer] = await db
          .select({ email: usersTable.email })
          .from(usersTable)
          .where(eq(usersTable.id, userId))
          .limit(1);
        const billingPath =
          role === "parent"
            ? "/dashboard/parent/billing"
            : "/dashboard/student/billing";
        const session = await createStripeCheckoutSession({
          paymentId: created.id,
          invoiceNumber: created.invoiceNumber,
          packageName: `باقة ${pkg.name}`,
          amountSar: Number(created.amount),
          customerEmail: payer?.email ?? "student@akfeen.com",
          successUrl: `${getAppBaseUrl()}${billingPath}?status=success&invoice=${encodeURIComponent(created.invoiceNumber)}`,
          cancelUrl: `${getAppBaseUrl()}${billingPath}?status=cancelled`,
        });
        const [updated] = await db
          .update(paymentsTable)
          .set({ providerRef: session.id, updatedAt: new Date() })
          .where(eq(paymentsTable.id, created.id))
          .returning();
        res.status(201).json({ payment: updated, checkoutUrl: session.url });
        return;
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "تعذر إنشاء جلسة الدفع";
        res.status(502).json({ error: msg });
        return;
      }
    }

    if (parsed.data.provider === "bank_transfer") {
      try {
        const admins = await db
          .select({ id: usersTable.id })
          .from(usersTable)
          .where(
            and(eq(usersTable.role, "admin"), eq(usersTable.isActive, true)),
          );
        if (admins.length > 0) {
          await db.insert(notificationsTable).values(
            admins.map((a) => ({
              userId: a.id,
              type: "payment",
              title: "طلب تأكيد تحويل بنكي جديد",
              body: `فاتورة رقم ${created.invoiceNumber} لباقة ${pkg.name} بقيمة ${Number(created.amount)} ر.س.`,
            })),
          );
        }
      } catch {
        // Non-fatal
      }
    }

    res.status(201).json({ payment: created, checkoutUrl: null });
  },
);

router.get(
  "/billing/payments/:id",
  requireRole("admin", "student", "parent"),
  async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف الفاتورة غير صالح" });
    return;
  }

  const payerUser = alias(usersTable, "payer_user");
  const [row] = await db
    .select({
      id: paymentsTable.id,
      invoiceNumber: paymentsTable.invoiceNumber,
      studentId: paymentsTable.studentId,
      studentName: usersTable.name,
      studentEmail: usersTable.email,
      payerId: paymentsTable.payerId,
      payerName: payerUser.name,
      packageId: paymentsTable.packageId,
      packageName: packagesTable.name,
      amount: paymentsTable.amount,
      couponCode: paymentsTable.couponCode,
      discountAmount: paymentsTable.discountAmount,
      currency: paymentsTable.currency,
      provider: paymentsTable.provider,
      providerRef: paymentsTable.providerRef,
      status: paymentsTable.status,
      notes: paymentsTable.notes,
      paidAt: paymentsTable.paidAt,
      createdAt: paymentsTable.createdAt,
    })
    .from(paymentsTable)
    .innerJoin(usersTable, eq(usersTable.id, paymentsTable.studentId))
    .innerJoin(payerUser, eq(payerUser.id, paymentsTable.payerId))
    .leftJoin(packagesTable, eq(packagesTable.id, paymentsTable.packageId))
    .where(eq(paymentsTable.id, id))
    .limit(1);

  if (!row) {
    res.status(404).json({ error: "الفاتورة غير موجودة" });
    return;
  }

  const userId = req.session.userId!;
  const role = req.session.role!;
  const allowed =
    role === "admin" ||
    row.payerId === userId ||
    (role === "student" && row.studentId === userId) ||
    (role === "parent" && (await isParentOfStudent(userId, row.studentId)));
  if (!allowed) {
    res.status(403).json({ error: "غير مصرح بعرض هذه الفاتورة" });
    return;
  }

  const [settings] = await db.select().from(academySettingsTable).limit(1);

  res.json({
    invoice: {
      ...row,
      academyName: settings?.academyName ?? "أكاديمية عاكفين للقرآن الكريم",
      academyEmail: settings?.academyEmail ?? "info@akfeen.com",
      academyPhone: settings?.academyPhone ?? "+966 50 000 0000",
    },
  });
});

// Admin Payments
router.get("/admin/payments", requireRole("admin"), async (req, res) => {
  const statusParam = req.query.status;
  const statusEnum = z.enum(["pending", "paid", "failed", "refunded"]);
  const baseQuery = db
    .select({
      id: paymentsTable.id,
      invoiceNumber: paymentsTable.invoiceNumber,
      studentId: paymentsTable.studentId,
      studentName: usersTable.name,
      payerId: paymentsTable.payerId,
      subscriptionId: paymentsTable.subscriptionId,
      packageId: paymentsTable.packageId,
      packageName: packagesTable.name,
      amount: paymentsTable.amount,
      couponCode: paymentsTable.couponCode,
      discountAmount: paymentsTable.discountAmount,
      currency: paymentsTable.currency,
      provider: paymentsTable.provider,
      providerRef: paymentsTable.providerRef,
      status: paymentsTable.status,
      notes: paymentsTable.notes,
      paidAt: paymentsTable.paidAt,
      createdAt: paymentsTable.createdAt,
    })
    .from(paymentsTable)
    .innerJoin(usersTable, eq(usersTable.id, paymentsTable.studentId))
    .leftJoin(packagesTable, eq(packagesTable.id, paymentsTable.packageId));

  let payments;
  if (
    typeof statusParam === "string" &&
    statusParam.length > 0 &&
    statusParam !== "all"
  ) {
    const parsedStatus = statusEnum.safeParse(statusParam);
    if (!parsedStatus.success) {
      res.status(400).json({ error: "حالة الدفع غير صالحة" });
      return;
    }
    payments = await baseQuery
      .where(eq(paymentsTable.status, parsedStatus.data))
      .orderBy(desc(paymentsTable.createdAt));
  } else {
    payments = await baseQuery.orderBy(desc(paymentsTable.createdAt));
  }

  const allForSummary = await db
    .select({
      status: paymentsTable.status,
      amount: paymentsTable.amount,
    })
    .from(paymentsTable);

  let totalRevenue = 0;
  let paidCount = 0;
  let pendingCount = 0;
  let pendingAmount = 0;
  for (const p of allForSummary) {
    const amt = Number(p.amount) || 0;
    if (p.status === "paid") {
      totalRevenue += amt;
      paidCount++;
    } else if (p.status === "pending") {
      pendingCount++;
      pendingAmount += amt;
    }
  }

  res.json({
    payments,
    summary: {
      totalRevenue: Number(totalRevenue.toFixed(2)),
      paidCount,
      pendingCount,
      pendingAmount: Number(pendingAmount.toFixed(2)),
    },
  });
});

router.post("/admin/payments", requireRole("admin"), async (req, res) => {
  const parsed = z
    .object({
      studentId: z.number().int().positive(),
      packageId: z.number().int().positive(),
      amount: z.number().min(0).max(100000).optional(),
      provider: z
        .enum(["manual", "bank_transfer", "stripe", "moyasar"])
        .default("manual"),
      status: z.enum(["paid", "pending"]).default("paid"),
      providerRef: z.string().trim().max(255).optional(),
      notes: z.string().trim().max(1000).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات الدفعة غير صالحة" });
    return;
  }

  const [[student], [pkg]] = await Promise.all([
    db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(
        and(
          eq(usersTable.id, parsed.data.studentId),
          eq(usersTable.role, "student"),
        ),
      )
      .limit(1),
    db
      .select()
      .from(packagesTable)
      .where(eq(packagesTable.id, parsed.data.packageId))
      .limit(1),
  ]);
  if (!student) {
    res.status(404).json({ error: "الطالب غير موجود" });
    return;
  }
  if (!pkg) {
    res.status(404).json({ error: "الباقة غير موجودة" });
    return;
  }

  const amountVal =
    parsed.data.amount !== undefined
      ? parsed.data.amount.toFixed(2)
      : pkg.priceMonthly;

  const [created] = await db
    .insert(paymentsTable)
    .values({
      invoiceNumber: generateInvoiceNumber(),
      studentId: student.id,
      payerId: req.session.userId!,
      packageId: pkg.id,
      amount: amountVal,
      currency: "SAR",
      provider: parsed.data.provider,
      providerRef: parsed.data.providerRef || null,
      status: "pending",
      notes: parsed.data.notes || null,
    })
    .returning();

  if (parsed.data.status === "paid") {
    const activated = await activateSubscriptionForPayment(created.id);
    res.status(201).json({ payment: activated ?? created });
    return;
  }

  res.status(201).json({ payment: created });
});

router.patch("/admin/payments/:id", requireRole("admin"), async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const parsed = z
    .object({
      status: z.enum(["pending", "paid", "failed", "refunded"]).optional(),
      providerRef: z.string().trim().max(255).nullable().optional(),
      notes: z.string().trim().max(1000).nullable().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const allowedTransitions: Record<string, string[]> = {
    pending: ["pending", "paid", "failed"],
    paid: ["paid", "refunded"],
    failed: ["failed"],
    refunded: ["refunded"],
  };

  if (parsed.data.status === "paid") {
    const [pre] = await db
      .select({ status: paymentsTable.status })
      .from(paymentsTable)
      .where(eq(paymentsTable.id, id))
      .limit(1);
    if (!pre) {
      res.status(404).json({ error: "الدفعة غير موجودة" });
      return;
    }
    if (!allowedTransitions[pre.status]?.includes("paid")) {
      res.status(409).json({ error: "لا يمكن إعادة تفعيل دفعة مرفوضة أو مستردة" });
      return;
    }
    const activated = await activateSubscriptionForPayment(id, {
      providerRef: parsed.data.providerRef,
      notes: parsed.data.notes,
    });
    if (!activated) {
      res.status(404).json({ error: "الدفعة غير موجودة" });
      return;
    }
    res.json({ payment: activated });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(paymentsTable)
      .where(eq(paymentsTable.id, id))
      .for("update")
      .limit(1);
    if (!existing) return { kind: "not_found" as const };

    const nextStatus = parsed.data.status ?? existing.status;
    if (!allowedTransitions[existing.status]?.includes(nextStatus)) {
      return { kind: "invalid_transition" as const };
    }

    const now = new Date();
    const [updated] = await tx
      .update(paymentsTable)
      .set({
        ...(parsed.data.status !== undefined
          ? { status: parsed.data.status }
          : {}),
        ...(parsed.data.providerRef !== undefined
          ? { providerRef: parsed.data.providerRef }
          : {}),
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
        updatedAt: now,
      })
      .where(eq(paymentsTable.id, id))
      .returning();

    if (
      (nextStatus === "refunded" || nextStatus === "failed") &&
      existing.subscriptionId
    ) {
      await tx
        .update(subscriptionsTable)
        .set({ status: "cancelled", updatedAt: now })
        .where(eq(subscriptionsTable.id, existing.subscriptionId));
    }

    return { kind: "ok" as const, payment: updated };
  });

  if (result.kind === "not_found") {
    res.status(404).json({ error: "الدفعة غير موجودة" });
    return;
  }
  if (result.kind === "invalid_transition") {
    res.status(409).json({ error: "انتقال حالة الدفع غير مسموح به" });
    return;
  }

  res.json({ payment: result.payment });
});

// Teacher Payouts & Payroll
router.get(
  "/teachers/me/payouts",
  requireRole("teacher"),
  async (req, res) => {
    const teacherId = req.session.userId!;
    const [[profile], [completedRow], payouts] = await Promise.all([
      db
        .select({ sessionRate: teacherProfilesTable.sessionRate })
        .from(teacherProfilesTable)
        .where(eq(teacherProfilesTable.userId, teacherId))
        .limit(1),
      db
        .select({ count: count() })
        .from(sessionsTable)
        .where(
          and(
            eq(sessionsTable.teacherId, teacherId),
            eq(sessionsTable.status, "completed"),
          ),
        ),
      db
        .select()
        .from(teacherPayoutsTable)
        .where(eq(teacherPayoutsTable.teacherId, teacherId))
        .orderBy(desc(teacherPayoutsTable.createdAt)),
    ]);

    const sessionRate = Number(profile?.sessionRate ?? 50);
    const completedSessions = completedRow?.count ?? 0;
    let paidSessions = 0;
    let totalEarnedPaid = 0;
    let pendingPayoutsAmount = 0;

    for (const p of payouts) {
      if (p.status === "paid") {
        paidSessions += p.sessionsCount;
        totalEarnedPaid += Number(p.totalAmount) || 0;
      } else if (p.status === "pending") {
        pendingPayoutsAmount += Number(p.totalAmount) || 0;
      }
    }

    const unpaidSessions = Math.max(0, completedSessions - paidSessions);
    const estimatedUnpaidAmount = Number(
      (unpaidSessions * sessionRate).toFixed(2),
    );

    res.json({
      summary: {
        sessionRate,
        completedSessions,
        paidSessions,
        unpaidSessions,
        totalEarnedPaid: Number(totalEarnedPaid.toFixed(2)),
        pendingPayoutsAmount: Number(pendingPayoutsAmount.toFixed(2)),
        estimatedUnpaidAmount,
      },
      payouts,
    });
  },
);

router.get("/admin/payouts", requireRole("admin"), async (_req, res) => {
  const [payouts, teacherRows, completedRows] = await Promise.all([
    db
      .select({
        id: teacherPayoutsTable.id,
        teacherId: teacherPayoutsTable.teacherId,
        teacherName: usersTable.name,
        periodStart: teacherPayoutsTable.periodStart,
        periodEnd: teacherPayoutsTable.periodEnd,
        sessionsCount: teacherPayoutsTable.sessionsCount,
        ratePerSession: teacherPayoutsTable.ratePerSession,
        bonusAmount: teacherPayoutsTable.bonusAmount,
        totalAmount: teacherPayoutsTable.totalAmount,
        currency: teacherPayoutsTable.currency,
        status: teacherPayoutsTable.status,
        reference: teacherPayoutsTable.reference,
        notes: teacherPayoutsTable.notes,
        paidAt: teacherPayoutsTable.paidAt,
        createdAt: teacherPayoutsTable.createdAt,
      })
      .from(teacherPayoutsTable)
      .innerJoin(usersTable, eq(usersTable.id, teacherPayoutsTable.teacherId))
      .orderBy(desc(teacherPayoutsTable.createdAt)),
    db
      .select({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        sessionRate: teacherProfilesTable.sessionRate,
      })
      .from(usersTable)
      .leftJoin(
        teacherProfilesTable,
        eq(teacherProfilesTable.userId, usersTable.id),
      )
      .where(and(eq(usersTable.role, "teacher"), eq(usersTable.isActive, true))),
    db
      .select({
        teacherId: sessionsTable.teacherId,
        count: count(),
      })
      .from(sessionsTable)
      .where(eq(sessionsTable.status, "completed"))
      .groupBy(sessionsTable.teacherId),
  ]);

  const completedMap = new Map(
    completedRows.map((r) => [r.teacherId, r.count]),
  );
  const paidMap = new Map<number, number>();
  for (const p of payouts) {
    if (p.status === "paid") {
      paidMap.set(
        p.teacherId,
        (paidMap.get(p.teacherId) ?? 0) + (Number(p.totalAmount) || 0),
      );
    }
  }

  const teachers = teacherRows.map((t) => ({
    id: t.id,
    name: t.name,
    email: t.email,
    sessionRate: Number(t.sessionRate ?? 50),
    completedSessions: completedMap.get(t.id) ?? 0,
    totalPaid: Number((paidMap.get(t.id) ?? 0).toFixed(2)),
  }));

  res.json({ payouts, teachers });
});

router.patch(
  "/admin/teachers/:id/rate",
  requireRole("admin"),
  async (req, res) => {
    const teacherId = parsePositiveInt(req.params.id);
    if (!teacherId) {
      res.status(400).json({ error: "معرّف المعلم غير صالح" });
      return;
    }

    const parsed = z
      .object({
        sessionRate: z.number().min(0).max(5000),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "قيمة سعر الجلسة غير صالحة" });
      return;
    }

    const [teacher] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(and(eq(usersTable.id, teacherId), eq(usersTable.role, "teacher")))
      .limit(1);
    if (!teacher) {
      res.status(404).json({ error: "المعلم غير موجود" });
      return;
    }

    const rateStr = parsed.data.sessionRate.toFixed(2);
    await db
      .insert(teacherProfilesTable)
      .values({ userId: teacherId, sessionRate: rateStr })
      .onConflictDoUpdate({
        target: teacherProfilesTable.userId,
        set: { sessionRate: rateStr, updatedAt: new Date() },
      });

    res.json({ ok: true, sessionRate: parsed.data.sessionRate });
  },
);

async function notifyTeacherPayoutPaid(
  teacherId: number,
  totalAmount: string,
  currency: string,
  reference: string | null,
) {
  try {
    const [teacher] = await db
      .select({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        phone: usersTable.phone,
      })
      .from(usersTable)
      .where(eq(usersTable.id, teacherId))
      .limit(1);
    if (!teacher) return;

    const refPart = reference ? ` (المرجع: ${reference})` : "";
    await db.insert(notificationsTable).values({
      userId: teacher.id,
      type: "payout",
      title: "تم صرف مستحقاتك المالية",
      body: `تم تحويل مبلغ ${Number(totalAmount)} ${currency}${refPart}.`,
    });

    await sendEmail({
      to: teacher.email,
      subject: "إشعار صرف مستحقات مالية — أكاديمية عاكفين",
      text: `السلام عليكم ${teacher.name}،\nتم صرف مستحقاتكم المالية بقيمة ${Number(totalAmount)} ${currency}${refPart}.\nجزاكم الله خيراً على جهودكم المباركة.`,
      template: "teacher_payout",
      userId: teacher.id,
    });

    if (teacher.phone) {
      await sendWhatsApp({
        to: teacher.phone,
        body: `أكاديمية عاكفين: تم صرف مستحقاتك المالية بقيمة ${Number(totalAmount)} ${currency}${refPart}.`,
        template: "teacher_payout",
        userId: teacher.id,
      });
    }
  } catch {
    // Non-fatal
  }
}

router.post("/admin/payouts", requireRole("admin"), async (req, res) => {
  const parsed = z
    .object({
      teacherId: z.number().int().positive(),
      periodStart: z.string().datetime(),
      periodEnd: z.string().datetime(),
      bonusAmount: z.number().min(0).max(50000).default(0),
      reference: z.string().trim().max(255).optional(),
      notes: z.string().trim().max(1000).optional(),
      markPaid: z.boolean().default(false),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات كشف المستحقات غير صالحة" });
    return;
  }

  const startDate = new Date(parsed.data.periodStart);
  const endDate = new Date(parsed.data.periodEnd);
  if (startDate >= endDate) {
    res.status(400).json({ error: "تاريخ البداية يجب أن يكون قبل تاريخ النهاية" });
    return;
  }

  const [teacher] = await db
    .select({
      id: usersTable.id,
      sessionRate: teacherProfilesTable.sessionRate,
    })
    .from(usersTable)
    .leftJoin(
      teacherProfilesTable,
      eq(teacherProfilesTable.userId, usersTable.id),
    )
    .where(
      and(
        eq(usersTable.id, parsed.data.teacherId),
        eq(usersTable.role, "teacher"),
      ),
    )
    .limit(1);
  if (!teacher) {
    res.status(404).json({ error: "المعلم غير موجود" });
    return;
  }

  const payoutResult = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${teacher.id + 300_000_000})`);

    const [overlap] = await tx
      .select({ id: teacherPayoutsTable.id })
      .from(teacherPayoutsTable)
      .where(
        and(
          eq(teacherPayoutsTable.teacherId, teacher.id),
          ne(teacherPayoutsTable.status, "cancelled"),
          lte(teacherPayoutsTable.periodStart, endDate),
          gte(teacherPayoutsTable.periodEnd, startDate),
        ),
      )
      .limit(1);

    if (overlap) {
      return { kind: "overlap" as const };
    }

    const [sessionCountRow] = await tx
      .select({ count: count() })
      .from(sessionsTable)
      .where(
        and(
          eq(sessionsTable.teacherId, teacher.id),
          eq(sessionsTable.status, "completed"),
          gte(sessionsTable.scheduledAt, startDate),
          lte(sessionsTable.scheduledAt, endDate),
        ),
      );

    const sessionsCount = sessionCountRow?.count ?? 0;
    const rate = Number(teacher.sessionRate ?? 50);
    const bonus = parsed.data.bonusAmount;
    const totalAmount = (sessionsCount * rate + bonus).toFixed(2);
    const now = new Date();

    const [created] = await tx
      .insert(teacherPayoutsTable)
      .values({
        teacherId: teacher.id,
        periodStart: startDate,
        periodEnd: endDate,
        sessionsCount,
        ratePerSession: rate.toFixed(2),
        bonusAmount: bonus.toFixed(2),
        totalAmount,
        currency: "SAR",
        status: parsed.data.markPaid ? "paid" : "pending",
        reference: parsed.data.reference || null,
        notes: parsed.data.notes || null,
        paidAt: parsed.data.markPaid ? now : null,
      })
      .returning();

    return { kind: "ok" as const, payout: created };
  });

  if (payoutResult.kind === "overlap") {
    res.status(409).json({
      error: "تتداخل هذه الفترة مع كشف مستحقات آخر نشط لهذا المعلم",
    });
    return;
  }

  const payout = payoutResult.payout;

  if (parsed.data.markPaid) {
    await notifyTeacherPayoutPaid(
      payout.teacherId,
      payout.totalAmount,
      payout.currency,
      payout.reference,
    );
  }

  res.status(201).json({ payout });
});

router.patch("/admin/payouts/:id", requireRole("admin"), async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const parsed = z
    .object({
      status: z.enum(["pending", "paid", "cancelled"]).optional(),
      reference: z.string().trim().max(255).nullable().optional(),
      notes: z.string().trim().max(1000).nullable().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const allowedPayoutTransitions: Record<string, string[]> = {
    pending: ["pending", "paid", "cancelled"],
    paid: ["paid"],
    cancelled: ["cancelled"],
  };

  const result = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(teacherPayoutsTable)
      .where(eq(teacherPayoutsTable.id, id))
      .for("update")
      .limit(1);
    if (!existing) return { kind: "not_found" as const };

    const nextStatus = parsed.data.status ?? existing.status;
    if (!allowedPayoutTransitions[existing.status]?.includes(nextStatus)) {
      return { kind: "invalid_transition" as const };
    }

    const becomingPaid =
      parsed.data.status === "paid" && existing.status === "pending";
    const [updated] = await tx
      .update(teacherPayoutsTable)
      .set({
        ...(parsed.data.status !== undefined
          ? { status: parsed.data.status }
          : {}),
        ...(parsed.data.reference !== undefined
          ? { reference: parsed.data.reference }
          : {}),
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
        ...(becomingPaid ? { paidAt: new Date() } : {}),
        updatedAt: new Date(),
      })
      .where(eq(teacherPayoutsTable.id, id))
      .returning();

    return { kind: "ok" as const, updated, becomingPaid };
  });

  if (result.kind === "not_found") {
    res.status(404).json({ error: "كشف المستحقات غير موجود" });
    return;
  }
  if (result.kind === "invalid_transition") {
    res.status(409).json({ error: "لا يمكن تغيير حالة كشف مستحقات مدفوع أو ملغى" });
    return;
  }

  const { updated, becomingPaid } = result;

  if (becomingPaid) {
    await notifyTeacherPayoutPaid(
      updated.teacherId,
      updated.totalAmount,
      updated.currency,
      updated.reference,
    );
  }

  res.json({ payout: updated });
});

export default router;

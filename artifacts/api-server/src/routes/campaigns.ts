import { Router } from "express";
import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@workspace/db";
import {
  discountCouponsTable,
  notificationAutomationRulesTable,
  notificationCampaignsTable,
  notificationsTable,
  packagesTable,
} from "@workspace/db/schema";
import { requireRole } from "../middlewares/auth";
import { parsePositiveInt } from "../lib/helpers";
import {
  SEGMENT_TYPES,
  dispatchCampaign,
  ensureDefaultAutomationRules,
  formatCouponDiscount,
  resolveSegmentRecipients,
  runAutomationRule,
  sanitizeActionUrl,
  type SegmentType,
} from "../lib/campaigns";

const router = Router();

const segmentConfigSchema = z
  .object({
    role: z.enum(["student", "teacher", "parent", "admin"]).optional(),
    expiringWithinDays: z.number().int().min(1).max(90).optional(),
    inactiveDays: z.number().int().min(1).max(180).optional(),
    minStreak: z.number().int().min(1).max(365).optional(),
    packageId: z.number().int().positive().optional(),
    userIds: z.array(z.number().int().positive()).max(500).optional(),
    includeParents: z.boolean().optional(),
  })
  .optional()
  .default({});

const channelsSchema = z
  .array(z.enum(["in_app", "email", "whatsapp"]))
  .min(1)
  .default(["in_app"]);

router.get(
  "/admin/notifications/overview",
  requireRole("admin"),
  async (_req, res) => {
    await ensureDefaultAutomationRules();

    const [
      [totalNotifs],
      [unreadNotifs],
      [sentCampaigns],
      [scheduledCampaigns],
      [activeCoupons],
      [couponUses],
      [enabledAutos],
      expiring7d,
      expiring3d,
      expired,
      noSubscription,
      pendingPayment,
      inactive14d,
      highStreak,
    ] = await Promise.all([
      db.select({ count: count() }).from(notificationsTable),
      db
        .select({ count: count() })
        .from(notificationsTable)
        .where(eq(notificationsTable.read, false)),
      db
        .select({ count: count() })
        .from(notificationCampaignsTable)
        .where(eq(notificationCampaignsTable.status, "sent")),
      db
        .select({ count: count() })
        .from(notificationCampaignsTable)
        .where(eq(notificationCampaignsTable.status, "scheduled")),
      db
        .select({ count: count() })
        .from(discountCouponsTable)
        .where(eq(discountCouponsTable.isActive, true)),
      db
        .select({
          total: sql<number>`COALESCE(SUM(${discountCouponsTable.usedCount}), 0)::int`,
        })
        .from(discountCouponsTable),
      db
        .select({ count: count() })
        .from(notificationAutomationRulesTable)
        .where(eq(notificationAutomationRulesTable.isEnabled, true)),
      resolveSegmentRecipients("expiring_subscriptions", { expiringWithinDays: 7 }),
      resolveSegmentRecipients("expiring_subscriptions", { expiringWithinDays: 3 }),
      resolveSegmentRecipients("expired_subscriptions", {}),
      resolveSegmentRecipients("no_subscription", {}),
      resolveSegmentRecipients("pending_payment", {}),
      resolveSegmentRecipients("inactive_students", { inactiveDays: 14 }),
      resolveSegmentRecipients("high_streak", { minStreak: 7 }),
    ]);

    const total = Number(totalNotifs?.count ?? 0);
    const unread = Number(unreadNotifs?.count ?? 0);
    const readRatePct =
      total > 0 ? Math.round(((total - unread) / total) * 100) : 0;

    res.json({
      kpis: {
        totalNotificationsSent: total,
        unreadNotifications: unread,
        readRatePct,
        campaignsSent: Number(sentCampaigns?.count ?? 0),
        campaignsScheduled: Number(scheduledCampaigns?.count ?? 0),
        activeCoupons: Number(activeCoupons?.count ?? 0),
        totalCouponUses: Number(couponUses?.total ?? 0),
        enabledAutomations: Number(enabledAutos?.count ?? 0),
      },
      segments: {
        expiring7d: expiring7d.length,
        expiring3d: expiring3d.length,
        expired: expired.length,
        noSubscription: noSubscription.length,
        pendingPayment: pendingPayment.length,
        inactive14d: inactive14d.length,
        highStreak: highStreak.length,
      },
    });
  },
);

router.post(
  "/admin/notifications/segments/preview",
  requireRole("admin"),
  async (req, res) => {
    const parsed = z
      .object({
        segmentType: z.enum(SEGMENT_TYPES),
        segmentConfig: segmentConfigSchema,
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "بيانات الشريحة غير صالحة" });
      return;
    }

    const recipients = await resolveSegmentRecipients(
      parsed.data.segmentType as SegmentType,
      parsed.data.segmentConfig,
    );

    res.json({
      count: recipients.length,
      sample: recipients.slice(0, 25),
    });
  },
);

router.get(
  "/admin/notifications/campaigns",
  requireRole("admin"),
  async (_req, res) => {
    const rows = await db
      .select({
        campaign: notificationCampaignsTable,
        couponCode: discountCouponsTable.code,
        couponTitle: discountCouponsTable.title,
        discountType: discountCouponsTable.discountType,
        discountValue: discountCouponsTable.discountValue,
      })
      .from(notificationCampaignsTable)
      .leftJoin(
        discountCouponsTable,
        eq(discountCouponsTable.id, notificationCampaignsTable.couponId),
      )
      .orderBy(desc(notificationCampaignsTable.createdAt))
      .limit(100);

    const campaignIds = rows.map((r) => r.campaign.id);
    const readStatsMap = new Map<number, { total: number; read: number }>();

    if (campaignIds.length > 0) {
      const statsRows = await db
        .select({
          campaignId: notificationsTable.campaignId,
          total: count(),
          read: sql<number>`COUNT(*) FILTER (WHERE ${notificationsTable.read} = true)::int`,
        })
        .from(notificationsTable)
        .where(inArray(notificationsTable.campaignId, campaignIds))
        .groupBy(notificationsTable.campaignId);

      for (const s of statsRows) {
        if (s.campaignId !== null) {
          readStatsMap.set(s.campaignId, {
            total: Number(s.total),
            read: Number(s.read),
          });
        }
      }
    }

    const campaigns = rows.map((r) => {
      const c = r.campaign;
      const rs = readStatsMap.get(c.id);
      const inAppTotal = rs?.total ?? c.inAppSent;
      const readCount = rs?.read ?? 0;
      const readRatePct =
        inAppTotal > 0 ? Math.round((readCount / inAppTotal) * 100) : 0;

      let parsedChannels: string[] = ["in_app"];
      try {
        const ch = JSON.parse(c.channels);
        if (Array.isArray(ch)) parsedChannels = ch;
      } catch {
        // ignore
      }

      let parsedSegConfig: Record<string, unknown> = {};
      try {
        const sc = JSON.parse(c.segmentConfig);
        if (sc && typeof sc === "object") parsedSegConfig = sc;
      } catch {
        // ignore
      }

      return {
        ...c,
        channels: parsedChannels,
        segmentConfig: parsedSegConfig,
        coupon: r.couponCode
          ? {
              code: r.couponCode,
              title: r.couponTitle,
              discountLabel: formatCouponDiscount({
                discountType: r.discountType ?? "percent",
                discountValue: r.discountValue ?? "0",
              }),
            }
          : null,
        readCount,
        readRatePct,
      };
    });

    res.json({ campaigns });
  },
);

router.post(
  "/admin/notifications/campaigns",
  requireRole("admin"),
  async (req, res) => {
    const parsed = z
      .object({
        name: z.string().trim().min(1).max(255),
        category: z
          .enum(["announcement", "renewal", "discount", "engagement", "billing"])
          .default("announcement"),
        segmentType: z.enum(SEGMENT_TYPES),
        segmentConfig: segmentConfigSchema,
        title: z.string().trim().min(1).max(255),
        body: z.string().trim().min(1).max(2000),
        priority: z.enum(["normal", "high", "urgent"]).default("normal"),
        channels: channelsSchema,
        actionUrl: z.string().trim().max(500).optional().nullable(),
        actionLabel: z.string().trim().max(120).optional().nullable(),
        couponId: z.number().int().positive().optional().nullable(),
        mode: z.enum(["send_now", "schedule", "draft"]).default("send_now"),
        scheduledAt: z.string().datetime().optional().nullable(),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: "بيانات الحملة غير صالحة" });
      return;
    }

    const d = parsed.data;
    const rawUrl = d.actionUrl?.trim() || null;
    const safeUrl = sanitizeActionUrl(rawUrl);
    if (rawUrl && !safeUrl) {
      res.status(400).json({
        error: "رابط الإجراء يجب أن يكون رابطاً داخلياً آمناً يبدأ بـ /",
      });
      return;
    }

    let scheduledDate: Date | null = null;
    if (d.mode === "schedule") {
      if (!d.scheduledAt) {
        res.status(400).json({ error: "يرجى تحديد موعد الجدولة" });
        return;
      }
      scheduledDate = new Date(d.scheduledAt);
      if (Number.isNaN(scheduledDate.getTime()) || scheduledDate.getTime() <= Date.now()) {
        res.status(400).json({ error: "موعد الجدولة يجب أن يكون في المستقبل" });
        return;
      }
    }

    if (d.couponId) {
      const [coupon] = await db
        .select({ id: discountCouponsTable.id })
        .from(discountCouponsTable)
        .where(eq(discountCouponsTable.id, d.couponId))
        .limit(1);
      if (!coupon) {
        res.status(404).json({ error: "كوبون الخصم المحدد غير موجود" });
        return;
      }
    }

    const initialStatus = d.mode === "schedule" ? "scheduled" : "draft";
    const [created] = await db
      .insert(notificationCampaignsTable)
      .values({
        name: d.name,
        category: d.category,
        segmentType: d.segmentType,
        segmentConfig: JSON.stringify(d.segmentConfig ?? {}),
        title: d.title,
        body: d.body,
        priority: d.priority,
        channels: JSON.stringify(Array.from(new Set(d.channels))),
        actionUrl: safeUrl,
        actionLabel: d.actionLabel?.trim() || null,
        couponId: d.couponId ?? null,
        status: initialStatus,
        scheduledAt: scheduledDate,
        createdBy: req.session.userId ?? null,
      })
      .returning();

    if (d.mode === "send_now") {
      const result = await dispatchCampaign(created.id);
      const [fresh] = await db
        .select()
        .from(notificationCampaignsTable)
        .where(eq(notificationCampaignsTable.id, created.id))
        .limit(1);
      res.status(201).json({ campaign: fresh ?? created, dispatch: result });
      return;
    }

    res.status(201).json({ campaign: created });
  },
);

router.post(
  "/admin/notifications/campaigns/:id/send",
  requireRole("admin"),
  async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: "معرّف غير صالح" });
      return;
    }
    const [existing] = await db
      .select({ id: notificationCampaignsTable.id, status: notificationCampaignsTable.status })
      .from(notificationCampaignsTable)
      .where(eq(notificationCampaignsTable.id, id))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: "الحملة غير موجودة" });
      return;
    }
    if (existing.status === "sent") {
      res.status(409).json({ error: "تم إرسال هذه الحملة مسبقاً" });
      return;
    }
    if (existing.status === "cancelled") {
      res.status(409).json({ error: "لا يمكن إرسال حملة ملغاة" });
      return;
    }

    const result = await dispatchCampaign(id);
    res.json({ ok: true, dispatch: result });
  },
);

router.patch(
  "/admin/notifications/campaigns/:id/cancel",
  requireRole("admin"),
  async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: "معرّف غير صالح" });
      return;
    }
    const updated = await db
      .update(notificationCampaignsTable)
      .set({ status: "cancelled" })
      .where(
        and(
          eq(notificationCampaignsTable.id, id),
          eq(notificationCampaignsTable.status, "scheduled"),
        ),
      )
      .returning();
    if (updated.length === 0) {
      res.status(404).json({ error: "الحملة المجدولة غير موجودة" });
      return;
    }
    res.json({ ok: true, campaign: updated[0] });
  },
);

router.delete(
  "/admin/notifications/campaigns/:id",
  requireRole("admin"),
  async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: "معرّف غير صالح" });
      return;
    }
    const [existing] = await db
      .select({ id: notificationCampaignsTable.id, status: notificationCampaignsTable.status })
      .from(notificationCampaignsTable)
      .where(eq(notificationCampaignsTable.id, id))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: "الحملة غير موجودة" });
      return;
    }
    if (existing.status === "sent") {
      res.status(409).json({ error: "لا يمكن حذف حملة تم إرسالها للحفاظ على السجل" });
      return;
    }
    await db
      .delete(notificationCampaignsTable)
      .where(eq(notificationCampaignsTable.id, id));
    res.json({ ok: true });
  },
);

/* ── Discount Coupons ─────────────────────────────────────────── */

router.get("/admin/coupons", requireRole("admin"), async (_req, res) => {
  const rows = await db
    .select({
      coupon: discountCouponsTable,
      packageName: packagesTable.name,
    })
    .from(discountCouponsTable)
    .leftJoin(packagesTable, eq(packagesTable.id, discountCouponsTable.packageId))
    .orderBy(desc(discountCouponsTable.createdAt));

  res.json({
    coupons: rows.map((r) => ({
      ...r.coupon,
      packageName: r.packageName ?? null,
      discountLabel: formatCouponDiscount(r.coupon),
    })),
  });
});

router.post("/admin/coupons", requireRole("admin"), async (req, res) => {
  const parsed = z
    .object({
      code: z
        .string()
        .trim()
        .transform((s) => s.toUpperCase())
        .pipe(
          z
            .string()
            .min(3)
            .max(30)
            .regex(/^[A-Z0-9_-]+$/),
        ),
      title: z.string().trim().min(1).max(255),
      description: z.string().trim().max(1000).optional().nullable(),
      discountType: z.enum(["percent", "fixed"]).default("percent"),
      discountValue: z.number().positive().max(5000),
      packageId: z.number().int().positive().optional().nullable(),
      maxUses: z.number().int().positive().max(100000).optional().nullable(),
      minAmount: z.number().min(0).max(50000).optional().nullable(),
      expiresAt: z.string().datetime().optional().nullable(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      error: "بيانات الكوبون غير صالحة (الكود: 3-30 حرفاً إنجليزياً أو رقماً)",
    });
    return;
  }

  const d = parsed.data;
  if (d.discountType === "percent" && d.discountValue > 90) {
    res.status(400).json({ error: "نسبة الخصم يجب أن تكون بين 1% و 90%" });
    return;
  }

  const [dup] = await db
    .select({ id: discountCouponsTable.id })
    .from(discountCouponsTable)
    .where(eq(discountCouponsTable.code, d.code))
    .limit(1);
  if (dup) {
    res.status(409).json({ error: "كود الخصم مستخدم مسبقاً" });
    return;
  }

  if (d.packageId) {
    const [pkg] = await db
      .select({ id: packagesTable.id })
      .from(packagesTable)
      .where(eq(packagesTable.id, d.packageId))
      .limit(1);
    if (!pkg) {
      res.status(404).json({ error: "الباقة غير موجودة" });
      return;
    }
  }

  const [coupon] = await db
    .insert(discountCouponsTable)
    .values({
      code: d.code,
      title: d.title,
      description: d.description || null,
      discountType: d.discountType,
      discountValue: d.discountValue.toFixed(2),
      packageId: d.packageId ?? null,
      maxUses: d.maxUses ?? null,
      minAmount: d.minAmount != null ? d.minAmount.toFixed(2) : null,
      expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
      createdBy: req.session.userId ?? null,
    })
    .returning();

  res.status(201).json({
    coupon: { ...coupon, discountLabel: formatCouponDiscount(coupon) },
  });
});

router.patch("/admin/coupons/:id", requireRole("admin"), async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }
  const parsed = z
    .object({
      title: z.string().trim().min(1).max(255).optional(),
      isActive: z.boolean().optional(),
      maxUses: z.number().int().positive().max(100000).nullable().optional(),
      expiresAt: z.string().datetime().nullable().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const patch: Partial<typeof discountCouponsTable.$inferInsert> = {};
  if (parsed.data.title !== undefined) patch.title = parsed.data.title;
  if (parsed.data.isActive !== undefined) patch.isActive = parsed.data.isActive;
  if (parsed.data.maxUses !== undefined) patch.maxUses = parsed.data.maxUses;
  if (parsed.data.expiresAt !== undefined) {
    patch.expiresAt = parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null;
  }

  const [updated] = await db
    .update(discountCouponsTable)
    .set(patch)
    .where(eq(discountCouponsTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "الكوبون غير موجود" });
    return;
  }
  res.json({
    coupon: { ...updated, discountLabel: formatCouponDiscount(updated) },
  });
});

router.delete("/admin/coupons/:id", requireRole("admin"), async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }
  const [existing] = await db
    .select()
    .from(discountCouponsTable)
    .where(eq(discountCouponsTable.id, id))
    .limit(1);
  if (!existing) {
    res.status(404).json({ error: "الكوبون غير موجود" });
    return;
  }

  if (existing.usedCount > 0) {
    await db
      .update(discountCouponsTable)
      .set({ isActive: false })
      .where(eq(discountCouponsTable.id, id));
    res.json({ ok: true, deactivated: true });
    return;
  }

  await db.delete(discountCouponsTable).where(eq(discountCouponsTable.id, id));
  res.json({ ok: true, deleted: true });
});

/* ── Automation Rules ─────────────────────────────────────────── */

router.get(
  "/admin/notifications/automations",
  requireRole("admin"),
  async (_req, res) => {
    await ensureDefaultAutomationRules();
    const rows = await db
      .select({
        rule: notificationAutomationRulesTable,
        couponCode: discountCouponsTable.code,
        discountType: discountCouponsTable.discountType,
        discountValue: discountCouponsTable.discountValue,
      })
      .from(notificationAutomationRulesTable)
      .leftJoin(
        discountCouponsTable,
        eq(discountCouponsTable.id, notificationAutomationRulesTable.couponId),
      )
      .orderBy(notificationAutomationRulesTable.id);

    res.json({
      rules: rows.map((r) => {
        let parsedChannels: string[] = ["in_app"];
        try {
          const ch = JSON.parse(r.rule.channels);
          if (Array.isArray(ch)) parsedChannels = ch;
        } catch {
          // ignore
        }
        return {
          ...r.rule,
          channels: parsedChannels,
          coupon: r.couponCode
            ? {
                code: r.couponCode,
                discountLabel: formatCouponDiscount({
                  discountType: r.discountType ?? "percent",
                  discountValue: r.discountValue ?? "0",
                }),
              }
            : null,
        };
      }),
    });
  },
);

router.patch(
  "/admin/notifications/automations/:id",
  requireRole("admin"),
  async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: "معرّف غير صالح" });
      return;
    }

    const parsed = z
      .object({
        isEnabled: z.boolean().optional(),
        thresholdDays: z.number().int().min(1).max(90).optional(),
        cooldownDays: z.number().int().min(1).max(90).optional(),
        includeParents: z.boolean().optional(),
        channels: channelsSchema.optional(),
        titleTemplate: z.string().trim().min(1).max(255).optional(),
        bodyTemplate: z.string().trim().min(1).max(2000).optional(),
        actionUrl: z.string().trim().max(500).nullable().optional(),
        actionLabel: z.string().trim().max(120).nullable().optional(),
        couponId: z.number().int().positive().nullable().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "بيانات القاعدة غير صالحة" });
      return;
    }

    const d = parsed.data;
    const patch: Partial<typeof notificationAutomationRulesTable.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (d.isEnabled !== undefined) patch.isEnabled = d.isEnabled;
    if (d.thresholdDays !== undefined) patch.thresholdDays = d.thresholdDays;
    if (d.cooldownDays !== undefined) patch.cooldownDays = d.cooldownDays;
    if (d.includeParents !== undefined) patch.includeParents = d.includeParents;
    if (d.channels !== undefined) {
      patch.channels = JSON.stringify(Array.from(new Set(d.channels)));
    }
    if (d.titleTemplate !== undefined) patch.titleTemplate = d.titleTemplate;
    if (d.bodyTemplate !== undefined) patch.bodyTemplate = d.bodyTemplate;
    if (d.actionLabel !== undefined) {
      patch.actionLabel = d.actionLabel?.trim() || null;
    }
    if (d.actionUrl !== undefined) {
      const rawUrl = d.actionUrl?.trim() || null;
      const safeUrl = sanitizeActionUrl(rawUrl);
      if (rawUrl && !safeUrl) {
        res.status(400).json({ error: "رابط الإجراء غير صالح" });
        return;
      }
      patch.actionUrl = safeUrl;
    }
    if (d.couponId !== undefined) {
      if (d.couponId !== null) {
        const [c] = await db
          .select({ id: discountCouponsTable.id })
          .from(discountCouponsTable)
          .where(eq(discountCouponsTable.id, d.couponId))
          .limit(1);
        if (!c) {
          res.status(404).json({ error: "الكوبون غير موجود" });
          return;
        }
      }
      patch.couponId = d.couponId;
    }

    const [updated] = await db
      .update(notificationAutomationRulesTable)
      .set(patch)
      .where(eq(notificationAutomationRulesTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "القاعدة غير موجودة" });
      return;
    }
    res.json({ rule: updated });
  },
);

router.post(
  "/admin/notifications/automations/:id/run",
  requireRole("admin"),
  async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: "معرّف غير صالح" });
      return;
    }
    const [exists] = await db
      .select({ id: notificationAutomationRulesTable.id })
      .from(notificationAutomationRulesTable)
      .where(eq(notificationAutomationRulesTable.id, id))
      .limit(1);
    if (!exists) {
      res.status(404).json({ error: "القاعدة غير موجودة" });
      return;
    }

    const result = await runAutomationRule(id);
    res.json({ ok: true, ...result });
  },
);

export default router;

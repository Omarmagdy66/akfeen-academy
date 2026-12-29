import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@workspace/db";
import {
  deviceTokensTable,
  notificationPreferencesTable,
  notificationsTable,
  usersTable,
} from "@workspace/db/schema";
import { requireAuth, requireRole } from "../middlewares/auth";
import {
  emitUserNotifications,
  subscribeUserNotifications,
} from "../lib/pushBus";
import {
  parsePositiveInt,
  isTeacherOfStudent,
  isTeacherOfParentChild,
} from "../lib/helpers";

const router = Router();

router.get("/notifications/stream", requireAuth, (req, res) => {
  const userId = req.session.userId!;
  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  unsubscribe = subscribeUserNotifications(userId, (notification) => {
    try {
      res.write(`event: notification\ndata: ${JSON.stringify(notification)}\n\n`);
    } catch {
      // connection closed; cleanup runs on close event
    }
  });

  if (!unsubscribe) {
    res.status(429).json({ error: "تم تجاوز الحد الأقصى لاتصالات الإشعارات النشطة" });
    return;
  }

  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  heartbeat = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {
      // ignore write error; close handler will clean up
    }
  }, 25000);
  heartbeat.unref?.();

  req.on("close", () => {
    if (heartbeat) {
      clearInterval(heartbeat);
      heartbeat = null;
    }
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
  });
});

router.post("/notifications/devices", requireAuth, async (req, res) => {
  const parsed = z
    .object({
      token: z.string().trim().min(10).max(512),
      platform: z.enum(["android", "ios", "web"]).default("android"),
      deviceName: z.string().trim().max(120).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات الجهاز غير صالحة" });
    return;
  }

  const userId = req.session.userId!;
  const [device] = await db
    .insert(deviceTokensTable)
    .values({
      userId,
      token: parsed.data.token,
      platform: parsed.data.platform,
      deviceName: parsed.data.deviceName ?? null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: deviceTokensTable.token,
      set: {
        userId,
        platform: parsed.data.platform,
        deviceName: parsed.data.deviceName ?? null,
        updatedAt: new Date(),
      },
    })
    .returning();

  res.status(201).json({ ok: true, device });
});

router.delete("/notifications/devices", requireAuth, async (req, res) => {
  const rawToken =
    typeof req.body?.token === "string"
      ? req.body.token
      : typeof req.query?.token === "string"
        ? req.query.token
        : "";
  const parsed = z.string().trim().min(10).max(512).safeParse(rawToken);
  if (!parsed.success) {
    res.status(400).json({ error: "رمز الجهاز غير صالح" });
    return;
  }

  await db
    .delete(deviceTokensTable)
    .where(
      and(
        eq(deviceTokensTable.token, parsed.data),
        eq(deviceTokensTable.userId, req.session.userId!),
      ),
    );
  res.json({ ok: true });
});

router.get("/notifications", requireAuth, async (req, res) => {
  const notifications = await db
    .select()
    .from(notificationsTable)
    .where(eq(notificationsTable.userId, req.session.userId!))
    .orderBy(desc(notificationsTable.createdAt));
  res.json({ notifications });
});

router.patch("/notifications/:id/read", requireAuth, async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const updated = await db
    .update(notificationsTable)
    .set({ read: true })
    .where(
      and(
        eq(notificationsTable.id, id),
        eq(notificationsTable.userId, req.session.userId!),
      ),
    )
    .returning({ id: notificationsTable.id });

  if (updated.length === 0) {
    res.status(404).json({ error: "الإشعار غير موجود" });
    return;
  }

  res.json({ ok: true });
});

router.post("/notifications/read-all", requireAuth, async (req, res) => {
  await db
    .update(notificationsTable)
    .set({ read: true })
    .where(eq(notificationsTable.userId, req.session.userId!));
  res.json({ ok: true });
});

router.post("/notifications", requireRole("admin", "teacher"), async (req, res) => {
  const parsed = z
    .object({
      userId: z.number().int().positive(),
      type: z.string().trim().max(50).default("info"),
      title: z.string().trim().min(1).max(255),
      body: z.string().trim().min(1).max(2000),
      relatedId: z.number().int().positive().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const isAdmin = req.session.role === "admin";
  if (!isAdmin) {
    const allowedTeacherTypes = new Set(["info", "homework", "teacher_message"]);
    if (!allowedTeacherTypes.has(parsed.data.type)) {
      res.status(403).json({ error: "نوع الإشعار غير مسموح به للمعلم" });
      return;
    }
  }

  const [targetUser] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.id, parsed.data.userId))
    .limit(1);
  if (!targetUser) {
    res.status(isAdmin ? 404 : 403).json({
      error: isAdmin ? "المستخدم غير موجود" : "غير مصرح بإرسال إشعار لهذا المستخدم",
    });
    return;
  }

  if (!isAdmin) {
    const allowed =
      (await isTeacherOfStudent(req.session.userId!, parsed.data.userId)) ||
      (await isTeacherOfParentChild(req.session.userId!, parsed.data.userId));
    if (!allowed) {
      res.status(403).json({ error: "غير مصرح بإرسال إشعار لهذا المستخدم" });
      return;
    }
  }

  const [notification] = await db
    .insert(notificationsTable)
    .values({
      userId: parsed.data.userId,
      type: parsed.data.type,
      title: parsed.data.title,
      body: parsed.data.body,
      relatedId: isAdmin ? parsed.data.relatedId : undefined,
    })
    .returning();
  if (notification) {
    emitUserNotifications([notification]);
  }
  res.status(201).json({ notification });
});

router.get("/notifications/preferences", requireAuth, async (req, res) => {
  const userId = req.session.userId!;
  const [row] = await db
    .select()
    .from(notificationPreferencesTable)
    .where(eq(notificationPreferencesTable.userId, userId))
    .limit(1);

  res.json({
    preferences: row ?? {
      userId,
      inAppEnabled: true,
      emailEnabled: true,
      whatsappEnabled: true,
      promotionsEnabled: true,
      sessionRemindersEnabled: true,
      billingAlertsEnabled: true,
    },
  });
});

router.put("/notifications/preferences", requireAuth, async (req, res) => {
  const parsed = z
    .object({
      inAppEnabled: z.boolean().optional(),
      emailEnabled: z.boolean().optional(),
      whatsappEnabled: z.boolean().optional(),
      promotionsEnabled: z.boolean().optional(),
      sessionRemindersEnabled: z.boolean().optional(),
      billingAlertsEnabled: z.boolean().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const userId = req.session.userId!;
  const [existing] = await db
    .select()
    .from(notificationPreferencesTable)
    .where(eq(notificationPreferencesTable.userId, userId))
    .limit(1);

  const values = {
    inAppEnabled: parsed.data.inAppEnabled ?? existing?.inAppEnabled ?? true,
    emailEnabled: parsed.data.emailEnabled ?? existing?.emailEnabled ?? true,
    whatsappEnabled:
      parsed.data.whatsappEnabled ?? existing?.whatsappEnabled ?? true,
    promotionsEnabled:
      parsed.data.promotionsEnabled ?? existing?.promotionsEnabled ?? true,
    sessionRemindersEnabled:
      parsed.data.sessionRemindersEnabled ??
      existing?.sessionRemindersEnabled ??
      true,
    billingAlertsEnabled:
      parsed.data.billingAlertsEnabled ??
      existing?.billingAlertsEnabled ??
      true,
    updatedAt: new Date(),
  };

  if (existing) {
    const [updated] = await db
      .update(notificationPreferencesTable)
      .set(values)
      .where(eq(notificationPreferencesTable.userId, userId))
      .returning();
    res.json({ preferences: updated });
    return;
  }

  const [created] = await db
    .insert(notificationPreferencesTable)
    .values({ userId, ...values })
    .returning();
  res.json({ preferences: created });
});

router.delete("/notifications/:id", requireAuth, async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const deleted = await db
    .delete(notificationsTable)
    .where(
      and(
        eq(notificationsTable.id, id),
        eq(notificationsTable.userId, req.session.userId!),
      ),
    )
    .returning({ id: notificationsTable.id });

  if (deleted.length === 0) {
    res.status(404).json({ error: "الإشعار غير موجود" });
    return;
  }

  res.json({ ok: true });
});

export default router;

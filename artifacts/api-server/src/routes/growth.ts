import { Router } from "express";
import { and, asc, desc, eq, gte, inArray, isNull, lte, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@workspace/db";
import {
  academySettingsTable,
  audioFeedbackMarkersTable,
  hifzPlansTable,
  homeworkSubmissionsTable,
  notificationsTable,
  sessionsTable,
  studentProfilesTable,
  teacherAvailabilityTable,
  trialBookingsTable,
  usersTable,
} from "@workspace/db/schema";
import { requireAuth, requireRole } from "../middlewares/auth";
import { canAccessStudent, parsePositiveInt } from "../lib/helpers";
import { sendEmail } from "../lib/delivery";

const router = Router();

// ============================================================
// 1. Instant Free Trial Booking
// ============================================================

const createTrialSchema = z.object({
  visitorName: z.string().trim().min(2).max(255),
  visitorEmail: z.string().trim().email().max(255),
  visitorPhone: z.string().trim().min(6).max(50),
  teacherId: z.number().int().positive(),
  scheduledAt: z.string().datetime(),
  timezone: z.string().trim().max(80).default("Asia/Riyadh"),
  notes: z.string().trim().max(1000).optional(),
});

const updateTrialStatusSchema = z.object({
  status: z.enum(["pending", "confirmed", "completed", "cancelled"]),
});

router.get("/public/trial-slots", async (req, res) => {
  const [settings] = await db
    .select({ allowTrialBooking: academySettingsTable.allowTrialBooking })
    .from(academySettingsTable)
    .limit(1);
  if (settings && !settings.allowTrialBooking) {
    res.status(403).json({ error: "حجز الحصص التجريبية مغلق حالياً" });
    return;
  }

  const teacherId = parsePositiveInt(req.query.teacherId);
  const dateStr =
    typeof req.query.date === "string" ? req.query.date.trim() : "";

  if (!teacherId || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    res.status(400).json({ error: "يرجى تحديد المعلم والتاريخ بصيغة YYYY-MM-DD" });
    return;
  }

  const [teacher] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(
      and(
        eq(usersTable.id, teacherId),
        eq(usersTable.role, "teacher"),
        eq(usersTable.isActive, true),
        isNull(usersTable.deletedAt),
      ),
    )
    .limit(1);

  if (!teacher) {
    res.status(404).json({ error: "المعلم غير موجود" });
    return;
  }

  const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
  const dayEnd = new Date(`${dateStr}T23:59:59.999Z`);
  if (Number.isNaN(dayStart.getTime())) {
    res.status(400).json({ error: "تاريخ غير صالح" });
    return;
  }

  const dayOfWeek = dayStart.getUTCDay();
  const availability = await db
    .select()
    .from(teacherAvailabilityTable)
    .where(
      and(
        eq(teacherAvailabilityTable.teacherId, teacherId),
        eq(teacherAvailabilityTable.dayOfWeek, dayOfWeek),
        eq(teacherAvailabilityTable.isActive, true),
      ),
    );

  // Build candidate 30-min slots (fallback 16:00-21:00 UTC if teacher hasn't set windows yet)
  const windows =
    availability.length > 0
      ? availability.map((w) => ({
          start: w.startTime,
          end: w.endTime,
        }))
      : [{ start: "14:00", end: "19:00" }];

  const candidates: Date[] = [];
  for (const win of windows) {
    const [sh, sm] = win.start.split(":").map(Number);
    const [eh, em] = win.end.split(":").map(Number);
    const startMin = sh * 60 + (sm || 0);
    const endMin = eh * 60 + (em || 0);
    for (let m = startMin; m + 30 <= endMin; m += 30) {
      const hh = String(Math.floor(m / 60)).padStart(2, "0");
      const mm = String(m % 60).padStart(2, "0");
      const slot = new Date(`${dateStr}T${hh}:${mm}:00.000Z`);
      if (slot.getTime() > Date.now() + 15 * 60 * 1000) {
        candidates.push(slot);
      }
    }
  }

  const existingSessions = await db
    .select({
      scheduledAt: sessionsTable.scheduledAt,
      durationMinutes: sessionsTable.durationMinutes,
    })
    .from(sessionsTable)
    .where(
      and(
        eq(sessionsTable.teacherId, teacherId),
        ne(sessionsTable.status, "cancelled"),
        gte(sessionsTable.scheduledAt, dayStart),
        lte(sessionsTable.scheduledAt, dayEnd),
      ),
    );

  const existingTrials = await db
    .select({ scheduledAt: trialBookingsTable.scheduledAt })
    .from(trialBookingsTable)
    .where(
      and(
        eq(trialBookingsTable.teacherId, teacherId),
        ne(trialBookingsTable.status, "cancelled"),
        gte(trialBookingsTable.scheduledAt, dayStart),
        lte(trialBookingsTable.scheduledAt, dayEnd),
      ),
    );

  const slots = candidates
    .filter((slot) => {
      const sStart = slot.getTime();
      const sEnd = sStart + 30 * 60 * 1000;
      const busySession = existingSessions.some((es) => {
        const esStart = new Date(es.scheduledAt).getTime();
        const esEnd = esStart + (es.durationMinutes || 45) * 60 * 1000;
        return sStart < esEnd && esStart < sEnd;
      });
      const busyTrial = existingTrials.some((et) => {
        const etStart = new Date(et.scheduledAt).getTime();
        const etEnd = etStart + 30 * 60 * 1000;
        return sStart < etEnd && etStart < sEnd;
      });
      return !busySession && !busyTrial;
    })
    .map((s) => s.toISOString());

  res.json({ slots });
});

router.post("/public/trial-bookings", async (req, res) => {
  const [settings] = await db
    .select({ allowTrialBooking: academySettingsTable.allowTrialBooking })
    .from(academySettingsTable)
    .limit(1);
  if (settings && !settings.allowTrialBooking) {
    res.status(403).json({ error: "حجز الحصص التجريبية مغلق حالياً" });
    return;
  }

  const parsed = createTrialSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "يرجى التأكد من صحة البيانات المدخلة" });
    return;
  }

  const slotDate = new Date(parsed.data.scheduledAt);
  const maxFuture = Date.now() + 60 * 24 * 60 * 60 * 1000;
  if (
    Number.isNaN(slotDate.getTime()) ||
    slotDate.getTime() < Date.now() ||
    slotDate.getTime() > maxFuture
  ) {
    res.status(400).json({ error: "يجب اختيار موعد مستقبلي صالح خلال 60 يوماً" });
    return;
  }

  const normalizedEmail = parsed.data.visitorEmail.trim().toLowerCase();
  const [teacher] = await db
    .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email })
    .from(usersTable)
    .where(
      and(
        eq(usersTable.id, parsed.data.teacherId),
        eq(usersTable.role, "teacher"),
        eq(usersTable.isActive, true),
        isNull(usersTable.deletedAt),
      ),
    )
    .limit(1);

  if (!teacher) {
    res.status(404).json({ error: "المعلم المحدد غير متاح" });
    return;
  }

  const bookingResult = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${teacher.id + 200_000_000})`);

    // Limit active trials per visitor email to prevent spam & email relay abuse
    const [existingEmailTrial] = await tx
      .select({ id: trialBookingsTable.id })
      .from(trialBookingsTable)
      .where(
        and(
          eq(trialBookingsTable.visitorEmail, normalizedEmail),
          inArray(trialBookingsTable.status, ["pending", "confirmed"]),
        ),
      )
      .limit(1);
    if (existingEmailTrial) {
      return { kind: "email_limit" as const };
    }

    const windowStart = new Date(slotDate.getTime() - 29 * 60 * 1000);
    const windowEnd = new Date(slotDate.getTime() + 29 * 60 * 1000);

    const [conflict] = await tx
      .select({ id: trialBookingsTable.id })
      .from(trialBookingsTable)
      .where(
        and(
          eq(trialBookingsTable.teacherId, teacher.id),
          ne(trialBookingsTable.status, "cancelled"),
          gte(trialBookingsTable.scheduledAt, windowStart),
          lte(trialBookingsTable.scheduledAt, windowEnd),
        ),
      )
      .limit(1);

    if (conflict) {
      return { kind: "conflict" as const };
    }

    const [sessionConflict] = await tx
      .select({ id: sessionsTable.id })
      .from(sessionsTable)
      .where(
        and(
          eq(sessionsTable.teacherId, teacher.id),
          ne(sessionsTable.status, "cancelled"),
          gte(sessionsTable.scheduledAt, new Date(slotDate.getTime() - 120 * 60 * 1000)),
          lte(sessionsTable.scheduledAt, new Date(slotDate.getTime() + 30 * 60 * 1000)),
        ),
      )
      .limit(1);
    if (sessionConflict) {
      return { kind: "conflict" as const };
    }

    const [created] = await tx
      .insert(trialBookingsTable)
      .values({
        visitorName: parsed.data.visitorName,
        visitorEmail: normalizedEmail,
        visitorPhone: parsed.data.visitorPhone,
        teacherId: teacher.id,
        scheduledAt: slotDate,
        timezone: parsed.data.timezone,
        notes: parsed.data.notes ?? null,
        status: "pending",
      })
      .returning();

    return { kind: "ok" as const, booking: created };
  });

  if (bookingResult.kind === "email_limit") {
    res.status(429).json({
      error: "لديك طلب حصة تجريبية نشط بالفعل بهذا البريد الإلكتروني",
    });
    return;
  }
  if (bookingResult.kind === "conflict") {
    res.status(409).json({ error: "هذا الموعد محجوز بالفعل، اختر موعداً آخر" });
    return;
  }
  const booking = bookingResult.booking;

  // Notify teacher and active admins
  const admins = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(and(eq(usersTable.role, "admin"), eq(usersTable.isActive, true)));

  const notifyIds = Array.from(new Set([teacher.id, ...admins.map((a) => a.id)]));
  if (notifyIds.length > 0) {
    await db.insert(notificationsTable).values(
      notifyIds.map((uid) => ({
        userId: uid,
        type: "trial_booking",
        title: "حجز حصة تجريبية جديدة",
        body: `حجز ${parsed.data.visitorName} حصة تجريبية مع ${teacher.name}.`,
        relatedId: booking.id,
      })),
    );
  }

  void sendEmail({
    to: parsed.data.visitorEmail,
    subject: "تأكيد طلب الحصة التجريبية — أكاديمية عاكفين",
    text: `مرحباً ${parsed.data.visitorName}، تم استلام طلب حجز حصتك التجريبية المجانية مع ${teacher.name} بنجاح.`,
    template: "trial_booking",
  });

  res.status(201).json({
    booking: {
      id: booking.id,
      teacherName: teacher.name,
      scheduledAt: booking.scheduledAt,
      timezone: booking.timezone,
      status: booking.status,
    },
  });
});

router.get("/trial-bookings", requireRole("admin", "teacher"), async (req, res) => {
  const isAdmin = req.session.role === "admin";
  const rows = db
    .select({
      id: trialBookingsTable.id,
      visitorName: trialBookingsTable.visitorName,
      visitorEmail: trialBookingsTable.visitorEmail,
      visitorPhone: trialBookingsTable.visitorPhone,
      teacherId: trialBookingsTable.teacherId,
      teacherName: usersTable.name,
      scheduledAt: trialBookingsTable.scheduledAt,
      timezone: trialBookingsTable.timezone,
      notes: trialBookingsTable.notes,
      status: trialBookingsTable.status,
      createdAt: trialBookingsTable.createdAt,
    })
    .from(trialBookingsTable)
    .leftJoin(usersTable, eq(usersTable.id, trialBookingsTable.teacherId));

  const bookings = isAdmin
    ? await rows.orderBy(desc(trialBookingsTable.createdAt))
    : await rows
        .where(eq(trialBookingsTable.teacherId, req.session.userId!))
        .orderBy(desc(trialBookingsTable.createdAt));

  res.json({ bookings });
});

router.patch(
  "/trial-bookings/:id",
  requireRole("admin", "teacher"),
  async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: "معرف الحجز غير صالح" });
      return;
    }
    const parsed = updateTrialStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "حالة غير صالحة" });
      return;
    }

    const [existing] = await db
      .select()
      .from(trialBookingsTable)
      .where(eq(trialBookingsTable.id, id))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: "الحجز غير موجود" });
      return;
    }
    if (
      req.session.role !== "admin" &&
      existing.teacherId !== req.session.userId
    ) {
      res.status(403).json({ error: "غير مصرح بتعديل هذا الحجز" });
      return;
    }

    const [updated] = await db
      .update(trialBookingsTable)
      .set({ status: parsed.data.status })
      .where(eq(trialBookingsTable.id, id))
      .returning();

    res.json({ booking: updated });
  },
);

// ============================================================
// 2. Spaced Repetition Hifz Plan
// ============================================================

const upsertPlanSchema = z.object({
  goalTitle: z.string().trim().min(2).max(255),
  targetSurahStart: z.number().int().min(1).max(114).default(78),
  targetSurahEnd: z.number().int().min(1).max(114).default(114),
  dailyNewPages: z.string().trim().max(16).default("0.5"),
  dailyNearReviewPages: z.string().trim().max(16).default("2"),
  dailyFarReviewPages: z.string().trim().max(16).default("5"),
  targetDays: z.number().int().min(1).max(1825).default(30),
});

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

router.get("/hifz-plan/me", requireAuth, async (req, res) => {
  const [plan] = await db
    .select()
    .from(hifzPlansTable)
    .where(eq(hifzPlansTable.studentId, req.session.userId!))
    .limit(1);

  res.json({
    plan: plan ?? null,
    checkedInToday: Boolean(plan && plan.lastCheckinDate === todayIsoDate()),
  });
});

router.put("/hifz-plan/me", requireAuth, async (req, res) => {
  const parsed = upsertPlanSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات خطة الحفظ غير صالحة" });
    return;
  }

  const userId = req.session.userId!;
  const [existing] = await db
    .select()
    .from(hifzPlansTable)
    .where(eq(hifzPlansTable.studentId, userId))
    .limit(1);

  const now = new Date();
  if (existing) {
    const [updated] = await db
      .update(hifzPlansTable)
      .set({
        goalTitle: parsed.data.goalTitle,
        targetSurahStart: parsed.data.targetSurahStart,
        targetSurahEnd: parsed.data.targetSurahEnd,
        dailyNewPages: parsed.data.dailyNewPages,
        dailyNearReviewPages: parsed.data.dailyNearReviewPages,
        dailyFarReviewPages: parsed.data.dailyFarReviewPages,
        targetDays: parsed.data.targetDays,
        updatedAt: now,
      })
      .where(eq(hifzPlansTable.id, existing.id))
      .returning();
    res.json({
      plan: updated,
      checkedInToday: updated.lastCheckinDate === todayIsoDate(),
    });
    return;
  }

  const [created] = await db
    .insert(hifzPlansTable)
    .values({
      studentId: userId,
      goalTitle: parsed.data.goalTitle,
      targetSurahStart: parsed.data.targetSurahStart,
      targetSurahEnd: parsed.data.targetSurahEnd,
      dailyNewPages: parsed.data.dailyNewPages,
      dailyNearReviewPages: parsed.data.dailyNearReviewPages,
      dailyFarReviewPages: parsed.data.dailyFarReviewPages,
      targetDays: parsed.data.targetDays,
      completedDays: 0,
    })
    .returning();

  res.status(201).json({ plan: created, checkedInToday: false });
});

router.post("/hifz-plan/me/checkin", requireAuth, async (req, res) => {
  const userId = req.session.userId!;
  const today = todayIsoDate();

  const result = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(hifzPlansTable)
      .where(eq(hifzPlansTable.studentId, userId))
      .limit(1);
    if (!existing) return { kind: "missing" as const };

    const [updated] = await tx
      .update(hifzPlansTable)
      .set({
        completedDays: sql`${hifzPlansTable.completedDays} + 1`,
        lastCheckinDate: today,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(hifzPlansTable.id, existing.id),
          sql`(${hifzPlansTable.lastCheckinDate} IS NULL OR ${hifzPlansTable.lastCheckinDate} <> ${today})`,
        ),
      )
      .returning();

    if (!updated) {
      return { kind: "already" as const, plan: existing };
    }

    await tx
      .update(studentProfilesTable)
      .set({
        streak: sql`${studentProfilesTable.streak} + 1`,
        bestStreak: sql`GREATEST(${studentProfilesTable.bestStreak}, ${studentProfilesTable.streak} + 1)`,
      })
      .where(eq(studentProfilesTable.userId, userId));

    return { kind: "checked_in" as const, plan: updated };
  });

  if (result.kind === "missing") {
    res.status(404).json({ error: "يرجى إنشاء خطة حفظ أولاً" });
    return;
  }
  if (result.kind === "already") {
    res.json({ plan: result.plan, checkedInToday: true, alreadyCheckedIn: true });
    return;
  }

  res.json({ plan: result.plan, checkedInToday: true, alreadyCheckedIn: false });
});

// ============================================================
// 3. Timestamped Audio Feedback Markers
// ============================================================

const createMarkerSchema = z.object({
  timestampSeconds: z.number().int().min(0).max(7200),
  category: z.enum(["tajweed", "hifz", "pronunciation", "praise"]).default("tajweed"),
  comment: z.string().trim().min(1).max(500),
});

router.get(
  "/homework/submissions/:submissionId/markers",
  requireAuth,
  async (req, res) => {
    const submissionId = parsePositiveInt(req.params.submissionId);
    if (!submissionId) {
      res.status(400).json({ error: "معرف التسليم غير صالح" });
      return;
    }

    const [sub] = await db
      .select({
        id: homeworkSubmissionsTable.id,
        studentId: homeworkSubmissionsTable.studentId,
      })
      .from(homeworkSubmissionsTable)
      .where(eq(homeworkSubmissionsTable.id, submissionId))
      .limit(1);

    if (!sub) {
      res.status(404).json({ error: "التسليم غير موجود" });
      return;
    }

    const allowed = await canAccessStudent(req, sub.studentId);
    if (!allowed) {
      res.status(403).json({ error: "غير مصرح بعرض هذه الملاحظات" });
      return;
    }

    const markers = await db
      .select({
        id: audioFeedbackMarkersTable.id,
        submissionId: audioFeedbackMarkersTable.submissionId,
        authorId: audioFeedbackMarkersTable.authorId,
        authorName: usersTable.name,
        timestampSeconds: audioFeedbackMarkersTable.timestampSeconds,
        category: audioFeedbackMarkersTable.category,
        comment: audioFeedbackMarkersTable.comment,
        createdAt: audioFeedbackMarkersTable.createdAt,
      })
      .from(audioFeedbackMarkersTable)
      .leftJoin(usersTable, eq(usersTable.id, audioFeedbackMarkersTable.authorId))
      .where(eq(audioFeedbackMarkersTable.submissionId, submissionId))
      .orderBy(asc(audioFeedbackMarkersTable.timestampSeconds));

    res.json({ markers });
  },
);

router.post(
  "/homework/submissions/:submissionId/markers",
  requireRole("teacher", "admin"),
  async (req, res) => {
    const submissionId = parsePositiveInt(req.params.submissionId);
    if (!submissionId) {
      res.status(400).json({ error: "معرف التسليم غير صالح" });
      return;
    }

    const parsed = createMarkerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "بيانات الملاحظة الزمنية غير صالحة" });
      return;
    }

    const [sub] = await db
      .select({
        id: homeworkSubmissionsTable.id,
        studentId: homeworkSubmissionsTable.studentId,
      })
      .from(homeworkSubmissionsTable)
      .where(eq(homeworkSubmissionsTable.id, submissionId))
      .limit(1);

    if (!sub) {
      res.status(404).json({ error: "التسليم غير موجود" });
      return;
    }

    const allowed = await canAccessStudent(req, sub.studentId);
    if (!allowed) {
      res.status(403).json({ error: "غير مصرح بإضافة ملاحظة لهذا الطالب" });
      return;
    }

    const [marker] = await db
      .insert(audioFeedbackMarkersTable)
      .values({
        submissionId,
        authorId: req.session.userId!,
        timestampSeconds: parsed.data.timestampSeconds,
        category: parsed.data.category,
        comment: parsed.data.comment,
      })
      .returning();

    const mins = String(Math.floor(parsed.data.timestampSeconds / 60)).padStart(2, "0");
    const secs = String(parsed.data.timestampSeconds % 60).padStart(2, "0");
    await db.insert(notificationsTable).values({
      userId: sub.studentId,
      type: "audio_feedback",
      title: `ملاحظة صوتية عند ${mins}:${secs}`,
      body: parsed.data.comment,
      relatedId: submissionId,
    });

    res.status(201).json({ marker });
  },
);

router.delete(
  "/homework/submissions/markers/:markerId",
  requireRole("teacher", "admin"),
  async (req, res) => {
    const markerId = parsePositiveInt(req.params.markerId);
    if (!markerId) {
      res.status(400).json({ error: "معرف الملاحظة غير صالح" });
      return;
    }

    const [existing] = await db
      .select()
      .from(audioFeedbackMarkersTable)
      .where(eq(audioFeedbackMarkersTable.id, markerId))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: "الملاحظة غير موجودة" });
      return;
    }

    if (
      req.session.role !== "admin" &&
      existing.authorId !== req.session.userId
    ) {
      res.status(403).json({ error: "غير مصرح بحذف هذه الملاحظة" });
      return;
    }

    await db
      .delete(audioFeedbackMarkersTable)
      .where(eq(audioFeedbackMarkersTable.id, markerId));

    res.json({ ok: true });
  },
);

export default router;

import { Router } from "express";
import bcrypt from "bcryptjs";
import { eq, and, isNull, desc, count, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@workspace/db";
import {
  usersTable,
  studentProfilesTable,
  teacherProfilesTable,
  parentProfilesTable,
  studentParentRelationsTable,
  memorizationProgressTable,
  sessionsTable,
  subscriptionsTable,
  packagesTable,
  attendanceTable,
  notificationsTable,
  academySettingsTable,
  contactInquiriesTable,
  deliveryLogsTable,
  ROLES,
} from "@workspace/db/schema";
import { requireRole } from "../middlewares/auth";
import {
  getDeliveryProviderStatus,
  sendEmail,
  sendWhatsApp,
} from "../lib/delivery";
import { emitUserNotifications } from "../lib/pushBus";
import {
  parsePositiveInt,
  normalizeEmail,
  safeUser,
  revokeUserSessions,
  syncTeacherStudentCount,
  generateMeetingRoom,
  isSafeMeetingUrl,
  findSessionConflict,
} from "../lib/helpers";

const router = Router();

const roleEnum = z.enum(ROLES);

router.get("/admin/stats", requireRole("admin"), async (_req, res) => {
  const [totalStudents] = await db
    .select({ count: count() })
    .from(usersTable)
    .where(eq(usersTable.role, "student"));
  const [totalTeachers] = await db
    .select({ count: count() })
    .from(usersTable)
    .where(eq(usersTable.role, "teacher"));
  const [totalSessions] = await db.select({ count: count() }).from(sessionsTable);
  const [completedSessions] = await db
    .select({ count: count() })
    .from(sessionsTable)
    .where(eq(sessionsTable.status, "completed"));
  const [activeSubscriptions] = await db
    .select({ count: count() })
    .from(subscriptionsTable)
    .where(eq(subscriptionsTable.status, "active"));

  res.json({
    totalStudents: totalStudents.count,
    totalTeachers: totalTeachers.count,
    totalSessions: totalSessions.count,
    completedSessions: completedSessions.count,
    activeSubscriptions: activeSubscriptions.count,
  });
});

router.get("/admin/users", requireRole("admin"), async (req, res) => {
  let roleFilter: string | undefined;
  if (req.query.role !== undefined) {
    const parsedRole = roleEnum.safeParse(req.query.role);
    if (!parsedRole.success) {
      res.status(400).json({ error: "دور غير صالح" });
      return;
    }
    roleFilter = parsedRole.data;
  }

  const query = db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      phone: usersTable.phone,
      role: usersTable.role,
      isActive: usersTable.isActive,
      createdAt: usersTable.createdAt,
    })
    .from(usersTable);

  const users = roleFilter
    ? await query.where(eq(usersTable.role, roleFilter)).orderBy(desc(usersTable.createdAt))
    : await query.orderBy(desc(usersTable.createdAt));
  res.json({ users });
});

router.post("/admin/users", requireRole("admin"), async (req, res) => {
  const parsed = z
    .object({
      name: z.string().trim().min(2).max(255),
      email: z.string().trim().email().max(255),
      phone: z.string().trim().max(50).optional(),
      password: z.string().min(8).max(72),
      role: roleEnum,
      level: z.string().trim().max(20).optional(),
      teacherId: z.number().int().positive().optional(),
      specialization: z.string().trim().max(255).optional(),
      bio: z.string().trim().max(2000).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة", details: parsed.error.flatten() });
    return;
  }

  const email = normalizeEmail(parsed.data.email);
  const existing = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(sql`lower(${usersTable.email}) = ${email}`)
    .limit(1);
  if (existing.length > 0) {
    res.status(409).json({ error: "البريد الإلكتروني مسجل مسبقاً" });
    return;
  }

  if (parsed.data.role === "student" && parsed.data.teacherId !== undefined) {
    const [teacher] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(and(eq(usersTable.id, parsed.data.teacherId), eq(usersTable.role, "teacher")))
      .limit(1);
    if (!teacher) {
      res.status(404).json({ error: "المعلم المحدد غير موجود" });
      return;
    }
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const created = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(usersTable)
      .values({
        name: parsed.data.name,
        email,
        phone: parsed.data.phone,
        passwordHash,
        role: parsed.data.role,
      })
      .returning();

    if (parsed.data.role === "student") {
      await tx.insert(studentProfilesTable).values({
        userId: user.id,
        level: parsed.data.level ?? "مبتدئ",
        teacherId: parsed.data.teacherId ?? null,
      });
      await tx
        .insert(memorizationProgressTable)
        .values({ studentId: user.id })
        .onConflictDoNothing();
    } else if (parsed.data.role === "teacher") {
      await tx.insert(teacherProfilesTable).values({
        userId: user.id,
        specialization: parsed.data.specialization,
        bio: parsed.data.bio,
      });
    } else if (parsed.data.role === "parent") {
      await tx.insert(parentProfilesTable).values({ userId: user.id });
    }

    return user;
  });

  if (parsed.data.role === "student" && parsed.data.teacherId) {
    await syncTeacherStudentCount(parsed.data.teacherId);
  }

  res.status(201).json({ user: safeUser(created) });
});

router.patch("/admin/users/:id", requireRole("admin"), async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const parsed = z
    .object({
      name: z.string().trim().min(1).max(255).optional(),
      role: roleEnum.optional(),
      phone: z.string().trim().max(50).optional(),
      isActive: z.boolean().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const updated = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .limit(1);
    if (!existing) return null;

    const roleChanged = Boolean(parsed.data.role && parsed.data.role !== existing.role);
    const [user] = await tx
      .update(usersTable)
      .set({
        ...parsed.data,
        ...(parsed.data.isActive === false
          ? { resetToken: null, resetTokenExpiresAt: null }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(usersTable.id, id))
      .returning();

    const targetRole = parsed.data.role ?? existing.role;

    if (roleChanged) {
      if (existing.role === "teacher" && targetRole !== "teacher") {
        await tx
          .update(studentProfilesTable)
          .set({ teacherId: null, updatedAt: new Date() })
          .where(eq(studentProfilesTable.teacherId, id));
      }
      if (targetRole === "student") {
        await tx
          .insert(studentProfilesTable)
          .values({ userId: id })
          .onConflictDoNothing();
        await tx
          .insert(memorizationProgressTable)
          .values({ studentId: id })
          .onConflictDoNothing();
      } else if (targetRole === "teacher") {
        await tx
          .insert(teacherProfilesTable)
          .values({ userId: id })
          .onConflictDoNothing();
      } else if (targetRole === "parent") {
        await tx
          .insert(parentProfilesTable)
          .values({ userId: id })
          .onConflictDoNothing();
      }
    }

    if (parsed.data.isActive !== undefined) {
      const active = parsed.data.isActive;
      await tx
        .update(studentProfilesTable)
        .set({ isActive: active, updatedAt: new Date() })
        .where(eq(studentProfilesTable.userId, id));
      await tx
        .update(teacherProfilesTable)
        .set({ isActive: active, updatedAt: new Date() })
        .where(eq(teacherProfilesTable.userId, id));
      await tx
        .update(parentProfilesTable)
        .set({ isActive: active, updatedAt: new Date() })
        .where(eq(parentProfilesTable.userId, id));
    }

    return { user, roleChanged };
  });

  if (!updated) {
    res.status(404).json({ error: "المستخدم غير موجود" });
    return;
  }

  if (parsed.data.isActive === false || updated.roleChanged) {
    await revokeUserSessions(id);
  }

  res.json({ user: safeUser(updated.user) });
});

router.get("/admin/packages", requireRole("admin"), async (_req, res) => {
  const packages = await db.select().from(packagesTable).orderBy(packagesTable.id);
  res.json({ packages });
});

router.post("/admin/packages", requireRole("admin"), async (req, res) => {
  const parsed = z
    .object({
      name: z.string().trim().min(1).max(255),
      description: z.string().max(2000).optional(),
      sessionsPerWeek: z.number().int().min(1).default(3),
      sessionDurationMinutes: z.number().int().min(15).max(180).default(45),
      priceMonthly: z.number().min(0).default(0),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const [pkg] = await db
    .insert(packagesTable)
    .values({
      ...parsed.data,
      priceMonthly: parsed.data.priceMonthly.toString(),
    })
    .returning();
  res.status(201).json({ package: pkg });
});

router.patch("/admin/packages/:id", requireRole("admin"), async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف الباقة غير صالح" });
    return;
  }

  const parsed = z
    .object({
      name: z.string().trim().min(1).max(255).optional(),
      description: z.string().max(2000).optional(),
      sessionsPerWeek: z.number().int().min(1).optional(),
      sessionDurationMinutes: z.number().int().min(15).max(180).optional(),
      priceMonthly: z.number().min(0).optional(),
      isActive: z.boolean().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const patchData = {
    ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
    ...(parsed.data.description !== undefined
      ? { description: parsed.data.description }
      : {}),
    ...(parsed.data.sessionsPerWeek !== undefined
      ? { sessionsPerWeek: parsed.data.sessionsPerWeek }
      : {}),
    ...(parsed.data.sessionDurationMinutes !== undefined
      ? { sessionDurationMinutes: parsed.data.sessionDurationMinutes }
      : {}),
    ...(parsed.data.priceMonthly !== undefined
      ? { priceMonthly: parsed.data.priceMonthly.toString() }
      : {}),
    ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
    updatedAt: new Date(),
  };

  const [pkg] = await db
    .update(packagesTable)
    .set(patchData)
    .where(eq(packagesTable.id, id))
    .returning();

  if (!pkg) {
    res.status(404).json({ error: "الباقة غير موجودة" });
    return;
  }

  res.json({ package: pkg });
});

router.delete("/admin/packages/:id", requireRole("admin"), async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف الباقة غير صالح" });
    return;
  }

  const [existing] = await db
    .select({ id: packagesTable.id })
    .from(packagesTable)
    .where(eq(packagesTable.id, id))
    .limit(1);
  if (!existing) {
    res.status(404).json({ error: "الباقة غير موجودة" });
    return;
  }

  const [subRef] = await db
    .select({ id: subscriptionsTable.id })
    .from(subscriptionsTable)
    .where(eq(subscriptionsTable.packageId, id))
    .limit(1);

  if (subRef) {
    await db
      .update(packagesTable)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(packagesTable.id, id));
    res.json({ ok: true, deactivated: true });
    return;
  }

  await db.delete(packagesTable).where(eq(packagesTable.id, id));
  res.json({ ok: true, deactivated: false });
});

router.patch("/admin/students/:id/teacher", requireRole("admin"), async (req, res) => {
  const studentId = parsePositiveInt(req.params.id);
  if (!studentId) {
    res.status(400).json({ error: "معرّف الطالب غير صالح" });
    return;
  }

  const parsed = z
    .object({
      teacherId: z.number().int().positive(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "معرّف المعلم مطلوب" });
    return;
  }

  const [student] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(and(eq(usersTable.id, studentId), eq(usersTable.role, "student")))
    .limit(1);
  if (!student) {
    res.status(404).json({ error: "الطالب غير موجود" });
    return;
  }

  const [teacher] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(and(eq(usersTable.id, parsed.data.teacherId), eq(usersTable.role, "teacher")))
    .limit(1);
  if (!teacher) {
    res.status(404).json({ error: "المعلم غير موجود" });
    return;
  }

  const [existingProfile] = await db
    .select({ teacherId: studentProfilesTable.teacherId })
    .from(studentProfilesTable)
    .where(eq(studentProfilesTable.userId, studentId))
    .limit(1);

  const oldTeacherId = existingProfile?.teacherId ?? null;

  await db
    .insert(studentProfilesTable)
    .values({ userId: studentId, teacherId: parsed.data.teacherId })
    .onConflictDoUpdate({
      target: studentProfilesTable.userId,
      set: { teacherId: parsed.data.teacherId, updatedAt: new Date() },
    });

  await syncTeacherStudentCount(oldTeacherId);
  await syncTeacherStudentCount(parsed.data.teacherId);

  res.json({ ok: true, studentId, teacherId: parsed.data.teacherId });
});

router.get("/admin/parents/links", requireRole("admin"), async (_req, res) => {
  const parentUser = alias(usersTable, "parent_user");
  const links = await db
    .select({
      id: studentParentRelationsTable.id,
      studentId: studentParentRelationsTable.studentId,
      parentId: studentParentRelationsTable.parentId,
      studentName: usersTable.name,
      parentName: parentUser.name,
    })
    .from(studentParentRelationsTable)
    .innerJoin(usersTable, eq(usersTable.id, studentParentRelationsTable.studentId))
    .innerJoin(parentUser, eq(parentUser.id, studentParentRelationsTable.parentId))
    .orderBy(desc(studentParentRelationsTable.createdAt));

  res.json({ links });
});

router.post("/admin/parents/link", requireRole("admin"), async (req, res) => {
  const parsed = z
    .object({
      studentId: z.number().int().positive(),
      parentId: z.number().int().positive(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const [student] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(and(eq(usersTable.id, parsed.data.studentId), eq(usersTable.role, "student")))
    .limit(1);
  if (!student) {
    res.status(404).json({ error: "الطالب غير موجود" });
    return;
  }

  const [parent] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(and(eq(usersTable.id, parsed.data.parentId), eq(usersTable.role, "parent")))
    .limit(1);
  if (!parent) {
    res.status(404).json({ error: "ولي الأمر غير موجود" });
    return;
  }

  await db
    .insert(studentParentRelationsTable)
    .values({
      studentId: parsed.data.studentId,
      parentId: parsed.data.parentId,
    })
    .onConflictDoNothing();

  res.status(201).json({ ok: true });
});

router.delete("/admin/parents/link", requireRole("admin"), async (req, res) => {
  const studentId = parsePositiveInt(req.query.studentId ?? req.body?.studentId);
  const parentId = parsePositiveInt(req.query.parentId ?? req.body?.parentId);
  if (!studentId || !parentId) {
    res.status(400).json({ error: "معرّف الطالب وولي الأمر مطلوبان" });
    return;
  }

  await db
    .delete(studentParentRelationsTable)
    .where(
      and(
        eq(studentParentRelationsTable.studentId, studentId),
        eq(studentParentRelationsTable.parentId, parentId),
      ),
    );

  res.json({ ok: true });
});

router.post("/admin/notifications/broadcast", requireRole("admin"), async (req, res) => {
  const parsed = z
    .object({
      targetRole: z.enum(["all", "student", "teacher", "parent"]),
      type: z.string().trim().max(50).default("info"),
      title: z.string().trim().min(1).max(255),
      body: z.string().trim().min(1).max(2000),
      channels: z
        .array(z.enum(["in_app", "email", "whatsapp"]))
        .min(1)
        .default(["in_app"]),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const baseWhere = and(eq(usersTable.isActive, true), isNull(usersTable.deletedAt));
  const users =
    parsed.data.targetRole === "all"
      ? await db
          .select({
            id: usersTable.id,
            email: usersTable.email,
            phone: usersTable.phone,
          })
          .from(usersTable)
          .where(baseWhere)
      : await db
          .select({
            id: usersTable.id,
            email: usersTable.email,
            phone: usersTable.phone,
          })
          .from(usersTable)
          .where(and(baseWhere, eq(usersTable.role, parsed.data.targetRole)));

  const channels = new Set(parsed.data.channels);
  let emailSent = 0;
  let whatsappSent = 0;

  if (channels.has("in_app") && users.length > 0) {
    const inserted = await db
      .insert(notificationsTable)
      .values(
        users.map((u) => ({
          userId: u.id,
          type: parsed.data.type,
          title: parsed.data.title,
          body: parsed.data.body,
        })),
      )
      .returning();
    emitUserNotifications(inserted);
  }

  if (channels.has("email")) {
    for (const u of users) {
      await sendEmail({
        to: u.email,
        subject: parsed.data.title,
        text: parsed.data.body,
        template: "broadcast",
        userId: u.id,
      });
      emailSent++;
    }
  }

  if (channels.has("whatsapp")) {
    for (const u of users) {
      if (u.phone && u.phone.trim().length > 0) {
        await sendWhatsApp({
          to: u.phone,
          body: `${parsed.data.title}\n${parsed.data.body}`,
          template: "broadcast",
          userId: u.id,
        });
        whatsappSent++;
      }
    }
  }

  res.status(201).json({ ok: true, count: users.length, emailSent, whatsappSent });
});

router.get("/admin/delivery-logs", requireRole("admin"), async (req, res) => {
  const channelParam = req.query.channel;
  let logs;
  if (channelParam === "email" || channelParam === "whatsapp") {
    logs = await db
      .select()
      .from(deliveryLogsTable)
      .where(eq(deliveryLogsTable.channel, channelParam))
      .orderBy(desc(deliveryLogsTable.createdAt))
      .limit(100);
  } else {
    logs = await db
      .select()
      .from(deliveryLogsTable)
      .orderBy(desc(deliveryLogsTable.createdAt))
      .limit(100);
  }

  res.json({
    logs,
    providers: getDeliveryProviderStatus(),
  });
});

router.post("/admin/delivery-logs/test", requireRole("admin"), async (req, res) => {
  const parsed = z
    .object({
      channel: z.enum(["email", "whatsapp"]),
      recipient: z.string().trim().min(3).max(255),
      message: z.string().trim().max(1000).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات الاختبار غير صالحة" });
    return;
  }

  const text =
    parsed.data.message ||
    "رسالة اختبارية من نظام الإشعارات في أكاديمية عاكفين للقرآن الكريم.";

  const log =
    parsed.data.channel === "email"
      ? await sendEmail({
          to: parsed.data.recipient,
          subject: "اختبار البريد الإلكتروني — أكاديمية عاكفين",
          text,
          template: "test",
          userId: req.session.userId,
        })
      : await sendWhatsApp({
          to: parsed.data.recipient,
          body: text,
          template: "test",
          userId: req.session.userId,
        });

  if (!log) {
    res.status(500).json({ error: "تعذر حفظ سجل الإرسال" });
    return;
  }

  res.status(201).json({ log });
});

router.get("/admin/settings", requireRole("admin"), async (_req, res) => {
  let [settings] = await db.select().from(academySettingsTable).limit(1);
  if (!settings) {
    [settings] = await db.insert(academySettingsTable).values({}).returning();
  }
  res.json({ settings });
});

router.patch("/admin/settings", requireRole("admin"), async (req, res) => {
  const parsed = z
    .object({
      academyName: z.string().trim().min(1).max(255).optional(),
      academyEmail: z.string().trim().email().max(255).optional(),
      academyPhone: z.string().trim().max(50).optional(),
      academyDescription: z.string().max(2000).optional(),
      defaultSessionDuration: z.number().int().min(15).max(180).optional(),
      maxStudentsPerTeacher: z.number().int().min(1).max(500).optional(),
      allowTrialBooking: z.boolean().optional(),
      notifyEmail: z.boolean().optional(),
      notifySessionReminder: z.boolean().optional(),
      notifyHomework: z.boolean().optional(),
      notifyEvaluation: z.boolean().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  let [existing] = await db.select().from(academySettingsTable).limit(1);
  if (!existing) {
    [existing] = await db.insert(academySettingsTable).values({}).returning();
  }

  const [settings] = await db
    .update(academySettingsTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(academySettingsTable.id, existing.id))
    .returning();

  res.json({ settings });
});

router.post("/admin/sessions", requireRole("admin"), async (req, res) => {
  const parsed = z
    .object({
      studentId: z.number().int().positive(),
      teacherId: z.number().int().positive(),
      scheduledAt: z.string().datetime(),
      surah: z.string().max(255).optional(),
      durationMinutes: z.number().int().min(15).max(120).default(45),
      meetingUrl: z
        .string()
        .trim()
        .max(500)
        .refine(isSafeMeetingUrl, "رابط الاجتماع يجب أن يبدأ بـ https://")
        .optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const { studentId, teacherId, scheduledAt, surah, durationMinutes, meetingUrl } =
    parsed.data;

  const [student] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(and(eq(usersTable.id, studentId), eq(usersTable.role, "student")))
    .limit(1);
  if (!student) {
    res.status(404).json({ error: "الطالب غير موجود" });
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

  const scheduledDate = new Date(scheduledAt);
  const conflict = await findSessionConflict({
    teacherId,
    studentId,
    scheduledAt: scheduledDate,
    durationMinutes,
  });
  if (conflict.conflict) {
    res.status(409).json({
      error:
        conflict.reason === "teacher"
          ? "يوجد تعارض في جدول المعلم مع جلسة أخرى في هذا التوقيت"
          : "يوجد تعارض في جدول الطالب مع جلسة أخرى في هذا التوقيت",
    });
    return;
  }

  const session = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(sessionsTable)
      .values({
        studentId,
        teacherId,
        scheduledAt: scheduledDate,
        surah,
        durationMinutes,
        meetingRoom: generateMeetingRoom(),
        meetingUrl: meetingUrl ?? null,
      })
      .returning();

    await tx
      .insert(attendanceTable)
      .values({ sessionId: created.id, studentId, attended: false })
      .onConflictDoNothing();

    return created;
  });

  res.status(201).json({ session });
});

const inquiryStatusEnum = z.enum(["new", "in_progress", "resolved"]);

router.get("/admin/inquiries", requireRole("admin"), async (req, res) => {
  const statusParam = req.query.status;
  if (statusParam !== undefined && statusParam !== "" && statusParam !== "all") {
    const parsedStatus = inquiryStatusEnum.safeParse(statusParam);
    if (!parsedStatus.success) {
      res.status(400).json({ error: "حالة الاستفسار غير صالحة" });
      return;
    }
    const inquiries = await db
      .select()
      .from(contactInquiriesTable)
      .where(eq(contactInquiriesTable.status, parsedStatus.data))
      .orderBy(desc(contactInquiriesTable.createdAt));
    res.json({ inquiries });
    return;
  }

  const inquiries = await db
    .select()
    .from(contactInquiriesTable)
    .orderBy(desc(contactInquiriesTable.createdAt));
  res.json({ inquiries });
});

router.patch("/admin/inquiries/:id", requireRole("admin"), async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف الاستفسار غير صالح" });
    return;
  }

  const parsed = z
    .object({
      status: inquiryStatusEnum.optional(),
      adminNotes: z.string().trim().max(2000).nullable().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const updates: {
    status?: string;
    adminNotes?: string | null;
    updatedAt: Date;
  } = { updatedAt: new Date() };

  if (parsed.data.status !== undefined) updates.status = parsed.data.status;
  if (parsed.data.adminNotes !== undefined) updates.adminNotes = parsed.data.adminNotes;

  const [inquiry] = await db
    .update(contactInquiriesTable)
    .set(updates)
    .where(eq(contactInquiriesTable.id, id))
    .returning();

  if (!inquiry) {
    res.status(404).json({ error: "الاستفسار غير موجود" });
    return;
  }

  res.json({ inquiry });
});

router.delete("/admin/inquiries/:id", requireRole("admin"), async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف الاستفسار غير صالح" });
    return;
  }

  const [deleted] = await db
    .delete(contactInquiriesTable)
    .where(eq(contactInquiriesTable.id, id))
    .returning({ id: contactInquiriesTable.id });

  if (!deleted) {
    res.status(404).json({ error: "الاستفسار غير موجود" });
    return;
  }

  res.json({ ok: true });
});

export default router;

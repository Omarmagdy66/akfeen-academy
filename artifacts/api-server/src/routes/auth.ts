import crypto from "node:crypto";
import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { eq, and, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@workspace/db";
import {
  usersTable,
  studentProfilesTable,
  teacherProfilesTable,
  parentProfilesTable,
  memorizationProgressTable,
  packagesTable,
  subscriptionsTable,
} from "@workspace/db/schema";
import {
  normalizeEmail,
  hashResetToken,
  safeUser,
  regenerateSession,
  revokeUserSessions,
  revokeOtherUserSessions,
  disconnectUserFromClassrooms,
  syncTeacherStudentCount,
} from "../lib/helpers";
import { requireAuth, clearSessionCookie } from "../middlewares/auth";
import { getAppBaseUrl, sendEmail } from "../lib/delivery";

const router: IRouter = Router();

const safePasswordSchema = z
  .string()
  .min(8)
  .max(72)
  .refine((v) => Buffer.byteLength(v, "utf8") <= 72, "كلمة المرور طويلة جداً");

const registerSchema = z.object({
  name: z.string().trim().min(2).max(255),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(50).optional(),
  password: safePasswordSchema,
  role: z.enum(["student", "parent"]).default("student"),
  level: z.string().trim().max(20).optional(),
  packageId: z.number().int().positive().optional(),
  teacherId: z.number().int().positive().optional(),
  notes: z.string().trim().max(500).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(72),
});

const forgotSchema = z.object({
  email: z.string().trim().email().max(255),
});

const resetSchema = z.object({
  token: z.string().trim().min(1).max(255),
  password: safePasswordSchema,
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: safePasswordSchema,
});

const updateMeSchema = z.object({
  name: z.string().trim().min(2).max(255).optional(),
  phone: z.string().trim().max(50).optional(),
  level: z.string().trim().max(20).optional(),
  specialization: z.string().trim().max(255).optional(),
  bio: z.string().trim().max(2000).optional(),
});

router.post("/auth/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة", details: parsed.error.flatten() });
    return;
  }

  const { name, phone, password, role, level, packageId, teacherId, notes } = parsed.data;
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

  if (role === "student" && packageId !== undefined) {
    const [pkg] = await db
      .select({ id: packagesTable.id })
      .from(packagesTable)
      .where(and(eq(packagesTable.id, packageId), eq(packagesTable.isActive, true)))
      .limit(1);
    if (!pkg) {
      res.status(400).json({ error: "الباقة المختارة غير متاحة" });
      return;
    }
  }

  if (role === "student" && teacherId !== undefined) {
    const [teacher] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(
        and(
          eq(usersTable.id, teacherId),
          eq(usersTable.role, "teacher"),
          eq(usersTable.isActive, true),
        ),
      )
      .limit(1);
    if (!teacher) {
      res.status(400).json({ error: "المعلم المختار غير متاح" });
      return;
    }
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(usersTable)
      .values({ name, email, phone, passwordHash, role })
      .returning();

    if (role === "student") {
      await tx.insert(studentProfilesTable).values({
        userId: created.id,
        level: level ?? "مبتدئ",
        teacherId: teacherId ?? null,
        notes: notes || null,
      });

      await tx
        .insert(memorizationProgressTable)
        .values({ studentId: created.id })
        .onConflictDoNothing();

      if (packageId !== undefined) {
        await tx.insert(subscriptionsTable).values({
          studentId: created.id,
          packageId,
          status: "pending_payment",
        });
      }
    } else if (role === "parent") {
      await tx.insert(parentProfilesTable).values({
        userId: created.id,
      });
    }

    return created;
  });

  if (role === "student" && teacherId !== undefined) {
    await syncTeacherStudentCount(teacherId);
  }

  await regenerateSession(req);
  req.session.userId = user.id;
  req.session.role = user.role;

  void sendEmail({
    to: user.email,
    subject: "أهلاً بك في أكاديمية عاكفين للقرآن الكريم",
    text: `السلام عليكم ${user.name}،\nيسعدنا انضمامك إلى أكاديمية عاكفين للقرآن الكريم.\nيمكنك الدخول إلى لوحة التحكم الخاصة بك في أي وقت عبر:\n${getAppBaseUrl()}/login`,
    template: "welcome",
    userId: user.id,
  });

  res.status(201).json({ user: safeUser(user) });
});

router.post("/auth/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const email = normalizeEmail(parsed.data.email);
  const { password } = parsed.data;

  const [user] = await db
    .select()
    .from(usersTable)
    .where(sql`lower(${usersTable.email}) = ${email}`)
    .limit(1);
  if (!user) {
    res.status(401).json({ error: "البريد الإلكتروني أو كلمة المرور غير صحيحة" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "البريد الإلكتروني أو كلمة المرور غير صحيحة" });
    return;
  }

  if (!user.isActive || user.deletedAt !== null) {
    res.status(403).json({ error: "الحساب موقوف، يرجى التواصل مع الإدارة" });
    return;
  }

  await regenerateSession(req);
  req.session.userId = user.id;
  req.session.role = user.role;

  res.json({ user: safeUser(user) });
});

router.post("/auth/logout", (req, res) => {
  const userId = req.session?.userId;
  req.session.destroy((err) => {
    if (err) {
      req.log.error({ err }, "Failed to destroy session during logout");
    }
    if (userId) {
      disconnectUserFromClassrooms(userId);
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });
});

router.get("/auth/me", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ error: "غير مسجّل الدخول" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.session.userId))
    .limit(1);
  if (!user || !user.isActive || user.deletedAt !== null) {
    req.session.destroy(() => {});
    clearSessionCookie(res);
    res.status(401).json({ error: "انتهت الجلسة أو تم إيقاف الحساب" });
    return;
  }

  req.session.role = user.role;
  res.json({ user: safeUser(user) });
});

router.post("/auth/forgot-password", async (req, res) => {
  const parsed = forgotSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بريد إلكتروني غير صالح" });
    return;
  }

  const email = normalizeEmail(parsed.data.email);
  const [user] = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      isActive: usersTable.isActive,
      deletedAt: usersTable.deletedAt,
    })
    .from(usersTable)
    .where(sql`lower(${usersTable.email}) = ${email}`)
    .limit(1);

  if (user && user.isActive && user.deletedAt === null) {
    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashResetToken(token);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60);
    await db
      .update(usersTable)
      .set({ resetToken: tokenHash, resetTokenExpiresAt: expiresAt, updatedAt: new Date() })
      .where(eq(usersTable.id, user.id));

    const resetLink = `${getAppBaseUrl()}/reset-password?token=${token}`;
    await sendEmail({
      to: user.email,
      subject: "إعادة تعيين كلمة المرور — أكاديمية عاكفين",
      text: `السلام عليكم ${user.name}،\nتلقّينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك.\nاضغط على الرابط التالي (صالح لمدة ساعة واحدة):\n${resetLink}\nإذا لم تطلب ذلك، يمكنك تجاهل هذه الرسالة.`,
      logBody: "طلب إعادة تعيين كلمة المرور — تم إرسال رابط آمن صالح لمدة ساعة واحدة.",
      template: "password_reset",
      userId: user.id,
    });
    req.log.info({ userId: user.id }, "Password reset requested");
  }

  res.json({ ok: true, message: "إذا كان البريد مسجّلاً، ستصلك رسالة قريباً" });
});

router.post("/auth/reset-password", async (req, res) => {
  const parsed = resetSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const tokenHash = hashResetToken(parsed.data.token);
  const now = new Date();
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);

  // Atomic single-use reset token consumption + active account check
  const consumed = await db.execute(sql`
    UPDATE users
    SET password_hash = ${passwordHash},
        reset_token = NULL,
        reset_token_expires_at = NULL,
        updated_at = ${now}
    WHERE reset_token = ${tokenHash}
      AND reset_token_expires_at >= ${now}
      AND is_active = true
      AND deleted_at IS NULL
    RETURNING id
  `);

  const updatedId = (consumed.rows?.[0] as { id?: number } | undefined)?.id;
  if (!updatedId) {
    res.status(400).json({ error: "الرابط منتهي الصلاحية أو غير صالح" });
    return;
  }

  await revokeUserSessions(updatedId);
  res.json({ ok: true });
});

router.post("/auth/change-password", requireAuth, async (req, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.session.userId!))
    .limit(1);
  if (!user) {
    res.status(404).json({ error: "المستخدم غير موجود" });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "كلمة المرور الحالية غير صحيحة" });
    return;
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await db
    .update(usersTable)
    .set({
      passwordHash,
      resetToken: null,
      resetTokenExpiresAt: null,
      updatedAt: new Date(),
    })
    .where(eq(usersTable.id, user.id));

  await regenerateSession(req);
  req.session.userId = user.id;
  req.session.role = user.role;
  await revokeOtherUserSessions(user.id, req.sessionID);
  disconnectUserFromClassrooms(user.id);

  res.json({ ok: true });
});

router.patch("/auth/me", requireAuth, async (req, res) => {
  const parsed = updateMeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const userId = req.session.userId!;
  const role = req.session.role!;
  const now = new Date();

  const updated = await db.transaction(async (tx) => {
    const userPatch: { name?: string; phone?: string; updatedAt: Date } = {
      updatedAt: now,
    };
    if (parsed.data.name !== undefined) userPatch.name = parsed.data.name;
    if (parsed.data.phone !== undefined) userPatch.phone = parsed.data.phone;

    const [user] = await tx
      .update(usersTable)
      .set(userPatch)
      .where(eq(usersTable.id, userId))
      .returning();

    if (role === "student" && parsed.data.level !== undefined) {
      await tx
        .update(studentProfilesTable)
        .set({ level: parsed.data.level, updatedAt: now })
        .where(eq(studentProfilesTable.userId, userId));
    }

    if (
      role === "teacher" &&
      (parsed.data.specialization !== undefined || parsed.data.bio !== undefined)
    ) {
      await tx
        .insert(teacherProfilesTable)
        .values({
          userId,
          specialization: parsed.data.specialization,
          bio: parsed.data.bio,
        })
        .onConflictDoUpdate({
          target: teacherProfilesTable.userId,
          set: {
            ...(parsed.data.specialization !== undefined
              ? { specialization: parsed.data.specialization }
              : {}),
            ...(parsed.data.bio !== undefined ? { bio: parsed.data.bio } : {}),
            updatedAt: now,
          },
        });
    }

    return user;
  });

  if (!updated) {
    res.status(404).json({ error: "المستخدم غير موجود" });
    return;
  }

  res.json({ user: safeUser(updated) });
});

export default router;

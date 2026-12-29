import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { eq, and, or, desc, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@workspace/db";
import {
  certificatesTable,
  usersTable,
  studentProfilesTable,
  studentParentRelationsTable,
  notificationsTable,
  academySettingsTable,
} from "@workspace/db/schema";
import { requireAuth, requireRole } from "../middlewares/auth";
import {
  parsePositiveInt,
  canAccessStudent,
  isTeacherOfStudent,
} from "../lib/helpers";
import { generateCertificateCode } from "../lib/payments";
import { getAppBaseUrl, sendEmail, sendWhatsApp } from "../lib/delivery";

const router = Router();

const certIssueLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.CERT_RATE_LIMIT_MAX ?? 20),
  keyGenerator: (req) => String(req.session?.userId ?? req.ip ?? "anon"),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "تم تجاوز الحد المسموح لإصدار الشهادات، يرجى المحاولة لاحقاً" },
});

router.get("/public/certificates/:code", async (req, res) => {
  const code = String(req.params.code ?? "").trim().toUpperCase();
  if (!code || code.length > 32) {
    res.status(400).json({ error: "رمز التحقق غير صالح" });
    return;
  }

  const teacherUser = alias(usersTable, "teacher_user");
  const [cert] = await db
    .select({
      verificationCode: certificatesTable.verificationCode,
      category: certificatesTable.category,
      title: certificatesTable.title,
      description: certificatesTable.description,
      grade: certificatesTable.grade,
      issuedAt: certificatesTable.issuedAt,
      studentName: usersTable.name,
      teacherName: teacherUser.name,
    })
    .from(certificatesTable)
    .innerJoin(usersTable, eq(usersTable.id, certificatesTable.studentId))
    .leftJoin(teacherUser, eq(teacherUser.id, certificatesTable.teacherId))
    .where(sql`upper(${certificatesTable.verificationCode}) = ${code}`)
    .limit(1);

  if (!cert) {
    res.status(404).json({ error: "لم يتم العثور على شهادة بهذا الرمز" });
    return;
  }

  const [settings] = await db.select().from(academySettingsTable).limit(1);

  res.json({
    certificate: {
      ...cert,
      academyName: settings?.academyName ?? "أكاديمية عاكفين للقرآن الكريم",
    },
  });
});

router.get("/certificates", requireAuth, async (req, res) => {
  const userId = req.session.userId!;
  const role = req.session.role!;

  const teacherUser = alias(usersTable, "teacher_user");
  const issuerUser = alias(usersTable, "issuer_user");

  const baseSelect = db
    .select({
      id: certificatesTable.id,
      verificationCode: certificatesTable.verificationCode,
      studentId: certificatesTable.studentId,
      studentName: usersTable.name,
      teacherId: certificatesTable.teacherId,
      teacherName: teacherUser.name,
      issuedById: certificatesTable.issuedById,
      issuerName: issuerUser.name,
      category: certificatesTable.category,
      title: certificatesTable.title,
      description: certificatesTable.description,
      grade: certificatesTable.grade,
      issuedAt: certificatesTable.issuedAt,
    })
    .from(certificatesTable)
    .innerJoin(usersTable, eq(usersTable.id, certificatesTable.studentId))
    .leftJoin(teacherUser, eq(teacherUser.id, certificatesTable.teacherId))
    .innerJoin(issuerUser, eq(issuerUser.id, certificatesTable.issuedById));

  if (role === "admin") {
    const certificates = await baseSelect.orderBy(
      desc(certificatesTable.issuedAt),
    );
    res.json({ certificates });
    return;
  }

  if (role === "student") {
    const certificates = await baseSelect
      .where(eq(certificatesTable.studentId, userId))
      .orderBy(desc(certificatesTable.issuedAt));
    res.json({ certificates });
    return;
  }

  if (role === "parent") {
    const links = await db
      .select({ studentId: studentParentRelationsTable.studentId })
      .from(studentParentRelationsTable)
      .where(eq(studentParentRelationsTable.parentId, userId));
    const childIds = links.map((l) => l.studentId);
    if (childIds.length === 0) {
      res.json({ certificates: [] });
      return;
    }
    const certificates = await baseSelect
      .where(inArray(certificatesTable.studentId, childIds))
      .orderBy(desc(certificatesTable.issuedAt));
    res.json({ certificates });
    return;
  }

  if (role === "teacher") {
    const myStudents = await db
      .select({ userId: studentProfilesTable.userId })
      .from(studentProfilesTable)
      .where(eq(studentProfilesTable.teacherId, userId));
    const studentIds = myStudents.map((s) => s.userId);
    const whereClause =
      studentIds.length > 0
        ? or(
            eq(certificatesTable.issuedById, userId),
            inArray(certificatesTable.studentId, studentIds),
          )
        : eq(certificatesTable.issuedById, userId);

    const certificates = await baseSelect
      .where(whereClause)
      .orderBy(desc(certificatesTable.issuedAt));
    res.json({ certificates });
    return;
  }

  res.status(403).json({ error: "غير مصرح" });
});

router.get("/certificates/:id", requireAuth, async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const teacherUser = alias(usersTable, "teacher_user");
  const issuerUser = alias(usersTable, "issuer_user");
  const [cert] = await db
    .select({
      id: certificatesTable.id,
      verificationCode: certificatesTable.verificationCode,
      studentId: certificatesTable.studentId,
      studentName: usersTable.name,
      teacherId: certificatesTable.teacherId,
      teacherName: teacherUser.name,
      issuedById: certificatesTable.issuedById,
      issuerName: issuerUser.name,
      category: certificatesTable.category,
      title: certificatesTable.title,
      description: certificatesTable.description,
      grade: certificatesTable.grade,
      issuedAt: certificatesTable.issuedAt,
    })
    .from(certificatesTable)
    .innerJoin(usersTable, eq(usersTable.id, certificatesTable.studentId))
    .leftJoin(teacherUser, eq(teacherUser.id, certificatesTable.teacherId))
    .innerJoin(issuerUser, eq(issuerUser.id, certificatesTable.issuedById))
    .where(eq(certificatesTable.id, id))
    .limit(1);

  if (!cert) {
    res.status(404).json({ error: "الشهادة غير موجودة" });
    return;
  }

  const allowed =
    (req.session.role === "teacher" && cert.issuedById === req.session.userId) ||
    (await canAccessStudent(req, cert.studentId));
  if (!allowed) {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }

  res.json({ certificate: cert });
});

router.post(
  "/certificates",
  requireRole("admin", "teacher"),
  certIssueLimiter,
  async (req, res) => {
    const parsed = z
      .object({
        studentId: z.number().int().positive(),
        category: z
          .enum(["hifz", "tajweed", "khatmah", "juz", "reading", "islamic"])
          .default("hifz"),
        title: z.string().trim().min(3).max(255),
        description: z.string().trim().max(2000).optional(),
        grade: z.string().trim().min(1).max(50).default("ممتاز"),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "بيانات الشهادة غير صالحة" });
      return;
    }

    const [student] = await db
      .select({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        phone: usersTable.phone,
        teacherId: studentProfilesTable.teacherId,
      })
      .from(usersTable)
      .leftJoin(
        studentProfilesTable,
        eq(studentProfilesTable.userId, usersTable.id),
      )
      .where(
        and(
          eq(usersTable.id, parsed.data.studentId),
          eq(usersTable.role, "student"),
        ),
      )
      .limit(1);
    if (!student) {
      res.status(404).json({ error: "الطالب غير موجود" });
      return;
    }

    if (req.session.role === "teacher") {
      const allowed = await isTeacherOfStudent(
        req.session.userId!,
        student.id,
      );
      if (!allowed) {
        res.status(403).json({ error: "هذا الطالب ليس من طلابك" });
        return;
      }
    }

    const teacherId =
      req.session.role === "teacher"
        ? req.session.userId!
        : (student.teacherId ?? null);

    const verificationCode = generateCertificateCode();
    const [created] = await db
      .insert(certificatesTable)
      .values({
        verificationCode,
        studentId: student.id,
        teacherId,
        issuedById: req.session.userId!,
        category: parsed.data.category,
        title: parsed.data.title,
        description: parsed.data.description || null,
        grade: parsed.data.grade,
      })
      .returning();

    try {
      const verifyUrl = `${getAppBaseUrl()}/verify/${verificationCode}`;
      await db.insert(notificationsTable).values({
        userId: student.id,
        type: "certificate",
        title: "مبارك! صدرت لك شهادة رسمية جديدة",
        body: `${created.title} — التقدير: ${created.grade}. رمز التحقق: ${verificationCode}`,
      });

      await sendEmail({
        to: student.email,
        subject: `شهادة معتمدة من أكاديمية عاكفين — ${created.title}`,
        text: `السلام عليكم ${student.name}،\nنبارك لك صدور شهادة رسمية بعنوان: ${created.title}\nالتقدير: ${created.grade}\nرمز التحقق: ${verificationCode}\nيمكنك عرض الشهادة والتحقق منها وطباعتها عبر الرابط:\n${verifyUrl}`,
        template: "certificate_issued",
        userId: student.id,
      });

      if (student.phone) {
        await sendWhatsApp({
          to: student.phone,
          body: `مبارك ${student.name}! صدرت لك شهادة من أكاديمية عاكفين: ${created.title} (${created.grade}). رابط التحقق والطباعة: ${verifyUrl}`,
          template: "certificate_issued",
          userId: student.id,
        });
      }
    } catch {
      // Non-fatal
    }

    const teacherRow = teacherId
      ? (
          await db
            .select({ name: usersTable.name })
            .from(usersTable)
            .where(eq(usersTable.id, teacherId))
            .limit(1)
        )[0]
      : undefined;
    const [issuerRow] = await db
      .select({ name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, req.session.userId!))
      .limit(1);

    res.status(201).json({
      certificate: {
        ...created,
        studentName: student.name,
        teacherName: teacherRow?.name ?? null,
        issuerName: issuerRow?.name ?? null,
      },
    });
  },
);

router.delete("/certificates/:id", requireRole("admin"), async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const [deleted] = await db
    .delete(certificatesTable)
    .where(eq(certificatesTable.id, id))
    .returning({ id: certificatesTable.id });

  if (!deleted) {
    res.status(404).json({ error: "الشهادة غير موجودة" });
    return;
  }

  res.json({ ok: true });
});

export default router;

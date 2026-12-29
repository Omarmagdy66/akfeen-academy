import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@workspace/db";
import {
  homeworkTable,
  homeworkSubmissionsTable,
  sessionsTable,
  usersTable,
} from "@workspace/db/schema";
import { requireAuth, requireRole } from "../middlewares/auth";
import {
  parsePositiveInt,
  isTeacherOfStudent,
  canAccessStudent,
  isSafeAudioUrl,
  LOCAL_AUDIO_URL_RE,
} from "../lib/helpers";

const router = Router();

const createHomeworkSchema = z.object({
  studentId: z.number().int().positive(),
  sessionId: z.number().int().positive().optional(),
  title: z.string().trim().min(1).max(255),
  surah: z.string().max(255).optional(),
  instructions: z.string().max(5000).optional(),
  dueDate: z.string().datetime().optional(),
  priority: z.enum(["عالية", "متوسطة", "منخفضة"]).default("متوسطة"),
  audioRequired: z.boolean().default(false),
});

const updateHomeworkSchema = z.object({
  status: z.enum(["معلق", "قيد التنفيذ", "مكتمل", "متأخر"]).optional(),
  teacherFeedback: z.string().max(5000).optional(),
});

router.post("/homework", requireRole("teacher", "admin"), async (req, res) => {
  const parsed = createHomeworkSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة", details: parsed.error.flatten() });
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

  if (req.session.role === "teacher") {
    const allowed = await isTeacherOfStudent(req.session.userId!, parsed.data.studentId);
    if (!allowed) {
      res.status(403).json({ error: "هذا الطالب ليس من طلابك" });
      return;
    }
  }

  if (parsed.data.sessionId !== undefined) {
    const [session] = await db
      .select({
        id: sessionsTable.id,
        studentId: sessionsTable.studentId,
        teacherId: sessionsTable.teacherId,
      })
      .from(sessionsTable)
      .where(eq(sessionsTable.id, parsed.data.sessionId))
      .limit(1);
    if (!session) {
      res.status(404).json({ error: "الجلسة غير موجودة" });
      return;
    }
    if (
      session.studentId !== parsed.data.studentId ||
      (req.session.role === "teacher" && session.teacherId !== req.session.userId)
    ) {
      res.status(403).json({ error: "الجلسة لا تطابق هذا الطالب أو المعلم" });
      return;
    }
  }

  const [hw] = await db
    .insert(homeworkTable)
    .values({
      ...parsed.data,
      teacherId: req.session.userId!,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : undefined,
    })
    .returning();
  res.status(201).json({ homework: hw });
});

router.get("/homework/:id", requireAuth, async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const [hw] = await db
    .select({
      id: homeworkTable.id,
      sessionId: homeworkTable.sessionId,
      title: homeworkTable.title,
      surah: homeworkTable.surah,
      instructions: homeworkTable.instructions,
      dueDate: homeworkTable.dueDate,
      priority: homeworkTable.priority,
      status: homeworkTable.status,
      audioRequired: homeworkTable.audioRequired,
      teacherFeedback: homeworkTable.teacherFeedback,
      createdAt: homeworkTable.createdAt,
      updatedAt: homeworkTable.updatedAt,
      studentId: homeworkTable.studentId,
      teacherId: homeworkTable.teacherId,
      teacherName: usersTable.name,
    })
    .from(homeworkTable)
    .leftJoin(usersTable, eq(homeworkTable.teacherId, usersTable.id))
    .where(eq(homeworkTable.id, id))
    .limit(1);
  if (!hw) {
    res.status(404).json({ error: "الواجب غير موجود" });
    return;
  }

  const allowed =
    (req.session.role === "teacher" && hw.teacherId === req.session.userId) ||
    (await canAccessStudent(req, hw.studentId));
  if (!allowed) {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }

  res.json({ homework: hw });
});

router.patch("/homework/:id", requireRole("teacher", "admin"), async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const parsed = updateHomeworkSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const [hw] = await db
    .select()
    .from(homeworkTable)
    .where(eq(homeworkTable.id, id))
    .limit(1);
  if (!hw) {
    res.status(404).json({ error: "الواجب غير موجود" });
    return;
  }
  if (req.session.role !== "admin" && hw.teacherId !== req.session.userId) {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }

  const [updated] = await db
    .update(homeworkTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(homeworkTable.id, id))
    .returning();
  res.json({ homework: updated });
});

router.post("/homework/:id/submit", requireRole("student"), async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const parsed = z
    .object({
      notes: z.string().max(5000).optional(),
      audioUrl: z
        .string()
        .max(500)
        .refine(isSafeAudioUrl, "رابط صوتي غير صالح")
        .optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const [hw] = await db
    .select()
    .from(homeworkTable)
    .where(eq(homeworkTable.id, id))
    .limit(1);
  if (!hw) {
    res.status(404).json({ error: "الواجب غير موجود" });
    return;
  }
  if (hw.studentId !== req.session.userId) {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }
  if (hw.audioRequired && !parsed.data.audioUrl) {
    res.status(400).json({ error: "التسجيل الصوتي مطلوب لإتمام هذا الواجب" });
    return;
  }
  if (parsed.data.audioUrl) {
    const match = LOCAL_AUDIO_URL_RE.exec(parsed.data.audioUrl);
    if (!match || Number(match[1]) !== req.session.userId) {
      res.status(403).json({ error: "لا يمكنك إرفاق تسجيل صوتي يخص مستخدماً آخر" });
      return;
    }
  }

  const submission = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(homeworkSubmissionsTable)
      .values({
        homeworkId: hw.id,
        studentId: req.session.userId!,
        notes: parsed.data.notes,
        audioUrl: parsed.data.audioUrl,
      })
      .returning();

    await tx
      .update(homeworkTable)
      .set({ status: "مكتمل", updatedAt: new Date() })
      .where(eq(homeworkTable.id, hw.id));

    return created;
  });

  res.status(201).json({ submission });
});

router.get("/homework/:id/submissions", requireAuth, async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const [hw] = await db
    .select({
      id: homeworkTable.id,
      studentId: homeworkTable.studentId,
      teacherId: homeworkTable.teacherId,
    })
    .from(homeworkTable)
    .where(eq(homeworkTable.id, id))
    .limit(1);
  if (!hw) {
    res.status(404).json({ error: "الواجب غير موجود" });
    return;
  }

  const allowed =
    (req.session.role === "teacher" && hw.teacherId === req.session.userId) ||
    (await canAccessStudent(req, hw.studentId));
  if (!allowed) {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }

  const submissions = await db
    .select()
    .from(homeworkSubmissionsTable)
    .where(eq(homeworkSubmissionsTable.homeworkId, id))
    .orderBy(desc(homeworkSubmissionsTable.submittedAt));

  res.json({ submissions });
});

export default router;

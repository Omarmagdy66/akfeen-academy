import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@workspace/db";
import { evaluationsTable, sessionsTable, usersTable } from "@workspace/db/schema";
import { requireAuth, requireRole } from "../middlewares/auth";
import {
  parsePositiveInt,
  isTeacherOfStudent,
  canAccessStudent,
} from "../lib/helpers";

const router = Router();

const createEvalSchema = z.object({
  sessionId: z.number().int().positive().optional(),
  studentId: z.number().int().positive(),
  tajweedScore: z.number().int().min(0).max(100),
  memorizationScore: z.number().int().min(0).max(100),
  attentionScore: z.number().int().min(0).max(100),
  strengths: z.string().max(2000).optional(),
  improvements: z.string().max(2000).optional(),
  recommendations: z.string().max(2000).optional(),
  homeworkAssigned: z.string().max(2000).optional(),
});

router.post("/evaluations", requireRole("teacher", "admin"), async (req, res) => {
  const parsed = createEvalSchema.safeParse(req.body);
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

  const [evaluation] = await db
    .insert(evaluationsTable)
    .values({
      ...parsed.data,
      teacherId: req.session.userId!,
    })
    .returning();
  res.status(201).json({ evaluation });
});

router.get("/evaluations", requireRole("admin"), async (_req, res) => {
  const evaluations = await db
    .select()
    .from(evaluationsTable)
    .orderBy(desc(evaluationsTable.createdAt));
  res.json({ evaluations });
});

router.get("/evaluations/student/:studentId", requireAuth, async (req, res) => {
  const studentId = parsePositiveInt(req.params.studentId);
  if (!studentId) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const allowed = await canAccessStudent(req, studentId);
  if (!allowed) {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }

  const evaluations = await db
    .select({
      id: evaluationsTable.id,
      tajweedScore: evaluationsTable.tajweedScore,
      memorizationScore: evaluationsTable.memorizationScore,
      attentionScore: evaluationsTable.attentionScore,
      strengths: evaluationsTable.strengths,
      improvements: evaluationsTable.improvements,
      recommendations: evaluationsTable.recommendations,
      homeworkAssigned: evaluationsTable.homeworkAssigned,
      createdAt: evaluationsTable.createdAt,
      sessionId: evaluationsTable.sessionId,
      teacherName: usersTable.name,
    })
    .from(evaluationsTable)
    .leftJoin(usersTable, eq(evaluationsTable.teacherId, usersTable.id))
    .where(eq(evaluationsTable.studentId, studentId))
    .orderBy(desc(evaluationsTable.createdAt));
  res.json({ evaluations });
});

export default router;

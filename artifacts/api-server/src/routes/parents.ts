import { Router } from "express";
import { eq, desc } from "drizzle-orm";
import { db } from "@workspace/db";
import {
  usersTable,
  studentParentRelationsTable,
  studentProfilesTable,
  memorizationProgressTable,
  sessionsTable,
  homeworkTable,
  evaluationsTable,
} from "@workspace/db/schema";
import { requireRole } from "../middlewares/auth";
import { parsePositiveInt, isParentOfStudent } from "../lib/helpers";

const router = Router();

router.get("/parents/me/children", requireRole("parent"), async (req, res) => {
  const children = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      level: studentProfilesTable.level,
      currentJuz: studentProfilesTable.currentJuz,
      currentSurah: studentProfilesTable.currentSurah,
      streak: studentProfilesTable.streak,
      isActive: studentProfilesTable.isActive,
      totalSessions: studentProfilesTable.totalSessions,
      teacherId: studentProfilesTable.teacherId,
      totalJuzMemorized: memorizationProgressTable.totalJuzMemorized,
      hifzPct: memorizationProgressTable.hifzPct,
    })
    .from(studentParentRelationsTable)
    .innerJoin(usersTable, eq(usersTable.id, studentParentRelationsTable.studentId))
    .leftJoin(studentProfilesTable, eq(usersTable.id, studentProfilesTable.userId))
    .leftJoin(
      memorizationProgressTable,
      eq(usersTable.id, memorizationProgressTable.studentId),
    )
    .where(eq(studentParentRelationsTable.parentId, req.session.userId!));

  res.json({ children });
});

router.get("/parents/me/children/:childId/sessions", requireRole("parent"), async (req, res) => {
  const childId = parsePositiveInt(req.params.childId);
  if (!childId) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  if (!(await isParentOfStudent(req.session.userId!, childId))) {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }

  const sessions = await db
    .select({
      id: sessionsTable.id,
      scheduledAt: sessionsTable.scheduledAt,
      durationMinutes: sessionsTable.durationMinutes,
      surah: sessionsTable.surah,
      status: sessionsTable.status,
      teacherNotes: sessionsTable.teacherNotes,
      teacherName: usersTable.name,
    })
    .from(sessionsTable)
    .leftJoin(usersTable, eq(sessionsTable.teacherId, usersTable.id))
    .where(eq(sessionsTable.studentId, childId))
    .orderBy(desc(sessionsTable.scheduledAt));
  res.json({ sessions });
});

router.get("/parents/me/children/:childId/homework", requireRole("parent"), async (req, res) => {
  const childId = parsePositiveInt(req.params.childId);
  if (!childId) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  if (!(await isParentOfStudent(req.session.userId!, childId))) {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }

  const homework = await db
    .select({
      id: homeworkTable.id,
      title: homeworkTable.title,
      surah: homeworkTable.surah,
      instructions: homeworkTable.instructions,
      dueDate: homeworkTable.dueDate,
      priority: homeworkTable.priority,
      status: homeworkTable.status,
      audioRequired: homeworkTable.audioRequired,
      teacherFeedback: homeworkTable.teacherFeedback,
      createdAt: homeworkTable.createdAt,
      teacherName: usersTable.name,
    })
    .from(homeworkTable)
    .leftJoin(usersTable, eq(homeworkTable.teacherId, usersTable.id))
    .where(eq(homeworkTable.studentId, childId))
    .orderBy(desc(homeworkTable.createdAt));
  res.json({ homework });
});

router.get("/parents/me/children/:childId/evaluations", requireRole("parent"), async (req, res) => {
  const childId = parsePositiveInt(req.params.childId);
  if (!childId) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  if (!(await isParentOfStudent(req.session.userId!, childId))) {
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
      teacherName: usersTable.name,
    })
    .from(evaluationsTable)
    .leftJoin(usersTable, eq(evaluationsTable.teacherId, usersTable.id))
    .where(eq(evaluationsTable.studentId, childId))
    .orderBy(desc(evaluationsTable.createdAt));
  res.json({ evaluations });
});

export default router;

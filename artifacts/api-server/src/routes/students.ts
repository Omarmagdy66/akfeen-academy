import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@workspace/db";
import {
  usersTable,
  studentProfilesTable,
  sessionsTable,
  homeworkTable,
  evaluationsTable,
  memorizationProgressTable,
  juzProgressTable,
  surahProgressTable,
} from "@workspace/db/schema";
import { requireAuth, requireRole } from "../middlewares/auth";
import { parsePositiveInt, canAccessStudent } from "../lib/helpers";

const router = Router();

const profileUpdateSchema = z.object({
  level: z.string().trim().max(20).optional(),
  currentJuz: z.number().int().min(1).max(30).optional(),
  currentSurah: z.string().trim().max(255).optional(),
  notes: z.string().max(2000).optional(),
});

router.get("/students", requireRole("admin", "teacher"), async (req, res) => {
  const whereClause =
    req.session.role === "teacher"
      ? and(
          eq(usersTable.role, "student"),
          eq(studentProfilesTable.teacherId, req.session.userId!),
        )
      : eq(usersTable.role, "student");

  const students = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      phone: usersTable.phone,
      level: studentProfilesTable.level,
      currentJuz: studentProfilesTable.currentJuz,
      currentSurah: studentProfilesTable.currentSurah,
      streak: studentProfilesTable.streak,
      isActive: studentProfilesTable.isActive,
      joinedDate: studentProfilesTable.joinedDate,
      totalSessions: studentProfilesTable.totalSessions,
      teacherId: studentProfilesTable.teacherId,
    })
    .from(usersTable)
    .leftJoin(studentProfilesTable, eq(usersTable.id, studentProfilesTable.userId))
    .where(whereClause);
  res.json({ students });
});

router.get("/students/me/profile", requireRole("student"), async (req, res) => {
  const [student] = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      phone: usersTable.phone,
      level: studentProfilesTable.level,
      currentJuz: studentProfilesTable.currentJuz,
      currentSurah: studentProfilesTable.currentSurah,
      streak: studentProfilesTable.streak,
      bestStreak: studentProfilesTable.bestStreak,
      isActive: studentProfilesTable.isActive,
      joinedDate: studentProfilesTable.joinedDate,
      totalSessions: studentProfilesTable.totalSessions,
      teacherId: studentProfilesTable.teacherId,
      notes: studentProfilesTable.notes,
    })
    .from(usersTable)
    .leftJoin(studentProfilesTable, eq(usersTable.id, studentProfilesTable.userId))
    .where(eq(usersTable.id, req.session.userId!))
    .limit(1);
  if (!student) {
    res.status(404).json({ error: "لم يتم العثور على ملف الطالب" });
    return;
  }
  res.json({ student });
});

router.get("/students/me/sessions", requireRole("student"), async (req, res) => {
  const sessions = await db
    .select({
      id: sessionsTable.id,
      scheduledAt: sessionsTable.scheduledAt,
      durationMinutes: sessionsTable.durationMinutes,
      surah: sessionsTable.surah,
      status: sessionsTable.status,
      meetingRoom: sessionsTable.meetingRoom,
      meetingUrl: sessionsTable.meetingUrl,
      teacherNotes: sessionsTable.teacherNotes,
      homeworkAssigned: sessionsTable.homeworkAssigned,
      teacherId: sessionsTable.teacherId,
      teacherName: usersTable.name,
    })
    .from(sessionsTable)
    .leftJoin(usersTable, eq(sessionsTable.teacherId, usersTable.id))
    .where(eq(sessionsTable.studentId, req.session.userId!))
    .orderBy(desc(sessionsTable.scheduledAt));
  res.json({ sessions });
});

router.get("/students/me/homework", requireRole("student"), async (req, res) => {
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
      teacherId: homeworkTable.teacherId,
      teacherName: usersTable.name,
    })
    .from(homeworkTable)
    .leftJoin(usersTable, eq(homeworkTable.teacherId, usersTable.id))
    .where(eq(homeworkTable.studentId, req.session.userId!))
    .orderBy(desc(homeworkTable.createdAt));
  res.json({ homework });
});

router.get("/students/me/evaluations", requireRole("student"), async (req, res) => {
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
    .where(eq(evaluationsTable.studentId, req.session.userId!))
    .orderBy(desc(evaluationsTable.createdAt));
  res.json({ evaluations });
});

router.get("/students/me/memorization", requireRole("student"), async (req, res) => {
  const [progress] = await db
    .select()
    .from(memorizationProgressTable)
    .where(eq(memorizationProgressTable.studentId, req.session.userId!))
    .limit(1);

  const juzList = await db
    .select()
    .from(juzProgressTable)
    .where(eq(juzProgressTable.studentId, req.session.userId!))
    .orderBy(juzProgressTable.juzNumber);

  const surahList = await db
    .select()
    .from(surahProgressTable)
    .where(eq(surahProgressTable.studentId, req.session.userId!))
    .orderBy(surahProgressTable.surahNumber);

  res.json({ progress: progress ?? null, juz: juzList, surahs: surahList });
});

router.patch("/students/me/profile", requireRole("student"), async (req, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const userId = req.session.userId!;
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(studentProfilesTable)
      .set({ ...parsed.data, updatedAt: now })
      .where(eq(studentProfilesTable.userId, userId));

    if (parsed.data.currentJuz !== undefined || parsed.data.currentSurah !== undefined) {
      await tx
        .insert(memorizationProgressTable)
        .values({
          studentId: userId,
          ...(parsed.data.currentJuz !== undefined
            ? { currentJuz: parsed.data.currentJuz }
            : {}),
          ...(parsed.data.currentSurah !== undefined
            ? { currentSurah: parsed.data.currentSurah }
            : {}),
        })
        .onConflictDoUpdate({
          target: memorizationProgressTable.studentId,
          set: {
            ...(parsed.data.currentJuz !== undefined
              ? { currentJuz: parsed.data.currentJuz }
              : {}),
            ...(parsed.data.currentSurah !== undefined
              ? { currentSurah: parsed.data.currentSurah }
              : {}),
            updatedAt: now,
          },
        });
    }
  });

  res.json({ ok: true });
});

router.get("/students/:id", requireAuth, async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const allowed = await canAccessStudent(req, id);
  if (!allowed) {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }

  const [user] = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      phone: usersTable.phone,
      level: studentProfilesTable.level,
      currentJuz: studentProfilesTable.currentJuz,
      currentSurah: studentProfilesTable.currentSurah,
      streak: studentProfilesTable.streak,
      bestStreak: studentProfilesTable.bestStreak,
      isActive: studentProfilesTable.isActive,
      joinedDate: studentProfilesTable.joinedDate,
      totalSessions: studentProfilesTable.totalSessions,
      teacherId: studentProfilesTable.teacherId,
      notes: studentProfilesTable.notes,
    })
    .from(usersTable)
    .leftJoin(studentProfilesTable, eq(usersTable.id, studentProfilesTable.userId))
    .where(and(eq(usersTable.id, id), eq(usersTable.role, "student")))
    .limit(1);
  if (!user) {
    res.status(404).json({ error: "الطالب غير موجود" });
    return;
  }
  res.json({ student: user });
});

export default router;

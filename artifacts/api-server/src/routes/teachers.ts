import { Router } from "express";
import { eq, desc, and, inArray, isNull, count } from "drizzle-orm";
import { z } from "zod";
import { db } from "@workspace/db";
import {
  usersTable,
  teacherProfilesTable,
  studentProfilesTable,
  memorizationProgressTable,
  sessionsTable,
  evaluationsTable,
  homeworkTable,
  attendanceTable,
} from "@workspace/db/schema";
import { requireAuth, requireRole } from "../middlewares/auth";
import {
  parsePositiveInt,
  generateMeetingRoom,
  isSafeMeetingUrl,
  findSessionConflict,
} from "../lib/helpers";

const router = Router();

router.get("/teachers", requireAuth, async (req, res) => {
  const isAdmin = req.session.role === "admin";
  const rows = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      phone: usersTable.phone,
      bio: teacherProfilesTable.bio,
      specialization: teacherProfilesTable.specialization,
      rating: teacherProfilesTable.rating,
      totalStudents: teacherProfilesTable.totalStudents,
      isActive: teacherProfilesTable.isActive,
    })
    .from(usersTable)
    .leftJoin(teacherProfilesTable, eq(usersTable.id, teacherProfilesTable.userId))
    .where(
      isAdmin
        ? eq(usersTable.role, "teacher")
        : and(
            eq(usersTable.role, "teacher"),
            eq(usersTable.isActive, true),
            isNull(usersTable.deletedAt),
          ),
    );

  const teacherIds = rows.map((r) => r.id);
  const sessionCounts = new Map<number, number>();
  const studentCounts = new Map<number, number>();

  if (teacherIds.length > 0) {
    const sessRows = await db
      .select({ teacherId: sessionsTable.teacherId, count: count() })
      .from(sessionsTable)
      .where(inArray(sessionsTable.teacherId, teacherIds))
      .groupBy(sessionsTable.teacherId);
    for (const s of sessRows) {
      sessionCounts.set(s.teacherId, s.count);
    }

    const stuRows = await db
      .select({ teacherId: studentProfilesTable.teacherId, count: count() })
      .from(studentProfilesTable)
      .where(inArray(studentProfilesTable.teacherId, teacherIds))
      .groupBy(studentProfilesTable.teacherId);
    for (const s of stuRows) {
      if (s.teacherId !== null) studentCounts.set(s.teacherId, s.count);
    }
  }

  const teachers = rows.map((t) => ({
    ...t,
    email: isAdmin ? t.email : "",
    phone: isAdmin ? t.phone : null,
    totalStudents: studentCounts.get(t.id) ?? 0,
    sessionCount: sessionCounts.get(t.id) ?? 0,
  }));
  res.json({ teachers });
});

router.get("/teachers/me/profile", requireRole("teacher"), async (req, res) => {
  const [teacher] = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      phone: usersTable.phone,
      bio: teacherProfilesTable.bio,
      specialization: teacherProfilesTable.specialization,
      rating: teacherProfilesTable.rating,
      totalStudents: teacherProfilesTable.totalStudents,
      isActive: teacherProfilesTable.isActive,
    })
    .from(usersTable)
    .leftJoin(teacherProfilesTable, eq(usersTable.id, teacherProfilesTable.userId))
    .where(eq(usersTable.id, req.session.userId!))
    .limit(1);
  if (!teacher) {
    res.status(404).json({ error: "لم يتم العثور على ملف المعلم" });
    return;
  }

  const [sessCount] = await db
    .select({ count: count() })
    .from(sessionsTable)
    .where(eq(sessionsTable.teacherId, req.session.userId!));
  const [stuCount] = await db
    .select({ count: count() })
    .from(studentProfilesTable)
    .where(eq(studentProfilesTable.teacherId, req.session.userId!));

  res.json({
    teacher: {
      ...teacher,
      totalStudents: stuCount?.count ?? 0,
      sessionCount: sessCount?.count ?? 0,
    },
  });
});

router.get("/teachers/me/students", requireRole("teacher"), async (req, res) => {
  const rows = await db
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
      totalSessions: studentProfilesTable.totalSessions,
      totalJuzMemorized: memorizationProgressTable.totalJuzMemorized,
      hifzPct: memorizationProgressTable.hifzPct,
    })
    .from(usersTable)
    .leftJoin(studentProfilesTable, eq(usersTable.id, studentProfilesTable.userId))
    .leftJoin(
      memorizationProgressTable,
      eq(usersTable.id, memorizationProgressTable.studentId),
    )
    .where(eq(studentProfilesTable.teacherId, req.session.userId!));

  const studentIds = rows.map((r) => r.id);
  const evalMap = new Map<
    number,
    { tajweed: number; mem: number; attn: number; count: number }
  >();
  const sessMap = new Map<number, { completed: number; cancelled: number }>();
  const hwMap = new Map<number, { total: number; completed: number }>();

  if (studentIds.length > 0) {
    const [evalRows, sessRows, hwRows] = await Promise.all([
      db
        .select({
          studentId: evaluationsTable.studentId,
          tajweedScore: evaluationsTable.tajweedScore,
          memorizationScore: evaluationsTable.memorizationScore,
          attentionScore: evaluationsTable.attentionScore,
        })
        .from(evaluationsTable)
        .where(inArray(evaluationsTable.studentId, studentIds)),
      db
        .select({
          studentId: sessionsTable.studentId,
          status: sessionsTable.status,
        })
        .from(sessionsTable)
        .where(inArray(sessionsTable.studentId, studentIds)),
      db
        .select({
          studentId: homeworkTable.studentId,
          status: homeworkTable.status,
        })
        .from(homeworkTable)
        .where(inArray(homeworkTable.studentId, studentIds)),
    ]);

    for (const e of evalRows) {
      const curr = evalMap.get(e.studentId) ?? { tajweed: 0, mem: 0, attn: 0, count: 0 };
      curr.tajweed += e.tajweedScore;
      curr.mem += e.memorizationScore;
      curr.attn += e.attentionScore;
      curr.count += 1;
      evalMap.set(e.studentId, curr);
    }

    for (const s of sessRows) {
      const curr = sessMap.get(s.studentId) ?? { completed: 0, cancelled: 0 };
      if (s.status === "completed") curr.completed += 1;
      else if (s.status === "cancelled") curr.cancelled += 1;
      sessMap.set(s.studentId, curr);
    }

    for (const h of hwRows) {
      const curr = hwMap.get(h.studentId) ?? { total: 0, completed: 0 };
      curr.total += 1;
      if (h.status === "مكتمل") curr.completed += 1;
      hwMap.set(h.studentId, curr);
    }
  }

  const students = rows.map((r) => {
    const ev = evalMap.get(r.id);
    const se = sessMap.get(r.id);
    const hw = hwMap.get(r.id);
    const sessDenom = se ? se.completed + se.cancelled : 0;

    return {
      ...r,
      tajweedScore: ev && ev.count > 0 ? Math.round(ev.tajweed / ev.count) : null,
      memorizationScore: ev && ev.count > 0 ? Math.round(ev.mem / ev.count) : null,
      attentionScore: ev && ev.count > 0 ? Math.round(ev.attn / ev.count) : null,
      attendanceRate:
        se && sessDenom > 0 ? Math.round((se.completed / sessDenom) * 100) : null,
      hwCompletion:
        hw && hw.total > 0 ? Math.round((hw.completed / hw.total) * 100) : null,
    };
  });

  res.json({ students });
});

router.get("/teachers/me/sessions", requireRole("teacher"), async (req, res) => {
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
      studentId: sessionsTable.studentId,
      studentName: usersTable.name,
    })
    .from(sessionsTable)
    .leftJoin(usersTable, eq(sessionsTable.studentId, usersTable.id))
    .where(eq(sessionsTable.teacherId, req.session.userId!))
    .orderBy(desc(sessionsTable.scheduledAt));
  res.json({ sessions });
});

router.get("/teachers/me/homework", requireRole("teacher"), async (req, res) => {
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
      studentId: homeworkTable.studentId,
      studentName: usersTable.name,
    })
    .from(homeworkTable)
    .leftJoin(usersTable, eq(homeworkTable.studentId, usersTable.id))
    .where(eq(homeworkTable.teacherId, req.session.userId!))
    .orderBy(desc(homeworkTable.createdAt));
  res.json({ homework });
});

router.get("/teachers/:id/students", requireRole("admin"), async (req, res) => {
  const teacherId = parsePositiveInt(req.params.id);
  if (!teacherId) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const students = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      level: studentProfilesTable.level,
      currentJuz: studentProfilesTable.currentJuz,
      streak: studentProfilesTable.streak,
    })
    .from(usersTable)
    .leftJoin(studentProfilesTable, eq(usersTable.id, studentProfilesTable.userId))
    .where(eq(studentProfilesTable.teacherId, teacherId));
  res.json({ students });
});

router.post("/teachers/me/sessions", requireRole("teacher"), async (req, res) => {
  const parsed = z
    .object({
      studentId: z.number().int().positive(),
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

  const { studentId, scheduledAt, surah, durationMinutes, meetingUrl } = parsed.data;
  const teacherId = req.session.userId!;

  const [link] = await db
    .select({ userId: studentProfilesTable.userId })
    .from(studentProfilesTable)
    .where(
      and(
        eq(studentProfilesTable.userId, studentId),
        eq(studentProfilesTable.teacherId, teacherId),
      ),
    )
    .limit(1);
  if (!link) {
    res.status(403).json({ error: "هذا الطالب ليس من طلابك" });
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
          ? "يوجد تعارض في جدولك مع جلسة أخرى في هذا التوقيت"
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

export default router;

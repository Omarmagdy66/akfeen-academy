import { Router } from "express";
import { eq, and, desc, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@workspace/db";
import {
  sessionsTable,
  usersTable,
  attendanceTable,
  studentProfilesTable,
} from "@workspace/db/schema";
import { requireAuth, requireRole } from "../middlewares/auth";
import {
  parsePositiveInt,
  isTeacherOfStudent,
  isParentOfStudent,
  canAccessStudent,
  generateMeetingRoom,
  isSafeMeetingUrl,
  resolveJitsiDomain,
  findSessionConflict,
  closeClassroomSessionRoom,
} from "../lib/helpers";
import crypto from "node:crypto";

const router = Router();

const createSessionSchema = z.object({
  studentId: z.number().int().positive(),
  teacherId: z.number().int().positive().optional(),
  scheduledAt: z.string().datetime(),
  durationMinutes: z.number().int().min(15).max(120).default(45),
  surah: z.string().max(255).optional(),
  meetingUrl: z
    .string()
    .trim()
    .max(500)
    .refine(isSafeMeetingUrl, "رابط الاجتماع يجب أن يبدأ بـ https://")
    .optional(),
});

const updateSessionSchema = z.object({
  status: z.enum(["scheduled", "live", "completed", "cancelled"]).optional(),
  scheduledAt: z.string().datetime().optional(),
  durationMinutes: z.number().int().min(15).max(120).optional(),
  teacherNotes: z.string().max(5000).optional(),
  homeworkAssigned: z.string().max(2000).optional(),
  surah: z.string().max(255).optional(),
  meetingUrl: z
    .string()
    .trim()
    .max(500)
    .refine(isSafeMeetingUrl, "رابط الاجتماع يجب أن يبدأ بـ https://")
    .nullable()
    .optional(),
});

router.get("/sessions", requireRole("admin"), async (_req, res) => {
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
      teacherId: sessionsTable.teacherId,
    })
    .from(sessionsTable)
    .orderBy(desc(sessionsTable.scheduledAt));
  res.json({ sessions });
});

router.post("/sessions", requireRole("teacher", "admin"), async (req, res) => {
  const parsed = createSessionSchema.safeParse(req.body);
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

  let teacherId = req.session.userId!;
  if (req.session.role === "teacher") {
    const allowed = await isTeacherOfStudent(teacherId, parsed.data.studentId);
    if (!allowed) {
      res.status(403).json({ error: "هذا الطالب ليس من طلابك" });
      return;
    }
  } else {
    if (parsed.data.teacherId !== undefined) {
      teacherId = parsed.data.teacherId;
    } else {
      const [profile] = await db
        .select({ teacherId: studentProfilesTable.teacherId })
        .from(studentProfilesTable)
        .where(eq(studentProfilesTable.userId, parsed.data.studentId))
        .limit(1);
      if (!profile?.teacherId) {
        res.status(400).json({ error: "يجب تحديد المعلم لهذه الجلسة" });
        return;
      }
      teacherId = profile.teacherId;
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
  }

  const scheduledDate = new Date(parsed.data.scheduledAt);
  const conflict = await findSessionConflict({
    teacherId,
    studentId: parsed.data.studentId,
    scheduledAt: scheduledDate,
    durationMinutes: parsed.data.durationMinutes,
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
        studentId: parsed.data.studentId,
        teacherId,
        scheduledAt: scheduledDate,
        durationMinutes: parsed.data.durationMinutes,
        surah: parsed.data.surah,
        meetingRoom: generateMeetingRoom(),
        meetingUrl: parsed.data.meetingUrl ?? null,
      })
      .returning();

    await tx
      .insert(attendanceTable)
      .values({
        sessionId: created.id,
        studentId: parsed.data.studentId,
        attended: false,
      })
      .onConflictDoNothing();

    return created;
  });

  res.status(201).json({ session });
});

router.get("/sessions/:id", requireAuth, async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, id))
    .limit(1);
  if (!session) {
    res.status(404).json({ error: "الجلسة غير موجودة" });
    return;
  }

  const isParticipant =
    (req.session.role === "student" && session.studentId === req.session.userId) ||
    (req.session.role === "teacher" && session.teacherId === req.session.userId);
  const isAdmin = req.session.role === "admin";
  const isLinkedParent =
    req.session.role === "parent" &&
    (await isParentOfStudent(req.session.userId!, session.studentId));

  if (!isParticipant && !isAdmin && !isLinkedParent) {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }
  res.json({ session });
});

router.patch("/sessions/:id", requireRole("teacher", "admin"), async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const parsed = updateSessionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, id))
    .limit(1);
  if (!session) {
    res.status(404).json({ error: "الجلسة غير موجودة" });
    return;
  }
  if (req.session.role !== "admin" && session.teacherId !== req.session.userId) {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }

  const nextStatus = parsed.data.status ?? session.status;
  if (
    req.session.role !== "admin" &&
    (session.status === "completed" || session.status === "cancelled") &&
    nextStatus !== session.status
  ) {
    res.status(409).json({ error: "لا يمكن إعادة فتح جلسة مكتملة أو ملغاة" });
    return;
  }

  const nextStart = parsed.data.scheduledAt
    ? new Date(parsed.data.scheduledAt)
    : session.scheduledAt;
  const nextDuration = parsed.data.durationMinutes ?? session.durationMinutes;

  const needsConflictCheck =
    nextStatus !== "cancelled" &&
    (parsed.data.scheduledAt !== undefined ||
      parsed.data.durationMinutes !== undefined ||
      ((session.status === "cancelled" || session.status === "completed") &&
        (nextStatus === "scheduled" || nextStatus === "live")));

  if (needsConflictCheck) {
    const conflict = await findSessionConflict({
      teacherId: session.teacherId,
      studentId: session.studentId,
      scheduledAt: nextStart,
      durationMinutes: nextDuration,
      excludeSessionId: session.id,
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
  }

  const updateFields = {
    ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
    ...(parsed.data.scheduledAt !== undefined
      ? { scheduledAt: new Date(parsed.data.scheduledAt) }
      : {}),
    ...(parsed.data.durationMinutes !== undefined
      ? { durationMinutes: parsed.data.durationMinutes }
      : {}),
    ...(parsed.data.teacherNotes !== undefined
      ? { teacherNotes: parsed.data.teacherNotes }
      : {}),
    ...(parsed.data.homeworkAssigned !== undefined
      ? { homeworkAssigned: parsed.data.homeworkAssigned }
      : {}),
    ...(parsed.data.surah !== undefined ? { surah: parsed.data.surah } : {}),
    ...(parsed.data.meetingUrl !== undefined
      ? { meetingUrl: parsed.data.meetingUrl }
      : {}),
    updatedAt: new Date(),
  };

  const updated = await db.transaction(async (tx) => {
    const [locked] = await tx
      .select()
      .from(sessionsTable)
      .where(eq(sessionsTable.id, id))
      .for("update")
      .limit(1);
    if (!locked) return null;

    const [row] = await tx
      .update(sessionsTable)
      .set(updateFields)
      .where(eq(sessionsTable.id, id))
      .returning();

    if (parsed.data.status === "completed" && locked.status !== "completed") {
      await tx
        .update(studentProfilesTable)
        .set({
          totalSessions: sql`${studentProfilesTable.totalSessions} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(studentProfilesTable.userId, locked.studentId));
    }

    return row;
  });

  if (parsed.data.status === "cancelled") {
    closeClassroomSessionRoom(id);
  }

  res.json({ session: updated });
});

router.get("/sessions/:id/attendance", requireAuth, async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, id))
    .limit(1);
  if (!session) {
    res.status(404).json({ error: "الجلسة غير موجودة" });
    return;
  }

  const allowed =
    (req.session.role === "teacher" && session.teacherId === req.session.userId) ||
    (await canAccessStudent(req, session.studentId));
  if (!allowed) {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }

  const [attendance] = await db
    .select()
    .from(attendanceTable)
    .where(
      and(
        eq(attendanceTable.sessionId, session.id),
        eq(attendanceTable.studentId, session.studentId),
      ),
    )
    .limit(1);

  res.json({ attendance: attendance ?? null });
});

router.post("/sessions/:id/attendance", requireRole("teacher", "admin"), async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const parsed = z
    .object({
      attended: z.boolean(),
      reasonAbsent: z.string().max(1000).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, id))
    .limit(1);
  if (!session) {
    res.status(404).json({ error: "الجلسة غير موجودة" });
    return;
  }

  if (req.session.role !== "admin" && session.teacherId !== req.session.userId) {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }

  const now = new Date();
  const [attendance] = await db
    .insert(attendanceTable)
    .values({
      sessionId: session.id,
      studentId: session.studentId,
      attended: parsed.data.attended,
      reasonAbsent: parsed.data.reasonAbsent ?? null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [attendanceTable.sessionId, attendanceTable.studentId],
      set: {
        attended: parsed.data.attended,
        reasonAbsent: parsed.data.reasonAbsent ?? null,
        updatedAt: now,
      },
    })
    .returning();

  res.status(201).json({ attendance });
});

router.get("/sessions/:id/room", requireAuth, async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, id))
    .limit(1);
  if (!session) {
    res.status(404).json({ error: "الجلسة غير موجودة" });
    return;
  }

  const userId = req.session.userId!;
  const isAdmin = req.session.role === "admin";
  const isParticipant =
    (req.session.role === "student" && session.studentId === userId) ||
    (req.session.role === "teacher" && session.teacherId === userId);

  if (!isParticipant && !isAdmin) {
    res.status(403).json({ error: "غير مصرح بدخول هذه القاعة" });
    return;
  }

  if (session.status === "cancelled") {
    res.status(400).json({ error: "هذه الجلسة ملغاة ولا يمكن الدخول إليها" });
    return;
  }

  let meetingRoom = session.meetingRoom;
  if (!meetingRoom) {
    meetingRoom = generateMeetingRoom();
    await db
      .update(sessionsTable)
      .set({ meetingRoom, updatedAt: new Date() })
      .where(eq(sessionsTable.id, session.id));
  }

  const [[student], [teacher], [currentUser]] = await Promise.all([
    db
      .select({ name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, session.studentId))
      .limit(1),
    db
      .select({ name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, session.teacherId))
      .limit(1),
    db
      .select({ name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1),
  ]);

  const jitsiDomain = resolveJitsiDomain();
  const provider = session.meetingUrl ? "external" : "webrtc";
  const resolvedUrl =
    session.meetingUrl || `/dashboard/classroom/${session.id}`;

  const iceServers: Array<{
    urls: string | string[];
    username?: string;
    credential?: string;
  }> = [
    {
      urls: [
        "stun:stun.l.google.com:19302",
        "stun:stun1.l.google.com:19302",
      ],
    },
  ];
  const turnUrl = process.env.TURN_URL?.trim();
  const turnSecret = process.env.TURN_SHARED_SECRET?.trim();
  if (turnUrl) {
    if (turnSecret) {
      const expiry = Math.floor(Date.now() / 1000) + Math.max(3600, (session.durationMinutes + 30) * 60);
      const username = `${expiry}:${userId}`;
      const credential = crypto.createHmac("sha1", turnSecret).update(username).digest("base64");
      iceServers.push({ urls: turnUrl, username, credential });
    } else {
      iceServers.push({
        urls: turnUrl,
        ...(process.env.TURN_USERNAME?.trim()
          ? { username: process.env.TURN_USERNAME.trim() }
          : {}),
        ...(process.env.TURN_CREDENTIAL?.trim()
          ? { credential: process.env.TURN_CREDENTIAL.trim() }
          : {}),
      });
    }
  }

  res.json({
    room: {
      sessionId: session.id,
      meetingRoom,
      meetingUrl: resolvedUrl,
      customMeetingUrl: session.meetingUrl ?? null,
      provider,
      jitsiDomain,
      wsPath: `/api/ws/classroom?sessionId=${session.id}`,
      iceServers,
      displayName: currentUser?.name ?? "مشارك",
      role: req.session.role,
      status: session.status,
      surah: session.surah,
      scheduledAt: session.scheduledAt,
      durationMinutes: session.durationMinutes,
      studentId: session.studentId,
      studentName: student?.name ?? null,
      teacherId: session.teacherId,
      teacherName: teacher?.name ?? null,
      teacherNotes: session.teacherNotes,
      homeworkAssigned: session.homeworkAssigned,
    },
  });
});

export default router;

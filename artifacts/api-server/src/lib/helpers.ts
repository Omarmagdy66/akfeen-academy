import crypto from "node:crypto";
import type { Request } from "express";
import { eq, and, count, or, inArray, gte, lte, ne } from "drizzle-orm";
import { db, pool } from "@workspace/db";
import {
  usersTable,
  studentProfilesTable,
  teacherProfilesTable,
  studentParentRelationsTable,
  sessionsTable,
  type User,
} from "@workspace/db/schema";

export function parsePositiveInt(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isSafeInteger(raw) && raw > 0 ? raw : null;
  }
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) {
    return null;
  }
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashResetToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function safeUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function regenerateSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

let socketRevoker: ((userId: number) => void) | null = null;
let roomCloser: ((sessionId: number) => void) | null = null;

export function registerSocketRevoker(fn: (userId: number) => void): void {
  socketRevoker = fn;
}

export function registerRoomCloser(fn: (sessionId: number) => void): void {
  roomCloser = fn;
}

export function disconnectUserFromClassrooms(userId: number): void {
  socketRevoker?.(userId);
}

export function closeClassroomSessionRoom(sessionId: number): void {
  roomCloser?.(sessionId);
}

export async function revokeUserSessions(userId: number): Promise<void> {
  await pool.query(
    `DELETE FROM "user_sessions" WHERE (sess->>'userId')::int = $1`,
    [userId],
  );
  disconnectUserFromClassrooms(userId);
}

export async function revokeOtherUserSessions(
  userId: number,
  keepSid: string,
): Promise<void> {
  await pool.query(
    `DELETE FROM "user_sessions" WHERE (sess->>'userId')::int = $1 AND sid <> $2`,
    [userId, keepSid],
  );
}

export async function isTeacherOfStudent(
  teacherId: number,
  studentId: number,
): Promise<boolean> {
  const [row] = await db
    .select({ userId: studentProfilesTable.userId })
    .from(studentProfilesTable)
    .where(
      and(
        eq(studentProfilesTable.userId, studentId),
        eq(studentProfilesTable.teacherId, teacherId),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function isParentOfStudent(
  parentId: number,
  studentId: number,
): Promise<boolean> {
  const [row] = await db
    .select({ id: studentParentRelationsTable.id })
    .from(studentParentRelationsTable)
    .where(
      and(
        eq(studentParentRelationsTable.parentId, parentId),
        eq(studentParentRelationsTable.studentId, studentId),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function isTeacherOfParentChild(
  teacherId: number,
  parentId: number,
): Promise<boolean> {
  const [row] = await db
    .select({ studentId: studentParentRelationsTable.studentId })
    .from(studentParentRelationsTable)
    .innerJoin(
      studentProfilesTable,
      eq(studentProfilesTable.userId, studentParentRelationsTable.studentId),
    )
    .where(
      and(
        eq(studentParentRelationsTable.parentId, parentId),
        eq(studentProfilesTable.teacherId, teacherId),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function canAccessStudent(
  req: Request,
  studentId: number,
): Promise<boolean> {
  const userId = req.session.userId;
  const role = req.session.role;
  if (!userId || !role) return false;
  if (role === "admin") return true;
  if (role === "student") return userId === studentId;
  if (role === "teacher") return isTeacherOfStudent(userId, studentId);
  if (role === "parent") return isParentOfStudent(userId, studentId);
  return false;
}

export async function canMessageUser(
  senderId: number,
  senderRole: string,
  recipientId: number,
): Promise<{ allowed: boolean; exists: boolean }> {
  if (senderId === recipientId) {
    return { allowed: false, exists: true };
  }

  const [recipient] = await db
    .select({
      id: usersTable.id,
      role: usersTable.role,
      isActive: usersTable.isActive,
      deletedAt: usersTable.deletedAt,
    })
    .from(usersTable)
    .where(eq(usersTable.id, recipientId))
    .limit(1);

  if (!recipient || !recipient.isActive || recipient.deletedAt !== null) {
    return { allowed: false, exists: false };
  }

  if (senderRole === "admin" || recipient.role === "admin") {
    return { allowed: true, exists: true };
  }

  if (senderRole === "teacher") {
    if (recipient.role === "student") {
      return {
        allowed: await isTeacherOfStudent(senderId, recipientId),
        exists: true,
      };
    }
    if (recipient.role === "parent") {
      return {
        allowed: await isTeacherOfParentChild(senderId, recipientId),
        exists: true,
      };
    }
  }

  if (senderRole === "student") {
    if (recipient.role === "teacher") {
      return {
        allowed: await isTeacherOfStudent(recipientId, senderId),
        exists: true,
      };
    }
    if (recipient.role === "parent") {
      return {
        allowed: await isParentOfStudent(recipientId, senderId),
        exists: true,
      };
    }
  }

  if (senderRole === "parent") {
    if (recipient.role === "student") {
      return {
        allowed: await isParentOfStudent(senderId, recipientId),
        exists: true,
      };
    }
    if (recipient.role === "teacher") {
      return {
        allowed: await isTeacherOfParentChild(recipientId, senderId),
        exists: true,
      };
    }
  }

  return { allowed: false, exists: true };
}

export async function syncTeacherStudentCount(
  teacherId: number | null | undefined,
): Promise<void> {
  if (!teacherId) return;
  const [result] = await db
    .select({ count: count() })
    .from(studentProfilesTable)
    .where(eq(studentProfilesTable.teacherId, teacherId));

  await db
    .update(teacherProfilesTable)
    .set({ totalStudents: result?.count ?? 0, updatedAt: new Date() })
    .where(eq(teacherProfilesTable.userId, teacherId));
}

export const LOCAL_AUDIO_URL_RE =
  /^\/api\/uploads\/audio\/rec-(\d+)-\d+-[a-f0-9]{12}\.(webm|ogg|mp3|m4a|wav|aac)$/;

export function isSafeAudioUrl(url: string): boolean {
  if (url.length > 500) return false;
  return LOCAL_AUDIO_URL_RE.test(url);
}

export function generateMeetingRoom(): string {
  return `akfeen-${crypto.randomBytes(6).toString("hex")}`;
}

export function isSafeMeetingUrl(url: string): boolean {
  if (url.length > 500) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function resolveJitsiDomain(): string {
  return (process.env.JITSI_DOMAIN ?? "meet.jit.si")
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
}

export async function findSessionConflict(params: {
  teacherId: number;
  studentId: number;
  scheduledAt: Date;
  durationMinutes: number;
  excludeSessionId?: number;
}): Promise<
  | { conflict: false }
  | { conflict: true; reason: "teacher" | "student"; conflictingSessionId: number }
> {
  const newStart = params.scheduledAt.getTime();
  const newEnd = newStart + params.durationMinutes * 60_000;
  const windowStart = new Date(newStart - 12 * 60 * 60_000);
  const windowEnd = new Date(newEnd + 12 * 60 * 60_000);

  const conditions = [
    inArray(sessionsTable.status, ["scheduled", "live"]),
    gte(sessionsTable.scheduledAt, windowStart),
    lte(sessionsTable.scheduledAt, windowEnd),
    or(
      eq(sessionsTable.teacherId, params.teacherId),
      eq(sessionsTable.studentId, params.studentId),
    ),
  ];
  if (params.excludeSessionId !== undefined) {
    conditions.push(ne(sessionsTable.id, params.excludeSessionId));
  }

  const candidates = await db
    .select({
      id: sessionsTable.id,
      teacherId: sessionsTable.teacherId,
      studentId: sessionsTable.studentId,
      scheduledAt: sessionsTable.scheduledAt,
      durationMinutes: sessionsTable.durationMinutes,
    })
    .from(sessionsTable)
    .where(and(...conditions));

  let studentConflictId: number | null = null;
  for (const c of candidates) {
    const existingStart = c.scheduledAt.getTime();
    const existingEnd = existingStart + c.durationMinutes * 60_000;
    if (existingStart < newEnd && existingEnd > newStart) {
      if (c.teacherId === params.teacherId) {
        return {
          conflict: true,
          reason: "teacher",
          conflictingSessionId: c.id,
        };
      }
      if (c.studentId === params.studentId && studentConflictId === null) {
        studentConflictId = c.id;
      }
    }
  }

  if (studentConflictId !== null) {
    return {
      conflict: true,
      reason: "student",
      conflictingSessionId: studentConflictId,
    };
  }

  return { conflict: false };
}

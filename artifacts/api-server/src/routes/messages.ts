import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { eq, or, and, desc, isNull, inArray, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@workspace/db";
import {
  messagesTable,
  usersTable,
  studentProfilesTable,
  studentParentRelationsTable,
} from "@workspace/db/schema";
import { requireAuth } from "../middlewares/auth";
import { parsePositiveInt, canMessageUser } from "../lib/helpers";

const router = Router();

const msgSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.MSG_RATE_LIMIT_MAX ?? 60),
  keyGenerator: (req) => String(req.session?.userId ?? req.ip ?? "anon"),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "تم إرسال رسائل كثيرة جداً، يرجى المحاولة لاحقاً" },
});

router.get("/messages", requireAuth, async (req, res) => {
  const userId = req.session.userId!;
  const toUser = alias(usersTable, "to_user");

  const messages = await db
    .select({
      id: messagesTable.id,
      body: messagesTable.body,
      read: messagesTable.read,
      createdAt: messagesTable.createdAt,
      fromUserId: messagesTable.fromUserId,
      toUserId: messagesTable.toUserId,
      fromName: usersTable.name,
      toName: toUser.name,
    })
    .from(messagesTable)
    .leftJoin(usersTable, eq(messagesTable.fromUserId, usersTable.id))
    .leftJoin(toUser, eq(messagesTable.toUserId, toUser.id))
    .where(or(eq(messagesTable.fromUserId, userId), eq(messagesTable.toUserId, userId)))
    .orderBy(desc(messagesTable.createdAt));
  res.json({ messages });
});

router.get("/messages/contacts", requireAuth, async (req, res) => {
  const userId = req.session.userId!;
  const role = req.session.role!;
  const contactMap = new Map<number, { id: number; name: string; role: string }>();

  const addContacts = (rows: Array<{ id: number; name: string; role: string }>) => {
    for (const r of rows) {
      if (r.id !== userId) contactMap.set(r.id, r);
    }
  };

  const activeUserWhere = and(
    eq(usersTable.isActive, true),
    isNull(usersTable.deletedAt),
    ne(usersTable.id, userId),
  );

  if (role === "admin") {
    const rows = await db
      .select({ id: usersTable.id, name: usersTable.name, role: usersTable.role })
      .from(usersTable)
      .where(activeUserWhere);
    addContacts(rows);
  } else {
    const admins = await db
      .select({ id: usersTable.id, name: usersTable.name, role: usersTable.role })
      .from(usersTable)
      .where(and(activeUserWhere, eq(usersTable.role, "admin")));
    addContacts(admins);

    if (role === "student") {
      const [profile] = await db
        .select({ teacherId: studentProfilesTable.teacherId })
        .from(studentProfilesTable)
        .where(eq(studentProfilesTable.userId, userId))
        .limit(1);
      if (profile?.teacherId) {
        const teachers = await db
          .select({ id: usersTable.id, name: usersTable.name, role: usersTable.role })
          .from(usersTable)
          .where(and(activeUserWhere, eq(usersTable.id, profile.teacherId)));
        addContacts(teachers);
      }

      const parents = await db
        .select({ id: usersTable.id, name: usersTable.name, role: usersTable.role })
        .from(studentParentRelationsTable)
        .innerJoin(usersTable, eq(usersTable.id, studentParentRelationsTable.parentId))
        .where(and(eq(studentParentRelationsTable.studentId, userId), activeUserWhere));
      addContacts(parents);
    } else if (role === "teacher") {
      const students = await db
        .select({ id: usersTable.id, name: usersTable.name, role: usersTable.role })
        .from(studentProfilesTable)
        .innerJoin(usersTable, eq(usersTable.id, studentProfilesTable.userId))
        .where(and(eq(studentProfilesTable.teacherId, userId), activeUserWhere));
      addContacts(students);

      if (students.length > 0) {
        const studentIds = students.map((s) => s.id);
        const parents = await db
          .select({ id: usersTable.id, name: usersTable.name, role: usersTable.role })
          .from(studentParentRelationsTable)
          .innerJoin(usersTable, eq(usersTable.id, studentParentRelationsTable.parentId))
          .where(
            and(
              inArray(studentParentRelationsTable.studentId, studentIds),
              activeUserWhere,
            ),
          );
        addContacts(parents);
      }
    } else if (role === "parent") {
      const children = await db
        .select({
          id: usersTable.id,
          name: usersTable.name,
          role: usersTable.role,
          teacherId: studentProfilesTable.teacherId,
        })
        .from(studentParentRelationsTable)
        .innerJoin(usersTable, eq(usersTable.id, studentParentRelationsTable.studentId))
        .leftJoin(studentProfilesTable, eq(usersTable.id, studentProfilesTable.userId))
        .where(and(eq(studentParentRelationsTable.parentId, userId), activeUserWhere));

      addContacts(children.map((c) => ({ id: c.id, name: c.name, role: c.role })));

      const teacherIds = [
        ...new Set(children.map((c) => c.teacherId).filter((id): id is number => id !== null)),
      ];
      if (teacherIds.length > 0) {
        const teachers = await db
          .select({ id: usersTable.id, name: usersTable.name, role: usersTable.role })
          .from(usersTable)
          .where(and(activeUserWhere, inArray(usersTable.id, teacherIds)));
        addContacts(teachers);
      }
    }
  }

  const contacts = [...contactMap.values()].sort((a, b) =>
    a.name.localeCompare(b.name, "ar"),
  );
  res.json({ contacts });
});

router.get("/messages/thread/:otherUserId", requireAuth, async (req, res) => {
  const userId = req.session.userId!;
  const otherId = parsePositiveInt(req.params.otherUserId);
  if (!otherId || otherId === userId) {
    res.status(400).json({ error: "معرّف المستخدم غير صالح" });
    return;
  }

  const thread = await db
    .select()
    .from(messagesTable)
    .where(
      or(
        and(eq(messagesTable.fromUserId, userId), eq(messagesTable.toUserId, otherId)),
        and(eq(messagesTable.fromUserId, otherId), eq(messagesTable.toUserId, userId)),
      ),
    )
    .orderBy(messagesTable.createdAt);
  res.json({ messages: thread });
});

router.post("/messages/thread/:otherUserId/read", requireAuth, async (req, res) => {
  const userId = req.session.userId!;
  const otherId = parsePositiveInt(req.params.otherUserId);
  if (!otherId || otherId === userId) {
    res.status(400).json({ error: "معرّف المستخدم غير صالح" });
    return;
  }

  await db
    .update(messagesTable)
    .set({ read: true })
    .where(
      and(
        eq(messagesTable.fromUserId, otherId),
        eq(messagesTable.toUserId, userId),
        eq(messagesTable.read, false),
      ),
    );

  res.json({ ok: true });
});

router.post("/messages", requireAuth, msgSendLimiter, async (req, res) => {
  const parsed = z
    .object({
      toUserId: z.number().int().positive(),
      body: z.string().trim().min(1).max(4000),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const check = await canMessageUser(
    req.session.userId!,
    req.session.role!,
    parsed.data.toUserId,
  );
  if (!check.exists || !check.allowed) {
    res.status(403).json({ error: "غير مصرح بمراسلة هذا المستخدم" });
    return;
  }

  const [message] = await db
    .insert(messagesTable)
    .values({
      fromUserId: req.session.userId!,
      toUserId: parsed.data.toUserId,
      body: parsed.data.body,
    })
    .returning();
  res.status(201).json({ message });
});

router.patch("/messages/:id/read", requireAuth, async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرّف غير صالح" });
    return;
  }

  const updated = await db
    .update(messagesTable)
    .set({ read: true })
    .where(
      and(
        eq(messagesTable.id, id),
        eq(messagesTable.toUserId, req.session.userId!),
      ),
    )
    .returning({ id: messagesTable.id });

  if (updated.length === 0) {
    res.status(404).json({ error: "الرسالة غير موجودة" });
    return;
  }

  res.json({ ok: true });
});

export default router;

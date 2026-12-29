import type { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";

const isProduction = process.env.NODE_ENV === "production";

export function clearSessionCookie(res: Response): void {
  res.clearCookie("akfeen.sid", {
    path: "/",
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "strict" : "lax",
  });
}

async function resolveActiveUser(req: Request, res: Response) {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ error: "يجب تسجيل الدخول أولاً" });
    return null;
  }

  const [user] = await db
    .select({
      id: usersTable.id,
      role: usersTable.role,
      isActive: usersTable.isActive,
      deletedAt: usersTable.deletedAt,
    })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  if (!user || !user.isActive || user.deletedAt !== null) {
    req.session.destroy(() => {});
    clearSessionCookie(res);
    res.status(401).json({ error: "انتهت الجلسة أو تم إيقاف الحساب" });
    return null;
  }

  req.session.role = user.role;
  return user;
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await resolveActiveUser(req, res);
    if (!user) return;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: string[]) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = await resolveActiveUser(req, res);
      if (!user) return;
      if (!roles.includes(user.role)) {
        res.status(403).json({ error: "غير مصرح لك بهذا الإجراء" });
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

import fs from "node:fs";
import path from "node:path";
import express, {
  type Express,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import pinoHttp from "pino-http";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "@workspace/db";
import router from "./routes";
import { stripeWebhookHandler } from "./routes/billing";
import { logger } from "./lib/logger";

const isProduction = process.env.NODE_ENV === "production";
const envSessionSecret = process.env.SESSION_SECRET;

if (isProduction && (!envSessionSecret || envSessionSecret.length < 32)) {
  throw new Error(
    "SESSION_SECRET must be set and at least 32 characters long in production.",
  );
}

const sessionSecret = envSessionSecret ?? "dev-only-insecure-session-secret";

const normalizeOrigin = (value?: string) =>
  (value ?? "").trim().replace(/\/+$/, "");

const configuredOrigins = [
  ...(process.env.ALLOWED_ORIGINS ?? "").split(","),
  process.env.APP_URL ?? "",
  process.env.RENDER_EXTERNAL_URL ?? "",
]
  .map(normalizeOrigin)
  .filter(Boolean);

const devOrigins = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5000",
  "http://127.0.0.1:5000",
]);

export function isOriginAllowed(origin: string): boolean {
  const normalized = normalizeOrigin(origin);
  if (configuredOrigins.includes(normalized)) return true;
  if (
    process.env.ALLOW_TUNNEL_ORIGINS === "true" &&
    /^https:\/\/[a-z0-9-]+\.(trycloudflare\.com|ngrok-free\.app|ngrok-free\.dev|ngrok\.app|ngrok\.io|(?:app\.)?lhr\.life)$/i.test(
      normalized,
    )
  ) {
    return true;
  }
  if (isProduction) return false;
  if (devOrigins.has(normalized)) return true;
  if (/^http:\/\/(192\.168|10)\.\d{1,3}\.\d{1,3}:5173$/.test(normalized)) {
    return true;
  }
  if (
    process.env.REPL_ID &&
    /^https:\/\/[a-z0-9.-]+\.(replit\.dev|repl\.co)$/i.test(normalized)
  ) {
    return true;
  }
  return false;
}

export async function ensureSessionTable(): Promise<void> {
  // Ensure session table exists manually (connect-pg-simple's createTableIfMissing
  // cannot find table.sql after esbuild bundling — it reads from node_modules)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "user_sessions" (
      "sid" varchar NOT NULL COLLATE "default",
      "sess" json NOT NULL,
      "expire" timestamp(6) NOT NULL,
      PRIMARY KEY ("sid") NOT DEFERRABLE INITIALLY IMMEDIATE
    );
    CREATE INDEX IF NOT EXISTS "IDX_user_sessions_expire" ON "user_sessions" ("expire");
  `);
}

const app: Express = express();

app.disable("x-powered-by");
app.set("trust proxy", (() => {
  const trustProxyEnv = process.env.TRUST_PROXY;
  if (!trustProxyEnv) return false;
  if (/^\d+$/.test(trustProxyEnv)) return Number(trustProxyEnv);
  if (trustProxyEnv === "true") return 1;
  if (trustProxyEnv === "false") return false;
  return trustProxyEnv;
})());

app.use(helmet({ contentSecurityPolicy: false }));

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return { id: req.id, method: req.method, url: req.url?.split("?")[0] };
      },
      res(res) {
        return { statusCode: res.statusCode };
      },
    },
  }),
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || isOriginAllowed(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
  }),
);

const webhookLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "تم تجاوز الحد المسموح لطلبات Webhook" },
});

app.post(
  "/api/billing/webhooks/stripe",
  webhookLimiter,
  express.raw({ type: "application/json", limit: "1mb" }),
  stripeWebhookHandler,
);

// Skip global 1MB JSON parser strictly for the AI recitation audio check route,
// which mounts its own 15MB parser AFTER auth + rate limiting.
const json1mb = express.json({ limit: "1mb" });
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.path === "/api/ai/recitation/check") {
    next();
    return;
  }
  json1mb(req, res, next);
});
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

const PgSession = connectPgSimple(session);

export const sessionMiddleware = session({
  store: new PgSession({
    pool,
    tableName: "user_sessions",
  }),
  name: "akfeen.sid",
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    path: "/",
    httpOnly: true,
    secure: isProduction ? "auto" : false,
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 24 * 7,
  },
});

app.use(sessionMiddleware);

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

app.use("/api", (req: Request, res: Response, next: NextFunction) => {
  if (!MUTATING_METHODS.has(req.method)) {
    next();
    return;
  }
  const fetchSite = req.headers["sec-fetch-site"];
  if (fetchSite === "cross-site") {
    res.status(403).json({ error: "طلب غير مصرح به (CSRF)" });
    return;
  }
  const origin = req.headers.origin;
  if (typeof origin === "string" && !isOriginAllowed(origin)) {
    res.status(403).json({ error: "طلب غير مصرح به (CSRF)" });
    return;
  }
  next();
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 200,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "تم تجاوز الحد المسموح من الطلبات، يرجى المحاولة لاحقاً" },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT_MAX ?? 25),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "محاولات كثيرة جداً، يرجى المحاولة لاحقاً" },
});

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.CONTACT_RATE_LIMIT_MAX ?? 10),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "تم إرسال رسائل كثيرة جداً، يرجى المحاولة لاحقاً" },
});

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.UPLOAD_RATE_LIMIT_MAX ?? 30),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "تم تجاوز الحد المسموح لرفع التسجيلات، يرجى المحاولة لاحقاً" },
});

app.use("/api", apiLimiter);
app.use(
  [
    "/api/auth/login",
    "/api/auth/register",
    "/api/auth/forgot-password",
    "/api/auth/reset-password",
    "/api/auth/change-password",
  ],
  authLimiter,
);
app.use(["/api/public/contact", "/api/public/trial-bookings"], contactLimiter);
app.use("/api/uploads/audio", uploadLimiter);
app.use("/api/resources/upload", uploadLimiter);

app.use("/api", router);

if (isProduction || process.env.SERVE_STATIC === "true") {
  const staticDir = path.resolve(
    process.env.STATIC_DIR ??
      path.resolve(process.cwd(), "../public-website/dist/public"),
  );
  const indexHtml = path.join(staticDir, "index.html");
  if (fs.existsSync(indexHtml)) {
    app.use(
      "/assets",
      express.static(path.join(staticDir, "assets"), {
        maxAge: "1y",
        immutable: true,
      }),
    );
    app.use(express.static(staticDir, { index: false, maxAge: "1h" }));
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (
        req.method === "GET" &&
        !req.path.startsWith("/api") &&
        req.accepts("html")
      ) {
        res.setHeader("Cache-Control", "no-cache");
        res.sendFile(indexHtml);
        return;
      }
      next();
    });
  }
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const errObj = err as { status?: number; statusCode?: number; type?: string } | null;
  if (
    errObj?.status === 413 ||
    errObj?.statusCode === 413 ||
    errObj?.type === "entity.too.large"
  ) {
    res.status(413).json({ error: "حجم البيانات المرسلة أكبر من الحد المسموح" });
    return;
  }

  if (
    err instanceof SyntaxError &&
    "status" in err &&
    (err as { status?: number }).status === 400
  ) {
    res.status(400).json({ error: "صيغة البيانات غير صالحة" });
    return;
  }

  const pgErr = err as { code?: string; cause?: { code?: string } } | null;
  const code = pgErr?.code ?? pgErr?.cause?.code;

  if (code === "23505") {
    res.status(409).json({ error: "السجل موجود مسبقاً" });
    return;
  }
  if (code === "23503") {
    res.status(400).json({ error: "مرجع غير صالح" });
    return;
  }
  if (code === "22P02") {
    res.status(400).json({ error: "معرّف أو قيمة غير صالحة" });
    return;
  }

  logger.error({ err }, "Unhandled error");
  res.status(500).json({ error: "حدث خطأ داخلي في الخادم" });
});

export default app;

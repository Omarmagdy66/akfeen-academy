import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), "utf8");
}

describe("Quran Surah Catalog Parity", () => {
  it("backend and frontend contain identical 114 Surah names and 6236 total ayahs", () => {
    const beText = read("artifacts/api-server/src/lib/surahs.ts");
    const feText = read("artifacts/public-website/src/lib/quranSurahs.ts");

    const beNames = [...beText.matchAll(/^\s*"([^"]+)",?\s*$/gm)].map((m) => m[1]);
    const feNames = [...feText.matchAll(/name:\s*"([^"]+)"/g)].map((m) => m[1]);
    const feAyahs = [...feText.matchAll(/ayahs:\s*(\d+)/g)].map((m) => Number(m[1]));

    assert.equal(beNames.length, 114, `Backend expected 114 surahs, got ${beNames.length}`);
    assert.equal(feNames.length, 114, `Frontend expected 114 surahs, got ${feNames.length}`);
    assert.deepEqual(beNames, feNames, "Backend and frontend Surah names diverged");
    assert.equal(
      feAyahs.reduce((sum, n) => sum + n, 0),
      6236,
      "Total Quran ayahs must equal 6236 (Hafs)",
    );
  });
});

describe("OpenAPI Contract Coverage", () => {
  const spec = read("lib/api-spec/openapi.yaml");
  const requiredPaths = [
    "/healthz:",
    "/readyz:",
    "/public/packages:",
    "/public/teachers:",
    "/public/stats:",
    "/public/contact:",
    "/public/certificates/{code}:",
    "/admin/inquiries:",
    "/sessions/{id}/room:",
    "/teachers/me/availability:",
    "/teachers/{teacherId}/availability:",
    "/memorization/surah:",
    "/billing/my:",
    "/billing/checkout:",
    "/billing/payments/{id}:",
    "/admin/payments:",
    "/admin/payouts:",
    "/teachers/me/payouts:",
    "/admin/delivery-logs:",
    "/certificates:",
  ];

  it("defines all critical Phase 1-6 routes", () => {
    for (const p of requiredPaths) {
      assert.ok(spec.includes(p), `Missing OpenAPI path: ${p}`);
    }
  });
});

describe("Security Invariants", () => {
  it("restricts public self-registration strictly to student and parent", () => {
    const authSrc = read("artifacts/api-server/src/routes/auth.ts");
    assert.ok(
      authSrc.includes('role: z.enum(["student", "parent"])'),
      "Public register must restrict role enum to student and parent",
    );
  });

  it("does not leak email or phone PII in public teachers query", () => {
    const pubSrc = read("artifacts/api-server/src/routes/public.ts");
    const teacherBlock = pubSrc.slice(
      pubSrc.indexOf('"/public/teachers"'),
      pubSrc.indexOf('"/public/stats"'),
    );
    assert.equal(teacherBlock.includes("usersTable.email"), false);
    assert.equal(teacherBlock.includes("usersTable.phone"), false);
    assert.equal(teacherBlock.includes("passwordHash"), false);
  });

  it("enforces strong SESSION_SECRET and CSRF protection in app.ts", () => {
    const appSrc = read("artifacts/api-server/src/app.ts");
    assert.ok(appSrc.includes("envSessionSecret.length < 32"));
    assert.ok(appSrc.includes("sec-fetch-site"));
    assert.ok(appSrc.includes("stripeWebhookHandler"));
  });

  it("enforces security audit fixes across proxy, WS, AI alignment, and uploads", () => {
    const appSrc = read("artifacts/api-server/src/app.ts");
    assert.ok(appSrc.includes("process.env.TRUST_PROXY"));
    assert.equal(appSrc.includes('app.set("trust proxy", 1);'), false);
    assert.ok(appSrc.includes('app.use("/api/resources/upload", uploadLimiter)'));

    const alignSrc = read("artifacts/api-server/src/lib/quranAlign.ts");
    assert.ok(alignSrc.includes("MAX_ALIGN_WORDS"));
    assert.ok(alignSrc.includes("precomputeExpected"));

    const wsSrc = read("artifacts/api-server/src/ws/classroomSignaling.ts");
    assert.ok(wsSrc.includes("MAX_CONNECTIONS_PER_USER_PER_ROOM"));
    assert.ok(wsSrc.includes("LOCAL_RESOURCE_URL_RE"));
    assert.ok(wsSrc.includes("registerSocketRevoker"));

    const resSrc = read("artifacts/api-server/src/routes/resources.ts");
    assert.ok(resSrc.includes("extractLocalResourceFilename"));
    assert.ok(resSrc.includes("Content-Security-Policy"));

    const authSrc = read("artifacts/api-server/src/routes/auth.ts");
    assert.ok(authSrc.includes("AND is_active = true"));
    assert.ok(authSrc.includes("AND deleted_at IS NULL"));
  });
});

describe("Deployment & CI Artifacts", () => {
  it("includes .env.example, Dockerfile, docker-compose.yml, .dockerignore, CI workflow, and DEPLOYMENT.md", () => {
    for (const file of [
      ".env.example",
      "Dockerfile",
      "docker-compose.yml",
      ".dockerignore",
      ".github/workflows/ci.yml",
      "DEPLOYMENT.md",
    ]) {
      assert.ok(fs.existsSync(path.join(root, file)), `Missing artifact: ${file}`);
    }

    const envEx = read(".env.example");
    for (const key of [
      "DATABASE_URL=",
      "SESSION_SECRET=",
      "STRIPE_SECRET_KEY=",
      "RESEND_API_KEY=",
      "WHATSAPP_TOKEN=",
    ]) {
      assert.ok(envEx.includes(key), `Missing ${key} in .env.example`);
    }
  });
});

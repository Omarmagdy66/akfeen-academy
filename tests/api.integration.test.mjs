import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import WebSocket from "../artifacts/api-server/node_modules/ws/wrapper.mjs";

const API = (process.env.API_URL ?? "http://localhost:5000/api").replace(/\/+$/, "");
const WS_BASE = API.replace(/^http/i, "ws");

function makeClient() {
  let cookie = "";
  async function req(p, options = {}) {
    const headers = new Headers(options.headers || {});
    if (options.body && typeof options.body === "string" && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    if (cookie) headers.set("Cookie", cookie);
    const res = await fetch(`${API}${p}`, { ...options, headers });
    const setCookies = res.headers.getSetCookie?.() ?? [];
    if (setCookies.length > 0) {
      const sid = setCookies.find((c) => c.startsWith("akfeen.sid="));
      if (sid) cookie = sid.split(";")[0];
    }
    const ct = res.headers.get("content-type") ?? "";
    if (ct.includes("application/json")) {
      return { status: res.status, json: await res.json().catch(() => null), headers: res.headers };
    }
    return { status: res.status, buf: Buffer.from(await res.arrayBuffer()), headers: res.headers };
  }
  req.getCookie = () => cookie;
  return req;
}

function connectWs(wsPath, cookie) {
  return new Promise((resolve, reject) => {
    const headers = {};
    if (cookie) headers.Cookie = cookie;
    const ws = new WebSocket(`${WS_BASE}${wsPath}`, { headers });
    const queue = [];
    const waiters = [];
    ws.on("message", (raw) => {
      const msg = JSON.parse(raw.toString());
      const waiter = waiters.shift();
      if (waiter) waiter(msg);
      else queue.push(msg);
    });
    ws.once("open", () => {
      resolve({
        ws,
        send: (obj) => ws.send(JSON.stringify(obj)),
        nextMsg: (timeoutMs = 5000) => {
          if (queue.length > 0) return Promise.resolve(queue.shift());
          return new Promise((res, rej) => {
            const t = setTimeout(() => rej(new Error("WS message timeout")), timeoutMs);
            waiters.push((m) => {
              clearTimeout(t);
              res(m);
            });
          });
        },
        close: () =>
          new Promise((res) => {
            if (ws.readyState === WebSocket.CLOSED) return res();
            ws.once("close", () => res());
            ws.close();
          }),
      });
    });
    ws.once("unexpected-response", (_req, res) => {
      reject(Object.assign(new Error(`Unexpected HTTP ${res.statusCode}`), { statusCode: res.statusCode }));
    });
    ws.once("error", reject);
  });
}

function makeMinimalWav() {
  const dataSize = 320;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(8000, 24);
  buf.writeUInt32LE(16000, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);
  return buf;
}

const admin = makeClient();
const teacher = makeClient();
const student = makeClient();
const student2 = makeClient();
const parent = makeClient();
const anon = makeClient();

const cleanup = {
  sessionIds: [],
  inquiryId: null,
  paymentId: null,
  subId: null,
  payoutId: null,
  certId: null,
  uploadedFile: null,
  teacherId: null,
  studentId: null,
  cleanSurah: false,
  cleanAvail: false,
  cleanRate: false,
  cleanResetToken: false,
};

after(async () => {
  // Best-effort cleanup so integration tests stay idempotent
  try {
    if (cleanup.inquiryId) {
      await admin(`/admin/inquiries/${cleanup.inquiryId}`, { method: "DELETE" });
    }
    if (cleanup.certId) {
      await admin(`/certificates/${cleanup.certId}`, { method: "DELETE" });
    }
    if (cleanup.cleanRate && cleanup.teacherId) {
      await admin(`/admin/teachers/${cleanup.teacherId}/rate`, {
        method: "PATCH",
        body: JSON.stringify({ sessionRate: 50 }),
      });
    }
    if (cleanup.cleanAvail) {
      await teacher("/teachers/me/availability", {
        method: "PUT",
        body: JSON.stringify({ slots: [] }),
      });
    }
    if (cleanup.uploadedFile) {
      const fPath = path.join(
        process.cwd(),
        "artifacts",
        "api-server",
        "uploads",
        "audio",
        cleanup.uploadedFile,
      );
      await fs.rm(fPath, { force: true });
    }

    const dbUrl = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/akfeen";
    const psqlBin =
      process.env.PSQL_BIN ??
      (process.platform === "win32"
        ? "C:\\Program Files\\PostgreSQL\\19\\bin\\psql.exe"
        : "psql");

    const stmts = [];
    if (cleanup.sessionIds.length > 0) {
      stmts.push(`DELETE FROM sessions WHERE id IN (${cleanup.sessionIds.join(",")});`);
    }
    if (cleanup.paymentId) {
      stmts.push(`DELETE FROM payments WHERE id = ${cleanup.paymentId};`);
    }
    if (cleanup.subId) {
      stmts.push(`DELETE FROM subscriptions WHERE id = ${cleanup.subId};`);
    }
    if (cleanup.payoutId) {
      stmts.push(`DELETE FROM teacher_payouts WHERE id = ${cleanup.payoutId};`);
    }
    if (cleanup.cleanSurah && cleanup.studentId) {
      stmts.push(
        `DELETE FROM surah_progress WHERE student_id = ${cleanup.studentId} AND surah_number = 1;`,
      );
    }
    if (cleanup.cleanResetToken) {
      stmts.push(
        `UPDATE users SET reset_token = NULL, reset_token_expires_at = NULL WHERE email = 'student@test.com';`,
      );
    }
    stmts.push(`DELETE FROM delivery_logs WHERE template IN ('payment_receipt','teacher_payout','password_reset','certificate_issued','test','campaign_discount');`);
    stmts.push(`DELETE FROM notifications WHERE type IN ('inquiry','payment','subscription','payout','certificate','discount','campaign');`);
    stmts.push(`DELETE FROM notification_campaigns WHERE name LIKE 'INT_TEST_%';`);
    stmts.push(`DELETE FROM discount_coupons WHERE code LIKE 'INTTEST%';`);
    if (cleanup.studentId) {
      stmts.push(`DELETE FROM notification_preferences WHERE user_id = ${cleanup.studentId};`);
    }

    if (stmts.length > 0) {
      execFileSync(psqlBin, [dbUrl, "-v", "ON_ERROR_STOP=1", "-c", stmts.join(" ")], {
        stdio: "ignore",
      });
    }
  } catch {
    // Ignore cleanup errors if psql isn't available on PATH
  }
});

describe("Akfeen Academy Full-Stack API Integration", () => {
  it("health and readiness endpoints return healthy status", async () => {
    const hz = await anon("/healthz");
    assert.equal(hz.status, 200);
    assert.equal(hz.json.status, "ok");

    const rz = await anon("/readyz");
    assert.equal(rz.status, 200);
    assert.equal(rz.json.status, "ready");
    assert.equal(rz.json.db, "connected");
  });

  it("authenticates all 4 roles and enforces RBAC + CSRF + registration rules", async () => {
    assert.equal((await admin("/auth/login", { method: "POST", body: JSON.stringify({ email: "admin@akfeen.com", password: "Admin@1234" }) })).status, 200);
    assert.equal((await teacher("/auth/login", { method: "POST", body: JSON.stringify({ email: "teacher@test.com", password: "Test@1234" }) })).status, 200);
    assert.equal((await student("/auth/login", { method: "POST", body: JSON.stringify({ email: "student@test.com", password: "Test@1234" }) })).status, 200);
    assert.equal((await student2("/auth/login", { method: "POST", body: JSON.stringify({ email: "student2@test.com", password: "Test@1234" }) })).status, 200);
    assert.equal((await parent("/auth/login", { method: "POST", body: JSON.stringify({ email: "parent@test.com", password: "Test@1234" }) })).status, 200);

    cleanup.studentId = (await student("/auth/me")).json.user.id;
    cleanup.teacherId = (await teacher("/auth/me")).json.user.id;

    assert.equal((await anon("/admin/stats")).status, 401);
    assert.equal((await student("/admin/stats")).status, 403);
    assert.equal((await admin("/admin/stats")).status, 200);

    const csrf = await anon("/public/contact", {
      method: "POST",
      headers: { "Sec-Fetch-Site": "cross-site" },
      body: JSON.stringify({}),
    });
    assert.equal(csrf.status, 403);

    const badReg = await anon("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Bad Teacher",
        email: `bad.t.${Date.now()}@test.com`,
        password: "Password@123",
        role: "teacher",
      }),
    });
    assert.equal(badReg.status, 400);
  });

  it("serves public packages, PII-free teachers, UTF-8 stats, and Contact CRM", async () => {
    const pkgs = await anon("/public/packages");
    assert.equal(pkgs.status, 200);
    assert.ok(pkgs.json.packages.length >= 2);

    const teachers = await anon("/public/teachers");
    assert.equal(teachers.status, 200);
    for (const t of teachers.json.teachers) {
      assert.equal("email" in t, false);
      assert.equal("phone" in t, false);
    }

    const stats = await anon("/public/stats");
    assert.equal(stats.status, 200);
    assert.ok(stats.json.academy.name.includes("عاكفين"));
    assert.equal(stats.json.academy.name.includes("?"), false);

    const inq = await anon("/public/contact", {
      method: "POST",
      body: JSON.stringify({
        name: "اختبار تكاملي",
        email: "ci.test@example.com",
        subject: "enrollment",
        message: "رسالة اختبار آلية للتأكد من عمل نموذج التواصل وصندوق الإدارة.",
      }),
    });
    assert.equal(inq.status, 201);
    cleanup.inquiryId = inq.json.inquiry.id;

    assert.equal((await student("/admin/inquiries")).status, 403);
    assert.equal((await admin("/admin/inquiries")).status, 200);
  });

  it("handles teacher availability, conflict detection (409), and live classroom RBAC", async () => {
    const putAvail = await teacher("/teachers/me/availability", {
      method: "PUT",
      body: JSON.stringify({
        slots: [{ dayOfWeek: 1, startTime: "16:00", endTime: "19:00", isActive: true }],
      }),
    });
    assert.equal(putAvail.status, 200);
    cleanup.cleanAvail = true;

    const s1 = await teacher("/teachers/me/sessions", {
      method: "POST",
      body: JSON.stringify({
        studentId: cleanup.studentId,
        scheduledAt: "2031-05-10T14:00:00.000Z",
        durationMinutes: 60,
        surah: "سورة يس",
      }),
    });
    assert.equal(s1.status, 201);
    cleanup.sessionIds.push(s1.json.session.id);

    const conflict = await teacher("/teachers/me/sessions", {
      method: "POST",
      body: JSON.stringify({
        studentId: cleanup.studentId,
        scheduledAt: "2031-05-10T14:30:00.000Z",
        durationMinutes: 45,
      }),
    });
    assert.equal(conflict.status, 409);

    const sid = s1.json.session.id;
    const studentRoom = await student(`/sessions/${sid}/room`);
    assert.equal(studentRoom.status, 200);
    assert.equal(studentRoom.json.room.provider, "webrtc");
    assert.ok(studentRoom.json.room.wsPath.includes(`sessionId=${sid}`));
    assert.ok(Array.isArray(studentRoom.json.room.iceServers));
    assert.equal((await teacher(`/sessions/${sid}/room`)).status, 200);
    assert.equal((await student2(`/sessions/${sid}/room`)).status, 403);

    // WebSocket signaling auth & real-time exchange
    const wsPath = `/ws/classroom?sessionId=${sid}`;
    await assert.rejects(() => connectWs(wsPath, ""), (err) => err.statusCode === 401);
    await assert.rejects(() => connectWs(wsPath, student2.getCookie()), (err) => err.statusCode === 403);

    const tWs = await connectWs(wsPath, teacher.getCookie());
    const tState = await tWs.nextMsg();
    assert.equal(tState.type, "room-state");
    assert.equal(tState.peers.length, 0);

    const sWs = await connectWs(wsPath, student.getCookie());
    const sState = await sWs.nextMsg();
    assert.equal(sState.type, "room-state");
    assert.equal(sState.peers.length, 1);
    const tJoined = await tWs.nextMsg();
    assert.equal(tJoined.type, "peer-joined");

    const tPeerId = tState.self.peerId;
    const sPeerId = sState.self.peerId;

    // SDP offer / answer / ICE candidate forwarding
    tWs.send({ type: "offer", targetPeerId: sPeerId, sdp: { type: "offer", sdp: "v=0\r\nm=video" } });
    const rxOffer = await sWs.nextMsg();
    assert.equal(rxOffer.type, "offer");
    assert.equal(rxOffer.fromPeerId, tPeerId);

    sWs.send({ type: "answer", targetPeerId: tPeerId, sdp: { type: "answer", sdp: "v=0\r\nm=video" } });
    const rxAnswer = await tWs.nextMsg();
    assert.equal(rxAnswer.type, "answer");
    assert.equal(rxAnswer.fromPeerId, sPeerId);

    tWs.send({ type: "ice-candidate", targetPeerId: sPeerId, candidate: { candidate: "candidate:1", sdpMid: "0", sdpMLineIndex: 0 } });
    const rxIce = await sWs.nextMsg();
    assert.equal(rxIce.type, "ice-candidate");
    assert.equal(rxIce.fromPeerId, tPeerId);

    // Media state & live chat broadcast
    sWs.send({ type: "media-state", audioEnabled: false, handRaised: true });
    const rxMedia = await tWs.nextMsg();
    assert.equal(rxMedia.type, "peer-media-state");
    assert.equal(rxMedia.audioEnabled, false);
    assert.equal(rxMedia.handRaised, true);

    tWs.send({ type: "chat", text: "السلام عليكم، هل الصوت واضح؟" });
    const tChat = await tWs.nextMsg();
    const sChat = await sWs.nextMsg();
    assert.equal(tChat.type, "chat");
    assert.equal(sChat.text, "السلام عليكم، هل الصوت واضح؟");

    await sWs.close();
    const rxLeft = await tWs.nextMsg();
    assert.equal(rxLeft.type, "peer-left");
    assert.equal(rxLeft.peerId, sPeerId);
    await tWs.close();
  });

  it("validates, uploads, and streams audio recordings with RBAC and Range 206", async () => {
    const bad = await student("/uploads/audio", {
      method: "POST",
      headers: { "Content-Type": "audio/wav" },
      body: Buffer.from("invalid audio payload bytes"),
    });
    assert.equal(bad.status, 400);

    const up = await student("/uploads/audio", {
      method: "POST",
      headers: { "Content-Type": "audio/wav" },
      body: makeMinimalWav(),
    });
    assert.equal(up.status, 201);
    cleanup.uploadedFile = up.json.filename;

    const audioPath = up.json.audioUrl.replace(/^\/api/, "");
    assert.equal((await anon(audioPath)).status, 401);
    assert.equal((await student2(audioPath)).status, 403);
    assert.equal((await student(audioPath)).status, 200);
    const partial = await teacher(audioPath, { headers: { Range: "bytes=0-15" } });
    assert.equal(partial.status, 206);
    assert.equal(partial.buf.length, 16);
  });

  it("updates 114-Surah memorization progress with RBAC", async () => {
    assert.equal((await parent("/memorization/surah", { method: "PUT", body: JSON.stringify({ surahNumber: 1, status: "memorized", pct: 100 }) })).status, 403);
    assert.equal((await student("/memorization/surah", { method: "PUT", body: JSON.stringify({ surahNumber: 115, status: "memorized", pct: 100 }) })).status, 400);

    const res = await student("/memorization/surah", {
      method: "PUT",
      body: JSON.stringify({ surahNumber: 1, status: "memorized", pct: 100 }),
    });
    assert.equal(res.status, 200);
    assert.equal(res.json.surah.surahName, "الفاتحة");
    cleanup.cleanSurah = true;
  });

  it("runs payments, payouts, masked delivery logs, and official certificate verification", async () => {
    const pkgId = (await anon("/public/packages")).json.packages[0].id;

    // Checkout & RBAC
    assert.equal((await parent("/billing/checkout", { method: "POST", body: JSON.stringify({ packageId: pkgId, studentId: 999999, provider: "bank_transfer" }) })).status, 403);
    const co = await student("/billing/checkout", {
      method: "POST",
      body: JSON.stringify({ packageId: pkgId, provider: "bank_transfer" }),
    });
    assert.equal(co.status, 201);
    cleanup.paymentId = co.json.payment.id;
    cleanup.subId = co.json.payment.subscriptionId;

    assert.equal((await student2(`/billing/payments/${cleanup.paymentId}`)).status, 403);
    assert.equal((await admin(`/admin/payments/${cleanup.paymentId}`, { method: "PATCH", body: JSON.stringify({ status: "paid" }) })).status, 200);

    // Stripe webhook signature check
    const wh = await fetch(`${API}/billing/webhooks/stripe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(wh.status, 400);

    // Payout lifecycle
    assert.equal((await admin(`/admin/teachers/${cleanup.teacherId}/rate`, { method: "PATCH", body: JSON.stringify({ sessionRate: 60 }) })).status, 200);
    cleanup.cleanRate = true;
    const po = await admin("/admin/payouts", {
      method: "POST",
      body: JSON.stringify({
        teacherId: cleanup.teacherId,
        periodStart: "2020-01-01T00:00:00.000Z",
        periodEnd: "2030-12-31T23:59:59.000Z",
        bonusAmount: 25,
      }),
    });
    assert.equal(po.status, 201);
    cleanup.payoutId = po.json.payout.id;
    assert.equal((await admin(`/admin/payouts/${cleanup.payoutId}`, { method: "PATCH", body: JSON.stringify({ status: "paid" }) })).status, 200);

    // Masked password reset log
    assert.equal((await anon("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email: "student@test.com" }) })).status, 200);
    cleanup.cleanResetToken = true;
    const logs = await admin("/admin/delivery-logs?channel=email");
    const resetLog = logs.json.logs.find((l) => l.template === "password_reset");
    assert.ok(resetLog);
    assert.equal(/[a-f0-9]{64}/i.test(resetLog.body), false);

    // Certificate issuance & PII-free public verify
    const cert = await teacher("/certificates", {
      method: "POST",
      body: JSON.stringify({
        studentId: cleanup.studentId,
        category: "juz",
        title: "شهادة اختبار تكاملي",
        grade: "ممتاز",
      }),
    });
    assert.equal(cert.status, 201);
    cleanup.certId = cert.json.certificate.id;
    const code = cert.json.certificate.verificationCode;

    const pubCert = await anon(`/public/certificates/${code}`);
    assert.equal(pubCert.status, 200);
    assert.equal("email" in pubCert.json.certificate, false);
    assert.equal("phone" in pubCert.json.certificate, false);
  });

  it("runs smart notification campaigns, discount coupons, segmentation, automations, and preferences with RBAC", async () => {
    // Non-admin RBAC enforcement
    assert.equal((await student("/admin/notifications/overview")).status, 403);
    assert.equal((await teacher("/admin/coupons")).status, 403);
    assert.equal((await parent("/admin/notifications/automations")).status, 403);

    const overview = await admin("/admin/notifications/overview");
    assert.equal(overview.status, 200);
    assert.ok(overview.json.kpis);
    assert.ok(overview.json.segments);

    const pkg = (await anon("/public/packages")).json.packages[0];
    const testCode = `INTTEST${Date.now().toString().slice(-6)}`;

    // Coupon creation + duplicate check
    const cp = await admin("/admin/coupons", {
      method: "POST",
      body: JSON.stringify({
        code: testCode,
        title: "كوبون اختبار تكاملي",
        discountType: "percent",
        discountValue: 20,
        maxUses: 10,
      }),
    });
    assert.equal(cp.status, 201);
    assert.equal(cp.json.coupon.code, testCode);

    const dupCp = await admin("/admin/coupons", {
      method: "POST",
      body: JSON.stringify({
        code: testCode,
        title: "مكرر",
        discountType: "percent",
        discountValue: 10,
      }),
    });
    assert.equal(dupCp.status, 409);

    // Segment preview for targeted student
    const preview = await admin("/admin/notifications/segments/preview", {
      method: "POST",
      body: JSON.stringify({
        segmentType: "custom_users",
        segmentConfig: { userIds: [cleanup.studentId] },
      }),
    });
    assert.equal(preview.status, 200);
    assert.equal(preview.json.count, 1);

    // Reject unsafe actionUrl
    const badUrl = await admin("/admin/notifications/campaigns", {
      method: "POST",
      body: JSON.stringify({
        name: "INT_TEST_BAD_URL",
        category: "discount",
        segmentType: "custom_users",
        segmentConfig: { userIds: [cleanup.studentId] },
        title: "عرض",
        body: "رسالة",
        actionUrl: "https://evil.example/phish",
        channels: ["in_app"],
        mode: "draft",
      }),
    });
    assert.equal(badUrl.status, 400);

    // Launch real targeted discount campaign
    const camp = await admin("/admin/notifications/campaigns", {
      method: "POST",
      body: JSON.stringify({
        name: `INT_TEST_${testCode}`,
        category: "discount",
        segmentType: "custom_users",
        segmentConfig: { userIds: [cleanup.studentId] },
        title: "خصم خاص {{discount}} يا {{name}}",
        body: "استخدم كود {{coupon}} عند تجديد باقتك",
        priority: "high",
        channels: ["in_app"],
        actionUrl: "/dashboard/student/billing",
        actionLabel: "استخدم الخصم",
        couponId: cp.json.coupon.id,
        mode: "send_now",
      }),
    });
    assert.equal(camp.status, 201);
    assert.equal(camp.json.dispatch.inAppSent, 1);

    // Student receives rich notification with couponCode and coupon query param
    const stNotifs = await student("/notifications");
    assert.equal(stNotifs.status, 200);
    const rx = stNotifs.json.notifications.find((n) => n.couponCode === testCode);
    assert.ok(rx);
    assert.ok(rx.actionUrl.includes(`coupon=${testCode}`));
    assert.ok(rx.title.includes("20%"));

    // Student validates discount coupon against real package price
    const val = await student("/billing/validate-coupon", {
      method: "POST",
      body: JSON.stringify({ code: testCode, packageId: pkg.id }),
    });
    assert.equal(val.status, 200);
    const expectedFinal =
      Math.round((Number(pkg.priceMonthly) - Number(pkg.priceMonthly) * 0.2) * 100) /
      100;
    assert.equal(val.json.finalAmount, expectedFinal);

    // Notification preferences save & fetch
    const savePref = await student("/notifications/preferences", {
      method: "PUT",
      body: JSON.stringify({ promotionsEnabled: false }),
    });
    assert.equal(savePref.status, 200);
    assert.equal(savePref.json.preferences.promotionsEnabled, false);

    // Automations seeded properly
    const autos = await admin("/admin/notifications/automations");
    assert.equal(autos.status, 200);
    assert.ok(autos.json.rules.length >= 4);
  });
});

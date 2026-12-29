# دليل تشغيل ونشر أكاديمية عاكفين (Akfeen Academy)

## 1. المتطلبات الأساسية
- Node.js 22+ و`pnpm` الإصدار 10 (أو عبر `npx --yes pnpm@10`).
- PostgreSQL 16+ (تم الاختبار على PostgreSQL 19 محلياً و17 في Docker).

## 2. التشغيل المحلي للتطوير
1. انسخ ملف `.env.example` إلى `.env` وحدّث `DATABASE_URL` و`SESSION_SECRET` (32 حرفاً على الأقل في الإنتاج).
2. ثبّت الاعتماديات:
   ```bash
   pnpm install
   ```
3. أنشئ قاعدة البيانات `akfeen` وادفع المخطط والبيانات الأولية:
   ```bash
   pnpm --filter @workspace/db run push
   pnpm --filter @workspace/scripts run seed
   ```
4. شغّل الخادم والواجهة:
   ```bash
   pnpm --filter @workspace/api-server run dev
   pnpm --filter @workspace/public-website run dev
   ```
   - الواجهة: http://localhost:5173
   - الخادم: http://localhost:5000/api/healthz

## 3. النشر الإنتاجي عبر Docker Compose
```bash
cp .env.example .env
# عدّل SESSION_SECRET و APP_URL و ALLOWED_ORIGINS و POSTGRES_PASSWORD
docker compose up -d --build
```
سيعمل التطبيق كخدمة موحّدة (API + الواجهة الثابتة المبنية `dist/public`) على المنفذ `5000` مع فحص جاهزية `/api/readyz` وحجم تخزين دائم للتسجيلات الصوتية `akfeen_uploads` وقاعدة البيانات `akfeen_pgdata`.

## 4. تفعيل الخدمات الخارجية الاختيارية
تعمل المنصة بالكامل محلياً بدون أي مفاتيح خارجية (تحويل بنكي، قاعات Jitsi، تخزين صوت محلي، ومحاكاة مسجّلة للبريد والواتساب). لتفعيل الخدمات الحية أضف في `.env`:
- **Stripe:** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (رابط Webhook: `https://YOUR_DOMAIN/api/billing/webhooks/stripe`).
- **Moyasar:** `MOYASAR_SECRET_KEY`.
- **Resend (البريد الإلكتروني):** `RESEND_API_KEY`, `EMAIL_FROM`.
- **WhatsApp:** `WHATSAPP_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID` (أو بيانات `TWILIO_*`).
- **Jitsi مستضاف ذاتياً:** `JITSI_DOMAIN=meet.your-domain.com`.

## 5. الاختبارات الآلية والتحقق
```bash
pnpm run typecheck        # فحص TypeScript لكل الحزم
pnpm run test             # اختبارات الوحدة والأمان وتطابق السور الـ 114
pnpm run test:integration # اختبارات تكاملية شاملة ضد الخادم الحي (تنظّف بياناتها تلقائياً)
pnpm run build            # بناء إنتاجي كامل للمشروع
```

## 6. النشر المجاني الدائم على Render.com (Blueprint)
يحتوي المشروع على ملف `render.yaml` الجاهز لنشر **خادم الويب الموحّد + WebSocket + قاعدة بيانات PostgreSQL مجانية** بضغطة زر:
1. ارفع المشروع إلى مستودع GitHub خاص أو عام (تأكد من عدم رفع `.env`).
2. سجّل الدخول إلى [Render.com](https://render.com) ← اختر **New +** ← **Blueprint**.
3. اربط مستودع GitHub واضغط **Apply**؛ سيقوم Render تلقائياً بإنشاء قاعدة البيانات `akfeen-db`، وتوليد `SESSION_SECRET` آمن، ودفع المخطط (`push-force`) وتعبئة الحسابات التجريبية (`seed`) عند أول تشغيل.

## 7. المعاينة الفورية عبر Cloudflare Quick Tunnel (مؤقت)
لمشاركة المشروع مؤقتاً برابط `https://*.trycloudflare.com` دون حساب:
```powershell
# شغّل الخادم الموحّد (API + الواجهة الثابتة المبنية) مع TRUST_PROXY=1 و SERVE_STATIC=true
cloudflared tunnel --url http://127.0.0.1:5000 --no-autoupdate
```
*(تأكد من ضبط `ALLOW_TUNNEL_ORIGINS=true` أثناء المعاينة عبر النفق فقط، وإزالته في الإنتاج الحقيقي.)*

import { db } from "@workspace/db";
import { deliveryLogsTable, type DeliveryLog } from "@workspace/db/schema";

export interface DeliveryProviderStatus {
  emailConfigured: boolean;
  emailProvider: string;
  whatsappConfigured: boolean;
  whatsappProvider: string;
}

export function getAppBaseUrl(): string {
  return (process.env.APP_URL ?? "http://localhost:5173").replace(/\/+$/, "");
}

export function getDeliveryProviderStatus(): DeliveryProviderStatus {
  const emailConfigured = Boolean(process.env.RESEND_API_KEY);
  const metaWa = Boolean(
    process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID,
  );
  const twilioWa = Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_WHATSAPP_FROM,
  );

  return {
    emailConfigured,
    emailProvider: emailConfigured ? "resend" : "simulated",
    whatsappConfigured: metaWa || twilioWa,
    whatsappProvider: metaWa
      ? "meta_whatsapp"
      : twilioWa
        ? "twilio_whatsapp"
        : "simulated",
  };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildRtlEmailHtml(subject: string, textBody: string): string {
  const paragraphs = textBody
    .split(/\n+/)
    .map((p) => `<p style="margin:0 0 12px;line-height:1.8;">${escapeHtml(p)}</p>`)
    .join("");
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background:#0B1F14;font-family:Cairo,Arial,sans-serif;color:#F0E6D3;direction:rtl;">
  <div style="max-width:560px;margin:0 auto;background:#162F20;border:1px solid #C9A84C44;border-radius:16px;overflow:hidden;">
    <div style="background:#0D2317;padding:20px 24px;border-bottom:2px solid #C9A84C;">
      <h1 style="margin:0;color:#C9A84C;font-size:20px;">أكاديمية عاكفين للقرآن الكريم</h1>
      <p style="margin:6px 0 0;color:#C8B89A;font-size:13px;">${escapeHtml(subject)}</p>
    </div>
    <div style="padding:24px;color:#F0E6D3;font-size:14px;">
      ${paragraphs}
    </div>
    <div style="padding:14px 24px;background:#0B1F14;border-top:1px solid #C9A84C22;color:#C8B89A88;font-size:11px;">
      رسالة آلية من منصة أكاديمية عاكفين التعليمية.
    </div>
  </div>
</body>
</html>`;
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  logBody?: string;
  template: string;
  userId?: number | null;
}): Promise<DeliveryLog | null> {
  const recipient = params.to.trim().toLowerCase();
  const safeBodyForLog = params.logBody ?? params.text;
  const apiKey = process.env.RESEND_API_KEY;
  const from =
    process.env.EMAIL_FROM ?? "أكاديمية عاكفين <no-reply@akfeen.com>";

  let provider = "simulated";
  let status = "simulated";
  let providerMessageId: string | null = null;
  let errorMessage: string | null = null;

  if (apiKey) {
    provider = "resend";
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [recipient],
          subject: params.subject,
          text: params.text,
          html: params.html ?? buildRtlEmailHtml(params.subject, params.text),
        }),
        signal: AbortSignal.timeout(10_000),
      });
      const json = (await res.json().catch(() => ({}))) as {
        id?: string;
        message?: string;
      };
      if (res.ok) {
        status = "sent";
        providerMessageId = json.id ?? null;
      } else {
        status = "failed";
        errorMessage = json.message ?? `HTTP ${res.status}`;
      }
    } catch (err: unknown) {
      status = "failed";
      errorMessage = err instanceof Error ? err.message : "Email dispatch failed";
    }
  }

  try {
    const [log] = await db
      .insert(deliveryLogsTable)
      .values({
        channel: "email",
        recipient,
        userId: params.userId ?? null,
        template: params.template,
        subject: params.subject,
        body: safeBodyForLog,
        provider,
        status,
        providerMessageId,
        errorMessage,
      })
      .returning();
    return log ?? null;
  } catch {
    return null;
  }
}

function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  return digits.startsWith("00") ? digits.slice(2) : digits;
}

export async function sendWhatsApp(params: {
  to: string;
  body: string;
  template: string;
  userId?: number | null;
}): Promise<DeliveryLog | null> {
  const normalizedPhone = normalizePhoneDigits(params.to);
  const recipientDisplay = params.to.trim();

  const metaToken = process.env.WHATSAPP_TOKEN;
  const metaPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioAuth = process.env.TWILIO_AUTH_TOKEN;
  const twilioFrom = process.env.TWILIO_WHATSAPP_FROM;

  let provider = "simulated";
  let status = "simulated";
  let providerMessageId: string | null = null;
  let errorMessage: string | null = null;

  if (metaToken && metaPhoneId && normalizedPhone) {
    provider = "meta_whatsapp";
    try {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${metaPhoneId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${metaToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: normalizedPhone,
            type: "text",
            text: { body: params.body },
          }),
          signal: AbortSignal.timeout(10_000),
        },
      );
      const json = (await res.json().catch(() => ({}))) as {
        messages?: Array<{ id?: string }>;
        error?: { message?: string };
      };
      if (res.ok) {
        status = "sent";
        providerMessageId = json.messages?.[0]?.id ?? null;
      } else {
        status = "failed";
        errorMessage = json.error?.message ?? `HTTP ${res.status}`;
      }
    } catch (err: unknown) {
      status = "failed";
      errorMessage =
        err instanceof Error ? err.message : "WhatsApp dispatch failed";
    }
  } else if (twilioSid && twilioAuth && twilioFrom && normalizedPhone) {
    provider = "twilio_whatsapp";
    try {
      const auth = Buffer.from(`${twilioSid}:${twilioAuth}`).toString("base64");
      const form = new URLSearchParams({
        From: twilioFrom.startsWith("whatsapp:")
          ? twilioFrom
          : `whatsapp:${twilioFrom}`,
        To: `whatsapp:+${normalizedPhone}`,
        Body: params.body,
      });
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: form.toString(),
          signal: AbortSignal.timeout(10_000),
        },
      );
      const json = (await res.json().catch(() => ({}))) as {
        sid?: string;
        message?: string;
      };
      if (res.ok) {
        status = "sent";
        providerMessageId = json.sid ?? null;
      } else {
        status = "failed";
        errorMessage = json.message ?? `HTTP ${res.status}`;
      }
    } catch (err: unknown) {
      status = "failed";
      errorMessage =
        err instanceof Error ? err.message : "Twilio WhatsApp dispatch failed";
    }
  }

  try {
    const [log] = await db
      .insert(deliveryLogsTable)
      .values({
        channel: "whatsapp",
        recipient: recipientDisplay,
        userId: params.userId ?? null,
        template: params.template,
        subject: null,
        body: params.body,
        provider,
        status,
        providerMessageId,
        errorMessage,
      })
      .returning();
    return log ?? null;
  } catch {
    return null;
  }
}

import { useState } from "react";
import { Award, Printer, Download, Copy, Check } from "lucide-react";
import { formatArabicDate } from "@/lib/apiHelpers";
import AkfeenLogo from "@/components/AkfeenLogo";

export interface CertificateDisplayData {
  verificationCode: string;
  studentName: string;
  teacherName?: string | null;
  category: string;
  title: string;
  description?: string | null;
  grade: string;
  issuedAt: string;
  academyName?: string;
}

const categoryLabels: Record<string, string> = {
  hifz: "حفظ القرآن الكريم",
  tajweed: "أحكام التجويد",
  khatmah: "إجازة وختمة",
  juz: "إتمام جزء",
  reading: "تعلم القراءة",
  islamic: "الدراسات الإسلامية",
};

export async function downloadCertificatePng(
  cert: CertificateDisplayData,
): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const w = 1600;
  const h = 1130;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Dark forest background
  ctx.fillStyle = "#0B1F14";
  ctx.fillRect(0, 0, w, h);

  // Subtle radial glow
  const grad = ctx.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, 760);
  grad.addColorStop(0, "rgba(201,168,76,0.14)");
  grad.addColorStop(1, "rgba(11,31,20,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Double gold frame
  ctx.strokeStyle = "#C9A84C";
  ctx.lineWidth = 8;
  ctx.strokeRect(44, 44, w - 88, h - 88);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(66, 66, w - 132, h - 132);

  // Corner diamonds
  const drawDiamond = (cx: number, cy: number, r: number) => {
    ctx.fillStyle = "#C9A84C";
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.fill();
  };
  drawDiamond(66, 66, 12);
  drawDiamond(w - 66, 66, 12);
  drawDiamond(66, h - 66, 12);
  drawDiamond(w - 66, h - 66, 12);

  ctx.direction = "rtl";
  ctx.textAlign = "center";

  // Bismillah
  ctx.fillStyle = "#C9A84C";
  ctx.font = '600 32px "Noto Naskh Arabic", Cairo, serif';
  ctx.fillText("بسم الله الرحمن الرحيم", w / 2, 165);

  // Academy Name
  ctx.fillStyle = "#F0E6D3";
  ctx.font = '800 38px Cairo, Arial, sans-serif';
  ctx.fillText(cert.academyName || "أكاديمية عاكفين للقرآن الكريم", w / 2, 235);

  // Title ribbon
  ctx.fillStyle = "#C9A84C";
  ctx.font = '700 58px "Noto Naskh Arabic", Cairo, serif';
  ctx.fillText("شهادة تقدير وإتمام", w / 2, 330);

  // Divider
  ctx.strokeStyle = "rgba(201,168,76,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 220, 365);
  ctx.lineTo(w / 2 + 220, 365);
  ctx.stroke();

  // Intro line
  ctx.fillStyle = "#C8B89A";
  ctx.font = '500 30px Cairo, Arial, sans-serif';
  ctx.fillText("تشهد إدارة الأكاديمية بأن الطالب / الطالبة", w / 2, 435);

  // Student Name
  ctx.fillStyle = "#F0E6D3";
  ctx.font = '700 68px "Noto Naskh Arabic", Cairo, serif';
  ctx.fillText(cert.studentName, w / 2, 535);

  // Achievement title
  ctx.fillStyle = "#C9A84C";
  ctx.font = '700 38px Cairo, Arial, sans-serif';
  ctx.fillText(`قد أتمّ بنجاح: ${cert.title}`, w / 2, 625);

  // Category & description
  const catLabel = categoryLabels[cert.category] ?? cert.category;
  ctx.fillStyle = "#C8B89A";
  ctx.font = '500 26px Cairo, Arial, sans-serif';
  ctx.fillText(
    cert.description ? cert.description : `في مسار ${catLabel}`,
    w / 2,
    685,
  );

  // Grade badge
  ctx.fillStyle = "rgba(201,168,76,0.18)";
  ctx.strokeStyle = "#C9A84C";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(w / 2 - 170, 730, 340, 68, 34);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#E2C06E";
  ctx.font = '800 30px Cairo, Arial, sans-serif';
  ctx.fillText(`التقدير: ${cert.grade}`, w / 2, 775);

  // Footer signatures
  ctx.fillStyle = "#C8B89A";
  ctx.font = '600 24px Cairo, Arial, sans-serif';
  ctx.fillText("تاريخ الإصدار", w - 310, 900);
  ctx.fillText("المعلم المشرف", 310, 900);

  ctx.fillStyle = "#F0E6D3";
  ctx.font = '700 26px Cairo, Arial, sans-serif';
  ctx.fillText(formatArabicDate(cert.issuedAt), w - 310, 945);
  ctx.fillText(cert.teacherName || "إدارة الأكاديمية", 310, 945);

  // Seal circle center
  ctx.beginPath();
  ctx.arc(w / 2, 920, 56, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(201,168,76,0.15)";
  ctx.fill();
  ctx.strokeStyle = "#C9A84C";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#C9A84C";
  ctx.font = '800 22px "Noto Naskh Arabic", Cairo, serif';
  ctx.fillText("معتمد", w / 2, 928);

  // Verification code
  ctx.direction = "ltr";
  ctx.fillStyle = "rgba(200,184,154,0.8)";
  ctx.font = '600 22px monospace';
  ctx.fillText(`Verification Code: ${cert.verificationCode}`, w / 2, 1030);

  const link = document.createElement("a");
  link.download = `certificate-${cert.verificationCode}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export default function CertificateCard({
  cert,
}: {
  cert: CertificateDisplayData;
}) {
  const [copied, setCopied] = useState(false);
  const verifyUrl = `${window.location.origin}/verify/${cert.verificationCode}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = verifyUrl;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className="space-y-4">
      <div
        className="print-certificate-sheet relative bg-[#0B1F14] text-[#F0E6D3] rounded-2xl p-5 sm:p-10 border-4 border-[#C9A84C] shadow-2xl overflow-hidden text-center"
        dir="rtl"
      >
        <div className="absolute inset-2 sm:inset-3 border border-[#C9A84C]/60 rounded-xl pointer-events-none" />
        <div className="absolute inset-0 geometric-pattern opacity-20 pointer-events-none" />

        <div className="relative space-y-3.5 sm:space-y-4 py-3 sm:py-4">
          <AkfeenLogo variant="mark" size="md" className="mx-auto" />
          <p className="naskh text-[#C9A84C] text-base sm:text-xl">
            بسم الله الرحمن الرحيم
          </p>
          <p className="text-sm sm:text-base font-bold text-[#F0E6D3]/90">
            {cert.academyName || "أكاديمية عاكفين للقرآن الكريم"}
          </p>

          <div className="pt-1 sm:pt-2">
            <h2 className="naskh text-2xl sm:text-4xl font-bold text-[#C9A84C]">
              شهادة تقدير وإتمام
            </h2>
            <div className="w-32 sm:w-40 h-0.5 bg-gradient-to-r from-transparent via-[#C9A84C] to-transparent mx-auto mt-3" />
          </div>

          <p className="text-xs sm:text-sm text-[#C8B89A]">
            تشهد إدارة الأكاديمية بأن الطالب / الطالبة
          </p>

          <p className="naskh text-2xl sm:text-4xl font-bold text-[#F0E6D3] py-1 break-words">
            {cert.studentName}
          </p>

          <p className="text-sm sm:text-lg font-bold text-[#C9A84C] break-words">
            قد أتمّ بنجاح: {cert.title}
          </p>

          <p className="text-xs sm:text-sm text-[#C8B89A] max-w-xl mx-auto leading-relaxed">
            {cert.description ||
              `في مسار ${categoryLabels[cert.category] ?? cert.category}`}
          </p>

          <div className="inline-flex items-center gap-2 px-5 sm:px-6 py-2 rounded-full bg-[#C9A84C]/15 border border-[#C9A84C] text-[#E2C06E] font-bold text-xs sm:text-sm">
            <Award className="w-4 h-4 shrink-0" />
            التقدير: {cert.grade}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center pt-5 mt-4 border-t border-[#C9A84C]/20 text-xs">
            <div className="order-2 sm:order-1">
              <p className="text-[#C8B89A]/80 mb-1">تاريخ الإصدار</p>
              <p className="font-bold text-[#F0E6D3]">
                {formatArabicDate(cert.issuedAt)}
              </p>
            </div>
            <div className="order-1 sm:order-2 flex justify-center">
              <div className="w-16 h-16 rounded-full bg-[#C9A84C]/15 border-2 border-[#C9A84C] flex items-center justify-center shrink-0">
                <span className="naskh text-[#C9A84C] font-bold text-xs">
                  شهادة معتمدة
                </span>
              </div>
            </div>
            <div className="order-3">
              <p className="text-[#C8B89A]/80 mb-1">المعلم المشرف</p>
              <p className="font-bold text-[#F0E6D3] break-words">
                {cert.teacherName || "إدارة الأكاديمية"}
              </p>
            </div>
          </div>

          <div className="pt-2 text-xs text-[#C8B89A]/80 flex flex-wrap items-center justify-center gap-2">
            <span>رمز التحقق الرسمي:</span>
            <span dir="ltr" className="font-mono font-bold text-[#C9A84C] break-all">
              {cert.verificationCode}
            </span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-2 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl btn-gold text-xs sm:text-sm font-bold"
        >
          <Printer className="w-4 h-4" /> طباعة / حفظ PDF
        </button>
        <button
          type="button"
          onClick={() => void downloadCertificatePng(cert)}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl btn-outline-gold text-xs sm:text-sm font-bold"
        >
          <Download className="w-4 h-4" /> تحميل صورة PNG
        </button>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#162F20] border border-[#C9A84C]/25 text-[#C8B89A] hover:text-[#C9A84C] text-xs sm:text-sm font-bold"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5" /> تم نسخ الرابط
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" /> نسخ رابط التحقق
            </>
          )}
        </button>
      </div>
    </div>
  );
}

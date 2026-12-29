import { useEffect, useState } from "react";
import { useRoute, useLocation } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CertificateCard from "@/components/CertificateCard";
import { ShieldCheck, Search, AlertTriangle } from "lucide-react";
import {
  useVerifyPublicCertificate,
  getVerifyPublicCertificateQueryKey,
} from "@workspace/api-client-react";

export default function VerifyCertificatePage() {
  const [, params] = useRoute("/verify/:code");
  const [, navigate] = useLocation();
  const routeCode = (params?.code ?? "").trim().toUpperCase();

  const [inputCode, setInputCode] = useState(routeCode);
  const [activeCode, setActiveCode] = useState(routeCode);
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    setInputCode(routeCode);
    setActiveCode(routeCode);
    setValidationError("");
  }, [routeCode]);

  const { data, isLoading, isError } = useVerifyPublicCertificate(activeCode, {
    query: {
      queryKey: getVerifyPublicCertificateQueryKey(activeCode),
      enabled: activeCode.length >= 4,
      retry: false,
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inputCode.trim().toUpperCase();
    if (cleaned.length < 4) {
      setValidationError("يرجى إدخال رمز تحقق مكوّن من 4 أحرف على الأقل.");
      return;
    }
    setValidationError("");
    setActiveCode(cleaned);
    navigate(`/verify/${encodeURIComponent(cleaned)}`);
  };

  const cert = data?.certificate;

  return (
    <div className="min-h-screen bg-[#0B1F14] flex flex-col" dir="rtl">
      <div className="print:hidden">
        <Navbar />
      </div>

      <main className="flex-1 pt-28 pb-20 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto w-full space-y-8">
        <div className="text-center space-y-3 print:hidden">
          <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest">
            التحقق الرسمي
          </p>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#F0E6D3]">
            التحقق من <span className="text-[#C9A84C]">الشهادات المعتمدة</span>
          </h1>
          <p className="text-[#C8B89A] text-sm max-w-xl mx-auto leading-relaxed">
            أدخل رمز التحقق المطبوع أسفل الشهادة (مثال:{" "}
            <bdi dir="ltr" className="inline-block whitespace-nowrap font-mono text-[#E2C06E]">
              AKF-2026-XXXXXX
            </bdi>
            ) للتحقق من صحتها وعرض النسخة الرسمية القابلة للطباعة.
          </p>

          <form
            onSubmit={handleSubmit}
            className="max-w-md mx-auto flex flex-col sm:flex-row gap-2 pt-3"
          >
            <label htmlFor="verify-code-input" className="sr-only">
              رمز التحقق من الشهادة
            </label>
            <input
              id="verify-code-input"
              type="text"
              dir="ltr"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              placeholder="AKF-2026-XXXXXX"
              className="flex-1 min-w-0 bg-[#162F20] border border-[#C9A84C]/25 rounded-xl px-4 py-3 text-base sm:text-sm font-mono text-[#F0E6D3] placeholder-[#C8B89A]/55 focus:outline-none focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/25"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-5 py-3 rounded-xl btn-gold text-sm font-bold shrink-0"
            >
              <Search className="w-4 h-4" /> تحقق
            </button>
          </form>

          {validationError && (
            <p role="alert" className="text-red-400 text-xs pt-1">
              {validationError}
            </p>
          )}
        </div>

        {activeCode && activeCode.length >= 4 && isLoading && (
          <div className="h-80 rounded-2xl bg-[#162F20]/70 border border-[#C9A84C]/15 animate-pulse" />
        )}

        {activeCode && activeCode.length >= 4 && !isLoading && (isError || !cert) && (
          <div className="max-w-md mx-auto bg-[#162F20] border border-red-500/25 rounded-2xl p-6 sm:p-8 text-center space-y-3">
            <AlertTriangle className="w-10 h-10 text-red-400 mx-auto" />
            <h2 className="text-[#F0E6D3] font-bold text-lg">
              لم يتم العثور على شهادة
            </h2>
            <p className="text-[#C8B89A] text-sm">
              تأكد من كتابة رمز التحقق بشكل صحيح:
              <bdi dir="ltr" className="block font-mono text-[#C9A84C] mt-1.5 break-all">
                {activeCode}
              </bdi>
            </p>
          </div>
        )}

        {cert && (
          <div className="space-y-4">
            <div className="flex items-center justify-center gap-2 text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-xl py-2.5 px-4 max-w-md mx-auto text-sm font-bold print:hidden">
              <ShieldCheck className="w-5 h-5" />
              شهادة رسمية موثّقة ومعتمدة
            </div>
            <CertificateCard cert={cert} />
          </div>
        )}
      </main>

      <div className="print:hidden">
        <Footer />
      </div>
    </div>
  );
}

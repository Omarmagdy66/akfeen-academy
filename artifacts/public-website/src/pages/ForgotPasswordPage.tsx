import { useState } from "react";
import { Link } from "wouter";
import { ArrowRight, CheckCircle, Mail } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import AkfeenLogo from "@/components/AkfeenLogo";

export default function ForgotPasswordPage() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await forgotPassword(email);
      setDone(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "حدث خطأ، حاول مجدداً");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1F14] flex geometric-pattern" dir="rtl">
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#0D2317] to-[#0B1F14] relative overflow-hidden items-center justify-center p-16">
        <div className="absolute inset-0 geometric-pattern opacity-40" />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-[#C9A84C]/5 blur-3xl" />
        <div className="relative text-center">
          <Link href="/" className="inline-flex hover:opacity-95 transition-opacity">
            <AkfeenLogo variant="stacked" size="xl" subtitle="استعادة الوصول إلى حسابك" />
          </Link>
        </div>
      </div>

      <div className="w-full lg:w-1/2 flex items-center justify-center p-5 sm:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden text-center mb-6">
            <Link href="/" className="inline-flex">
              <AkfeenLogo variant="stacked" size="md" subtitle="" />
            </Link>
          </div>

          {done ? (
            <div className="text-center py-8">
              <div className="w-20 h-20 rounded-full bg-[#C9A84C]/10 border-2 border-[#C9A84C]/40 flex items-center justify-center mx-auto mb-6">
                <CheckCircle className="w-10 h-10 text-[#C9A84C]" />
              </div>
              <h2 className="text-2xl font-bold text-[#F0E6D3] mb-3">تم الإرسال!</h2>
              <p className="text-[#C8B89A] mb-8 leading-relaxed">
                إذا كان البريد الإلكتروني مسجّلاً، ستصلك رسالة بتعليمات إعادة تعيين كلمة المرور.
              </p>
              <Link href="/login">
                <span className="inline-flex items-center gap-2 min-h-[44px] px-6 py-3 rounded-xl btn-gold text-sm font-bold cursor-pointer">
                  <ArrowRight className="w-4 h-4" /> العودة لتسجيل الدخول
                </span>
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-8 text-center lg:text-right">
                <h1 className="text-2xl sm:text-3xl font-bold text-[#F0E6D3] mb-2">نسيت كلمة المرور؟</h1>
                <p className="text-[#C8B89A]">أدخل بريدك الإلكتروني وسنرسل لك رابط الاستعادة</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5" data-testid="forgot-password-form">
                <div>
                  <label htmlFor="forgot-email" className="block text-[#C8B89A] text-sm font-medium mb-2">البريد الإلكتروني</label>
                  <div className="relative">
                    <input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-4 py-3.5 pr-12 rounded-xl bg-[#162F20] border border-[#C9A84C]/25 text-[#F0E6D3] placeholder-[#C8B89A]/55 focus:outline-none focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/25 text-base sm:text-sm text-right transition-colors"
                      placeholder="example@email.com"
                      data-testid="input-forgot-email"
                      dir="ltr"
                    />
                    <Mail className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#C9A84C]/70" />
                  </div>
                </div>

                {error && (
                  <div role="alert" className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] flex items-center justify-center gap-3 px-6 py-3.5 rounded-xl btn-gold text-base font-bold disabled:opacity-70"
                  data-testid="button-forgot-submit"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-[#0B1F14]/30 border-t-[#0B1F14] rounded-full animate-spin" />
                  ) : "إرسال رابط الاستعادة"}
                </button>
              </form>

              <div className="mt-6 text-center">
                <Link href="/login" className="inline-flex items-center gap-2 py-2 text-[#C8B89A]/80 hover:text-[#C9A84C] text-sm transition-colors" data-testid="link-back-to-login">
                  <ArrowRight className="w-4 h-4" />
                  العودة لتسجيل الدخول
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

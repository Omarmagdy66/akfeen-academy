import { useEffect, useState } from "react";
import { Link, useSearch } from "wouter";
import { Eye, EyeOff, CheckCircle, ArrowRight, AlertTriangle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import AkfeenLogo from "@/components/AkfeenLogo";

export default function ResetPasswordPage() {
  const { resetPassword } = useAuth();
  const search = useSearch();
  const [token] = useState(() => new URLSearchParams(search).get("token") ?? "");

  useEffect(() => {
    if (window.location.search.includes("token=")) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
      return;
    }
    if (password !== confirm) {
      setError("كلمتا المرور غير متطابقتين");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await resetPassword(token, password);
      setDone(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "حدث خطأ، حاول مجدداً");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-[#0B1F14] flex items-center justify-center p-4 geometric-pattern" dir="rtl">
        <div className="max-w-md w-full bg-[#162F20] border border-[#C9A84C]/25 rounded-3xl p-6 sm:p-10 text-center space-y-5 shadow-2xl">
          <Link href="/" className="inline-flex">
            <AkfeenLogo variant="stacked" size="md" subtitle="" />
          </Link>
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7 text-amber-400" />
          </div>
          <h1 className="text-[#F0E6D3] text-xl sm:text-2xl font-bold">رابط غير صالح</h1>
          <p className="text-[#C8B89A] text-sm leading-relaxed">
            رابط إعادة تعيين كلمة المرور غير مكتمل أو انتهت صلاحيته. يمكنك طلب رابط جديد.
          </p>
          <div className="flex flex-col gap-3 pt-2">
            <Link
              href="/forgot-password"
              className="w-full min-h-[44px] inline-flex items-center justify-center px-6 py-3 rounded-xl btn-gold text-sm font-bold"
            >
              طلب رابط جديد
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 py-2 text-[#C8B89A]/85 hover:text-[#C9A84C] text-sm transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
              العودة لتسجيل الدخول
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1F14] flex geometric-pattern" dir="rtl">
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#0D2317] to-[#0B1F14] relative overflow-hidden items-center justify-center p-16">
        <div className="absolute inset-0 geometric-pattern opacity-40" />
        <div className="relative text-center">
          <Link href="/" className="inline-flex hover:opacity-95 transition-opacity">
            <AkfeenLogo variant="stacked" size="xl" subtitle="تعيين كلمة مرور جديدة" />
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
              <h2 className="text-2xl font-bold text-[#F0E6D3] mb-3">تم تغيير كلمة المرور!</h2>
              <p className="text-[#C8B89A] mb-8">يمكنك الآن تسجيل الدخول بكلمة مرورك الجديدة.</p>
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-xl btn-gold text-sm font-bold"
              >
                تسجيل الدخول
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-8 text-center lg:text-right">
                <h1 className="text-2xl sm:text-3xl font-bold text-[#F0E6D3] mb-2">كلمة مرور جديدة</h1>
                <p className="text-[#C8B89A]">أدخل كلمة مرور قوية لحماية حسابك</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5" data-testid="reset-password-form">
                <div>
                  <label htmlFor="reset-new-password" className="block text-[#C8B89A] text-sm font-medium mb-2">كلمة المرور الجديدة</label>
                  <div className="relative">
                    <input
                      id="reset-new-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-4 pr-12 py-3.5 rounded-xl bg-[#162F20] border border-[#C9A84C]/25 text-[#F0E6D3] placeholder-[#C8B89A]/55 focus:outline-none focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/25 text-base sm:text-sm text-right transition-colors"
                      placeholder="••••••••"
                      dir="ltr"
                      data-testid="input-new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2.5 rounded-lg text-[#C8B89A]/75 hover:text-[#C9A84C]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-xs text-[#C8B89A]/70 mt-1">8 أحرف على الأقل</p>
                </div>

                <div>
                  <label htmlFor="reset-confirm-password" className="block text-[#C8B89A] text-sm font-medium mb-2">تأكيد كلمة المرور</label>
                  <input
                    id="reset-confirm-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    className="w-full px-4 py-3.5 rounded-xl bg-[#162F20] border border-[#C9A84C]/25 text-[#F0E6D3] placeholder-[#C8B89A]/55 focus:outline-none focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/25 text-base sm:text-sm text-right transition-colors"
                    placeholder="••••••••"
                    dir="ltr"
                    data-testid="input-confirm-password"
                  />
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
                  data-testid="button-reset-submit"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-[#0B1F14]/30 border-t-[#0B1F14] rounded-full animate-spin" />
                  ) : "حفظ كلمة المرور الجديدة"}
                </button>
              </form>

              <div className="mt-6 text-center">
                <Link href="/login" className="inline-flex items-center gap-2 py-2 text-[#C8B89A]/80 hover:text-[#C9A84C] text-sm transition-colors">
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

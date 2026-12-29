import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { useAuth, dashboardPathForRole } from "@/contexts/AuthContext";
import AkfeenLogo from "@/components/AkfeenLogo";

export default function LoginPage() {
  const { login, user, loading: authLoading } = useAuth();
  const [, navigate] = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && user) {
      navigate(dashboardPathForRole(user.role));
    }
  }, [authLoading, user, navigate]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0B1F14] flex items-center justify-center" dir="rtl">
        <div className="text-center">
          <AkfeenLogo variant="mark" size="lg" pulse className="mb-4" />
          <p className="text-[#C8B89A] text-sm">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  if (user) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(form.email, form.password);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "حدث خطأ، حاول مجدداً");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#0B1F14] flex geometric-pattern" dir="rtl">
      {/* Decorative Panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#0D2317] to-[#0B1F14] relative overflow-hidden items-center justify-center p-16">
        <div className="absolute inset-0 geometric-pattern opacity-40" />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-[#C9A84C]/5 blur-3xl" />
        <div className="relative text-center space-y-10">
          <Link href="/" className="inline-flex hover:opacity-95 transition-opacity">
            <AkfeenLogo variant="stacked" size="xl" subtitle="منصتك التعليمية القرآنية المتكاملة" />
          </Link>
          <div className="bg-[#162F20]/80 backdrop-blur-sm rounded-2xl p-8 border border-[#C9A84C]/20 max-w-sm mx-auto">
            <p className="naskh text-2xl text-[#C9A84C] leading-relaxed mb-3">
              ﴿ اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ ﴾
            </p>
            <p className="text-[#C8B89A]/80 text-sm">سورة العلق - آية 1</p>
          </div>
        </div>
      </div>

      {/* Form Panel */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-5 sm:p-12">
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <div className="lg:hidden text-center mb-6">
            <Link href="/" className="inline-flex">
              <AkfeenLogo variant="stacked" size="md" subtitle="" />
            </Link>
          </div>

          <div className="mb-8 text-center lg:text-right">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#F0E6D3] mb-2">أهلاً بعودتك</h1>
            <p className="text-[#C8B89A] text-sm sm:text-base">
              سجّل دخولك الموحّد للوصول إلى لوحة الطالب أو المعلم أو ولي الأمر أو الإدارة
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5" data-testid="login-form">
            <div>
              <label htmlFor="login-email" className="block text-[#C8B89A] text-sm font-medium mb-2">
                البريد الإلكتروني
              </label>
              <input
                id="login-email"
                type="email"
                name="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={handleChange}
                className="w-full px-4 py-3.5 rounded-xl bg-[#162F20] border border-[#C9A84C]/25 text-[#F0E6D3] placeholder-[#C8B89A]/55 focus:outline-none focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/25 text-base sm:text-sm text-right transition-colors"
                placeholder="example@email.com"
                data-testid="input-login-email"
                dir="ltr"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-[#C8B89A] text-sm font-medium mb-2">
                كلمة المرور
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  required
                  value={form.password}
                  onChange={handleChange}
                  className="w-full px-4 pr-12 py-3.5 rounded-xl bg-[#162F20] border border-[#C9A84C]/25 text-[#F0E6D3] placeholder-[#C8B89A]/55 focus:outline-none focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/25 text-base sm:text-sm text-right transition-colors"
                  placeholder="••••••••"
                  data-testid="input-login-password"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2.5 rounded-lg text-[#C8B89A]/75 hover:text-[#C9A84C] transition-colors"
                  data-testid="button-toggle-password"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end">
              <Link
                href="/forgot-password"
                className="py-2 text-[#C9A84C] text-sm hover:underline"
                data-testid="link-forgot-password"
              >
                نسيت كلمة المرور؟
              </Link>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm" data-testid="login-error">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] flex items-center justify-center gap-3 px-6 py-3.5 rounded-xl btn-gold text-base font-bold disabled:opacity-70 mt-2"
              data-testid="button-login-submit"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-[#0B1F14]/30 border-t-[#0B1F14] rounded-full animate-spin" />
              ) : (
                "تسجيل الدخول"
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-[#C8B89A] text-sm">
              ليس لديك حساب؟{" "}
              <Link href="/register" className="py-2 text-[#C9A84C] font-bold hover:underline" data-testid="link-to-register">
                سجّل الآن
              </Link>
            </p>
          </div>

          <div className="mt-4 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2 py-2.5 text-[#C8B89A]/85 hover:text-[#C9A84C] text-sm transition-colors"
              data-testid="link-back-home"
            >
              <ArrowRight className="w-4 h-4" />
              العودة للرئيسية
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

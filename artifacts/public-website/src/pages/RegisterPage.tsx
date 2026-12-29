import { useState, useEffect, useMemo } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { Eye, EyeOff, ArrowRight, CheckCircle, X } from "lucide-react";
import { useAuth, dashboardPathForRole, type RegisterData } from "@/contexts/AuthContext";
import AkfeenLogo from "@/components/AkfeenLogo";
import {
  useGetPublicPackages,
  useGetPublicTeachers,
  getGetPublicTeachersQueryKey,
} from "@workspace/api-client-react";

const programs = [
  "حفظ القرآن الكريم",
  "أحكام التجويد",
  "تعلم القراءة",
  "الدراسات الإسلامية",
  "لم أقرر بعد",
];

const programSlugMap: Record<string, string> = {
  hifz: "حفظ القرآن الكريم",
  tajweed: "أحكام التجويد",
  reading: "تعلم القراءة",
  islamic: "الدراسات الإسلامية",
};

const scheduleLabels: Record<string, string> = {
  morning: "صباحاً (6 ص - 12 م)",
  afternoon: "ظهراً (12 م - 5 م)",
  evening: "مساءً (5 م - 10 م)",
  flexible: "مرن — حسب التوفر",
};

const studentSteps = ["بياناتك الشخصية", "معلومات التعلم", "اختيار الباقة"];
const parentSteps = ["بيانات ولي الأمر"];

type PublicRoleKey = "student" | "parent";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const { register, user, loading: authLoading } = useAuth();
  const [, navigate] = useLocation();
  const search = useSearch();

  const urlParams = useMemo(() => new URLSearchParams(search), [search]);
  const initialTeacherId = useMemo(() => {
    const raw = urlParams.get("teacherId");
    const n = raw ? Number(raw) : NaN;
    return Number.isInteger(n) && n > 0 ? n : null;
  }, [urlParams]);

  const [selectedTeacherId, setSelectedTeacherId] = useState<number | null>(
    initialTeacherId,
  );
  const [step, setStep] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    role: "student" as PublicRoleKey,
    level: "",
    program: "",
    schedule: "",
    package: "",
  });

  const { data: pkgData, isLoading: pkgLoading } = useGetPublicPackages();
  const { data: teacherData } = useGetPublicTeachers({
    query: {
      queryKey: getGetPublicTeachersQueryKey(),
      enabled: selectedTeacherId !== null,
    },
  });

  const packages = pkgData?.packages ?? [];
  const selectedTeacher = useMemo(() => {
    if (selectedTeacherId === null) return null;
    return teacherData?.teachers.find((t) => t.id === selectedTeacherId) ?? null;
  }, [selectedTeacherId, teacherData]);

  useEffect(() => {
    const pkgParam = urlParams.get("package");
    const progParam = urlParams.get("program");
    setForm((prev) => ({
      ...prev,
      package: pkgParam && /^\d+$/.test(pkgParam) ? pkgParam : prev.package,
      program:
        progParam && programSlugMap[progParam]
          ? programSlugMap[progParam]
          : prev.program,
    }));
    if (initialTeacherId !== null) {
      setSelectedTeacherId(initialTeacherId);
    }
  }, [urlParams, initialTeacherId]);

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

  const activeSteps = form.role === "parent" ? parentSteps : studentSteps;
  const isLastStep = form.role === "parent" || step >= studentSteps.length - 1;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleRoleSwitch = (nextRole: PublicRoleKey) => {
    setError("");
    setForm((prev) => ({ ...prev, role: nextRole }));
    if (nextRole === "parent") setStep(0);
  };

  const validateStep0 = (): string | null => {
    if (form.name.trim().length < 2) {
      return "يرجى إدخال الاسم الكامل (حرفان على الأقل)";
    }
    if (!EMAIL_RE.test(form.email.trim())) {
      return "يرجى إدخال بريد إلكتروني صحيح";
    }
    if (form.password.length < 8) {
      return "كلمة المرور يجب أن تكون 8 أحرف على الأقل";
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (step === 0) {
      const validationError = validateStep0();
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    if (!isLastStep) {
      setStep((prev) => prev + 1);
      return;
    }

    setLoading(true);
    try {
      const noteParts: string[] = [];
      if (form.role === "student") {
        if (form.program) noteParts.push(`البرنامج المطلوب: ${form.program}`);
        if (form.schedule) {
          noteParts.push(
            `الوقت المفضل: ${scheduleLabels[form.schedule] ?? form.schedule}`,
          );
        }
      }
      const composedNotes = noteParts.join(" — ").slice(0, 500);

      const packageNum =
        form.role === "student" && form.package && /^\d+$/.test(form.package)
          ? Number(form.package)
          : undefined;

      const registerData: RegisterData = {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
        role: form.role,
        level:
          form.role === "student" && form.level ? form.level : undefined,
        packageId: packageNum,
        teacherId:
          form.role === "student" && selectedTeacherId !== null
            ? selectedTeacherId
            : undefined,
        notes: composedNotes || undefined,
      };
      await register(registerData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "حدث خطأ، حاول مجدداً");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1F14] flex geometric-pattern" dir="rtl">
      {/* Left Side */}
      <div className="hidden lg:flex lg:w-2/5 bg-gradient-to-br from-[#0D2317] to-[#0B1F14] relative overflow-hidden items-center justify-center p-16">
        <div className="absolute inset-0 geometric-pattern opacity-40" />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-[#C9A84C]/5 blur-3xl" />
        <div className="relative text-center">
          <Link href="/" className="inline-flex mb-8 hover:opacity-95 transition-opacity">
            <AkfeenLogo variant="stacked" size="xl" subtitle="ابدأ رحلتك مع القرآن الكريم اليوم" />
          </Link>
          <div className="space-y-4 text-right">
            {[
              "أول جلسة مجانية تماماً",
              "معلمون متخصصون ومعتمدون",
              "جدول مرن يناسبك",
              "شهادات معتمدة عند الإتمام",
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-[#C9A84C] shrink-0" />
                <span className="text-[#C8B89A] text-sm">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Side - Form */}
      <div className="w-full lg:w-3/5 flex items-center justify-center p-4 sm:p-8 lg:p-12">
        <div className="w-full max-w-lg">
          {/* Mobile Logo */}
          <div className="lg:hidden text-center mb-6">
            <Link href="/" className="inline-flex">
              <AkfeenLogo variant="stacked" size="md" subtitle="" />
            </Link>
          </div>

          <div className="mb-6 sm:mb-8 text-center lg:text-right">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#F0E6D3] mb-2">
              سجّل في عاكفين
            </h1>
            <p className="text-[#C8B89A] text-sm sm:text-base">
              أول جلسة مجانية — لا يُطلب بطاقة ائتمان
            </p>
          </div>

          {/* Selected teacher chip */}
          {form.role === "student" && selectedTeacher && (
            <div className="mb-5 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#C9A84C]/10 border border-[#C9A84C]/30 text-[#C9A84C] text-xs font-semibold">
              <span>المعلم المختار: {selectedTeacher.name}</span>
              <button
                type="button"
                aria-label="إزالة اختيار المعلم"
                onClick={() => setSelectedTeacherId(null)}
                className="p-1.5 -me-1 rounded-full hover:text-[#F0E6D3] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Step Indicator */}
          {activeSteps.length > 1 && (
            <div className="flex items-center gap-2 mb-6 sm:mb-8">
              {activeSteps.map((s, i) => (
                <div
                  key={i}
                  className={`flex items-center gap-2 ${
                    i < activeSteps.length - 1 ? "flex-1" : "shrink-0"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all shrink-0 ${
                      i < step
                        ? "bg-[#C9A84C] text-[#0B1F14]"
                        : i === step
                          ? "bg-[#C9A84C] text-[#0B1F14] ring-4 ring-[#C9A84C]/20"
                          : "bg-[#162F20] text-[#C8B89A] border border-[#C9A84C]/20"
                    }`}
                  >
                    {i < step ? <CheckCircle className="w-4 h-4" /> : i + 1}
                  </div>
                  <span
                    className={`text-xs hidden sm:block ${
                      i === step ? "text-[#C9A84C]" : "text-[#C8B89A]/50"
                    }`}
                  >
                    {s}
                  </span>
                  {i < activeSteps.length - 1 && (
                    <div
                      className={`h-px flex-1 mx-2 ${
                        i < step ? "bg-[#C9A84C]" : "bg-[#C9A84C]/15"
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="bg-[#162F20] rounded-2xl p-6 sm:p-8 border border-[#C9A84C]/20"
            data-testid="register-form"
          >
            {/* Step 0: Personal */}
            {step === 0 && (
              <div className="space-y-5">
                <h3 className="text-[#F0E6D3] font-bold text-lg mb-4">
                  {activeSteps[0]}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[#C8B89A] text-sm font-medium mb-2">
                      الاسم الكامل *
                    </label>
                    <input
                      type="text"
                      name="name"
                      required
                      minLength={2}
                      value={form.name}
                      onChange={handleChange}
                      className="w-full px-4 py-3 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/20 text-[#F0E6D3] placeholder-[#C8B89A]/40 focus:outline-none focus:border-[#C9A84C]/60 text-sm"
                      placeholder="الاسم الكامل"
                      data-testid="input-reg-name"
                    />
                  </div>
                  <div>
                    <label className="block text-[#C8B89A] text-sm font-medium mb-2">
                      رقم الجوال
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      value={form.phone}
                      onChange={handleChange}
                      className="w-full px-4 py-3 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/20 text-[#F0E6D3] placeholder-[#C8B89A]/40 focus:outline-none focus:border-[#C9A84C]/60 text-sm"
                      placeholder="+966 5x xxx xxxx"
                      data-testid="input-reg-phone"
                      dir="ltr"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[#C8B89A] text-sm font-medium mb-2">
                    البريد الإلكتروني *
                  </label>
                  <input
                    type="email"
                    name="email"
                    required
                    value={form.email}
                    onChange={handleChange}
                    className="w-full px-4 py-3 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/20 text-[#F0E6D3] placeholder-[#C8B89A]/40 focus:outline-none focus:border-[#C9A84C]/60 text-sm"
                    placeholder="example@email.com"
                    data-testid="input-reg-email"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label htmlFor="reg-password" className="block text-[#C8B89A] text-sm font-medium mb-2">
                    كلمة المرور *
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showPassword ? "text" : "password"}
                      name="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={form.password}
                      onChange={handleChange}
                      className="w-full px-4 pr-12 py-3 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/25 text-[#F0E6D3] placeholder-[#C8B89A]/55 focus:outline-none focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/25 text-base sm:text-sm text-right"
                      placeholder="••••••••"
                      data-testid="input-reg-password"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2.5 rounded-lg text-[#C8B89A]/75 hover:text-[#C9A84C]"
                      data-testid="button-reg-toggle-password"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-xs text-[#C8B89A]/75 mt-1">8 أحرف على الأقل</p>
                </div>
                <div>
                  <label className="block text-[#C8B89A] text-sm font-medium mb-2">
                    نوع الحساب
                  </label>
                  <div className="flex rounded-xl bg-[#0B1F14] border border-[#C9A84C]/20 p-1">
                    {(
                      [
                        { v: "student", l: "طالب" },
                        { v: "parent", l: "ولي أمر" },
                      ] as { v: PublicRoleKey; l: string }[]
                    ).map((r) => (
                      <button
                        key={r.v}
                        type="button"
                        onClick={() => handleRoleSwitch(r.v)}
                        className={`flex-1 min-h-[44px] py-2.5 rounded-lg text-sm font-semibold transition-all ${
                          form.role === r.v
                            ? "bg-[#C9A84C] text-[#0B1F14]"
                            : "text-[#C8B89A]"
                        }`}
                        data-testid={`button-reg-role-${r.v}`}
                      >
                        {r.l}
                      </button>
                    ))}
                  </div>
                  <p className="text-[#C8B89A]/60 text-xs mt-2.5">
                    هل ترغب في الانضمام كمعلم؟{" "}
                    <Link href="/contact?subject=teacher">
                      <span className="text-[#C9A84C] hover:underline cursor-pointer">
                        قدّم طلبك هنا
                      </span>
                    </Link>
                  </p>
                </div>
              </div>
            )}

            {/* Step 1: Learning (student only) */}
            {form.role === "student" && step === 1 && (
              <div className="space-y-5">
                <h3 className="text-[#F0E6D3] font-bold text-lg mb-4">
                  {studentSteps[1]}
                </h3>
                <div>
                  <label className="block text-[#C8B89A] text-sm font-medium mb-2">
                    مستواك الحالي
                  </label>
                  <select
                    name="level"
                    value={form.level}
                    onChange={handleChange}
                    className="w-full px-4 py-3 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/20 text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/60 text-sm"
                    data-testid="select-level"
                  >
                    <option value="">اختر مستواك</option>
                    <option value="مبتدئ">مبتدئ — لا أستطيع القراءة</option>
                    <option value="أساسي">أساسي — أقرأ لكن بصعوبة</option>
                    <option value="متوسط">متوسط — أقرأ بشكل جيد</option>
                    <option value="متقدم">متقدم — أريد الحفظ والتجويد</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#C8B89A] text-sm font-medium mb-3">
                    البرنامج الذي يهمك
                  </label>
                  <div className="space-y-2">
                    {programs.map((p) => (
                      <label
                        key={p}
                        className="flex items-center gap-3 cursor-pointer p-3 rounded-lg hover:bg-[#C9A84C]/5 transition-colors"
                      >
                        <input
                          type="radio"
                          name="program"
                          value={p}
                          checked={form.program === p}
                          onChange={handleChange}
                          className="accent-[#C9A84C]"
                          data-testid={`radio-program-${p}`}
                        />
                        <span className="text-[#C8B89A] text-sm">{p}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[#C8B89A] text-sm font-medium mb-2">
                    الوقت المفضل للجلسات
                  </label>
                  <select
                    name="schedule"
                    value={form.schedule}
                    onChange={handleChange}
                    className="w-full px-4 py-3 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/20 text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/60 text-sm"
                    data-testid="select-schedule"
                  >
                    <option value="">اختر الوقت المناسب</option>
                    <option value="morning">صباحاً (6 ص - 12 م)</option>
                    <option value="afternoon">ظهراً (12 م - 5 م)</option>
                    <option value="evening">مساءً (5 م - 10 م)</option>
                    <option value="flexible">مرن — حسب التوفر</option>
                  </select>
                </div>
              </div>
            )}

            {/* Step 2: Package (student only) */}
            {form.role === "student" && step === 2 && (
              <div className="space-y-4">
                <h3 className="text-[#F0E6D3] font-bold text-lg mb-4">
                  {studentSteps[2]}
                </h3>

                <label
                  className={`flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all ${
                    form.package === ""
                      ? "border-[#C9A84C] bg-[#C9A84C]/10"
                      : "border-[#C9A84C]/15 hover:border-[#C9A84C]/40"
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <input
                      type="radio"
                      name="package"
                      value=""
                      checked={form.package === ""}
                      onChange={handleChange}
                      className="accent-[#C9A84C]"
                      data-testid="radio-pkg-trial"
                    />
                    <div>
                      <span className="text-[#F0E6D3] font-bold text-sm block">
                        التجربة المجانية
                      </span>
                      <p className="text-[#C8B89A] text-xs">
                        اختيار الباقة لاحقاً بعد الجلسة التجريبية
                      </p>
                    </div>
                  </div>
                  <div className="text-left">
                    <span className="text-[#C9A84C] font-black text-base">
                      مجاناً
                    </span>
                  </div>
                </label>

                {pkgLoading ? (
                  <div className="space-y-3">
                    {[1, 2].map((i) => (
                      <div
                        key={i}
                        className="h-16 rounded-xl bg-[#0B1F14]/70 border border-[#C9A84C]/10 animate-pulse"
                      />
                    ))}
                  </div>
                ) : (
                  packages.map((pkg) => {
                    const price = Number(pkg.priceMonthly) || 0;
                    const valueStr = String(pkg.id);
                    return (
                      <label
                        key={pkg.id}
                        className={`flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all ${
                          form.package === valueStr
                            ? "border-[#C9A84C] bg-[#C9A84C]/10"
                            : "border-[#C9A84C]/15 hover:border-[#C9A84C]/40"
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <input
                            type="radio"
                            name="package"
                            value={valueStr}
                            checked={form.package === valueStr}
                            onChange={handleChange}
                            className="accent-[#C9A84C]"
                            data-testid={`radio-pkg-${pkg.id}`}
                          />
                          <div>
                            <span className="text-[#F0E6D3] font-bold text-sm block">
                              {pkg.name}
                            </span>
                            <p className="text-[#C8B89A] text-xs">
                              {pkg.sessionsPerWeek} جلسات/أسبوع •{" "}
                              {pkg.sessionDurationMinutes} دقيقة
                            </p>
                          </div>
                        </div>
                        <div className="text-left shrink-0">
                          <span className="text-[#C9A84C] font-black text-lg">
                            {price === 0 ? "مجاناً" : `${price} ر.س`}
                          </span>
                          {price > 0 && (
                            <span className="text-[#C8B89A] text-xs block">
                              شهرياً
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            )}

            {/* Error banner shown on EVERY step */}
            {error && (
              <div
                className="mt-5 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm"
                data-testid="register-error"
              >
                {error}
              </div>
            )}

            {/* Navigation */}
            <div className="flex items-center gap-4 mt-8">
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setStep((prev) => prev - 1);
                  }}
                  className="px-6 py-3 rounded-xl btn-outline-gold text-sm font-bold"
                  data-testid="button-reg-back"
                >
                  السابق
                </button>
              )}
              <button
                type="submit"
                disabled={loading}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl btn-gold text-base font-bold disabled:opacity-70"
                data-testid="button-reg-next"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-[#0B1F14]/30 border-t-[#0B1F14] rounded-full animate-spin" />
                ) : form.role === "parent" ? (
                  "إنشاء الحساب"
                ) : !isLastStep ? (
                  "التالي"
                ) : (
                  "إنهاء التسجيل"
                )}
              </button>
            </div>
          </form>

          <p className="mt-4 text-center text-[#C8B89A]/60 text-xs">
            بإنشاء الحساب فإنك توافق على{" "}
            <Link href="/terms">
              <span className="text-[#C9A84C] hover:underline cursor-pointer">
                الشروط والأحكام
              </span>
            </Link>{" "}
            و
            <Link href="/privacy">
              <span className="text-[#C9A84C] hover:underline cursor-pointer">
                سياسة الخصوصية
              </span>
            </Link>
            .
          </p>

          <div className="mt-4 text-center">
            <p className="text-[#C8B89A] text-sm">
              لديك حساب؟{" "}
              <Link href="/login" data-testid="link-to-login">
                <span className="text-[#C9A84C] font-bold hover:underline cursor-pointer">
                  تسجيل الدخول
                </span>
              </Link>
            </p>
          </div>
          <div className="mt-3 text-center">
            <Link href="/" className="inline-flex items-center gap-2 py-2 text-[#C8B89A]/85 hover:text-[#C9A84C] text-sm transition-colors" data-testid="link-reg-back-home">
              <ArrowRight className="w-4 h-4" />
              العودة للرئيسية
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

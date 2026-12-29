import { useEffect, useState } from "react";
import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AnimatedSection from "@/components/AnimatedSection";
import {
  BookOpen,
  Users,
  Star,
  Award,
  ChevronLeft,
  Play,
  CheckCircle,
  ArrowLeft,
  BookMarked,
  GraduationCap,
  Heart,
  Globe,
  Calendar,
  ClipboardCheck,
  ShieldCheck,
  Smartphone,
  Download,
  Video,
  BellRing,
  Mic,
} from "lucide-react";
import { useGetPublicStats } from "@workspace/api-client-react";

const programs = [
  {
    icon: BookOpen,
    title: "حفظ القرآن الكريم",
    desc: "برنامج متكامل لحفظ القرآن الكريم كاملاً مع التثبيت والمراجعة المستمرة",
    color: "from-[#C9A84C] to-[#E2C06E]",
    bg: "bg-[#C9A84C]/10",
  },
  {
    icon: BookMarked,
    title: "أحكام التجويد",
    desc: "تعلم أحكام التجويد والتلاوة الصحيحة مع أمهر المعلمين المتخصصين",
    color: "from-emerald-400 to-emerald-600",
    bg: "bg-emerald-500/10",
  },
  {
    icon: Globe,
    title: "تعلم القراءة",
    desc: "مناهج مبتكرة لتعليم القراءة من الصفر حتى الإتقان لجميع الأعمار",
    color: "from-blue-400 to-blue-600",
    bg: "bg-blue-500/10",
  },
  {
    icon: Heart,
    title: "الدراسات الإسلامية",
    desc: "محتوى إسلامي شامل يشمل السيرة النبوية والفقه وأصول الدين",
    color: "from-purple-400 to-purple-600",
    bg: "bg-purple-500/10",
  },
];

const testimonials = [
  {
    name: "أم محمد الأحمدي",
    role: "ولية أمر طالب",
    text: "أكاديمية عاكفين غيّرت حياة ابني. حفظ نصف القرآن في سنة واحدة مع شيخ رائع ومنهج متميز.",
    rating: 5,
  },
  {
    name: "خالد العمري",
    role: "طالب جامعي — أحكام التجويد",
    text: "أفضل منصة تعليمية قرآنية تعاملت معها. المعلمون متخصصون والجدول مرن جداً.",
    rating: 5,
  },
  {
    name: "فاطمة العلي",
    role: "طالبة — حفظ القرآن",
    text: "تعلمت التجويد من الصفر في أقل من 6 أشهر. المناهج ممتازة والمعلمات متفانيات.",
    rating: 5,
  },
];

const features = [
  "جلسات مباشرة مع معلمين معتمدين",
  "جدول مرن يناسب أوقاتك",
  "متابعة مستمرة وتقارير دورية",
  "شهادات معتمدة عند الإتمام",
  "منهج متكامل للجميع",
  "دعم فني متواصل",
];

const highlights = [
  {
    icon: Calendar,
    title: "جلسات فردية مباشرة",
    desc: "تفاعل مباشر مع المعلم في مواعيد مرنة تناسب جدولك اليومي",
  },
  {
    icon: BookOpen,
    title: "خطة حفظ ومراجعة مخصصة",
    desc: "تتبّع دقيق للأجزاء والسور المحفوظة مع مراجعة منظمة مستمرة",
  },
  {
    icon: ClipboardCheck,
    title: "تقييمات وتقارير دورية",
    desc: "درجات مفصلة في التجويد والحفظ والانتباه بعد كل جلسة",
  },
  {
    icon: ShieldCheck,
    title: "متابعة مستمرة لأولياء الأمور",
    desc: "لوحة خاصة لولي الأمر للاطلاع على الحضور والواجبات وتقدم الأبناء",
  },
];

export default function HomePage() {
  const { data: statsData, isLoading: statsLoading, isError: statsError } = useGetPublicStats();
  const [appInfo, setAppInfo] = useState<{
    version: string;
    sizeLabel: string | null;
    available: boolean;
    downloadUrl: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/public/app-info")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { app?: { version: string; sizeLabel: string | null; available: boolean; downloadUrl: string } } | null) => {
        if (d?.app) setAppInfo(d.app);
      })
      .catch(() => {});
  }, []);

  const stats = [
    {
      value: statsLoading ? "..." : statsError ? "—" : String(statsData?.stats?.totalStudents ?? 0),
      label: "طالب مسجل",
      icon: Users,
    },
    {
      value: statsLoading ? "..." : statsError ? "—" : String(statsData?.stats?.totalTeachers ?? 0),
      label: "معلم معتمد",
      icon: GraduationCap,
    },
    {
      value: statsLoading ? "..." : statsError ? "—" : String(statsData?.stats?.completedSessions ?? 0),
      label: "جلسة تعليمية",
      icon: Award,
    },
    {
      value: statsLoading
        ? "..."
        : statsError
          ? "—"
          : Number(statsData?.stats?.averageRating ?? 4.9).toFixed(1),
      label: "تقييم المعلمين",
      icon: Star,
    },
  ];

  return (
    <div className="min-h-screen bg-[#0B1F14]" dir="rtl">
      <Navbar />

      {/* Hero Section */}
      <section className="relative min-h-[100dvh] flex items-center justify-center overflow-hidden geometric-pattern">
        {/* Background gradient */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B1F14] via-[#0D2317] to-[#0B1F14]" />
        {/* Gold radial glow */}
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[360px] sm:w-[600px] h-[360px] sm:h-[600px] rounded-full bg-[#C9A84C]/5 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center pt-28 pb-16 sm:py-32">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#C9A84C]/10 border border-[#C9A84C]/30 mb-6 sm:mb-8">
            <BookOpen className="w-4 h-4 text-[#C9A84C]" />
            <span className="text-[#C9A84C] text-xs sm:text-sm font-semibold">
              أكاديمية القرآن الكريم الرائدة
            </span>
          </div>

          {/* Main Heading */}
          <h1 className="naskh text-3xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold text-[#F0E6D3] leading-tight mb-5 sm:mb-6">
            ابدأ رحلتك مع{" "}
            <span className="text-[#C9A84C]">القرآن الكريم</span>
          </h1>

          {/* Subheading */}
          <p className="text-base sm:text-lg lg:text-xl text-[#C8B89A] max-w-2xl mx-auto leading-relaxed mb-8 sm:mb-10">
            أكاديمية عاكفين توفر لك تعليماً قرآنياً متميزاً مع أمهر المعلمين المتخصصين في بيئة تعليمية احترافية ومرنة
          </p>

          {/* Prophetic Hadith */}
          <div className="inline-block mb-8 sm:mb-10 px-5 sm:px-8 py-4 rounded-2xl bg-[#162F20] border border-[#C9A84C]/20">
            <p className="naskh text-lg sm:text-xl text-[#C9A84C] leading-relaxed">
              « خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ »
            </p>
            <p className="text-[#C8B89A]/80 text-xs mt-1">رواه البخاري</p>
          </div>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4 mb-12 sm:mb-16 max-w-2xl sm:max-w-none mx-auto flex-wrap">
            <Link
              href="/register"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 min-h-[48px] px-8 py-3.5 rounded-xl btn-gold text-base font-bold"
              data-testid="button-hero-register"
            >
              ابدأ تعلمك الآن
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <Link
              href="/programs"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 min-h-[48px] px-8 py-3.5 rounded-xl btn-outline-gold text-base font-bold"
              data-testid="button-hero-programs"
            >
              <Play className="w-4 h-4" />
              استعرض البرامج
            </Link>
            <a
              href="/#mobile-app"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 min-h-[48px] px-6 py-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/25 text-base font-bold transition-colors"
              data-testid="button-hero-download-app"
            >
              <Smartphone className="w-5 h-5" />
              تطبيق الأندرويد
            </a>
          </div>

          {/* Stats Preview */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {stats.map((stat, i) => (
              <div
                key={i}
                className="bg-[#162F20]/80 rounded-2xl p-3.5 sm:p-4 border border-[#C9A84C]/15 text-center"
                data-testid={`stat-${i}`}
              >
                <p className="text-2xl sm:text-3xl font-black text-[#C9A84C] mb-1">
                  {stat.value}
                </p>
                <p className="text-[#C8B89A] text-xs sm:text-sm">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="hidden md:flex absolute bottom-6 left-1/2 -translate-x-1/2 flex-col items-center gap-2 animate-bounce pointer-events-none">
          <div className="w-px h-8 bg-gradient-to-b from-[#C9A84C] to-transparent" />
          <div className="w-1.5 h-1.5 rounded-full bg-[#C9A84C]" />
        </div>
      </section>

      {/* Programs Section */}
      <section className="py-24 bg-[#0D2317]" data-testid="section-programs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <AnimatedSection className="text-center mb-16">
            <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest mb-3">
              برامجنا التعليمية
            </p>
            <h2 className="text-4xl font-bold text-[#F0E6D3] mb-4">
              مسارات تعليمية متكاملة
            </h2>
            <div className="section-divider mb-6" />
            <p className="text-[#C8B89A] max-w-2xl mx-auto leading-relaxed">
              صُممت برامجنا بعناية لتلبية احتياجات كل مستوى — من المبتدئ إلى الحافظ — مع مناهج علمية معتمدة
            </p>
          </AnimatedSection>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {programs.map((prog, i) => (
              <AnimatedSection key={i} delay={i * 100}>
                <div
                  className={`${prog.bg} border border-white/10 rounded-2xl p-6 card-hover h-full`}
                  data-testid={`card-program-${i}`}
                >
                  <div
                    className={`w-12 h-12 rounded-xl bg-gradient-to-br ${prog.color} flex items-center justify-center mb-4`}
                  >
                    <prog.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-[#F0E6D3] font-bold text-lg mb-3">
                    {prog.title}
                  </h3>
                  <p className="text-[#C8B89A] text-sm leading-relaxed mb-4">
                    {prog.desc}
                  </p>
                  <Link href="/programs" data-testid={`link-program-${i}`}>
                    <span className="text-[#C9A84C] text-sm font-semibold flex items-center gap-1 hover:gap-2 transition-all cursor-pointer">
                      اعرف أكثر <ChevronLeft className="w-4 h-4" />
                    </span>
                  </Link>
                </div>
              </AnimatedSection>
            ))}
          </div>

          <AnimatedSection className="text-center mt-12">
            <Link href="/programs" data-testid="button-all-programs">
              <span className="inline-flex items-center gap-2 px-8 py-4 rounded-xl btn-gold text-base font-bold cursor-pointer">
                استعرض جميع البرامج
                <ArrowLeft className="w-5 h-5" />
              </span>
            </Link>
          </AnimatedSection>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 sm:py-24 geometric-pattern bg-[#0B1F14] overflow-x-clip" data-testid="section-features">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <AnimatedSection>
              <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest mb-3">
                لماذا عاكفين؟
              </p>
              <h2 className="text-4xl font-bold text-[#F0E6D3] mb-4">
                تجربة تعليمية استثنائية
              </h2>
              <div className="w-16 h-0.5 bg-[#C9A84C] mb-6" />
              <p className="text-[#C8B89A] leading-relaxed mb-8">
                نحن لا نُعلّم القرآن فحسب — نحن نبني علاقة عميقة مع كتاب الله. من خلال منهجية علمية راسخة ومعلمين على أعلى مستوى، نضمن لك رحلة تعليمية تدوم طوال العمر.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {features.map((feature, i) => (
                  <div key={i} className="flex items-center gap-3" data-testid={`feature-${i}`}>
                    <CheckCircle className="w-5 h-5 text-[#C9A84C] shrink-0" />
                    <span className="text-[#C8B89A] text-sm">{feature}</span>
                  </div>
                ))}
              </div>
              <div className="mt-8">
                <Link href="/about" data-testid="button-features-about">
                  <span className="inline-flex items-center gap-2 px-6 py-3 rounded-xl btn-outline-gold text-sm font-bold cursor-pointer">
                    تعرف علينا أكثر
                    <ArrowLeft className="w-4 h-4" />
                  </span>
                </Link>
              </div>
            </AnimatedSection>

            <AnimatedSection delay={200}>
              <div className="relative">
                <div className="bg-[#162F20] rounded-3xl p-8 border border-[#C9A84C]/20 relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-[#C9A84C] to-transparent" />
                  <div className="text-center mb-8">
                    <div className="naskh text-3xl sm:text-4xl text-[#C9A84C] leading-relaxed mb-2">
                      ﴿ إِنَّا نَحْنُ نَزَّلْنَا الذِّكْرَ وَإِنَّا لَهُ لَحَافِظُونَ ﴾
                    </div>
                    <p className="text-[#C8B89A]/60 text-sm">سورة الحجر - آية 9</p>
                  </div>

                  <div className="space-y-4">
                    {highlights.map((item, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-3 bg-[#0B1F14]/60 rounded-xl p-3.5 border border-[#C9A84C]/10"
                        data-testid={`highlight-${i}`}
                      >
                        <div className="w-9 h-9 rounded-lg bg-[#C9A84C]/10 border border-[#C9A84C]/20 flex items-center justify-center shrink-0">
                          <item.icon className="w-4 h-4 text-[#C9A84C]" />
                        </div>
                        <div>
                          <p className="text-[#F0E6D3] font-bold text-sm">
                            {item.title}
                          </p>
                          <p className="text-[#C8B89A]/80 text-xs mt-0.5 leading-relaxed">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                {/* Decorative elements */}
                <div className="hidden sm:block pointer-events-none absolute -top-4 -right-4 w-24 h-24 border-2 border-[#C9A84C]/20 rounded-full" />
                <div className="hidden sm:block pointer-events-none absolute -bottom-4 -left-4 w-16 h-16 border-2 border-[#C9A84C]/10 rounded-full" />
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>

      {/* Mobile App Download Section */}
      <section
        id="mobile-app"
        className="py-16 sm:py-24 bg-[#0D2317] border-y border-[#C9A84C]/15 scroll-mt-20"
        data-testid="section-mobile-app"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-br from-[#162F20] to-[#0B1F14] border border-[#C9A84C]/25 rounded-3xl p-6 sm:p-10 lg:p-12 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-[#C9A84C]/5 rounded-full blur-3xl pointer-events-none" />
            <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold mb-4">
                  <Smartphone className="w-4 h-4" />
                  تطبيق الهاتف الرسمي (Android)
                  {appInfo?.version ? ` · v${appInfo.version}` : ""}
                </div>
                <h2 className="text-3xl sm:text-4xl font-bold text-[#F0E6D3] mb-4">
                  احمل أكاديمية عاكفين في جيبك
                </h2>
                <p className="text-[#C8B89A] leading-relaxed mb-6">
                  تطبيق متكامل للطالب والمعلم وولي الأمر والمدير بتصميم عربي أنيق — ادخل قاعة الحلقة المباشرة بالفيديو والمصحف والسبورة مباشرة من داخل التطبيق دون الحاجة لمتصفح.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
                  {[
                    { icon: Video, label: "حلقات مباشرة WebRTC داخل التطبيق" },
                    { icon: BellRing, label: "إشعارات شريط الهاتف الفورية" },
                    { icon: Mic, label: "المسمّع الذكي لتصحيح التلاوة" },
                    { icon: BookOpen, label: "متابعة الحفظ والواجبات والكوبونات" },
                  ].map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-3 bg-[#0B1F14]/65 border border-[#C9A84C]/15 rounded-xl p-3"
                    >
                      <div className="w-9 h-9 rounded-lg bg-[#C9A84C]/15 flex items-center justify-center shrink-0">
                        <item.icon className="w-4 h-4 text-[#E2C06E]" />
                      </div>
                      <span className="text-sm font-semibold text-[#F0E6D3]">
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <a
                    href={appInfo?.downloadUrl || "/api/public/download-app"}
                    className="inline-flex items-center justify-center gap-2.5 min-h-[52px] px-7 py-3.5 rounded-xl btn-gold text-base font-bold"
                    data-testid="button-download-apk"
                  >
                    <Download className="w-5 h-5" />
                    تحميل تطبيق الأندرويد (APK)
                    {appInfo?.sizeLabel ? (
                      <span className="text-xs font-semibold opacity-80" dir="ltr">
                        ({appInfo.sizeLabel})
                      </span>
                    ) : null}
                  </a>
                  <span className="text-xs text-[#C8B89A]/80 text-center sm:text-right">
                    {appInfo?.available === false
                      ? "جارٍ تجهيز رابط التحميل المباشر..."
                      : "متوافق مع هواتف أندرويد 8.0 فأحدث · مجاني بالكامل"}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="bg-[#0B1F14]/80 border border-[#C9A84C]/20 rounded-2xl p-6 space-y-4">
                  <h3 className="text-[#E2C06E] font-bold text-base">
                    خطوات التثبيت السريعة
                  </h3>
                  {[
                    "اضغط على زر «تحميل تطبيق الأندرويد (APK)» أعلاه.",
                    "افتح الملف بعد اكتمال التحميل، واسمح بالتثبيت من هذا المصدر إن طُلب منك.",
                    "سجّل الدخول بحسابك (طالب / معلم / ولي أمر / مدير) وفعّل الإشعارات.",
                  ].map((step, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-[#C9A84C] text-[#0B1F14] font-black text-sm flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <p className="text-sm text-[#C8B89A] leading-relaxed pt-0.5">
                        {step}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials Preview */}
      <section className="py-24 bg-[#0D2317]" data-testid="section-testimonials">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <AnimatedSection className="text-center mb-16">
            <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest mb-3">
              شهادات طلابنا
            </p>
            <h2 className="text-4xl font-bold text-[#F0E6D3] mb-4">
              ماذا يقول طلابنا؟
            </h2>
            <div className="section-divider mb-6" />
          </AnimatedSection>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.map((t, i) => (
              <AnimatedSection key={i} delay={i * 120}>
                <div
                  className="bg-[#162F20] rounded-2xl p-6 border border-[#C9A84C]/15 card-hover h-full"
                  data-testid={`testimonial-${i}`}
                >
                  <div className="flex gap-1 mb-4">
                    {Array.from({ length: t.rating }).map((_, j) => (
                      <Star key={j} className="w-4 h-4 text-[#C9A84C] fill-[#C9A84C]" />
                    ))}
                  </div>
                  <p className="text-[#C8B89A] leading-relaxed mb-6 text-sm">
                    "{t.text}"
                  </p>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#C9A84C] to-[#E2C06E] flex items-center justify-center font-bold text-[#0B1F14]">
                      {t.name.charAt(0)}
                    </div>
                    <div>
                      <p className="text-[#F0E6D3] font-semibold text-sm">
                        {t.name}
                      </p>
                      <p className="text-[#C8B89A]/60 text-xs">{t.role}</p>
                    </div>
                  </div>
                </div>
              </AnimatedSection>
            ))}
          </div>

          <AnimatedSection className="text-center mt-12">
            <Link href="/testimonials" data-testid="button-all-testimonials">
              <span className="inline-flex items-center gap-2 px-8 py-4 rounded-xl btn-outline-gold text-base font-bold cursor-pointer">
                اقرأ المزيد من التجارب
                <ArrowLeft className="w-5 h-5" />
              </span>
            </Link>
          </AnimatedSection>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-gradient-to-br from-[#0B1F14] to-[#112A1B] geometric-pattern" data-testid="section-cta">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <AnimatedSection>
            <div className="bg-[#162F20] rounded-3xl p-12 border border-[#C9A84C]/25 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-[#C9A84C]/5 to-transparent" />
              <div className="relative">
                <div className="naskh text-2xl text-[#C9A84C] mb-6">
                  ﴿ وَعَلَّمَكَ مَا لَمْ تَكُنْ تَعْلَمُ ﴾
                </div>
                <h2 className="text-4xl font-bold text-[#F0E6D3] mb-4">
                  ابدأ رحلتك اليوم
                </h2>
                <p className="text-[#C8B89A] mb-8 leading-relaxed">
                  انضم إلى مجتمع أكاديمية عاكفين وتعلّم القرآن الكريم مع أمهر المعلمين المتخصصين. أول جلسة مجانية!
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                  <Link href="/register" data-testid="button-cta-register">
                    <span className="inline-flex items-center gap-3 px-8 py-4 rounded-xl btn-gold text-base font-bold cursor-pointer">
                      سجّل الآن مجاناً
                      <ArrowLeft className="w-5 h-5" />
                    </span>
                  </Link>
                  <Link href="/packages" data-testid="button-cta-packages">
                    <span className="inline-flex items-center gap-3 px-8 py-4 rounded-xl btn-outline-gold text-base font-bold cursor-pointer">
                      استعرض الباقات
                    </span>
                  </Link>
                </div>
              </div>
            </div>
          </AnimatedSection>
        </div>
      </section>

      <Footer />
    </div>
  );
}

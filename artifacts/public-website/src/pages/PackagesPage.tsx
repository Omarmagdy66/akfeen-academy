import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AnimatedSection from "@/components/AnimatedSection";
import {
  CheckCircle,
  ArrowLeft,
  Star,
  Crown,
  Zap,
  RefreshCw,
  AlertTriangle,
  Package as PackageIcon,
} from "lucide-react";
import { useGetPublicPackages } from "@workspace/api-client-react";

const faqs = [
  {
    q: "هل يمكنني تغيير الباقة لاحقاً؟",
    a: "نعم، يمكنك طلب الترقية أو التعديل في أي وقت بالتواصل مع إدارة الأكاديمية.",
  },
  {
    q: "هل هناك عقد ملزم؟",
    a: "لا، جميع باقاتنا شهرية وبدون أي التزامات طويلة الأمد.",
  },
  {
    q: "ماذا لو لم أتمكن من حضور الجلسة؟",
    a: "يمكنك طلب إعادة جدولة الجلسة بإخطار مسبق قبل موعدها بوقت كافٍ.",
  },
  {
    q: "هل يوجد إمكانية للتجربة المجانية؟",
    a: "نعم! أول جلسة مجانية لجميع الباقات بدون أي رسوم.",
  },
];

const icons = [Zap, Star, Crown];

export default function PackagesPage() {
  const { data, isLoading, isError, refetch } = useGetPublicPackages();
  const packages = data?.packages ?? [];

  // Featured index: middle card if >=3, highest-priced (last) if 2
  const featuredIdx =
    packages.length >= 3
      ? Math.floor(packages.length / 2)
      : packages.length === 2
        ? 1
        : 0;

  return (
    <div className="min-h-screen bg-[#0B1F14]" dir="rtl">
      <Navbar />

      {/* Hero */}
      <section className="pt-32 pb-20 bg-gradient-to-b from-[#0D2317] to-[#0B1F14] geometric-pattern">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <AnimatedSection>
            <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest mb-3">
              الباقات والأسعار
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#F0E6D3] mb-6">
              اختر <span className="text-[#C9A84C]">باقتك</span>
            </h1>
            <div className="section-divider mb-8" />
            <p className="text-lg text-[#C8B89A] leading-relaxed">
              باقات مرنة تناسب جميع الاحتياجات — أول جلسة مجانية لجميع الباقات!
            </p>
          </AnimatedSection>
        </div>
      </section>

      {/* Packages Grid */}
      <section className="py-16 bg-[#0B1F14]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-[440px] rounded-2xl bg-[#162F20]/70 border border-[#C9A84C]/15 animate-pulse p-8"
                />
              ))}
            </div>
          ) : isError ? (
            <div className="max-w-md mx-auto bg-[#162F20] rounded-2xl p-8 border border-red-500/25 text-center">
              <AlertTriangle className="w-10 h-10 text-red-400 mx-auto mb-3" />
              <h3 className="text-[#F0E6D3] font-bold text-lg mb-2">
                تعذر تحميل الباقات
              </h3>
              <p className="text-[#C8B89A] text-sm mb-6">
                حدث خطأ أثناء جلب الباقات المتاحة حالياً، يرجى المحاولة مرة أخرى.
              </p>
              <button
                onClick={() => refetch()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl btn-outline-gold text-sm font-bold"
              >
                <RefreshCw className="w-4 h-4" />
                إعادة المحاولة
              </button>
            </div>
          ) : packages.length === 0 ? (
            <div className="max-w-md mx-auto bg-[#162F20] rounded-2xl p-10 border border-[#C9A84C]/20 text-center">
              <PackageIcon className="w-10 h-10 text-[#C9A84C] mx-auto mb-3" />
              <h3 className="text-[#F0E6D3] font-bold text-lg mb-2">
                لا توجد باقات متاحة حالياً
              </h3>
              <p className="text-[#C8B89A] text-sm mb-6">
                يمكنك التواصل معنا مباشرة لمعرفة تفاصيل الخطط والاشتراكات المتاحة.
              </p>
              <Link href="/contact">
                <span className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl btn-gold text-sm font-bold cursor-pointer">
                  تواصل معنا
                </span>
              </Link>
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 gap-6 lg:gap-8 items-start ${
                packages.length === 1
                  ? "max-w-md mx-auto"
                  : packages.length === 2
                    ? "md:grid-cols-2 max-w-4xl mx-auto"
                    : "md:grid-cols-2 lg:grid-cols-3"
              }`}
            >
              {packages.map((pkg, i) => {
                const highlight = packages.length > 1 && i === featuredIdx;
                const Icon = icons[i % icons.length];
                const monthlyPrice = Number(pkg.priceMonthly) || 0;
                const monthlySessions = pkg.sessionsPerWeek * 4;
                const weeklyLabel =
                  pkg.sessionsPerWeek === 1
                    ? "جلسة واحدة أسبوعياً"
                    : pkg.sessionsPerWeek === 2
                      ? "جلستان أسبوعياً"
                      : `${pkg.sessionsPerWeek} جلسات أسبوعياً`;
                const features = [
                  `${weeklyLabel} (${monthlySessions} جلسة شهرياً)`,
                  `مدة الجلسة ${pkg.sessionDurationMinutes} دقيقة`,
                  "معلم متخصص ومعتمد",
                  "متابعة مستمرة وتقييمات دورية",
                  "لوحة تحكم للطالب وولي الأمر",
                  "نظام واجبات وتقارير حفظ مفصلة",
                ];

                return (
                  <AnimatedSection key={pkg.id} delay={i * 100}>
                    <div
                      className={`relative bg-[#162F20] rounded-2xl border ${
                        highlight
                          ? "border-[#C9A84C] ring-2 ring-[#C9A84C]/40 shadow-2xl shadow-[#C9A84C]/10"
                          : "border-[#C9A84C]/20"
                      } overflow-hidden`}
                      data-testid={`package-${pkg.id}`}
                    >
                      {highlight && (
                        <div className="h-1 bg-gradient-to-r from-[#C9A84C] to-[#E2C06E]" />
                      )}

                      {highlight && (
                        <div className="absolute top-4 left-4">
                          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#C9A84C] text-[#0B1F14]">
                            الأكثر طلباً
                          </span>
                        </div>
                      )}

                      <div className="p-6 lg:p-8">
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${
                            highlight
                              ? "bg-gradient-to-br from-[#C9A84C] to-[#E2C06E]"
                              : "bg-[#C9A84C]/10 border border-[#C9A84C]/20"
                          }`}
                        >
                          <Icon
                            className={`w-6 h-6 ${highlight ? "text-[#0B1F14]" : "text-[#C9A84C]"}`}
                          />
                        </div>

                        <h3 className="text-xl font-bold text-[#F0E6D3] mb-2">
                          {pkg.name}
                        </h3>
                        <p className="text-[#C8B89A] text-sm mb-6 min-h-[2.5rem]">
                          {pkg.description ||
                            "باقة تعليمية متكاملة لحفظ وتجويد القرآن الكريم"}
                        </p>

                        <div className="mb-8">
                          <span className="text-4xl lg:text-5xl font-black text-[#C9A84C]">
                            {monthlyPrice === 0 ? "مجاناً" : monthlyPrice}
                          </span>
                          {monthlyPrice > 0 && (
                            <span className="text-[#C8B89A] text-sm ms-2">
                              ريال / شهر
                            </span>
                          )}
                        </div>

                        <Link
                          href={`/register?package=${pkg.id}`}
                          data-testid={`button-subscribe-${pkg.id}`}
                        >
                          <span
                            className={`block w-full text-center px-6 py-3 rounded-xl text-sm font-bold cursor-pointer mb-8 ${
                              highlight ? "btn-gold" : "btn-outline-gold"
                            }`}
                          >
                            ابدأ بهذه الباقة
                          </span>
                        </Link>

                        <div className="space-y-3">
                          {features.map((f, j) => (
                            <div key={j} className="flex items-center gap-3">
                              <CheckCircle className="w-4 h-4 text-[#C9A84C] shrink-0" />
                              <span className="text-[#C8B89A] text-sm">{f}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </AnimatedSection>
                );
              })}
            </div>
          )}

          <AnimatedSection delay={300} className="text-center mt-10">
            <p className="text-[#C8B89A]/70 text-sm">
              يمكنك اختيار الباقة المناسبة عند التسجيل، ويتم تفعيل الاشتراك بعد التنسيق مع إدارة الأكاديمية.
            </p>
          </AnimatedSection>
        </div>
      </section>

      {/* FAQs */}
      <section className="py-20 bg-[#0D2317]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <AnimatedSection className="text-center mb-12">
            <h2 className="text-3xl font-bold text-[#F0E6D3] mb-4">
              أسئلة شائعة حول الباقات
            </h2>
            <div className="section-divider" />
          </AnimatedSection>
          <div className="space-y-4">
            {faqs.map((faq, i) => (
              <AnimatedSection key={i} delay={i * 80}>
                <div
                  className="bg-[#162F20] rounded-xl p-6 border border-[#C9A84C]/15"
                  data-testid={`faq-pkg-${i}`}
                >
                  <h4 className="text-[#F0E6D3] font-bold mb-3">{faq.q}</h4>
                  <p className="text-[#C8B89A] text-sm leading-relaxed">{faq.a}</p>
                </div>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-[#0B1F14] geometric-pattern">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <AnimatedSection>
            <h2 className="text-3xl font-bold text-[#F0E6D3] mb-4">
              لديك استفسار؟
            </h2>
            <p className="text-[#C8B89A] mb-8">
              فريقنا جاهز لمساعدتك في اختيار الباقة المناسبة لك
            </p>
            <Link href="/contact" data-testid="button-packages-contact">
              <span className="inline-flex items-center gap-2 px-8 py-4 rounded-xl btn-gold text-base font-bold cursor-pointer">
                تواصل معنا <ArrowLeft className="w-5 h-5" />
              </span>
            </Link>
          </AnimatedSection>
        </div>
      </section>

      <Footer />
    </div>
  );
}

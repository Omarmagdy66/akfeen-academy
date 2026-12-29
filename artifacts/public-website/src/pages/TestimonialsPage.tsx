import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AnimatedSection from "@/components/AnimatedSection";
import { Star, Quote, ArrowLeft } from "lucide-react";

const testimonials = [
  {
    name: "أم محمد الأحمدي",
    role: "ولية أمر — ابنها عمره 10 سنوات",
    program: "حفظ القرآن الكريم",
    rating: 5,
    text: "لم أتوقع أن ابني سيحفظ نصف القرآن في سنة واحدة! المعلم شيخ أحمد صبور جداً مع الأطفال ويعرف كيف يحبّب القرآن إليهم. أكاديمية عاكفين غيّرت حياة عائلتنا.",
    duration: "سنة كاملة",
  },
  {
    name: "خالد العمري",
    role: "طالب جامعي — 22 سنة",
    program: "أحكام التجويد",
    rating: 5,
    text: "كنت أقرأ القرآن لسنوات لكن لا أعرف أحكام التجويد الصحيحة. في 4 أشهر مع أكاديمية عاكفين، أصبحت أتلو القرآن بشكل صحيح وأستمتع بتلاوتي. أفضل استثمار في حياتي.",
    duration: "4 أشهر",
  },
  {
    name: "الدكتورة سارة المنصور",
    role: "طبيبة — 35 سنة",
    program: "تعلم القراءة للكبار",
    rating: 5,
    text: "بدأت من الصفر وأنا في الخامسة والثلاثين. كنت أشعر بالخجل لعدم قدرتي على قراءة القرآن. اليوم أستطيع قراءة سور كاملة. شكراً عاكفين على إزالة هذا الحاجز من حياتي.",
    duration: "6 أشهر",
  },
  {
    name: "أبو عبدالله الغامدي",
    role: "ولي أمر — ثلاثة أبناء",
    program: "حفظ القرآن والتجويد",
    rating: 5,
    text: "سجّلت ثلاثة من أبنائي في عاكفين. كل واحد مع معلم يناسب مستواه وعمره. الجدول مرن جداً ويناسب دوامهم المدرسي. التقارير الأسبوعية ممتازة وتساعدني في المتابعة.",
    duration: "18 شهراً",
  },
  {
    name: "فاطمة العلي",
    role: "ربة بيت — 40 سنة",
    program: "حفظ القرآن للنساء",
    rating: 5,
    text: "الأستاذة فاطمة الزهراء معلمة استثنائية. تفهم طبيعة المرأة المشغولة وتتكيف مع جدولي الأسبوعي. في سنة ونصف حفظت 15 جزءاً، وهو حلم كنت أظنه مستحيلاً.",
    duration: "سنة ونصف",
  },
  {
    name: "عبدالرحمن الشمري",
    role: "مهندس — 28 سنة",
    program: "أحكام التجويد والقراءة",
    rating: 5,
    text: "جربت عدة أكاديميات قبل عاكفين لكن لم تعجبني. عاكفين تختلف — المعلم يتابعك بجدية والمنهج منظم ومتدرج. الجلسات المباشرة أفضل بكثير من المحتوى المسجل.",
    duration: "8 أشهر",
  },
  {
    name: "أم يوسف المطيري",
    role: "ولية أمر — ابنتها 7 سنوات",
    program: "تعليم الأطفال",
    rating: 5,
    text: "ابنتي كانت لا تحب الدروس أونلاين، لكن الأستاذة مريم جعلتها تنتظر الجلسة بفارغ الصبر! طريقتها مع الأطفال مميزة جداً. حفظت ابنتي جزء عم في 6 أشهر.",
    duration: "6 أشهر",
  },
  {
    name: "ماجد القحطاني",
    role: "رجل أعمال — 50 سنة",
    program: "الدراسات الإسلامية",
    rating: 5,
    text: "في عمر الخمسين قررت أتعلم أكثر عن ديني. الأستاذة نورة معلمة رائعة وعلمها واسع. أتعلم السيرة النبوية وأحكام الفقه بطريقة ممتعة وسهلة الفهم.",
    duration: "سنة كاملة",
  },
];

const stats = [
  { value: "98%", label: "نسبة رضا الطلاب" },
  { value: "4.9/5", label: "متوسط التقييم" },
  { value: "500+", label: "طالب سعيد" },
  { value: "95%", label: "يوصون بعاكفين لأصدقائهم" },
];

export default function TestimonialsPage() {
  return (
    <div className="min-h-screen bg-[#0B1F14]" dir="rtl">
      <Navbar />

      {/* Hero */}
      <section className="pt-32 pb-20 bg-gradient-to-b from-[#0D2317] to-[#0B1F14] geometric-pattern">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <AnimatedSection>
            <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest mb-3">شهادات طلابنا</p>
            <h1 className="text-5xl font-bold text-[#F0E6D3] mb-6">
              قصص نجاح <span className="text-[#C9A84C]">حقيقية</span>
            </h1>
            <div className="section-divider mb-8" />
            <p className="text-lg text-[#C8B89A] leading-relaxed">
              أكثر من 500 طالب ووليّ أمر شاركوا تجربتهم مع أكاديمية عاكفين
            </p>
          </AnimatedSection>
        </div>
      </section>

      {/* Stats */}
      <section className="py-12 bg-[#112A1B] border-y border-[#C9A84C]/15">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {stats.map((stat, i) => (
              <AnimatedSection key={i} delay={i * 80} className="text-center">
                <p className="text-4xl font-black text-[#C9A84C] mb-1" data-testid={`stat-${i}`}>{stat.value}</p>
                <p className="text-[#C8B89A] text-sm">{stat.label}</p>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Grid */}
      <section className="py-20 bg-[#0B1F14]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {testimonials.map((t, i) => (
              <AnimatedSection key={i} delay={i * 60}>
                <div className="bg-[#162F20] rounded-2xl p-6 border border-[#C9A84C]/15 card-hover h-full relative" data-testid={`testimonial-${i}`}>
                  {/* Quote icon */}
                  <Quote className="w-8 h-8 text-[#C9A84C]/20 absolute top-4 left-4" />

                  {/* Rating */}
                  <div className="flex gap-1 mb-4">
                    {Array.from({ length: t.rating }).map((_, j) => (
                      <Star key={j} className="w-4 h-4 text-[#C9A84C] fill-[#C9A84C]" />
                    ))}
                  </div>

                  {/* Program badge */}
                  <span className="inline-block px-3 py-1 rounded-full bg-[#C9A84C]/10 border border-[#C9A84C]/20 text-[#C9A84C] text-xs font-medium mb-4">
                    {t.program}
                  </span>

                  {/* Text */}
                  <p className="text-[#C8B89A] leading-relaxed mb-6 text-sm">"{t.text}"</p>

                  {/* Author */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#C9A84C] to-[#E2C06E] flex items-center justify-center font-bold text-[#0B1F14] text-sm">
                        {t.name.charAt(0)}
                      </div>
                      <div>
                        <p className="text-[#F0E6D3] font-semibold text-sm">{t.name}</p>
                        <p className="text-[#C8B89A]/60 text-xs">{t.role}</p>
                      </div>
                    </div>
                    <span className="text-[#C9A84C]/60 text-xs">{t.duration}</span>
                  </div>
                </div>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-[#0D2317] geometric-pattern">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <AnimatedSection>
            <h2 className="text-3xl font-bold text-[#F0E6D3] mb-4">أنت التالي في قصص النجاح</h2>
            <p className="text-[#C8B89A] mb-8">انضم اليوم وابدأ رحلتك مع القرآن الكريم</p>
            <Link href="/register" data-testid="button-testimonials-register">
              <span className="inline-flex items-center gap-2 px-8 py-4 rounded-xl btn-gold text-base font-bold cursor-pointer">
                ابدأ تجربتك المجانية <ArrowLeft className="w-5 h-5" />
              </span>
            </Link>
          </AnimatedSection>
        </div>
      </section>

      <Footer />
    </div>
  );
}

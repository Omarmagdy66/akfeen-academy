import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AnimatedSection from "@/components/AnimatedSection";
import { BookOpen, BookMarked, Globe, Heart, Clock, Users, Award, CheckCircle, ArrowLeft } from "lucide-react";

const programs = [
  {
    id: "hifz",
    icon: BookOpen,
    title: "حفظ القرآن الكريم",
    subtitle: "Hifz Program",
    color: "from-[#C9A84C] to-[#E2C06E]",
    border: "border-[#C9A84C]/30",
    bg: "bg-[#C9A84C]/10",
    duration: "12-24 شهراً",
    sessions: "3-5 جلسات أسبوعياً",
    level: "جميع المستويات",
    desc: "برنامج متكامل لحفظ القرآن الكريم كاملاً (30 جزءاً) مع التثبيت والمراجعة المستمرة. يتدرج الطالب من قِصار السور حتى يختم القرآن كاملاً مع إجازة موثقة.",
    features: [
      "خطة حفظ مخصصة لكل طالب",
      "مراجعة يومية منظمة",
      "اختبارات دورية للتثبيت",
      "إجازة بالسند المتصل",
      "متابعة مع أولياء الأمور",
      "شهادة معتمدة عند الختم",
    ],
  },
  {
    id: "tajweed",
    icon: BookMarked,
    title: "أحكام التجويد",
    subtitle: "Tajweed Program",
    color: "from-emerald-400 to-emerald-600",
    border: "border-emerald-500/30",
    bg: "bg-emerald-500/10",
    duration: "3-6 أشهر",
    sessions: "جلستان أسبوعياً",
    level: "مبتدئ ومتوسط",
    desc: "تعلم أحكام التجويد والتلاوة الصحيحة من مخارج الحروف وصفاتها حتى الأحكام التطبيقية، مع التطبيق العملي على سور القرآن الكريم.",
    features: [
      "مخارج الحروف وصفاتها",
      "أحكام النون الساكنة والتنوين",
      "أحكام الميم الساكنة",
      "أحكام المد والقصر",
      "الوقف والابتداء",
      "شهادة معتمدة في التجويد",
    ],
  },
  {
    id: "reading",
    icon: Globe,
    title: "تعلم القراءة",
    subtitle: "Arabic Reading",
    color: "from-blue-400 to-blue-600",
    border: "border-blue-500/30",
    bg: "bg-blue-500/10",
    duration: "2-4 أشهر",
    sessions: "3 جلسات أسبوعياً",
    level: "مبتدئ تماماً",
    desc: "مناهج مبتكرة ومُثبتة لتعليم القراءة العربية من الصفر للكبار والأطفال، باستخدام طريقة قاعدة النورانية وأساليب التعلم التفاعلي الحديث.",
    features: [
      "تعلم الحروف الهجائية",
      "الحركات والتشكيل",
      "الكلمات والجمل",
      "قراءة النصوص البسيطة",
      "تهيئة لحفظ القرآن",
      "مناسب للأطفال والكبار",
    ],
  },
  {
    id: "islamic",
    icon: Heart,
    title: "الدراسات الإسلامية",
    subtitle: "Islamic Studies",
    color: "from-purple-400 to-purple-600",
    border: "border-purple-500/30",
    bg: "bg-purple-500/10",
    duration: "مستمر",
    sessions: "جلستان أسبوعياً",
    level: "جميع المستويات",
    desc: "محتوى إسلامي شامل يشمل السيرة النبوية الشريفة، الفقه الإسلامي، العقيدة، والأخلاق الإسلامية — يناسب الأطفال والبالغين.",
    features: [
      "السيرة النبوية المشرفة",
      "أصول الفقه الإسلامي",
      "العقيدة والتوحيد",
      "الأخلاق والسلوك",
      "الأذكار والأدعية",
      "التاريخ الإسلامي",
    ],
  },
];

export default function ProgramsPage() {
  return (
    <div className="min-h-screen bg-[#0B1F14]" dir="rtl">
      <Navbar />

      {/* Hero */}
      <section className="pt-32 pb-20 bg-gradient-to-b from-[#0D2317] to-[#0B1F14] geometric-pattern">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <AnimatedSection>
            <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest mb-3">برامجنا التعليمية</p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#F0E6D3] mb-6">مسارات لكل <span className="text-[#C9A84C]">طالب</span></h1>
            <div className="section-divider mb-8" />
            <p className="text-lg text-[#C8B89A] leading-relaxed max-w-2xl mx-auto">
              اخترنا لك أفضل البرامج القرآنية والإسلامية، صُممت بعناية لتناسب جميع الأعمار والمستويات
            </p>
          </AnimatedSection>
        </div>
      </section>

      {/* Programs */}
      <section className="py-16 bg-[#0B1F14]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          {programs.map((prog, i) => (
            <AnimatedSection key={prog.id} delay={i * 80}>
              <div id={prog.id} className={`scroll-mt-24 bg-[#162F20] rounded-3xl border ${prog.border} overflow-hidden`} data-testid={`program-${prog.id}`}>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
                  {/* Info */}
                  <div className="p-5 sm:p-8 lg:p-12">
                    <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full ${prog.bg} mb-6`}>
                      <prog.icon className="w-4 h-4 text-[#C9A84C]" />
                      <span dir="ltr" className="text-[#C9A84C] text-xs font-semibold tracking-wider uppercase">{prog.subtitle}</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-[#F0E6D3] mb-4">{prog.title}</h2>
                    <p className="text-[#C8B89A] leading-relaxed mb-6 sm:mb-8">{prog.desc}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6 sm:mb-8">
                      {[
                        { label: "المدة", value: prog.duration, icon: Clock },
                        { label: "الجلسات", value: prog.sessions, icon: Users },
                        { label: "المستوى", value: prog.level, icon: Award },
                      ].map((meta, j) => (
                        <div key={j} className="bg-[#0B1F14]/50 rounded-xl p-3 text-center">
                          <meta.icon className="w-4 h-4 text-[#C9A84C] mx-auto mb-1" />
                          <p className="text-[#C9A84C] text-xs font-semibold mb-1">{meta.label}</p>
                          <p className="text-[#C8B89A] text-xs">{meta.value}</p>
                        </div>
                      ))}
                    </div>

                    <Link
                      href={`/register?program=${prog.id}`}
                      className="inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[44px] px-6 py-3 rounded-xl btn-gold text-sm font-bold"
                      data-testid={`button-enroll-${prog.id}`}
                    >
                      سجّل في البرنامج <ArrowLeft className="w-4 h-4" />
                    </Link>
                  </div>

                  {/* Features */}
                  <div className="bg-[#0B1F14]/40 p-5 sm:p-8 lg:p-12">
                    <h4 className="text-[#C9A84C] font-bold text-base mb-6">ما ستتعلمه في هذا البرنامج:</h4>
                    <div className="space-y-4">
                      {prog.features.map((f, j) => (
                        <div key={j} className="flex items-center gap-3" data-testid={`feature-${prog.id}-${j}`}>
                          <CheckCircle className="w-5 h-5 text-[#C9A84C] shrink-0" />
                          <span className="text-[#C8B89A] text-sm">{f}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </AnimatedSection>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-[#0D2317] geometric-pattern">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <AnimatedSection>
            <h2 className="text-3xl font-bold text-[#F0E6D3] mb-4">لا تعرف أيّ برنامج يناسبك؟</h2>
            <p className="text-[#C8B89A] mb-8">تواصل معنا وسيساعدك مستشارونا في اختيار المسار الأمثل لك</p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                href="/contact"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-8 py-3.5 rounded-xl btn-gold text-base font-bold"
                data-testid="button-programs-contact"
              >
                تحدث مع مستشار <ArrowLeft className="w-5 h-5" />
              </Link>
              <Link
                href="/packages"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-8 py-3.5 rounded-xl btn-outline-gold text-base font-bold"
                data-testid="button-programs-packages"
              >
                استعرض الباقات
              </Link>
            </div>
          </AnimatedSection>
        </div>
      </section>

      <Footer />
    </div>
  );
}

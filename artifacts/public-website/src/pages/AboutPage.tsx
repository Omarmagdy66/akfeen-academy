import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AnimatedSection from "@/components/AnimatedSection";
import { BookOpen, Users, Target, Eye, Heart, ArrowLeft } from "lucide-react";

const values = [
  { icon: BookOpen, title: "الأصالة العلمية", desc: "نعتمد المناهج التعليمية الأصيلة المستمدة من علم القراءات والتجويد الموثق عن علماء الأمة" },
  { icon: Heart, title: "الرحمة والصبر", desc: "نتعامل مع كل طالب بمحبة وصبر، ونؤمن أن كل شخص قادر على التعلم بالمنهج الصحيح" },
  { icon: Target, title: "التميز والإتقان", desc: "لا نقبل بالمتوسط — نسعى دائماً لتحقيق أعلى مستويات الجودة في التعليم والخدمة" },
  { icon: Users, title: "المجتمع والانتماء", desc: "نبني مجتمعاً من محبي القرآن يدعم بعضه ويتشارك في رحلة الحفظ والتلاوة" },
];

const timeline = [
  { year: "2015", title: "تأسيس الأكاديمية", desc: "انطلقت أكاديمية عاكفين بخمسة معلمين وعشرين طالباً" },
  { year: "2018", title: "التوسع الرقمي", desc: "إطلاق منصة التعلم الإلكتروني وتجاوز 100 طالب مسجل" },
  { year: "2020", title: "الاعتماد الدولي", desc: "الحصول على اعتماد من المجلس الإسلامي الدولي للتعليم القرآني" },
  { year: "2023", title: "توسع عالمي", desc: "تجاوزنا 500 طالب نشط مع نخبة من المعلمين المتخصصين من 10 دول" },
  { year: "2025", title: "مرحلة جديدة", desc: "إطلاق منصة ذكية متكاملة بتقنيات الذكاء الاصطناعي لمتابعة الطلاب" },
];

const team = [
  { name: "الشيخ أحمد الراشدي", role: "مدير الأكاديمية", qual: "حافظ للقرآن الكريم — ماجستير في علوم القرآن" },
  { name: "الأستاذة فاطمة الزهراء", role: "رئيسة القسم النسائي", qual: "حافظة — متخصصة في تعليم الأطفال" },
  { name: "الشيخ محمد القاري", role: "رئيس هيئة التدريس", qual: "مُجاز بالقراءات العشر — خبرة 15 سنة" },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#0B1F14]" dir="rtl">
      <Navbar />

      {/* Hero */}
      <section className="pt-32 pb-20 bg-gradient-to-b from-[#0D2317] to-[#0B1F14] geometric-pattern">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <AnimatedSection>
            <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest mb-3">من نحن</p>
            <h1 className="text-5xl font-bold text-[#F0E6D3] mb-6">
              قصة <span className="text-[#C9A84C]">عاكفين</span>
            </h1>
            <div className="section-divider mb-8" />
            <p className="text-lg text-[#C8B89A] leading-relaxed">
              منذ عام 2015، ونحن نحمل رسالة واحدة: جعل تعليم القرآن الكريم متاحاً للجميع بأعلى مستوى علمي وأدوات تعليمية عصرية.
            </p>
          </AnimatedSection>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="py-20 bg-[#0B1F14]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <AnimatedSection>
              <div className="bg-[#162F20] rounded-2xl p-8 border border-[#C9A84C]/20 h-full">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#C9A84C] to-[#E2C06E] flex items-center justify-center mb-6">
                  <Target className="w-6 h-6 text-[#0B1F14]" />
                </div>
                <h3 className="text-2xl font-bold text-[#C9A84C] mb-4">رسالتنا</h3>
                <p className="text-[#C8B89A] leading-relaxed">
                  نسعى إلى إيصال تعليم القرآن الكريم الأصيل إلى كل مسلم في العالم، من خلال منصة رقمية تجمع بين العلم الشرعي الموثوق والتقنية الحديثة، مع توفير بيئة تعليمية آمنة ومشجعة لجميع الأعمار.
                </p>
              </div>
            </AnimatedSection>

            <AnimatedSection delay={150}>
              <div className="bg-[#162F20] rounded-2xl p-8 border border-[#C9A84C]/20 h-full">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center mb-6">
                  <Eye className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-2xl font-bold text-[#C9A84C] mb-4">رؤيتنا</h3>
                <p className="text-[#C8B89A] leading-relaxed">
                  أن تكون أكاديمية عاكفين المنصة الأولى عالمياً لتعليم القرآن الكريم، وأن يكون لدينا أثر حقيقي وملموس في تربية جيل من حاملي كتاب الله في كل بقاع الأرض.
                </p>
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-20 bg-[#0D2317]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <AnimatedSection className="text-center mb-14">
            <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest mb-3">قيمنا</p>
            <h2 className="text-4xl font-bold text-[#F0E6D3] mb-4">ما يميّزنا</h2>
            <div className="section-divider" />
          </AnimatedSection>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((v, i) => (
              <AnimatedSection key={i} delay={i * 100}>
                <div className="bg-[#162F20] rounded-2xl p-6 border border-[#C9A84C]/15 card-hover h-full text-center" data-testid={`value-${i}`}>
                  <div className="w-14 h-14 rounded-full bg-[#C9A84C]/10 border border-[#C9A84C]/30 flex items-center justify-center mx-auto mb-4">
                    <v.icon className="w-7 h-7 text-[#C9A84C]" />
                  </div>
                  <h4 className="text-[#F0E6D3] font-bold text-base mb-3">{v.title}</h4>
                  <p className="text-[#C8B89A] text-sm leading-relaxed">{v.desc}</p>
                </div>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      {/* Timeline */}
      <section className="py-20 bg-[#0B1F14]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <AnimatedSection className="text-center mb-14">
            <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest mb-3">مسيرتنا</p>
            <h2 className="text-4xl font-bold text-[#F0E6D3] mb-4">من البداية إلى اليوم</h2>
            <div className="section-divider" />
          </AnimatedSection>

          <div className="relative">
            <div className="absolute right-6 sm:right-8 top-0 bottom-0 w-px bg-gradient-to-b from-transparent via-[#C9A84C]/40 to-transparent" />
            <div className="space-y-6 sm:space-y-8">
              {timeline.map((item, i) => (
                <AnimatedSection key={i} delay={i * 100}>
                  <div className="flex items-start gap-4 sm:gap-6" data-testid={`timeline-${i}`}>
                    <div className="relative shrink-0">
                      <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-[#C9A84C] to-[#E2C06E] flex items-center justify-center font-black text-[#0B1F14] text-xs sm:text-sm shadow-lg">
                        {item.year}
                      </div>
                    </div>
                    <div className="bg-[#162F20] rounded-2xl p-4 sm:p-5 border border-[#C9A84C]/15 flex-1 min-w-0">
                      <h4 className="text-[#F0E6D3] font-bold text-base mb-2">{item.title}</h4>
                      <p className="text-[#C8B89A] text-sm">{item.desc}</p>
                    </div>
                  </div>
                </AnimatedSection>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Leadership Team */}
      <section className="py-20 bg-[#0D2317]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <AnimatedSection className="text-center mb-14">
            <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest mb-3">القيادة</p>
            <h2 className="text-4xl font-bold text-[#F0E6D3] mb-4">فريق القيادة</h2>
            <div className="section-divider" />
          </AnimatedSection>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8">
            {team.map((member, i) => (
              <AnimatedSection key={i} delay={i * 120}>
                <div className="text-center bg-[#162F20] border border-[#C9A84C]/15 rounded-2xl p-6 h-full" data-testid={`team-${i}`}>
                  <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#C9A84C] to-[#E2C06E] mx-auto mb-4 flex items-center justify-center text-[#0B1F14] font-black text-2xl">
                    {member.name.split(" ")[1]?.charAt(0) || member.name.charAt(0)}
                  </div>
                  <h4 className="text-[#F0E6D3] font-bold text-lg mb-1">{member.name}</h4>
                  <p className="text-[#C9A84C] text-sm font-semibold mb-2">{member.role}</p>
                  <p className="text-[#C8B89A] text-xs">{member.qual}</p>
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
            <h2 className="text-3xl font-bold text-[#F0E6D3] mb-4">انضم إلى عائلة عاكفين</h2>
            <p className="text-[#C8B89A] mb-8">كن جزءاً من مجتمع يسعى لتعلم كتاب الله</p>
            <Link href="/register" data-testid="button-about-register">
              <span className="inline-flex items-center gap-2 px-8 py-4 rounded-xl btn-gold text-base font-bold cursor-pointer">
                ابدأ رحلتك <ArrowLeft className="w-5 h-5" />
              </span>
            </Link>
          </AnimatedSection>
        </div>
      </section>

      <Footer />
    </div>
  );
}

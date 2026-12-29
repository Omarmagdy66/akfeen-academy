import { useState } from "react";
import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AnimatedSection from "@/components/AnimatedSection";
import { ChevronDown, ArrowLeft, MessageCircle } from "lucide-react";

function FAQItem({ question, answer, index }: { question: string; answer: string; index: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`border rounded-xl overflow-hidden transition-all duration-300 ${open ? "border-[#C9A84C]/40 bg-[#162F20]" : "border-[#C9A84C]/15 bg-[#162F20]/60"}`}
      data-testid={`faq-${index}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`faq-panel-${index}`}
        className="w-full flex items-center justify-between p-4 sm:p-6 text-right gap-4"
        onClick={() => setOpen(!open)}
        data-testid={`button-faq-${index}`}
      >
        <span className={`font-bold text-sm sm:text-base transition-colors ${open ? "text-[#C9A84C]" : "text-[#F0E6D3]"}`}>{question}</span>
        <ChevronDown className={`w-5 h-5 text-[#C9A84C] shrink-0 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div id={`faq-panel-${index}`} className="px-4 sm:px-6 pb-5 sm:pb-6">
          <div className="h-px bg-[#C9A84C]/15 mb-4" />
          <p className="text-[#C8B89A] leading-relaxed text-sm">{answer}</p>
        </div>
      )}
    </div>
  );
}

const faqCategories = [
  {
    title: "التسجيل والبدء",
    faqs: [
      {
        q: "كيف أبدأ التسجيل في أكاديمية عاكفين؟",
        a: "التسجيل بسيط جداً! اضغط على 'ابدأ الآن' في أي صفحة، أدخل بياناتك الأساسية، وسيتواصل معك أحد مستشارينا لمساعدتك في اختيار البرنامج المناسب. أول جلسة مجانية تماماً."
      },
      {
        q: "هل أول جلسة مجانية فعلاً؟",
        a: "نعم! نؤمن بأن أفضل طريقة لإقناعك بجودتنا هي أن تجرّب بنفسك. أول جلسة مجانية وبدون أي التزام — إذا لم تُعجبك لأي سبب، لا تُدفع أي رسوم."
      },
      {
        q: "ما هي المتطلبات التقنية لحضور الجلسات؟",
        a: "تحتاج فقط إلى: جهاز حاسوب أو تابلت أو هاتف ذكي، اتصال إنترنت مستقر، وسماعة رأس مع ميكروفون. جميع الحلقات تُعقد عبر قاعة الفيديو المباشرة المدمجة داخل منصة عاكفين مع المصحف التفاعلي والسبورة الذكية."
      },
    ]
  },
  {
    title: "البرامج والمناهج",
    faqs: [
      {
        q: "ما البرنامج المناسب لي إذا كنت مبتدئاً تماماً؟",
        a: "إذا لم تستطع القراءة بعد، ابدأ ببرنامج 'تعلم القراءة'. وإن كنت تستطيع القراءة لكن تريد التحسين، فبرنامج 'أحكام التجويد' مثالي لك. مستشارونا سيساعدونك في تحديد المستوى الصحيح."
      },
      {
        q: "كم من الوقت يستغرق حفظ القرآن الكريم كاملاً؟",
        a: "يتفاوت الوقت حسب الطالب وجهوده اليومية. بمعدل 3-5 جلسات أسبوعياً مع مراجعة منتظمة، يتمكن معظم الطلاب من الإتمام خلال 18-36 شهراً. لدينا طلاب أتموا في 12 شهراً فقط!"
      },
      {
        q: "هل المناهج معتمدة؟",
        a: "نعم، جميع مناهجنا معتمدة من المجلس الإسلامي الدولي للتعليم القرآني. كما أن معلمينا حاملون للإجازات بالسند المتصل إلى النبي ﷺ."
      },
      {
        q: "هل يمكن تعلم أكثر من برنامج في نفس الوقت؟",
        a: "بالطبع! يمكنك الجمع بين برنامج الحفظ والتجويد معاً، أو الحفظ والدراسات الإسلامية. سيضع لك المعلم جدولاً متوازناً يراعي قدرتك واستيعابك."
      },
    ]
  },
  {
    title: "الجدول والمواعيد",
    faqs: [
      {
        q: "هل الجدول مرن ويناسب وقتي؟",
        a: "نعم، المرونة من أهم ميزاتنا. نعمل 7 أيام في الأسبوع من الساعة 6 صباحاً حتى 11 مساءً بتوقيت السعودية. يمكنك اختيار المواعيد التي تناسبك وتغييرها حسب الحاجة."
      },
      {
        q: "ماذا لو فاتتني جلسة؟",
        a: "يمكنك تأجيل الجلسة بإخطار مسبق قبل 12 ساعة على الأقل. الجلسة المؤجلة تُحتسب ويمكن إعادة جدولتها خلال نفس الشهر."
      },
    ]
  },
  {
    title: "الدفع والاشتراك",
    faqs: [
      {
        q: "ما طرق الدفع المتاحة؟",
        a: "نقبل الدفع بالبطاقات الائتمانية (فيزا وماستركارد)، مدى، Apple Pay، وتحويل بنكي. يمكن الدفع شهرياً أو سنوياً مع خصم 20% للدفع السنوي."
      },
      {
        q: "هل يوجد عقد ملزم؟",
        a: "لا إطلاقاً. جميع اشتراكاتنا شهرية وبدون أي التزامات. يمكنك الإلغاء في أي وقت بدون رسوم."
      },
      {
        q: "هل توجد خصومات لتسجيل أكثر من طالب؟",
        a: "نعم! عند تسجيل طالبين من نفس الأسرة تحصل على خصم 10%، وثلاثة طلاب أو أكثر خصم 20%. تواصل معنا للمزيد من التفاصيل."
      },
    ]
  },
];

export default function FAQPage() {
  return (
    <div className="min-h-screen bg-[#0B1F14]" dir="rtl">
      <Navbar />

      {/* Hero */}
      <section className="pt-32 pb-20 bg-gradient-to-b from-[#0D2317] to-[#0B1F14] geometric-pattern">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <AnimatedSection>
            <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest mb-3">الأسئلة الشائعة</p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#F0E6D3] mb-6">
              كل ما تريد <span className="text-[#C9A84C]">معرفته</span>
            </h1>
            <div className="section-divider mb-8" />
            <p className="text-lg text-[#C8B89A] leading-relaxed">
              إجابات واضحة وشاملة لأكثر الأسئلة التي يطرحها طلابنا وأولياء الأمور
            </p>
          </AnimatedSection>
        </div>
      </section>

      {/* FAQ Categories */}
      <section className="py-16 bg-[#0B1F14]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {faqCategories.map((category, ci) => (
            <AnimatedSection key={ci} delay={ci * 100}>
              <div>
                <h2 className="text-xl font-bold text-[#C9A84C] mb-6 flex items-center gap-3">
                  <span className="w-1 h-6 bg-[#C9A84C] rounded-full" />
                  {category.title}
                </h2>
                <div className="space-y-3">
                  {category.faqs.map((faq, fi) => (
                    <FAQItem
                      key={fi}
                      question={faq.q}
                      answer={faq.a}
                      index={ci * 10 + fi}
                    />
                  ))}
                </div>
              </div>
            </AnimatedSection>
          ))}
        </div>
      </section>

      {/* Contact CTA */}
      <section className="py-20 bg-[#0D2317] geometric-pattern">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <AnimatedSection>
            <div className="bg-[#162F20] rounded-2xl p-10 border border-[#C9A84C]/20">
              <MessageCircle className="w-12 h-12 text-[#C9A84C] mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-[#F0E6D3] mb-3">لم تجد إجابة لسؤالك؟</h2>
              <p className="text-[#C8B89A] mb-8">فريقنا متاح للإجابة على أي استفسار من السبت إلى الخميس من 8 صباحاً حتى 10 مساءً</p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href="/contact" data-testid="button-faq-contact">
                  <span className="inline-flex items-center gap-2 px-8 py-4 rounded-xl btn-gold text-base font-bold cursor-pointer">
                    تواصل معنا <ArrowLeft className="w-5 h-5" />
                  </span>
                </Link>
                <Link href="/register" data-testid="button-faq-register">
                  <span className="inline-flex items-center gap-2 px-8 py-4 rounded-xl btn-outline-gold text-base font-bold cursor-pointer">
                    ابدأ مجاناً
                  </span>
                </Link>
              </div>
            </div>
          </AnimatedSection>
        </div>
      </section>

      <Footer />
    </div>
  );
}

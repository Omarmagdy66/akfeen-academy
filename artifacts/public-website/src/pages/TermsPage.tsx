import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { FileText, Calendar, CreditCard, UserCheck, ShieldAlert, ArrowLeft } from "lucide-react";

const sections = [
  {
    icon: UserCheck,
    title: "التسجيل والحسابات",
    items: [
      "يجب تقديم معلومات صحيحة ودقيقة عند إنشاء حساب طالب أو ولي أمر.",
      "يتحمل المستخدم مسؤولية الحفاظ على سرية بيانات الدخول وعدم مشاركتها مع الآخرين.",
      "تخضع حسابات المعلمين لمراجعة وتأهيل مباشر من إدارة الأكاديمية قبل التفعيل.",
    ],
  },
  {
    icon: Calendar,
    title: "الجلسات والالتزام بالمواعيد",
    items: [
      "يتم تحديد مواعيد الجلسات التعليمية بالتنسيق بين الطالب والمعلم أو إدارة الأكاديمية.",
      "يمكن طلب إعادة جدولة الجلسة بإشعار مسبق قبل موعدها بوقت كافٍ.",
      "تلتزم الأكاديمية بتوفير بديل مناسب في حال تعذّر حضور المعلم لأي ظرف طارئ.",
    ],
  },
  {
    icon: CreditCard,
    title: "الباقات والاشتراكات",
    items: [
      "يتم اختيار الباقة المناسبة أثناء التسجيل، ويُفعّل الاشتراك بعد التنسيق مع إدارة الأكاديمية.",
      "يمكن طلب تعديل الباقة أو إيقاف الاشتراك بالتواصل مع فريق الدعم قبل بداية الدورة الجديدة.",
      "جميع الرسوم والشروط التفصيلية للباقة المختارة تُعرض بوضوح قبل تأكيد التفعيل.",
    ],
  },
  {
    icon: FileText,
    title: "السلوك والآداب التعليمية",
    items: [
      "يلتزم جميع المشاركين باحترام الآداب الإسلامية والتعامل اللائق مع المعلمين والطلاب.",
      "يُحظر تسجيل الجلسات أو إعادة نشر المواد التعليمية دون إذن مسبق من الأكاديمية.",
      "تحتفظ إدارة الأكاديمية بحق تعليق الحساب عند مخالفة قواعد السلوك أو الاستخدام الآمن.",
    ],
  },
  {
    icon: ShieldAlert,
    title: "تحديث الشروط",
    items: [
      "قد تقوم أكاديمية عاكفين بتحديث هذه الشروط والأحكام عند الحاجة لتحسين الخدمة.",
      "يسري التحديث فور نشره في هذه الصفحة، ويُعد استمرار الاستخدام موافقة عليه.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#0B1F14]" dir="rtl">
      <Navbar />

      <section className="pt-32 pb-16 bg-gradient-to-b from-[#0D2317] to-[#0B1F14] geometric-pattern">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest mb-3">
            السياسات القانونية
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold text-[#F0E6D3] mb-6">
            الشروط <span className="text-[#C9A84C]">والأحكام</span>
          </h1>
          <div className="section-divider mb-6" />
          <p className="text-[#C8B89A] text-base leading-relaxed max-w-2xl mx-auto">
            تنظّم هذه الشروط استخدام منصة أكاديمية عاكفين والاستفادة من برامجها وجلساتها التعليمية عن بُعد.
          </p>
        </div>
      </section>

      <section className="py-16 bg-[#0B1F14]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {sections.map((section) => (
            <div
              key={section.title}
              className="bg-[#162F20] rounded-2xl p-6 sm:p-8 border border-[#C9A84C]/20"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#C9A84C]/10 border border-[#C9A84C]/25 flex items-center justify-center shrink-0">
                  <section.icon className="w-5 h-5 text-[#C9A84C]" />
                </div>
                <h2 className="text-xl font-bold text-[#F0E6D3]">{section.title}</h2>
              </div>
              <ul className="space-y-3 text-[#C8B89A] text-sm leading-relaxed">
                {section.items.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C9A84C] mt-2 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-6">
            <Link href="/register">
              <span className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl btn-gold text-sm font-bold cursor-pointer">
                سجّل في الأكاديمية <ArrowLeft className="w-4 h-4" />
              </span>
            </Link>
            <Link href="/privacy">
              <span className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl btn-outline-gold text-sm font-bold cursor-pointer">
                اطّلع على سياسة الخصوصية
              </span>
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

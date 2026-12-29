import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Shield, Lock, Database, Eye, Mail, ArrowLeft } from "lucide-react";
import { useGetPublicStats } from "@workspace/api-client-react";

const sections = [
  {
    icon: Database,
    title: "البيانات التي نجمعها",
    items: [
      "المعلومات الأساسية عند إنشاء الحساب مثل الاسم، البريد الإلكتروني، ورقم الجوال (اختياري).",
      "البيانات التعليمية مثل مستوى الحفظ، السور والأجزاء المنجزة، الحضور، والتقييمات الدورية.",
      "الرسائل والاستفسارات المرسلة عبر نموذج التواصل أو نظام المراسلة الداخلي في المنصة.",
    ],
  },
  {
    icon: Eye,
    title: "كيف نستخدم بياناتك",
    items: [
      "تنظيم الجلسات التعليمية المباشرة وربط الطالب بالمعلم المناسب.",
      "إعداد تقارير التقدم الدوري ومشاركتها مع الطالب وولي الأمر المرتبط به فقط.",
      "الرد على الاستفسارات وتحسين جودة المناهج والخدمات التعليمية.",
    ],
  },
  {
    icon: Lock,
    title: "حماية وأمان البيانات",
    items: [
      "يتم تشفير كلمات المرور باستخدام خوارزميات تجزئة حديثة ولا يمكن الاطلاع عليها.",
      "تعتمد المنصة على جلسات آمنة محمية بصلاحيات صارمة لكل دور (طالب، معلم، ولي أمر، إدارة).",
      "لا نبيع أو نشارك بياناتك الشخصية مع أي جهة خارجية لأغراض تسويقية.",
    ],
  },
  {
    icon: Shield,
    title: "حقوق المستخدم",
    items: [
      "يمكنك الاطلاع على بيانات حسابك وتحديثها في أي وقت من صفحة إعدادات الحساب.",
      "يحق لك طلب تصحيح أو حذف بياناتك الشخصية عبر التواصل المباشر مع إدارة الأكاديمية.",
      "تخضع هذه السياسة للمراجعة والتحديث الدوري بما يتوافق مع أفضل ممارسات الخصوصية.",
    ],
  },
];

export default function PrivacyPage() {
  const { data } = useGetPublicStats();
  const email = data?.academy?.email ?? "info@akfeen.com";

  return (
    <div className="min-h-screen bg-[#0B1F14]" dir="rtl">
      <Navbar />

      <section className="pt-32 pb-16 bg-gradient-to-b from-[#0D2317] to-[#0B1F14] geometric-pattern">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest mb-3">
            السياسات القانونية
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold text-[#F0E6D3] mb-6">
            سياسة <span className="text-[#C9A84C]">الخصوصية</span>
          </h1>
          <div className="section-divider mb-6" />
          <p className="text-[#C8B89A] text-base leading-relaxed max-w-2xl mx-auto">
            نلتزم في أكاديمية عاكفين بحماية خصوصية طلابنا وأولياء الأمور والمعلمين والحفاظ على سرية بياناتهم التعليمية والشخصية.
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

          <div className="bg-[#162F20] rounded-2xl p-6 sm:p-8 border border-[#C9A84C]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#C9A84C] mt-1 shrink-0" />
              <div>
                <h3 className="text-[#F0E6D3] font-bold text-base mb-1">
                  للاستفسارات المتعلقة بالخصوصية
                </h3>
                <p className="text-[#C8B89A] text-sm">
                  يمكنك مراسلتنا عبر{" "}
                  <a
                    href={`mailto:${email}`}
                    dir="ltr"
                    className="text-[#C9A84C] hover:underline"
                  >
                    {email}
                  </a>
                </p>
              </div>
            </div>
            <Link href="/contact">
              <span className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl btn-outline-gold text-sm font-bold cursor-pointer shrink-0">
                تواصل معنا <ArrowLeft className="w-4 h-4" />
              </span>
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

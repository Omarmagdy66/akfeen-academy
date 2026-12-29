import { Link } from "wouter";
import { Phone, Mail, MapPin, MessageSquare, Download } from "lucide-react";
import { useGetPublicStats } from "@workspace/api-client-react";
import AkfeenLogo from "@/components/AkfeenLogo";

export default function Footer() {
  const { data } = useGetPublicStats();
  const email = data?.academy?.email ?? "info@akfeen.com";
  const phone = data?.academy?.phone ?? "+966 50 000 0000";
  const description =
    data?.academy?.description ??
    "أكاديمية عاكفين منصة تعليمية إسلامية متخصصة في تعليم القرآن الكريم وعلومه لجميع المستويات والأعمار.";
  const phoneHref = `tel:${phone.replace(/[^\d+]/g, "")}`;

  return (
    <footer className="bg-[#070F0A] border-t border-[#C9A84C]/20 pt-14 sm:pt-16 pb-8" data-testid="footer">
      {/* Islamic Geometric Divider (RTL-correct gradients) */}
      <div className="flex items-center gap-3 sm:gap-4 justify-center mb-10 sm:mb-12 px-4">
        <div className="h-px flex-1 max-w-xs bg-gradient-to-l from-transparent to-[#C9A84C]/45" />
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#C9A84C]" />
          <span className="naskh text-[#C9A84C] text-base sm:text-lg whitespace-nowrap">
            بسم الله الرحمن الرحيم
          </span>
          <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#C9A84C]" />
        </div>
        <div className="h-px flex-1 max-w-xs bg-gradient-to-r from-transparent to-[#C9A84C]/45" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10 mb-10 sm:mb-12">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-1">
            <Link href="/" className="inline-flex mb-5 hover:opacity-95 transition-opacity">
              <AkfeenLogo variant="horizontal" size="md" subtitle="أكاديمية القرآن الكريم" />
            </Link>
            <p className="text-[#C8B89A] text-sm leading-relaxed mb-5">
              {description}
            </p>
            <div className="flex items-center gap-3">
              <a
                href={`mailto:${email}`}
                aria-label="البريد الإلكتروني"
                className="w-11 h-11 rounded-xl bg-[#162F20] hover:bg-[#C9A84C]/20 border border-[#C9A84C]/25 flex items-center justify-center text-[#C9A84C] transition-colors"
                data-testid="link-footer-email"
              >
                <Mail className="w-4 h-4" />
              </a>
              <a
                href={phoneHref}
                aria-label="الاتصال الهاتفي"
                className="w-11 h-11 rounded-xl bg-[#162F20] hover:bg-[#C9A84C]/20 border border-[#C9A84C]/25 flex items-center justify-center text-[#C9A84C] transition-colors"
                data-testid="link-footer-phone"
              >
                <Phone className="w-4 h-4" />
              </a>
              <Link
                href="/contact"
                aria-label="راسلنا"
                className="w-11 h-11 rounded-xl bg-[#162F20] hover:bg-[#C9A84C]/20 border border-[#C9A84C]/25 flex items-center justify-center text-[#C9A84C] transition-colors"
                data-testid="link-footer-contact"
              >
                <MessageSquare className="w-4 h-4" />
              </Link>
            </div>
            <a
              href="/api/public/download-app"
              className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-300 text-sm font-bold transition-colors"
              data-testid="link-footer-download-app"
            >
              <Download className="w-4 h-4" />
              تحميل تطبيق الأندرويد (APK)
            </a>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-[#C9A84C] font-bold text-base mb-4 flex items-center gap-2">
              <span className="w-1 h-5 bg-[#C9A84C] rounded-full block" />
              روابط سريعة
            </h4>
            <ul className="space-y-1">
              {[
                { href: "/about", label: "عن الأكاديمية" },
                { href: "/programs", label: "البرامج الدراسية" },
                { href: "/packages", label: "الباقات والأسعار" },
                { href: "/teachers", label: "هيئة التدريس" },
                { href: "/book-trial", label: "حجز حصة تجريبية" },
                { href: "/testimonials", label: "آراء الطلاب" },
                { href: "/faq", label: "الأسئلة الشائعة" },
                { href: "/verify", label: "التحقق من الشهادات" },
              ].map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex items-center gap-2 py-1.5 text-[#C8B89A] hover:text-[#C9A84C] text-sm transition-colors"
                  >
                    <span className="w-1 h-1 rounded-full bg-[#C9A84C]/60" />
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Programs */}
          <div>
            <h4 className="text-[#C9A84C] font-bold text-base mb-4 flex items-center gap-2">
              <span className="w-1 h-5 bg-[#C9A84C] rounded-full block" />
              البرامج التعليمية
            </h4>
            <ul className="space-y-1">
              {[
                { href: "/programs#hifz", label: "حفظ القرآن الكريم" },
                { href: "/programs#tajweed", label: "أحكام التجويد" },
                { href: "/programs#reading", label: "تعلم القراءة" },
                { href: "/programs#islamic", label: "الدراسات الإسلامية" },
              ].map((program) => (
                <li key={program.href}>
                  <Link
                    href={program.href}
                    className="inline-flex items-center gap-2 py-1.5 text-[#C8B89A] hover:text-[#C9A84C] text-sm transition-colors"
                  >
                    <span className="w-1 h-1 rounded-full bg-[#C9A84C]/60" />
                    {program.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-[#C9A84C] font-bold text-base mb-4 flex items-center gap-2">
              <span className="w-1 h-5 bg-[#C9A84C] rounded-full block" />
              تواصل معنا
            </h4>
            <ul className="space-y-3">
              <li className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#C9A84C] shrink-0" />
                <a
                  href={phoneHref}
                  dir="ltr"
                  className="py-1 text-[#C8B89A] hover:text-[#C9A84C] text-sm transition-colors"
                >
                  {phone}
                </a>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#C9A84C] shrink-0" />
                <a
                  href={`mailto:${email}`}
                  dir="ltr"
                  className="py-1 text-[#C8B89A] hover:text-[#C9A84C] text-sm break-all transition-colors"
                >
                  {email}
                </a>
              </li>
              <li className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#C9A84C] mt-0.5 shrink-0" />
                <span className="text-[#C8B89A] text-sm">المملكة العربية السعودية، الرياض</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom */}
        <div className="border-t border-[#C9A84C]/15 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-right">
          <p className="text-[#C8B89A]/80 text-sm">
            © {new Date().getFullYear()} أكاديمية عاكفين. جميع الحقوق محفوظة.
          </p>
          <div className="flex items-center gap-5">
            <Link
              href="/privacy"
              className="py-2 text-[#C8B89A]/80 hover:text-[#C9A84C] text-sm transition-colors"
            >
              سياسة الخصوصية
            </Link>
            <Link
              href="/terms"
              className="py-2 text-[#C8B89A]/80 hover:text-[#C9A84C] text-sm transition-colors"
            >
              الشروط والأحكام
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

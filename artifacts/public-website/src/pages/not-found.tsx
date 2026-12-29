import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Compass, ArrowRight, MessageSquare } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#0B1F14] flex flex-col" dir="rtl">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-4 pt-28 pb-20 geometric-pattern">
        <div className="max-w-lg w-full text-center bg-[#162F20] rounded-3xl p-6 sm:p-10 border border-[#C9A84C]/25 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-[#C9A84C]/10 border border-[#C9A84C]/30 flex items-center justify-center mx-auto mb-6">
            <Compass className="w-8 h-8 text-[#C9A84C]" />
          </div>
          <p className="text-5xl sm:text-6xl font-black text-[#C9A84C] mb-3">404</p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F0E6D3] mb-3">
            الصفحة غير موجودة
          </h1>
          <p className="text-[#C8B89A] text-sm leading-relaxed mb-8">
            عذراً، لم نتمكن من العثور على الصفحة التي تبحث عنها. ربما تم نقلها أو حذفها أو أن الرابط غير صحيح.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-xl btn-gold text-sm font-bold"
              data-testid="button-404-home"
            >
              <ArrowRight className="w-4 h-4" />
              العودة للرئيسية
            </Link>
            <Link
              href="/contact"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-xl btn-outline-gold text-sm font-bold"
              data-testid="button-404-contact"
            >
              <MessageSquare className="w-4 h-4" />
              تواصل معنا
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

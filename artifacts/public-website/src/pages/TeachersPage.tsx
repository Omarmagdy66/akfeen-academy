import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AnimatedSection from "@/components/AnimatedSection";
import {
  Star,
  Users,
  ArrowLeft,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  GraduationCap,
} from "lucide-react";
import { useGetPublicTeachers } from "@workspace/api-client-react";

const qualifications = [
  "حفاظ لكتاب الله بالسند الصحيح",
  "خريجو أرقى الجامعات الإسلامية",
  "خبرة متميزة في التعليم عن بُعد",
  "اجتازوا اختبارات تأهيل صارمة",
  "يتلقون تدريباً مستمراً ودورياً",
  "ملتزمون بمعايير الجودة التعليمية",
];

function getInitial(name: string): string {
  const cleaned = name
    .replace(/^(الشيخ|الشيخة|الأستاذة|الأستاذ|د\.|أ\.)\s+/u, "")
    .trim();
  return cleaned.charAt(0) || name.trim().charAt(0) || "م";
}

function getSpecialties(specialization: string | null | undefined): string[] {
  if (!specialization) return ["تحفيظ وتجويد"];
  const items = specialization
    .split(/[،,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length > 0 ? items : ["تحفيظ وتجويد"];
}

export default function TeachersPage() {
  const { data, isLoading, isError, refetch } = useGetPublicTeachers();
  const teachers = data?.teachers ?? [];

  return (
    <div className="min-h-screen bg-[#0B1F14]" dir="rtl">
      <Navbar />

      {/* Hero */}
      <section className="pt-32 pb-20 bg-gradient-to-b from-[#0D2317] to-[#0B1F14] geometric-pattern">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <AnimatedSection>
            <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest mb-3">
              هيئة التدريس
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#F0E6D3] mb-6">
              نخبة من <span className="text-[#C9A84C]">المعلمين</span>
            </h1>
            <div className="section-divider mb-8" />
            <p className="text-lg text-[#C8B89A] leading-relaxed max-w-2xl mx-auto">
              كل معلم في عاكفين اُنتقي بعناية فائقة — حافظ للقرآن، مُجاز بالسند الصحيح، ومتميز في أساليب التعليم الحديثة
            </p>
          </AnimatedSection>
        </div>
      </section>

      {/* Qualifications Bar */}
      <section className="py-12 bg-[#112A1B] border-y border-[#C9A84C]/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <AnimatedSection>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {qualifications.map((q, i) => (
                <div key={i} className="flex items-center gap-2" data-testid={`qual-${i}`}>
                  <CheckCircle className="w-4 h-4 text-[#C9A84C] shrink-0" />
                  <span className="text-[#C8B89A] text-xs">{q}</span>
                </div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* Teachers Grid */}
      <section className="py-20 bg-[#0B1F14]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-[380px] rounded-2xl bg-[#162F20]/70 border border-[#C9A84C]/15 animate-pulse"
                />
              ))}
            </div>
          ) : isError ? (
            <div className="max-w-md mx-auto bg-[#162F20] rounded-2xl p-8 border border-red-500/25 text-center">
              <AlertTriangle className="w-10 h-10 text-red-400 mx-auto mb-3" />
              <h3 className="text-[#F0E6D3] font-bold text-lg mb-2">
                تعذر تحميل قائمة المعلمين
              </h3>
              <p className="text-[#C8B89A] text-sm mb-6">
                حدث خطأ أثناء الاتصال بالخادم، يرجى المحاولة مرة أخرى.
              </p>
              <button
                onClick={() => refetch()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl btn-outline-gold text-sm font-bold"
              >
                <RefreshCw className="w-4 h-4" />
                إعادة المحاولة
              </button>
            </div>
          ) : teachers.length === 0 ? (
            <div className="max-w-md mx-auto bg-[#162F20] rounded-2xl p-10 border border-[#C9A84C]/20 text-center">
              <GraduationCap className="w-10 h-10 text-[#C9A84C] mx-auto mb-3" />
              <h3 className="text-[#F0E6D3] font-bold text-lg mb-2">
                لا يوجد معلمون متاحون حالياً
              </h3>
              <p className="text-[#C8B89A] text-sm mb-6">
                تواصل معنا وسيساعدك فريقنا في تنسيق معلم مناسب لك.
              </p>
              <Link href="/contact">
                <span className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl btn-gold text-sm font-bold cursor-pointer">
                  تواصل معنا
                </span>
              </Link>
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 gap-8 ${
                teachers.length === 1
                  ? "max-w-md mx-auto"
                  : teachers.length === 2
                    ? "md:grid-cols-2 max-w-4xl mx-auto"
                    : "md:grid-cols-2 lg:grid-cols-3"
              }`}
            >
              {teachers.map((teacher, i) => {
                const rating5 =
                  teacher.rating > 0
                    ? Math.min(5, Math.max(1, Number((teacher.rating / 20).toFixed(1))))
                    : 5.0;
                const specialties = getSpecialties(teacher.specialization);

                return (
                  <AnimatedSection key={teacher.id} delay={i * 80}>
                    <div
                      className="bg-[#162F20] rounded-2xl border border-[#C9A84C]/15 overflow-hidden card-hover h-full flex flex-col"
                      data-testid={`teacher-${teacher.id}`}
                    >
                      {/* Header */}
                      <div className="bg-gradient-to-br from-[#112A1B] to-[#0B1F14] p-6 text-center relative overflow-hidden">
                        <div className="absolute inset-0 geometric-pattern opacity-30" />
                        <div className="relative">
                          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#C9A84C] to-[#E2C06E] mx-auto mb-4 flex items-center justify-center text-[#0B1F14] font-black text-2xl shadow-lg">
                            {getInitial(teacher.name)}
                          </div>
                          <h3 className="text-[#F0E6D3] font-bold text-lg mb-1">
                            {teacher.name}
                          </h3>
                          <p className="text-[#C9A84C] text-sm font-medium mb-3">
                            {teacher.specialization || "معلم قرآن وتجويد"}
                          </p>
                          <div className="flex items-center justify-center gap-1">
                            {Array.from({ length: 5 }).map((_, j) => (
                              <Star
                                key={j}
                                className={`w-3.5 h-3.5 ${
                                  j < Math.round(rating5)
                                    ? "text-[#C9A84C] fill-[#C9A84C]"
                                    : "text-[#C9A84C]/30"
                                }`}
                              />
                            ))}
                            <span className="text-[#C9A84C] text-xs font-bold ms-1">
                              {rating5.toFixed(1)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="p-6 flex flex-col flex-1">
                        {/* Live Student Count */}
                        <div className="bg-[#0B1F14]/50 rounded-xl p-3 text-center mb-5 flex items-center justify-center gap-2">
                          <Users className="w-4 h-4 text-[#C9A84C]" />
                          <span className="text-[#C8B89A] text-xs">
                            <span className="text-[#C9A84C] font-bold text-base me-1.5">
                              {teacher.totalStudents}
                            </span>
                            طالب يدرس حالياً
                          </span>
                        </div>

                        {/* Bio */}
                        <p className="text-[#C8B89A] text-sm leading-relaxed mb-4 flex-1">
                          {teacher.bio ||
                            "معلم متخصص في تعليم القرآن الكريم وأحكام التجويد بأساليب تربوية حديثة."}
                        </p>

                        {/* Specialties */}
                        <div className="flex flex-wrap gap-2 mb-6">
                          {specialties.map((s, j) => (
                            <span
                              key={j}
                              className="px-2.5 py-1 rounded-full bg-[#C9A84C]/10 border border-[#C9A84C]/20 text-[#C9A84C] text-xs font-medium"
                            >
                              {s}
                            </span>
                          ))}
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">
                          <Link
                            href={`/book-trial?teacherId=${teacher.id}`}
                            className="flex-1 inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-xl btn-gold text-sm font-bold"
                          >
                            حصة تجريبية
                          </Link>
                          <Link
                            href={`/register?teacherId=${teacher.id}`}
                            className="flex-1 inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-xl btn-outline-gold text-sm font-bold"
                            data-testid={`button-book-${teacher.id}`}
                          >
                            التسجيل معه
                          </Link>
                        </div>
                      </div>
                    </div>
                  </AnimatedSection>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-[#0D2317] geometric-pattern">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <AnimatedSection>
            <h2 className="text-3xl font-bold text-[#F0E6D3] mb-4">
              هل أنت مؤهل للتدريس؟
            </h2>
            <p className="text-[#C8B89A] mb-8">
              نبحث دائماً عن أفضل المعلمين للانضمام لعائلة عاكفين
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                href="/contact?subject=teacher"
                data-testid="button-teacher-apply"
              >
                <span className="inline-flex items-center gap-2 px-8 py-4 rounded-xl btn-gold text-base font-bold cursor-pointer">
                  انضم كمعلم <ArrowLeft className="w-5 h-5" />
                </span>
              </Link>
              <Link href="/register" data-testid="button-teacher-register">
                <span className="inline-flex items-center gap-2 px-8 py-4 rounded-xl btn-outline-gold text-base font-bold cursor-pointer">
                  سجّل كطالب
                </span>
              </Link>
            </div>
          </AnimatedSection>
        </div>
      </section>

      <Footer />
    </div>
  );
}

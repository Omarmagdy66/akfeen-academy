export type ParentNotifType = "homework" | "session" | "evaluation" | "attendance" | "subscription";

export interface ChildProfile {
  id: number;
  name: string;
  age: string;
  teacher: string;
  package: string;
  joinedDate: string;
  currentJuz: number;
  currentSurah: string;
  hifzPct: number;
  memorizedJuz: number;
  reviewingJuz: number;
  streak: number;
  attendanceRate: number;
  totalSessions: number;
  completedSessions: number;
  missedSessions: number;
  tajweedScore: number;
  memorizationScore: number;
  homeworkRate: number;
  level: string;
  badge?: string;
}

export interface ParentSession {
  id: number; childId: number; childName: string;
  date: string; time: string; duration: string;
  teacher: string; surah: string; status: "قادمة" | "مكتملة" | "ملغاة";
  attended?: boolean;
}

export interface ParentHw {
  id: number; childId: number; childName: string;
  title: string; surah: string; assignedDate: string; dueDate: string;
  status: "نشط" | "مكتمل" | "متأخر";
  teacherNote: string;
  audioRecording?: boolean;
}

export interface ParentEval {
  id: number; childId: number; childName: string; date: string;
  surah: string; tajweed: number; memorization: number; attention: number;
  teacherNote: string; homework: string;
}

export interface ParentNotif {
  id: number; type: ParentNotifType; childId?: number; childName?: string;
  text: string; time: string; read: boolean;
}

export const parentProfile = {
  name: "أبو محمد الغامدي",
  childrenCount: 2,
  linkedDate: "أكتوبر ٢٠٢٥",
};

export const children: ChildProfile[] = [
  {
    id: 1, name: "محمد عبدالله", age: "١٢ سنة",
    teacher: "الشيخ أحمد الغامدى",
    package: "الذهبية", joinedDate: "أكتوبر ٢٠٢٥",
    currentJuz: 3, currentSurah: "سورة البقرة (٢٦٠–٢٨٦)",
    hifzPct: 27, memorizedJuz: 8, reviewingJuz: 1,
    streak: 12, attendanceRate: 92,
    totalSessions: 24, completedSessions: 22, missedSessions: 2,
    tajweedScore: 87, memorizationScore: 88, homeworkRate: 80,
    level: "متوسط", badge: "نجم فائق",
  },
  {
    id: 2, name: "آية", age: "٩ سنوات",
    teacher: "الأستاذة منى الشهري",
    package: "الفضية", joinedDate: "فبراير ٢٠٢٦",
    currentJuz: 1, currentSurah: "سورة الفاتحة — مراجعة",
    hifzPct: 3, memorizedJuz: 1, reviewingJuz: 0,
    streak: 28, attendanceRate: 100,
    totalSessions: 14, completedSessions: 14, missedSessions: 0,
    tajweedScore: 92, memorizationScore: 85, homeworkRate: 95,
    level: "مبتدئة", badge: "حضور مثالي",
  },
];

export const parentSessions: ParentSession[] = [
  { id: 1, childId: 1, childName: "محمد", date: "الاثنين ١٩ مايو", time: "١٠:٠٠ ص", duration: "٤٥ دقيقة", teacher: "الشيخ أحمد", surah: "سورة البقرة", status: "قادمة" },
  { id: 2, childId: 2, childName: "آية",    date: "الثلاثاء ٢٠ مايو", time: "٤:٠٠ م", duration: "٤٥ دقيقة", teacher: "الأستاذة منى", surah: "سورة الفاتحة", status: "قادمة" },
  { id: 3, childId: 1, childName: "محمد", date: "الأربعاء ٢١ مايو", time: "١٠:٠٠ ص", duration: "٤٥ دقيقة", teacher: "الشيخ أحمد", surah: "سورة آل عمران", status: "قادمة" },
  { id: 4, childId: 1, childName: "محمد", date: "الجمعة ١٦ مايو", time: "١٠:٠٠ ص", duration: "٤٥ دقيقة", teacher: "الشيخ أحمد", surah: "سورة البقرة", status: "مكتملة", attended: true },
  { id: 5, childId: 2, childName: "آية",    date: "الخميس ١٥ مايو", time: "٤:٠٠ م", duration: "٤٥ دقيقة", teacher: "الأستاذة منى", surah: "سورة الفاتحة", status: "مكتملة", attended: true },
  { id: 6, childId: 1, childName: "محمد", date: "الاثنين ١٢ مايو", time: "١٠:٠٠ ص", duration: "٤٥ دقيقة", teacher: "الشيخ أحمد", surah: "سورة البقرة", status: "مكتملة", attended: true },
  { id: 7, childId: 2, childName: "آية",    date: "الأربعاء ١١ مايو", time: "٤:٠٠ م", duration: "٤٥ دقيقة", teacher: "الأستاذة منى", surah: "سورة الفاتحة", status: "مكتملة", attended: true },
  { id: 8, childId: 1, childName: "محمد", date: "الخميس ٨ مايو", time: "١٠:٠٠ ص", duration: "٤٠ دقيقة", teacher: "الشيخ أحمد", surah: "سورة البقرة", status: "مكتملة", attended: true },
  { id: 9, childId: 1, childName: "محمد", date: "الاثنين ٥ مايو", time: "١٠:٠٠ ص", duration: "٤٥ دقيقة", teacher: "الشيخ أحمد", surah: "سورة البقرة", status: "مكتملة", attended: true },
  { id: 10, childId: 2, childName: "آية",   date: "الثلاثاء ٤ مايو", time: "٤:٠٠ م", duration: "٤٥ دقيقة", teacher: "الأستاذة منى", surah: "سورة الفاتحة", status: "مكتملة", attended: true },
  { id: 11, childId: 1, childName: "محمد", date: "الاثنين ٢ مايو", time: "١٠:٠٠ ص", duration: "٤٥ دقيقة", teacher: "الشيخ أحمد", surah: "سورة البقرة", status: "ملغاة", attended: false },
  { id: 12, childId: 2, childName: "آية",   date: "الأربعاء ٣ مايو", time: "٤:٠٠ م", duration: "٤٥ دقيقة", teacher: "الأستاذة منى", surah: "سورة الفاتحة", status: "مكتملة", attended: true },
];

export const parentHomework: ParentHw[] = [
  { id: 1, childId: 1, childName: "محمد", title: "حفظ البقرة (٢٦٠–٢٧٥)", surah: "البقرة", assignedDate: "١٦ مايو", dueDate: "٢١ مايو", status: "نشط", teacherNote: "يجب الحفظ ممتاز مع الانتباه والتدبير", audioRecording: true },
  { id: 2, childId: 2, childName: "آية",    title: "مراجعة سورة الفاتحة ممتازة", surah: "الفاتحة", assignedDate: "١٦ مايو", dueDate: "٢٠ مايو", status: "نشط", teacherNote: "ركّزي على أحكام المد والمدود", audioRecording: true },
  { id: 3, childId: 1, childName: "محمد", title: "مراجعة البقرة (٢٠٠–٢٤٠)", surah: "البقرة", assignedDate: "١٢ مايو", dueDate: "١٧ مايو", status: "مكتمل", teacherNote: "أداء ممتاز في المراجعة", audioRecording: true },
  { id: 4, childId: 2, childName: "آية",    title: "مراجعة سورة الفاتحة", surah: "الفاتحة", assignedDate: "١١ مايو", dueDate: "١٧ مايو", status: "مكتمل", teacherNote: "تحسن ملحوظ في النطق", audioRecording: true },
  { id: 5, childId: 1, childName: "محمد", title: "حفظ آل عمران (١–٢٠)", surah: "آل عمران", assignedDate: "١٠ مايو", dueDate: "١٦ مايو", status: "مكتمل", teacherNote: "تقدم ممتاز في الحفظ", audioRecording: true },
  { id: 6, childId: 1, childName: "محمد", title: "مراجعة البقرة (١٨٠–٢٠٠)", surah: "البقرة", assignedDate: "١٦ مايو", dueDate: "٢٣ مايو", status: "نشط", teacherNote: "يجب الاهتمام بالمدود والنظر", audioRecording: true },
];

export const parentEvaluations: ParentEval[] = [
  { id: 1, childId: 1, childName: "محمد", date: "١٦ مايو", surah: "البقرة (٢٤٠–٢٦٠)", tajweed: 90, memorization: 88, attention: 95,
    teacherNote: "أداء ممتاز في هذه الجلسة. التجويد ممتاز والحفظ قوي. مادا يحتاج للتحسين: ركف مدي في المدي الطويل والآيات التي تحتوي على أحكام الإدغام.",
    homework: "حفظ البقرة (٢٦٠–٢٧٥)" },
  { id: 2, childId: 2, childName: "آية",    date: "١٥ مايو", surah: "الفاتحة", tajweed: 92, memorization: 85, attention: 90,
    teacherNote: "آية ممتاز جداً. صوتها جميل وتلاوتها دقيقة. القدم ملحوظ في النطق ووقفاتها. المالامه لما نشرلها: يمكن للعائلة المساعدة في المراجعة اليومية.",
    homework: "مراجعة سورة الفاتحة ممتازة" },
  { id: 3, childId: 1, childName: "محمد", date: "١٤ مايو", surah: "البقرة (٢٠٠–٢٢٠)", tajweed: 82, memorization: 85, attention: 90,
    teacherNote: "جيد جداً. أحكام الغنة تحتاج مزيد من التطبيق في موضعين. الحفظ والمراجعة في مسار صعب. الواجب يجب إجراؤه بالتدبير.",
    homework: "مراجعة البقرة (٢٠٠–٢٢٠)" },
  { id: 4, childId: 2, childName: "آية",    date: "١٣ مايو", surah: "الفاتحة", tajweed: 88, memorization: 82, attention: 88,
    teacherNote: "الفتاحة يجيب مراجعات يومية. هناك تحسن في المخرجين. الواجب مكتمل وموفق.",
    homework: "مراجعة موضعين في الفاتحة" },
  { id: 5, childId: 1, childName: "محمد", date: "١٢ مايو", surah: "البقرة (١٦٠–١٨٠)", tajweed: 80, memorization: 83, attention: 88,
    teacherNote: "جيد جداً. يحتاج مزيد من التكرار في الآيات التي تحتوي على مالكة الأحرف. الواجب يجب اجتهامه لديك.",
    homework: "حفظ البقرة (١٦٠–١٨٠)" },
  { id: 6, childId: 2, childName: "آية",    date: "١١ مايو", surah: "الفاتحة", tajweed: 90, memorization: 87, attention: 92,
    teacherNote: "ممتاز في مخرجين الفاتحة. التلاوت فوق الماملوف. النطق والحالات النمرية ممتازة. يمكن للوالد المساعدة في المراجعة اليومية.",
    homework: "مراجعة موضعين في الفاتحة" },
];

export const parentNotifications: ParentNotif[] = [
  { id: 1, type: "evaluation", childId: 1, childName: "محمد", text: "الشيخ أحمد قدم تقييماً لجلسة محمد الماضية. الأداء ممتاز.", time: "منذ ٣ ساعات", read: false },
  { id: 2, type: "homework",     childId: 2, childName: "آية",    text: "واجب جديد مقيم لآية. ينتهي اليوم.", time: "منذ ٦ ساعات", read: false },
  { id: 3, type: "session",      childId: 1, childName: "محمد", text: "تذكير: جلسة محمد غداً ساعة ١٠ صباحاً.", time: "منذ ࡡ٠ ساعات", read: false },
  { id: 4, type: "attendance",   childId: 1, childName: "محمد", text: "محمد تغيب عن جلسة التمرين ولم يسبب مشغلة.", time: "منذ يومين", read: true },
  { id: 5, type: "subscription", childId: 1, childName: "محمد", text: "الباقة الذهبية لمحمد تنتهي بعد ٧ أيام.", time: "منذ ٣ أيام", read: true },
  { id: 6, type: "session",      childId: 2, childName: "آية",    text: "تذكير: جلسة آية غداً ممهند.", time: "منذ يوم واحد", read: false },
  { id: 7, type: "evaluation",   childId: 2, childName: "آية",    text: "الأستاذة منى قدمت تقييماً لآية. نتيجة ممتاز.", time: "منذ يومين", read: true },
];

export const parentMessages = [
  {
    id: 1, from: "الشيخ أحمد الغامدي", preview: "مراجعة محمد في الواجب الشهرية ممتازة. يُنصح بالمواصلة.", time: "منذ ساعة", unread: true,
  },
  {
    id: 2, from: "الأستاذة منى الشهري", preview: "آية ممتاز ومبتهج. رمفوا لها فهو متميزة.", time: "منذ ٣ ساعات", unread: true,
  },
  {
    id: 3, from: "إدارة عاكفين", preview: "الباقة الذهبية لمحمد لم يدفع بعد. ينبيه الالتصاق.", time: "منذ ٢ أيام", unread: true,
  },
  {
    id: 4, from: "الشيخ أحمد الغامدي", preview: "الشيخ متواجد ولكن يبشر القلق. الله يقيك.", time: "منذ يوم واحد", unread: false,
  },
];

export const weeklyAttendance = [
  { week: "الأسبوع الأول",  محمد: { present: 2, absent: 1 }, آية: { present: 2, absent: 0 } },
  { week: "الأسبوع الثاني", محمد: { present: 3, absent: 0 }, آية: { present: 3, absent: 0 } },
  { week: "الأسبوع الثالث", محمد: { present: 3, absent: 0 }, آية: { present: 3, absent: 0 } },
  { week: "الأسبوع الرابع", محمد: { present: 3, absent: 0 }, آية: { present: 3, absent: 0 } },
];

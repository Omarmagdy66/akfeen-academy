export type SSessionStatus = "قادمة" | "مكتملة" | "ملغاة" | "جارية";
export type HomeworkStatus = "معلق" | "قيد التنفيذ" | "مكتمل" | "متأخر";
export type HomeworkPriority = "عالية" | "متوسطة" | "منخفضة";
export type JuzStatus = "memorized" | "reviewing" | "in_progress" | "not_started";
export type AchievementStatus = "earned" | "in_progress" | "locked";

export interface StudentSession {
  id: number; date: string; time: string; duration: string;
  teacher: string; surah: string; status: SSessionStatus;
  teacherNote?: string; homeworkAssigned?: string;
  evaluation?: { tajweed: number; memorization: number; attention: number };
}
export interface HomeworkItem {
  id: number; title: string; surah: string; assignedDate: string;
  dueDate: string; priority: HomeworkPriority; status: HomeworkStatus;
  instructions: string; audioRequired?: boolean;
}
export interface JuzData { juz: number; status: JuzStatus; pct: number; }
export interface Achievement {
  id: number; title: string; icon: string; description: string;
  status: AchievementStatus; earnedDate?: string;
  progress?: number; maxProgress?: number;
  category: "streak" | "sessions" | "memorization" | "attendance";
}

export const studentProfile = {
  name: "محمد عبدالله الغامدي",
  package: "الذهبية",
  teacher: "الشيخ أحمد الغامدي",
  joinedDate: "أكتوبر ٢٠٢٥",
  streak: 12,
  bestStreak: 14,
  totalSessions: 24,
  nextSession: {
    date: "الاثنين، ١٩ مايو",
    time: "١٠:٠٠ ص",
    endTime: "١٠:٤٥ ص",
    surah: "سورة البقرة (٢٦٠–٢٨٦)",
    teacher: "الشيخ أحمد الغامدي",
  },
};

export const studentSessions: StudentSession[] = [
  { id:1,  date:"الاثنين ١٩ مايو",   time:"١٠:٠٠ ص", duration:"٤٥ د", teacher:"الشيخ أحمد الغامدي", surah:"البقرة (٢٦٠–٢٨٦)",             status:"قادمة" },
  { id:2,  date:"الأربعاء ٢١ مايو",  time:"١٠:٠٠ ص", duration:"٤٥ د", teacher:"الشيخ أحمد الغامدي", surah:"آل عمران (١–١٠)",               status:"قادمة" },
  { id:3,  date:"الجمعة ٢٣ مايو",    time:"١١:٠٠ ص", duration:"٤٥ د", teacher:"الشيخ أحمد الغامدي", surah:"مراجعة الجزء الثالث",           status:"قادمة" },
  { id:4,  date:"الجمعة ١٦ مايو",    time:"١٠:٠٠ ص", duration:"٤٥ د", teacher:"الشيخ أحمد الغامدي", surah:"البقرة (٢٤٠–٢٦٠)",             status:"مكتملة", teacherNote:"أداء ممتاز في التجويد. ركّز على أحكام المد في الآيات الأخيرة. الحفظ قوي جداً واصل.", homeworkAssigned:"حفظ البقرة ٢٦٠–٢٧٥", evaluation:{tajweed:90,memorization:88,attention:95} },
  { id:5,  date:"الاثنين ١٢ مايو",   time:"١٠:٠٠ ص", duration:"٤٥ د", teacher:"الشيخ أحمد الغامدي", surah:"البقرة (٢٢٠–٢٤٠)",             status:"مكتملة", teacherNote:"جيد جداً. أحكام الغنة تحتاج تطبيقاً أدق في موضعين. بشكل عام أداء متميز.", homeworkAssigned:"مراجعة البقرة ٢٠٠–٢٤٠", evaluation:{tajweed:82,memorization:85,attention:90} },
  { id:6,  date:"الخميس ٨ مايو",     time:"١٠:٠٠ ص", duration:"٤٠ د", teacher:"الشيخ أحمد الغامدي", surah:"البقرة (١٩٠–٢٢٠)",             status:"مكتملة", teacherNote:"ممتاز. تطور ملحوظ منذ الشهر الماضي. تطبيق التجويد جيد جداً.", evaluation:{tajweed:88,memorization:92,attention:87} },
  { id:7,  date:"الاثنين ٥ مايو",    time:"١٠:٠٠ ص", duration:"٤٥ د", teacher:"الشيخ أحمد الغامدي", surah:"البقرة (١٦٠–١٩٠)",             status:"مكتملة", teacherNote:"حفظ جيد. يحتاج مزيداً من التكرار في آيات الأحكام.", evaluation:{tajweed:80,memorization:83,attention:88} },
  { id:8,  date:"الجمعة ٢ مايو",     time:"١١:٠٠ ص", duration:"٤٠ د", teacher:"الشيخ أحمد الغامدي", surah:"مراجعة الجزء الثاني كاملاً",    status:"مكتملة", teacherNote:"مراجعة ممتازة للجزء كاملاً. استمر على هذا المستوى.", evaluation:{tajweed:91,memorization:94,attention:92} },
  { id:9,  date:"الأربعاء ٣٠ أبريل", time:"١٠:٠٠ ص", duration:"٤٥ د", teacher:"الشيخ أحمد الغامدي", surah:"البقرة (١٤٠–١٦٠)",             status:"ملغاة",  teacherNote:"ألغيت بسبب ظرف طارئ. تم تعويضها في جلسة لاحقة." },
  { id:10, date:"الاثنين ٢٨ أبريل",  time:"١٠:٠٠ ص", duration:"٤٥ د", teacher:"الشيخ أحمد الغامدي", surah:"البقرة (١٢٠–١٤٢)",             status:"مكتملة", teacherNote:"أداء جيد. لاحظ تحسناً في الصفات.", evaluation:{tajweed:85,memorization:86,attention:89} },
];

export const juzProgress: JuzData[] = Array.from({ length: 30 }, (_, i) => {
  const n = i + 1;
  let status: JuzStatus; let pct: number;
  if (n <= 7)      { status = "memorized";   pct = 100; }
  else if (n === 8){ status = "reviewing";    pct = 80; }
  else if (n === 9){ status = "in_progress";  pct = 35; }
  else             { status = "not_started";  pct = 0;  }
  return { juz: n, status, pct };
});

export const hifzStats = {
  memorizedJuz: 7,
  reviewingJuz: 1,
  completionPct: 27,
  memorizedSurahs: 32,
  currentJuzLabel: "الجزء التاسع",
  currentSurah: "الأعراف",
  milestones: [
    { label: "ربع القرآن (٧.٥ جزء)",    completed: true,  progress: 100 },
    { label: "نصف القرآن (١٥ جزء)",     completed: false, progress: 54 },
    { label: "ثلاثة أرباعه (٢٢.٥ جزء)", completed: false, progress: 0 },
    { label: "ختم القرآن (٣٠ جزء)",     completed: false, progress: 0 },
  ],
};

export const studentHomework: HomeworkItem[] = [
  { id:1, title:"حفظ البقرة (٢٦٠–٢٧٥)", surah:"البقرة", assignedDate:"١٦ مايو", dueDate:"٢١ مايو", priority:"عالية",    status:"معلق",        instructions:"احفظ ١٥ آية مع تطبيق أحكام التجويد. ركّز على المد المتصل والمنفصل في هذه الآيات.", audioRequired:true },
  { id:2, title:"مراجعة الجزء الثاني",   surah:"البقرة", assignedDate:"١٢ مايو", dueDate:"٢٠ مايو", priority:"عالية",    status:"قيد التنفيذ", instructions:"راجع الجزء الثاني مرة يومياً. سجّل نفسك ثلاث مرات وأرسل أفضل تسجيل لتقييمه.", audioRequired:true },
  { id:3, title:"أول خمس آيات آل عمران", surah:"آل عمران", assignedDate:"١٦ مايو", dueDate:"٢٦ مايو", priority:"متوسطة", status:"معلق",        instructions:"ابدأ بحفظ الآيات الأولى من آل عمران. استمع للشيخ المنشاوي أولاً ثم ابدأ الحفظ آية آية." },
  { id:4, title:"مراجعة الجزء الأول",    surah:"البقرة", assignedDate:"٨ مايو",  dueDate:"١٨ مايو", priority:"منخفضة", status:"مكتمل",        instructions:"مراجعة شاملة للجزء الأول. ركّز على الآيات التي بها صفات مشددة." },
  { id:5, title:"تدريب مخارج الحروف",    surah:"—",       assignedDate:"٥ مايو",  dueDate:"١٢ مايو", priority:"متوسطة", status:"مكتمل",        instructions:"استمع لدروس مخارج الحروف من تطبيق القرآن وطبّق ما تعلمته في جلستك القادمة." },
];

export const performanceStats = {
  attendanceRate: 92,
  memorizationScore: 87,
  tajweedScore: 85,
  homeworkCompletionRate: 80,
  totalSessions: 24,
  attendedSessions: 22,
};

export const monthlyPerformance = [
  { month:"ديسمبر", attendance:88, tajweed:76, memorization:79 },
  { month:"يناير",  attendance:92, tajweed:80, memorization:83 },
  { month:"فبراير", attendance:88, tajweed:82, memorization:85 },
  { month:"مارس",   attendance:96, tajweed:83, memorization:86 },
  { month:"أبريل",  attendance:83, tajweed:85, memorization:87 },
  { month:"مايو",   attendance:96, tajweed:85, memorization:88 },
];

export const achievements: Achievement[] = [
  { id:1,  title:"أول خطوة",          icon:"⭐", description:"أكملت جلستك الأولى بنجاح",            status:"earned",      earnedDate:"أكتوبر ٢٠٢٥",  category:"sessions" },
  { id:2,  title:"سبعة أيام",          icon:"🔥", description:"حافظت على الحضور ٧ أيام متتالية",   status:"earned",      earnedDate:"نوفمبر ٢٠٢٥",  category:"streak" },
  { id:3,  title:"عشر جلسات",          icon:"📚", description:"أكملت ١٠ جلسات بنجاح",              status:"earned",      earnedDate:"نوفمبر ٢٠٢٥",  category:"sessions" },
  { id:4,  title:"الجزء الأول",        icon:"🌙", description:"أتممت حفظ الجزء الأول كاملاً",       status:"earned",      earnedDate:"ديسمبر ٢٠٢٥",  category:"memorization" },
  { id:5,  title:"حضور مثالي",         icon:"✨", description:"لم تغب عن أي جلسة لشهر كامل",       status:"earned",      earnedDate:"يناير ٢٠٢٦",   category:"attendance" },
  { id:6,  title:"٢٥ جلسة",            icon:"🏅", description:"أكملت ٢٥ جلسة بنجاح",              status:"earned",      earnedDate:"مارس ٢٠٢٦",    category:"sessions" },
  { id:7,  title:"خمسة أجزاء",         icon:"📖", description:"أتممت حفظ ٥ أجزاء من القرآن",       status:"earned",      earnedDate:"أبريل ٢٠٢٦",   category:"memorization" },
  { id:8,  title:"ربع القرآن",          icon:"🌟", description:"أتممت حفظ ٧.٥ أجزاء",              status:"earned",      earnedDate:"مايو ٢٠٢٦",    category:"memorization" },
  { id:9,  title:"ثلاثون يوماً",       icon:"🔥", description:"حافظت على ٣٠ يوماً متتالية",        status:"in_progress", progress:12, maxProgress:30, category:"streak" },
  { id:10, title:"خمسون جلسة",         icon:"🏆", description:"أكمل ٥٠ جلسة بنجاح",               status:"in_progress", progress:24, maxProgress:50, category:"sessions" },
  { id:11, title:"نصف القرآن",          icon:"💎", description:"أتمم حفظ ١٥ جزءاً من القرآن",      status:"in_progress", progress:8,  maxProgress:15, category:"memorization" },
  { id:12, title:"حافظ القرآن",         icon:"👑", description:"أتمم حفظ القرآن الكريم كاملاً",    status:"locked",                                   category:"memorization" },
];

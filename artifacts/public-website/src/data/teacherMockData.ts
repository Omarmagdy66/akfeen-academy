export type TSessionStatus = "قادمة" | "مكتملة" | "جارية" | "ملغاة";
export type StudentLevel = "مبتدئ" | "متوسط" | "متقدم";
export type StudentStatus = "active" | "needs_attention";
export type HwStatus = "pending" | "submitted" | "overdue" | "reviewed";

export interface TStudent {
  id: number; name: string; level: StudentLevel; currentJuz: number;
  progressPct: number; attendanceRate: number; lastEval: string;
  lastSession: string; status: StudentStatus; joinedDate: string;
  hwCompletionRate: number; tajweedScore: number; memorizationScore: number;
}

export interface WeeklySession {
  id: number; day: string; dayIndex: number; time: string; hour: number;
  studentId: number; studentName: string; surah: string; duration: number; status: TSessionStatus;
}

export interface PendingHw {
  id: number; studentId: number; studentName: string; title: string;
  assignedDate: string; dueDate: string; status: HwStatus; hasAudio: boolean;
}

export interface Evaluation {
  id: number; date: string; studentId: number; studentName: string;
  surah: string; tajweed: number; memorization: number; attention: number;
  note: string; homework: string;
}

export interface TMessage { id: number; from: string; preview: string; time: string; unread: boolean; }

export const teacherProfile = {
  name: "الشيخ أحمد الغامدي",
  specialization: "تجويد وحفظ القرآن الكريم",
  activeStudents: 8,
  todaySessions: 3,
  weekSessions: 11,
  pendingHomework: 4,
  attendanceRate: 91,
  rating: 4.9,
  totalSessions: 186,
  joinedDate: "يناير ٢٠٢٥",
};

export const teacherStudents: TStudent[] = [
  { id:1, name:"محمد عبدالله الغامدي",  level:"متوسط",  currentJuz:9,  progressPct:27,  attendanceRate:92,  lastEval:"ممتاز",    lastSession:"١٦ مايو", status:"active",          joinedDate:"أكتوبر ٢٠٢٥",  hwCompletionRate:80,  tajweedScore:87, memorizationScore:88 },
  { id:2, name:"عبدالرحمن سعد الشمري", level:"مبتدئ",  currentJuz:5,  progressPct:14,  attendanceRate:85,  lastEval:"جيد جداً", lastSession:"١٤ مايو", status:"active",          joinedDate:"نوفمبر ٢٠٢٥", hwCompletionRate:65,  tajweedScore:72, memorizationScore:70 },
  { id:3, name:"يوسف طارق العمري",     level:"متقدم",  currentJuz:17, progressPct:54,  attendanceRate:96,  lastEval:"ممتاز",    lastSession:"١٥ مايو", status:"active",          joinedDate:"سبتمبر ٢٠٢٥", hwCompletionRate:95,  tajweedScore:93, memorizationScore:95 },
  { id:4, name:"عمر فيصل القحطاني",    level:"مبتدئ",  currentJuz:3,  progressPct:7,   attendanceRate:78,  lastEval:"جيد",      lastSession:"١٣ مايو", status:"needs_attention", joinedDate:"ديسمبر ٢٠٢٥", hwCompletionRate:50,  tajweedScore:65, memorizationScore:60 },
  { id:5, name:"عبدالله أحمد المطيري", level:"متوسط",  currentJuz:8,  progressPct:24,  attendanceRate:88,  lastEval:"جيد جداً", lastSession:"١٦ مايو", status:"active",          joinedDate:"أكتوبر ٢٠٢٥",  hwCompletionRate:75,  tajweedScore:80, memorizationScore:82 },
  { id:6, name:"أحمد خالد الزهراني",  level:"مبتدئ",  currentJuz:1,  progressPct:3,   attendanceRate:96,  lastEval:"جيد",      lastSession:"١٤ مايو", status:"active",          joinedDate:"فبراير ٢٠٢٦",  hwCompletionRate:85,  tajweedScore:70, memorizationScore:68 },
  { id:7, name:"سلمان راشد الدوسري",   level:"متقدم",  currentJuz:22, progressPct:70,  attendanceRate:100, lastEval:"ممتاز",    lastSession:"١٥ مايو", status:"active",          joinedDate:"أغسطس ٢٠٢٥",  hwCompletionRate:100, tajweedScore:96, memorizationScore:97 },
  { id:8, name:"فهد عبدالله الرشيد",   level:"متوسط",  currentJuz:6,  progressPct:18,  attendanceRate:83,  lastEval:"جيد جداً", lastSession:"١٣ مايو", status:"active",          joinedDate:"نوفمبر ٢٠٢٥", hwCompletionRate:70,  tajweedScore:78, memorizationScore:79 },
];

export const todaySchedule: WeeklySession[] = [
  { id:1, day:"الاثنين", dayIndex:1, time:"١٠:٠٠ ص", hour:10, studentId:1, studentName:"محمد عبدالله الغامدي",  surah:"البقرة (٢٦٠–٢٨٦)",       duration:45, status:"قادمة" },
  { id:2, day:"الاثنين", dayIndex:1, time:"١١:٠٠ ص", hour:11, studentId:2, studentName:"عبدالرحمن سعد الشمري", surah:"المائدة (١–٢٠)",           duration:45, status:"قادمة" },
  { id:3, day:"الاثنين", dayIndex:1, time:"٢:٠٠ م",  hour:14, studentId:4, studentName:"عمر فيصل القحطاني",    surah:"آل عمران (٤٠–٦٠)",        duration:45, status:"قادمة" },
];

export const weeklySchedule: WeeklySession[] = [
  { id:1,  day:"الاثنين",  dayIndex:1, time:"١٠:٠٠ ص", hour:10, studentId:1, studentName:"محمد",      surah:"البقرة ٢٦٠–٢٨٦",          duration:45, status:"قادمة" },
  { id:2,  day:"الاثنين",  dayIndex:1, time:"١١:٠٠ ص", hour:11, studentId:2, studentName:"عبدالرحمن", surah:"المائدة ١–٢٠",              duration:45, status:"قادمة" },
  { id:3,  day:"الاثنين",  dayIndex:1, time:"٢:٠٠ م",  hour:14, studentId:4, studentName:"عمر",       surah:"آل عمران ٤٠–٦٠",           duration:45, status:"قادمة" },
  { id:4,  day:"الثلاثاء", dayIndex:2, time:"٩:٠٠ ص",  hour:9,  studentId:7, studentName:"سلمان",     surah:"مراجعة الجزء العشرين",      duration:45, status:"قادمة" },
  { id:5,  day:"الثلاثاء", dayIndex:2, time:"١١:٠٠ ص", hour:11, studentId:5, studentName:"عبدالله",   surah:"البقرة ١٤٠–١٦٠",           duration:45, status:"قادمة" },
  { id:6,  day:"الأربعاء", dayIndex:3, time:"١٠:٠٠ ص", hour:10, studentId:3, studentName:"يوسف",      surah:"مراجعة الجزء السابع عشر",  duration:45, status:"قادمة" },
  { id:7,  day:"الأربعاء", dayIndex:3, time:"٢:٠٠ م",  hour:14, studentId:6, studentName:"أحمد",      surah:"البقرة ١–٢٠ (مراجعة)",     duration:45, status:"قادمة" },
  { id:8,  day:"الخميس",   dayIndex:4, time:"١٠:٠٠ ص", hour:10, studentId:8, studentName:"فهد",       surah:"الأنعام ١–١٥",              duration:45, status:"قادمة" },
  { id:9,  day:"الخميس",   dayIndex:4, time:"١١:٠٠ ص", hour:11, studentId:1, studentName:"محمد",      surah:"مراجعة الجزء الثامن",       duration:45, status:"قادمة" },
  { id:10, day:"الجمعة",   dayIndex:5, time:"٩:٠٠ ص",  hour:9,  studentId:2, studentName:"عبدالرحمن", surah:"المائدة ٢١–٤٠",              duration:45, status:"قادمة" },
  { id:11, day:"الجمعة",   dayIndex:5, time:"١١:٠٠ ص", hour:11, studentId:4, studentName:"عمر",       surah:"آل عمران ٦١–٨٠",           duration:45, status:"قادمة" },
];

export const pendingHomework: PendingHw[] = [
  { id:1, studentId:1, studentName:"محمد عبدالله الغامدي",  title:"حفظ البقرة (٢٦٠–٢٧٥)",       assignedDate:"١٦ مايو", dueDate:"٢١ مايو", status:"submitted", hasAudio:true },
  { id:2, studentId:7, studentName:"سلمان راشد الدوسري",   title:"مراجعة الجزء العشرين كاملاً", assignedDate:"١٤ مايو", dueDate:"١٩ مايو", status:"submitted", hasAudio:true },
  { id:3, studentId:5, studentName:"عبدالله أحمد المطيري", title:"حفظ البقرة (١٤٠–١٦٠)",        assignedDate:"١٢ مايو", dueDate:"١٧ مايو", status:"overdue",   hasAudio:false },
  { id:4, studentId:8, studentName:"فهد عبدالله الرشيد",   title:"حفظ الأنعام (١–١٥)",          assignedDate:"١٦ مايو", dueDate:"٢٣ مايو", status:"pending",   hasAudio:false },
  { id:5, studentId:2, studentName:"عبدالرحمن سعد الشمري", title:"مراجعة سورة المائدة (١–٢٠)",  assignedDate:"١٤ مايو", dueDate:"٢١ مايو", status:"pending",   hasAudio:true },
];

export const sessionEvaluations: Evaluation[] = [
  { id:1, date:"١٦ مايو", studentId:1, studentName:"محمد عبدالله الغامدي",  surah:"البقرة (٢٤٠–٢٦٠)",         tajweed:90, memorization:88, attention:95, note:"أداء ممتاز. تطبيق المد جيد جداً. واصل.",                   homework:"حفظ البقرة ٢٦٠–٢٧٥" },
  { id:2, date:"١٥ مايو", studentId:7, studentName:"سلمان راشد الدوسري",   surah:"مراجعة الجزء التاسع عشر", tajweed:97, memorization:98, attention:96, note:"إتقان تام. طالب نموذجي بامتياز.",                            homework:"مراجعة يومية مستمرة" },
  { id:3, date:"١٤ مايو", studentId:3, studentName:"يوسف طارق العمري",     surah:"الجزء السابع عشر",         tajweed:93, memorization:95, attention:91, note:"ممتاز جداً. يسير بخطى متسارعة نحو الختم.",                  homework:"التقدم للجزء الثامن عشر" },
  { id:4, date:"١٣ مايو", studentId:4, studentName:"عمر فيصل القحطاني",    surah:"آل عمران (٢٠–٤٠)",         tajweed:62, memorization:58, attention:70, note:"يحتاج متابعة مكثفة. أحكام الغنة ضعيفة. أنصح بالتكرار اليومي.", homework:"إعادة حفظ آل عمران ٣٠–٤٠" },
  { id:5, date:"١٢ مايو", studentId:5, studentName:"عبدالله أحمد المطيري", surah:"البقرة (١٢٠–١٤٠)",         tajweed:80, memorization:82, attention:85, note:"جيد جداً. تحسن ملحوظ في أحكام الإدغام.",                     homework:"حفظ البقرة ١٤٠–١٦٠" },
];

export const teacherMessages: TMessage[] = [
  { id:1, from:"ولي أمر محمد الغامدي",  preview:"جزاكم الله خيراً على الاهتمام بمحمد. لاحظنا تحسناً كبيراً...", time:"منذ ساعة",    unread:true },
  { id:2, from:"ولي أمر سلمان الدوسري", preview:"هل بالإمكان تغيير موعد جلسة يوم الثلاثاء إلى بعد الظهر؟",     time:"أمس",          unread:true },
  { id:3, from:"ولي أمر عمر القحطاني",  preview:"أود الاطلاع على آخر تقرير لابني عمر. هل يمكن إرساله؟",       time:"منذ يومين",    unread:false },
  { id:4, from:"إدارة عاكفين",          preview:"تذكير: موعد تقديم التقارير الشهرية خلال ٣ أيام. شكراً.",       time:"منذ ٣ أيام",  unread:false },
];

export const studentPerformance = teacherStudents.map(s => ({
  studentId: s.id, name: s.name.split(" ")[0],
  tajweed: s.tajweedScore, memorization: s.memorizationScore,
  attendance: s.attendanceRate, hwCompletion: s.hwCompletionRate,
  avg: Math.round((s.tajweedScore + s.memorizationScore + s.attendanceRate) / 3),
}));

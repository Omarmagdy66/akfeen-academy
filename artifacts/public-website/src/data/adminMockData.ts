export type StudentStatus = "نشط" | "موقوف" | "جديد" | "منتهي";
export type TeacherStatus = "نشط" | "في الانتظار" | "موقوف";
export type SessionStatus = "مكتملة" | "قادمة" | "ملغاة" | "جارية";
export type NotifType = "تنبيه" | "نجاح" | "معلومة" | "خطأ";

export interface Student {
  id: number; name: string; email: string; phone: string;
  package: string; teacher: string; status: StudentStatus;
  joinedDate: string; sessions: number; lastSession: string; progress: number;
}
export interface Teacher {
  id: number; name: string; email: string; phone: string;
  specializations: string[]; bio: string; students: number;
  sessions: number; rating: number; status: TeacherStatus; joinedDate: string;
}
export interface Session {
  id: number; student: string; teacher: string; date: string;
  time: string; duration: string; surah: string; status: SessionStatus; notes?: string;
}
export interface PackageItem {
  id: string; name: string; price: number; sessionsPerMonth: number;
  features: string[]; subscribers: number; active: boolean; popular?: boolean;
}
export interface Notif {
  id: number; type: NotifType; title: string; body: string; time: string; read: boolean;
}

export const mockStudents: Student[] = [
  { id:1,  name:"محمد عبدالله الغامدي",   email:"m.ghamdi@gmail.com",   phone:"+966501234567", package:"ذهبية",    teacher:"الشيخ أحمد الغامدي",    status:"نشط",   joinedDate:"يناير 2026",    sessions:24, lastSession:"12 مايو 2026",    progress:68 },
  { id:2,  name:"يوسف إبراهيم السلمي",    email:"y.salmi@gmail.com",    phone:"+966502345678", package:"متقدمة",   teacher:"الشيخ أحمد الغامدي",    status:"نشط",   joinedDate:"فبراير 2026",   sessions:16, lastSession:"10 مايو 2026",    progress:42 },
  { id:3,  name:"عمر خالد العتيبي",       email:"o.otaibi@gmail.com",   phone:"+966503456789", package:"أساسية",   teacher:"الأستاذ سعد المالكي",    status:"نشط",   joinedDate:"مارس 2026",     sessions:8,  lastSession:"9 مايو 2026",     progress:22 },
  { id:4,  name:"سارة أحمد الزهراني",     email:"s.zahrani@gmail.com",  phone:"+966504567890", package:"ذهبية",    teacher:"الأستاذة منى الشهري",    status:"نشط",   joinedDate:"ديسمبر 2025",   sessions:32, lastSession:"13 مايو 2026",    progress:85 },
  { id:5,  name:"نورة فهد القحطاني",      email:"n.qahtani@gmail.com",  phone:"+966505678901", package:"متقدمة",   teacher:"الأستاذة منى الشهري",    status:"نشط",   joinedDate:"يناير 2026",    sessions:20, lastSession:"11 مايو 2026",    progress:55 },
  { id:6,  name:"عبدالرحمن سعد المطيري",  email:"a.mutairi@gmail.com",  phone:"+966506789012", package:"أساسية",   teacher:"الشيخ أحمد الغامدي",    status:"موقوف", joinedDate:"نوفمبر 2025",   sessions:12, lastSession:"1 مايو 2026",     progress:33 },
  { id:7,  name:"فاطمة محمد الحربي",      email:"f.harbi@gmail.com",    phone:"+966507890123", package:"تجريبية",  teacher:"الأستاذة رنا العمري",    status:"جديد",  joinedDate:"15 مايو 2026",  sessions:0,  lastSession:"—",               progress:0  },
  { id:8,  name:"عبدالعزيز علي الدوسري",  email:"a.dosari@gmail.com",   phone:"+966508901234", package:"ذهبية",    teacher:"الشيخ أحمد الغامدي",    status:"نشط",   joinedDate:"أكتوبر 2025",   sessions:38, lastSession:"14 مايو 2026",    progress:92 },
  { id:9,  name:"ريم عمر العمري",          email:"r.omari@gmail.com",    phone:"+966509012345", package:"متقدمة",   teacher:"الأستاذة منى الشهري",    status:"نشط",   joinedDate:"فبراير 2026",   sessions:14, lastSession:"7 مايو 2026",     progress:38 },
  { id:10, name:"خالد ناصر الشمري",       email:"k.shamri@gmail.com",   phone:"+966500123456", package:"أساسية",   teacher:"الأستاذ سعد المالكي",    status:"نشط",   joinedDate:"مارس 2026",     sessions:10, lastSession:"8 مايو 2026",     progress:28 },
  { id:11, name:"ليلى عبدالله القرشي",    email:"l.qurashi@gmail.com",  phone:"+966511234567", package:"ذهبية",    teacher:"الأستاذة رنا العمري",    status:"نشط",   joinedDate:"سبتمبر 2025",   sessions:44, lastSession:"12 مايو 2026",    progress:78 },
  { id:12, name:"أحمد ماجد العسيري",      email:"a.asiri@gmail.com",    phone:"+966512345678", package:"متقدمة",   teacher:"الشيخ أحمد الغامدي",    status:"منتهي", joinedDate:"أغسطس 2025",    sessions:28, lastSession:"20 أبريل 2026",  progress:60 },
  { id:13, name:"هند سعد الجهني",         email:"h.johani@gmail.com",   phone:"+966513456789", package:"تجريبية",  teacher:"الأستاذ سعد المالكي",    status:"جديد",  joinedDate:"14 مايو 2026",  sessions:1,  lastSession:"14 مايو 2026",    progress:3  },
  { id:14, name:"بدر عادل البقمي",        email:"b.baqmi@gmail.com",    phone:"+966514567890", package:"أساسية",   teacher:"الأستاذة رنا العمري",    status:"نشط",   joinedDate:"أبريل 2026",    sessions:6,  lastSession:"6 مايو 2026",     progress:15 },
  { id:15, name:"مشاعل تركي السبيعي",     email:"m.subaie@gmail.com",   phone:"+966515678901", package:"متقدمة",   teacher:"الأستاذة منى الشهري",    status:"نشط",   joinedDate:"مارس 2026",     sessions:12, lastSession:"10 مايو 2026",    progress:35 },
  { id:16, name:"زياد فيصل الحمدان",      email:"z.hamdan@gmail.com",   phone:"+966516789012", package:"ذهبية",    teacher:"الشيخ أحمد الغامدي",    status:"موقوف", joinedDate:"يوليو 2025",    sessions:18, lastSession:"15 أبريل 2026",  progress:45 },
];

export const mockTeachers: Teacher[] = [
  { id:1, name:"الشيخ أحمد الغامدي",    email:"a.ghamdi@akfeen.com",   phone:"+966551234567", specializations:["تجويد القرآن","الحفظ","القراءات السبع"], bio:"حاصل على إجازة في رواية حفص عن عاصم، خبرة تدريسية تزيد عن 15 عاماً في تعليم القرآن الكريم للأطفال والكبار.", students:7, sessions:186, rating:4.9, status:"نشط",        joinedDate:"يناير 2025" },
  { id:2, name:"الأستاذة منى الشهري",   email:"m.shahri@akfeen.com",   phone:"+966552345678", specializations:["تعليم القراءة","حفظ الأطفال","أحكام التجويد"], bio:"متخصصة في تعليم الأطفال، صاحبة أسلوب مبتكر وفعّال في الحفظ مع خبرة 10 سنوات.", students:5, sessions:124, rating:4.8, status:"نشط",        joinedDate:"مارس 2025" },
  { id:3, name:"الأستاذ سعد المالكي",   email:"s.maliki@akfeen.com",   phone:"+966553456789", specializations:["الحفظ","التجويد"], bio:"معلم قرآن معتمد، خريج كلية القرآن الكريم بالمدينة المنورة.", students:3, sessions:67,  rating:4.7, status:"نشط",        joinedDate:"يونيو 2025" },
  { id:4, name:"الأستاذة رنا العمري",   email:"r.omari@akfeen.com",    phone:"+966554567890", specializations:["تعليم القراءة","الدراسات الإسلامية"], bio:"حاصلة على درجة الماجستير في الدراسات الإسلامية من جامعة أم القرى.", students:3, sessions:58,  rating:4.6, status:"نشط",        joinedDate:"أغسطس 2025" },
  { id:5, name:"الشيخ عمر النجدي",      email:"o.najdi@akfeen.com",    phone:"+966555678901", specializations:["تجويد القرآن","القراءات العشر"], bio:"طالب علم شرعي، حفظ القرآن الكريم كاملاً وأجاز بالقراءات العشر.", students:0, sessions:0,   rating:0,   status:"في الانتظار", joinedDate:"13 مايو 2026" },
  { id:6, name:"الأستاذة سلمى الرشيدي", email:"s.rashidi@akfeen.com",  phone:"+966556789012", specializations:["حفظ الأطفال","تعليم القراءة"], bio:"معلمة متخصصة في تعليم الأطفال مرحلة ما قبل المدرسة وسنوات الابتدائية الأولى.", students:0, sessions:0,   rating:0,   status:"في الانتظار", joinedDate:"14 مايو 2026" },
];

export const mockSessions: Session[] = [
  { id:1,  student:"محمد عبدالله الغامدي",  teacher:"الشيخ أحمد الغامدي",   date:"الاثنين 12 مايو",  time:"١٠:٠٠ ص", duration:"٤٥ د", surah:"البقرة ٢٥٠–٢٦٠",     status:"مكتملة", notes:"أداء ممتاز في التجويد" },
  { id:2,  student:"سارة أحمد الزهراني",    teacher:"الأستاذة منى الشهري",   date:"الاثنين 12 مايو",  time:"١١:٠٠ ص", duration:"٤٥ د", surah:"آل عمران ١–٢٠",       status:"مكتملة", notes:"تحتاج مراجعة المد" },
  { id:3,  student:"يوسف إبراهيم السلمي",   teacher:"الشيخ أحمد الغامدي",   date:"الثلاثاء 13 مايو", time:"٩:٣٠ ص",  duration:"٤٠ د", surah:"البقرة ١٤٣–١٦٠",     status:"مكتملة" },
  { id:4,  student:"عبدالعزيز علي الدوسري", teacher:"الشيخ أحمد الغامدي",   date:"الثلاثاء 13 مايو", time:"١١:٠٠ ص", duration:"٤٥ د", surah:"الكهف ١–٢٠",          status:"مكتملة" },
  { id:5,  student:"نورة فهد القحطاني",     teacher:"الأستاذة منى الشهري",   date:"الأربعاء 14 مايو", time:"٤:٠٠ م",  duration:"٤٥ د", surah:"مريم ١–٣٠",           status:"مكتملة" },
  { id:6,  student:"ليلى عبدالله القرشي",   teacher:"الأستاذة رنا العمري",   date:"الأربعاء 14 مايو", time:"٥:٣٠ م",  duration:"٤٠ د", surah:"طه ١–٤٠",             status:"ملغاة",  notes:"تعذّر الحضور" },
  { id:7,  student:"خالد ناصر الشمري",      teacher:"الأستاذ سعد المالكي",   date:"الخميس 15 مايو",   time:"١٠:٠٠ ص", duration:"٤٥ د", surah:"الفاتحة + البقرة ١–٥",status:"مكتملة" },
  { id:8,  student:"ريم عمر العمري",         teacher:"الأستاذة منى الشهري",   date:"الخميس 15 مايو",   time:"١:٠٠ م",  duration:"٤٥ د", surah:"آل عمران ٥٠–٨٠",     status:"مكتملة" },
  { id:9,  student:"مشاعل تركي السبيعي",    teacher:"الأستاذة منى الشهري",   date:"الجمعة 16 مايو",   time:"١٠:٣٠ ص", duration:"٤٠ د", surah:"النساء ١–٢٥",         status:"جارية" },
  { id:10, student:"محمد عبدالله الغامدي",  teacher:"الشيخ أحمد الغامدي",   date:"الاثنين 19 مايو",  time:"١٠:٠٠ ص", duration:"٤٥ د", surah:"البقرة ٢٦٠–٢٨٦",     status:"قادمة" },
  { id:11, student:"سارة أحمد الزهراني",    teacher:"الأستاذة منى الشهري",   date:"الاثنين 19 مايو",  time:"١١:٣٠ ص", duration:"٤٥ د", surah:"آل عمران ٢١–٤٥",     status:"قادمة" },
  { id:12, student:"عمر خالد العتيبي",      teacher:"الأستاذ سعد المالكي",   date:"الثلاثاء 20 مايو", time:"٢:٠٠ م",  duration:"٤٠ د", surah:"الفاتحة — مراجعة",    status:"قادمة" },
  { id:13, student:"عبدالعزيز علي الدوسري", teacher:"الشيخ أحمد الغامدي",   date:"الثلاثاء 20 مايو", time:"٤:٠٠ م",  duration:"٤٥ د", surah:"الكهف ٢١–٤٠",        status:"قادمة" },
  { id:14, student:"بدر عادل البقمي",       teacher:"الأستاذة رنا العمري",   date:"الأربعاء 21 مايو", time:"٦:٠٠ م",  duration:"٤٠ د", surah:"الفاتحة + قصار",      status:"قادمة" },
  { id:15, student:"يوسف إبراهيم السلمي",   teacher:"الشيخ أحمد الغامدي",   date:"الخميس 22 مايو",   time:"٩:٠٠ ص",  duration:"٤٥ د", surah:"البقرة ١٦١–١٨٠",     status:"قادمة" },
];

export const mockPackages: PackageItem[] = [
  { id:"trial",    name:"التجريبية", price:0,   sessionsPerMonth:1,  features:["جلسة واحدة مجانية","تقييم المستوى","اختيار المعلم المناسب","دعم فني أساسي"],                                                                                subscribers:28, active:true },
  { id:"basic",    name:"الأساسية",  price:150, sessionsPerMonth:4,  features:["٤ جلسات شهرياً","تقارير شهرية","تواصل مع المعلم","دعم فني","متابعة التقدم"],                                                                                   subscribers:74, active:true },
  { id:"advanced", name:"المتقدمة",  price:250, sessionsPerMonth:8,  features:["٨ جلسات شهرياً","تقارير أسبوعية","أولوية في الجدولة","دعم أولياء الأمور","شهادة تقدم شهرية","تسجيلات الجلسات"],                                              subscribers:89, active:true, popular:true },
  { id:"gold",     name:"الذهبية",   price:400, sessionsPerMonth:99, features:["جلسات غير محدودة","تقارير يومية","أولوية قصوى","دعم VIP","شهادة إتمام معتمدة","إشعارات لأولياء الأمور","جلسات مجموعة شهرية"],                                subscribers:52, active:true },
];

export const mockNotifs: Notif[] = [
  { id:1,  type:"نجاح",    title:"طالب جديد انضم إلى المنصة",           body:"عبدالعزيز محمد اشترك في الباقة الذهبية ودفع رسوم الاشتراك.",                 time:"منذ ١٠ دقائق", read:false },
  { id:2,  type:"تنبيه",   title:"معلم يطلب الانضمام",                  body:"الشيخ عمر النجدي تقدم بطلب انضمام كمعلم — يحتاج مراجعة واعتماد.",           time:"منذ ٤٢ دقيقة", read:false },
  { id:3,  type:"تنبيه",   title:"معلمة تطلب الانضمام",                 body:"الأستاذة سلمى الرشيدي تقدمت بطلب انضمام — يحتاج مراجعة واعتماد.",           time:"منذ ساعة",     read:false },
  { id:4,  type:"معلومة",  title:"٦ تجديدات اشتراك اليوم",              body:"تجددت ٦ اشتراكات تلقائياً هذا الصباح بإجمالي إيرادات ١٢٥٠ ر.س.",            time:"منذ ٣ ساعات",  read:false },
  { id:5,  type:"تنبيه",   title:"جلسة ملغاة — تحتاج إعادة جدولة",     body:"ألغت ليلى عبدالله جلستها يوم الأربعاء — يرجى التواصل مع المعلمة.",           time:"منذ ٥ ساعات",  read:true  },
  { id:6,  type:"نجاح",    title:"إتمام الجزء الأول — محمد الغامدي",    body:"أتمّ الطالب محمد الغامدي حفظ الجزء الأول من القرآن الكريم بنجاح.",            time:"أمس، ٤:٣٠ م",  read:true  },
  { id:7,  type:"معلومة",  title:"تقرير الأداء الأسبوعي جاهز",          body:"تقرير الأداء الأسبوعي للمنصة متاح الآن — ٦٧ جلسة بمعدل إكمال ٩٢٪.",          time:"أمس، ٨:٠٠ ص",  read:true  },
  { id:8,  type:"خطأ",     title:"فشل تجديد اشتراك",                    body:"تعذّر تجديد اشتراك الطالب زياد الحمدان — بطاقة الدفع منتهية الصلاحية.",       time:"٢ أيام مضت",   read:true  },
  { id:9,  type:"نجاح",    title:"اشتراك جديد — الباقة المتقدمة",       body:"اشتركت مشاعل السبيعي في الباقة المتقدمة ودفعت الرسوم الشهرية.",               time:"٢ أيام مضت",   read:true  },
  { id:10, type:"معلومة",  title:"صيانة مجدولة — الجمعة ١٦ مايو",      body:"سيتم تحديث النظام بعد منتصف الليل. لن تتأثر أي جلسات مجدولة.",               time:"٣ أيام مضت",   read:true  },
];

export const monthlyData = [
  { month:"ديسمبر", students:24, sessions:98,  revenue:5200 },
  { month:"يناير",  students:31, sessions:124, revenue:6800 },
  { month:"فبراير", students:38, sessions:148, revenue:8100 },
  { month:"مارس",   students:42, sessions:163, revenue:9200 },
  { month:"أبريل",  students:47, sessions:182, revenue:10400 },
  { month:"مايو",   students:52, sessions:207, revenue:12100 },
];

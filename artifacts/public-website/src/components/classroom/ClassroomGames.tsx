import { Gamepad2, CheckCircle2, XCircle, RotateCcw, ArrowLeft, Trophy } from "lucide-react";

export type GameType =
  | "complete_ayah"
  | "tajweed_quiz"
  | "word_order"
  | "makharij_map"
  | "memory_match";

export interface ClassroomGameState {
  gameType: GameType;
  questionIndex: number;
  selectedOption: number | null;
  wordOrder: string[];
  revealed: boolean;
  score: number;
  total: number;
}

const COMPLETE_AYAH_QUESTIONS = [
  {
    prompt: "﴿ قُلْ هُوَ اللَّهُ أَحَدٌ * اللَّهُ ... ﴾",
    options: ["الصَّمَدُ", "الأَحَدُ", "العَلِيمُ", "الرَّحِيمُ"],
    correct: 0,
    ref: "سورة الإخلاص",
  },
  {
    prompt: "﴿ إِنَّا أَعْطَيْنَاكَ ... ﴾",
    options: ["الْهُدَى", "الْكَوْثَرَ", "الْعَصْرَ", "الْفَلَقَ"],
    correct: 1,
    ref: "سورة الكوثر",
  },
  {
    prompt: "﴿ وَالْعَصْرِ * إِنَّ الْإِنسَانَ لَفِي ... ﴾",
    options: ["خُسْرٍ", "أَمْنٍ", "خَيْرٍ", "غَفْلَةٍ"],
    correct: 0,
    ref: "سورة العصر",
  },
  {
    prompt: "﴿ اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي ... ﴾",
    options: ["عَلَّمَ", "هَدَى", "خَلَقَ", "رَزَقَ"],
    correct: 2,
    ref: "سورة العلق",
  },
  {
    prompt: "﴿ تَبَّتْ يَدَا أَبِي لَهَبٍ وَ... ﴾",
    options: ["تَبَّ", "مَضَى", "خَابَ", "سَعَى"],
    correct: 0,
    ref: "سورة المسد",
  },
  {
    prompt: "﴿ فَسَبِّحْ بِحَمْدِ رَبِّكَ وَ... ﴾",
    options: ["اشْكُرْهُ", "اسْتَغْفِرْهُ", "اعْبُدْهُ", "اذْكُرْهُ"],
    correct: 1,
    ref: "سورة النصر",
  },
];

const TAJWEED_QUESTIONS = [
  {
    prompt: "ما حكم النون الساكنة في: «مِنْ خَوْفٍ»؟",
    options: ["إظهار حلقي", "إدغام بغنة", "إقلاب", "إخفاء حقيقي"],
    correct: 0,
    hint: "حرف الخاء من حروف الحلق الستة (ء هـ ع ح غ خ)",
  },
  {
    prompt: "ما حكم النون الساكنة في: «مَن يَعْمَلْ»؟",
    options: ["إظهار", "إدغام بغنة", "إدغام بغير غنة", "إقلاب"],
    correct: 1,
    hint: "حرف الياء من حروف (ينمو)",
  },
  {
    prompt: "ما حكم النون الساكنة في: «مِن بَعْدِ»؟",
    options: ["إظهار", "إدغام", "إقلاب", "قلقلة"],
    correct: 2,
    hint: "تُقلب النون ميماً مخفاة عند حرف الباء",
  },
  {
    prompt: "أي الحروف التالية من حروف القلقلة (قُطْبُ جَدٍّ)؟",
    options: ["س", "م", "ق", "ل"],
    correct: 2,
    hint: "حروف القلقلة خمسة: ق ط ب ج د",
  },
  {
    prompt: "ما حكم النون في: «مِن رَّبِّهِمْ»؟",
    options: ["إدغام بغير غنة", "إدغام بغنة", "إخفاء حقيقي", "إظهار"],
    correct: 0,
    hint: "حرفا اللام والراء (ل ر) إدغام كامل بغير غنة",
  },
  {
    prompt: "ما نوع المد في كلمة: «السَّمَاءُ»؟",
    options: ["مد طبيعي", "مد واجب متصل", "مد منفصل", "مد عوض"],
    correct: 1,
    hint: "اجتمع حرف المد والهمزة في كلمة واحدة",
  },
];

const WORD_ORDER_QUESTIONS = [
  {
    title: "سورة الإخلاص — الآية 1",
    words: ["أَحَدٌ", "قُلْ", "اللَّهُ", "هُوَ"],
    answer: ["قُلْ", "هُوَ", "اللَّهُ", "أَحَدٌ"],
  },
  {
    title: "سورة الكوثر — الآية 2",
    words: ["لِرَبِّكَ", "وَانْحَرْ", "فَصَلِّ"],
    answer: ["فَصَلِّ", "لِرَبِّكَ", "وَانْحَرْ"],
  },
  {
    title: "سورة الفلق — الآية 1",
    words: ["بِرَبِّ", "أَعُوذُ", "الْفَلَقِ", "قُلْ"],
    answer: ["قُلْ", "أَعُوذُ", "بِرَبِّ", "الْفَلَقِ"],
  },
  {
    title: "سورة الناس — الآية 2 و 3",
    words: ["النَّاسِ", "إِلَٰهِ", "مَلِكِ", "النَّاسِ"],
    answer: ["مَلِكِ", "النَّاسِ", "إِلَٰهِ", "النَّاسِ"],
  },
];

const MAKHARIJ_REGIONS = [
  {
    id: "jawf",
    name: "الجوف",
    letters: "ا  و  ي (المدّية)",
    desc: "الخلاء الداخل في الفم والحلق وتخرج منه حروف المد الثلاثة.",
  },
  {
    id: "halq",
    name: "الحلق",
    letters: "ء  هـ  ع  ح  غ  خ",
    desc: "أقصى الحلق (ء هـ)، وسطه (ع ح)، وأدناه (غ خ).",
  },
  {
    id: "lisan",
    name: "اللسان",
    letters: "ق ك ج ش ي ض ل ن ر ط د ت ص ز س ظ ذ ث",
    desc: "أكثر المخارج حروفاً (18 حرفاً) موزعة بين أقصى ووسط وحافة وطرف اللسان.",
  },
  {
    id: "shafatan",
    name: "الشفتان",
    letters: "ف  ب  م  و (غير المدية)",
    desc: "تخرج من باطن الشفة السفلى أو انطباق الشفتين أو انضمامهما.",
  },
  {
    id: "khayshum",
    name: "الخيشوم",
    letters: "صوت الغنّة (نّ  مّ)",
    desc: "أقصى الأنف وتخرج منه صفة الغنّة المصاحبة للنون والميم.",
  },
];

const MEMORY_CARDS = [
  { id: "c1", pair: "izhar", text: "الإظهار الحلقي", kind: "rule" },
  { id: "c2", pair: "izhar", text: "مِنْ خَوْفٍ", kind: "example" },
  { id: "c3", pair: "idgham", text: "الإدغام بغنّة", kind: "rule" },
  { id: "c4", pair: "idgham", text: "مَن يَعْمَلْ", kind: "example" },
  { id: "c5", pair: "iqlab", text: "الإقلاب", kind: "rule" },
  { id: "c6", pair: "iqlab", text: "مِن بَعْدِ", kind: "example" },
  { id: "c7", pair: "qalqalah", text: "القلقلة", kind: "rule" },
  { id: "c8", pair: "qalqalah", text: "قُطْبُ جَدٍّ", kind: "example" },
];

interface ClassroomGamesProps {
  state: ClassroomGameState;
  onUpdate: (next: ClassroomGameState) => void;
}

export default function ClassroomGames({ state, onUpdate }: ClassroomGamesProps) {
  const switchGame = (gameType: GameType) => {
    onUpdate({
      gameType,
      questionIndex: 0,
      selectedOption: null,
      wordOrder: [],
      revealed: false,
      score: state.score,
      total: state.total,
    });
  };

  const resetAll = () => {
    onUpdate({
      gameType: state.gameType,
      questionIndex: 0,
      selectedOption: null,
      wordOrder: [],
      revealed: false,
      score: 0,
      total: 0,
    });
  };

  const listLen =
    state.gameType === "complete_ayah"
      ? COMPLETE_AYAH_QUESTIONS.length
      : state.gameType === "tajweed_quiz"
        ? TAJWEED_QUESTIONS.length
        : state.gameType === "makharij_map"
          ? MAKHARIJ_REGIONS.length
          : WORD_ORDER_QUESTIONS.length;

  const idx = state.questionIndex % listLen;

  const handleSelectOption = (optIdx: number, correctIdx: number) => {
    if (state.revealed) return;
    const isCorrect = optIdx === correctIdx;
    onUpdate({
      ...state,
      selectedOption: optIdx,
      revealed: true,
      score: state.score + (isCorrect ? 1 : 0),
      total: state.total + 1,
    });
  };

  const handleNext = () => {
    onUpdate({
      ...state,
      questionIndex: (idx + 1) % listLen,
      selectedOption: null,
      wordOrder: [],
      revealed: false,
    });
  };

  const renderQuiz = (
    prompt: string,
    options: string[],
    correct: number,
    subtitle: string,
  ) => (
    <div className="space-y-6">
      <div className="text-center space-y-2 bg-[#102A1B] border border-[#C9A84C]/25 rounded-2xl p-6">
        <span className="text-[11px] text-[#E2C06E] font-bold">{subtitle}</span>
        <p className="text-2xl sm:text-3xl font-serif text-[#F5ECD9] leading-relaxed">
          {prompt}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {options.map((opt, i) => {
          const picked = state.selectedOption === i;
          const isRight = i === correct;
          let cls =
            "bg-[#162F20] border-[#C9A84C]/25 text-[#F0E6D3] hover:border-[#C9A84C]/60";
          if (state.revealed) {
            if (isRight) {
              cls = "bg-emerald-500/25 border-emerald-400 text-emerald-100";
            } else if (picked && !isRight) {
              cls = "bg-red-500/25 border-red-400 text-red-100";
            } else {
              cls = "bg-[#0B1F14] border-[#C9A84C]/10 text-[#C8B89A]/50";
            }
          }
          return (
            <button
              key={i}
              type="button"
              onClick={() => handleSelectOption(i, correct)}
              className={`px-5 py-4 rounded-2xl border-2 text-base font-bold flex items-center justify-between transition ${cls}`}
            >
              <span>{opt}</span>
              {state.revealed && isRight && (
                <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
              )}
              {state.revealed && picked && !isRight && (
                <XCircle className="w-5 h-5 text-red-300 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {state.revealed && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl btn-gold text-sm font-bold"
          >
            السؤال التالي <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );

  const wordQ = WORD_ORDER_QUESTIONS[idx % WORD_ORDER_QUESTIONS.length];
  const remainingWords = wordQ.words.filter((w, wi) => {
    const usedCount = state.wordOrder.filter((x) => x === w).length;
    const totalSoFar = wordQ.words.slice(0, wi + 1).filter((x) => x === w).length;
    return totalSoFar > usedCount;
  });
  const isWordCorrect =
    state.revealed &&
    state.wordOrder.length === wordQ.answer.length &&
    state.wordOrder.every((w, i) => w === wordQ.answer[i]);

  return (
    <div className="h-full flex flex-col bg-[#0D2317] border border-[#C9A84C]/25 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="shrink-0 px-3 sm:px-4 py-2 sm:py-3 bg-[#102A1B] border-b border-[#C9A84C]/20 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
          <Gamepad2 className="w-4 h-4 text-[#C9A84C] shrink-0" />
          {(
            [
              ["complete_ayah", "أكمل الآية"],
              ["tajweed_quiz", "تحدي التجويد"],
              ["word_order", "رتّب الكلمات"],
              ["makharij_map", "مخارج الحروف"],
              ["memory_match", "بطاقات التطابق"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => switchGame(key)}
              className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                state.gameType === key
                  ? "bg-[#C9A84C] text-[#0B1F14] border-[#E2C06E]"
                  : "bg-[#0B1F14] text-[#C8B89A] border-[#C9A84C]/20"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#E2C06E] text-xs font-bold">
            <Trophy className="w-3.5 h-3.5" />
            {state.score} / {state.total}
          </span>
          <button
            type="button"
            onClick={resetAll}
            title="تصفير النقاط"
            className="p-1.5 rounded-lg bg-[#0B1F14] border border-[#C9A84C]/20 text-[#C8B89A] hover:text-[#C9A84C]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 sm:p-8 flex items-center justify-center">
        <div className="max-w-2xl w-full">
          {state.gameType === "complete_ayah" && (() => {
            const q = COMPLETE_AYAH_QUESTIONS[idx];
            return renderQuiz(q.prompt, q.options, q.correct, q.ref);
          })()}

          {state.gameType === "tajweed_quiz" && (() => {
            const q = TAJWEED_QUESTIONS[idx];
            return renderQuiz(q.prompt, q.options, q.correct, q.hint);
          })()}

          {state.gameType === "makharij_map" && (() => {
            const activeIdx = state.questionIndex % MAKHARIJ_REGIONS.length;
            const region = MAKHARIJ_REGIONS[activeIdx];
            return (
              <div className="space-y-5">
                <div className="text-center space-y-1">
                  <h4 className="text-base font-bold text-[#E2C06E]">
                    خريطة مخارج الحروف التفاعلية
                  </h4>
                  <p className="text-xs text-[#C8B89A]/70">
                    اضغط على أي مخرج رئيسي ليظهر أمام الجميع مع حروفه وشرحه
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {MAKHARIJ_REGIONS.map((m, i) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        onUpdate({ ...state, questionIndex: i, revealed: true })
                      }
                      className={`py-3 px-2 rounded-2xl border-2 text-xs font-bold transition ${
                        activeIdx === i
                          ? "bg-[#C9A84C] text-[#0B1F14] border-[#E2C06E]"
                          : "bg-[#162F20] text-[#F0E6D3] border-[#C9A84C]/25 hover:border-[#C9A84C]/60"
                      }`}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
                <div className="bg-[#102A1B] border-2 border-[#C9A84C]/30 rounded-3xl p-6 text-center space-y-3">
                  <span className="inline-block px-3 py-1 rounded-full bg-[#C9A84C]/20 text-[#E2C06E] text-xs font-bold">
                    مخرج {region.name}
                  </span>
                  <p className="text-2xl sm:text-3xl font-serif text-[#F5ECD9] tracking-wide">
                    {region.letters}
                  </p>
                  <p className="text-xs sm:text-sm text-[#C8B89A] leading-relaxed max-w-lg mx-auto">
                    {region.desc}
                  </p>
                </div>
              </div>
            );
          })()}

          {state.gameType === "memory_match" && (() => {
            const matched = state.wordOrder;
            const pickedIdx = state.selectedOption;
            const handleCardClick = (i: number) => {
              const card = MEMORY_CARDS[i];
              if (matched.includes(card.pair)) return;
              if (pickedIdx === null || pickedIdx === i) {
                onUpdate({ ...state, selectedOption: i });
                return;
              }
              const prev = MEMORY_CARDS[pickedIdx];
              const isMatch = prev.pair === card.pair && prev.id !== card.id;
              if (isMatch) {
                onUpdate({
                  ...state,
                  selectedOption: null,
                  wordOrder: [...matched, card.pair],
                  score: state.score + 1,
                  total: state.total + 1,
                });
              } else {
                onUpdate({
                  ...state,
                  selectedOption: null,
                  total: state.total + 1,
                });
              }
            };
            const allMatched = matched.length === 4;
            return (
              <div className="space-y-5">
                <div className="text-center space-y-1">
                  <h4 className="text-base font-bold text-[#E2C06E]">
                    لعبة تطابق بطاقات التجويد
                  </h4>
                  <p className="text-xs text-[#C8B89A]/70">
                    اربط كل حكم تجويدي بالمثال القرآني الصحيح له ({matched.length} / 4 أزواج)
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {MEMORY_CARDS.map((card, i) => {
                    const isMatched = matched.includes(card.pair);
                    const isPicked = pickedIdx === i;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        disabled={isMatched}
                        onClick={() => handleCardClick(i)}
                        className={`min-h-[96px] rounded-2xl border-2 p-3 text-sm font-bold transition flex items-center justify-center text-center ${
                          isMatched
                            ? "bg-emerald-500/25 border-emerald-400 text-emerald-100"
                            : isPicked
                              ? "bg-[#C9A84C]/30 border-[#E2C06E] text-[#F5ECD9] scale-[1.03]"
                              : card.kind === "rule"
                                ? "bg-[#162F20] border-[#C9A84C]/35 text-[#E2C06E] hover:border-[#C9A84C]"
                                : "bg-[#102A1B] border-sky-400/30 text-sky-100 hover:border-sky-400"
                        }`}
                      >
                        {card.text}
                      </button>
                    );
                  })}
                </div>
                {allMatched && (
                  <div className="text-center">
                    <p className="text-sm font-bold text-emerald-300 mb-2">
                      أحسنت! تم تطابق جميع بطاقات التجويد بنجاح 🎉
                    </p>
                    <button
                      type="button"
                      onClick={resetAll}
                      className="px-5 py-2 rounded-xl btn-gold text-xs font-bold"
                    >
                      العب مجدداً
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

          {state.gameType === "word_order" && (
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <span className="text-xs font-bold text-[#E2C06E]">
                  {wordQ.title}
                </span>
                <p className="text-xs text-[#C8B89A]/70">
                  اضغط على الكلمات بالترتيب الصحيح لتكوين الآية
                </p>
              </div>

              {/* Target slot */}
              <div className="min-h-[84px] rounded-2xl bg-[#070F0A] border-2 border-dashed border-[#C9A84C]/35 p-4 flex flex-wrap items-center justify-center gap-2.5">
                {state.wordOrder.length === 0 ? (
                  <span className="text-xs text-[#C8B89A]/40">
                    ستظهر الكلمات المختارة هنا...
                  </span>
                ) : (
                  state.wordOrder.map((w, i) => (
                    <button
                      key={`${w}-${i}`}
                      type="button"
                      onClick={() => {
                        if (state.revealed) return;
                        onUpdate({
                          ...state,
                          wordOrder: state.wordOrder.filter((_, j) => j !== i),
                        });
                      }}
                      className="px-4 py-2 rounded-xl bg-[#C9A84C]/25 border border-[#C9A84C]/50 text-[#F5ECD9] font-serif text-xl font-bold"
                    >
                      {w}
                    </button>
                  ))
                )}
              </div>

              {/* Bank */}
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {remainingWords.map((w, i) => (
                  <button
                    key={`${w}-bank-${i}`}
                    type="button"
                    onClick={() => {
                      if (state.revealed) return;
                      const nextOrder = [...state.wordOrder, w];
                      const done = nextOrder.length === wordQ.answer.length;
                      const correct =
                        done && nextOrder.every((x, k) => x === wordQ.answer[k]);
                      onUpdate({
                        ...state,
                        wordOrder: nextOrder,
                        revealed: done,
                        score: state.score + (correct ? 1 : 0),
                        total: state.total + (done ? 1 : 0),
                      });
                    }}
                    className="px-5 py-2.5 rounded-xl bg-[#162F20] border border-[#C9A84C]/30 text-[#F0E6D3] font-serif text-xl hover:border-[#C9A84C]"
                  >
                    {w}
                  </button>
                ))}
              </div>

              {state.revealed && (
                <div className="text-center space-y-3">
                  <p
                    className={`text-sm font-bold ${
                      isWordCorrect ? "text-emerald-300" : "text-red-300"
                    }`}
                  >
                    {isWordCorrect
                      ? "أحسنت! ترتيب الآية صحيح تماماً"
                      : `الترتيب الصحيح: ${wordQ.answer.join(" ")}`}
                  </p>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl btn-gold text-sm font-bold"
                  >
                    الآية التالية <ArrowLeft className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

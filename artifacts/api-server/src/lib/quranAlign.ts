export type StrictnessLevel = "easy" | "normal" | "strict";

export interface AlignedWord {
  index: number;
  expected: string;
  spoken: string | null;
  status: "correct" | "wrong" | "missing";
  hint?: string;
}

export interface AlignmentResult {
  words: AlignedWord[];
  accuracyPct: number;
  mistakesCount: number;
  tajweedNotes: string[];
}

export function normalizeArabicQuran(
  text: string,
  strictness: StrictnessLevel = "normal",
  expandDaggerAlef = false,
): string {
  let out = text
    // Remove Quranic pause/ornamental marks and tatweel
    .replace(/[\u06D6-\u06ED\u0640\u06DF-\u06E8]/g, "")
    .replace(/[^\u0621-\u065F\u0670-\u0671\s]/g, "");

  if (expandDaggerAlef) {
    out = out.replace(/\u0670/g, "ا");
  } else {
    out = out.replace(/\u0670/g, "");
  }

  out = out.replace(/\s+/g, " ").trim();

  if (strictness === "easy") {
    out = out
      .replace(/[\u064B-\u065F]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي");
  } else if (strictness === "normal") {
    // Strip short vowel marks & shadda so Web Speech / ASR Imlaei output matches reliably
    out = out
      .replace(/[\u064B-\u065F]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي");
  } else {
    // Strict: preserve diacritics and shadda (normalize only alef wasla)
    out = out.replace(/ٱ/g, "ا");
  }

  return out;
}

function charEditDistance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j - 1] + cost, prev[j] + 1, curr[j - 1] + 1);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

const MAX_ALIGN_WORDS = 250;
const MAX_DP_CELLS = 62_500;

interface NormalizedExpectedWord {
  raw: string;
  variants: Set<string>;
}

function precomputeExpected(
  uthmaniRaw: string,
  imlaeiRaw: string | undefined,
  strictness: StrictnessLevel,
): NormalizedExpectedWord {
  const variants = new Set<string>([
    normalizeArabicQuran(uthmaniRaw, strictness, false),
    normalizeArabicQuran(uthmaniRaw, strictness, true),
  ]);
  if (imlaeiRaw) {
    variants.add(normalizeArabicQuran(imlaeiRaw, strictness, false));
    variants.add(normalizeArabicQuran(imlaeiRaw, strictness, true));
  }
  return { raw: uthmaniRaw, variants };
}

function wordsMatchPrecomputed(
  expected: NormalizedExpectedWord,
  spokenNorm: string,
  strictness: StrictnessLevel,
): boolean {
  if (!spokenNorm) return false;
  if (expected.variants.has(spokenNorm)) return true;

  if (strictness === "easy" || strictness === "normal") {
    for (const v of expected.variants) {
      if (v.length >= 4 && Math.abs(v.length - spokenNorm.length) <= 1) {
        if (charEditDistance(v, spokenNorm) <= 1) return true;
      }
    }
  }
  return false;
}

function tokenize(text: string): string[] {
  return text
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
}

function buildTajweedHint(word: string): string | undefined {
  if (word.includes("آ") || word.includes("\u0653")) {
    return "انتبه لمقدار المدّ في هذه الكلمة";
  }
  if (word.includes("\u0651")) {
    return "انتبه لنطق الحرف المشدد والغنة إن كان نوناً أو ميماً";
  }
  if (word.includes("ن\u0652")) {
    return "راجع حكم النون الساكنة هنا";
  }
  if (/[قطبجد]\u0652/.test(word)) {
    return "انتبه لحكم القلقلة عند السكون";
  }
  return undefined;
}

export function alignQuranWords(
  expectedText: string,
  spokenText: string,
  strictness: StrictnessLevel = "normal",
  expectedImlaei?: string,
): AlignmentResult {
  const expectedRaw = tokenize(expectedText).slice(0, MAX_ALIGN_WORDS);
  const imlaeiRaw = expectedImlaei ? tokenize(expectedImlaei).slice(0, MAX_ALIGN_WORDS) : [];
  const spokenRaw = tokenize(spokenText).slice(0, MAX_ALIGN_WORDS);

  if (expectedRaw.length === 0) {
    return { words: [], accuracyPct: 0, mistakesCount: 0, tajweedNotes: [] };
  }

  const m = expectedRaw.length;
  const n = Math.min(spokenRaw.length, Math.max(1, Math.floor(MAX_DP_CELLS / m)));
  const expPre = expectedRaw.map((w, idx) =>
    precomputeExpected(
      w,
      imlaeiRaw.length === m ? imlaeiRaw[idx] : undefined,
      strictness,
    ),
  );
  const spkNorm = spokenRaw
    .slice(0, n)
    .map((w) => normalizeArabicQuran(w, strictness, true));

  // Precompute match matrix once so backtracking never re-runs regex/edit distance
  const matchCache: boolean[][] = Array.from({ length: m }, (_, i) => {
    const row = new Array<boolean>(n);
    const exp = expPre[i];
    for (let j = 0; j < n; j++) {
      row[j] = wordsMatchPrecomputed(exp, spkNorm[j], strictness);
    }
    return row;
  });

  // Needleman-Wunsch / edit distance DP for optimal word alignment
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = matchCache[i - 1][j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j - 1] + cost,
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
      );
    }
  }

  const aligned: AlignedWord[] = new Array(m);
  let i = m;
  let j = n;
  while (i > 0) {
    if (j > 0 && dp[i][j] === dp[i - 1][j - 1] + (matchCache[i - 1][j - 1] ? 0 : 1)) {
      const exact = matchCache[i - 1][j - 1];
      aligned[i - 1] = {
        index: i - 1,
        expected: expectedRaw[i - 1],
        spoken: spokenRaw[j - 1],
        status: exact ? "correct" : "wrong",
        hint: exact ? undefined : buildTajweedHint(expectedRaw[i - 1]),
      };
      i--;
      j--;
    } else if (dp[i][j] === dp[i - 1][j] + 1) {
      aligned[i - 1] = {
        index: i - 1,
        expected: expectedRaw[i - 1],
        spoken: null,
        status: "missing",
        hint: buildTajweedHint(expectedRaw[i - 1]),
      };
      i--;
    } else {
      // Extra spoken word — skip
      j--;
    }
  }

  const correctCount = aligned.filter((w) => w.status === "correct").length;
  const mistakesCount = m - correctCount;
  const accuracyPct = Math.round((correctCount / m) * 100);

  const noteSet = new Set<string>();
  for (const w of aligned) {
    if (w.status !== "correct" && w.hint) {
      noteSet.add(`${w.expected}: ${w.hint}`);
    }
  }

  return {
    words: aligned,
    accuracyPct,
    mistakesCount,
    tajweedNotes: Array.from(noteSet).slice(0, 5),
  };
}

import fs from 'node:fs';
import path from 'node:path';
import { normalizePersian, splitPersianLetters } from '../src/game/persian';
import {
  ChapterDefinition,
  DailyProverb,
  LevelDefinition,
  LevelsJsonBundle,
  LexiconJsonBundle,
  MeaningsJsonBundle,
  RawLevelEntry,
  WordCategory,
} from '../src/game/types';
import { sealBinaryJson, sealJson, unsealBinaryJson } from '../src/game/vaultCrypto';

const dataDir = path.resolve(process.cwd(), 'public/game-assets/data');
const levelsVaultPath = path.join(dataDir, 'levels_5000.vault');
const lexiconVaultPath = path.join(dataDir, 'lexicon.vault');
const meaningsVaultPath = path.join(dataDir, 'meanings.vault');

const existingLevelsBundle = unsealBinaryJson<LevelsJsonBundle>(
  fs.readFileSync(levelsVaultPath),
  'aamoza-levels-vault-v2',
);
const lexiconBundle = unsealBinaryJson<LexiconJsonBundle>(
  fs.readFileSync(lexiconVaultPath),
  'aamoza-lexicon-vault-v2',
);
const meaningsBundle = unsealBinaryJson<MeaningsJsonBundle>(
  fs.readFileSync(meaningsVaultPath),
  'aamoza-meanings-vault-v2',
);

interface LexWord {
  w: string;
  n: string;
  l: number;
  t: number;
  c: WordCategory;
  counts: Map<string, number>;
}

function countLetters(norm: string): Map<string, number> {
  const m = new Map<string, number>();
  for (const ch of splitPersianLetters(norm)) {
    m.set(ch, (m.get(ch) ?? 0) + 1);
  }
  return m;
}

function canFormWithCounts(wordCounts: Map<string, number>, poolCounts: Map<string, number>): boolean {
  for (const [ch, need] of wordCounts.entries()) {
    if ((poolCounts.get(ch) ?? 0) < need) return false;
  }
  return true;
}

function multisetUnion(a: Map<string, number>, b: Map<string, number>): string[] {
  const out: string[] = [];
  const keys = new Set([...a.keys(), ...b.keys()]);
  for (const k of keys) {
    const cnt = Math.max(a.get(k) ?? 0, b.get(k) ?? 0);
    for (let i = 0; i < cnt; i += 1) out.push(k);
  }
  return out;
}

function signatureOf(letters: string[]): string {
  return [...letters].map((l) => normalizePersian(l)).sort().join('');
}

const lexWords: LexWord[] = lexiconBundle.words
  .filter((w) => w.l >= 3 && w.l <= 8)
  .map((w) => {
    const norm = normalizePersian(w.n || w.w);
    return {
      w: w.w,
      n: norm,
      l: splitPersianLetters(norm).length,
      t: w.t,
      c: w.c,
      counts: countLetters(norm),
    };
  });

const lexByNorm = new Map<string, LexWord>();
for (const entry of lexWords) {
  if (!lexByNorm.has(entry.n)) lexByNorm.set(entry.n, entry);
}

// 1) Collect candidate wheels (size 5..8)
interface WheelCandidate {
  letters: string[];
  sig: string;
  matches3: LexWord[];
  matches4: LexWord[];
  maxLen: number;
  category: WordCategory;
}

const wheelMap = new Map<string, string[]>();

const registerWheel = (rawLetters: string[]) => {
  const letters = rawLetters.map((ch) => normalizePersian(ch)).filter((ch) => ch.length > 0);
  if (letters.length < 5 || letters.length > 8) return;
  const sig = signatureOf(letters);
  if (!wheelMap.has(sig)) {
    wheelMap.set(sig, letters);
  }
};

// Source A: existing wheels
for (const lvl of existingLevelsBundle.levels) {
  registerWheel(lvl.l);
}

// Source B: every 5..8 letter word in lexicon as natural root wheel
for (const w of lexWords) {
  if (w.l >= 5 && w.l <= 8) {
    registerWheel(splitPersianLetters(w.w));
  }
}

// Source C: synthesize merged compatible pairs (6..8 letters) from tier 1-2 words for huge variety
const anchorWords = lexWords.filter((w) => w.l >= 4 && w.l <= 6 && w.t <= 2);
for (let i = 0; i < anchorWords.length && wheelMap.size < 9000; i += 1) {
  const wa = anchorWords[i];
  const step = (i % 7) + 1;
  for (let j = i + 1; j < anchorWords.length && wheelMap.size < 9000; j += step) {
    const wb = anchorWords[j];
    const merged = multisetUnion(wa.counts, wb.counts);
    if (merged.length >= 6 && merged.length <= 8) {
      registerWheel(merged);
      if (merged.length === 8 && j - i > 60) break;
    }
  }
}

console.log(`Evaluating ${wheelMap.size} unique candidate wheels...`);

const candidates: WheelCandidate[] = [];
for (const [sig, letters] of wheelMap.entries()) {
  const poolCounts = countLetters(letters.join(''));
  const matches3: LexWord[] = [];
  for (const w of lexWords) {
    if (w.l <= letters.length && canFormWithCounts(w.counts, poolCounts)) {
      matches3.push(w);
    }
  }
  if (matches3.length < 4) continue;
  const matches4 = matches3.filter((m) => m.l >= 4);
  if (matches4.length < 2) continue;

  matches3.sort((a, b) => b.l - a.l || a.t - b.t || a.w.localeCompare(b.w, 'fa'));
  const maxLen = matches3[0].l;
  if (maxLen < 4) continue;

  const catCounts = new Map<WordCategory, number>();
  for (const m of matches3.slice(0, 12)) {
    const weight = m.c === 'general' ? 1 : 2;
    catCounts.set(m.c, (catCounts.get(m.c) ?? 0) + weight);
  }
  let dominantCat: WordCategory = 'general';
  let bestCatScore = 0;
  for (const [cat, score] of catCounts.entries()) {
    if (score > bestCatScore) {
      bestCatScore = score;
      dominantCat = cat;
    }
  }

  candidates.push({
    letters,
    sig,
    matches3,
    matches4,
    maxLen,
    category: dominantCat,
  });
}

console.log(`Built ${candidates.length} qualified multi-length wheels.`);

function deterministicShuffle<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  let s = (seed * 1664525 + 1013904223) >>> 0;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function resolveChapterForId(id: number, chapters: ChapterDefinition[]): ChapterDefinition {
  return chapters.find((ch) => id >= ch.startLevel && id <= ch.endLevel) ?? chapters[0];
}

function selectBalancedAnswers(
  cand: WheelCandidate,
  targetCount: number,
  longOnly: boolean,
  seed: number,
): string[] {
  const pool = longOnly ? cand.matches4 : cand.matches3;
  const chosen = new Map<string, LexWord>();

  // Always lock 1-2 longest anchor words first
  const anchors = pool.filter((w) => w.l >= Math.min(cand.maxLen, 5));
  const shuffledAnchors = deterministicShuffle(anchors, seed + 11);
  for (const a of shuffledAnchors.slice(0, 2)) {
    chosen.set(a.n, a);
  }

  // Prefer 4..7 letter words first before adding a capped number of 3-letter words
  const longPool = deterministicShuffle(
    pool.filter((w) => w.l >= 4 && !chosen.has(w.n)),
    seed + 37,
  ).sort((a, b) => a.t - b.t || b.l - a.l);

  const threePool = deterministicShuffle(
    pool.filter((w) => w.l === 3 && !chosen.has(w.n)),
    seed + 73,
  ).sort((a, b) => a.t - b.t);

  const maxThrees = longOnly ? 0 : Math.max(1, Math.floor(targetCount * 0.32));
  const desiredLongCount = targetCount - (longOnly ? 0 : Math.min(threePool.length, maxThrees));

  for (const w of longPool) {
    if (chosen.size >= desiredLongCount) break;
    chosen.set(w.n, w);
  }

  let threesAdded = 0;
  for (const w of threePool) {
    if (chosen.size >= targetCount || threesAdded >= maxThrees) break;
    chosen.set(w.n, w);
    threesAdded += 1;
  }

  // Top up from remaining pool if needed
  for (const w of longPool) {
    if (chosen.size >= targetCount) break;
    chosen.set(w.n, w);
  }
  if (!longOnly) {
    for (const w of threePool) {
      if (chosen.size >= targetCount) break;
      chosen.set(w.n, w);
    }
  }

  return Array.from(chosen.values())
    .sort((a, b) => a.l - b.l || a.w.localeCompare(b.w, 'fa'))
    .map((x) => x.w);
}

// Curated Starter Levels 1..10 (verified against lexicon, progressing from 2 words up to 8 words & 3..7 letters)
const starterRaw: RawLevelEntry[] = [
  {
    id: 1,
    c: 1,
    l: ['گ', 'ل', 'د'],
    a: ['دل', 'گل'],
    d: 'خیلی ساده',
    s: 1,
    r: 10,
    cat: 'general',
    src: 'curated',
  },
  {
    id: 2,
    c: 1,
    l: ['م', 'ا', 'ر', 'د'],
    a: ['دام', 'رام', 'مار', 'مدار'],
    d: 'خیلی ساده',
    s: 2,
    r: 12,
    cat: 'general',
    src: 'curated',
  },
  {
    id: 3,
    c: 1,
    l: ['ک', 'ت', 'ا', 'ب'],
    a: ['باک', 'تاب', 'تاک', 'کتاب'],
    d: 'خیلی ساده',
    s: 3,
    r: 12,
    cat: 'general',
    src: 'curated',
  },
  {
    id: 4,
    c: 1,
    l: ['ب', 'ا', 'ر', 'ا', 'ن'],
    a: ['ناب', 'انار', 'باران'],
    d: 'خیلی ساده',
    s: 4,
    r: 14,
    cat: 'nature',
    src: 'curated',
  },
  {
    id: 5,
    c: 1,
    l: ['د', 'ر', 'ی', 'ا', 'ب'],
    a: ['دیر', 'یاد', 'یار', 'دریا', 'بیدار'],
    d: 'ساده',
    s: 5,
    r: 16,
    cat: 'nature',
    src: 'curated',
  },
  {
    id: 6,
    c: 1,
    l: ['گ', 'ل', 'س', 'ت', 'ا', 'ن'],
    a: ['تنگ', 'سال', 'سنگ', 'سالن', 'گلستان'],
    d: 'ساده',
    s: 6,
    r: 18,
    cat: 'nature',
    src: 'curated',
  },
  {
    id: 7,
    c: 1,
    l: ['پ', 'ر', 'و', 'ا', 'ن', 'ه'],
    a: ['نور', 'هنر', 'هوا', 'پناه', 'روان', 'پروانه'],
    d: 'ساده',
    s: 7,
    r: 20,
    cat: 'nature',
    src: 'curated',
  },
  {
    id: 8,
    c: 1,
    l: ['آ', 'س', 'م', 'ا', 'ن', 'ی'],
    a: ['یاس', 'ایمان', 'نسیم', 'آسمان', 'یاسمن', 'آسمانی'],
    d: 'ساده',
    s: 8,
    r: 22,
    cat: 'nature',
    src: 'curated',
  },
  {
    id: 9,
    c: 1,
    l: ['ن', 'ی', 'ش', 'ا', 'ب', 'و', 'ر'],
    a: ['شیر', 'نور', 'بارش', 'روشن', 'نیرو', 'بیرون', 'نیشابور'],
    d: 'متوسط',
    s: 9,
    r: 24,
    cat: 'cities',
    src: 'curated',
  },
  {
    id: 10,
    c: 1,
    l: ['م', 'ه', 'ر', 'ب', 'ا', 'ن', 'ی'],
    a: ['مهر', 'بهار', 'ماهی', 'میهن', 'نامه', 'برنامه', 'مهربان', 'مهربانی'],
    d: 'متوسط',
    s: 10,
    r: 52,
    cat: 'history',
    src: 'curated',
  },
];

// Sort answers shortest-to-longest in starter stages too
for (const st of starterRaw) {
  st.a.sort((x, y) => splitPersianLetters(x).length - splitPersianLetters(y).length || x.localeCompare(y, 'fa'));
}

const usedLastStage = new Map<string, number>();
const subsetUseCount = new Map<string, number>();
const finalLevels: RawLevelEntry[] = [...starterRaw];

for (let id = 11; id <= 5000; id += 1) {
  const chapter = resolveChapterForId(id, existingLevelsBundle.chapters);
  const isMilestone = id % 10 === 0;
  const wave = id % 5;
  const longOnly = !isMilestone && id > 25 && id % 4 === 0;

  let minCount = 5;
  let maxCount = 7;
  let minWheel = 5;
  let maxWheel = 7;
  let difficulty = 'ساده';

  if (id <= 60) {
    minCount = 5;
    maxCount = 7;
    minWheel = 5;
    maxWheel = 6;
    difficulty = 'ساده';
  } else if (id <= 200) {
    minCount = 6;
    maxCount = isMilestone ? 10 : 8;
    minWheel = 5;
    maxWheel = 7;
    difficulty = 'ساده';
  } else if (id <= 1000) {
    minCount = longOnly ? 6 : 7;
    maxCount = isMilestone ? 11 : longOnly ? 8 : 10;
    minWheel = 6;
    maxWheel = 7;
    difficulty = 'متوسط';
  } else if (id <= 2000) {
    minCount = longOnly ? 6 : 8;
    maxCount = isMilestone ? 12 : longOnly ? 9 : 11;
    minWheel = 6;
    maxWheel = 8;
    difficulty = 'چالش‌برانگیز';
  } else if (id <= 3500) {
    minCount = longOnly ? 7 : 9;
    maxCount = isMilestone ? 13 : longOnly ? 10 : 12;
    minWheel = 6;
    maxWheel = 8;
    difficulty = 'استادانه';
  } else {
    minCount = longOnly ? 7 : 10;
    maxCount = isMilestone ? 14 : longOnly ? 10 : 12;
    minWheel = 7;
    maxWheel = 8;
    difficulty = 'حرفه‌ای';
  }

  const targetCount = isMilestone
    ? maxCount
    : minCount + ((wave + Math.floor(id / 7)) % (maxCount - minCount + 1));

  // Filter candidates capable of supplying this stage cleanly
  const eligible = candidates.filter((cand) => {
    if (cand.letters.length < minWheel || cand.letters.length > maxWheel) return false;
    if (longOnly) return cand.matches4.length >= targetCount;
    return cand.matches3.length >= targetCount && cand.matches4.length >= Math.ceil(targetCount * 0.5);
  });

  const pool = eligible.length > 0 ? eligible : candidates.filter((c) => c.matches3.length >= 6);

  // Pick a wheel maximizing freshness & spacing, preferring chapter category when close
  let bestCand = pool[id % pool.length];
  let bestScore = -Infinity;
  const probeCount = Math.min(pool.length, 48);
  const startProbe = (id * 197) % pool.length;

  for (let p = 0; p < probeCount; p += 1) {
    const idx = (startProbe + p * 17) % pool.length;
    const cand = pool[idx];
    const lastUsed = usedLastStage.get(cand.sig) ?? -9999;
    const gap = id - lastUsed;
    const useCnt = subsetUseCount.get(cand.sig) ?? 0;
    const catBonus = cand.category === chapter.category ? 120 : 0;
    const longBonus = cand.maxLen >= 6 ? 80 : 0;
    const score = Math.min(gap, 2000) - useCnt * 600 + catBonus + longBonus;
    if (score > bestScore) {
      bestScore = score;
      bestCand = cand;
    }
  }

  const useNum = subsetUseCount.get(bestCand.sig) ?? 0;
  usedLastStage.set(bestCand.sig, id);
  subsetUseCount.set(bestCand.sig, useNum + 1);

  const answers = selectBalancedAnswers(bestCand, targetCount, longOnly, id + useNum * 997);
  const maxWordLen = Math.max(...answers.map((w) => splitPersianLetters(w).length));
  const baseReward =
    8 +
    answers.length * 2 +
    (maxWordLen >= 7 ? 5 : maxWordLen >= 5 ? 3 : 1) +
    (longOnly ? 4 : 0);
  const rewardCoins = isMilestone ? baseReward * 2 : baseReward;

  // Scramble display letters deterministically so wheel doesn't spell the longest word clockwise
  const wheelLetters = deterministicShuffle(bestCand.letters, id * 31 + 7);

  finalLevels.push({
    id,
    c: chapter.id,
    l: wheelLetters,
    a: answers,
    d: difficulty,
    s: Math.min(999, Math.round(100 + (id / 5000) * 750 + answers.length * 10 + maxWordLen * 8)),
    r: rewardCoins,
    cat: bestCand.category,
    src: longOnly ? 'curated-long' : 'generated-v2',
  });
}

// Strict verification pass on all 5,000 levels
const answerCountDist: Record<number, number> = {};
const wordLenDist: Record<number, number> = {};
let twoThreeOnlyCount = 0;
const globalLexNormSet = new Set(lexiconBundle.words.map((w) => normalizePersian(w.n || w.w)));

for (const lvl of finalLevels) {
  answerCountDist[lvl.a.length] = (answerCountDist[lvl.a.length] ?? 0) + 1;
  const pool = countLetters(lvl.l.map((x) => normalizePersian(x)).join(''));
  let maxW = 0;
  const seenAns = new Set<string>();
  for (const w of lvl.a) {
    const norm = normalizePersian(w);
    if (!globalLexNormSet.has(norm)) {
      throw new Error(`Stage ${lvl.id}: word "${w}" missing in lexicon!`);
    }
    if (!canFormWithCounts(countLetters(norm), pool)) {
      throw new Error(`Stage ${lvl.id}: word "${w}" cannot be formed from wheel ${lvl.l.join('')}`);
    }
    if (seenAns.has(norm)) {
      throw new Error(`Stage ${lvl.id}: duplicate answer "${w}"`);
    }
    seenAns.add(norm);
    const wl = splitPersianLetters(w).length;
    wordLenDist[wl] = (wordLenDist[wl] ?? 0) + 1;
    if (wl > maxW) maxW = wl;
  }
  if (maxW <= 3) twoThreeOnlyCount += 1;
}

console.log('VERIFIED 5000 LEVELS!');
console.log('Answer count dist:', answerCountDist);
console.log('Word length dist:', wordLenDist);
console.log('Stages with max word len <= 3:', twoThreeOnlyCount);
console.log('Sample Stage 10:', finalLevels[9]);
console.log('Sample Stage 500:', finalLevels[499]);
console.log('Sample Stage 2500:', finalLevels[2499]);
console.log('Sample Stage 4500:', finalLevels[4499]);
console.log('Sample Stage 5000:', finalLevels[4999]);

// Seal updated levels_5000.vault
const updatedLevelsBundle: LevelsJsonBundle = {
  version: 2,
  totalLevels: finalLevels.length,
  chapters: existingLevelsBundle.chapters,
  levels: finalLevels,
};
const sealedLevels = sealBinaryJson(updatedLevelsBundle, 'aamoza-levels-vault-v2');
fs.writeFileSync(levelsVaultPath, sealedLevels);
console.log(`Wrote sealed levels_5000.vault (${sealedLevels.byteLength} bytes)`);

// Also build sealed starter bundle for src/game/starterContent.ts
const starterLevels: LevelDefinition[] = starterRaw.map((raw) => ({
  id: raw.id,
  chapterId: raw.c,
  letters: raw.l,
  answers: raw.a,
  difficulty: raw.d,
  difficultyScore: raw.s,
  rewardCoins: raw.r,
  category: raw.cat,
  source: raw.src,
}));

const extraMeanings: Array<[string, string]> = [
  ['گل', meaningsBundle.meanings['گل'] ?? 'زیباترین بخش خوشبو و رنگارنگ گیاه.'],
  ['دل', meaningsBundle.meanings['دل'] ?? 'قلب؛ مرکز احساسات و مهر.'],
  ['لگد', meaningsBundle.meanings['لگد'] ?? 'ضربه با پا.'],
  ['مار', meaningsBundle.meanings['مار'] ?? 'خزنده‌ای بی‌دست‌وپا با بدنی دراز و فلس‌دار.'],
  ['رام', meaningsBundle.meanings['رام'] ?? 'آرام، مطیع و خوگرفته با انسان.'],
  ['مدار', meaningsBundle.meanings['مدار'] ?? 'مسیر گردش سیاره یا جریان؛ محور و اندازه.'],
  ['دام', meaningsBundle.meanings['دام'] ?? 'تله؛ همچنین حیوان اهلی.'],
  ['کتاب', meaningsBundle.meanings['کتاب'] ?? 'مجموعه‌ای از برگ‌های نوشته‌شده یا چاپ‌شده.'],
  ['باران', meaningsBundle.meanings['باران'] ?? 'قطره‌های آبی که از ابر به زمین می‌بارد.'],
  ['دریا', meaningsBundle.meanings['دریا'] ?? 'پهنه بزرگ آب شور در روی زمین.'],
  ['بیدار', meaningsBundle.meanings['بیدار'] ?? 'هشیار و نخفته؛ آگاه.'],
  ['گلستان', meaningsBundle.meanings['گلستان'] ?? 'باغ پر از گل؛ همچنین اثر جاودانه سعدی شیرازی.'],
  ['پروانه', meaningsBundle.meanings['پروانه'] ?? 'حشره‌ای زیبا با بال‌های رنگارنگ؛ همچنین مجوز رسمی.'],
  ['آسمانی', meaningsBundle.meanings['آسمانی'] ?? 'منسوب به آسمان؛ رنگ آبی روشن.'],
  ['نیشابور', meaningsBundle.meanings['نیشابور'] ?? 'شهر تاریخی و فرهنگی خراسان، زادگاه خیام و عطار.'],
  ['مهربانی', meaningsBundle.meanings['مهربانی'] ?? 'محبت، دلسوزی و خوش‌رفتاری با دیگران.'],
];

const starterPayload: {
  levels: LevelDefinition[];
  proverbs: DailyProverb[];
  meanings: Array<[string, string]>;
} = {
  levels: starterLevels,
  proverbs: meaningsBundle.proverbs.slice(0, 5),
  meanings: extraMeanings,
};

const starterToken = sealJson(starterPayload, 'aamoza-starter-vault-v2');
const starterTsPath = path.resolve(process.cwd(), 'src/game/starterContent.ts');
const existingStarterTs = fs.readFileSync(starterTsPath, 'utf8');
const updatedStarterTs = existingStarterTs.replace(
  /const SEALED_STARTER_BUNDLE =\s*'AMZV2\.[^']*';/,
  `const SEALED_STARTER_BUNDLE =\n  '${starterToken}';`,
);
if (updatedStarterTs === existingStarterTs) {
  throw new Error('Could not update SEALED_STARTER_BUNDLE in src/game/starterContent.ts');
}
fs.writeFileSync(starterTsPath, updatedStarterTs, 'utf8');
console.log(`Updated SEALED_STARTER_BUNDLE in src/game/starterContent.ts (token len ${starterToken.length})`);

import { normalizePersian } from './persian';
import {
  buildStarterLexicon,
  STARTER_CHAPTERS,
  STARTER_LEVELS,
  STARTER_MEANINGS_MAP,
  STARTER_PROVERBS,
} from './starterContent';
import {
  ChapterDefinition,
  DailyProverb,
  LevelDefinition,
  LevelsJsonBundle,
  LexiconEntry,
  LexiconJsonBundle,
  MeaningsJsonBundle,
  RawLevelEntry,
} from './types';
import { sealJson, unsealBinaryJson, unsealJson } from './vaultCrypto';

export interface GameContent {
  chapters: ChapterDefinition[];
  levelCount: number;
  hasLevel: (id: number) => boolean;
  getLevel: (id: number) => LevelDefinition | null;
  lexiconByNormalized: Map<string, LexiconEntry>;
  meaningsByNormalized: Map<string, string>;
  proverbs: DailyProverb[];
  isFullBundleLoaded: boolean;
}

let cachedContent: GameContent | null = null;

function createSealedLevelLookup(rawLevels: RawLevelEntry[] | LevelDefinition[]): {
  hasLevel: (id: number) => boolean;
  getLevel: (id: number) => LevelDefinition | null;
} {
  type MetaEntry = {
    id: number;
    chapterId: number;
    letters: string[];
    sealedAnswers: string;
    difficulty: string;
    difficultyScore: number;
    rewardCoins: number;
    category: LevelDefinition['category'];
    source: string;
  };

  const metaById = new Map<number, MetaEntry>();
  const activeCache = new Map<number, LevelDefinition>();

  for (const raw of rawLevels) {
    const isRaw = 'c' in raw;
    const id = raw.id;
    const answers = isRaw ? raw.a : raw.answers;
    metaById.set(id, {
      id,
      chapterId: isRaw ? raw.c : raw.chapterId,
      letters: isRaw ? raw.l : raw.letters,
      // Keep answers encrypted per-level in RAM until the stage is actually opened
      sealedAnswers: sealJson(answers, `aamoza-lvl-${id}`),
      difficulty: isRaw ? raw.d : raw.difficulty,
      difficultyScore: isRaw ? raw.s : raw.difficultyScore,
      rewardCoins: isRaw ? raw.r : raw.rewardCoins,
      category: isRaw ? raw.cat : raw.category,
      source: isRaw ? raw.src : raw.source,
    });
  }

  return {
    hasLevel: (id: number) => metaById.has(id),
    getLevel: (id: number) => {
      const cached = activeCache.get(id);
      if (cached) return cached;
      const meta = metaById.get(id);
      if (!meta) return null;
      const answers = unsealJson<string[]>(meta.sealedAnswers, `aamoza-lvl-${id}`) ?? [];
      const resolved: LevelDefinition = {
        id: meta.id,
        chapterId: meta.chapterId,
        letters: meta.letters,
        answers,
        difficulty: meta.difficulty,
        difficultyScore: meta.difficultyScore,
        rewardCoins: meta.rewardCoins,
        category: meta.category,
        source: meta.source,
      };
      // Retain only a tiny window of decoded levels in RAM to resist heap dumps
      if (activeCache.size >= 3) {
        const oldestKey = activeCache.keys().next().value;
        if (oldestKey !== undefined) activeCache.delete(oldestKey);
      }
      activeCache.set(id, resolved);
      return resolved;
    },
  };
}

export function getStarterContent(): GameContent {
  const lookup = createSealedLevelLookup(STARTER_LEVELS);
  return {
    chapters: STARTER_CHAPTERS,
    levelCount: STARTER_LEVELS.length,
    ...lookup,
    lexiconByNormalized: buildStarterLexicon(),
    meaningsByNormalized: STARTER_MEANINGS_MAP,
    proverbs: STARTER_PROVERBS,
    isFullBundleLoaded: false,
  };
}

export async function loadGameContent(): Promise<GameContent> {
  if (cachedContent) return cachedContent;

  const [levelsRes, lexiconRes, meaningsRes] = await Promise.all([
    fetch('./game-assets/data/levels_5000.vault'),
    fetch('./game-assets/data/lexicon.vault'),
    fetch('./game-assets/data/meanings.vault'),
  ]);

  if (!levelsRes.ok || !lexiconRes.ok || !meaningsRes.ok) {
    throw new Error('خطا در بارگذاری بسته‌های رمزنگاری‌شده مراحل');
  }

  const [levelsBuf, lexiconBuf, meaningsBuf] = await Promise.all([
    levelsRes.arrayBuffer(),
    lexiconRes.arrayBuffer(),
    meaningsRes.arrayBuffer(),
  ]);

  const levelsBundle = unsealBinaryJson<LevelsJsonBundle>(
    new Uint8Array(levelsBuf),
    'aamoza-levels-vault-v2',
  );
  const lexiconBundle = unsealBinaryJson<LexiconJsonBundle>(
    new Uint8Array(lexiconBuf),
    'aamoza-lexicon-vault-v2',
  );
  const meaningsBundle = unsealBinaryJson<MeaningsJsonBundle>(
    new Uint8Array(meaningsBuf),
    'aamoza-meanings-vault-v2',
  );

  const lookup = createSealedLevelLookup(levelsBundle.levels);

  const lexiconByNormalized = new Map<string, LexiconEntry>();
  for (const entry of lexiconBundle.words) {
    const norm = normalizePersian(entry.n || entry.w);
    if (!lexiconByNormalized.has(norm)) {
      lexiconByNormalized.set(norm, {
        word: entry.w,
        normalized: norm,
        length: entry.l,
        tier: entry.t,
        category: entry.c,
      });
    }
  }

  const meaningsByNormalized = new Map<string, string>();
  for (const [k, v] of Object.entries(meaningsBundle.meanings)) {
    meaningsByNormalized.set(normalizePersian(k), v);
  }

  cachedContent = {
    chapters: levelsBundle.chapters,
    levelCount: levelsBundle.levels.length,
    ...lookup,
    lexiconByNormalized,
    meaningsByNormalized,
    proverbs: meaningsBundle.proverbs,
    isFullBundleLoaded: true,
  };

  return cachedContent;
}

export function getProverbForDate(
  proverbs: DailyProverb[],
  dateKey: string,
  avoidText?: string,
): DailyProverb {
  const pool = proverbs.length > 0 ? proverbs : STARTER_PROVERBS;
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;

  let index = (hash >>> 0) % pool.length;
  if (avoidText && pool.length > 1 && pool[index]?.text === avoidText) {
    index = (index + 1) % pool.length;
  }
  return pool[index];
}

export type WordCategory = 'general' | 'nature' | 'cities' | 'history' | 'food';

export interface ChapterDefinition {
  id: number;
  title: string;
  subtitle: string;
  category: WordCategory;
  startLevel: number;
  endLevel: number;
  accentColor: string;
}

export interface RawLevelEntry {
  id: number;
  c: number;
  l: string[];
  a: string[];
  d: string;
  s: number;
  r: number;
  cat: WordCategory;
  src: string;
}

export interface LevelDefinition {
  id: number;
  chapterId: number;
  letters: string[];
  answers: string[];
  difficulty: string;
  difficultyScore: number;
  rewardCoins: number;
  category: WordCategory;
  source: string;
}

export interface LexiconEntry {
  word: string;
  normalized: string;
  length: number;
  tier: number;
  category: WordCategory;
}

export interface DailyProverb {
  text: string;
  meaning: string;
  source: string;
}

export interface LevelsJsonBundle {
  version: number;
  totalLevels: number;
  chapters: ChapterDefinition[];
  levels: RawLevelEntry[];
}

export interface LexiconJsonBundle {
  version: number;
  count: number;
  words: Array<{
    w: string;
    n: string;
    l: number;
    t: number;
    c: WordCategory;
  }>;
}

export interface MeaningsJsonBundle {
  version: number;
  meanings: Record<string, string>;
  proverbs: DailyProverb[];
}

export type BoardDisplayMode = 'CROSSWORD' | 'ROWS';
export type HintKind = 'letter' | 'shuffle' | 'word';

export const HINT_COSTS: Readonly<Record<HintKind, number>> = Object.freeze({
  letter: 25,
  shuffle: 0,
  word: 60,
});

export const ECONOMY = Object.freeze({
  TOTAL_LEVELS: 5000,
  INITIAL_COINS: 120,
  REPLAY_LEVEL_COINS: 0,
  DAILY_CHALLENGE_COINS: 65,
  BONUS_WORD_COINS: 3,
  MAX_BONUS_WORDS_PER_LEVEL: 15,
  BONUS_PIGGY_TARGET: 10,
  BONUS_PIGGY_REWARD: 40,
  REWARDED_AD_COINS: 25,
  DAILY_AD_LIMIT: 10,
  WEEKLY_REWARDS: Object.freeze([30, 45, 60, 80, 100, 130, 250] as const),
  SPIN_WHEEL_REWARDS: Object.freeze([15, 25, 40, 20, 60, 30, 100, 50] as const),
} as const);

export interface AudioSettings {
  musicEnabled: boolean;
  musicVolume: number;
  sfxEnabled: boolean;
  sfxVolume: number;
  sfxPitch: number;
  hapticsEnabled: boolean;
  boardMode: BoardDisplayMode;
}

export interface DailyQuestSnapshot {
  dateKey: string;
  dailyPuzzleDone: number;
  bonusWordsFound: number;
  stagesCompleted: number;
  bestComboReached: number;
  claimedQuestIds: string[];
}

export interface PlayerProgress {
  playerName: string;
  coins: number;
  unlockedLevel: number;
  levelStars: Record<number, number>;
  totalWordsFound: number;
  totalBonusFound: number;
  dailyChallengesCompleted: string[];
  dailyQuests: DailyQuestSnapshot;
  weeklyDay: number;
  lastWeeklyClaimDate: string;
  adsWatchedDate: string;
  adsWatchedCount: number;
  piggyProgress: number;
  lastSpinDate: string;
  spinsUsedToday: number;
  claimedLandmarks: string[];
  ratedPromptDismissed: boolean;
  lastTimestampMs?: number;
}

export interface ActivePuzzleState {
  levelId: number;
  isDaily: boolean;
  dailyDateKey: string;
  foundAnswers: string[];
  foundBonusWords: string[];
  revealedLetters: Record<number, number[]>;
  hintsUsed: number;
  comboStreak: number;
  bestCombo: number;
}

export type GameScreen = 'title' | 'chapters' | 'playing';
export type ModalKind =
  | 'none'
  | 'victory'
  | 'pause'
  | 'daily'
  | 'shop'
  | 'profile'
  | 'settings'
  | 'meanings'
  | 'spin'
  | 'landmarks'
  | 'rate';

export interface VictorySnapshot {
  levelId: number;
  isDaily: boolean;
  stars: number;
  earnedCoins: number;
  doubleAdClaimed: boolean;
  isFirstClear: boolean;
  bonusWordsCount: number;
  bestCombo: number;
  proverb: DailyProverb;
}

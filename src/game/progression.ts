import { ECONOMY, PlayerProgress } from './types';

export interface SpinWheelSlice {
  index: number;
  coins: number;
  label: string;
  color: string;
  weight: number;
}

export const SPIN_WHEEL_SLICES: SpinWheelSlice[] = [
  { index: 0, coins: 15, label: '۱۵', color: '#0F4C45', weight: 22 },
  { index: 1, coins: 25, label: '۲۵', color: '#14695E', weight: 18 },
  { index: 2, coins: 40, label: '۴۰', color: '#B45309', weight: 12 },
  { index: 3, coins: 20, label: '۲۰', color: '#0F4C45', weight: 20 },
  { index: 4, coins: 60, label: '۶۰', color: '#0369A1', weight: 8 },
  { index: 5, coins: 30, label: '۳۰', color: '#14695E', weight: 14 },
  { index: 6, coins: 100, label: '۱۰۰', color: '#D97706', weight: 2 },
  { index: 7, coins: 50, label: '۵۰', color: '#047857', weight: 4 },
];

export function pickSpinWheelSlice(rng: () => number = Math.random): SpinWheelSlice {
  const totalWeight = SPIN_WHEEL_SLICES.reduce((acc, s) => acc + s.weight, 0);
  let roll = rng() * totalWeight;
  for (const slice of SPIN_WHEEL_SLICES) {
    roll -= slice.weight;
    if (roll <= 0) return slice;
  }
  return SPIN_WHEEL_SLICES[0];
}

export interface SpinAvailability {
  spinsUsedToday: number;
  canFreeSpin: boolean;
  canAdSpin: boolean;
}

export function getSpinAvailability(
  progress: Pick<PlayerProgress, 'lastSpinDate' | 'spinsUsedToday'>,
  todayKey: string,
): SpinAvailability {
  const used = progress.lastSpinDate === todayKey ? progress.spinsUsedToday : 0;
  return {
    spinsUsedToday: used,
    canFreeSpin: used === 0,
    canAdSpin: used === 1,
  };
}

export function isTreasureMilestoneStage(levelId: number, isDaily = false): boolean {
  return !isDaily && levelId > 0 && levelId % 10 === 0;
}

export function advancePiggyBank(currentProgress: number): {
  nextProgress: number;
  isFull: boolean;
} {
  const next = Math.min(ECONOMY.BONUS_PIGGY_TARGET, Math.max(0, currentProgress) + 1);
  return {
    nextProgress: next,
    isFull: next >= ECONOMY.BONUS_PIGGY_TARGET,
  };
}

export function claimPiggyBank(currentProgress: number): {
  claimed: boolean;
  rewardCoins: number;
  nextProgress: number;
} {
  if (currentProgress < ECONOMY.BONUS_PIGGY_TARGET) {
    return {
      claimed: false,
      rewardCoins: 0,
      nextProgress: currentProgress,
    };
  }
  return {
    claimed: true,
    rewardCoins: ECONOMY.BONUS_PIGGY_REWARD,
    nextProgress: 0,
  };
}

export interface IranLandmarkCard {
  id: string;
  title: string;
  city: string;
  unlockLevel: number;
  rewardCoins: number;
  summary: string;
  motif: 'columns' | 'arch' | 'bridge' | 'garden' | 'mountain' | 'dome' | 'fortress' | 'village';
  accent: string;
}

export const IRAN_LANDMARKS: IranLandmarkCard[] = [
  {
    id: 'persepolis',
    title: 'تخت جمشید',
    city: 'مرودشت، فارس',
    unlockLevel: 1,
    rewardCoins: 20,
    summary: 'پایتخت باشکوه هخامنشیان با ستون‌های سنگی و کتیبه‌های ماندگار در دل تاریخ ایران.',
    motif: 'columns',
    accent: '#F5C451',
  },
  {
    id: 'hafezieh',
    title: 'حافظیه',
    city: 'شیراز، فارس',
    unlockLevel: 15,
    rewardCoins: 35,
    summary: 'آرامگاه شاعر غزل‌سرای ایران، لسان‌الغیب حافظ شیرازی میان باغ‌های بهارنارنج.',
    motif: 'arch',
    accent: '#1AB6AD',
  },
  {
    id: 'siosepol',
    title: 'سی‌وسه‌پل',
    city: 'اصفهان',
    unlockLevel: 50,
    rewardCoins: 50,
    summary: 'شاهکار معماری دوره صفویه با سی‌وسه دهانه باشکوه بر روی زاینده‌رود.',
    motif: 'bridge',
    accent: '#38BDF8',
  },
  {
    id: 'fin_garden',
    title: 'باغ فین',
    city: 'کاشان، اصفهان',
    unlockLevel: 150,
    rewardCoins: 65,
    summary: 'نگین باغ‌های ایرانی با چشمه‌های زلال، سروهای کهن و کاشی‌کاری‌های فیروزه‌ای.',
    motif: 'garden',
    accent: '#4ADE80',
  },
  {
    id: 'damavand',
    title: 'قله دماوند',
    city: 'البرز، مازندران',
    unlockLevel: 300,
    rewardCoins: 85,
    summary: 'بلندترین قله ایران و نماد استواری، شکوه و افسانه‌های کهن آرش کمانگیر.',
    motif: 'mountain',
    accent: '#93C5FD',
  },
  {
    id: 'naqsh_jahan',
    title: 'میدان نقش جهان',
    city: 'اصفهان',
    unlockLevel: 700,
    rewardCoins: 100,
    summary: 'یکی از بزرگ‌ترین و زیباترین میدان‌های تاریخی جهان با گنبدهای لاجوردی و بازارهای اصیل.',
    motif: 'dome',
    accent: '#FBBF24',
  },
  {
    id: 'arg_bam',
    title: 'ارگ بم',
    city: 'بم، کرمان',
    unlockLevel: 1500,
    rewardCoins: 125,
    summary: 'بزرگ‌ترین سازه خشتی جهان در حاشیه کویر، یادگاری پرغرور از معماری کویری ایران.',
    motif: 'fortress',
    accent: '#FB923C',
  },
  {
    id: 'masouleh',
    title: 'روستای ماسوله',
    city: 'فومن، گیلان',
    unlockLevel: 3000,
    rewardCoins: 150,
    summary: 'شهر پلکانی مه‌آلود در کوهستان‌های سرسبز شمال که حیاط هر خانه بام خانه پایین است.',
    motif: 'village',
    accent: '#34D399',
  },
];

export interface LandmarkProgressView extends IranLandmarkCard {
  unlocked: boolean;
  claimed: boolean;
  canClaim: boolean;
}

export function getLandmarkStates(
  unlockedLevel: number,
  claimedIds: string[],
): LandmarkProgressView[] {
  const claimedSet = new Set(claimedIds);
  return IRAN_LANDMARKS.map((card) => {
    const unlocked = unlockedLevel >= card.unlockLevel;
    const claimed = claimedSet.has(card.id);
    return {
      ...card,
      unlocked,
      claimed,
      canClaim: unlocked && !claimed,
    };
  });
}

export interface ChapterVisualTheme {
  chapterId: number;
  gradientCss: string;
  accentHex: string;
  tintLabel: string;
}

export const CHAPTER_VISUAL_THEMES: Record<number, ChapterVisualTheme> = {
  1: {
    chapterId: 1,
    gradientCss:
      'linear-gradient(180deg, rgba(6, 24, 21, 0.90) 0%, rgba(9, 36, 31, 0.85) 55%, rgba(5, 19, 17, 0.96) 100%)',
    accentHex: '#1AB6AD',
    tintLabel: 'باغ فیروزه‌ای',
  },
  2: {
    chapterId: 2,
    gradientCss:
      'linear-gradient(180deg, rgba(7, 30, 19, 0.91) 0%, rgba(12, 46, 28, 0.84) 55%, rgba(5, 22, 14, 0.97) 100%)',
    accentHex: '#22C55E',
    tintLabel: 'جنگل بهاری',
  },
  3: {
    chapterId: 3,
    gradientCss:
      'linear-gradient(180deg, rgba(8, 25, 42, 0.91) 0%, rgba(12, 40, 66, 0.84) 55%, rgba(5, 17, 30, 0.97) 100%)',
    accentHex: '#38BDF8',
    tintLabel: 'کاشی‌های نیلگون',
  },
  4: {
    chapterId: 4,
    gradientCss:
      'linear-gradient(180deg, rgba(31, 21, 10, 0.91) 0%, rgba(48, 32, 13, 0.84) 55%, rgba(22, 14, 7, 0.97) 100%)',
    accentHex: '#F59E0B',
    tintLabel: 'گنجینه کهن',
  },
  5: {
    chapterId: 5,
    gradientCss:
      'linear-gradient(180deg, rgba(36, 13, 21, 0.91) 0%, rgba(56, 18, 30, 0.84) 55%, rgba(24, 8, 14, 0.97) 100%)',
    accentHex: '#FB7185',
    tintLabel: 'یاقوت و زعفران',
  },
};

export function getChapterVisualTheme(chapterId: number | undefined): ChapterVisualTheme {
  return CHAPTER_VISUAL_THEMES[chapterId ?? 1] ?? CHAPTER_VISUAL_THEMES[1];
}

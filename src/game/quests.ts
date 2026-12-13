import { DailyQuestSnapshot } from './types';

export type DailyQuestId = 'daily_puzzle' | 'bonus_hunter' | 'stage_explorer' | 'combo_master';

export interface DailyQuestDefinition {
  id: DailyQuestId;
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
}

export interface DailyQuestView extends DailyQuestDefinition {
  current: number;
  completed: boolean;
  claimed: boolean;
  canClaim: boolean;
}

export type DailyQuestEvent =
  | { type: 'daily_puzzle' }
  | { type: 'bonus_word' }
  | { type: 'stage_complete' }
  | { type: 'combo'; combo: number };

export const DAILY_QUEST_DEFINITIONS: DailyQuestDefinition[] = [
  {
    id: 'daily_puzzle',
    title: 'معمای حکمت روز',
    description: 'معمای ویژه امروز را به طور کامل حل کنید',
    target: 1,
    rewardCoins: 40,
  },
  {
    id: 'bonus_hunter',
    title: 'شکارچی واژه‌های کهن',
    description: '۵ واژه اضافی معتبر در مراحل امروز پیدا کنید',
    target: 5,
    rewardCoins: 45,
  },
  {
    id: 'stage_explorer',
    title: 'فاتح مراحل جدول',
    description: '۳ مرحله داستانی را امروز با موفقیت به پایان برسانید',
    target: 3,
    rewardCoins: 50,
  },
  {
    id: 'combo_master',
    title: 'تک‌ضرب بدون خطا',
    description: 'به زنجیره ۴ واژه پیاپی بدون اشتباه برسید',
    target: 4,
    rewardCoins: 35,
  },
];

export function createFreshDailyQuests(todayKey: string): DailyQuestSnapshot {
  return {
    dateKey: todayKey,
    dailyPuzzleDone: 0,
    bonusWordsFound: 0,
    stagesCompleted: 0,
    bestComboReached: 0,
    claimedQuestIds: [],
  };
}

export function normalizeDailyQuests(
  snapshot: DailyQuestSnapshot | undefined,
  todayKey: string,
): DailyQuestSnapshot {
  if (!snapshot || snapshot.dateKey !== todayKey) {
    return createFreshDailyQuests(todayKey);
  }
  return {
    dateKey: todayKey,
    dailyPuzzleDone: Math.max(0, snapshot.dailyPuzzleDone),
    bonusWordsFound: Math.max(0, snapshot.bonusWordsFound),
    stagesCompleted: Math.max(0, snapshot.stagesCompleted),
    bestComboReached: Math.max(0, snapshot.bestComboReached),
    claimedQuestIds: [...snapshot.claimedQuestIds],
  };
}

function getCurrentValueForQuest(snapshot: DailyQuestSnapshot, id: DailyQuestId): number {
  switch (id) {
    case 'daily_puzzle':
      return snapshot.dailyPuzzleDone;
    case 'bonus_hunter':
      return snapshot.bonusWordsFound;
    case 'stage_explorer':
      return snapshot.stagesCompleted;
    case 'combo_master':
      return snapshot.bestComboReached;
  }
}

export function getDailyQuestStates(
  snapshot: DailyQuestSnapshot | undefined,
  todayKey: string,
): DailyQuestView[] {
  const normalized = normalizeDailyQuests(snapshot, todayKey);
  const claimedSet = new Set(normalized.claimedQuestIds);

  return DAILY_QUEST_DEFINITIONS.map((def) => {
    const rawCurrent = getCurrentValueForQuest(normalized, def.id);
    const current = Math.min(def.target, rawCurrent);
    const completed = current >= def.target;
    const claimed = claimedSet.has(def.id);
    return {
      ...def,
      current,
      completed,
      claimed,
      canClaim: completed && !claimed,
    };
  });
}

export function recordDailyQuestEvent(
  snapshot: DailyQuestSnapshot | undefined,
  todayKey: string,
  event: DailyQuestEvent,
): { nextSnapshot: DailyQuestSnapshot; newlyCompletedQuests: DailyQuestDefinition[] } {
  const prev = normalizeDailyQuests(snapshot, todayKey);
  const beforeStates = getDailyQuestStates(prev, todayKey);
  const next: DailyQuestSnapshot = { ...prev, claimedQuestIds: [...prev.claimedQuestIds] };

  switch (event.type) {
    case 'daily_puzzle':
      next.dailyPuzzleDone = Math.min(1, prev.dailyPuzzleDone + 1);
      break;
    case 'bonus_word':
      next.bonusWordsFound = Math.min(5, prev.bonusWordsFound + 1);
      break;
    case 'stage_complete':
      next.stagesCompleted = Math.min(3, prev.stagesCompleted + 1);
      break;
    case 'combo':
      next.bestComboReached = Math.min(4, Math.max(prev.bestComboReached, event.combo));
      break;
  }

  const afterStates = getDailyQuestStates(next, todayKey);
  const newlyCompletedQuests = afterStates.filter((after, idx) => {
    const before = beforeStates[idx];
    return after.completed && !before.completed;
  });

  return { nextSnapshot: next, newlyCompletedQuests };
}

export function claimDailyQuestReward(
  snapshot: DailyQuestSnapshot | undefined,
  todayKey: string,
  questId: DailyQuestId,
): { claimed: boolean; rewardCoins: number; nextSnapshot: DailyQuestSnapshot } {
  const normalized = normalizeDailyQuests(snapshot, todayKey);
  const states = getDailyQuestStates(normalized, todayKey);
  const target = states.find((q) => q.id === questId);

  if (!target || !target.canClaim) {
    return {
      claimed: false,
      rewardCoins: 0,
      nextSnapshot: normalized,
    };
  }

  return {
    claimed: true,
    rewardCoins: target.rewardCoins,
    nextSnapshot: {
      ...normalized,
      claimedQuestIds: [...normalized.claimedQuestIds, questId],
    },
  };
}

export function hasClaimableDailyQuest(
  snapshot: DailyQuestSnapshot | undefined,
  todayKey: string,
): boolean {
  return getDailyQuestStates(snapshot, todayKey).some((q) => q.canClaim);
}

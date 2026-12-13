import { ActivePuzzleState, AudioSettings, ECONOMY, PlayerProgress } from './types';
import { sealJson, unsealJson } from './vaultCrypto';

const PROGRESS_KEY = 'aamoza_player_progress_v1';
const AUDIO_KEY = 'aamoza_audio_settings_v1';
const ACTIVE_PUZZLE_KEY = 'aamoza_active_puzzle_v1';

const PROGRESS_VAULT_DOMAIN = 'aamoza-progress-vault-v2';
const PUZZLE_VAULT_DOMAIN = 'aamoza-active-puzzle-vault-v2';

export const DEFAULT_PROGRESS: PlayerProgress = {
  playerName: 'ماجراجو',
  coins: ECONOMY.INITIAL_COINS,
  unlockedLevel: 1,
  levelStars: {},
  totalWordsFound: 0,
  totalBonusFound: 0,
  dailyChallengesCompleted: [],
  dailyQuests: {
    dateKey: '',
    dailyPuzzleDone: 0,
    bonusWordsFound: 0,
    stagesCompleted: 0,
    bestComboReached: 0,
    claimedQuestIds: [],
  },
  weeklyDay: 0,
  lastWeeklyClaimDate: '',
  adsWatchedDate: '',
  adsWatchedCount: 0,
  piggyProgress: 0,
  lastSpinDate: '',
  spinsUsedToday: 0,
  claimedLandmarks: [],
  ratedPromptDismissed: false,
  lastTimestampMs: 0,
};

export const DEFAULT_AUDIO: AudioSettings = {
  musicEnabled: true,
  musicVolume: 0.35,
  sfxEnabled: true,
  sfxVolume: 0.7,
  sfxPitch: 1.0,
  hapticsEnabled: true,
  boardMode: 'ROWS',
};

function safeInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function sanitizeStringArray(value: unknown, maxItems = 500): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string' && item.length > 0 && item.length <= 64)
    .slice(0, maxItems);
}

function sanitizePlayerName(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_PROGRESS.playerName;
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 24);
  return cleaned || DEFAULT_PROGRESS.playerName;
}

function sanitizeLevelStars(value: unknown): Record<number, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const result: Record<number, number> = {};
  for (const [key, rawStars] of Object.entries(value)) {
    const levelId = Number(key);
    if (Number.isInteger(levelId) && levelId >= 1 && levelId <= ECONOMY.TOTAL_LEVELS) {
      result[levelId] = safeInt(rawStars, 1, 1, 3);
    }
  }
  return result;
}

export function sanitizeProgressObject(parsed: Partial<PlayerProgress> | null | undefined): PlayerProgress {
  if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PROGRESS };
  const rawQuests = parsed.dailyQuests;
  return {
    ...DEFAULT_PROGRESS,
    playerName: sanitizePlayerName(parsed.playerName),
    coins: safeInt(parsed.coins, DEFAULT_PROGRESS.coins, 0, 10_000_000),
    unlockedLevel: safeInt(parsed.unlockedLevel, 1, 1, ECONOMY.TOTAL_LEVELS),
    levelStars: sanitizeLevelStars(parsed.levelStars),
    totalWordsFound: safeInt(parsed.totalWordsFound, 0, 0, 1_000_000),
    totalBonusFound: safeInt(parsed.totalBonusFound, 0, 0, 1_000_000),
    dailyChallengesCompleted: sanitizeStringArray(parsed.dailyChallengesCompleted, 1000),
    dailyQuests:
      rawQuests && typeof rawQuests === 'object'
        ? {
            dateKey: typeof rawQuests.dateKey === 'string' ? rawQuests.dateKey.slice(0, 16) : '',
            dailyPuzzleDone: safeInt(rawQuests.dailyPuzzleDone, 0, 0, 10),
            bonusWordsFound: safeInt(rawQuests.bonusWordsFound, 0, 0, 1000),
            stagesCompleted: safeInt(rawQuests.stagesCompleted, 0, 0, 1000),
            bestComboReached: safeInt(rawQuests.bestComboReached, 0, 0, 100),
            claimedQuestIds: sanitizeStringArray(rawQuests.claimedQuestIds, 16),
          }
        : { ...DEFAULT_PROGRESS.dailyQuests },
    weeklyDay: safeInt(parsed.weeklyDay, 0, 0, ECONOMY.WEEKLY_REWARDS.length - 1),
    lastWeeklyClaimDate: typeof parsed.lastWeeklyClaimDate === 'string' ? parsed.lastWeeklyClaimDate.slice(0, 16) : '',
    adsWatchedDate: typeof parsed.adsWatchedDate === 'string' ? parsed.adsWatchedDate.slice(0, 16) : '',
    adsWatchedCount: safeInt(parsed.adsWatchedCount, 0, 0, ECONOMY.DAILY_AD_LIMIT),
    piggyProgress: safeInt(parsed.piggyProgress, 0, 0, ECONOMY.BONUS_PIGGY_TARGET),
    lastSpinDate: typeof parsed.lastSpinDate === 'string' ? parsed.lastSpinDate.slice(0, 16) : '',
    spinsUsedToday: safeInt(parsed.spinsUsedToday, 0, 0, 2),
    claimedLandmarks: sanitizeStringArray(parsed.claimedLandmarks, 64),
    ratedPromptDismissed: Boolean(parsed.ratedPromptDismissed),
    lastTimestampMs: safeInt(parsed.lastTimestampMs, 0, 0, Number.MAX_SAFE_INTEGER),
  };
}

export function isClockTampered(progress: Pick<PlayerProgress, 'lastTimestampMs'>, nowMs = Date.now()): boolean {
  const last = progress.lastTimestampMs ?? 0;
  return last > 0 && nowMs + 120_000 < last;
}

export function loadProgress(): PlayerProgress {
  if (typeof window === 'undefined') return { ...DEFAULT_PROGRESS };
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const decoded = unsealJson<Partial<PlayerProgress>>(raw, PROGRESS_VAULT_DOMAIN);
    if (!decoded) return { ...DEFAULT_PROGRESS };
    return sanitizeProgressObject(decoded);
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: PlayerProgress): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = sanitizeProgressObject({
      ...progress,
      lastTimestampMs: Math.max(progress.lastTimestampMs ?? 0, Date.now()),
    });
    window.localStorage.setItem(PROGRESS_KEY, sealJson(clean, PROGRESS_VAULT_DOMAIN));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAudioSettings(): AudioSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_AUDIO };
  try {
    const raw = window.localStorage.getItem(AUDIO_KEY);
    if (!raw) return { ...DEFAULT_AUDIO };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    const musicVol = Number(parsed.musicVolume);
    const sfxVol = Number(parsed.sfxVolume);
    const sfxPitch = Number(parsed.sfxPitch);
    return {
      ...DEFAULT_AUDIO,
      musicEnabled: parsed.musicEnabled !== undefined ? Boolean(parsed.musicEnabled) : DEFAULT_AUDIO.musicEnabled,
      musicVolume: Number.isFinite(musicVol) ? Math.max(0, Math.min(1, musicVol)) : DEFAULT_AUDIO.musicVolume,
      sfxEnabled: parsed.sfxEnabled !== undefined ? Boolean(parsed.sfxEnabled) : DEFAULT_AUDIO.sfxEnabled,
      sfxVolume: Number.isFinite(sfxVol) ? Math.max(0, Math.min(1, sfxVol)) : DEFAULT_AUDIO.sfxVolume,
      sfxPitch: Number.isFinite(sfxPitch) ? Math.max(0.7, Math.min(1.4, sfxPitch)) : DEFAULT_AUDIO.sfxPitch,
      hapticsEnabled: parsed.hapticsEnabled !== undefined ? Boolean(parsed.hapticsEnabled) : DEFAULT_AUDIO.hapticsEnabled,
      boardMode: 'ROWS',
    };
  } catch {
    return { ...DEFAULT_AUDIO };
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIO_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function loadActivePuzzle(): ActivePuzzleState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_PUZZLE_KEY);
    if (!raw) return null;
    const parsed = unsealJson<ActivePuzzleState>(raw, PUZZLE_VAULT_DOMAIN);
    if (!parsed || typeof parsed.levelId !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveActivePuzzle(puzzle: ActivePuzzleState | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!puzzle) {
      window.localStorage.removeItem(ACTIVE_PUZZLE_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_PUZZLE_KEY, sealJson(puzzle, PUZZLE_VAULT_DOMAIN));
    }
  } catch {
    // Ignore
  }
}

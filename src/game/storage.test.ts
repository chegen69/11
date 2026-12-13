import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_PROGRESS,
  isClockTampered,
  loadProgress,
  sanitizeProgressObject,
  saveProgress,
} from './storage';
import { ECONOMY } from './types';

function withMockLocalStorage(fn: (store: Map<string, string>) => void): void {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as Record<string, unknown>).window;
  (globalThis as Record<string, unknown>).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };
  try {
    fn(store);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  }
}

test('sanitizeProgressObject rejects NaN, Infinity, negative numbers, and corrupted arrays', () => {
  const dirty = {
    playerName: '\u0000\u0007   بازیکن تست   ',
    coins: 'not-a-number' as unknown as number,
    unlockedLevel: 999999,
    levelStars: { '0': 5, '1': 3, '2': 99, abc: 2 } as unknown as Record<number, number>,
    totalWordsFound: -50,
    adsWatchedCount: 999,
    piggyProgress: Infinity,
    spinsUsedToday: 100,
    claimedLandmarks: [123, 'persepolis'] as unknown as string[],
  };

  const clean = sanitizeProgressObject(dirty);
  assert.equal(clean.playerName, 'بازیکن تست');
  assert.equal(clean.coins, DEFAULT_PROGRESS.coins);
  assert.equal(clean.unlockedLevel, ECONOMY.TOTAL_LEVELS);
  assert.deepEqual(clean.levelStars, { 1: 3, 2: 3 });
  assert.equal(clean.totalWordsFound, 0);
  assert.equal(clean.adsWatchedCount, ECONOMY.DAILY_AD_LIMIT);
  assert.equal(clean.piggyProgress, DEFAULT_PROGRESS.piggyProgress);
  assert.equal(clean.spinsUsedToday, 2);
  assert.deepEqual(clean.claimedLandmarks, ['persepolis']);
});

test('isClockTampered detects backward clock rollback beyond tolerance', () => {
  const base = 1_750_000_000_000;
  assert.equal(isClockTampered({ lastTimestampMs: 0 }, base), false);
  assert.equal(isClockTampered({ lastTimestampMs: base }, base + 5_000), false);
  assert.equal(isClockTampered({ lastTimestampMs: base }, base - 60_000), false);
  assert.equal(isClockTampered({ lastTimestampMs: base }, base - 180_000), true);
});

test('saveProgress seals storage as AMZV2 token and loadProgress rejects tampered JSON edits', () => {
  withMockLocalStorage((store) => {
    const custom = {
      ...DEFAULT_PROGRESS,
      playerName: 'سارا',
      coins: 345,
      unlockedLevel: 12,
    };
    saveProgress(custom);

    const raw = store.get('aamoza_player_progress_v1');
    assert.ok(raw && raw.startsWith('AMZV2.'));
    assert.equal(raw.includes('345'), false);
    assert.equal(raw.includes('سارا'), false);

    const loaded = loadProgress();
    assert.equal(loaded.coins, 345);
    assert.equal(loaded.unlockedLevel, 12);
    assert.equal(loaded.playerName, 'سارا');

    // Simulate manual Lucky Patcher / DevTools localStorage JSON override
    store.set('aamoza_player_progress_v1', JSON.stringify({ coins: 999999, unlockedLevel: 5000 }));
    const afterTamper = loadProgress();
    assert.equal(afterTamper.coins, DEFAULT_PROGRESS.coins);
    assert.equal(afterTamper.unlockedLevel, 1);
  });
});


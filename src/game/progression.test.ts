import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { getProverbForDate } from './contentLoader';
import {
  advancePiggyBank,
  claimPiggyBank,
  getChapterVisualTheme,
  getLandmarkStates,
  getSpinAvailability,
  IRAN_LANDMARKS,
  isTreasureMilestoneStage,
  pickSpinWheelSlice,
  SPIN_WHEEL_SLICES,
} from './progression';
import { STARTER_LEVELS, STARTER_PROVERBS } from './starterContent';
import { ECONOMY, MeaningsJsonBundle } from './types';
import { unsealBinaryJson } from './vaultCrypto';

test('piggy bank fills up to BONUS_PIGGY_TARGET (10), rewards 40 coins, and resets cleanly', () => {
  let progress = 0;
  for (let i = 1; i < ECONOMY.BONUS_PIGGY_TARGET; i += 1) {
    const step = advancePiggyBank(progress);
    assert.equal(step.nextProgress, i);
    assert.equal(step.isFull, false);
    const earlyClaim = claimPiggyBank(step.nextProgress);
    assert.equal(earlyClaim.claimed, false);
    assert.equal(earlyClaim.rewardCoins, 0);
    progress = step.nextProgress;
  }

  const fullStep = advancePiggyBank(progress);
  assert.equal(fullStep.nextProgress, ECONOMY.BONUS_PIGGY_TARGET);
  assert.equal(fullStep.isFull, true);

  // Advancing past full clamps cleanly
  const clamped = advancePiggyBank(fullStep.nextProgress);
  assert.equal(clamped.nextProgress, ECONOMY.BONUS_PIGGY_TARGET);

  const claim = claimPiggyBank(fullStep.nextProgress);
  assert.equal(claim.claimed, true);
  assert.equal(claim.rewardCoins, ECONOMY.BONUS_PIGGY_REWARD);
  assert.equal(claim.rewardCoins, 40);
  assert.equal(claim.nextProgress, 0);
});

test('spin wheel availability grants 1 free + 1 ad spin per day and resets on new date', () => {
  const today = '2026-12-12';
  const yesterday = '2026-12-11';

  const fresh = getSpinAvailability({ lastSpinDate: '', spinsUsedToday: 0 }, today);
  assert.equal(fresh.canFreeSpin, true);
  assert.equal(fresh.canAdSpin, false);

  const afterFree = getSpinAvailability({ lastSpinDate: today, spinsUsedToday: 1 }, today);
  assert.equal(afterFree.canFreeSpin, false);
  assert.equal(afterFree.canAdSpin, true);

  const afterBoth = getSpinAvailability({ lastSpinDate: today, spinsUsedToday: 2 }, today);
  assert.equal(afterBoth.canFreeSpin, false);
  assert.equal(afterBoth.canAdSpin, false);

  const newDay = getSpinAvailability({ lastSpinDate: yesterday, spinsUsedToday: 2 }, today);
  assert.equal(newDay.spinsUsedToday, 0);
  assert.equal(newDay.canFreeSpin, true);
});

test('spin wheel weighted sampler covers slice range validly', () => {
  assert.equal(SPIN_WHEEL_SLICES.length, 8);
  const first = pickSpinWheelSlice(() => 0);
  assert.equal(first.index, 0);
  const last = pickSpinWheelSlice(() => 0.9999);
  assert.equal(last.index, 7);
});

test('treasure milestone stages trigger every 10th story level and award 2x coins on Stage 10', () => {
  assert.equal(isTreasureMilestoneStage(1, false), false);
  assert.equal(isTreasureMilestoneStage(9, false), false);
  assert.equal(isTreasureMilestoneStage(10, false), true);
  assert.equal(isTreasureMilestoneStage(20, false), true);
  assert.equal(isTreasureMilestoneStage(10, true), false);

  const stage10 = STARTER_LEVELS.find((l) => l.id === 10);
  assert.ok(stage10);
  assert.ok(stage10.answers.length >= 8);
  assert.equal(stage10.rewardCoins, 52);
});

test('landmarks unlock progressively and track claimed state', () => {
  assert.equal(IRAN_LANDMARKS.length, 8);
  const atLevel1 = getLandmarkStates(1, []);
  assert.equal(atLevel1[0].id, 'persepolis');
  assert.equal(atLevel1[0].unlocked, true);
  assert.equal(atLevel1[0].canClaim, true);
  assert.equal(atLevel1[1].unlocked, false);

  const afterClaim = getLandmarkStates(15, ['persepolis']);
  assert.equal(afterClaim[0].claimed, true);
  assert.equal(afterClaim[0].canClaim, false);
  assert.equal(afterClaim[1].id, 'hafezieh');
  assert.equal(afterClaim[1].unlocked, true);
  assert.equal(afterClaim[1].canClaim, true);
});

test('chapter visual themes resolve distinctly for all 5 chapters', () => {
  const seenGradients = new Set<string>();
  for (let ch = 1; ch <= 5; ch += 1) {
    const theme = getChapterVisualTheme(ch);
    assert.equal(theme.chapterId, ch);
    seenGradients.add(theme.gradientCss);
  }
  assert.equal(seenGradients.size, 5);
});

test('expanded poems and proverbs treasury includes love themes and avoids consecutive repeats', () => {
  assert.ok(STARTER_PROVERBS.length >= 20, `expected >=20 starter proverbs, got ${STARTER_PROVERBS.length}`);

  const vaultPath = path.resolve(process.cwd(), 'public/game-assets/data/meanings.vault');
  const rawVault = fs.readFileSync(vaultPath);
  const unsealed = unsealBinaryJson<MeaningsJsonBundle>(
    new Uint8Array(rawVault),
    'aamoza-meanings-vault-v2',
  );
  assert.ok(unsealed.proverbs.length >= 80, `expected >=80 vault proverbs, got ${unsealed.proverbs.length}`);

  const uniqueTexts = new Set(unsealed.proverbs.map((p) => p.text.trim()));
  assert.equal(uniqueTexts.size, unsealed.proverbs.length, 'proverb texts must be unique');

  const loveKeywords = ['عشق', 'محبت', 'دوست', 'مهر', 'دل'];
  const loveCount = unsealed.proverbs.filter((p) =>
    loveKeywords.some((kw) => p.text.includes(kw) || p.meaning.includes(kw)),
  ).length;
  assert.ok(loveCount >= 30, `expected rich love & affection coverage, got ${loveCount}`);

  const picked = new Set<string>();
  for (let i = 1; i <= 25; i += 1) {
    const chosen = getProverbForDate(unsealed.proverbs, `2026-12-12-${i}-${i * 3}`);
    picked.add(chosen.text);
  }
  assert.ok(picked.size >= 15, `expected broad distribution across 25 draws, got ${picked.size}`);

  const baseline = getProverbForDate(unsealed.proverbs, '2026-12-12-1-2');
  const nextWithoutRepeat = getProverbForDate(
    unsealed.proverbs,
    '2026-12-12-1-2',
    baseline.text,
  );
  assert.notEqual(nextWithoutRepeat.text, baseline.text);
});


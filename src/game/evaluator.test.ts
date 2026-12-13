import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCrosswordLayout } from './crosswordLayout';
import {
  calculateStars,
  computeDailyLevelIndex,
  computeLevelCompletionCoins,
  evaluateSwipedWord,
  pickSmartLetterHint,
  shuffleDistinct,
} from './evaluator';
import { canFormWord, normalizePersian, splitPersianLetters, toPersianDigits } from './persian';
import { ECONOMY, HINT_COSTS, LevelDefinition, LexiconEntry } from './types';

const SAMPLE_LEVEL: LevelDefinition = {
  id: 1,
  chapterId: 1,
  letters: ['گ', 'ل', 'د'],
  answers: ['گل', 'دل'],
  difficulty: 'خیلی ساده',
  difficultyScore: 1,
  rewardCoins: 10,
  category: 'general',
  source: 'curated',
};

const SAMPLE_LEXICON = new Map<string, LexiconEntry>([
  ['گل', { word: 'گل', normalized: 'گل', length: 2, tier: 1, category: 'general' }],
  ['دل', { word: 'دل', normalized: 'دل', length: 2, tier: 1, category: 'general' }],
  ['لد', { word: 'لد', normalized: 'لد', length: 2, tier: 2, category: 'general' }],
]);

test('normalizePersian unifies Arabic, Alef Madda, and converts digits', () => {
  assert.equal(normalizePersian('كتاب'), 'کتاب');
  assert.equal(normalizePersian('ايراني'), 'ایرانی');
  assert.equal(normalizePersian('آباد'), 'اباد');
  assert.equal(toPersianDigits(5000), '۵۰۰۰');
});

test('canFormWord respects wheel letter multiplicity', () => {
  const wheel = ['م', 'ا', 'ه', 'ش'];
  assert.equal(canFormWord('ماه', wheel), true);
  assert.equal(canFormWord('شام', wheel), true);
  assert.equal(canFormWord('ماما', wheel), false);
});

test('evaluateSwipedWord handles Level 1 answers, duplicates, bonus words, and invalid inputs', () => {
  const hit = evaluateSwipedWord(SAMPLE_LEVEL, 'گل', [], [], SAMPLE_LEXICON);
  assert.deepEqual(hit, { type: 'answer', word: 'گل', answerIndex: 0 });

  const dup = evaluateSwipedWord(SAMPLE_LEVEL, 'گل', ['گل'], [], SAMPLE_LEXICON);
  assert.deepEqual(dup, { type: 'alreadyFound', word: 'گل' });

  const bonus = evaluateSwipedWord(SAMPLE_LEVEL, 'لد', ['گل'], [], SAMPLE_LEXICON);
  assert.deepEqual(bonus, { type: 'bonus', word: 'لد' });

  const invalid = evaluateSwipedWord(SAMPLE_LEVEL, 'گ', [], [], SAMPLE_LEXICON);
  assert.deepEqual(invalid, { type: 'invalid' });
});

test('buildCrosswordLayout builds consistent intersecting grid for connected words', () => {
  const answers = ['بهار', 'ابر', 'راه', 'بار'];
  const layout = buildCrosswordLayout(answers);
  assert.equal(layout.mode, 'CROSSWORD');
  assert.ok(layout.placedWords.length >= 2);
  for (const cell of layout.cells) {
    for (const m of cell.memberships) {
      const letters = splitPersianLetters(m.word);
      assert.equal(cell.normLetter, normalizePersian(letters[m.charIndex]));
    }
  }
});

test('buildCrosswordLayout places all 3 words of Stage 5 (ماه، شاه، شام) on the board cleanly', () => {
  const layout = buildCrosswordLayout(['ماه', 'شاه', 'شام']);
  assert.equal(layout.mode, 'CROSSWORD');
  assert.equal(layout.placedWords.length, 3);
  assert.equal(layout.unplacedWords.length, 0);
});

test('buildCrosswordLayout in ROWS mode creates independent unlinked rows without intersections', () => {
  const layout = buildCrosswordLayout(['گل', 'دل'], 'ROWS');
  assert.equal(layout.mode, 'ROWS');
  assert.equal(layout.placedWords.length, 0);
  assert.equal(layout.cells.length, 0);
  assert.deepEqual(layout.unplacedWords, [
    { word: 'گل', answerIndex: 0 },
    { word: 'دل', answerIndex: 1 },
  ]);
});

test('pickSmartLetterHint treats each word box independently without cross-word leaks and honors preferredAnswerIndex', () => {
  // Even though 'گل' and 'دل' share 'ل', solving 'گل' must NEVER reveal 'ل' inside 'دل'
  const hintAfterGol = pickSmartLetterHint(SAMPLE_LEVEL, ['گل'], {}, () => 0);
  assert.ok(hintAfterGol !== null);
  assert.equal(hintAfterGol.answerIndex, 1);
  assert.equal(hintAfterGol.charIndex, 0);
  assert.equal(hintAfterGol.letter, 'د');
  // Since 'ل' in 'دل' is still hidden, revealing 'د' does NOT auto-complete 'دل'
  assert.equal(hintAfterGol.completedWord, null);

  // Revealing the second letter 'ل' completes 'دل' automatically
  const secondHint = pickSmartLetterHint(
    SAMPLE_LEVEL,
    ['گل'],
    hintAfterGol.updatedRevealed,
    () => 0,
  );
  assert.ok(secondHint !== null);
  assert.equal(secondHint.charIndex, 1);
  assert.equal(secondHint.letter, 'ل');
  assert.equal(secondHint.completedWord, 'دل');

  // Targeted hint: choosing answerIndex 1 picks strictly from 'دل' even when 'گل' is unsolved
  const targeted = pickSmartLetterHint(SAMPLE_LEVEL, [], {}, () => 0, 'ROWS', 1);
  assert.ok(targeted !== null);
  assert.equal(targeted.answerIndex, 1);
  assert.equal(targeted.letter, 'د');

  // When all answers are found, returns null so no coins are wasted
  const none = pickSmartLetterHint(SAMPLE_LEVEL, ['گل', 'دل'], {});
  assert.equal(none, null);
});

test('shuffleDistinct guarantees order changes when distinct letters exist', () => {
  const letters = ['گ', 'ل', 'د'];
  // Even with a worst-case constant RNG returning 0.99, shuffleDistinct must differ from input
  const shuffled = shuffleDistinct(letters, () => 0.99);
  assert.equal(shuffled.length, 3);
  assert.notDeepEqual(shuffled, letters);
});

test('economy rules enforce free shuffle, zero replay coins, and daily rewards', () => {
  assert.equal(HINT_COSTS.shuffle, 0);
  assert.equal(HINT_COSTS.letter, 25);
  assert.equal(HINT_COSTS.word, 60);
  assert.equal(ECONOMY.REPLAY_LEVEL_COINS, 0);

  assert.equal(computeLevelCompletionCoins(SAMPLE_LEVEL, false, false), 10);
  assert.equal(computeLevelCompletionCoins(SAMPLE_LEVEL, false, true), 0);
  assert.equal(computeLevelCompletionCoins(SAMPLE_LEVEL, true, true), ECONOMY.DAILY_CHALLENGE_COINS);

  assert.equal(calculateStars(0), 3);
  assert.equal(calculateStars(2), 2);
  assert.equal(calculateStars(3), 1);

  const d1 = computeDailyLevelIndex('2026-12-12', 5000);
  assert.ok(d1 >= 10 && d1 <= 800);
});

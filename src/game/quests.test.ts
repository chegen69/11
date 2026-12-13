import assert from 'node:assert/strict';
import test from 'node:test';
import {
  claimDailyQuestReward,
  createFreshDailyQuests,
  getDailyQuestStates,
  hasClaimableDailyQuest,
  recordDailyQuestEvent,
} from './quests';

test('daily quests track progress and unlock claimable rewards', () => {
  const today = '2026-12-12';
  let state = createFreshDailyQuests(today);

  // Advance bonus word quest 5 times
  for (let i = 0; i < 4; i += 1) {
    const res = recordDailyQuestEvent(state, today, { type: 'bonus_word' });
    state = res.nextSnapshot;
    assert.equal(res.newlyCompletedQuests.length, 0);
  }
  const finalBonus = recordDailyQuestEvent(state, today, { type: 'bonus_word' });
  state = finalBonus.nextSnapshot;
  assert.equal(finalBonus.newlyCompletedQuests.length, 1);
  assert.equal(finalBonus.newlyCompletedQuests[0].id, 'bonus_hunter');
  assert.equal(hasClaimableDailyQuest(state, today), true);

  // Claim bonus_hunter reward once and verify idempotency
  const claim1 = claimDailyQuestReward(state, today, 'bonus_hunter');
  assert.equal(claim1.claimed, true);
  assert.equal(claim1.rewardCoins, 45);
  state = claim1.nextSnapshot;

  const claim2 = claimDailyQuestReward(state, today, 'bonus_hunter');
  assert.equal(claim2.claimed, false);
  assert.equal(claim2.rewardCoins, 0);
  assert.equal(hasClaimableDailyQuest(state, today), false);
});

test('daily quests reset cleanly when date rolls over', () => {
  const day1 = '2026-12-12';
  const day2 = '2026-12-13';
  const res = recordDailyQuestEvent(createFreshDailyQuests(day1), day1, {
    type: 'combo',
    combo: 4,
  });

  const day1States = getDailyQuestStates(res.nextSnapshot, day1);
  const comboDay1 = day1States.find((q) => q.id === 'combo_master');
  assert.equal(comboDay1?.completed, true);

  const day2States = getDailyQuestStates(res.nextSnapshot, day2);
  const comboDay2 = day2States.find((q) => q.id === 'combo_master');
  assert.equal(comboDay2?.current, 0);
  assert.equal(comboDay2?.completed, false);
});

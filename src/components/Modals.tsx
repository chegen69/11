import { Calendar, CheckCircle2, Crown, Play, RotateCcw, Sparkles, Tv, Volume2, X } from 'lucide-react';
import { useState } from 'react';
import { normalizePersian, toPersianDigits } from '../game/persian';
import { isTreasureMilestoneStage } from '../game/progression';
import { DailyQuestId, getDailyQuestStates } from '../game/quests';
import {
  ActivePuzzleState,
  AudioSettings,
  ECONOMY,
  PlayerProgress,
  VictorySnapshot,
} from '../game/types';
import { CoinEmblem, StarEmblem } from './Icons';

interface VictoryModalProps {
  snapshot: VictorySnapshot;
  onWatchDoubleAd: () => void;
  onNextLevel: () => void;
  onGoHome: () => void;
}

export function VictoryModal({
  snapshot,
  onWatchDoubleAd,
  onNextLevel,
  onGoHome,
}: VictoryModalProps) {
  const doubleBonus = snapshot.earnedCoins > 0 ? snapshot.earnedCoins : 10;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04120F]/72 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-title"
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl bg-[#0B2B26] border-2 border-[#F5C451]/70 p-6 text-center shadow-2xl">
        <div className="flex items-center justify-center gap-2 mb-3">
          {[1, 2, 3].map((s) => (
            <StarEmblem key={s} filled={s <= snapshot.stars} className="w-10 h-10" />
          ))}
        </div>

        <h2 id="victory-title" className="text-2xl font-black text-[#F5C451]">
          {snapshot.isDaily
            ? 'چالش روزانه تکمیل شد!'
            : `مرحله ${toPersianDigits(snapshot.levelId)} با موفقیت گذشت!`}
        </h2>

        {isTreasureMilestoneStage(snapshot.levelId, snapshot.isDaily) && (
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#F5C451]/15 border border-[#F5C451]/50 px-3 py-1 text-xs font-extrabold text-[#F5C451]">
            <Crown className="w-3.5 h-3.5" />
            <span>مرحله گنج! سکه این مرحله ۲ برابر محاسبه شد</span>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2.5 my-4">
          <div className="rounded-2xl bg-[#071D19] border border-white/10 p-3">
            <div className="text-[11px] text-[#9BB7AE]">پاداش سکه</div>
            <div
              data-testid="victory-coins-value"
              className="text-lg font-black text-[#F5C451] tabular-nums mt-0.5"
            >
              +{toPersianDigits(snapshot.earnedCoins)}
            </div>
          </div>
          <div className="rounded-2xl bg-[#071D19] border border-white/10 p-3">
            <div className="text-[11px] text-[#9BB7AE]">واژه‌های اضافی</div>
            <div className="text-lg font-black text-[#1AB6AD] tabular-nums mt-0.5">
              {toPersianDigits(snapshot.bonusWordsCount)}
            </div>
          </div>
          <div className="rounded-2xl bg-[#071D19] border border-white/10 p-3">
            <div className="text-[11px] text-[#9BB7AE]">بهترین ترکیب</div>
            <div className="text-lg font-black text-[#FBF4E4] tabular-nums mt-0.5">
              {toPersianDigits(snapshot.bestCombo)}
            </div>
          </div>
        </div>

        {!snapshot.isFirstClear && !snapshot.isDaily && (
          <p className="text-xs text-[#BDD3CC] mb-3">
            این مرحله قبلاً فتح شده بود؛ می‌توانید با تماشای تبلیغ پایین همچنان جایزه بگیرید.
          </p>
        )}

        {/* Daily Proverb Box */}
        <div className="rounded-2xl bg-[#08211C] border border-[#1AB6AD]/30 p-3.5 text-right mb-4">
          <div className="text-xs font-extrabold text-[#1AB6AD] mb-1">
            شعر و حکمت · {snapshot.proverb.source}
          </div>
          <p className="text-sm font-bold text-[#FBF4E4] leading-relaxed">
            «{snapshot.proverb.text}»
          </p>
          <p className="text-xs text-[#BDD3CC] mt-1 leading-relaxed">{snapshot.proverb.meaning}</p>
        </div>

        {/* Per-level 2x Rewarded Ad Box (separate from the 10 daily ads challenge) */}
        <div
          data-testid="victory-double-ad-box"
          className="rounded-2xl bg-[#07241F] border border-[#1AB6AD]/50 p-3.5 mb-4 flex items-center justify-between gap-3 text-right"
        >
          <div className="min-w-0">
            <div className="font-black text-sm text-[#1AB6AD] flex items-center gap-1.5">
              <Tv className="w-4 h-4 shrink-0" />
              <span>
                {snapshot.earnedCoins > 0
                  ? '۲ برابر کردن سکه این مرحله'
                  : 'سکه جایزه این مرحله'}
              </span>
            </div>
            <div className="text-[11px] text-[#BDD3CC] mt-0.5">
              {snapshot.doubleAdClaimed
                ? 'جایزه ۲ برابری این مرحله دریافت شد ✓'
                : `+${toPersianDigits(doubleBonus)} سکه با تماشای تبلیغ (جدا از ۱۰ تبلیغ روزانه)`}
            </div>
          </div>

          <button
            type="button"
            data-testid="victory-double-ad-btn"
            disabled={snapshot.doubleAdClaimed}
            onClick={onWatchDoubleAd}
            className="rounded-xl bg-[#16A34A] hover:bg-[#22C55E] disabled:bg-[#12493F] disabled:text-[#9BB7AE] text-white font-black text-xs px-3.5 py-2.5 cursor-pointer disabled:cursor-default whitespace-nowrap shrink-0"
          >
            {snapshot.doubleAdClaimed
              ? 'دریافت شد ✓'
              : `۲× (+${toPersianDigits(doubleBonus)} سکه)`}
          </button>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onNextLevel}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#F5C451] hover:bg-[#FFD369] text-[#17221E] font-black text-base py-3.5 px-5 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>
              {snapshot.isDaily
                ? 'بازگشت به مراحل'
                : `مرحله بعدی (${toPersianDigits(Math.min(ECONOMY.TOTAL_LEVELS, snapshot.levelId + 1))})`}
            </span>
          </button>

          <button
            type="button"
            onClick={onGoHome}
            className="w-full rounded-2xl bg-[#0F3831] hover:bg-[#174D44] border border-white/15 text-[#FBF4E4] font-bold text-sm py-3 px-4 cursor-pointer"
          >
            صفحه اصلی
          </button>
        </div>
      </div>
    </div>
  );
}

interface PauseModalProps {
  onResume: () => void;
  onRestartLevel: () => void;
  onChapters: () => void;
  onHome: () => void;
}

export function PauseModal({ onResume, onRestartLevel, onChapters, onHome }: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04120F]/72 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-sm rounded-3xl bg-[#0B2B26] border-2 border-[#1AB6AD]/50 p-6 text-center shadow-2xl">
        <h2 id="pause-title" className="text-2xl font-black text-[#FBF4E4] mb-5">
          توقف بازی
        </h2>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#F5C451] hover:bg-[#FFD369] text-[#17221E] font-black py-3.5 px-4 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>ادامه بازی</span>
          </button>

          <button
            type="button"
            onClick={onRestartLevel}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#0F3831] hover:bg-[#174D44] border border-white/15 text-[#FBF4E4] font-bold py-3 px-4 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>شروع مجدد همین مرحله</span>
          </button>

          <button
            type="button"
            onClick={onChapters}
            className="w-full rounded-2xl bg-[#0F3831] hover:bg-[#174D44] border border-white/15 text-[#FBF4E4] font-bold py-3 px-4 cursor-pointer"
          >
            فهرست فصل‌ها و مراحل
          </button>

          <button
            type="button"
            onClick={onHome}
            className="w-full rounded-2xl bg-[#08211C] hover:bg-[#0F3831] border border-white/10 text-[#BDD3CC] font-bold py-3 px-4 cursor-pointer"
          >
            بازگشت به خانه
          </button>
        </div>
      </div>
    </div>
  );
}

interface DailyChallengeModalProps {
  progress: PlayerProgress;
  todayKey: string;
  dailyLevelId: number;
  onClaimWeekly: () => void;
  onClaimQuest: (questId: DailyQuestId) => void;
  onPlayDaily: () => void;
  onClose: () => void;
}

export function DailyChallengeModal({
  progress,
  todayKey,
  dailyLevelId,
  onClaimWeekly,
  onClaimQuest,
  onPlayDaily,
  onClose,
}: DailyChallengeModalProps) {
  const weeklyClaimedToday = progress.lastWeeklyClaimDate === todayKey;
  const dailyDoneToday = progress.dailyChallengesCompleted.includes(todayKey);
  const streakDays = progress.weeklyDay % 7;
  const quests = getDailyQuestStates(progress.dailyQuests, todayKey);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04120F]/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-title"
    >
      <div className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-3xl bg-[#0B2B26] border-2 border-[#F5C451]/70 p-5 shadow-2xl overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 id="daily-title" className="text-xl font-black text-[#F5C451] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#1AB6AD]" />
            <span>چالش‌های ویژه روزانه و جوایز هفتگی</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره چالش روزانه"
            className="p-1.5 rounded-xl bg-[#0F3831] text-[#BDD3CC] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 7-day strip + Milestone Chest */}
        <div className="rounded-2xl bg-[#08211C] border border-white/10 p-4 mb-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-black text-[#FBF4E4]">زنجیره حضور هفتگی (پیشرفته)</span>
            <span className="text-[11px] font-bold text-[#1AB6AD] tabular-nums">
              مجموعه روز {toPersianDigits(streakDays + 1)} از ۷
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5 mb-3">
            {ECONOMY.WEEKLY_REWARDS.map((reward, idx) => {
              const collected = idx < progress.weeklyDay;
              const isTodayTarget = idx === progress.weeklyDay % 7 && !weeklyClaimedToday;
              return (
                <div
                  key={idx}
                  className={`rounded-xl py-2 px-1 text-center border ${
                    collected
                      ? 'bg-[#12493F] border-[#1AB6AD] text-[#FBF4E4]'
                      : isTodayTarget
                        ? 'bg-[#F5C451] border-[#FFF1C1] text-[#17221E] font-black scale-105 shadow-md'
                        : 'bg-[#0B2B26] border-white/10 text-[#9BB7AE]'
                  }`}
                >
                  <div className="text-[10px]">روز {toPersianDigits(idx + 1)}</div>
                  <div className="text-xs font-extrabold tabular-nums mt-0.5">
                    {toPersianDigits(reward)}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={weeklyClaimedToday}
            onClick={onClaimWeekly}
            className="w-full rounded-xl bg-[#1AB6AD] hover:bg-[#22CEC4] disabled:bg-[#0F3831] disabled:text-white/40 text-[#06201D] font-black text-sm py-3 cursor-pointer disabled:cursor-not-allowed shadow"
          >
            {weeklyClaimedToday
              ? 'پاداش امروز دریافت شد ✓'
              : `دریافت پاداش امروز (+${toPersianDigits(
                  ECONOMY.WEEKLY_REWARDS[progress.weeklyDay % ECONOMY.WEEKLY_REWARDS.length],
                )} سکه طلا)`}
          </button>
        </div>

        {/* Featured Daily Proverb Puzzle */}
        <div className="rounded-2xl bg-[#08211C] border border-[#F5C451]/45 p-4 flex items-center justify-between gap-3 mb-4">
          <div>
            <div className="font-black text-sm text-[#FBF4E4] flex items-center gap-1.5">
              <Crown className="w-4 h-4 text-[#F5C451]" />
              <span>معمای حکمت روز (مرحله {toPersianDigits(dailyLevelId)})</span>
            </div>
            <p className="text-xs text-[#BDD3CC] mt-1">
              جدول ویژه امروز با پاداش سکه فوری و تکمیل ماموریت روزانه.
            </p>
            <div className="text-xs text-[#F5C451] mt-1.5 font-bold tabular-nums">
              پاداش: +{toPersianDigits(ECONOMY.DAILY_CHALLENGE_COINS)} سکه هدیه
            </div>
          </div>

          <button
            type="button"
            disabled={dailyDoneToday}
            onClick={onPlayDaily}
            className="rounded-xl bg-[#F5C451] hover:bg-[#FFD369] disabled:bg-[#12493F] disabled:text-[#1AB6AD] text-[#17221E] font-black text-sm px-4 py-3 cursor-pointer disabled:cursor-default whitespace-nowrap shadow"
          >
            {dailyDoneToday ? 'تکمیل شد ✓' : 'شروع چالش'}
          </button>
        </div>

        {/* Real Daily Quest System */}
        <div className="space-y-2.5" data-testid="daily-quests-list">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-[#F5C451] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#1AB6AD]" />
              <span>ماموریت‌های واقعی امروز</span>
            </span>
            <span className="text-[11px] font-bold text-[#9BB7AE] tabular-nums">
              {toPersianDigits(quests.filter((q) => q.completed).length)} از{' '}
              {toPersianDigits(quests.length)} تکمیل شده
            </span>
          </div>

          {quests.map((q) => {
            const pct = Math.round((q.current / q.target) * 100);
            return (
              <div
                key={q.id}
                data-testid={`daily-quest-${q.id}`}
                className={`rounded-2xl border p-3.5 transition ${
                  q.canClaim
                    ? 'bg-[#113D34] border-[#F5C451]/75 shadow-[0_0_16px_rgba(245,196,81,0.18)]'
                    : 'bg-[#08211C] border-white/10'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-sm text-[#FBF4E4]">{q.title}</span>
                      <span className="text-[11px] font-extrabold text-[#F5C451] tabular-nums">
                        +{toPersianDigits(q.rewardCoins)} سکه
                      </span>
                    </div>
                    <p className="text-xs text-[#BDD3CC] mt-0.5">{q.description}</p>
                  </div>

                  {q.claimed ? (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-[#12493F] px-2.5 py-1.5 text-[11px] font-extrabold text-[#1AB6AD] whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>دریافت شد</span>
                    </span>
                  ) : q.canClaim ? (
                    <button
                      type="button"
                      data-testid={`claim-quest-${q.id}`}
                      onClick={() => onClaimQuest(q.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#F5C451] hover:bg-[#FFD369] text-[#17221E] font-black text-xs px-3 py-2 cursor-pointer whitespace-nowrap shadow shrink-0"
                    >
                      <CoinEmblem className="w-3.5 h-3.5" />
                      <span>دریافت +{toPersianDigits(q.rewardCoins)}</span>
                    </button>
                  ) : (
                    <span className="rounded-xl bg-[#0F3831] border border-white/10 px-2.5 py-1.5 text-xs font-extrabold text-[#BDD3CC] tabular-nums whitespace-nowrap shrink-0">
                      {toPersianDigits(q.current)}/{toPersianDigits(q.target)}
                    </span>
                  )}
                </div>

                {/* Progress Bar */}
                <div className="mt-2.5 h-2 w-full rounded-full bg-[#051613] overflow-hidden border border-white/5">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      q.completed ? 'bg-[#F5C451]' : 'bg-[#1AB6AD]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface ShopModalProps {
  progress: PlayerProgress;
  todayKey: string;
  onWatchRewardedAd: () => void;
  onClose: () => void;
}

export function ShopModal({ progress, todayKey, onWatchRewardedAd, onClose }: ShopModalProps) {
  const usedToday = progress.adsWatchedDate === todayKey ? progress.adsWatchedCount : 0;
  const remaining = Math.max(0, ECONOMY.DAILY_AD_LIMIT - usedToday);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04120F]/72 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#0B2B26] border-2 border-[#F5C451]/60 p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 id="shop-title" className="text-xl font-black text-[#F5C451] flex items-center gap-2">
            <CoinEmblem className="w-6 h-6" />
            <span>خزانه سکه آمُوزا</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن فروشگاه"
            className="p-1.5 rounded-xl bg-[#0F3831] text-[#BDD3CC] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#08211C] border border-[#1AB6AD]/40 p-4 mb-4">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <div className="font-black text-base text-[#FBF4E4] flex items-center gap-1.5">
                <Tv className="w-4 h-4 text-[#1AB6AD]" />
                <span>چالش ۱۰ تبلیغ روزانه</span>
              </div>
              <p className="text-xs text-[#BDD3CC] mt-1 leading-relaxed">
                با تماشای هر ویدیوی جایزه‌دار +{toPersianDigits(ECONOMY.REWARDED_AD_COINS)} سکه رایگان بگیرید (سقف ۱۰ بار در روز؛ جدا از جایزه ۲ برابری پایان هر مرحله).
              </p>
            </div>
            <span className="rounded-lg bg-[#12493F] px-2.5 py-1 text-xs font-extrabold text-[#F5C451] tabular-nums whitespace-nowrap">
              {toPersianDigits(remaining)}/{toPersianDigits(ECONOMY.DAILY_AD_LIMIT)}
            </span>
          </div>

          <button
            type="button"
            disabled={remaining <= 0}
            onClick={onWatchRewardedAd}
            className="w-full rounded-xl bg-[#F5C451] hover:bg-[#FFD369] disabled:bg-[#0F3831] disabled:text-white/40 text-[#17221E] font-black text-sm py-3 cursor-pointer disabled:cursor-not-allowed"
          >
            {remaining > 0
              ? `دریافت +${toPersianDigits(ECONOMY.REWARDED_AD_COINS)} سکه هدیه`
              : 'سقف روزانه امروز تکمیل شده است'}
          </button>
        </div>

        <div className="rounded-2xl bg-[#08211C] border border-white/10 p-4 text-xs text-[#BDD3CC] space-y-2 leading-relaxed">
          <div className="font-extrabold text-[#FBF4E4]">راه‌های رایگان جمع‌آوری سکه در بازی:</div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#1AB6AD] shrink-0" />
            <span>فتح هر مرحله جدید (هر ۱۰ مرحله یک مرحله گنج با ۲× سکه!)</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#1AB6AD] shrink-0" />
            <span>قلک واژه‌های اضافی: با هر ۱۰ کلمه اضافی، +{toPersianDigits(ECONOMY.BONUS_PIGGY_REWARD)} سکه هدیه بگیرید</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#1AB6AD] shrink-0" />
            <span>گردونه شانس روزانه و کارت‌های سفر در ایران (تا +{toPersianDigits(150)} سکه)</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#1AB6AD] shrink-0" />
            <span>چیدمان مجدد حروف روی چرخ: کاملاً رایگان (۰ سکه)</span>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ProfileModalProps {
  progress: PlayerProgress;
  onRename: (nextName: string) => void;
  onClose: () => void;
}

export function ProfileModal({ progress, onRename, onClose }: ProfileModalProps) {
  const [nameInput, setNameInput] = useState(progress.playerName);
  const totalStars = Object.values(progress.levelStars).reduce((acc, s) => acc + s, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04120F]/72 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#0B2B26] border-2 border-[#1AB6AD]/50 p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 id="profile-title" className="text-xl font-black text-[#FBF4E4]">
            کارنامه ماجراجو
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پروفایل"
            className="p-1.5 rounded-xl bg-[#0F3831] text-[#BDD3CC] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-3 mb-4">
          <img
            src="/game-assets/images/adventurer_boy_avatar.jpg"
            alt="آواتار بازیکن"
            className="w-16 h-16 rounded-2xl object-cover border-2 border-[#F5C451]"
          />
          <form
            className="flex-1 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (nameInput.trim()) onRename(nameInput.trim());
            }}
          >
            <label htmlFor="player-name-input" className="sr-only">
              نام بازیکن
            </label>
            <input
              id="player-name-input"
              type="text"
              maxLength={24}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="flex-1 rounded-xl bg-[#071D19] border border-white/20 px-3 py-2 text-sm text-[#FBF4E4] focus:outline-none focus:border-[#F5C451]"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#1AB6AD] text-[#06201D] font-extrabold text-xs px-3 py-2 cursor-pointer"
            >
              ذخیره
            </button>
          </form>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-[#08211C] border border-white/10 p-3">
            <div className="text-xs text-[#9BB7AE]">بالاترین مرحله</div>
            <div className="text-xl font-black text-[#F5C451] tabular-nums mt-0.5">
              {toPersianDigits(progress.unlockedLevel)}
            </div>
          </div>
          <div className="rounded-2xl bg-[#08211C] border border-white/10 p-3">
            <div className="text-xs text-[#9BB7AE]">مجموع ستاره‌ها</div>
            <div className="text-xl font-black text-[#F5C451] tabular-nums mt-0.5">
              {toPersianDigits(totalStars)}
            </div>
          </div>
          <div className="rounded-2xl bg-[#08211C] border border-white/10 p-3">
            <div className="text-xs text-[#9BB7AE]">واژه‌های اصلی</div>
            <div className="text-xl font-black text-[#1AB6AD] tabular-nums mt-0.5">
              {toPersianDigits(progress.totalWordsFound)}
            </div>
          </div>
          <div className="rounded-2xl bg-[#08211C] border border-white/10 p-3">
            <div className="text-xs text-[#9BB7AE]">واژه‌های اضافی</div>
            <div className="text-xl font-black text-[#FBF4E4] tabular-nums mt-0.5">
              {toPersianDigits(progress.totalBonusFound)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface SettingsModalProps {
  settings: AudioSettings;
  onChange: (next: AudioSettings) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  onChange,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04120F]/72 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#0B2B26] border-2 border-[#1AB6AD]/50 p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 id="settings-title" className="text-xl font-black text-[#FBF4E4] flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-[#1AB6AD]" />
            <span>تنظیمات بازی و صدا</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن تنظیمات"
            className="p-1.5 rounded-xl bg-[#0F3831] text-[#BDD3CC] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 mb-4">
          <label className="flex items-center justify-between rounded-2xl bg-[#08211C] border border-white/10 px-4 py-3 cursor-pointer">
            <span className="text-sm font-bold">موسیقی پس‌زمینه</span>
            <input
              type="checkbox"
              checked={settings.musicEnabled}
              onChange={(e) => onChange({ ...settings, musicEnabled: e.target.checked })}
              className="w-5 h-5 accent-[#F5C451]"
            />
          </label>

          {settings.musicEnabled && (
            <div className="rounded-2xl bg-[#08211C] border border-white/10 px-4 py-2.5">
              <div className="flex justify-between text-xs text-[#BDD3CC] mb-1">
                <span>بلندی موسیقی</span>
                <span className="tabular-nums">{Math.round(settings.musicVolume * 100)}٪</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={settings.musicVolume}
                onChange={(e) => onChange({ ...settings, musicVolume: parseFloat(e.target.value) })}
                className="w-full accent-[#F5C451]"
              />
            </div>
          )}

          <label className="flex items-center justify-between rounded-2xl bg-[#08211C] border border-white/10 px-4 py-3 cursor-pointer">
            <span className="text-sm font-bold">افکت‌های صوتی</span>
            <input
              type="checkbox"
              checked={settings.sfxEnabled}
              onChange={(e) => onChange({ ...settings, sfxEnabled: e.target.checked })}
              className="w-5 h-5 accent-[#F5C451]"
            />
          </label>

          {settings.sfxEnabled && (
            <div className="space-y-2 rounded-2xl bg-[#08211C] border border-white/10 px-4 py-3">
              <div>
                <div className="flex justify-between text-xs text-[#BDD3CC] mb-1">
                  <span>حجم افکت‌های صوتی</span>
                  <span className="tabular-nums">{Math.round(settings.sfxVolume * 100)}٪</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={settings.sfxVolume}
                  onChange={(e) => onChange({ ...settings, sfxVolume: parseFloat(e.target.value) })}
                  className="w-full accent-[#F5C451]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-[#BDD3CC] mb-1">
                  <span>زیروبم صدا (Pitch)</span>
                  <span className="tabular-nums">{Math.round((settings.sfxPitch ?? 1) * 100)}٪</span>
                </div>
                <input
                  type="range"
                  min="0.7"
                  max="1.4"
                  step="0.05"
                  value={settings.sfxPitch ?? 1.0}
                  onChange={(e) => onChange({ ...settings, sfxPitch: parseFloat(e.target.value) })}
                  className="w-full accent-[#1AB6AD]"
                />
              </div>
            </div>
          )}

          <label className="flex items-center justify-between rounded-2xl bg-[#08211C] border border-white/10 px-4 py-3 cursor-pointer">
            <span className="text-sm font-bold">لرزش لمسی (Haptics)</span>
            <input
              type="checkbox"
              checked={settings.hapticsEnabled}
              onChange={(e) => onChange({ ...settings, hapticsEnabled: e.target.checked })}
              className="w-5 h-5 accent-[#F5C451]"
            />
          </label>
        </div>

        <div className="rounded-2xl bg-[#08211C] border border-[#F5C451]/30 p-3.5 text-xs text-[#BDD3CC] leading-relaxed mb-4">
          <div className="font-extrabold text-[#F5C451] mb-1">ذخیره خودکار و بازی آفلاین:</div>
          تمام مراحل بازشده، سکه‌ها، ماموریت‌های روزانه و نشان‌های سفر در ایران به صورت خودکار روی مرورگر شما ذخیره می‌شوند.
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="w-full rounded-xl bg-[#3D1616] hover:bg-[#521D1D] border border-red-400/30 text-red-200 font-bold text-xs py-2.5 cursor-pointer"
          >
            پاک کردن پیشرفت ذخیره محلی
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onResetProgress();
                setConfirmReset(false);
              }}
              className="flex-1 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs py-2.5 cursor-pointer"
            >
              تایید بازنشانی
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="flex-1 rounded-xl bg-[#0F3831] text-[#BDD3CC] font-bold text-xs py-2.5 cursor-pointer"
            >
              انصراف
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface MeaningsModalProps {
  puzzle: ActivePuzzleState;
  focusedWord: string | null;
  meaningsByNormalized: Map<string, string>;
  onClose: () => void;
}

export function MeaningsModal({
  puzzle,
  focusedWord,
  meaningsByNormalized,
  onClose,
}: MeaningsModalProps) {
  const words = Array.from(
    new Set([
      ...(focusedWord ? [focusedWord] : []),
      ...puzzle.foundAnswers,
      ...puzzle.foundBonusWords,
    ]),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="meanings-title"
    >
      <div className="w-full max-w-md max-h-[80vh] flex flex-col rounded-3xl bg-[#0B2B26] border-2 border-[#1AB6AD]/50 p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <h2 id="meanings-title" className="text-xl font-black text-[#F5C451]">
            فرهنگ معانی و واژه‌های اضافی
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن فرهنگ معانی"
            className="p-1.5 rounded-xl bg-[#0F3831] text-[#BDD3CC] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {words.length === 0 ? (
            <p className="text-sm text-[#BDD3CC] text-center py-6">
              هنوز واژه‌ای در این مرحله پیدا نشده است؛ پس از یافتن کلمات، معنی آن‌ها اینجا نمایش داده می‌شود.
            </p>
          ) : (
            words.map((word) => {
              const norm = normalizePersian(word);
              const meaning =
                meaningsByNormalized.get(norm) ??
                'واژه معتبر فارسی در فرهنگ لغت آمُوزا (کلمات اضافی برای شما +۳ سکه به همراه دارند).';
              const isBonus = puzzle.foundBonusWords.some((b) => normalizePersian(b) === norm);
              return (
                <div
                  key={word}
                  className={`rounded-2xl p-3.5 border ${
                    focusedWord && normalizePersian(focusedWord) === norm
                      ? 'bg-[#12493F] border-[#F5C451]'
                      : 'bg-[#08211C] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-black text-base text-[#F5C451]">{word}</span>
                    <span className="text-[11px] font-bold text-[#1AB6AD]">
                      {isBonus ? 'واژه اضافی' : 'واژه جدول'}
                    </span>
                  </div>
                  <p className="text-xs text-[#E3ECE8] leading-relaxed">{meaning}</p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

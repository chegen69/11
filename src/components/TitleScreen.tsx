import { BookOpen, Calendar, Coins, Compass, Gift, Map as MapIcon, Play, Settings, User } from 'lucide-react';
import { toPersianDigits } from '../game/persian';
import { PlayerProgress } from '../game/types';
import { AamozaCrest, CoinEmblem } from './Icons';

interface TitleScreenProps {
  progress: PlayerProgress;
  totalLevels: number;
  wordCount: number;
  meaningCount: number;
  dailyCompletedToday: boolean;
  hasFreeSpin: boolean;
  hasClaimableLandmark: boolean;
  onStartContinue: () => void;
  onOpenChapters: () => void;
  onOpenDaily: () => void;
  onOpenSpin: () => void;
  onOpenLandmarks: () => void;
  onOpenShop: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
}

export function TitleScreen({
  progress,
  totalLevels,
  wordCount,
  meaningCount,
  dailyCompletedToday,
  hasFreeSpin,
  hasClaimableLandmark,
  onStartContinue,
  onOpenChapters,
  onOpenDaily,
  onOpenSpin,
  onOpenLandmarks,
  onOpenShop,
  onOpenProfile,
  onOpenSettings,
}: TitleScreenProps) {
  return (
    <div className="relative min-h-full w-full overflow-hidden flex flex-col justify-between">
      {/* Illustrated Key-Art Stage with calm negative-space vignette */}
      <img
        src="/game-assets/images/persian_palace_garden_bg.jpg"
        alt=""
        className="absolute inset-0 h-full w-full object-cover object-center opacity-45"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, rgba(16, 68, 59, 0.42) 0%, rgba(7, 27, 24, 0.92) 72%, rgba(5, 19, 17, 0.98) 100%)',
        }}
      />

      {/* Minimal Top Bar: Player Coins + Utility Icons */}
      <div className="relative z-10 flex items-center justify-between px-4 sm:px-8 pt-4 sm:pt-6">
        <button
          type="button"
          onClick={onOpenShop}
          className="flex items-center gap-2 rounded-xl bg-[#0D322C]/90 border border-[#F5C451]/45 px-3.5 py-2 text-sm font-bold text-[#FBF4E4] shadow-lg hover:border-[#F5C451] transition cursor-pointer whitespace-nowrap"
          aria-label={`موجودی سکه: ${toPersianDigits(progress.coins)} سکه — باز کردن فروشگاه`}
        >
          <CoinEmblem className="w-5 h-5 shrink-0" />
          <span className="tabular-nums text-base" data-testid="hud-coins">
            {toPersianDigits(progress.coins)}
          </span>
          <span className="text-[#F5C451] text-xs font-extrabold">+</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenProfile}
            className="flex items-center gap-2 rounded-xl bg-[#0D322C]/90 border border-white/15 px-3 py-2 text-sm font-semibold text-[#F8F3E6] hover:border-[#1AB6AD] transition cursor-pointer whitespace-nowrap"
            aria-label="پروفایل بازیکن"
          >
            <User className="w-4 h-4 text-[#1AB6AD]" />
            <span className="hidden sm:inline">{progress.playerName}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center justify-center rounded-xl bg-[#0D322C]/90 border border-white/15 p-2.5 text-[#F8F3E6] hover:border-[#1AB6AD] transition cursor-pointer"
            aria-label="تنظیمات"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Center Stage: Title Lockup & Focal Elder Showcase */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-6 text-center max-w-2xl mx-auto w-full">
        <div className="flex flex-col items-center gap-3 mb-5">
          <div className="relative flex items-center justify-center">
            <img
              src="/game-assets/images/hero_elder_and_cat.jpg"
              alt="حکیم و گربه بازی آمُوزا"
              className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl object-cover border-2 border-[#F5C451]/70 shadow-2xl"
            />
            <div className="absolute -bottom-3 -left-3">
              <AamozaCrest className="w-12 h-12 drop-shadow-lg" />
            </div>
          </div>

          <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-[#FBF4E4] hud-text-stroke mt-2">
            آمُوزا
          </h1>
          <p className="text-sm sm:text-base text-[#BDD3CC] max-w-md leading-relaxed">
            سفر واژه‌ها در {toPersianDigits(totalLevels)} مرحله فارسی — ساخت کلمه، واژه‌چین جذاب و فرهنگ معانی اصیل
          </p>
        </div>

        {/* Primary Play CTA + <= 2 Secondary Actions */}
        <div className="w-full max-w-sm flex flex-col gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStartContinue}
            className="w-full flex items-center justify-center gap-3 rounded-2xl bg-[#F5C451] hover:bg-[#FFD369] active:scale-[0.98] text-[#17221E] font-black text-lg sm:text-xl py-4 px-6 shadow-[0_8px_24px_rgba(245,196,81,0.35)] border-2 border-[#FFF1C1] transition cursor-pointer whitespace-nowrap"
          >
            <Play className="w-6 h-6 fill-current shrink-0" />
            <span>
              {progress.unlockedLevel <= 1
                ? 'شروع بازی — مرحله ۱'
                : `ادامه مرحله ${toPersianDigits(progress.unlockedLevel)}`}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onOpenChapters}
              className="flex items-center justify-center gap-2 rounded-2xl bg-[#0D322C]/95 hover:bg-[#13423A] border border-[#1AB6AD]/45 text-[#F8F3E6] font-bold text-sm sm:text-base py-3.5 px-4 shadow-lg transition cursor-pointer whitespace-nowrap"
            >
              <MapIcon className="w-4 h-4 text-[#1AB6AD] shrink-0" />
              <span>فصل‌ها و مراحل</span>
            </button>

            <button
              type="button"
              onClick={onOpenDaily}
              className="relative flex items-center justify-center gap-2 rounded-2xl bg-[#0D322C]/95 hover:bg-[#13423A] border border-[#F5C451]/45 text-[#F8F3E6] font-bold text-sm sm:text-base py-3.5 px-4 shadow-lg transition cursor-pointer whitespace-nowrap"
            >
              <Calendar className="w-4 h-4 text-[#F5C451] shrink-0" />
              <span>چالش روزانه</span>
              {!dailyCompletedToday && (
                <span
                  className="w-2.5 h-2.5 rounded-full bg-[#1AB6AD] ring-2 ring-[#0D322C]"
                  aria-label="چالش جدید آماده"
                />
              )}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              data-testid="open-landmarks-btn"
              onClick={onOpenLandmarks}
              className="relative flex flex-col items-center justify-center gap-1 rounded-2xl bg-[#09241F]/90 hover:bg-[#103831] border border-[#1AB6AD]/35 text-[#FBF4E4] font-bold text-xs py-2.5 px-2 transition cursor-pointer"
            >
              <Compass className="w-4 h-4 text-[#1AB6AD]" />
              <span>سفر در ایران</span>
              {hasClaimableLandmark && (
                <span
                  className="absolute top-2 left-2 w-2.5 h-2.5 rounded-full bg-[#F5C451] ring-2 ring-[#09241F]"
                  aria-label="یادگار قابل دریافت"
                />
              )}
            </button>

            <button
              type="button"
              data-testid="open-spin-btn"
              onClick={onOpenSpin}
              className="relative flex flex-col items-center justify-center gap-1 rounded-2xl bg-[#09241F]/90 hover:bg-[#103831] border border-[#F5C451]/45 text-[#F5C451] font-bold text-xs py-2.5 px-2 transition cursor-pointer"
            >
              <Gift className="w-4 h-4" />
              <span>گردونه شانس</span>
              {hasFreeSpin && (
                <span
                  className="absolute top-2 left-2 w-2.5 h-2.5 rounded-full bg-[#1AB6AD] ring-2 ring-[#09241F]"
                  aria-label="چرخش رایگان آماده"
                />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenShop}
              className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-[#09241F]/90 hover:bg-[#103831] border border-white/15 text-[#FBF4E4] font-bold text-xs py-2.5 px-2 transition cursor-pointer"
            >
              <Coins className="w-4 h-4 text-[#F5C451]" />
              <span>خزانه سکه</span>
            </button>
          </div>
        </div>
      </main>

      {/* Borderless Control Hint Strip */}
      <footer className="relative z-10 pb-4 px-4 text-center">
        <p className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#9BB7AE]">
          <span className="inline-flex items-center gap-1">
            <BookOpen className="w-3.5 h-3.5 text-[#1AB6AD]" />
            <span>{toPersianDigits(wordCount)} واژه و {toPersianDigits(meaningCount)} معنی</span>
          </span>
          <span>·</span>
          <span>کشیدن یا کلیک حروف</span>
          <span>·</span>
          <span>برزدن رایگان</span>
          <span>·</span>
          <span>ذخیره آفلاین</span>
        </p>
      </footer>
    </div>
  );
}

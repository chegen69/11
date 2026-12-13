import {
  BookOpen,
  Crown,
  Lightbulb,
  Pause,
  PiggyBank,
  Share2,
  Shuffle,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { splitPersianLetters, toPersianDigits } from '../game/persian';
import { getChapterVisualTheme, isTreasureMilestoneStage } from '../game/progression';
import {
  ActivePuzzleState,
  AudioSettings,
  ChapterDefinition,
  ECONOMY,
  HINT_COSTS,
  LevelDefinition,
} from '../game/types';
import { AnswerBoard } from './AnswerBoard';
import { CoinEmblem } from './Icons';
import { LetterWheel } from './LetterWheel';

interface GamePlayScreenProps {
  level: LevelDefinition;
  chapter: ChapterDefinition | undefined;
  puzzle: ActivePuzzleState;
  wheelLetters: string[];
  coins: number;
  piggyProgress: number;
  wordDraft: string;
  feedbackBanner: { text: string; tone: 'good' | 'bonus' | 'warn' | 'info' } | null;
  shakeWrong: boolean;
  lastSolvedWord: string | null;
  coinPulseTick: number;
  audioSettings: AudioSettings;
  selectedAnswerIdx: number | null;
  onSelectAnswerIndex: (answerIdx: number | null) => void;
  onWordSubmit: (word: string) => void;
  onWordDraftChange: (draft: string) => void;
  onUseHintLetter: () => void;
  onUseHintWord: () => void;
  onShuffleLetters: () => void;
  onOpenMeanings: () => void;
  onOpenShop: () => void;
  onClaimPiggyBank: () => void;
  onSharePuzzle: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onInspectMeaning: (word: string) => void;
}

export function GamePlayScreen({
  level,
  chapter,
  puzzle,
  wheelLetters,
  coins,
  piggyProgress,
  wordDraft,
  feedbackBanner,
  shakeWrong,
  lastSolvedWord,
  coinPulseTick,
  audioSettings,
  selectedAnswerIdx,
  onSelectAnswerIndex,
  onWordSubmit,
  onWordDraftChange,
  onUseHintLetter,
  onUseHintWord,
  onShuffleLetters,
  onOpenMeanings,
  onOpenShop,
  onClaimPiggyBank,
  onSharePuzzle,
  onToggleMute,
  onPause,
  onInspectMeaning,
}: GamePlayScreenProps) {
  const chapterTheme = getChapterVisualTheme(chapter?.id ?? level.chapterId);
  const isTreasureStage = isTreasureMilestoneStage(level.id, puzzle.isDaily);
  const isPiggyFull = piggyProgress >= ECONOMY.BONUS_PIGGY_TARGET;
  const wordLengths = level.answers.map((w) => splitPersianLetters(w).length);
  const minWordLen = Math.min(...wordLengths);
  const maxWordLen = Math.max(...wordLengths);

  return (
    <div className="h-dvh max-h-dvh bg-[#071B18] text-[#F8F3E6] flex flex-col justify-between relative overflow-hidden">
      {/* Subtle architectural background ambiance with chapter visual theme */}
      <img
        src="/game-assets/images/persian_palace_garden_bg.jpg"
        alt=""
        className="absolute inset-0 h-full w-full object-cover opacity-20 pointer-events-none"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: chapterTheme.gradientCss }}
      />

      {/* Unified Top Perimeter HUD */}
      <header className="shrink-0 relative z-10 flex items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-6 pt-3 pb-2 border-b border-white/10 bg-[#08221E]/85">
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="توقف و منوی بازی [P]"
            className="p-1.5 sm:p-2 rounded-xl bg-[#0F3831] hover:bg-[#174D44] border border-white/15 text-[#FBF4E4] cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={audioSettings.sfxEnabled ? 'قطع صدا [M]' : 'وصل صدا [M]'}
            className="p-1.5 sm:p-2 rounded-xl bg-[#0F3831] hover:bg-[#174D44] border border-white/15 text-[#FBF4E4] cursor-pointer"
          >
            {audioSettings.sfxEnabled ? (
              <Volume2 className="w-4 h-4 text-[#1AB6AD]" />
            ) : (
              <VolumeX className="w-4 h-4 text-white/50" />
            )}
          </button>

          <button
            type="button"
            data-testid="share-puzzle-btn"
            onClick={onSharePuzzle}
            aria-label="کمک از دوستان و اشتراک تصویر معما"
            className="p-1.5 sm:p-2 rounded-xl bg-[#0F3831] hover:bg-[#174D44] border border-white/15 text-[#F5C451] cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>

        {/* Center Level Indicator */}
        <div className="text-center min-w-0 flex-1">
          <div className="text-[11px] sm:text-base font-black text-[#F5C451] tabular-nums flex items-center justify-center gap-1 whitespace-nowrap truncate">
            {isTreasureStage && (
              <span
                data-testid="treasure-stage-badge"
                className="inline-flex items-center gap-1 rounded-md bg-[#F5C451] text-[#17221E] px-1.5 py-0.5 text-[10px] font-black shrink-0"
              >
                <Crown className="w-3 h-3" />
                <span>گنج ۲×</span>
              </span>
            )}
            <span className="truncate">
              {puzzle.isDaily
                ? `چالش روز (${toPersianDigits(level.id)})`
                : `مرحله ${toPersianDigits(level.id)}`}
            </span>
          </div>
          <div className="text-[11px] text-[#9BB7AE] font-semibold truncate">
            {chapter?.title ?? 'سرزمین واژه‌ها'} · {toPersianDigits(puzzle.foundAnswers.length)} از{' '}
            {toPersianDigits(level.answers.length)} واژه
            {maxWordLen >= 4 &&
              ` · ${
                minWordLen === maxWordLen
                  ? `${toPersianDigits(maxWordLen)} حرفی`
                  : `${toPersianDigits(minWordLen)} تا ${toPersianDigits(maxWordLen)} حرفی`
              }`}
            {puzzle.comboStreak >= 2 && ` · پیاپی ${toPersianDigits(puzzle.comboStreak)}×`}
          </div>
        </div>

        {/* Piggy Bank, Dictionary & Coins */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            data-testid="piggy-bank-btn"
            onClick={() => {
              if (isPiggyFull) {
                onClaimPiggyBank();
              } else {
                onOpenMeanings();
              }
            }}
            aria-label={`قلک کلمات اضافی (${toPersianDigits(piggyProgress)} از ${toPersianDigits(ECONOMY.BONUS_PIGGY_TARGET)})`}
            className={`inline-flex items-center gap-1 rounded-xl border px-2 sm:px-2.5 py-2 text-xs font-extrabold cursor-pointer whitespace-nowrap transition ${
              isPiggyFull
                ? 'bg-[#F5C451] border-[#FFF1C1] text-[#17221E] shadow-[0_0_12px_rgba(245,196,81,0.55)] animate-pulse'
                : 'bg-[#0F3831] hover:bg-[#174D44] border-[#1AB6AD]/35 text-[#F8F3E6]'
            }`}
          >
            <PiggyBank
              className={`w-4 h-4 shrink-0 ${isPiggyFull ? 'text-[#17221E]' : 'text-[#1AB6AD]'}`}
            />
            <span className="tabular-nums">
              {isPiggyFull
                ? `+${toPersianDigits(ECONOMY.BONUS_PIGGY_REWARD)}`
                : `${toPersianDigits(piggyProgress)}/${toPersianDigits(ECONOMY.BONUS_PIGGY_TARGET)}`}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenMeanings}
            aria-label="فرهنگ معانی واژه‌ها"
            className="inline-flex items-center gap-1 rounded-xl bg-[#0F3831] hover:bg-[#174D44] border border-[#1AB6AD]/35 px-2 sm:px-2.5 py-2 text-xs font-bold text-[#F8F3E6] cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4 text-[#1AB6AD]" />
            <span className="hidden sm:inline">معانی</span>
          </button>

          <button
            key={coinPulseTick}
            type="button"
            onClick={onOpenShop}
            aria-label={`موجودی سکه ${toPersianDigits(coins)}`}
            className={`inline-flex items-center gap-1.5 rounded-xl bg-[#0F3831] hover:bg-[#174D44] border border-[#F5C451]/45 px-2.5 sm:px-3 py-1.5 text-sm font-black text-[#FBF4E4] cursor-pointer whitespace-nowrap ${
              coinPulseTick > 0 ? 'animate-word-complete' : ''
            }`}
          >
            <CoinEmblem className="w-4 h-4 shrink-0" />
            <span className="tabular-nums" data-testid="hud-coins">
              {toPersianDigits(coins)}
            </span>
          </button>
        </div>
      </header>

      {/* Center Playfield: Separate Answer Cards + Live Word Draft + Feedback */}
      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto px-3 py-2 w-full flex flex-col">
        <div className="my-auto max-w-4xl w-full mx-auto flex flex-col items-center gap-2.5">
          <AnswerBoard
            answers={level.answers}
            foundAnswers={puzzle.foundAnswers}
            revealedLetters={puzzle.revealedLetters}
            shakeWrong={shakeWrong}
            lastSolvedWord={lastSolvedWord}
            boardMode={audioSettings.boardMode}
            selectedAnswerIdx={selectedAnswerIdx}
            onSelectAnswerIndex={onSelectAnswerIndex}
            onInspectMeaning={onInspectMeaning}
          />

          {/* Word Preview Strip + Feedback Toast */}
          <div className="min-h-9 flex items-center justify-center shrink-0">
            {wordDraft ? (
              <div
                className="rounded-xl bg-[#F5C451] text-[#17221E] font-black text-xl px-5 py-1.5 shadow-lg tracking-wide"
                dir="rtl"
                data-testid="word-draft"
              >
                {wordDraft}
              </div>
            ) : feedbackBanner ? (
              <div
                role="status"
                className={`rounded-xl px-4 py-1.5 text-xs sm:text-sm font-extrabold border shadow ${
                  feedbackBanner.tone === 'good'
                    ? 'bg-[#12493F] border-[#1AB6AD] text-[#FBF4E4]'
                    : feedbackBanner.tone === 'bonus'
                      ? 'bg-[#3F310E] border-[#F5C451] text-[#FFF1C1]'
                      : feedbackBanner.tone === 'warn'
                        ? 'bg-[#481B1B] border-[#F87171]/60 text-[#FEE2E2]'
                        : 'bg-[#0E332D] border-white/20 text-[#BDD3CC]'
                }`}
              >
                {feedbackBanner.text}
              </div>
            ) : (
              <div className="text-xs text-[#9BB7AE]">
                برای ساخت کلمه حروف روی چرخ را به هم وصل کنید
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Bottom Dock: Hint Controls + Tactile LetterWheel */}
      <section className="shrink-0 relative z-10 pb-3 pt-2 px-3 sm:px-4 flex flex-col items-center gap-2.5 bg-[#061815]/85 border-t border-white/10">
        <div className="grid grid-cols-3 gap-2 w-full max-w-md">
          <button
            type="button"
            onClick={onUseHintLetter}
            aria-label={`یک حرف (${toPersianDigits(HINT_COSTS.letter)})`}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0F3831] hover:bg-[#174D44] border border-[#F5C451]/40 px-2 py-2 text-[11px] sm:text-sm font-bold text-[#FBF4E4] cursor-pointer whitespace-nowrap"
          >
            <Lightbulb className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F5C451] shrink-0" />
            <span>یک حرف</span>
            <span className="text-[#F5C451] tabular-nums font-extrabold">
              ({toPersianDigits(HINT_COSTS.letter)})
            </span>
          </button>

          <button
            type="button"
            onClick={onShuffleLetters}
            aria-label="چیدمان مجدد رایگان"
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0F3831] hover:bg-[#174D44] border border-[#1AB6AD]/50 px-2 py-2 text-[11px] sm:text-sm font-bold text-[#FBF4E4] cursor-pointer whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#1AB6AD] shrink-0" />
            <span>چیدمان</span>
            <span className="text-[#1AB6AD] font-extrabold">رایگان</span>
          </button>

          <button
            type="button"
            onClick={onUseHintWord}
            aria-label={`یک کلمه (${toPersianDigits(HINT_COSTS.word)})`}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0F3831] hover:bg-[#174D44] border border-[#F5C451]/40 px-2 py-2 text-[11px] sm:text-sm font-bold text-[#FBF4E4] cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F5C451] shrink-0" />
            <span>یک کلمه</span>
            <span className="text-[#F5C451] tabular-nums font-extrabold">
              ({toPersianDigits(HINT_COSTS.word)})
            </span>
          </button>
        </div>

        <LetterWheel
          letters={wheelLetters}
          showTutorialHint={level.id === 1 && !puzzle.isDaily && puzzle.foundAnswers.length === 0}
          onWordSubmit={onWordSubmit}
          onWordDraftChange={onWordDraftChange}
        />
      </section>
    </div>
  );
}

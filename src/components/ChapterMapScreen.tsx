import { ArrowRight, ChevronLeft, ChevronRight, Crown, Lock } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toPersianDigits } from '../game/persian';
import { isTreasureMilestoneStage } from '../game/progression';
import { ChapterDefinition, PlayerProgress } from '../game/types';
import { StarEmblem } from './Icons';

interface ChapterMapScreenProps {
  chapters: ChapterDefinition[];
  progress: PlayerProgress;
  onSelectLevel: (levelId: number) => void;
  onBack: () => void;
}

const LEVELS_PER_PAGE = 50;

export function ChapterMapScreen({
  chapters,
  progress,
  onSelectLevel,
  onBack,
}: ChapterMapScreenProps) {
  const initialChapter = useMemo(() => {
    const found = chapters.find(
      (c) => progress.unlockedLevel >= c.startLevel && progress.unlockedLevel <= c.endLevel,
    );
    return found?.id ?? 1;
  }, [chapters, progress.unlockedLevel]);

  const [selectedChapterId, setSelectedChapterId] = useState<number>(initialChapter);
  const [pageIdx, setPageIdx] = useState<number>(() => {
    const ch = chapters.find((c) => c.id === initialChapter);
    if (!ch) return 0;
    return Math.max(0, Math.floor((progress.unlockedLevel - ch.startLevel) / LEVELS_PER_PAGE));
  });

  const activeChapter = chapters.find((c) => c.id === selectedChapterId) ?? chapters[0];
  const totalInChapter = activeChapter ? activeChapter.endLevel - activeChapter.startLevel + 1 : 0;
  const totalPages = Math.max(1, Math.ceil(totalInChapter / LEVELS_PER_PAGE));
  const safePage = Math.min(pageIdx, totalPages - 1);

  const visibleLevels = useMemo(() => {
    if (!activeChapter) return [];
    const start = activeChapter.startLevel + safePage * LEVELS_PER_PAGE;
    const end = Math.min(activeChapter.endLevel, start + LEVELS_PER_PAGE - 1);
    const items: number[] = [];
    for (let id = start; id <= end; id += 1) {
      items.push(id);
    }
    return items;
  }, [activeChapter, safePage]);

  const handleChapterChange = (ch: ChapterDefinition) => {
    setSelectedChapterId(ch.id);
    if (progress.unlockedLevel >= ch.startLevel && progress.unlockedLevel <= ch.endLevel) {
      setPageIdx(Math.floor((progress.unlockedLevel - ch.startLevel) / LEVELS_PER_PAGE));
    } else {
      setPageIdx(0);
    }
  };

  return (
    <div className="min-h-full bg-[#071B18] text-[#F8F3E6] flex flex-col">
      {/* Compact Top Bar */}
      <div className="sticky top-0 z-20 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#092420]/95 border-b border-white/10">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0F3831] hover:bg-[#164B42] border border-white/15 px-3.5 py-2 text-sm font-bold text-[#FBF4E4] cursor-pointer whitespace-nowrap"
        >
          <ArrowRight className="w-4 h-4" />
          <span>بازگشت</span>
        </button>

        <h1 className="text-lg sm:text-xl font-black text-[#F5C451]">فصل‌ها و مراحل</h1>

        <div className="text-xs sm:text-sm font-bold text-[#BDD3CC] tabular-nums whitespace-nowrap">
          مرحله باز: {toPersianDigits(progress.unlockedLevel)}
        </div>
      </div>

      <div className="flex-1 max-w-4xl w-full mx-auto px-4 py-5 flex flex-col gap-5">
        {/* Chapter Selector Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {chapters.map((ch) => {
            const isSelected = ch.id === activeChapter?.id;
            const isLockedChapter = progress.unlockedLevel < ch.startLevel;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleChapterChange(ch)}
                className={`text-right rounded-2xl p-3 border transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#12453C] border-[#F5C451] shadow-md'
                    : 'bg-[#0B2A25] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-xs font-bold text-[#1AB6AD]">
                    فصل {toPersianDigits(ch.id)}
                  </span>
                  {isLockedChapter && <Lock className="w-3.5 h-3.5 text-white/40" />}
                </div>
                <div className="font-extrabold text-sm text-[#FBF4E4] truncate">{ch.title}</div>
                <div className="text-[11px] text-[#9BB7AE] tabular-nums mt-0.5">
                  {toPersianDigits(ch.startLevel)} تا {toPersianDigits(ch.endLevel)}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Chapter Header + Pagination */}
        {activeChapter && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0B2A25] border border-white/10 px-4 py-3">
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#FBF4E4]">
                {activeChapter.title}
              </h2>
              <p className="text-xs text-[#BDD3CC] mt-0.5">{activeChapter.subtitle}</p>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 0}
                  onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
                  className="p-2 rounded-xl bg-[#0F3831] border border-white/15 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  aria-label="صفحه قبلی مراحل"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <span className="text-xs font-bold tabular-nums px-2">
                  صفحه {toPersianDigits(safePage + 1)} از {toPersianDigits(totalPages)}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPageIdx((p) => Math.min(totalPages - 1, p + 1))}
                  className="p-2 rounded-xl bg-[#0F3831] border border-white/15 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  aria-label="صفحه بعدی مراحل"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Level Grid */}
        <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2.5">
          {visibleLevels.map((lvlId) => {
            const isLocked = lvlId > progress.unlockedLevel;
            const stars = progress.levelStars[lvlId] ?? 0;
            const isCurrent = lvlId === progress.unlockedLevel;
            const isTreasure = isTreasureMilestoneStage(lvlId, false);
            return (
              <button
                key={lvlId}
                type="button"
                disabled={isLocked}
                onClick={() => onSelectLevel(lvlId)}
                aria-label={
                  isLocked
                    ? `مرحله ${toPersianDigits(lvlId)} قفل است`
                    : `شروع مرحله ${toPersianDigits(lvlId)}`
                }
                className={`relative rounded-xl py-2.5 px-1 flex flex-col items-center justify-center gap-1 border transition ${
                  isLocked
                    ? isTreasure
                      ? 'bg-[#171B10] border-[#F5C451]/20 text-white/35 cursor-not-allowed'
                      : 'bg-[#081F1B] border-white/5 text-white/30 cursor-not-allowed'
                    : isCurrent
                      ? 'bg-[#F5C451] text-[#17221E] border-[#FFF1C1] font-black shadow-lg cursor-pointer'
                      : isTreasure
                        ? 'bg-[#173A2C] hover:bg-[#1E4D3B] text-[#F5C451] border-[#F5C451]/60 cursor-pointer'
                        : 'bg-[#0F3831] hover:bg-[#164B42] text-[#FBF4E4] border-[#1AB6AD]/30 cursor-pointer'
                }`}
              >
                {isTreasure && (
                  <Crown
                    className={`w-3 h-3 absolute top-1 right-1 ${
                      isCurrent ? 'text-[#17221E]' : 'text-[#F5C451]'
                    }`}
                  />
                )}
                <span className="text-sm font-extrabold tabular-nums">
                  {toPersianDigits(lvlId)}
                </span>
                {isLocked ? (
                  <Lock className="w-3 h-3 opacity-50" />
                ) : (
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((s) => (
                      <StarEmblem
                        key={s}
                        filled={s <= stars}
                        className="w-2.5 h-2.5"
                      />
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

import { useMemo } from 'react';
import { Check } from 'lucide-react';
import { normalizePersian, splitPersianLetters, toPersianDigits } from '../game/persian';
import { BoardDisplayMode } from '../game/types';

interface AnswerBoardProps {
  answers: string[];
  foundAnswers: string[];
  revealedLetters: Record<number, number[]>;
  shakeWrong: boolean;
  lastSolvedWord?: string | null;
  boardMode?: BoardDisplayMode;
  selectedAnswerIdx?: number | null;
  onSelectAnswerIndex?: (answerIdx: number | null) => void;
  onInspectMeaning: (word: string) => void;
}

export function AnswerBoard({
  answers,
  foundAnswers,
  revealedLetters,
  shakeWrong,
  lastSolvedWord = null,
  selectedAnswerIdx = null,
  onSelectAnswerIndex,
  onInspectMeaning,
}: AnswerBoardProps) {
  const foundNormSet = useMemo(
    () => new Set(foundAnswers.map((w) => normalizePersian(w))),
    [foundAnswers],
  );
  const lastSolvedNorm = lastSolvedWord ? normalizePersian(lastSolvedWord) : null;

  const wordLengths = useMemo(
    () => answers.map((w) => splitPersianLetters(w).length),
    [answers],
  );
  const maxWordLen = useMemo(() => Math.max(2, ...wordLengths), [wordLengths]);
  const totalWords = answers.length;

  // Responsive grid columns & tile sizes so 2..14+ independent word cards fit comfortably
  const containerLayoutClass = useMemo(() => {
    if (totalWords <= 5) {
      return 'flex flex-col items-center justify-center gap-2.5 w-full max-w-md';
    }
    if (totalWords >= 12 && maxWordLen <= 6) {
      return 'grid grid-cols-2 lg:grid-cols-3 gap-1.5 sm:gap-2 w-full max-w-4xl';
    }
    if (maxWordLen <= 6) {
      return 'grid grid-cols-2 gap-1.5 sm:gap-2 w-full max-w-2xl';
    }
    return 'grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-2xl';
  }, [totalWords, maxWordLen]);

  const tileSizeClass = useMemo(() => {
    if (totalWords <= 4 && maxWordLen <= 5) {
      return 'w-11 h-11 sm:w-12 sm:h-12 text-xl rounded-xl';
    }
    if (totalWords <= 6 && maxWordLen <= 5) {
      return 'w-9 h-9 sm:w-10 sm:h-10 text-base sm:text-lg rounded-xl';
    }
    if (totalWords >= 6 && maxWordLen === 6) {
      return 'w-[21px] h-7 sm:w-9 sm:h-9 text-xs sm:text-base rounded-md sm:rounded-xl';
    }
    if (totalWords <= 10 && maxWordLen <= 6) {
      return 'w-7 h-8 sm:w-9 sm:h-9 text-sm sm:text-base rounded-lg sm:rounded-xl';
    }
    return 'w-[21px] h-7 sm:w-8 sm:h-8 text-xs sm:text-sm rounded-md sm:rounded-lg';
  }, [totalWords, maxWordLen]);

  const selectedWordLen =
    selectedAnswerIdx !== null && answers[selectedAnswerIdx]
      ? splitPersianLetters(answers[selectedAnswerIdx]).length
      : null;

  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 w-full ${
        shakeWrong ? 'animate-board-shake' : ''
      }`}
      data-testid="rows-board"
    >
      <div className={containerLayoutClass} dir="rtl">
        {answers.map((word, answerIdx) => {
          const wordNorm = normalizePersian(word);
          const isSolved = foundNormSet.has(wordNorm);
          const isJustSolved = lastSolvedNorm === wordNorm;
          const isSelected = !isSolved && selectedAnswerIdx === answerIdx;
          const letters = splitPersianLetters(word);
          const revealedIndices = revealedLetters[answerIdx] ?? [];
          const hasAnyHint = !isSolved && revealedIndices.length > 0;
          const isTwoColMobile = totalWords >= 6 && maxWordLen <= 6;

          return (
            <button
              key={`${answerIdx}-${word}`}
              type="button"
              data-testid={`answer-box-${answerIdx + 1}`}
              onClick={() => {
                if (isSolved) {
                  onInspectMeaning(word);
                } else if (onSelectAnswerIndex) {
                  onSelectAnswerIndex(isSelected ? null : answerIdx);
                }
              }}
              aria-pressed={isSelected}
              aria-label={
                isSolved
                  ? `واژه ${toPersianDigits(answerIdx + 1)}: ${word} (مشاهده معنی)`
                  : `کادر واژه ${toPersianDigits(answerIdx + 1)} با ${toPersianDigits(letters.length)} حرف`
              }
              className={`group flex items-center justify-between gap-1.5 sm:gap-2 rounded-2xl border ${
                isTwoColMobile ? 'px-1.5 py-1.5 sm:px-2.5 sm:py-2' : 'px-2.5 py-2'
              } transition cursor-pointer ${
                totalWords <= 5 ? 'w-full max-w-xs sm:max-w-sm' : 'w-full'
              } ${
                isSolved
                  ? 'bg-[#103830]/90 border-[#F5C451]/60 hover:border-[#FFF1C1] shadow-md'
                  : isSelected
                    ? 'bg-[#12463D] border-[#F5C451] ring-1 ring-[#1AB6AD]/70 shadow-[0_0_16px_rgba(26,182,173,0.22)]'
                    : hasAnyHint
                      ? 'bg-[#0B2D27]/90 border-[#1AB6AD]/50 hover:border-[#1AB6AD]/80'
                      : 'bg-[#09241F]/80 border-[#1AB6AD]/25 hover:border-[#1AB6AD]/60'
              }`}
            >
              {/* Clean unboxed slot index */}
              <span
                className={`${isTwoColMobile ? 'w-3.5 sm:w-5' : 'w-5'} text-center text-[10px] sm:text-[11px] font-extrabold tabular-nums shrink-0 ${
                  isSolved
                    ? 'text-[#F5C451]'
                    : isSelected
                      ? 'text-[#F5C451]'
                      : 'text-[#7FA69C]'
                }`}
              >
                {toPersianDigits(answerIdx + 1)}
              </span>

              {/* Separate letter boxes for this word */}
              <div className={`flex items-center justify-center ${isTwoColMobile ? 'gap-0.5 sm:gap-1' : 'gap-1'} flex-1`}>
                {letters.map((ch, charIdx) => {
                  const visible = isSolved || revealedIndices.includes(charIdx);
                  return (
                    <span
                      key={charIdx}
                      style={isJustSolved ? { animationDelay: `${charIdx * 55}ms` } : undefined}
                      className={`${tileSizeClass} font-black flex items-center justify-center border transition shrink-0 ${
                        isSolved
                          ? `bg-[#F5C451] text-[#17221E] border-[#FFF1C1] shadow-sm ${
                              isJustSolved ? 'animate-word-complete' : 'animate-cell-pop'
                            }`
                          : visible
                            ? 'bg-[#FBF4E4] text-[#0D322C] border-[#1AB6AD] shadow-sm animate-cell-pop'
                            : isSelected
                              ? 'bg-[#0F3C35] text-transparent border-[#F5C451]/45'
                              : 'bg-[#0C312B]/90 text-transparent border-[#1AB6AD]/30'
                      }`}
                    >
                      {visible ? ch : ''}
                    </span>
                  );
                })}
              </div>

              {/* Subtle status / letter-length cue (unboxed typography) */}
              <span
                className={`${isTwoColMobile ? 'hidden sm:inline' : 'inline'} text-[10px] font-bold tabular-nums shrink-0 min-w-[26px] text-left ${
                  isSolved ? 'text-[#1AB6AD]' : 'text-[#89AFA5]'
                }`}
              >
                {isSolved ? (
                  <Check className="w-3.5 h-3.5 inline text-[#F5C451]" aria-hidden="true" />
                ) : (
                  `${toPersianDigits(letters.length)}ح`
                )}
              </span>
            </button>
          );
        })}
      </div>

      {selectedWordLen !== null && selectedAnswerIdx !== null && (
        <div
          data-testid="selected-row-guide"
          className="text-[11px] font-bold text-[#1AB6AD] text-center"
          dir="rtl"
        >
          کادر {toPersianDigits(selectedAnswerIdx + 1)} ({toPersianDigits(selectedWordLen)} حرفی) انتخاب شد · راهنمای حرف یا کلمه روی همین کادر اعمال می‌شود
        </div>
      )}
    </div>
  );
}

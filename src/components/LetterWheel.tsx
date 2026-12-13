import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eraser } from 'lucide-react';
import { soundEngine } from '../game/sound';

interface LetterWheelProps {
  letters: string[];
  disabled?: boolean;
  showTutorialHint?: boolean;
  onWordSubmit: (word: string) => void;
  onWordDraftChange: (draft: string) => void;
}

const WHEEL_SIZE = 236;
const CENTER = WHEEL_SIZE / 2;

export function LetterWheel({
  letters,
  disabled = false,
  showTutorialHint = false,
  onWordSubmit,
  onWordDraftChange,
}: LetterWheelProps) {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
  const [tutorialDismissed, setTutorialDismissed] = useState(false);
  const dragVisitedMultipleRef = useRef(false);
  const lastDownIndexRef = useRef<number | null>(null);
  const popLastOnUpRef = useRef(false);

  const isDenseWheel = letters.length >= 7;
  const orbitRadius = isDenseWheel ? 84 : 78;
  const nodeRadius = isDenseWheel ? 23 : 28;

  const nodePositions = useMemo(() => {
    const count = Math.max(1, letters.length);
    return letters.map((_, i) => {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      return {
        x: CENTER + Math.cos(angle) * orbitRadius,
        y: CENTER + Math.sin(angle) * orbitRadius,
      };
    });
  }, [letters, orbitRadius]);

  useEffect(() => {
    setSelectedIndices([]);
    setIsDragging(false);
    setPointerPos(null);
    onWordDraftChange('');
  }, [letters, onWordDraftChange]);

  useEffect(() => {
    const draft = selectedIndices.map((idx) => letters[idx] ?? '').join('');
    onWordDraftChange(draft);
  }, [selectedIndices, letters, onWordDraftChange]);

  const toLocalCoords = useCallback((clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * WHEEL_SIZE,
      y: ((clientY - rect.top) / rect.height) * WHEEL_SIZE,
    };
  }, []);

  const hitTestNode = useCallback(
    (localX: number, localY: number): number | null => {
      const hitRadius = nodeRadius + 8;
      for (let i = 0; i < nodePositions.length; i += 1) {
        const dx = localX - nodePositions[i].x;
        const dy = localY - nodePositions[i].y;
        if (dx * dx + dy * dy <= hitRadius * hitRadius) {
          return i;
        }
      }
      return null;
    },
    [nodePositions, nodeRadius],
  );

  const submitCurrent = useCallback(
    (indices: number[]) => {
      const formed = indices.map((i) => letters[i] ?? '').join('');
      setSelectedIndices([]);
      setIsDragging(false);
      setPointerPos(null);
      dragVisitedMultipleRef.current = false;
      lastDownIndexRef.current = null;
      popLastOnUpRef.current = false;
      if (formed.length >= 2) {
        onWordSubmit(formed);
      }
    },
    [letters, onWordSubmit],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (!tutorialDismissed) {
      setTutorialDismissed(true);
    }
    const coords = toLocalCoords(e.clientX, e.clientY);
    if (!coords) return;
    const hit = hitTestNode(coords.x, coords.y);
    if (hit === null) return;

    e.currentTarget.setPointerCapture?.(e.pointerId);
    setIsDragging(true);
    setPointerPos(coords);
    lastDownIndexRef.current = hit;
    dragVisitedMultipleRef.current = false;

    setSelectedIndices((prev) => {
      if (prev.length === 0) {
        popLastOnUpRef.current = false;
        soundEngine.playSelect(0);
        return [hit];
      }
      if (prev[prev.length - 1] === hit) {
        popLastOnUpRef.current = true;
        return prev;
      }
      popLastOnUpRef.current = false;
      if (!prev.includes(hit)) {
        soundEngine.playSelect(prev.length);
        return [...prev, hit];
      }
      return prev;
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || disabled) return;
    const coords = toLocalCoords(e.clientX, e.clientY);
    if (!coords) return;
    setPointerPos(coords);
    const hit = hitTestNode(coords.x, coords.y);
    if (hit === null) return;

    if (hit !== lastDownIndexRef.current) {
      dragVisitedMultipleRef.current = true;
      popLastOnUpRef.current = false;
    }

    setSelectedIndices((prev) => {
      if (prev.length >= 2 && prev[prev.length - 2] === hit) {
        soundEngine.playSelect(prev.length - 2);
        return prev.slice(0, -1);
      }
      if (!prev.includes(hit)) {
        soundEngine.playSelect(prev.length);
        return [...prev, hit];
      }
      return prev;
    });
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    setPointerPos(null);

    if (dragVisitedMultipleRef.current && selectedIndices.length >= 2) {
      submitCurrent(selectedIndices);
    } else if (!dragVisitedMultipleRef.current && popLastOnUpRef.current) {
      setSelectedIndices((prev) => prev.slice(0, -1));
    }
    dragVisitedMultipleRef.current = false;
    popLastOnUpRef.current = false;
  };

  const handleTapLetter = (idx: number) => {
    if (disabled) return;
    setSelectedIndices((prev) => {
      if (prev[prev.length - 1] === idx) {
        return prev.slice(0, -1);
      }
      if (prev.includes(idx)) return prev;
      soundEngine.playSelect(prev.length);
      return [...prev, idx];
    });
  };

  const polylinePoints = selectedIndices
    .map((idx) => `${nodePositions[idx].x},${nodePositions[idx].y}`)
    .join(' ');

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div
        ref={wheelRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        data-testid="letter-wheel"
        style={{ width: WHEEL_SIZE, height: WHEEL_SIZE, touchAction: 'none' }}
        className="relative rounded-full bg-[#0A2B26]/95 border-2 border-[#F5C451]/45 shadow-[0_14px_34px_rgba(0,0,0,0.55)] select-none"
      >
        {/* Subtle inner decorative brass ring */}
        <div className="absolute inset-4 rounded-full border border-[#1AB6AD]/25 pointer-events-none" />

        {/* SVG connection line */}
        <svg
          viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {selectedIndices.length >= 2 && (
            <polyline
              points={polylinePoints}
              fill="none"
              stroke="#F5C451"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.88"
            />
          )}
          {isDragging && pointerPos && selectedIndices.length >= 1 && (
            <line
              x1={nodePositions[selectedIndices[selectedIndices.length - 1]].x}
              y1={nodePositions[selectedIndices[selectedIndices.length - 1]].y}
              x2={pointerPos.x}
              y2={pointerPos.y}
              stroke="#F5C451"
              strokeWidth="6"
              strokeLinecap="round"
              opacity="0.6"
            />
          )}
        </svg>

        {/* Letter Nodes (Native <button>s for accessibility + click or drag) */}
        {letters.map((letter, idx) => {
          const pos = nodePositions[idx];
          const isSelected = selectedIndices.includes(idx);
          return (
            <button
              key={`${idx}-${letter}`}
              type="button"
              disabled={disabled}
              onClick={(e) => {
                // Only handle keyboard/pure click if pointerUp didn't just trigger on same gesture
                if (e.detail === 0) {
                  handleTapLetter(idx);
                }
              }}
              aria-label={`حرف ${letter}`}
              aria-pressed={isSelected}
              style={{
                left: pos.x - nodeRadius,
                top: pos.y - nodeRadius,
                width: nodeRadius * 2,
                height: nodeRadius * 2,
              }}
              className={`absolute rounded-full font-black ${
                isDenseWheel ? 'text-xl' : 'text-2xl'
              } flex items-center justify-center border-2 transition-transform cursor-pointer ${
                isSelected
                  ? 'bg-[#F5C451] text-[#17221E] border-[#FFF1C1] scale-110 shadow-[0_0_16px_rgba(245,196,81,0.65)]'
                  : 'bg-[#FBF4E4] hover:bg-[#FFF8EB] text-[#11312B] border-[#D8B463] shadow-md'
              }`}
            >
              {letter}
            </button>
          );
        })}

        {/* Level 1 Animated Swipe Coach Overlay */}
        {showTutorialHint && !tutorialDismissed && letters.length >= 2 && (
          <div
            data-testid="level1-swipe-coach"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div
              className="w-7 h-7 rounded-full bg-[#F5C451]/90 border-2 border-white shadow-[0_0_16px_rgba(245,196,81,0.9)] animate-swipe-coach"
              aria-hidden="true"
            />
            <span className="absolute bottom-2 rounded-lg bg-[#04120F]/90 border border-[#F5C451]/60 px-2.5 py-0.5 text-[11px] font-extrabold text-[#F5C451] shadow">
              انگشت را روی حروف بکشید
            </span>
          </div>
        )}
      </div>

      {/* Tap-to-build Submit / Clear row (always reachable & crystal clear) */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={selectedIndices.length < 2 || disabled}
          onClick={() => submitCurrent(selectedIndices)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1AB6AD] hover:bg-[#22CEC4] disabled:bg-[#0D322C] disabled:text-white/35 text-[#06201D] font-extrabold text-xs sm:text-sm px-4 py-2 transition cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
        >
          <Check className="w-4 h-4" />
          <span>ثبت کلمه</span>
        </button>

        <button
          type="button"
          disabled={selectedIndices.length === 0 || disabled}
          onClick={() => setSelectedIndices([])}
          aria-label="پاک کردن حروف انتخاب‌شده"
          className="inline-flex items-center gap-1 rounded-xl bg-[#0D322C] hover:bg-[#14473F] disabled:opacity-40 border border-white/15 text-[#F8F3E6] font-bold text-xs sm:text-sm px-3 py-2 transition cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
        >
          <Eraser className="w-4 h-4" />
          <span>پاک کردن</span>
        </button>
      </div>
    </div>
  );
}

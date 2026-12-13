import { CheckCircle2, Compass, Crown, Gift, Heart, Lock, Sparkles, Star, Tv, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toPersianDigits } from '../game/persian';
import {
  getLandmarkStates,
  getSpinAvailability,
  IranLandmarkCard,
  pickSpinWheelSlice,
  SPIN_WHEEL_SLICES,
} from '../game/progression';
import { soundEngine } from '../game/sound';
import { PlayerProgress } from '../game/types';
import { CoinEmblem } from './Icons';

interface SpinWheelModalProps {
  progress: PlayerProgress;
  todayKey: string;
  onSpinReward: (coins: number, isAdSpin: boolean) => void;
  onClose: () => void;
}

const WHEEL_SPIN_DURATION_MS = 3600;
const BEZEL_LIGHT_COUNT = 16;

export function SpinWheelModal({
  progress,
  todayKey,
  onSpinReward,
  onClose,
}: SpinWheelModalProps) {
  const [rotationDeg, setRotationDeg] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [wonCoins, setWonCoins] = useState<number | null>(null);
  const [wonSliceIndex, setWonSliceIndex] = useState<number | null>(null);
  const [pointerKick, setPointerKick] = useState(false);
  const [lightPhase, setLightPhase] = useState(0);

  const rafRef = useRef<number | null>(null);
  const kickTimerRef = useRef<number | null>(null);
  const rotationRef = useRef(0);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (kickTimerRef.current !== null) window.clearTimeout(kickTimerRef.current);
    };
  }, []);

  // Gentle celebratory marquee pulse after winning a prize
  useEffect(() => {
    if (wonCoins === null || isSpinning) return;
    const id = window.setInterval(() => {
      setLightPhase((p) => (p + 1) % 4);
    }, 220);
    return () => window.clearInterval(id);
  }, [wonCoins, isSpinning]);

  const avail = getSpinAvailability(progress, todayKey);
  const sliceCount = SPIN_WHEEL_SLICES.length;
  const sliceAngle = 360 / sliceCount;

  const triggerSpin = (isAdSpin: boolean) => {
    if (isSpinning) return;
    if (!isAdSpin && !avail.canFreeSpin) return;
    if (isAdSpin && !avail.canAdSpin) return;

    const chosen = pickSpinWheelSlice();
    setIsSpinning(true);
    setWonCoins(null);
    setWonSliceIndex(null);

    const startDeg = rotationRef.current;
    // Slice center sits at slice.index * sliceAngle + sliceAngle / 2 clockwise from top (12 o'clock)
    const targetSliceCenter = chosen.index * sliceAngle + sliceAngle / 2;
    const baseSpins = 360 * 7;
    const currentMod = ((startDeg % 360) + 360) % 360;
    const deltaToTop = (360 - targetSliceCenter - currentMod + 360) % 360;
    const totalDelta = baseSpins + deltaToTop;

    let lastPegIndex = Math.floor(startDeg / sliceAngle);
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const rawT = Math.min(1, elapsed / WHEEL_SPIN_DURATION_MS);
      // Smooth quintic-like deceleration mimicking heavy physical wheel friction
      const eased = 1 - Math.pow(1 - rawT, 4.2);
      const currentDeg = startDeg + totalDelta * eased;

      rotationRef.current = currentDeg;
      setRotationDeg(currentDeg);

      const currentPegIndex = Math.floor(currentDeg / sliceAngle);
      if (currentPegIndex > lastPegIndex) {
        lastPegIndex = currentPegIndex;
        const speedRatio = Math.max(0.12, Math.pow(1 - rawT, 3.0));
        soundEngine.playWheelTick(speedRatio);
        setLightPhase((p) => (p + 1) % BEZEL_LIGHT_COUNT);
        setPointerKick(true);
        if (kickTimerRef.current !== null) window.clearTimeout(kickTimerRef.current);
        kickTimerRef.current = window.setTimeout(() => setPointerKick(false), 75);
      }

      if (rawT < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        setPointerKick(false);
        setIsSpinning(false);
        setWonCoins(chosen.coins);
        setWonSliceIndex(chosen.index);
        onSpinReward(chosen.coins, isAdSpin);
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const isJackpotWin = wonCoins !== null && wonCoins >= 60;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04120F]/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="spin-modal-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#0B2B26] border-2 border-[#F5C451]/75 p-5 text-center shadow-2xl relative overflow-hidden">
        <div className="flex items-center justify-between mb-3 relative z-10">
          <h2 id="spin-modal-title" className="text-xl font-black text-[#F5C451] flex items-center gap-2">
            <Gift className="w-5 h-5" />
            <span>گردونه شانس روزانه</span>
          </h2>
          <button
            type="button"
            disabled={isSpinning}
            onClick={onClose}
            aria-label="بستن گردونه شانس"
            className="p-1.5 rounded-xl bg-[#0F3831] text-[#BDD3CC] hover:text-white cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-[#BDD3CC] mb-4 relative z-10">
          هر روز یک چرخش رایگان و یک چرخش جایزه‌دار با شانس برنده شدن تا ۱۰۰ سکه!
        </p>

        {/* Wheel Assembly: Ambient Aura + Stationary Bezel Bulbs + Clapper + Spinning Disc */}
        <div className="relative mx-auto w-72 h-72 mb-4 flex items-center justify-center">
          {/* Ambient radial aura */}
          <div
            aria-hidden="true"
            className={`absolute inset-3 rounded-full transition-all duration-500 pointer-events-none ${
              wonCoins !== null
                ? 'bg-[#F5C451]/25 blur-xl scale-110 opacity-100'
                : isSpinning
                  ? 'bg-[#1AB6AD]/20 blur-xl scale-105 opacity-90'
                  : 'bg-[#F5C451]/10 blur-lg opacity-60'
            }`}
          />

          {/* Stationary Outer Rim with 16 Chasing Bulbs */}
          <div
            aria-hidden="true"
            className="absolute inset-1 rounded-full bg-[#071E1A] border-2 border-[#F5C451]/65 shadow-[inset_0_0_18px_rgba(0,0,0,0.75)]"
          >
            {Array.from({ length: BEZEL_LIGHT_COUNT }, (_, idx) => {
              const angleRad = ((idx * (360 / BEZEL_LIGHT_COUNT) - 90) * Math.PI) / 180;
              const cx = 50 + 47.2 * Math.cos(angleRad);
              const cy = 50 + 47.2 * Math.sin(angleRad);
              const lit = isSpinning
                ? (idx + lightPhase) % 3 === 0
                : wonCoins !== null
                  ? (idx + lightPhase) % 2 === 0
                  : idx % 2 === 0;
              return (
                <span
                  key={idx}
                  style={{ left: `${cx}%`, top: `${cy}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full transition-all duration-150 ${
                    lit
                      ? wonCoins !== null && idx % 2 === 1
                        ? 'bg-[#1AB6AD] shadow-[0_0_8px_#1AB6AD] scale-110'
                        : 'bg-[#FFF1C1] shadow-[0_0_9px_#F5C451] scale-110'
                      : 'bg-[#16443C] opacity-65 scale-90'
                  }`}
                />
              );
            })}
          </div>

          {/* Physical Top Clapper / Pointer with Peg-Kick Bounce */}
          <div
            className="absolute -top-1 left-1/2 -translate-x-1/2 z-20 origin-top transition-transform duration-75"
            style={{ transform: `rotate(${pointerKick ? -18 : 0}deg)` }}
            aria-hidden="true"
          >
            <div className="w-4 h-4 rounded-full bg-[#FFF1C1] border-2 border-[#B45309] mx-auto -mb-2 shadow-md" />
            <div className="w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[22px] border-t-[#F5C451] drop-shadow-[0_3px_6px_rgba(0,0,0,0.6)]" />
          </div>

          {/* Rotating Wheel Disc */}
          <div
            data-testid="spin-wheel-disc"
            style={{ transform: `rotate(${rotationDeg}deg)` }}
            className={`w-[236px] h-[236px] rounded-full border-4 border-[#F5C451] overflow-hidden relative z-10 transition-shadow ${
              isSpinning
                ? 'shadow-[0_0_40px_rgba(245,196,81,0.75)]'
                : wonCoins !== null
                  ? 'shadow-[0_0_44px_rgba(245,196,81,0.85)]'
                  : 'shadow-[0_0_24px_rgba(245,196,81,0.35)]'
            }`}
          >
            <svg viewBox="0 0 200 200" className="w-full h-full">
              <defs>
                <radialGradient id="wheelSheen" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.16" />
                  <stop offset="60%" stopColor="#FFFFFF" stopOpacity="0.03" />
                  <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
                </radialGradient>
                <radialGradient id="hubGold" cx="35%" cy="30%" r="75%">
                  <stop offset="0%" stopColor="#FFF6D6" />
                  <stop offset="55%" stopColor="#F5C451" />
                  <stop offset="100%" stopColor="#B45309" />
                </radialGradient>
              </defs>

              {SPIN_WHEEL_SLICES.map((slice, idx) => {
                const startDeg = idx * sliceAngle - 90;
                const endDeg = (idx + 1) * sliceAngle - 90;
                const startRad = (startDeg * Math.PI) / 180;
                const endRad = (endDeg * Math.PI) / 180;
                const x1 = 100 + 100 * Math.cos(startRad);
                const y1 = 100 + 100 * Math.sin(startRad);
                const x2 = 100 + 100 * Math.cos(endRad);
                const y2 = 100 + 100 * Math.sin(endRad);
                const midDeg = idx * sliceAngle + sliceAngle / 2 - 90;
                const midRad = (midDeg * Math.PI) / 180;
                const tx = 100 + 64 * Math.cos(midRad);
                const ty = 100 + 64 * Math.sin(midRad);
                const pegX = 100 + 94 * Math.cos(startRad);
                const pegY = 100 + 94 * Math.sin(startRad);

                const isWinner = wonSliceIndex === slice.index && !isSpinning;
                const isDimmed = wonSliceIndex !== null && !isWinner && !isSpinning;

                return (
                  <g key={slice.index} opacity={isDimmed ? 0.68 : 1}>
                    <path
                      d={`M 100 100 L ${x1} ${y1} A 100 100 0 0 1 ${x2} ${y2} Z`}
                      fill={slice.color}
                      stroke={isWinner ? '#FFF8EB' : '#F5C451'}
                      strokeWidth={isWinner ? '2.8' : '1.4'}
                    />
                    {isWinner && (
                      <path
                        d={`M 100 100 L ${x1} ${y1} A 100 100 0 0 1 ${x2} ${y2} Z`}
                        fill="#FFF8EB"
                        fillOpacity="0.22"
                      />
                    )}
                    <text
                      x={tx}
                      y={ty}
                      fill={isWinner ? '#FFFDF5' : '#FFF8EB'}
                      fontSize={isWinner ? '16' : '14'}
                      fontWeight="900"
                      textAnchor="middle"
                      dominantBaseline="central"
                      transform={`rotate(${midDeg + 90} ${tx} ${ty})`}
                    >
                      {slice.label}
                    </text>
                    {/* Brass Peg Pin on Slice Divider */}
                    <circle cx={pegX} cy={pegY} r="3" fill="#FFF1C1" stroke="#92400E" strokeWidth="1" />
                  </g>
                );
              })}

              {/* Specular Sheen Overlay */}
              <circle cx="100" cy="100" r="99" fill="url(#wheelSheen)" pointerEvents="none" />

              {/* Center Medallion Hub */}
              <circle cx="100" cy="100" r="22" fill="url(#hubGold)" stroke="#FFF8EB" strokeWidth="2.5" />
              <circle cx="100" cy="100" r="14" fill="#0B2B26" stroke="#F5C451" strokeWidth="1.2" />
              <text
                x="100"
                y="101"
                fill="#F5C451"
                fontSize="11"
                fontWeight="900"
                textAnchor="middle"
                dominantBaseline="central"
              >
                شانس
              </text>
            </svg>
          </div>
        </div>

        {wonCoins !== null && (
          <div
            data-testid="spin-result-banner"
            className={`mb-3 rounded-2xl border-2 px-4 py-3 text-sm font-black flex items-center justify-center gap-2 animate-word-complete ${
              isJackpotWin
                ? 'bg-gradient-to-r from-[#533508] via-[#784D0C] to-[#533508] border-[#FFF1C1] text-[#FFF8EB] shadow-[0_0_28px_rgba(245,196,81,0.75)]'
                : 'bg-[#12493F] border-[#F5C451] text-[#F5C451] shadow-[0_0_24px_rgba(245,196,81,0.5)]'
            }`}
          >
            {isJackpotWin ? (
              <Crown className="w-5 h-5 text-[#F5C451] shrink-0" />
            ) : (
              <Sparkles className="w-5 h-5 text-[#F5C451] shrink-0" />
            )}
            <span>
              {isJackpotWin
                ? `شاهکار! جایزه بزرگ +${toPersianDigits(wonCoins)} سکه برنده شدید!`
                : `تبریک! +${toPersianDigits(wonCoins)} سکه برنده شدید`}
            </span>
          </div>
        )}

        {avail.canFreeSpin ? (
          <button
            type="button"
            data-testid="spin-free-btn"
            disabled={isSpinning}
            onClick={() => triggerSpin(false)}
            className="w-full rounded-2xl bg-[#F5C451] hover:bg-[#FFD369] disabled:opacity-50 text-[#17221E] font-black text-base py-3.5 cursor-pointer shadow-lg transition"
          >
            {isSpinning ? 'گردونه در حال چرخش است…' : 'چرخش رایگان امروز'}
          </button>
        ) : avail.canAdSpin ? (
          <button
            type="button"
            data-testid="spin-ad-btn"
            disabled={isSpinning}
            onClick={() => triggerSpin(true)}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#16A34A] hover:bg-[#22C55E] disabled:opacity-50 text-white font-black text-sm py-3.5 cursor-pointer shadow-lg transition"
          >
            <Tv className="w-4 h-4" />
            <span>{isSpinning ? 'گردونه در حال چرخش است…' : 'چرخش دوباره با تماشای تبلیغ'}</span>
          </button>
        ) : (
          <div className="rounded-2xl bg-[#08211C] border border-white/10 py-3 px-4 text-xs font-bold text-[#9BB7AE]">
            هر ۲ چرخش امروز انجام شد؛ فردا دوباره به گردونه سر بزنید!
          </div>
        )}
      </div>
    </div>
  );
}

function LandmarkIllustration({ motif, accent }: { motif: IranLandmarkCard['motif']; accent: string }) {
  return (
    <svg viewBox="0 0 80 56" className="w-20 h-14 shrink-0 rounded-xl bg-[#061A17] border border-white/10 p-1">
      {motif === 'columns' && (
        <g stroke={accent} strokeWidth="2.5" fill="none" strokeLinecap="round">
          <path d="M12 46 H68 M16 14 H64 M22 14 V46 M34 14 V46 M46 14 V46 M58 14 V46" />
          <path d="M18 14 L22 10 L26 14 M30 14 L34 10 L38 14 M42 14 L46 10 L50 14 M54 14 L58 10 L62 14" />
        </g>
      )}
      {motif === 'arch' && (
        <g stroke={accent} strokeWidth="2.4" fill="none">
          <path d="M14 46 H66" />
          <path d="M22 46 V26 C22 14 58 14 58 26 V46" />
          <path d="M18 18 L40 8 L62 18" fill={accent} fillOpacity="0.2" />
          <circle cx="40" cy="34" r="4" fill={accent} />
        </g>
      )}
      {motif === 'bridge' && (
        <g stroke={accent} strokeWidth="2.2" fill="none">
          <path d="M8 22 H72 M8 44 H72" />
          <path d="M14 44 V30 A6 6 0 0 1 26 30 V44 M34 44 V30 A6 6 0 0 1 46 30 V44 M54 44 V30 A6 6 0 0 1 66 30 V44" />
        </g>
      )}
      {motif === 'garden' && (
        <g stroke={accent} strokeWidth="2.2" fill="none">
          <path d="M10 46 H70" />
          <path d="M24 46 V28 M24 14 C18 22 18 32 24 34 C30 32 30 22 24 14 Z" fill={accent} fillOpacity="0.25" />
          <path d="M56 46 V28 M56 14 C50 22 50 32 56 34 C62 32 62 22 56 14 Z" fill={accent} fillOpacity="0.25" />
          <path d="M35 46 V32 H45 V46" />
        </g>
      )}
      {motif === 'mountain' && (
        <g stroke={accent} strokeWidth="2.4" fill="none" strokeLinejoin="round">
          <path d="M8 46 L34 12 L48 30 L58 20 L72 46 Z" fill={accent} fillOpacity="0.16" />
          <path d="M26 22 L34 12 L41 21 L36 24 L31 20 Z" fill="#F8FAFC" stroke="none" />
        </g>
      )}
      {motif === 'dome' && (
        <g stroke={accent} strokeWidth="2.2" fill="none">
          <path d="M12 46 H68 M22 46 V28 H58 V46" />
          <path d="M26 28 C26 11 54 11 54 28" fill={accent} fillOpacity="0.25" />
          <path d="M16 46 V18 M64 46 V18" />
        </g>
      )}
      {motif === 'fortress' && (
        <g stroke={accent} strokeWidth="2.2" fill="none">
          <path d="M10 46 H70 M16 46 V24 H24 V28 H32 V20 H48 V28 H56 V24 H64 V46" fill={accent} fillOpacity="0.18" />
          <path d="M36 46 V34 A4 4 0 0 1 44 34 V46" />
        </g>
      )}
      {motif === 'village' && (
        <g stroke={accent} strokeWidth="2" fill="none">
          <rect x="14" y="32" width="16" height="14" />
          <rect x="28" y="22" width="18" height="14" />
          <rect x="44" y="12" width="18" height="14" />
          <path d="M10 46 H68" />
        </g>
      )}
    </svg>
  );
}

interface LandmarksModalProps {
  progress: PlayerProgress;
  onClaimLandmark: (landmarkId: string, coins: number) => void;
  onClose: () => void;
}

export function LandmarksModal({ progress, onClaimLandmark, onClose }: LandmarksModalProps) {
  const states = getLandmarkStates(progress.unlockedLevel, progress.claimedLandmarks);
  const unlockedCount = states.filter((s) => s.unlocked).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04120F]/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="landmarks-modal-title"
    >
      <div className="w-full max-w-lg max-h-[86vh] flex flex-col rounded-3xl bg-[#0B2B26] border-2 border-[#1AB6AD]/60 p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 id="landmarks-modal-title" className="text-xl font-black text-[#F5C451] flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#1AB6AD]" />
              <span>سفر در ایران‌زمین</span>
            </h2>
            <p className="text-xs text-[#BDD3CC] mt-0.5 tabular-nums">
              {toPersianDigits(unlockedCount)} از {toPersianDigits(states.length)} یادگار فرهنگی گشوده شده است
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره سفر در ایران"
            className="p-1.5 rounded-xl bg-[#0F3831] text-[#BDD3CC] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {states.map((card) => (
            <div
              key={card.id}
              data-testid={`landmark-card-${card.id}`}
              className={`rounded-2xl p-3 border flex items-center gap-3 ${
                card.unlocked
                  ? 'bg-[#09241F] border-[#F5C451]/45'
                  : 'bg-[#071A17]/80 border-white/10 opacity-75'
              }`}
            >
              <LandmarkIllustration motif={card.motif} accent={card.accent} />

              <div className="flex-1 min-w-0 text-right">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-sm text-[#FBF4E4] truncate">{card.title}</span>
                  <span className="text-[11px] font-bold text-[#1AB6AD] whitespace-nowrap">
                    {card.city}
                  </span>
                </div>
                <p className="text-[11px] text-[#BDD3CC] mt-1 leading-relaxed line-clamp-2">
                  {card.summary}
                </p>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#9BB7AE] tabular-nums">
                    {card.unlocked
                      ? `فتح‌شده (مرحله ${toPersianDigits(card.unlockLevel)})`
                      : `قفل تا مرحله ${toPersianDigits(card.unlockLevel)}`}
                  </span>

                  {card.claimed ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#1AB6AD]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>جایزه دریافت شد</span>
                    </span>
                  ) : card.canClaim ? (
                    <button
                      type="button"
                      data-testid={`claim-landmark-${card.id}`}
                      onClick={() => onClaimLandmark(card.id, card.rewardCoins)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#F5C451] hover:bg-[#FFD369] text-[#17221E] font-black text-xs px-3 py-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <CoinEmblem className="w-3.5 h-3.5" />
                      <span>دریافت +{toPersianDigits(card.rewardCoins)} سکه</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] text-white/40">
                      <Lock className="w-3 h-3" />
                      <span>+{toPersianDigits(card.rewardCoins)} سکه</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface RatingPromptModalProps {
  onRateApp: () => void;
  onDismiss: () => void;
}

export function RatingPromptModal({ onRateApp, onDismiss }: RatingPromptModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04120F]/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rate-modal-title"
    >
      <div className="w-full max-w-sm rounded-3xl bg-[#0B2B26] border-2 border-[#F5C451]/70 p-6 text-center shadow-2xl">
        <div className="flex items-center justify-center gap-1.5 mb-3">
          {[1, 2, 3, 4, 5].map((s) => (
            <Star key={s} className="w-7 h-7 fill-[#F5C451] text-[#F5C451]" />
          ))}
        </div>
        <h2 id="rate-modal-title" className="text-xl font-black text-[#FBF4E4]">
          از آمُوزا لذت می‌برید؟
        </h2>
        <p className="text-xs text-[#BDD3CC] mt-2 leading-relaxed">
          شما با موفقیت به مرحله ۱۰ رسیدید! حمایت ۵ ستاره شما انگیزه‌ای بزرگ برای افزودن مراحل و ویژگی‌های تازه فارسی است.
        </p>

        <div className="flex flex-col gap-2.5 mt-5">
          <button
            type="button"
            onClick={onRateApp}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F5C451] hover:bg-[#FFD369] text-[#17221E] font-black text-sm py-3.5 cursor-pointer"
          >
            <Heart className="w-4 h-4 fill-current" />
            <span>ثبت امتیاز ۵ ستاره (+۱۵ سکه هدیه)</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="w-full rounded-2xl bg-[#0F3831] hover:bg-[#174D44] border border-white/15 text-[#BDD3CC] font-bold text-xs py-3 cursor-pointer"
          >
            بعداً یادآوری نکن
          </button>
        </div>
      </div>
    </div>
  );
}

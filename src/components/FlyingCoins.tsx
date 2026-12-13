import { useEffect, useRef, useState } from 'react';
import { CoinEmblem } from './Icons';

export interface CoinBurstRequest {
  id: number;
  count: number;
  target: 'coins' | 'piggy';
}

interface FlyingCoinParticle {
  key: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  ctrlX: number;
  ctrlY: number;
  delayMs: number;
  durationMs: number;
}

interface FlyingCoinsProps {
  bursts: CoinBurstRequest[];
  onBurstFinished: (burstId: number) => void;
  onCoinArrive?: () => void;
}

export function FlyingCoins({ bursts, onBurstFinished, onCoinArrive }: FlyingCoinsProps) {
  const [particles, setParticles] = useState<FlyingCoinParticle[]>([]);
  const spawnedIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const newBursts = bursts.filter((b) => !spawnedIdsRef.current.has(b.id));
    if (newBursts.length === 0) return;

    const originEl =
      document.querySelector('[data-testid="word-draft"]') ??
      document.querySelector('[data-testid="crossword-board"]') ??
      document.querySelector('[data-testid="rows-board"]') ??
      document.querySelector('[role="dialog"]');

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const originRect = originEl?.getBoundingClientRect();
    const startX = originRect ? originRect.left + originRect.width / 2 : vw / 2;
    const startY = originRect ? originRect.top + originRect.height / 2 : vh * 0.48;

    const allCreated: FlyingCoinParticle[] = [];
    const timers: number[] = [];

    for (const burst of newBursts) {
      spawnedIdsRef.current.add(burst.id);

      const targetSelector =
        burst.target === 'piggy' ? '[data-testid="piggy-bank-btn"]' : '[data-testid="hud-coins"]';
      const targetEl = document.querySelector(targetSelector);
      const targetRect = targetEl?.getBoundingClientRect();

      const endX = targetRect
        ? targetRect.left + targetRect.width / 2
        : burst.target === 'piggy'
          ? vw * 0.2
          : vw * 0.1;
      const endY = targetRect ? targetRect.top + targetRect.height / 2 : 34;

      const count = Math.max(2, Math.min(10, burst.count));
      const created: FlyingCoinParticle[] = Array.from({ length: count }, (_, idx) => {
        const spreadX = (idx - (count - 1) / 2) * 18;
        const spreadY = (Math.random() - 0.5) * 20;
        const midX = (startX + endX) / 2 + (Math.random() - 0.5) * 90;
        const midY = Math.min(startY, endY) - 60 - Math.random() * 55;
        return {
          key: `${burst.id}-${idx}`,
          startX: startX + spreadX,
          startY: startY + spreadY,
          endX,
          endY,
          ctrlX: midX,
          ctrlY: midY,
          delayMs: idx * 55,
          durationMs: 620,
        };
      });

      allCreated.push(...created);

      for (const p of created) {
        timers.push(
          window.setTimeout(() => {
            onCoinArrive?.();
          }, p.delayMs + p.durationMs - 60),
        );
      }

      timers.push(
        window.setTimeout(() => {
          setParticles((prev) => prev.filter((p) => !p.key.startsWith(`${burst.id}-`)));
          spawnedIdsRef.current.delete(burst.id);
          onBurstFinished(burst.id);
        }, count * 55 + 720),
      );
    }

    setParticles((prev) => [...prev, ...allCreated]);

    return () => {
      // Timers clean up naturally when particles arrive; avoid cancelling active bursts on new burst additions
    };
  }, [bursts, onBurstFinished, onCoinArrive]);

  if (particles.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-[60] pointer-events-none overflow-hidden"
      data-testid="flying-coins-layer"
      aria-hidden="true"
    >
      {particles.map((p) => (
        <FlyingCoinSprite key={p.key} particle={p} />
      ))}
    </div>
  );
}

function FlyingCoinSprite({ particle }: { particle: FlyingCoinParticle }) {
  const [pos, setPos] = useState({ x: particle.startX, y: particle.startY, scale: 0.7, opacity: 0 });

  useEffect(() => {
    let rafId = 0;
    const startTime = performance.now() + particle.delayMs;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      if (elapsed < 0) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const rawT = Math.min(1, elapsed / particle.durationMs);
      const t = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
      const inv = 1 - t;
      const x = inv * inv * particle.startX + 2 * inv * t * particle.ctrlX + t * t * particle.endX;
      const y = inv * inv * particle.startY + 2 * inv * t * particle.ctrlY + t * t * particle.endY;
      const scale = rawT < 0.25 ? 0.75 + rawT * 1.8 : 1.2 - rawT * 0.45;
      const opacity = rawT > 0.88 ? Math.max(0, (1 - rawT) / 0.12) : 1;

      setPos({ x, y, scale, opacity });
      if (rawT < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [particle]);

  return (
    <div
      style={{
        transform: `translate3d(${pos.x - 14}px, ${pos.y - 14}px, 0) scale(${pos.scale})`,
        opacity: pos.opacity,
      }}
      className="fixed top-0 left-0 w-7 h-7 drop-shadow-[0_4px_10px_rgba(245,196,81,0.75)]"
    >
      <CoinEmblem className="w-7 h-7" />
    </div>
  );
}

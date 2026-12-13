import { useEffect, useRef } from 'react';

interface ParticleBurstProps {
  active: boolean;
  intensity?: 'word' | 'level';
  onComplete?: () => void;
}

export function ParticleBurst({ active, intensity = 'word', onComplete }: ParticleBurstProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#F5C451', '#1AB6AD', '#FFF1C1', '#38BDF8', '#4ADE80', '#FB7185'];
    const count = intensity === 'level' ? 92 : 38;
    const particles = Array.from({ length: count }, (_, idx) => {
      const originX =
        intensity === 'level' && idx % 3 !== 0
          ? idx % 3 === 1
            ? canvas.width * 0.25
            : canvas.width * 0.75
          : canvas.width / 2;
      const originY = intensity === 'level' ? canvas.height * 0.44 : canvas.height * 0.48;
      const angle = Math.random() * Math.PI * 2;
      const speed = (intensity === 'level' ? 3.5 : 2.5) + Math.random() * (intensity === 'level' ? 11 : 7.5);
      return {
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (intensity === 'level' ? 4 : 2.5),
        size: (intensity === 'level' ? 6 : 4.5) + Math.random() * 6.5,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        decay: (intensity === 'level' ? 0.009 : 0.015) + Math.random() * 0.015,
        gravity: 0.17,
        rotation: Math.random() * 360,
        vRot: (Math.random() - 0.5) * 16,
        isCircle: idx % 4 === 0,
      };
    });

    let animationId: number;
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let aliveCount = 0;

      for (const p of particles) {
        if (p.alpha <= 0) continue;
        aliveCount++;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.99;
        p.alpha -= p.decay;
        p.rotation += p.vRot;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        if (p.isCircle) {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 1.5);
        }
        ctx.restore();
      }

      if (aliveCount > 0) {
        animationId = requestAnimationFrame(render);
      } else {
        onComplete?.();
      }
    };

    animationId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationId);
  }, [active, intensity, onComplete]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[65] pointer-events-none"
    />
  );
}

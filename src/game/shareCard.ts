import { normalizePersian, splitPersianLetters, toPersianDigits } from './persian';
import { LevelDefinition } from './types';

export type ShareCardResult = 'shared' | 'downloaded' | 'failed';

/**
 * Generates an offline PNG puzzle card so players can ask friends for help
 * or share progress without using window.alert / window.open.
 */
export async function sharePuzzleCard(
  level: LevelDefinition,
  chapterTitle: string,
  foundAnswers: string[],
): Promise<ShareCardResult> {
  if (typeof document === 'undefined') return 'failed';

  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'failed';

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, '#092B26');
  grad.addColorStop(0.55, '#0D3831');
  grad.addColorStop(1, '#061B17');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer brass frame
  ctx.strokeStyle = '#F5C451';
  ctx.lineWidth = 5;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  // Brand title
  ctx.fillStyle = '#F5C451';
  ctx.textAlign = 'center';
  ctx.font = 'bold 42px Vazirmatn, sans-serif';
  ctx.fillText('آمُوزا', canvas.width / 2, 86);

  ctx.fillStyle = '#BDD3CC';
  ctx.font = 'bold 22px Vazirmatn, sans-serif';
  ctx.fillText(
    `مرحله ${toPersianDigits(level.id)} · ${chapterTitle}`,
    canvas.width / 2,
    126,
  );

  // Word rows preview (solved filled, hidden blanked)
  const foundSet = new Set(foundAnswers.map((w) => normalizePersian(w)));
  const maxShown = Math.min(level.answers.length, 6);
  const startY = 175;
  const rowHeight = 48;

  for (let r = 0; r < maxShown; r += 1) {
    const word = level.answers[r];
    const letters = splitPersianLetters(word);
    const isSolved = foundSet.has(normalizePersian(word));
    const cellSize = 36;
    const gap = 8;
    const totalW = letters.length * cellSize + (letters.length - 1) * gap;
    const startX = (canvas.width - totalW) / 2;
    const y = startY + r * rowHeight;

    for (let i = 0; i < letters.length; i += 1) {
      // Right-to-left visual cell order
      const visualIdx = letters.length - 1 - i;
      const x = startX + visualIdx * (cellSize + gap);
      ctx.fillStyle = isSolved ? '#F5C451' : '#0E3E36';
      ctx.strokeStyle = isSolved ? '#FFF1C1' : '#1AB6AD';
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, cellSize, cellSize);
      ctx.strokeRect(x, y, cellSize, cellSize);

      if (isSolved) {
        ctx.fillStyle = '#17221E';
        ctx.font = 'bold 21px Vazirmatn, sans-serif';
        ctx.fillText(letters[i], x + cellSize / 2, y + 26);
      } else {
        ctx.fillStyle = '#7AA89F';
        ctx.font = 'bold 18px Vazirmatn, sans-serif';
        ctx.fillText('؟', x + cellSize / 2, y + 25);
      }
    }
  }

  // Wheel letters ring
  const wheelY = 565;
  const wheelX = canvas.width / 2;
  ctx.beginPath();
  ctx.arc(wheelX, wheelY, 125, 0, Math.PI * 2);
  ctx.fillStyle = '#09241F';
  ctx.fill();
  ctx.strokeStyle = '#F5C451';
  ctx.lineWidth = 4;
  ctx.stroke();

  const count = Math.max(1, level.letters.length);
  const orbitR = 82;
  level.letters.forEach((ch, idx) => {
    const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
    const lx = wheelX + Math.cos(angle) * orbitR;
    const ly = wheelY + Math.sin(angle) * orbitR;

    ctx.beginPath();
    ctx.arc(lx, ly, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#FBF4E4';
    ctx.fill();
    ctx.strokeStyle = '#D8B463';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#11312B';
    ctx.font = 'bold 26px Vazirmatn, sans-serif';
    ctx.fillText(ch, lx, ly + 9);
  });

  // Footer prompt
  ctx.fillStyle = '#F8F3E6';
  ctx.font = 'bold 21px Vazirmatn, sans-serif';
  ctx.fillText('می‌تونی بقیه واژه‌های این مرحله رو حدس بزنی؟', canvas.width / 2, 745);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png'),
  );
  if (!blob) return 'failed';

  const fileName = `aamoza-stage-${level.id}.png`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], fileName, { type: 'image/png' });
      const navWithFiles = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (!navWithFiles.canShare || navWithFiles.canShare({ files: [file] })) {
        await navigator.share({
          title: `معمای مرحله ${toPersianDigits(level.id)} آمُوزا`,
          text: `من در بازی واژه‌سازی آمُوزا به مرحله ${toPersianDigits(level.id)} رسیدم! کمک کن این واژه‌ها را پیدا کنیم.`,
          files: [file],
        });
        return 'shared';
      }
    } catch {
      // Fallback cleanly to direct PNG download if user cancelled share sheet or unsupported
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'downloaded';
}

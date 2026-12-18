import { SITE_URL } from '../config';
import { SPICE_META } from '../data/templates';
import type { SpiceLevel } from '../types/protocol';

export interface ShareCardData {
  spice: SpiceLevel;
  bossName: string;
  yourName: string;
  subject: string;
  body: string;
  culpritLabel: string | null;
  wantToQuit24h: number;
}

const CARD_W = 1080;
const CARD_H = 1350;
const MONO_FONT = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Monaco, Consolas, monospace';
const SANS_FONT = 'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawTopRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapTextParagraphs(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }

    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          current = '';
        }
        // Handle ultra-long single tokens (e.g., 32-char unbroken string)
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }

    if (current) lines.push(current);
  }

  return lines;
}

function truncateToWidth(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}…`;
}

export async function renderShareCardToCanvas(
  canvas: HTMLCanvasElement,
  data: ShareCardData,
): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback system fonts
    }
  }

  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const meta = SPICE_META[data.spice];

  // 1. Outer Frame (0, 0, 1080, 1350)
  ctx.fillStyle = '#111214';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  ctx.strokeStyle = '#2d3138';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 24, 24, 1032, 1302, 28);
  ctx.stroke();

  // 2. Top Header (y: 64..118)
  ctx.fillStyle = '#ff3b1f';
  ctx.beginPath();
  ctx.arc(82, 92, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 28px ${MONO_FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('EJECTION NOTICE', 112, 93);

  // Spice Pill (top right)
  const spiceText = `LEVEL ${data.spice} // ${meta.name}`;
  ctx.font = `700 22px ${MONO_FONT}`;
  const pillTextW = ctx.measureText(spiceText).width;
  const pillW = pillTextW + 44;
  const pillH = 48;
  const pillX = CARD_W - 64 - pillW;
  const pillY = 68;

  ctx.fillStyle = `${meta.color}1c`;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 12);
  ctx.fill();
  ctx.strokeStyle = meta.color;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = meta.color;
  ctx.textAlign = 'center';
  ctx.fillText(spiceText, pillX + pillW / 2, pillY + pillH / 2 + 1);

  // 3. Inner Email Card (64, 158, 952, 1024, r=22)
  const cardX = 64;
  const cardY = 158;
  const cardW = 952;
  const cardH = 1024;
  const headerH = 206;

  ctx.fillStyle = '#fafafa';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.fill();

  // Email Header Strip (#f4f4f5, h=206)
  ctx.fillStyle = '#f4f4f5';
  drawTopRoundedRect(ctx, cardX, cardY, cardW, headerH, 22);
  ctx.fill();

  // Header divider (#e4e4e7)
  ctx.fillStyle = '#e4e4e7';
  ctx.fillRect(cardX, cardY + headerH, cardW, 2);

  // To / From / Subject rows
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const labelX = 112;
  const valueX = 248;
  const maxHeaderValW = cardX + cardW - valueX - 44;

  const drawHeaderRow = (label: string, value: string, y: number, boldValue: boolean) => {
    ctx.fillStyle = '#71717a';
    ctx.font = `500 26px ${SANS_FONT}`;
    ctx.fillText(label, labelX, y);

    ctx.fillStyle = '#18181b';
    ctx.font = `${boldValue ? 700 : 500} 26px ${SANS_FONT}`;
    ctx.fillText(truncateToWidth(ctx, value, maxHeaderValW), valueX, y);
  };

  drawHeaderRow('To:', data.bossName, 222, false);
  drawHeaderRow('From:', data.yourName, 274, false);
  drawHeaderRow('Subject:', data.subject, 326, true);

  // 4. Email Body (x: 112, y: 432+, maxW: 856) with deterministic fit guarantee
  const bodyX = 112;
  const bodyStartY = 432;
  const bodyMaxW = 856;
  const stampReserve = data.culpritLabel ? 112 : 48;
  const bodyMaxY = cardY + cardH - stampReserve;

  let fontSize = 32;
  let lineHeight = 48;
  let blankGap = 28;
  let wrappedLines: string[] = [];

  for (const candidateSize of [32, 30, 28, 26]) {
    fontSize = candidateSize;
    lineHeight = Math.round(candidateSize * 1.5);
    blankGap = Math.round(candidateSize * 0.875);
    ctx.font = `400 ${fontSize}px ${SANS_FONT}`;
    wrappedLines = wrapTextParagraphs(ctx, data.body, bodyMaxW);

    let totalH = 0;
    for (const line of wrappedLines) {
      totalH += line === '' ? blankGap : lineHeight;
    }
    if (bodyStartY + totalH <= bodyMaxY) break;
  }

  ctx.fillStyle = '#18181b';
  ctx.font = `400 ${fontSize}px ${SANS_FONT}`;
  let cursorY = bodyStartY;
  for (const line of wrappedLines) {
    if (line === '') {
      cursorY += blankGap;
      continue;
    }
    if (cursorY > bodyMaxY) break;
    ctx.fillText(line, bodyX, cursorY);
    cursorY += lineHeight;
  }

  // 5. Optional Culprit Stamp (bottom-left of email card)
  if (data.culpritLabel) {
    const stampText = `TRIGGER: ${data.culpritLabel.toUpperCase()}`;
    ctx.font = `700 22px ${MONO_FONT}`;
    const stampTextW = ctx.measureText(stampText).width;
    const stampW = Math.min(cardW - 96, stampTextW + 40);
    const stampH = 48;
    const stampX = 112;
    const stampY = cardY + cardH - 44 - stampH;

    ctx.fillStyle = '#18181b';
    drawRoundedRect(ctx, stampX, stampY, stampW, stampH, 10);
    ctx.fill();

    ctx.fillStyle = '#fafafa';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(
      truncateToWidth(ctx, stampText, stampW - 36),
      stampX + 20,
      stampY + stampH / 2 + 1,
    );
  }

  // 6. Footer Telemetry (y: 1266)
  const countDisplay = Math.max(1, data.wantToQuit24h).toLocaleString('en-US');
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8e929b';
  ctx.font = `600 24px ${MONO_FONT}`;
  ctx.fillText(`1 OF ${countDisplay} WHO WANTED TO QUIT TODAY`, 64, 1266);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 24px ${MONO_FONT}`;
  ctx.fillText(SITE_URL, CARD_W - 64, 1266);
}

export async function exportShareCardBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 1);
  });
}

export async function shareOrDownloadCard(
  canvas: HTMLCanvasElement,
  spice: SpiceLevel,
  preferNativeShare = true,
): Promise<'shared' | 'downloaded' | 'failed'> {
  const blob = await exportShareCardBlob(canvas);
  if (!blob) return 'failed';

  const filename = `the-quit-button-level-${spice}.png`;

  if (preferNativeShare && typeof navigator !== 'undefined' && typeof File !== 'undefined') {
    const file = new File([blob], filename, { type: 'image/png' });
    const nav = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
    };
    if (typeof nav.share === 'function' && typeof nav.canShare === 'function') {
      try {
        if (nav.canShare({ files: [file] })) {
          await nav.share({
            files: [file],
            title: 'The Quit Button',
            text: `Ejection Notice · ${SITE_URL}`,
          });
          return 'shared';
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return 'shared';
        }
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

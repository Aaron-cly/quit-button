import { SHARE_CARD_COUNT_MIN, SITE_URL } from '../config';
import { getSpiceMeta } from '../data/templates';
import { type Locale, getCanonicalLocaleUrl, getMessages, isChineseLocale } from '../i18n';
import type { SpiceLevel } from '../types/protocol';

export interface ShareCardData {
  spice: SpiceLevel;
  bossName: string;
  yourName: string;
  subject: string;
  body: string;
  culpritLabel: string | null;
  wantToQuit24h: number;
  locale?: Locale;
}

const CARD_W = 1080;
const CARD_H = 1350;
const DISPLAY_FONT =
  'Georgia, "Iowan Old Style", "Palatino Linotype", "PingFang TC", "PingFang HK", "Noto Serif TC", "Noto Sans TC", "Noto Sans HK", "Microsoft JhengHei", ui-serif, serif';
const MONO_FONT =
  'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Monaco, Consolas, "PingFang TC", "PingFang HK", "Noto Sans TC", "Noto Sans HK", "Microsoft JhengHei", monospace';
const SANS_FONT =
  'ui-sans-serif, -apple-system, BlinkMacSystemFont, "PingFang TC", "PingFang HK", "Noto Sans TC", "Noto Sans HK", "Microsoft JhengHei", "Segoe UI", Roboto, sans-serif';
const DISPLAY_FONT_HK =
  'Georgia, "Iowan Old Style", "Palatino Linotype", "PingFang HK", "Noto Sans HK", "PingFang TC", "Noto Serif TC", "Microsoft JhengHei", ui-serif, serif';
const MONO_FONT_HK =
  'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Monaco, Consolas, "PingFang HK", "Noto Sans HK", "PingFang TC", "Microsoft JhengHei", monospace';
const SANS_FONT_HK =
  'ui-sans-serif, -apple-system, BlinkMacSystemFont, "PingFang HK", "Noto Sans HK", "PingFang TC", "Microsoft JhengHei", "Segoe UI", Roboto, sans-serif';

function getCardFonts(locale: Locale) {
  if (locale === 'zh-HK') {
    return { display: DISPLAY_FONT_HK, mono: MONO_FONT_HK, sans: SANS_FONT_HK };
  }
  return { display: DISPLAY_FONT, mono: MONO_FONT, sans: SANS_FONT };
}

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

const NO_LINE_START_RE = /^[，。！？、；：」』）】〉》…—～·.,!?;:\])}]$/;
const NO_LINE_END_RE = /^[「『（【〈《]$/;
const CJK_CHAR_RE = /[\u3000-\u303F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/;

interface WrapToken {
  text: string;
  isSpace: boolean;
}

function tokenizeForWrap(paragraph: string): WrapToken[] {
  const raw: WrapToken[] = [];
  const pattern = /(\s+|[A-Za-z0-9@#&_/\\+-]+(?:['’][A-Za-z0-9]+)*|[\s\S])/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(paragraph)) !== null) {
    const token = match[0];
    raw.push({ text: token, isSpace: /^\s+$/.test(token) });
  }

  // Merge prohibited line-start punctuation onto the preceding non-space token,
  // and prohibited line-end opening quotes onto the following non-space token.
  const merged: WrapToken[] = [];
  let pendingPrefix = '';

  for (const tok of raw) {
    if (tok.isSpace) {
      if (pendingPrefix) {
        merged.push({ text: pendingPrefix, isSpace: false });
        pendingPrefix = '';
      }
      merged.push({ text: ' ', isSpace: true });
      continue;
    }

    if (NO_LINE_START_RE.test(tok.text)) {
      if (pendingPrefix) {
        pendingPrefix += tok.text;
      } else if (merged.length > 0 && !merged[merged.length - 1].isSpace) {
        merged[merged.length - 1].text += tok.text;
      } else {
        merged.push({ text: tok.text, isSpace: false });
      }
      continue;
    }

    if (NO_LINE_END_RE.test(tok.text)) {
      pendingPrefix += tok.text;
      continue;
    }

    merged.push({ text: pendingPrefix + tok.text, isSpace: false });
    pendingPrefix = '';
  }

  if (pendingPrefix) {
    merged.push({ text: pendingPrefix, isSpace: false });
  }

  return merged;
}

export function wrapTextParagraphs(
  ctx: Pick<CanvasRenderingContext2D, 'measureText'>,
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

    const tokens = tokenizeForWrap(trimmed);
    let current = '';

    for (const tok of tokens) {
      if (tok.isSpace) {
        if (!current) continue;
        // Tentatively append a single space only when there is room; trailing spaces are trimmed on push
        if (ctx.measureText(`${current} `).width <= maxWidth) {
          current += ' ';
        } else {
          lines.push(current.trimEnd());
          current = '';
        }
        continue;
      }

      const candidate = current + tok.text;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        const flushed = current.trimEnd();
        if (flushed) {
          lines.push(flushed);
          current = '';
        }

        // Handle ultra-long single tokens (e.g., 32-char unbroken string)
        if (ctx.measureText(tok.text).width > maxWidth) {
          let chunk = '';
          for (const ch of tok.text) {
            if (ctx.measureText(chunk + ch).width <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        } else {
          current = tok.text;
        }
      }
    }

    const finalLine = current.trimEnd();
    if (finalLine) lines.push(finalLine);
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

  const locale = data.locale ?? 'en';
  const fonts = getCardFonts(locale);
  const copy = getMessages(locale).shareCardCanvas;
  const meta = getSpiceMeta(locale)[data.spice];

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
  ctx.font = `700 28px ${fonts.mono}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(copy.ejectionNotice, 112, 93);

  // Spice Pill (top right)
  const spiceText = copy.spicePill(data.spice, meta.name);
  ctx.font = `700 22px ${fonts.mono}`;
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
    ctx.font = `500 26px ${fonts.sans}`;
    ctx.fillText(label, labelX, y);

    ctx.fillStyle = '#18181b';
    ctx.font = `${boldValue ? 700 : 500} 26px ${fonts.sans}`;
    ctx.fillText(truncateToWidth(ctx, value, maxHeaderValW), valueX, y);
  };

  drawHeaderRow(copy.toLabel, data.bossName, 222, false);
  drawHeaderRow(copy.fromLabel, data.yourName, 274, false);
  drawHeaderRow(copy.subjectLabel, data.subject, 326, true);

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
    ctx.font = `400 ${fontSize}px ${fonts.sans}`;
    wrappedLines = wrapTextParagraphs(ctx, data.body, bodyMaxW);

    let totalH = 0;
    for (const line of wrappedLines) {
      totalH += line === '' ? blankGap : lineHeight;
    }
    if (bodyStartY + totalH <= bodyMaxY) break;
  }

  ctx.fillStyle = '#18181b';
  ctx.font = `400 ${fontSize}px ${fonts.sans}`;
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
    const stampText = copy.triggerPill(data.culpritLabel);
    ctx.font = `700 22px ${fonts.mono}`;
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
  const footerTelemetry =
    data.wantToQuit24h >= SHARE_CARD_COUNT_MIN
      ? copy.footerCount(data.wantToQuit24h.toLocaleString('en-US'))
      : copy.footerFallback;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8e929b';
  ctx.font = `600 24px ${fonts.mono}`;
  ctx.fillText(footerTelemetry, 64, 1266);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 24px ${fonts.mono}`;
  ctx.fillText(SITE_URL, CARD_W - 64, 1266);
}

export interface RenderedShareCard {
  blob: Blob | null;
  dataUrl: string | null;
}

export function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : null);
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

export async function exportShareCardBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 1);
  });
}

export async function exportShareCardAsset(
  canvas: HTMLCanvasElement,
): Promise<RenderedShareCard | null> {
  const rawBlob = await exportShareCardBlob(canvas);
  const blob = rawBlob
    ? rawBlob.type === 'image/png'
      ? rawBlob
      : new Blob([rawBlob], { type: 'image/png' })
    : null;

  let dataUrl = blob ? await blobToDataUrl(blob) : null;
  if (!dataUrl || !dataUrl.startsWith('data:image/png')) {
    const fallback = canvas.toDataURL('image/png');
    dataUrl = fallback.startsWith('data:image/png') ? fallback : null;
  }

  if (!blob && !dataUrl) return null;
  return { blob, dataUrl };
}

export async function renderShareCardBlob(data: ShareCardData): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  await renderShareCardToCanvas(canvas, data);
  return exportShareCardBlob(canvas);
}

export async function renderShareCardAsset(
  data: ShareCardData,
): Promise<RenderedShareCard | null> {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  await renderShareCardToCanvas(canvas, data);
  return exportShareCardAsset(canvas);
}

export type CardShareOutcome = 'shared' | 'cancelled' | 'copied' | 'downloaded' | 'failed';
export type CardCopyOutcome = 'copied' | 'unsupported' | 'failed';

export function downloadCardBlob(blob: Blob, filename: string): 'downloaded' {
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

export function copyCardBlobToClipboard(blob: Blob): Promise<CardCopyOutcome> {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.clipboard?.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return Promise.resolve('unsupported');
  }

  try {
    // Call clipboard.write synchronously (before any await) to preserve iOS Safari user gesture
    const item = new ClipboardItem({ 'image/png': blob });
    return navigator.clipboard
      .write([item])
      .then(() => 'copied' as const)
      .catch(() => 'failed' as const);
  } catch {
    return Promise.resolve('failed');
  }
}

export async function shareCardBlob(
  blob: Blob,
  options: { filename: string; title: string; text: string },
): Promise<CardShareOutcome> {
  if (typeof navigator !== 'undefined' && typeof File !== 'undefined') {
    const file = new File([blob], options.filename, { type: 'image/png' });
    const nav = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
    };

    if (typeof nav.share === 'function' && typeof nav.canShare === 'function') {
      const fullPayload: ShareData = {
        files: [file],
        title: options.title,
        text: options.text,
      };
      const fileOnlyPayload: ShareData = { files: [file] };

      const payload = nav.canShare(fullPayload)
        ? fullPayload
        : nav.canShare(fileOnlyPayload)
          ? fileOnlyPayload
          : null;

      if (payload) {
        try {
          await nav.share(payload);
          return 'shared';
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return 'cancelled';
          }
          // Some mobile targets reject files + text; retry with files only if applicable
          if (payload === fullPayload && nav.canShare(fileOnlyPayload)) {
            try {
              await nav.share(fileOnlyPayload);
              return 'shared';
            } catch (retryErr) {
              if (retryErr instanceof DOMException && retryErr.name === 'AbortError') {
                return 'cancelled';
              }
            }
          }
        }
      }
    }
  }

  // Fallback when Web Share with files isn't supported: copy to clipboard if available, else download
  const copyResult = await copyCardBlobToClipboard(blob);
  if (copyResult === 'copied') return 'copied';

  return downloadCardBlob(blob, options.filename);
}

export async function shareOrDownloadCard(
  canvas: HTMLCanvasElement,
  spice: SpiceLevel,
  preferNativeShare = true,
  locale: Locale = 'en',
): Promise<CardShareOutcome> {
  const blob = await exportShareCardBlob(canvas);
  if (!blob) return 'failed';

  const filename = `the-quit-button-level-${spice}.png`;
  if (!preferNativeShare) return downloadCardBlob(blob, filename);

  const modalCopy = getMessages(locale).shareCardModal;
  return shareCardBlob(blob, {
    filename,
    title: modalCopy.shareTitle,
    text: modalCopy.shareText(getCanonicalLocaleUrl(locale)),
  });
}

export interface FriendCheckInCardData {
  sessionImpacts: number;
  desksDestroyed: number;
  slamsPerSec: string;
  finishTime?: string;
  smashMode?: boolean;
  culpritLabel: string;
  cardHeadline: string;
  cardFooterNote: string;
  shareText: string;
  locale?: Locale;
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  sizes: number[],
  weight: number,
  fontFamily: string,
): number {
  let chosen = sizes[sizes.length - 1];
  for (const size of sizes) {
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    chosen = size;
    if (ctx.measureText(text).width <= maxWidth) break;
  }
  return chosen;
}

function drawSmashResultCard(
  ctx: CanvasRenderingContext2D,
  data: FriendCheckInCardData,
): void {
  const locale = data.locale ?? 'en';
  const fonts = getCardFonts(locale);
  const copy = getMessages(locale).shareCardCanvas;

  // 1. Outer Dark Frame (0, 0, 1080, 1350)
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

  const pillText = `${data.sessionImpacts} / ${data.sessionImpacts}`;
  ctx.font = `700 22px ${fonts.mono}`;
  const pillW = ctx.measureText(pillText).width + 44;
  const pillH = 48;
  const pillX = CARD_W - 64 - pillW;
  const pillY = 68;

  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 28px ${fonts.mono}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(truncateToWidth(ctx, copy.smashHeader(data.sessionImpacts), pillX - 136), 112, 93);

  ctx.fillStyle = 'rgba(255, 59, 31, 0.14)';
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 12);
  ctx.fill();
  ctx.strokeStyle = '#ff3b1f';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ff3b1f';
  ctx.font = `700 22px ${fonts.mono}`;
  ctx.textAlign = 'center';
  ctx.fillText(pillText, pillX + pillW / 2, pillY + pillH / 2 + 1);

  // 3. Inner Editorial Result Card (64, 158, 952, 1024, r=22)
  const cardX = 64;
  const cardY = 158;
  const cardW = 952;
  const cardH = 1024;
  const headerH = 124;

  ctx.fillStyle = '#fafafa';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.fill();

  ctx.fillStyle = '#f4f4f5';
  drawTopRoundedRect(ctx, cardX, cardY, cardW, headerH, 22);
  ctx.fill();

  ctx.fillStyle = '#e4e4e7';
  ctx.fillRect(cardX, cardY + headerH, cardW, 2);

  // Complete Stamp inside card header
  const stampText = copy.smashStamp;
  ctx.font = `700 22px ${fonts.mono}`;
  const stampW = ctx.measureText(stampText).width + 36;
  const stampH = 46;
  const stampX = 112;
  const stampY = cardY + (headerH - stampH) / 2;

  ctx.fillStyle = 'rgba(217, 43, 20, 0.10)';
  drawRoundedRect(ctx, stampX, stampY, stampW, stampH, 8);
  ctx.fill();
  ctx.strokeStyle = '#d92b14';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#d92b14';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(stampText, stampX + 18, stampY + stampH / 2 + 1);

  ctx.fillStyle = '#71717a';
  ctx.font = `600 22px ${fonts.mono}`;
  ctx.textAlign = 'right';
  ctx.fillText(
    truncateToWidth(ctx, copy.smashCaseStamp(data.sessionImpacts), cardW - stampW - 120),
    cardX + cardW - 48,
    cardY + headerH / 2 + 1,
  );

  // 4. Two centered hero metric panels: Finishing Time & Overall Click Rate
  const panelX = 112;
  const panelW = cardW - 96;
  const panelH = 304;
  const panelGap = 44;
  const firstPanelY = 398;
  const secondPanelY = firstPanelY + panelH + panelGap;
  const centerX = panelX + panelW / 2;
  const valueMaxW = panelW - 80;

  // Finishing Time Panel
  ctx.fillStyle = 'rgba(217, 43, 20, 0.05)';
  drawRoundedRect(ctx, panelX, firstPanelY, panelW, panelH, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217, 43, 20, 0.30)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#71717a';
  ctx.font = `700 24px ${fonts.mono}`;
  ctx.fillText(copy.smashStatTime, centerX, firstPanelY + 78);

  const finishTimeText = data.finishTime ?? '0.0s';
  const timeFontSize = fitFontSize(
    ctx,
    finishTimeText,
    valueMaxW,
    [144, 128, 112, 96, 80],
    700,
    fonts.mono,
  );
  ctx.font = `700 ${timeFontSize}px ${fonts.mono}`;
  ctx.fillStyle = '#d92b14';
  ctx.fillText(truncateToWidth(ctx, finishTimeText, valueMaxW), centerX, firstPanelY + 190);

  // Overall Click Rate Panel
  ctx.fillStyle = '#f4f4f5';
  drawRoundedRect(ctx, panelX, secondPanelY, panelW, panelH, 20);
  ctx.fill();
  ctx.strokeStyle = '#e4e4e7';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#71717a';
  ctx.font = `700 24px ${fonts.mono}`;
  ctx.fillText(copy.smashStatRate, centerX, secondPanelY + 78);

  const rateText = copy.smashRateValue(data.slamsPerSec);
  const rateFontFamily = CJK_CHAR_RE.test(rateText) ? fonts.sans : fonts.mono;
  const rateFontSize = fitFontSize(
    ctx,
    rateText,
    valueMaxW,
    [116, 100, 88, 76, 64],
    700,
    rateFontFamily,
  );
  ctx.font = `700 ${rateFontSize}px ${rateFontFamily}`;
  ctx.fillStyle = '#18181b';
  ctx.fillText(truncateToWidth(ctx, rateText, valueMaxW), centerX, secondPanelY + 190);

  // 5. Outer Dark Footer Telemetry (y: 1266)
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8e929b';
  ctx.font = `600 24px ${fonts.mono}`;
  ctx.fillText(copy.smashFooter, 64, 1266);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 24px ${fonts.mono}`;
  ctx.fillText(SITE_URL, CARD_W - 64, 1266);
}

export async function renderFriendCheckInCardToCanvas(
  canvas: HTMLCanvasElement,
  data: FriendCheckInCardData,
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

  if (data.smashMode) {
    drawSmashResultCard(ctx, data);
    return;
  }

  const locale = data.locale ?? 'en';
  const fonts = getCardFonts(locale);
  const copy = getMessages(locale).shareCardCanvas;

  // 1. Outer Dark Frame (0, 0, 1080, 1350)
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
  ctx.font = `700 28px ${fonts.mono}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(copy.sosHeader, 112, 93);

  // Slams Pill (top right)
  const pillText = copy.slamsPill(data.sessionImpacts);
  ctx.font = `700 22px ${fonts.mono}`;
  const pillW = ctx.measureText(pillText).width + 44;
  const pillH = 48;
  const pillX = CARD_W - 64 - pillW;
  const pillY = 68;

  ctx.fillStyle = 'rgba(255, 59, 31, 0.14)';
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 12);
  ctx.fill();
  ctx.strokeStyle = '#ff3b1f';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ff3b1f';
  ctx.textAlign = 'center';
  ctx.fillText(pillText, pillX + pillW / 2, pillY + pillH / 2 + 1);

  // 3. Inner Editorial Receipt Card (64, 158, 952, 1024, r=22)
  const cardX = 64;
  const cardY = 158;
  const cardW = 952;
  const cardH = 1024;
  const headerH = 124;

  ctx.fillStyle = '#fafafa';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.fill();

  ctx.fillStyle = '#f4f4f5';
  drawTopRoundedRect(ctx, cardX, cardY, cardW, headerH, 22);
  ctx.fill();

  ctx.fillStyle = '#e4e4e7';
  ctx.fillRect(cardX, cardY + headerH, cardW, 2);

  // Wellness Check Stamp inside card header
  const stampText = copy.wellnessStamp;
  ctx.font = `700 22px ${fonts.mono}`;
  const stampW = ctx.measureText(stampText).width + 36;
  const stampH = 46;
  const stampX = 112;
  const stampY = cardY + (headerH - stampH) / 2;

  ctx.fillStyle = 'rgba(217, 43, 20, 0.10)';
  drawRoundedRect(ctx, stampX, stampY, stampW, stampH, 8);
  ctx.fill();
  ctx.strokeStyle = '#d92b14';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#d92b14';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(stampText, stampX + 18, stampY + stampH / 2 + 1);

  ctx.fillStyle = '#71717a';
  ctx.font = `600 22px ${fonts.mono}`;
  ctx.textAlign = 'right';
  ctx.fillText(copy.caseStamp, cardX + cardW - 48, cardY + headerH / 2 + 1);

  // 4. Big Display Headline (auto-fit to stay balanced within 3 lines when possible)
  const contentX = 112;
  const contentW = cardW - 96;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#13212a';

  const headlineSizes = isChineseLocale(locale) ? [56, 50, 44] : [60, 52, 46];
  let headlineFontSize = headlineSizes[headlineSizes.length - 1];
  let headlineLines: string[] = [];
  for (const size of headlineSizes) {
    ctx.font = `700 ${size}px ${fonts.display}`;
    headlineLines = wrapTextParagraphs(ctx, data.cardHeadline, contentW);
    headlineFontSize = size;
    if (headlineLines.length <= 3) break;
  }

  const lineHeight = Math.round(headlineFontSize * 1.32);
  const renderedLines = headlineLines.slice(0, 4);
  const blockH = renderedLines.length * lineHeight;
  let cursorY =
    cardY + headerH + Math.max(96, Math.round((686 - (cardY + headerH) - blockH) / 2) + headlineFontSize * 0.72);
  for (const line of renderedLines) {
    ctx.fillText(line, contentX, cursorY);
    cursorY += lineHeight;
  }

  // Subtle divider
  const gridTopY = Math.max(cursorY + 18, 686);
  ctx.fillStyle = '#e4e4e7';
  ctx.fillRect(contentX, gridTopY - 28, contentW, 2);

  // 5. 2x2 Damage Receipt Grid
  const gap = 24;
  const cellW = (contentW - gap) / 2;
  const cellH = 144;
  const stats = [
    { label: copy.statSlams, value: `${data.sessionImpacts}x`, accent: true },
    { label: copy.statDesks, value: `${data.desksDestroyed}`, accent: false },
    {
      label: copy.statVelocity,
      value: copy.statVelocityValue(data.slamsPerSec),
      accent: false,
    },
    { label: copy.statTrigger, value: data.culpritLabel, accent: false },
  ];

  stats.forEach((stat, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = contentX + col * (cellW + gap);
    const y = gridTopY + row * (cellH + gap);

    ctx.fillStyle = '#f4f4f5';
    drawRoundedRect(ctx, x, y, cellW, cellH, 14);
    ctx.fill();
    ctx.strokeStyle = '#e4e4e7';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#71717a';
    ctx.font = `700 20px ${fonts.mono}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(stat.label, x + 28, y + 48);

    ctx.fillStyle = stat.accent ? '#d92b14' : '#18181b';
    const hasCjk = CJK_CHAR_RE.test(stat.value);
    const isLongVal = stat.value.length > 14 || (hasCjk && stat.value.length > 6);
    ctx.font = `700 ${isLongVal ? 30 : 42}px ${isLongVal || hasCjk ? fonts.sans : fonts.mono}`;
    ctx.fillText(truncateToWidth(ctx, stat.value, cellW - 56), x + 28, y + 106);
  });

  // 6. Deadpan Footer Note inside card
  const noteY = cardY + cardH - 54;
  ctx.fillStyle = '#52525b';
  ctx.font = `500 26px ${fonts.sans}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(truncateToWidth(ctx, data.cardFooterNote, contentW), contentX, noteY);

  // 7. Outer Dark Footer Telemetry (y: 1266)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8e929b';
  ctx.font = `600 24px ${fonts.mono}`;
  ctx.fillText(copy.sosFooter, 64, 1266);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 24px ${fonts.mono}`;
  ctx.fillText(SITE_URL, CARD_W - 64, 1266);
}

export async function renderFriendCheckInCardBlob(
  data: FriendCheckInCardData,
): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  await renderFriendCheckInCardToCanvas(canvas, data);
  return exportShareCardBlob(canvas);
}

export async function renderFriendCheckInCardAsset(
  data: FriendCheckInCardData,
): Promise<RenderedShareCard | null> {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  await renderFriendCheckInCardToCanvas(canvas, data);
  return exportShareCardAsset(canvas);
}

export async function shareOrDownloadFriendCard(
  canvas: HTMLCanvasElement,
  data: FriendCheckInCardData,
  preferNativeShare = true,
): Promise<CardShareOutcome> {
  const blob = await exportShareCardBlob(canvas);
  if (!blob) return 'failed';

  const filename = data.smashMode
    ? `the-quit-button-smash-${data.sessionImpacts}.png`
    : `the-quit-button-sos-${data.sessionImpacts}x.png`;
  if (!preferNativeShare) return downloadCardBlob(blob, filename);

  const copy = getMessages(data.locale ?? 'en').shareCardCanvas;
  return shareCardBlob(blob, {
    filename,
    title: data.smashMode ? copy.smashShareTitle : copy.friendShareTitle,
    text: data.shareText,
  });
}

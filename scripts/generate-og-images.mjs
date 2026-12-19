#!/usr/bin/env node
/**
 * Generates localized 1200x630 Open Graph / Twitter Card PNG images
 * featuring the physical Quit Button hardware with its acrylic safety lid open.
 *
 * Usage: node scripts/generate-og-images.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  'google-chrome',
  'chromium',
].filter(Boolean);

function findChrome() {
  for (const candidate of CHROME_CANDIDATES) {
    try {
      execFileSync(candidate, ['--version'], { stdio: 'ignore' });
      return candidate;
    } catch {
      // try next candidate
    }
  }
  throw new Error('Could not find Chrome/Chromium binary. Set CHROME_PATH and retry.');
}

const LOCALE_CARDS = [
  {
    file: 'og-en.png',
    lang: 'en',
    urlLabel: 'iquit.click/en/',
    topMeta: 'ZERO SIGN-UP · ZERO PII · 4:47 PM',
    statusLabel: 'ARMED · READY TO EJECT',
    titleHtml: 'The <em>Quit</em> Button',
    subtitle:
      'Real-time solidarity for anyone staring at 4:47 PM — plus 36 instant resignation drafts from HR-Safe to Unhinged.',
    guardTop: 'GUARD',
    guardLift: '▲ OPEN',
    titleSizePx: 66,
    subtitleSizePx: 23,
    spicePills: [
      { label: 'L1 · HR-Safe', color: '#38bdf8' },
      { label: 'L2 · Ice Cold', color: '#67e8f9' },
      { label: 'L3 · Passive', color: '#f59e0b' },
      { label: 'L4 · Unhinged', color: '#ff3b30' },
    ],
  },
  {
    file: 'og-zh-tw.png',
    lang: 'zh-Hant-TW',
    urlLabel: 'iquit.click/zh-tw/',
    topMeta: '免註冊 · 零個資 · 下午 4:47',
    statusLabel: '已解除鎖定 · 隨時提離職',
    titleHtml: '<em>離職</em>按鈕',
    subtitle:
      '全球即時職場共鳴＋36 種一鍵離職信草稿，從「人資安全」到「徹底失控」一次備妥。',
    guardTop: '護蓋',
    guardLift: '▲ 已掀開',
    titleSizePx: 84,
    subtitleSizePx: 24,
    spicePills: [
      { label: 'L1 · 人資安全', color: '#38bdf8' },
      { label: 'L2 · 極度冷漠', color: '#67e8f9' },
      { label: 'L3 · 陰陽怪氣', color: '#f59e0b' },
      { label: 'L4 · 徹底失控', color: '#ff3b30' },
    ],
  },
  {
    file: 'og-zh-hk.png',
    lang: 'zh-Hant-HK',
    urlLabel: 'iquit.click/zh-hk/',
    topMeta: '免登記 · 零個人資料 · 下晝 4:47',
    statusLabel: '已解鎖 · 隨時劈炮',
    titleHtml: '一鍵<em>辭職</em>',
    subtitle:
      '打工仔即時圍爐＋36 款廣東話辭職信草稿，由「HR 過關」到「爆煲劈炮」即撳即用。',
    guardTop: '安全蓋',
    guardLift: '▲ 已揭開',
    titleSizePx: 84,
    subtitleSizePx: 24,
    spicePills: [
      { label: 'L1 · HR過關', color: '#38bdf8' },
      { label: 'L2 · 冷面唔撈', color: '#67e8f9' },
      { label: 'L3 · 客氣串嘴', color: '#f59e0b' },
      { label: 'L4 · 爆煲劈炮', color: '#ff3b30' },
    ],
  },
];

function buildCardHtml(card) {
  const isHk = card.lang === 'zh-Hant-HK';
  const displayFont = isHk
    ? 'Georgia, "Iowan Old Style", "PingFang HK", "Noto Sans HK", "PingFang TC", serif'
    : 'Georgia, "Iowan Old Style", "PingFang TC", "PingFang HK", "Noto Serif TC", serif';
  const bodyFont = isHk
    ? '-apple-system, BlinkMacSystemFont, "PingFang HK", "Noto Sans HK", "PingFang TC", sans-serif'
    : '-apple-system, BlinkMacSystemFont, "PingFang TC", "PingFang HK", "Noto Sans TC", sans-serif';
  const monoFont = isHk
    ? 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "PingFang HK", "PingFang TC", monospace'
    : 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "PingFang TC", "PingFang HK", monospace';

  const pillsHtml = card.spicePills
    .map(
      (pill) => `
      <span class="spice-pill" style="border-color: ${pill.color}55; background: ${pill.color}16; color: ${pill.color};">
        <span class="spice-dot" style="background: ${pill.color};"></span>
        ${pill.label}
      </span>`,
    )
    .join('');

  return `<!doctype html>
<html lang="${card.lang}">
<head>
  <meta charset="UTF-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 1200px;
      height: 630px;
      overflow: hidden;
      background: #0d1316;
      color: #e1e9e6;
      font-family: ${bodyFont};
      -webkit-font-smoothing: antialiased;
    }

    .canvas {
      position: relative;
      width: 1200px;
      height: 630px;
      background:
        radial-gradient(circle at 77% 60%, rgba(255, 59, 31, 0.24) 0%, rgba(255, 59, 31, 0.08) 28%, transparent 58%),
        radial-gradient(circle at 18% 20%, rgba(76, 192, 175, 0.07) 0%, transparent 45%),
        linear-gradient(180deg, #10191e 0%, #0b1115 100%);
      display: flex;
      flex-direction: column;
      border: 1px solid #263439;
    }

    /* Subtle editorial hairline utility bar */
    .topbar {
      height: 58px;
      padding: 0 54px;
      border-bottom: 1px solid #1c272b;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-family: ${monoFont};
      font-size: 14px;
      letter-spacing: 0.12em;
      color: #7e8e8a;
    }

    .topbar-left {
      display: flex;
      align-items: center;
      gap: 10px;
      color: #a3b2af;
      font-weight: 600;
    }

    .live-dot {
      width: 8px;
      height: 8px;
      border-radius: 9999px;
      background: #ff3b1f;
      box-shadow: 0 0 10px #ff3b1f;
    }

    /* Main 2-column editorial + overhead desk stage */
    .body-grid {
      flex: 1;
      display: grid;
      grid-template-columns: 1.24fr 0.92fr;
      padding: 36px 54px 44px;
      gap: 32px;
      align-items: center;
    }

    .copy-col {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .armed-pill {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      align-self: flex-start;
      padding: 8px 16px;
      border-radius: 9999px;
      background: rgba(255, 59, 31, 0.14);
      border: 1px solid rgba(255, 59, 31, 0.42);
      font-family: ${monoFont};
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.12em;
      color: #ff5b42;
    }

    .armed-pill-dot {
      width: 9px;
      height: 9px;
      border-radius: 9999px;
      background: #ff3b1f;
      box-shadow: 0 0 12px #ff3b1f;
    }

    h1 {
      font-family: ${displayFont};
      font-size: ${card.titleSizePx}px;
      font-weight: 700;
      line-height: 1.06;
      letter-spacing: -0.02em;
      color: #e1e9e6;
    }

    h1 em {
      font-style: italic;
      color: #ff3b1f;
      font-weight: 700;
    }

    .subtitle {
      font-size: ${card.subtitleSizePx}px;
      line-height: 1.55;
      color: #a3b2af;
      max-width: 600px;
    }

    .spice-row {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 6px;
    }

    .spice-pill {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 7px 13px;
      border-radius: 8px;
      border: 1px solid;
      font-family: ${monoFont};
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 0.04em;
    }

    .spice-dot {
      width: 7px;
      height: 7px;
      border-radius: 9999px;
    }

    /* Right column: Desk mat + Quit Button with flipped-open acrylic safety lid */
    .stage-col {
      position: relative;
      height: 492px;
      border-radius: 26px;
      background:
        radial-gradient(circle at 50% 62%, rgba(255, 59, 31, 0.24) 0%, rgba(255, 59, 31, 0.04) 55%, transparent 78%),
        linear-gradient(160deg, #162128 0%, #10181d 100%);
      border: 1.5px solid #2d404b;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.06),
        0 24px 48px -14px rgba(0, 0, 0, 0.78);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }

    /* Stitched desk-mat inner outline */
    .desk-mat-stitch {
      position: absolute;
      inset: 14px;
      border-radius: 18px;
      border: 1.5px dashed #283a44;
      pointer-events: none;
    }

    /* Subtle keyboard corner hint in top-left of desk mat */
    .kb-hint {
      position: absolute;
      left: -34px;
      bottom: 24px;
      width: 118px;
      height: 158px;
      border-radius: 12px;
      background: #131c22;
      border: 1.5px solid #2c3e47;
      padding: 10px;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
      opacity: 0.55;
    }

    .keycap {
      border-radius: 4px;
      background: linear-gradient(180deg, #344752, #283740);
      border: 1px solid #3f5561;
    }

    /* Hardware assembly positioned cleanly with open acrylic lid above */
    .hardware-assembly {
      position: relative;
      margin-top: 126px;
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    /* Flipped-open 3D frosted acrylic safety guard above the hinge */
    .open-lid-stage {
      position: absolute;
      bottom: calc(100% - 8px);
      left: 50%;
      transform: translateX(-50%);
      width: 248px;
      height: 152px;
      perspective: 680px;
      z-index: 30;
    }

    .acrylic-lid-open {
      width: 100%;
      height: 100%;
      border-radius: 24px 24px 12px 12px;
      transform-origin: bottom center;
      transform: rotateX(38deg);
      background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.28) 0%,
        rgba(220, 238, 245, 0.11) 42%,
        rgba(255, 255, 255, 0.05) 75%,
        rgba(255, 100, 72, 0.14) 100%
      );
      border: 2px solid rgba(255, 255, 255, 0.42);
      border-bottom: 3px solid rgba(255, 255, 255, 0.52);
      box-shadow:
        inset 0 2px 0 rgba(255, 255, 255, 0.58),
        inset 0 -10px 22px rgba(255, 59, 31, 0.16),
        0 -12px 26px rgba(0, 0, 0, 0.35),
        0 10px 18px rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(4px);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: 14px 16px 18px;
      position: relative;
      overflow: hidden;
    }

    /* Diagonal glass specular reflection */
    .acrylic-lid-open::after {
      content: "";
      position: absolute;
      inset: 0;
      background: linear-gradient(
        125deg,
        rgba(255, 255, 255, 0.24) 0%,
        rgba(255, 255, 255, 0.06) 32%,
        transparent 33%,
        transparent 62%,
        rgba(255, 255, 255, 0.08) 63%,
        transparent 80%
      );
      pointer-events: none;
    }

    .lid-badge {
      position: relative;
      z-index: 2;
      font-family: ${monoFont};
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      padding: 4px 10px;
      border-radius: 6px;
      background: rgba(7, 9, 11, 0.52);
      color: rgba(255, 255, 255, 0.9);
      border: 1px solid rgba(255, 255, 255, 0.24);
    }

    .lid-badge-bottom {
      font-size: 12px;
      background: rgba(7, 9, 11, 0.42);
      color: rgba(255, 255, 255, 0.78);
    }

    /* Metallic hinge bar joining open cover to housing */
    .hinge-bar {
      position: absolute;
      top: -10px;
      left: 50%;
      transform: translateX(-50%);
      width: 112px;
      height: 16px;
      border-radius: 5px;
      background: linear-gradient(180deg, #747d8e 0%, #3d434f 52%, #1e222a 100%);
      border: 1.5px solid #0e1014;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.35),
        0 4px 8px rgba(0, 0, 0, 0.65);
      z-index: 35;
    }

    /* Matte graphite armed button housing (.desk-button-housing.is-armed) */
    .desk-button-housing {
      position: relative;
      width: 248px;
      height: 248px;
      padding: 18px;
      border-radius: 38px;
      background: linear-gradient(165deg, #272d34 0%, #121518 48%, #0b0d0f 100%);
      border: 2px solid rgba(255, 69, 38, 0.72);
      box-shadow:
        inset 0 1.5px 0 rgba(255, 255, 255, 0.18),
        inset 0 -6px 14px rgba(0, 0, 0, 0.72),
        0 9px 0 #1b0c09,
        0 0 58px -2px rgba(255, 59, 31, 0.46),
        0 26px 42px -4px rgba(0, 0, 0, 0.82);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 20;
    }

    /* Subtle corner screw rivets */
    .rivet {
      position: absolute;
      width: 8px;
      height: 8px;
      border-radius: 9999px;
      background: radial-gradient(circle at 35% 35%, #48525d, #191d22);
      border: 1px solid rgba(0, 0, 0, 0.75);
      box-shadow: 0 1px 0 rgba(255, 255, 255, 0.12);
    }
    .rivet.tl { top: 15px; left: 15px; }
    .rivet.tr { top: 15px; right: 15px; }
    .rivet.bl { bottom: 15px; left: 15px; }
    .rivet.br { bottom: 15px; right: 15px; }

    /* Recessed dark circular socket */
    .button-socket {
      width: 204px;
      height: 204px;
      border-radius: 9999px;
      background: #07090b;
      box-shadow:
        inset 0 10px 26px rgba(0, 0, 0, 0.96),
        0 1.5px 0 rgba(255, 255, 255, 0.1);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    /* Vermilion glowing armed button dome (.abort-button-c.is-armed) */
    .abort-button {
      position: relative;
      width: 174px;
      height: 174px;
      border-radius: 9999px;
      background: radial-gradient(circle at 38% 28%, #ff5233 0%, #f02c11 52%, #b81d08 86%);
      border: 2.5px solid rgba(72, 10, 4, 0.85);
      box-shadow:
        inset 0 5px 11px rgba(255, 255, 255, 0.46),
        inset 0 -10px 18px rgba(0, 0, 0, 0.45),
        0 9px 0 #661307,
        0 0 46px rgba(255, 59, 31, 0.62),
        0 18px 34px rgba(0, 0, 0, 0.78);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }

    .dome-gloss {
      position: absolute;
      inset: 0;
      border-radius: 9999px;
      background: radial-gradient(
        ellipse 68% 42% at 38% 23%,
        rgba(255, 255, 255, 0.45) 0%,
        rgba(255, 255, 255, 0.09) 58%,
        transparent 82%
      );
    }

    .btn-label-main {
      position: relative;
      z-index: 2;
      font-family: ${monoFont};
      font-size: 38px;
      font-weight: 900;
      letter-spacing: 0.16em;
      padding-left: 0.16em;
      color: #ffffff;
      text-shadow: 0 2px 4px rgba(0, 0, 0, 0.32);
      line-height: 1;
    }

    .btn-label-sub {
      position: relative;
      z-index: 2;
      font-family: ${monoFont};
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 0.24em;
      padding-left: 0.24em;
      color: rgba(255, 255, 255, 0.88);
      margin-top: 6px;
    }
  </style>
</head>
<body>
  <div class="canvas">
    <div class="topbar">
      <div class="topbar-left">
        <span class="live-dot"></span>
        <span>${card.urlLabel}</span>
      </div>
      <div>${card.topMeta}</div>
    </div>

    <div class="body-grid">
      <div class="copy-col">
        <div class="armed-pill">
          <span class="armed-pill-dot"></span>
          <span>${card.statusLabel}</span>
        </div>
        <h1>${card.titleHtml}</h1>
        <p class="subtitle">${card.subtitle}</p>
        <div class="spice-row">${pillsHtml}</div>
      </div>

      <div class="stage-col">
        <div class="desk-mat-stitch"></div>
        <div class="kb-hint">
          <div class="keycap"></div><div class="keycap"></div><div class="keycap"></div>
          <div class="keycap"></div><div class="keycap"></div><div class="keycap"></div>
          <div class="keycap"></div><div class="keycap"></div><div class="keycap"></div>
          <div class="keycap"></div><div class="keycap"></div><div class="keycap"></div>
        </div>

        <div class="hardware-assembly">
          <div class="open-lid-stage">
            <div class="acrylic-lid-open">
              <span class="lid-badge">${card.guardLift}</span>
              <span class="lid-badge lid-badge-bottom">${card.guardTop}</span>
            </div>
          </div>

          <div class="hinge-bar"></div>

          <div class="desk-button-housing">
            <span class="rivet tl"></span>
            <span class="rivet tr"></span>
            <span class="rivet bl"></span>
            <span class="rivet br"></span>

            <div class="button-socket">
              <div class="abort-button">
                <div class="dome-gloss"></div>
                <span class="btn-label-main">QUIT</span>
                <span class="btn-label-sub">EJECT</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

const chrome = findChrome();
const workDir = mkdtempSync(join(tmpdir(), 'quit-button-og-'));
const publicDir = resolve(process.cwd(), 'public');

try {
  for (const card of LOCALE_CARDS) {
    const htmlPath = join(workDir, `${card.lang}.html`);
    const outPath = join(publicDir, card.file);
    writeFileSync(htmlPath, buildCardHtml(card), 'utf8');

    execFileSync(
      chrome,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--window-size=1200,630',
        '--default-background-color=0d1316',
        `--screenshot=${outPath}`,
        pathToFileURL(htmlPath).toString(),
      ],
      { stdio: 'pipe' },
    );

    console.log(`Generated ${outPath}`);
  }
} finally {
  rmSync(workDir, { recursive: true, force: true });
}

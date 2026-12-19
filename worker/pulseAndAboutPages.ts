import {
  API_STATE_EDGE_CACHE_SECONDS,
  PRESENCE_THRESHOLD,
  ROLLING_WINDOW_BUCKETS,
  SITE_URL,
} from '../src/config';
import { SPICE_LEVEL_TO_SLUG } from '../src/data/templateCatalog';
import { LOCALE_META, type Locale, getLocalePath } from '../src/i18n/locale';
import { localizeLocation } from '../src/i18n/locations';
import {
  type InitStatePayload,
  SPECIFIC_CULPRITS,
  type SignalMilestone,
} from '../src/types/protocol';
import {
  type FaqEntry,
  LOCALE_SEO_GEO_CONTENT,
  escapeHtml,
  getWorkerCulpritLabel,
} from './seoGeo';
import { buildCanonicalSubpageUrl, renderSsrDocument } from './ssrShell';

function formatCount(value: number, locale: Locale): string {
  const intlLocale = locale === 'zh-TW' ? 'zh-TW' : locale === 'zh-HK' ? 'zh-HK' : 'en-US';
  return new Intl.NumberFormat(intlLocale).format(Math.max(0, Math.floor(value)));
}

function formatRelativeTime(tsMs: number, nowMs: number, locale: Locale): string {
  const diffSec = Math.max(0, Math.floor((nowMs - tsMs) / 1000));
  if (diffSec < 45) {
    return locale === 'zh-HK' ? '啱啱' : locale === 'zh-TW' ? '剛剛' : 'Just now';
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return locale === 'zh-HK'
      ? `${diffMin} 分鐘前`
      : locale === 'zh-TW'
        ? `${diffMin} 分鐘前`
        : `${diffMin}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return locale === 'zh-HK'
      ? `${diffHr} 個鐘前`
      : locale === 'zh-TW'
        ? `${diffHr} 小時前`
        : `${diffHr}h ago`;
  }
  const diffDay = Math.floor(diffHr / 24);
  return locale === 'zh-HK'
    ? `${diffDay} 日前`
    : locale === 'zh-TW'
      ? `${diffDay} 天前`
      : `${diffDay}d ago`;
}

function formatMilestone(milestone: SignalMilestone | null | undefined, locale: Locale): string | null {
  if (!milestone) return null;
  if (locale === 'zh-TW') {
    if (milestone === 'button-resigned-300') return '把按鈕拍到離職 (300×)';
    if (milestone === 'rage-pressed-100') return '狂拍 100 下';
    if (milestone === 'button-broken') return '拍爆按鈕 (40×)';
    return '把桌子拍碎了';
  }
  if (locale === 'zh-HK') {
    if (milestone === 'button-resigned-300') return '撳到粒掣都辭職 (300×)';
    if (milestone === 'rage-pressed-100') return '狂撳 100 下';
    if (milestone === 'button-broken') return '撳爆粒掣 (40×)';
    return '拍爛張寫字枱';
  }
  if (milestone === 'button-resigned-300') return 'Made the button quit (300×)';
  if (milestone === 'rage-pressed-100') return 'Rage-pressed 100×';
  if (milestone === 'button-broken') return 'Broke the button (40×)';
  return 'Shattered the desk';
}

interface PulseCopy {
  title: string;
  description: string;
  eyebrow: string;
  heading: string;
  lede: string;
  updatedLabel: string;
  kpi24hLabel: string;
  kpi24hSub: string;
  kpi24hCold: string;
  kpiAllTimeLabel: string;
  kpiAllTimeSub: string;
  kpiPresenceLabel: string;
  kpiPresenceLive: (count: string) => string;
  kpiPresenceQuiet: string;
  kpiPresenceLastSignal: (rel: string) => string;
  kpiPresenceMaskNote: string;
  culpritsHeading: string;
  culpritsSub: (tagged: string) => string;
  culpritsEmpty: string;
  culpritsActionTemplates: string;
  culpritsActionDraft: string;
  dispatchesHeading: string;
  dispatchesEmpty: string;
  dispatchHitButton: string;
  methodologyHeading: string;
  methodologyIntro: string;
  methodologyPoints: readonly string[];
  apiLabel: string;
  ctaButton: string;
  ctaTemplates: string;
  datasetName: string;
  datasetDesc: string;
}

const PULSE_COPY: Record<Locale, PulseCopy> = {
  en: {
    title: 'Live Workplace Quit Pulse (24h Data) — The Quit Button',
    description:
      'Real-time anonymous workplace quit signals from The Quit Button: rolling 24-hour quit intent count, all-time button presses, and ranked top workplace triggers with transparent methodology.',
    eyebrow: 'LIVE ANONYMOUS TELEMETRY',
    heading: 'Live Workplace Quit Pulse',
    lede: 'Real-time anonymous aggregate telemetry from people pressing The Quit Button right now — zero accounts, zero PII, and zero fabricated numbers.',
    updatedLabel: 'Snapshot updated',
    kpi24hLabel: 'Want to quit (Last 24h)',
    kpi24hSub: 'Unique anonymous solidarity signals across the rolling 24-hour window.',
    kpi24hCold: 'No presses logged in the last 24h yet — counters reflect real presses only.',
    kpiAllTimeLabel: 'Total presses all time',
    kpiAllTimeSub: 'Cumulative accepted button impacts persisted since launch.',
    kpiPresenceLabel: 'Active right now',
    kpiPresenceLive: (count) => `${count} connected live`,
    kpiPresenceQuiet: 'Quiet desk',
    kpiPresenceLastSignal: (rel) => `Last signal ${rel}`,
    kpiPresenceMaskNote: `Live socket counts below ${PRESENCE_THRESHOLD} are masked for privacy.`,
    culpritsHeading: 'Top workplace triggers (Last 24h)',
    culpritsSub: (tagged) =>
      `${tagged} tagged anonymous signals in the past 24 hours. Explore matching resignation templates for each trigger.`,
    culpritsEmpty:
      'No specific workplace triggers have been tagged in the last 24 hours yet. Browse templates for all 8 tracked triggers below:',
    culpritsActionTemplates: 'View 4 templates',
    culpritsActionDraft: 'Open in draft builder',
    dispatchesHeading: 'Recent anonymous city-level signals',
    dispatchesEmpty: 'No recent signals recorded yet — press the button to send the first anonymous dispatch.',
    dispatchHitButton: 'Pressed the quit button',
    methodologyHeading: 'Methodology & data integrity',
    methodologyIntro:
      'These statistics are served directly from a single Cloudflare Durable Object (QuitHubDO) designed for verifiable, privacy-preserving workplace sentiment telemetry:',
    methodologyPoints: [
      `Rolling 24-hour window: stored across ${ROLLING_WINDOW_BUCKETS} five-minute SQLite buckets and pruned automatically after 25 hours.`,
      'Zero fake numbers: counters start at 0 and only increment from real accepted button presses. No simulated bots or seeded traffic.',
      `Privacy-first rate limiting: abuse protection uses a SHA-256 hash with an ephemeral RAM-only salt; raw IP addresses and personal form fields are never stored.`,
      `Presence masking: live connected user counts are hidden whenever fewer than ${PRESENCE_THRESHOLD} WebSocket sessions are active.`,
      `Open live JSON feed: edge-cached (${API_STATE_EDGE_CACHE_SECONDS}s) anonymous snapshot available at https://${SITE_URL}/api/state.`,
    ],
    apiLabel: 'Inspect raw live JSON (/api/state)',
    ctaButton: 'Slam The Quit Button →',
    ctaTemplates: 'Browse 36 resignation templates',
    datasetName: 'The Quit Button — Live Anonymous Workplace Quit Pulse',
    datasetDesc:
      'Real-time anonymous rolling 24-hour count of workplace quit-intent signals, cumulative button presses, and ranked workplace triggers collected via iquit.click.',
  },
  'zh-TW': {
    title: '即時職場離職脈動（24 小時匿名統計）— 離職按鈕',
    description:
      '離職按鈕即時匿名職場統計：過去 24 小時想離職人數、累積拍下總次數、熱門職場導火線排行與公開透明的統計方法說明。免註冊、零個資、不造假數字。',
    eyebrow: '即時匿名職場數據',
    heading: '即時職場離職脈動',
    lede: '來自全球上班族拍下「離職按鈕」的即時匿名彙整數據——免註冊、零個資，且絕不使用任何灌水假數字。',
    updatedLabel: '快照更新時間',
    kpi24hLabel: '過去 24 小時想離職人數',
    kpi24hSub: '滾動 24 小時視窗內的真實匿名共鳴訊號數。',
    kpi24hCold: '過去 24 小時尚未收到拍下紀錄——數據完全呈現真實紀錄。',
    kpiAllTimeLabel: '累積拍下總次數',
    kpiAllTimeSub: '上線以來經系統紀錄的累計按壓總數。',
    kpiPresenceLabel: '此刻線上狀態',
    kpiPresenceLive: (count) => `${count} 人正在線上`,
    kpiPresenceQuiet: '辦公室暫時平靜',
    kpiPresenceLastSignal: (rel) => `最近一筆訊號：${rel}`,
    kpiPresenceMaskNote: `為保護隱私，即時在線連線數低於 ${PRESENCE_THRESHOLD} 人時自動隱藏。`,
    culpritsHeading: '近 24 小時熱門離職導火線排行',
    culpritsSub: (tagged) => `過去 24 小時共有 ${tagged} 筆標記原因的匿名訊號，點擊可直接查看對應離職信範本。`,
    culpritsEmpty: '過去 24 小時尚未有標記導火線的訊號。以下為系統追蹤的 8 種常見職場導火線與對應離職信範本：',
    culpritsActionTemplates: '看 4 種語氣範本',
    culpritsActionDraft: '直接套用編輯',
    dispatchesHeading: '近期匿名城市級即時訊號',
    dispatchesEmpty: '目前尚無近期訊號——回到主頁拍下離職按鈕送出第一筆匿名共鳴。',
    dispatchHitButton: '拍下了離職按鈕',
    methodologyHeading: '統計方法與資料透明原則',
    methodologyIntro:
      '本頁所有即時數據皆直接讀取單一 Cloudflare Durable Object（QuitHubDO），以兼顧即時性、可驗證性與零個資原則：',
    methodologyPoints: [
      `滾動 24 小時視窗：以 ${ROLLING_WINDOW_BUCKETS} 個 5 分鐘 SQLite 時間桶累計，超過 25 小時自動清除。`,
      '零假數字原則：所有計數皆從 0 起算，僅由真實拍下事件累計，絕無模擬機器人或預先灌水數據。',
      '隱私優先的防灌水機制：頻率限制僅以駐留記憶體的臨時隨機鹽值對 IP 做 SHA-256 雜湊，絕不永久儲存原始 IP 或信件姓名欄位。',
      `在線人數遮罩：當同時連線 WebSocket 少於 ${PRESENCE_THRESHOLD} 個時，隱藏精確在線人數。`,
      `公開即時 JSON 端點：透過邊緣快取（${API_STATE_EDGE_CACHE_SECONDS} 秒）於 https://${SITE_URL}/api/state 提供匿名彙整資料。`,
    ],
    apiLabel: '查看公開即時 JSON（/api/state）',
    ctaButton: '回去拍下離職按鈕 →',
    ctaTemplates: '瀏覽 36 款繁中離職信範本',
    datasetName: '離職按鈕 — 即時匿名職場離職脈動數據',
    datasetDesc: '來自 iquit.click 的即時匿名 24 小時想離職人數、累積拍下次數與熱門職場導火線統計資料。',
  },
  'zh-HK': {
    title: '即時打工仔爆煲數據（過去 24 小時匿名統計）— 一鍵辭職',
    description:
      '「一鍵辭職」即時匿名圍爐統計：過去 24 小時想唔撈人數、歷來總撳掣次數、熱門爆煲導火線排行同公開透明嘅統計方法。免登記、零個人資料、絕不造假。',
    eyebrow: '即時匿名圍爐數據',
    heading: '即時打工仔爆煲數據',
    lede: '來自全球打工仔撳「一鍵辭職」嘅即時匿名彙整數據——免登記、零個人資料，兼絕對唔會有任何灌水假數字。',
    updatedLabel: '數據更新時間',
    kpi24hLabel: '過去 24 小時想唔撈人數',
    kpi24hSub: '滾動 24 小時內收到嘅真實匿名圍爐訊號。',
    kpi24hCold: '過去 24 小時暫未有撳掣紀錄——全部數字只反映真實撳掣。',
    kpiAllTimeLabel: '歷來總撳掣次數',
    kpiAllTimeSub: '上線以嚟系統記錄到嘅累計撳掣總數。',
    kpiPresenceLabel: '呢刻線上狀態',
    kpiPresenceLive: (count) => `${count} 人而家在線`,
    kpiPresenceQuiet: '寫字樓暫時風平浪靜',
    kpiPresenceLastSignal: (rel) => `對上一筆訊號：${rel}`,
    kpiPresenceMaskNote: `為咗保障私隱，實時連線少過 ${PRESENCE_THRESHOLD} 人時會自動隱藏人數。`,
    culpritsHeading: '近 24 小時熱門爆煲原因排行',
    culpritsSub: (tagged) => `過去 24 小時有 ${tagged} 筆揀咗導火線嘅匿名訊號，撳入去可以直接睇對應廣東話辭職信範本。`,
    culpritsEmpty: '過去 24 小時暫時未有落 tag 嘅爆煲原因。下面係系統追蹤嘅 8 大職場爆煲導火線同對應辭職信範本：',
    culpritsActionTemplates: '睇 4 級火爆範本',
    culpritsActionDraft: '即刻套用修改',
    dispatchesHeading: '近期匿名城市級即時訊號',
    dispatchesEmpty: '暫時未有近期訊號——返主頁揭蓋撳掣做今日第一個。',
    dispatchHitButton: '撳咗一鍵辭職',
    methodologyHeading: '統計方法與資料透明原則',
    methodologyIntro:
      '呢頁所有實時統計都直接由單一 Cloudflare Durable Object（QuitHubDO）提供，確保數據真實透明又零個人資料：',
    methodologyPoints: [
      `滾動 24 小時視窗：用 ${ROLLING_WINDOW_BUCKETS} 個 5 分鐘 SQLite 時間桶計算，超過 25 小時自動清理。`,
      '零假數字原則：所有數字由 0 計起，只計真實撳掣事件，完全冇模擬機械人或者造數。',
      '私隱優先防洗版：頻率限制只用 RAM 內臨時隨機鹽值做 SHA-256 雜湊，絕唔永久保存原始 IP 或你填嘅姓名資料。',
      `在線人數保護：同時連線少於 ${PRESENCE_THRESHOLD} 個 WebSocket 時唔顯示準確在線人數。`,
      `公開即時 JSON 端點：經邊緣快取（${API_STATE_EDGE_CACHE_SECONDS} 秒）喺 https://${SITE_URL}/api/state 提供匿名統計。`,
    ],
    apiLabel: '睇公開即時 JSON（/api/state）',
    ctaButton: '返去撳爆一鍵辭職 →',
    ctaTemplates: '睇晒 36 款廣東話辭職信範本',
    datasetName: '一鍵辭職 — 即時匿名打工仔爆煲數據',
    datasetDesc: '來自 iquit.click 嘅即時匿名 24 小時想唔撈人數、總撳掣次數同熱門爆煲導火線排行。',
  },
};

export function renderPulsePage(
  locale: Locale,
  state: InitStatePayload,
  generatedAtMs: number,
): string {
  const copy = PULSE_COPY[locale];
  const content = LOCALE_SEO_GEO_CONTENT[locale];
  const base = getLocalePath(locale);
  const canonicalUrl = buildCanonicalSubpageUrl(locale, 'pulse/');
  const homeUrl = buildCanonicalSubpageUrl(locale, '');
  const isoTimestamp = new Date(generatedAtMs).toISOString();
  const displayUtc = `${isoTimestamp.slice(0, 16).replace('T', ' ')} UTC`;

  const want24h = Math.max(0, Math.floor(state.wantToQuit24h ?? 0));
  const allTime = Math.max(want24h, Math.floor(state.allTimePresses ?? 0));
  const activeUsers =
    typeof state.activeUsers === 'number' && state.activeUsers >= PRESENCE_THRESHOLD
      ? state.activeUsers
      : null;

  const topCulprits = state.topCulprits ?? [];
  const totalTagged = topCulprits.reduce((sum, item) => sum + item.count, 0);

  const presenceValueHtml = activeUsers !== null
    ? `<div class="kpi-val">${escapeHtml(formatCount(activeUsers, locale))}</div><p class="kpi-sub">${escapeHtml(copy.kpiPresenceLive(formatCount(activeUsers, locale)))}</p>`
    : state.lastSignalAt
      ? `<div class="kpi-val" style="font-size:clamp(20px,4vw,26px);padding-top:6px;">${escapeHtml(formatRelativeTime(state.lastSignalAt, generatedAtMs, locale))}</div><p class="kpi-sub">${escapeHtml(copy.kpiPresenceLastSignal(formatRelativeTime(state.lastSignalAt, generatedAtMs, locale)))}</p>`
      : `<div class="kpi-val" style="font-size:clamp(20px,4vw,26px);padding-top:6px;">—</div><p class="kpi-sub">${escapeHtml(copy.kpiPresenceQuiet)}</p>`;

  const culpritsSectionHtml =
    topCulprits.length > 0 && totalTagged > 0
      ? `<p class="muted" style="margin:0 0 14px;font-size:14px;">${escapeHtml(copy.culpritsSub(formatCount(totalTagged, locale)))}</p>
        <div class="card">
          ${topCulprits
            .map((item, idx) => {
              const pct = Math.max(1, Math.round((item.count / totalTagged) * 100));
              const label = getWorkerCulpritLabel(item.culprit, locale);
              return `<div class="rank-row">
                <div class="rank-head">
                  <strong>#${idx + 1} · ${escapeHtml(label)}</strong>
                  <div class="rank-meta">
                    <span>${escapeHtml(formatCount(item.count, locale))}</span>
                    <span class="subtle">(${pct}%)</span>
                  </div>
                </div>
                <div class="bar-track" aria-hidden="true"><div class="bar-fill" style="width:${pct}%"></div></div>
                <div class="btn-row" style="margin-top:6px;">
                  <a class="pill" href="${base}templates/${item.culprit}/">${escapeHtml(copy.culpritsActionTemplates)}</a>
                  <a class="pill" href="${base}?culprit=${item.culprit}&amp;spice=1&amp;draft=1">${escapeHtml(copy.culpritsActionDraft)} →</a>
                </div>
              </div>`;
            })
            .join('')}
        </div>`
      : `<p class="muted" style="margin:0 0 14px;font-size:14px;">${escapeHtml(copy.culpritsEmpty)}</p>
        <div class="pill-row">
          ${SPECIFIC_CULPRITS.map(
            (id) =>
              `<a class="pill" href="${base}templates/${id}/">${escapeHtml(getWorkerCulpritLabel(id, locale))}</a>`,
          ).join('')}
        </div>`;

  const dispatchesHtml =
    state.recentEvents.length > 0
      ? `<ul class="dispatch-list">
          ${state.recentEvents
            .map((ev) => {
              const locName = localizeLocation(ev.location, locale);
              const rel = formatRelativeTime(ev.ts, generatedAtMs, locale);
              const culpritTag =
                ev.culprit && ev.culprit !== 'general'
                  ? `<span class="badge">${escapeHtml(getWorkerCulpritLabel(ev.culprit, locale))}</span>`
                  : '';
              const milestoneText = formatMilestone(ev.milestone, locale);
              const milestoneTag = milestoneText
                ? `<span class="badge" style="border-color:rgba(255,59,31,0.35);color:#ff9482;">${escapeHtml(milestoneText)}</span>`
                : '';
              return `<li class="dispatch-item">
                <div>
                  <strong>${escapeHtml(locName)}</strong>
                  <span class="muted"> · ${escapeHtml(copy.dispatchHitButton)}</span>
                </div>
                <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
                  ${culpritTag}
                  ${milestoneTag}
                  <span class="mono subtle" style="font-size:12px;">${escapeHtml(rel)}</span>
                </div>
              </li>`;
            })
            .join('')}
        </ul>`
      : `<div class="card"><p class="muted" style="margin:0;font-size:14px;">${escapeHtml(copy.dispatchesEmpty)}</p></div>`;

  const bodyHtml = `
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="${base}">${escapeHtml(content.appName)}</a>
      <span aria-hidden="true">/</span>
      <span aria-current="page">${escapeHtml(content.navLinks.pulse)}</span>
    </nav>
    <div class="eyebrow">${escapeHtml(copy.eyebrow)}</div>
    <h1>${escapeHtml(copy.heading)}</h1>
    <p class="lede">${escapeHtml(copy.lede)}</p>
    <p class="mono subtle" style="font-size:12px;margin:-8px 0 20px;">
      ${escapeHtml(copy.updatedLabel)}: <time datetime="${isoTimestamp}">${escapeHtml(displayUtc)}</time>
    </p>

    <section class="grid grid-3" aria-label="Live metrics">
      <article class="card">
        <div class="kpi-label">${escapeHtml(copy.kpi24hLabel)}</div>
        <div class="kpi-val kpi-val-accent">${escapeHtml(formatCount(want24h, locale))}</div>
        <p class="kpi-sub">${escapeHtml(want24h > 0 ? copy.kpi24hSub : copy.kpi24hCold)}</p>
      </article>
      <article class="card">
        <div class="kpi-label">${escapeHtml(copy.kpiAllTimeLabel)}</div>
        <div class="kpi-val">${escapeHtml(formatCount(allTime, locale))}</div>
        <p class="kpi-sub">${escapeHtml(copy.kpiAllTimeSub)}</p>
      </article>
      <article class="card">
        <div class="kpi-label">${escapeHtml(copy.kpiPresenceLabel)}</div>
        ${presenceValueHtml}
        <p class="subtle" style="font-size:12px;margin:8px 0 0;">${escapeHtml(copy.kpiPresenceMaskNote)}</p>
      </article>
    </section>

    <section class="section">
      <h2>${escapeHtml(copy.culpritsHeading)}</h2>
      ${culpritsSectionHtml}
    </section>

    <section class="section">
      <h2>${escapeHtml(copy.dispatchesHeading)}</h2>
      ${dispatchesHtml}
    </section>

    <section class="section">
      <h2>${escapeHtml(copy.methodologyHeading)}</h2>
      <div class="card">
        <p class="muted" style="margin:0 0 12px;font-size:14px;">${escapeHtml(copy.methodologyIntro)}</p>
        <ul class="list-clean" style="font-size:14px;">
          ${copy.methodologyPoints.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}
        </ul>
        <div class="btn-row">
          <a class="btn btn-primary" href="${base}">${escapeHtml(copy.ctaButton)}</a>
          <a class="btn" href="${base}templates/">${escapeHtml(copy.ctaTemplates)}</a>
          <a class="btn" href="/api/state">${escapeHtml(copy.apiLabel)}</a>
        </div>
      </div>
    </section>
  `;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: copy.title,
        description: copy.description,
        inLanguage: LOCALE_META[locale].htmlLang,
        dateModified: isoTimestamp,
      },
      {
        '@type': 'Dataset',
        '@id': `${canonicalUrl}#dataset`,
        name: copy.datasetName,
        description: copy.datasetDesc,
        url: canonicalUrl,
        inLanguage: LOCALE_META[locale].htmlLang,
        isAccessibleForFree: true,
        dateModified: isoTimestamp,
        temporalCoverage: 'PT24H',
        variableMeasured: [
          'Rolling 24-hour anonymous quit-intent signal count',
          'Cumulative all-time accepted button presses',
          'Ranked 24-hour workplace trigger distribution',
        ],
        distribution: [
          {
            '@type': 'DataDownload',
            encodingFormat: 'application/json',
            contentUrl: `https://${SITE_URL}/api/state`,
          },
        ],
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: content.appName, item: homeUrl },
          { '@type': 'ListItem', position: 2, name: content.navLinks.pulse, item: canonicalUrl },
        ],
      },
    ],
  };

  return renderSsrDocument({
    locale,
    subpath: 'pulse/',
    activeNav: 'pulse',
    title: copy.title,
    description: copy.description,
    jsonLd,
    bodyHtml,
  });
}

interface AboutCopy {
  title: string;
  description: string;
  eyebrow: string;
  heading: string;
  lede: string;
  howHeading: string;
  howSteps: readonly { step: string; title: string; detail: string }[];
  spiceHeading: string;
  spiceIntro: string;
  culpritsHeading: string;
  culpritsIntro: string;
  privacyHeading: string;
  privacyPoints: readonly string[];
  accessHeading: string;
  accessPoints: readonly string[];
  faqHeading: string;
  faq: readonly FaqEntry[];
  ctaButton: string;
  ctaTemplates: string;
  ctaPulse: string;
}

const ABOUT_COPY: Record<Locale, AboutCopy> = {
  en: {
    title: 'About & FAQ — The Quit Button (iquit.click)',
    description:
      'Learn how The Quit Button works, explore all 4 resignation email tone levels and 8 workplace triggers, read our zero-PII privacy guarantees, keyboard shortcuts, and FAQ.',
    eyebrow: 'ABOUT & FAQ',
    heading: 'About The Quit Button',
    lede: 'The Quit Button (also available in Traditional Chinese as 離職按鈕 and Hong Kong Cantonese as 一鍵辭職) is a free, zero-sign-up web app for late-afternoon office catharsis, real-time anonymous solidarity, and instant editable resignation emails.',
    howHeading: 'How it works in 3 steps',
    howSteps: [
      {
        step: '01',
        title: 'Lift the acrylic guard',
        detail:
          'Tap the frosted safety guard — or press Space / Enter — to flip it open and arm the red mechanical desk switch.',
      },
      {
        step: '02',
        title: 'Slam the button (and optionally pick your trigger)',
        detail:
          'Every press fires synthesized mechanical audio, logs an anonymous solidarity signal, and progressively wrecks the virtual desk.',
      },
      {
        step: '03',
        title: 'Dial the tone & export locally',
        detail:
          'Open the resignation drawer to switch between 4 tone levels, edit names and last day locally, copy the text, open your mail app, or export a 4:5 PNG share card.',
      },
    ],
    spiceHeading: '4 resignation email tone ("spice") levels',
    spiceIntro: 'Every workplace trigger is paired with 4 distinct tones — tap any tone to browse all 9 templates at that level:',
    culpritsHeading: '8 tracked workplace triggers',
    culpritsIntro: 'Tagging a trigger is optional; it enriches the live anonymous 24h pulse and tailors your resignation letter:',
    privacyHeading: 'Privacy, safety & zero-fake-numbers commitment',
    privacyPoints: [
      'No automated emails are ever sent. Slamming the button only prepares an editable draft in your own browser.',
      'Zero accounts, zero sign-up, zero tracking pixels, and zero PII storage. Boss name, your name, and last day stay exclusively in your browser localStorage.',
      'Server telemetry records only aggregate rolling 24h counts, all-time presses, optional trigger tags, and coarse city/country dispatches.',
      'Rate limiting uses a SHA-256 hash salted with an ephemeral RAM-only secret that vanishes on restart; raw IPs are never persisted.',
      'Zero fake numbers: live counters reflect persisted real presses only, and live presence stays hidden below 3 active sockets.',
    ],
    accessHeading: 'Controls, accessibility & hidden desk modes',
    accessPoints: [
      'Keyboard accessible: use Tab, Space, and Enter to lift the safety guard, press the button, and navigate the resignation drawer; Escape closes modals and drawers.',
      'Reduced motion & audio control: respects prefers-reduced-motion, includes a one-tap SFX mute toggle, and switches between Night (dark) and Day (light) office themes.',
      'Smash Mode (100-click speedrun): toggle SMASH in the top utility bar to silence milestone popups and time how fast you can hit 100 slams.',
      'Hidden escalations: keep slamming in Normal Mode to unlock progressive desk damage, a 10x desk shatter, a 40x cap blow-off envelope reveal, a 60x check-in card, a 100x corporate pizza counter-offer, and a 300x finale.',
    ],
    faqHeading: 'Frequently asked questions',
    faq: [
      ...LOCALE_SEO_GEO_CONTENT.en.faq,
      {
        question: 'Can I customize a resignation template without slamming the button first?',
        answer:
          'Yes. Browse all 36 localized templates in the Template Library (/en/templates/), copy any email directly, or tap "Customize in The Quit Button" to open the interactive draft builder with that trigger and tone pre-selected.',
      },
      {
        question: 'Are the live 24-hour solidarity numbers real?',
        answer:
          'Yes. Every count is backed by a single Cloudflare Durable Object storing 288 rolling 5-minute buckets and a cumulative all-time counter. You can inspect the live breakdown on the Live Pulse page (/en/pulse/) or via GET /api/state.',
      },
    ],
    ctaButton: 'Open The Quit Button →',
    ctaTemplates: 'Browse Template Library',
    ctaPulse: 'View Live Pulse',
  },
  'zh-TW': {
    title: '關於離職按鈕與常見問題 — 離職按鈕 (iquit.click)',
    description:
      '了解「離職按鈕」的運作方式、4 種離職信嗆辣語氣、8 種職場導火線、免註冊零個資隱私承諾、鍵盤快捷操作與常見問題。',
    eyebrow: '關於與常見問題',
    heading: '關於離職按鈕',
    lede: '「離職按鈕」（英文版為 The Quit Button、香港廣東話版為一鍵辭職）是一個免費、免註冊、零個資的職場宣洩互動網站，結合桌上紅色離職按鈕、即時匿名全球共鳴計數與 36 款在地化離職信範本。',
    howHeading: '三步驟開始使用',
    howSteps: [
      {
        step: '01',
        title: '掀開壓克力安全護蓋',
        detail: '點擊壓克力安全蓋，或直接按鍵盤空白鍵／Enter，解除安全鎖定並進入待命狀態。',
      },
      {
        step: '02',
        title: '拍下紅色按鈕（可選導火線）',
        detail: '每次拍下都會觸發即時合成機械音效、送出匿名職場共鳴訊號，並累積桌面損毀物理特效。',
      },
      {
        step: '03',
        title: '調整嗆辣程度並於本機匯出',
        detail: '打開離職信抽屜自由切換 4 種語氣、在瀏覽器本機修改稱呼與最後工作日，一鍵複製、開啟信箱或匯出 4:5 分享圖卡。',
      },
    ],
    spiceHeading: '4 種離職信嗆辣等級',
    spiceIntro: '每種職場導火線都搭配 4 種不同火候的草稿，點任一等級即可瀏覽該語氣全部 9 篇範本：',
    culpritsHeading: '8 種追蹤職場導火線',
    culpritsIntro: '導火線為選填項目，選擇後會匿名計入 24 小時熱門排行，並量身套用對應離職信草稿：',
    privacyHeading: '隱私保護、安全與零假數字承諾',
    privacyPoints: [
      '絕不會自動寄出任何郵件。拍下按鈕只會在本機瀏覽器產生可編輯的草稿，除非你手動複製或透過自己的信箱寄出。',
      '免註冊、免登入、零追蹤像素、零個資儲存。你填寫的主管稱呼、姓名與最後工作日只留在自己的瀏覽器 localStorage。',
      '伺服器僅記錄滾動 24 小時匿名總數、累積拍下次數、可選的導火線標籤與城市級即時訊號。',
      '防灌水頻率限制僅以記憶體臨時鹽值進行 SHA-256 雜湊，絕不永久留存原始 IP。',
      '絕無灌水假數字：數據只反映真實拍下紀錄，且同時在線人數少於 3 人時自動隱藏。',
    ],
    accessHeading: '操作方式、無障礙支援與隱藏模式',
    accessPoints: [
      '鍵盤操作友善：支援 Tab、空白鍵、Enter 掀蓋與拍下按鈕，按 Esc 可快速關閉視窗或抽屜。',
      '動態與音效控制：支援系統減少動態偏好（prefers-reduced-motion），並提供一鍵靜音與夜間／日間主題切換。',
      '連拍模式（100 下計時挑戰）：開啟頂部「連拍」開關即可暫停中途彈窗，挑戰最快連拍 100 下紀錄。',
      '隱藏職場彩蛋：一般模式下持續狂拍，將依序解鎖咖啡翻倒、10 下拍碎桌面、40 下爆蓋飛出信封、60 下親友關懷圖卡、100 下企業披薩慰留與 300 下終極結局。',
    ],
    faqHeading: '常見問題',
    faq: [
      ...LOCALE_SEO_GEO_CONTENT['zh-TW'].faq,
      {
        question: '可以不拍按鈕直接瀏覽並客製化離職信範本嗎？',
        answer:
          '可以！歡迎直接前往離職信範本庫（/zh-tw/templates/）一次查看所有 36 款繁體中文範本，可直接一鍵複製，或點「在離職按鈕中自訂」直接帶入編輯抽屜修改姓名與最後工作日。',
      },
      {
        question: '網站上顯示的 24 小時想離職人數是真的嗎？',
        answer:
          '全為真實紀錄。統計資料由單一 Cloudflare Durable Object 以 288 個 5 分鐘時間桶即時累計，無任何模擬假數據。你可以前往即時職場脈動頁（/zh-tw/pulse/）或 GET /api/state 查看詳情。',
      },
    ],
    ctaButton: '打開離職按鈕 →',
    ctaTemplates: '瀏覽離職信範本庫',
    ctaPulse: '查看即時職場脈動',
  },
  'zh-HK': {
    title: '關於一鍵辭職與常見問題 — 一鍵辭職 (iquit.click)',
    description:
      '了解「一鍵辭職」點樣運作、4 級辭職信火爆程度、8 大職場爆煲導火線、免登記零個人資料私隱承諾、鍵盤操作同常見問題。',
    eyebrow: '關於與常見問題',
    heading: '關於一鍵辭職',
    lede: '「一鍵辭職」（英文版係 The Quit Button、台灣繁體中文版係離職按鈕）係一個免費、免登記、零個人資料嘅打工仔發洩互動網站，結合枱面紅色離職掣、即時匿名圍爐統計同 36 款地道廣東話辭職信範本。',
    howHeading: '三步即刻開波',
    howSteps: [
      {
        step: '01',
        title: '揭開亞加力安全蓋',
        detail: '撳一下亞加力安全蓋，或者用鍵盤 Space／Enter 揭開個蓋，幫粒紅色掣解鎖。',
      },
      {
        step: '02',
        title: '狠狠撳掣（可揀爆煲原因）',
        detail: '每撳一下都有即時機械按鍵聲效、送出匿名圍爐訊號，仲會一步步拍爛張虛擬寫字枱。',
      },
      {
        step: '03',
        title: '調校火爆程度並喺本機匯出',
        detail: '開辭職信抽屜揀 4 級火爆語氣、喺自己瀏覽器改老細名同 Last Day，一鍵複製、開 Email 或匯出 4:5 分享圖卡。',
      },
    ],
    spiceHeading: '4 級辭職信火爆程度',
    spiceIntro: '每款職場導火線都配齊 4 級語氣，撳入任何一級就可以一次過睇晒 9 款草稿：',
    culpritsHeading: '8 大追蹤職場爆煲原因',
    culpritsIntro: '揀爆煲原因係可選嘅，揀咗會匿名計入 24 小時熱門排行，同埋即時度身訂造封辭職信：',
    privacyHeading: '私隱保護、安全同零假數字承諾',
    privacyPoints: [
      '絕對唔會自動幫你寄信俾老細。撳掣只會喺你瀏覽器本機整份可修改嘅草稿，除非你自己複製或者手動開 Email 寄出。',
      '免登記、免登入、零追蹤像素、零個人資料儲存。老細稱呼、你個名同 Last Day 只會留喺你自己部機嘅瀏覽器 localStorage。',
      '伺服器只會統計匿名 24 小時總數、歷來總撳掣次數、可選嘅導火線標籤同城市級即時訊號。',
      '防洗版頻率限制只用記憶體內臨時隨機鹽值做 SHA-256 雜湊，絕唔永久保存原始 IP。',
      '零假數字：所有計數只反映真實撳掣紀錄，而且同時在線少於 3 人時會自動隱藏人數。',
    ],
    accessHeading: '操作方式、無障礙支援同隱藏模式',
    accessPoints: [
      '鍵盤操作友善：支援 Tab、Space、Enter 揭蓋同撳掣，按 Esc 可以即刻閂視窗或者辭職信抽屜。',
      '動態同音效控制：支援系統減少動態偏好（prefers-reduced-motion），仲有一鍵靜音同夜晚／日頭主題切換。',
      '狂撳模式（100 下計時挑戰）：開頂部「狂撳」掣就會停晒中途彈窗，挑戰幾多秒撳爆 100 下。',
      '隱藏寫字樓彩蛋：普通模式下繼續狂撳，會順次序解鎖倒瀉咖啡、10 下爆枱、40 下爆掣彈出信封、60 下圍爐關懷圖卡、100 下 Pizza 挽留同 300 下終極結局。',
    ],
    faqHeading: '常見問題',
    faq: [
      ...LOCALE_SEO_GEO_CONTENT['zh-HK'].faq,
      {
        question: '可唔可以唔撳掣直接睇同修改廣東話辭職信範本？',
        answer:
          '當然可以！直接入辭職信範本庫（/zh-hk/templates/）一次過睇晒 36 款地道廣東話辭職信，可以直接一鍵複製，或者撳「喺一鍵辭職入面自訂」直接帶去草稿編輯器改名同 Last Day。',
      },
      {
        question: '網站顯示嘅 24 小時想唔撈人數係唔係真？',
        answer:
          '全部係真實紀錄。數據由單一 Cloudflare Durable Object 用 288 個 5 分鐘時間桶即時累計，完全冇假數。你可以去即時爆煲數據頁（/zh-hk/pulse/）或者 GET /api/state 查閱。',
      },
    ],
    ctaButton: '打開一鍵辭職 →',
    ctaTemplates: '瀏覽廣東話辭職信範本庫',
    ctaPulse: '睇即時爆煲數據',
  },
};

export function renderAboutPage(locale: Locale): string {
  const copy = ABOUT_COPY[locale];
  const content = LOCALE_SEO_GEO_CONTENT[locale];
  const base = getLocalePath(locale);
  const canonicalUrl = buildCanonicalSubpageUrl(locale, 'about/');
  const homeUrl = buildCanonicalSubpageUrl(locale, '');

  const bodyHtml = `
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="${base}">${escapeHtml(content.appName)}</a>
      <span aria-hidden="true">/</span>
      <span aria-current="page">${escapeHtml(content.navLinks.about)}</span>
    </nav>
    <div class="eyebrow">${escapeHtml(copy.eyebrow)}</div>
    <h1>${escapeHtml(copy.heading)}</h1>
    <p class="lede">${escapeHtml(copy.lede)}</p>
    <div class="btn-row" style="margin-top:0;">
      <a class="btn btn-primary" href="${base}">${escapeHtml(copy.ctaButton)}</a>
      <a class="btn" href="${base}templates/">${escapeHtml(copy.ctaTemplates)}</a>
      <a class="btn" href="${base}pulse/">${escapeHtml(copy.ctaPulse)}</a>
    </div>

    <section class="section">
      <h2>${escapeHtml(copy.howHeading)}</h2>
      <div class="grid grid-3">
        ${copy.howSteps
          .map(
            (s) => `<article class="card">
              <div class="mono" style="font-size:12px;color:var(--accent);margin-bottom:6px;">STEP ${s.step}</div>
              <h3>${escapeHtml(s.title)}</h3>
              <p class="muted" style="margin:6px 0 0;font-size:14px;">${escapeHtml(s.detail)}</p>
            </article>`,
          )
          .join('')}
      </div>
    </section>

    <section class="section">
      <h2>${escapeHtml(copy.spiceHeading)}</h2>
      <p class="muted" style="margin:0 0 14px;font-size:14px;">${escapeHtml(copy.spiceIntro)}</p>
      <div class="grid grid-2">
        ${content.spiceLevels
          .map(
            (sp) => `<a class="card card-link" href="${base}templates/${SPICE_LEVEL_TO_SLUG[sp.level]}/">
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
                <span class="dot" style="background:${sp.color};"></span>
                <strong style="font-size:15px;">${escapeHtml(sp.label)}</strong>
              </div>
              <p class="muted" style="margin:0;font-size:14px;">${escapeHtml(sp.summary)}</p>
            </a>`,
          )
          .join('')}
      </div>
    </section>

    <section class="section">
      <h2>${escapeHtml(copy.culpritsHeading)}</h2>
      <p class="muted" style="margin:0 0 14px;font-size:14px;">${escapeHtml(copy.culpritsIntro)}</p>
      <div class="pill-row">
        ${SPECIFIC_CULPRITS.map(
          (id) =>
            `<a class="pill" href="${base}templates/${id}/">${escapeHtml(getWorkerCulpritLabel(id, locale))}</a>`,
        ).join('')}
      </div>
    </section>

    <section class="section">
      <h2>${escapeHtml(copy.privacyHeading)}</h2>
      <div class="card">
        <ul class="list-clean" style="font-size:14px;">
          ${copy.privacyPoints.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}
        </ul>
      </div>
    </section>

    <section class="section">
      <h2>${escapeHtml(copy.accessHeading)}</h2>
      <div class="card">
        <ul class="list-clean" style="font-size:14px;">
          ${copy.accessPoints.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}
        </ul>
      </div>
    </section>

    <section class="section">
      <h2>${escapeHtml(copy.faqHeading)}</h2>
      <dl class="faq-list">
        ${copy.faq
          .map(
            (item) => `<div class="faq-item">
              <dt>${escapeHtml(item.question)}</dt>
              <dd>${escapeHtml(item.answer)}</dd>
            </div>`,
          )
          .join('')}
      </dl>
    </section>
  `;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'AboutPage',
        '@id': `${canonicalUrl}#about`,
        url: canonicalUrl,
        name: copy.title,
        description: copy.description,
        inLanguage: LOCALE_META[locale].htmlLang,
      },
      {
        '@type': 'FAQPage',
        '@id': `${canonicalUrl}#faq`,
        url: canonicalUrl,
        inLanguage: LOCALE_META[locale].htmlLang,
        mainEntity: copy.faq.map((entry) => ({
          '@type': 'Question',
          name: entry.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: entry.answer,
          },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: content.appName, item: homeUrl },
          { '@type': 'ListItem', position: 2, name: content.navLinks.about, item: canonicalUrl },
        ],
      },
    ],
  };

  return renderSsrDocument({
    locale,
    subpath: 'about/',
    activeNav: 'about',
    title: copy.title,
    description: copy.description,
    jsonLd,
    bodyHtml,
  });
}

const NOT_FOUND_COPY: Record<
  Locale,
  {
    title: string;
    description: string;
    eyebrow: string;
    heading: string;
    lede: string;
    ctaHome: string;
    ctaTemplates: string;
    ctaPulse: string;
  }
> = {
  en: {
    title: '404 — This Page Already Quit | The Quit Button',
    description: 'The requested page could not be found on The Quit Button.',
    eyebrow: 'HTTP 404 · NOT FOUND',
    heading: 'This page already handed in its notice.',
    lede: 'We could not find the page you requested. Head back to the desk button, browse all 36 resignation email templates, or check the live workplace pulse.',
    ctaHome: 'Back to The Quit Button',
    ctaTemplates: 'Browse templates',
    ctaPulse: 'Live Pulse',
  },
  'zh-TW': {
    title: '404 — 這個頁面已經提離職了 | 離職按鈕',
    description: '找不到你要找的頁面。',
    eyebrow: 'HTTP 404 · 找不到頁面',
    heading: '這個頁面已經提離職走人了。',
    lede: '找不到你造訪的網址。你可以回到主頁拍下離職按鈕、瀏覽 36 款離職信範本，或查看即時職場脈動。',
    ctaHome: '回到離職按鈕',
    ctaTemplates: '瀏覽離職信範本',
    ctaPulse: '即時職場脈動',
  },
  'zh-HK': {
    title: '404 — 呢頁已經劈炮走咗 | 一鍵辭職',
    description: '搵唔到你想睇嘅頁面。',
    eyebrow: 'HTTP 404 · 搵唔到頁面',
    heading: '呢頁已經劈炮唔撈走咗喇。',
    lede: '搵唔到呢條網址。你可以返去主頁撳「一鍵辭職」、睇晒 36 款廣東話辭職信範本，或者睇下即時爆煲數據。',
    ctaHome: '返去一鍵辭職',
    ctaTemplates: '瀏覽辭職信範本',
    ctaPulse: '即時爆煲數據',
  },
};

export function renderNotFoundPage(locale: Locale, requestedPath: string): string {
  const copy = NOT_FOUND_COPY[locale];
  const base = getLocalePath(locale);

  const bodyHtml = `
    <div class="eyebrow eyebrow-red">${escapeHtml(copy.eyebrow)}</div>
    <h1>${escapeHtml(copy.heading)}</h1>
    <p class="lede">${escapeHtml(copy.lede)}</p>
    <p class="mono subtle" style="font-size:13px;margin:0 0 20px;">${escapeHtml(requestedPath)}</p>
    <div class="btn-row">
      <a class="btn btn-primary" href="${base}">${escapeHtml(copy.ctaHome)}</a>
      <a class="btn" href="${base}templates/">${escapeHtml(copy.ctaTemplates)}</a>
      <a class="btn" href="${base}pulse/">${escapeHtml(copy.ctaPulse)}</a>
    </div>
  `;

  return renderSsrDocument({
    locale,
    subpath: '',
    activeNav: 'none',
    title: copy.title,
    description: copy.description,
    robots: 'noindex, follow',
    includeAlternates: false,
    bodyHtml,
  });
}

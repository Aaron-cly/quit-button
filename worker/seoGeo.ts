import { SITE_URL } from '../src/config';
import {
  DOCUMENT_SEO_META,
  LOCALE_META,
  type Locale,
  SUPPORTED_LOCALES,
  getLocalePath,
  getOgImageUrl,
} from '../src/i18n/locale';
import type { CulpritId, SpecificCulpritId, SpiceLevel } from '../src/types/protocol';

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface SpiceSeoInfo {
  level: SpiceLevel;
  label: string;
  shortLabel: string;
  summary: string;
  color: string;
}

export interface LocaleSeoGeoContent {
  appName: string;
  alternateNames: readonly string[];
  heroTitleHtml: string;
  lede: string;
  footerTagline: string;
  navLinks: {
    button: string;
    templates: string;
    pulse: string;
    about: string;
  };
  featuresHeading: string;
  features: readonly string[];
  spiceHeading: string;
  spiceLevels: readonly SpiceSeoInfo[];
  culpritsHeading: string;
  generalCulpritLabel: string;
  culpritLabels: Record<SpecificCulpritId, string>;
  faqHeading: string;
  faq: readonly FaqEntry[];
  languagesLabel: string;
}

export const SPICE_COLORS: Record<SpiceLevel, string> = {
  1: '#38bdf8',
  2: '#67e8f9',
  3: '#f59e0b',
  4: '#ff3b30',
};

export const LOCALE_SEO_GEO_CONTENT: Record<Locale, LocaleSeoGeoContent> = {
  en: {
    appName: 'The Quit Button',
    alternateNames: ['離職按鈕', '一鍵辭職'],
    heroTitleHtml: 'The <em style="font-style:italic;color:#ff3b1f;">Quit</em> Button',
    lede: 'Right now, thousands of people are sitting in a meeting that could have been an email. Lift the guard, press the button, and get a resignation draft ready before your next weekly 1-on-1.',
    footerTagline: 'Zero accounts · Zero PII · Pure catharsis',
    navLinks: {
      button: 'The Button',
      templates: 'Templates',
      pulse: 'Live Pulse',
      about: 'About & FAQ',
    },
    featuresHeading: 'How it works',
    features: [
      'Tactile red desk abort button with a flip-up frosted acrylic safety guard and synthesized mechanical Web Audio feedback',
      'Real-time anonymous global solidarity counter tracking rolling 24-hour quit signals, all-time presses, and top workplace culprits',
      '36 instant resignation email drafts across 4 tone levels and 8 workplace triggers, editable right in the browser',
      '4:5 PNG share card generator and 100-click Smash Mode speedrun challenge',
      'Zero accounts, zero sign-up, zero PII, and no automated emails sent without your action',
    ],
    spiceHeading: '4 resignation email tone levels',
    spiceLevels: [
      {
        level: 1,
        label: 'Level 1 · HR-Safe',
        shortLabel: 'HR-Safe',
        summary: 'Polite, concise, ready to send to HR and management.',
        color: SPICE_COLORS[1],
      },
      {
        level: 2,
        label: 'Level 2 · Ice Cold',
        shortLabel: 'Ice Cold',
        summary: 'Blunt, minimal, zero corporate pleasantries.',
        color: SPICE_COLORS[2],
      },
      {
        level: 3,
        label: 'Level 3 · Passive-Aggressive',
        shortLabel: 'Passive-Aggressive',
        summary: 'Polished corporate buzzwords packed with thinly veiled frustration.',
        color: SPICE_COLORS[3],
      },
      {
        level: 4,
        label: 'Level 4 · Unhinged',
        shortLabel: 'Unhinged',
        summary: 'Pure group-chat catharsis when you have hit your limit.',
        color: SPICE_COLORS[4],
      },
    ],
    culpritsHeading: 'What pushed you over the edge?',
    generalCulpritLabel: 'General resignation',
    culpritLabels: {
      'pointless-meeting': 'Pointless meeting',
      micromanager: 'Micromanager',
      'meaningless-work': 'Meaningless work',
      'were-a-family': '"We\'re a family"',
      'no-raise': 'No raise',
      'office-politics': 'Office politics',
      'rto-mandate': 'RTO mandate',
      'reorg-layoffs': 'Reorg / Layoffs',
    },
    faqHeading: 'Frequently asked questions',
    faq: [
      {
        question: 'Does pressing The Quit Button actually send a resignation email?',
        answer:
          'No. Pressing the button logs an anonymous solidarity press and generates an editable resignation email draft locally in your browser. Nothing is emailed unless you manually copy it or open your own mail client.',
      },
      {
        question: 'Does The Quit Button require sign-up or store personal data?',
        answer:
          'No. There are zero accounts and zero PII. Names, last day dates, and draft edits stay strictly in your browser localStorage, while the server only records anonymous aggregate press counts and coarse city-level signals.',
      },
      {
        question: 'How many resignation email templates are included?',
        answer:
          'Each language includes 36 ready-to-edit resignation drafts covering 4 tone levels (HR-Safe, Ice Cold, Passive-Aggressive, and Unhinged) tailored to 8 common workplace triggers plus a general option.',
      },
      {
        question: 'What languages does The Quit Button support?',
        answer:
          'The Quit Button is available in English (/en/), Traditional Chinese for Taiwan (/zh-tw/), and Hong Kong Cantonese (/zh-hk/).',
      },
    ],
    languagesLabel: 'Languages',
  },
  'zh-TW': {
    appName: '離職按鈕',
    alternateNames: ['The Quit Button', '一鍵辭職'],
    heroTitleHtml: '<em style="font-style:italic;color:#ff3b1f;">離職</em>按鈕',
    lede: '就在此刻，全球有成千上萬人正坐在「明明寄封信就能講完」的會議裡。掀開護蓋、拍下按鈕，趁下一次一對一週會前，先把離職信草稿準備好。',
    footerTagline: '免註冊 · 零個資 · 純粹宣洩',
    navLinks: {
      button: '離職按鈕',
      templates: '離職信範本',
      pulse: '即時職場脈動',
      about: '關於與常見問題',
    },
    featuresHeading: '功能亮點',
    features: [
      '桌上紅色離職按鈕搭配可掀式壓克力安全護蓋與 Web Audio 機械按鍵音效',
      '即時匿名全球職場共鳴統計：滾動 24 小時想離職人數、累積總拍下次數與熱門導火線排行',
      '內建 36 種繁體中文離職信範本，涵蓋 4 種嗆辣程度與 8 種常見職場導火線，瀏覽器內即時套用編輯',
      '支援 4:5 離職信分享圖卡匯出與 100 下連拍計時挑戰',
      '免註冊、免登入、零個資，絕不會自動幫你寄出任何信件',
    ],
    spiceHeading: '4 種離職信嗆辣等級',
    spiceLevels: [
      {
        level: 1,
        label: '等級 1 · 人資安全版',
        shortLabel: '人資安全版',
        summary: '得體簡潔、可直接寄給主管與人資的標準離職信。',
        color: SPICE_COLORS[1],
      },
      {
        level: 2,
        label: '等級 2 · 極度冷漠版',
        shortLabel: '極度冷漠版',
        summary: '直球對決、不說客套話、只留離職與交接重點。',
        color: SPICE_COLORS[2],
      },
      {
        level: 3,
        label: '等級 3 · 陰陽怪氣版',
        shortLabel: '陰陽怪氣版',
        summary: '滿滿職場黑話包裝、表面客氣實則火力全開。',
        color: SPICE_COLORS[3],
      },
      {
        level: 4,
        label: '等級 4 · 徹底失控版',
        shortLabel: '徹底失控版',
        summary: '專為群組吐苦水與極致宣洩打造的爆走草稿。',
        color: SPICE_COLORS[4],
      },
    ],
    culpritsHeading: '是什麼壓垮了你？',
    generalCulpritLabel: '通用離職信',
    culpritLabels: {
      'pointless-meeting': '無意義會議',
      micromanager: '緊迫盯人主管',
      'meaningless-work': '沒意義的瞎忙',
      'were-a-family': '「我們是一家人」',
      'no-raise': '不給加薪',
      'office-politics': '辦公室政治',
      'rto-mandate': '強制回辦公室',
      'reorg-layoffs': '組織重整 / 裁員',
    },
    faqHeading: '常見問題',
    faq: [
      {
        question: '拍下離職按鈕真的會自動寄出離職信嗎？',
        answer:
          '不會。拍下按鈕只會送出一筆匿名共鳴計數，並在瀏覽器本機產生可編輯的離職信草稿。除非你自己複製內容或手動開啟信箱寄出，系統不會寄送任何郵件。',
      },
      {
        question: '使用離職按鈕需要註冊帳號或留個人資料嗎？',
        answer:
          '完全不需要。本網站免註冊、零個資，你輸入的主管稱呼、姓名與最後工作日僅儲存在你的瀏覽器 localStorage；伺服器僅彙整匿名總數與城市級即時訊號。',
      },
      {
        question: '離職信產生器提供幾種範本與語氣？',
        answer:
          '繁體中文版提供 36 種即時離職信範本，涵蓋 4 種嗆辣程度（人資安全、極度冷漠、陰陽怪氣、徹底失控）與 8 種職場導火線外加通用版本。',
      },
      {
        question: '離職按鈕支援哪些語言版本？',
        answer:
          '支援繁體中文（/zh-tw/）、香港廣東話（/zh-hk/）與英文（/en/）三種完整在地化版本。',
      },
    ],
    languagesLabel: '語言版本',
  },
  'zh-HK': {
    appName: '一鍵辭職',
    alternateNames: ['The Quit Button', '離職按鈕'],
    heroTitleHtml: '一鍵<em style="font-style:italic;color:#ff3b1f;">辭職</em>',
    lede: '就喺呢一刻，全球有幾千個打工仔坐緊一場「明明一封 email 搞掂」嘅廢會。揭開安全蓋、撳爆粒掣，趁老細再約你入房照肺之前，整定封辭職信睇門口先。',
    footerTagline: '免登記 · 零個人資料 · 純粹發洩',
    navLinks: {
      button: '一鍵辭職',
      templates: '辭職信範本',
      pulse: '即時爆煲數據',
      about: '關於與常見問題',
    },
    featuresHeading: '核心功能',
    features: [
      '枱面紅色「一鍵辭職」掣配可揭式亞加力安全蓋，加埋即時合成機械按鍵聲效',
      '打工仔即時匿名圍爐統計：過去 24 小時想唔撈人數、歷來總撳掣次數同熱門爆煲原因排行',
      '內置 36 款地道廣東話辭職信草稿，涵蓋 4 級火爆程度同 8 種職場導火線，瀏覽器即改即用',
      '支援 4:5 辭職信分享圖卡同 100 下狂撳計時挑戰',
      '免登記、免登入、零個人資料，絕對唔會自動幫你寄信俾老細',
    ],
    spiceHeading: '4 級辭職信火爆程度',
    spiceLevels: [
      {
        level: 1,
        label: 'Level 1 · HR 過關版',
        shortLabel: 'HR 過關版',
        summary: '大方得體、直接寄俾 HR 同老細都無問題。',
        color: SPICE_COLORS[1],
      },
      {
        level: 2,
        label: 'Level 2 · 冷面公事版',
        shortLabel: '冷面公事版',
        summary: '簡潔冷淡、零廢話、講清 Last Day 同交接就算。',
        color: SPICE_COLORS[2],
      },
      {
        level: 3,
        label: 'Level 3 · 客氣串嘴版',
        shortLabel: '客氣串嘴版',
        summary: '表面禮貌專業、字裡行間句句有骨。',
        color: SPICE_COLORS[3],
      },
      {
        level: 4,
        label: 'Level 4 · 爆煲劈炮版',
        shortLabel: '爆煲劈炮版',
        summary: '純粹圍爐發洩同 Group Chat 必備嘅爆煲草稿。',
        color: SPICE_COLORS[4],
      },
    ],
    culpritsHeading: '邊單嘢搞到你爆煲？',
    generalCulpritLabel: '通用辭職信',
    culpritLabels: {
      'pointless-meeting': '開埋啲廢會',
      micromanager: '老細 mon 到實',
      'meaningless-work': '做埋啲無謂嘢',
      'were-a-family': '「公司係大家庭」',
      'no-raise': '凍薪唔加人工',
      'office-politics': '擦鞋卸膊政治',
      'rto-mandate': '迫返寫字樓',
      'reorg-layoffs': '執位 / 派大信封',
    },
    faqHeading: '常見問題',
    faq: [
      {
        question: '撳「一鍵辭職」真係會自動寄辭職信俾老細？',
        answer:
          '唔會。撳掣只係會送出一個匿名圍爐計數，同埋喺你瀏覽器即時整出可修改嘅辭職信草稿；除非你自己複製或者手動開 Email 寄出，網站唔會代寄任何電郵。',
      },
      {
        question: '使唔使開戶口或者留個人資料？',
        answer:
          '完全唔使。免登記、零個人資料，你填寫嘅老細稱呼、姓名同 Last Day 只會留喺你自己部機嘅瀏覽器 localStorage；伺服器只統計匿名總數同城市級訊號。',
      },
      {
        question: '辭職信生成器有幾多款廣東話範本？',
        answer:
          '香港廣東話版內置 36 款即時辭職信草稿，分為 4 級火爆程度（HR 過關、冷面唔撈、客氣串嘴、爆煲劈炮），配搭 8 種常見爆煲導火線同通用版本。',
      },
      {
        question: '網站支援邊幾種語言？',
        answer:
          '支援香港廣東話（/zh-hk/）、台灣繁體中文（/zh-tw/）同英文（/en/）三個完整在地化版本。',
      },
    ],
    languagesLabel: '語言版本',
  },
};

export function getWorkerCulpritLabel(culprit: CulpritId, locale: Locale): string {
  const content = LOCALE_SEO_GEO_CONTENT[locale];
  if (culprit === 'general') return content.generalCulpritLabel;
  return content.culpritLabels[culprit];
}

export function getWorkerSpiceInfo(spice: SpiceLevel, locale: Locale): SpiceSeoInfo {
  const content = LOCALE_SEO_GEO_CONTENT[locale];
  return content.spiceLevels.find((item) => item.level === spice) ?? content.spiceLevels[0];
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/**
 * Serializes a JSON-LD `@graph` containing localized `WebApplication` and `FAQPage` entities.
 * Escapes `<` so embedded JSON cannot prematurely close a `<script>` tag.
 */
export function buildStructuredDataJsonLd(locale: Locale, canonicalUrl: string): string {
  const seo = DOCUMENT_SEO_META[locale];
  const content = LOCALE_SEO_GEO_CONTENT[locale];
  const imageUrl = getOgImageUrl(locale);

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${canonicalUrl}#app`,
        name: content.appName,
        alternateName: [...content.alternateNames],
        url: canonicalUrl,
        inLanguage: seo.htmlLang,
        availableLanguage: SUPPORTED_LOCALES.map((loc) => LOCALE_META[loc].htmlLang),
        description: seo.description,
        image: imageUrl,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        featureList: [...content.features],
      },
      {
        '@type': 'FAQPage',
        '@id': `${canonicalUrl}#faq`,
        url: canonicalUrl,
        inLanguage: seo.htmlLang,
        mainEntity: content.faq.map((entry) => ({
          '@type': 'Question',
          name: entry.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: entry.answer,
          },
        })),
      },
    ],
  };

  return serializeJsonLd(graph);
}

/**
 * Renders a lightweight, dark-surface semantic HTML shell injected into `<div id="root">`
 * at the edge. Non-JS AI crawlers and search engines read full localized copy, tone levels,
 * workplace triggers, FAQ, subpage links, and language links on first byte; React `createRoot`
 * seamlessly replaces this shell on mount with zero visual flash or hydration warnings.
 */
export function buildInitialRootHtml(locale: Locale): string {
  const content = LOCALE_SEO_GEO_CONTENT[locale];
  const base = getLocalePath(locale);

  const spiceItems = content.spiceLevels
    .map(
      (item) =>
        `<li style="margin:6px 0;"><strong>${escapeHtml(item.label)}</strong> — ${escapeHtml(item.summary)}</li>`,
    )
    .join('');

  const culpritItems = Object.entries(content.culpritLabels)
    .map(
      ([id, label]) =>
        `<li style="display:inline-block;margin:4px 8px 4px 0;"><a href="${base}templates/${id}/" style="display:inline-block;padding:4px 10px;border:1px solid #263439;border-radius:6px;font-size:13px;color:#e1e9e6;text-decoration:none;">${escapeHtml(label)}</a></li>`,
    )
    .join('');

  const faqItems = content.faq
    .map(
      (entry) =>
        `<div style="margin:12px 0;"><dt style="font-weight:600;color:#e1e9e6;">${escapeHtml(entry.question)}</dt><dd style="margin:4px 0 0;color:#a3b2af;line-height:1.55;">${escapeHtml(entry.answer)}</dd></div>`,
    )
    .join('');

  const navLinks = SUPPORTED_LOCALES.map((loc) => {
    const meta = LOCALE_META[loc];
    const current = loc === locale ? ' aria-current="page"' : '';
    return `<a href="${getLocalePath(loc)}" hreflang="${meta.htmlLang}"${current} style="color:#a3b2af;text-decoration:none;margin-right:14px;">${escapeHtml(meta.label)}</a>`;
  }).join('');

  const sectionLinks = [
    `<a href="${base}templates/" style="color:#4cc0af;text-decoration:none;margin-right:16px;">${escapeHtml(content.navLinks.templates)}</a>`,
    `<a href="${base}pulse/" style="color:#4cc0af;text-decoration:none;margin-right:16px;">${escapeHtml(content.navLinks.pulse)}</a>`,
    `<a href="${base}about/" style="color:#4cc0af;text-decoration:none;">${escapeHtml(content.navLinks.about)}</a>`,
  ].join('');

  return `<div style="min-height:100vh;background:#0d1316;color:#e1e9e6;font-family:-apple-system,BlinkMacSystemFont,'PingFang TC','PingFang HK',sans-serif;">
  <main style="max-width:960px;margin:0 auto;padding:28px 20px 48px;">
    <header style="margin-bottom:24px;">
      <h1 style="font-family:Georgia,serif;font-size:40px;line-height:1.08;margin:0 0 12px;">${content.heroTitleHtml}</h1>
      <p style="font-size:16px;line-height:1.6;color:#a3b2af;max-width:40em;margin:0 0 14px;">${escapeHtml(content.lede)}</p>
      <nav aria-label="Sections" style="font-size:14px;">${sectionLinks}</nav>
    </header>
    <section style="margin:24px 0;padding-top:16px;border-top:1px solid #1c272b;">
      <h2 style="font-size:15px;letter-spacing:0.06em;text-transform:uppercase;color:#a3b2af;margin:0 0 10px;">${escapeHtml(content.spiceHeading)}</h2>
      <ul style="margin:0;padding-left:18px;color:#a3b2af;line-height:1.55;">${spiceItems}</ul>
    </section>
    <section style="margin:24px 0;padding-top:16px;border-top:1px solid #1c272b;">
      <h2 style="font-size:15px;letter-spacing:0.06em;text-transform:uppercase;color:#a3b2af;margin:0 0 10px;">${escapeHtml(content.culpritsHeading)}</h2>
      <ul style="list-style:none;margin:0;padding:0;">${culpritItems}</ul>
    </section>
    <section style="margin:24px 0;padding-top:16px;border-top:1px solid #1c272b;">
      <h2 style="font-size:15px;letter-spacing:0.06em;text-transform:uppercase;color:#a3b2af;margin:0 0 10px;">${escapeHtml(content.faqHeading)}</h2>
      <dl style="margin:0;">${faqItems}</dl>
    </section>
    <nav aria-label="${escapeHtml(content.languagesLabel)}" style="margin:24px 0 16px;padding-top:16px;border-top:1px solid #1c272b;font-size:13px;">${navLinks}</nav>
    <footer style="font-size:12px;color:#7e8e8a;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
      <span>${SITE_URL}</span>
      <span>${escapeHtml(content.footerTagline)}</span>
    </footer>
  </main>
</div>`;
}

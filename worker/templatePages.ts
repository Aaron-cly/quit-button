import {
  type LetterTemplate,
  SPICE_LEVEL_TO_SLUG,
  getTemplate,
  getTemplates,
  renderTemplateWithDefaults,
} from '../src/data/templateCatalog';
import { LOCALE_META, type Locale, getLocalePath } from '../src/i18n/locale';
import {
  type CulpritId,
  SPECIFIC_CULPRITS,
  type SpiceLevel,
  VALID_CULPRITS,
  VALID_SPICE_LEVELS,
} from '../src/types/protocol';
import {
  LOCALE_SEO_GEO_CONTENT,
  escapeHtml,
  getWorkerCulpritLabel,
  getWorkerSpiceInfo,
} from './seoGeo';
import { buildCanonicalSubpageUrl, renderSsrDocument } from './ssrShell';

interface TemplateUiCopy {
  hubTitle: string;
  hubDescription: string;
  hubEyebrow: string;
  hubHeading: string;
  hubLede: string;
  filterAll: string;
  filterByToneLabel: string;
  filterByTriggerLabel: string;
  browseByToneHeading: string;
  browseByTriggerHeading: string;
  featuredHeading: string;
  featuredSub: string;
  subjectLabel: string;
  copySubjectPrefix: string;
  copyBtn: string;
  copiedBtn: string;
  customizeBtn: string;
  viewAllFourTones: (culpritLabel: string) => string;
  viewToneCount: (count: number) => string;
  viewTriggerCount: string;
  spiceTitle: (spiceName: string) => string;
  spiceDescription: (spiceName: string, summary: string) => string;
  spiceHeading: (spiceName: string) => string;
  spiceLede: (spiceName: string, summary: string) => string;
  culpritTitle: (culpritLabel: string) => string;
  culpritDescription: (culpritLabel: string) => string;
  culpritHeading: (culpritLabel: string) => string;
  culpritLede: (culpritLabel: string) => string;
  culpritGeneralLede: string;
  otherTonesHeading: string;
  otherTriggersHeading: string;
  notePrivacy: string;
}

const TEMPLATE_UI_COPY: Record<Locale, TemplateUiCopy> = {
  en: {
    hubTitle: '36 Resignation Email Templates (HR-Safe to Unhinged) — The Quit Button',
    hubDescription:
      'Browse 36 free, ready-to-copy resignation email templates across 4 tone levels (HR-Safe, Ice Cold, Passive-Aggressive, Unhinged) and 8 workplace triggers. Zero sign-up.',
    hubEyebrow: 'RESIGNATION TEMPLATE LIBRARY · 36 DRAFTS',
    hubHeading: 'Resignation Email Templates',
    hubLede:
      '36 ready-to-edit resignation letters calibrated from polite HR-Safe notice to pure Unhinged group-chat catharsis. Copy any draft directly or open it in The Quit Button to customize names, last day, and export a 4:5 share card.',
    filterAll: 'All templates',
    filterByToneLabel: 'Browse by tone',
    filterByTriggerLabel: 'Browse by workplace trigger',
    browseByToneHeading: '4 tone ("spice") collections',
    browseByTriggerHeading: 'Browse by what pushed you over the edge',
    featuredHeading: 'Featured ready-to-copy drafts',
    featuredSub:
      'Start with all 4 General tones plus one sample per workplace trigger, or tap any category above to view every matching draft.',
    subjectLabel: 'Subject',
    copySubjectPrefix: 'Subject: ',
    copyBtn: 'Copy email',
    copiedBtn: 'Copied ✓',
    customizeBtn: 'Customize in The Quit Button →',
    viewAllFourTones: (label) => `View all 4 tones for ${label} →`,
    viewToneCount: (count) => `${count} templates →`,
    viewTriggerCount: '4 tones (HR-Safe → Unhinged) →',
    spiceTitle: (name) => `${name} Resignation Email Templates (9 Drafts) — The Quit Button`,
    spiceDescription: (name, summary) =>
      `9 free ${name} resignation email templates for general exits and 8 workplace triggers. ${summary} Copy directly or customize locally with zero sign-up.`,
    spiceHeading: (name) => `${name} Resignation Email Templates`,
    spiceLede: (name, summary) =>
      `${summary} Browse all 9 ${name} templates tailored for general resignation and 8 common workplace triggers.`,
    culpritTitle: (label) => `Resignation Email Templates for ${label} (4 Tones) — The Quit Button`,
    culpritDescription: (label) =>
      `4 free resignation email templates for ${label}, escalating from HR-Safe and Ice Cold to Passive-Aggressive and Unhinged. Copy or customize locally in seconds.`,
    culpritHeading: (label) => `Resignation Templates: ${label}`,
    culpritLede: (label) =>
      `Compare all 4 resignation email tones for ${label} — from a clean HR-Safe email you can actually send to an Unhinged draft best saved for the group chat.`,
    culpritGeneralLede:
      'Compare all 4 general resignation email tones — from a clean two-week notice ready for HR to an Unhinged vent draft.',
    otherTonesHeading: 'Switch tone level',
    otherTriggersHeading: 'Explore other workplace triggers',
    notePrivacy:
      'Placeholders (Alex, Jordan, in two weeks) can be personalized locally in The Quit Button — nothing is stored on our servers and no email is ever sent automatically.',
  },
  'zh-TW': {
    hubTitle: '36 款繁體中文離職信範本（人資安全到徹底失控）— 離職按鈕',
    hubDescription:
      '精選 36 款免費免註冊的繁體中文離職信範本，涵蓋 4 種嗆辣語氣（人資安全、極度冷漠、陰陽怪氣、徹底失控）與 8 種常見職場導火線，一鍵複製或線上自訂。',
    hubEyebrow: '離職信範本庫 · 共 36 款草稿',
    hubHeading: '繁體中文離職信範本庫',
    hubLede:
      '收錄 36 款可直接複製或套用的離職信草稿，從得體的「人資安全版」到群組吐苦水必備的「徹底失控版」。支援一鍵複製，也可直接帶入離職按鈕修改稱呼、最後工作日並匯出 4:5 分享圖卡。',
    filterAll: '全部範本',
    filterByToneLabel: '依嗆辣語氣分類',
    filterByTriggerLabel: '依職場導火線分類',
    browseByToneHeading: '4 種離職信嗆辣等級',
    browseByTriggerHeading: '依壓垮你的最後一根稻草挑選',
    featuredHeading: '精選可直接複製的離職信草稿',
    featuredSub:
      '先瀏覽 4 種通用離職信語氣與各導火線精選範例，或點擊上方分類一次查看全部 36 款完整範本。',
    subjectLabel: '主旨',
    copySubjectPrefix: '主旨：',
    copyBtn: '複製信件',
    copiedBtn: '已複製 ✓',
    customizeBtn: '在離職按鈕中自訂 →',
    viewAllFourTones: (label) => `查看「${label}」全部 4 種語氣 →`,
    viewToneCount: (count) => `共 ${count} 篇範本 →`,
    viewTriggerCount: '4 種語氣（人資安全 → 徹底失控）→',
    spiceTitle: (name) => `${name}離職信範本（9 款草稿）— 離職按鈕`,
    spiceDescription: (name, summary) =>
      `精選 9 款免費「${name}」繁體中文離職信範本，涵蓋通用與 8 種職場情境。${summary}免註冊即可複製或線上自訂。`,
    spiceHeading: (name) => `${name}離職信範本`,
    spiceLede: (name, summary) =>
      `${summary}以下整理全部 9 款「${name}」草稿，涵蓋通用離職與 8 種常見職場導火線。`,
    culpritTitle: (label) => `「${label}」離職信範本（4 種語氣）— 離職按鈕`,
    culpritDescription: (label) =>
      `專為「${label}」打造的 4 款免費繁體中文離職信範本，從人資安全版、極度冷漠版一路升級到陰陽怪氣版與徹底失控版。`,
    culpritHeading: (label) => `離職信範本：${label}`,
    culpritLede: (label) =>
      `一次比較針對「${label}」的 4 種離職信語氣——從可直接寄給主管的人資安全版，到純粹宣洩用的徹底失控版。`,
    culpritGeneralLede:
      '一次比較 4 種通用離職信語氣——從簡潔得體的標準離職申請，到徹底失控的爆走草稿。',
    otherTonesHeading: '切換其他嗆辣等級',
    otherTriggersHeading: '查看其他職場導火線',
    notePrivacy:
      '範本中的預設稱呼（主管、林小明、兩週後）點進「在離職按鈕中自訂」即可在本機即時替換，全程免註冊、零個資，也不會自動寄出信件。',
  },
  'zh-HK': {
    hubTitle: '36 款廣東話辭職信範本（HR 過關到爆煲劈炮）— 一鍵辭職',
    hubDescription:
      '精選 36 款免費免登記地道香港廣東話辭職信範本，分 4 級火爆程度（HR 過關、冷面公事、客氣串嘴、爆煲劈炮）同 8 大職場爆煲導火線，一鍵複製即用。',
    hubEyebrow: '廣東話辭職信範本庫 · 共 36 款',
    hubHeading: '廣東話辭職信範本庫',
    hubLede:
      '齊集 36 款香港打工仔專用辭職信草稿，由大方得體嘅「HR 過關版」去到 Group Chat 圍爐必備嘅「爆煲劈炮版」。可以直接複製，或者撳入一鍵辭職即時改老細名、Last Day 同整 4:5 分享圖卡。',
    filterAll: '全部範本',
    filterByToneLabel: '按火爆程度分類',
    filterByTriggerLabel: '按爆煲導火線分類',
    browseByToneHeading: '4 級辭職信火爆程度',
    browseByTriggerHeading: '按邊單嘢搞到你爆煲嚟揀',
    featuredHeading: '精選即抄即用辭職信草稿',
    featuredSub:
      '先睇 4 級通用辭職信同各款爆煲原因精選範例，或者撳上面分類一次過睇晒全部 36 款完整範本。',
    subjectLabel: '主旨',
    copySubjectPrefix: '主旨：',
    copyBtn: '複製電郵',
    copiedBtn: '已複製 ✓',
    customizeBtn: '喺一鍵辭職入面自訂 →',
    viewAllFourTones: (label) => `睇「${label}」全部 4 級語氣 →`,
    viewToneCount: (count) => `共 ${count} 款範本 →`,
    viewTriggerCount: '4 級語氣（HR 過關 → 爆煲劈炮）→',
    spiceTitle: (name) => `${name}廣東話辭職信範本（9 款草稿）— 一鍵辭職`,
    spiceDescription: (name, summary) =>
      `精選 9 款免費「${name}」香港廣東話辭職信範本，涵蓋通用同 8 種職場爆煲情境。${summary}免登記一鍵複製或線上改名。`,
    spiceHeading: (name) => `${name}辭職信範本`,
    spiceLede: (name, summary) =>
      `${summary}下面整理晒全部 9 款「${name}」草稿，涵蓋通用辭職同 8 大常見香港職場爆煲導火線。`,
    culpritTitle: (label) => `「${label}」廣東話辭職信範本（4 級語氣）— 一鍵辭職`,
    culpritDescription: (label) =>
      `專為「${label}」而設嘅 4 款免費香港廣東話辭職信範本，由 HR 過關、冷面公事升級到客氣串嘴同爆煲劈炮。`,
    culpritHeading: (label) => `辭職信範本：${label}`,
    culpritLede: (label) =>
      `一次過比較針對「${label}」嘅 4 級辭職信語氣——由直接寄得俾老細嘅 HR 過關版，去到純發洩用嘅爆煲劈炮版。`,
    culpritGeneralLede:
      '一次過比較 4 級通用廣東話辭職信語氣——由正式得體嘅標準辭職通知，去到爆煲劈炮草稿。',
    otherTonesHeading: '轉睇其他火爆程度',
    otherTriggersHeading: '睇埋其他職場爆煲導火線',
    notePrivacy:
      '草稿內嘅預設稱呼（老細、陳大文、兩個禮拜後）撳「喺一鍵辭職入面自訂」就可以喺自己瀏覽器即改，免登記零個人資料，絕唔會自動幫你寄信。',
  },
};

function buildCopyScript(copiedLabel: string): string {
  const escapedCopied = JSON.stringify(copiedLabel).replace(/</g, '\\u003c');
  return `(function(){
  var copiedText=${escapedCopied};
  document.addEventListener('click',function(e){
    var btn=e.target&&e.target.closest?e.target.closest('button[data-copy-text]'):null;
    if(!btn)return;
    var text=btn.getAttribute('data-copy-text')||'';
    var orig=btn.getAttribute('data-copy-label')||btn.textContent;
    function done(){
      btn.classList.add('is-copied');
      btn.textContent=copiedText;
      clearTimeout(btn._t);
      btn._t=setTimeout(function(){btn.classList.remove('is-copied');btn.textContent=orig;},1800);
    }
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    }else{fallback();}
    function fallback(){
      var ta=document.createElement('textarea');
      ta.value=text;ta.style.position='fixed';ta.style.opacity='0';
      document.body.appendChild(ta);ta.select();
      try{document.execCommand('copy');done();}finally{document.body.removeChild(ta);}
    }
  });
})();`;
}

function renderFilterBar(
  locale: Locale,
  active: { kind: 'hub' } | { kind: 'spice'; spice: SpiceLevel } | { kind: 'culprit'; culprit: CulpritId },
): string {
  const ui = TEMPLATE_UI_COPY[locale];
  const content = LOCALE_SEO_GEO_CONTENT[locale];
  const base = getLocalePath(locale);

  const tonePills = [
    `<a class="pill${active.kind === 'hub' ? ' is-active" aria-current="page' : ''}" href="${base}templates/">${escapeHtml(ui.filterAll)}</a>`,
    ...content.spiceLevels.map((sp) => {
      const slug = SPICE_LEVEL_TO_SLUG[sp.level];
      const isCurrent = active.kind === 'spice' && active.spice === sp.level;
      return `<a class="pill${isCurrent ? ' is-active" aria-current="page' : ''}" href="${base}templates/${slug}/"><span class="dot" style="background:${sp.color};"></span>${escapeHtml(sp.shortLabel)}</a>`;
    }),
  ].join('');

  const triggerPills = VALID_CULPRITS.map((culpritId) => {
    const label = getWorkerCulpritLabel(culpritId, locale);
    const isCurrent = active.kind === 'culprit' && active.culprit === culpritId;
    return `<a class="pill${isCurrent ? ' is-active" aria-current="page' : ''}" href="${base}templates/${culpritId}/">${escapeHtml(label)}</a>`;
  }).join('');

  return `
    <div style="margin:18px 0 22px;">
      <div class="section-label">${escapeHtml(ui.filterByToneLabel)}</div>
      <nav class="pill-row" aria-label="${escapeHtml(ui.filterByToneLabel)}">${tonePills}</nav>
      <div class="section-label" style="margin-top:14px;">${escapeHtml(ui.filterByTriggerLabel)}</div>
      <nav class="pill-row" aria-label="${escapeHtml(ui.filterByTriggerLabel)}">${triggerPills}</nav>
    </div>
  `;
}

function renderTemplateCard(
  template: LetterTemplate,
  locale: Locale,
  options?: { showViewAllLink?: boolean },
): string {
  const ui = TEMPLATE_UI_COPY[locale];
  const base = getLocalePath(locale);
  const rendered = renderTemplateWithDefaults(template, locale);
  const spiceInfo = getWorkerSpiceInfo(template.spice, locale);
  const spiceSlug = SPICE_LEVEL_TO_SLUG[template.spice];
  const culpritLabel = getWorkerCulpritLabel(template.culprit, locale);
  const copyPayload = `${ui.copySubjectPrefix}${rendered.subject}\n\n${rendered.body}`;
  const customizeHref = `${base}?culprit=${template.culprit}&amp;spice=${template.spice}&amp;draft=1`;

  const extraLink = options?.showViewAllLink
    ? `<a class="subtle mono" style="font-size:12px;margin-top:4px;display:inline-block;" href="${base}templates/${template.culprit}/">${escapeHtml(ui.viewAllFourTones(culpritLabel))}</a>`
    : '';

  return `<article class="card template-card" id="tpl-${template.culprit}-l${template.spice}">
    <div class="template-meta">
      <a class="badge" href="${base}templates/${spiceSlug}/">
        <span class="dot" style="background:${spiceInfo.color};"></span>
        <span>${escapeHtml(spiceInfo.label)}</span>
      </a>
      <a class="badge" href="${base}templates/${template.culprit}/">${escapeHtml(culpritLabel)}</a>
    </div>
    <div class="email-box">
      <div class="email-subject">
        <span class="email-subject-label">${escapeHtml(ui.subjectLabel)}:</span>
        <span>${escapeHtml(rendered.subject)}</span>
      </div>
      <p class="email-body">${escapeHtml(rendered.body)}</p>
    </div>
    <div class="btn-row" style="margin-top:4px;">
      <button
        type="button"
        class="btn btn-copy"
        data-copy-text="${escapeHtml(copyPayload)}"
        data-copy-label="${escapeHtml(ui.copyBtn)}"
      >${escapeHtml(ui.copyBtn)}</button>
      <a class="btn btn-primary" href="${customizeHref}">${escapeHtml(ui.customizeBtn)}</a>
    </div>
    ${extraLink}
  </article>`;
}

export function renderTemplatesHubPage(locale: Locale): string {
  const ui = TEMPLATE_UI_COPY[locale];
  const content = LOCALE_SEO_GEO_CONTENT[locale];
  const base = getLocalePath(locale);
  const canonicalUrl = buildCanonicalSubpageUrl(locale, 'templates/');
  const homeUrl = buildCanonicalSubpageUrl(locale, '');

  // Curated showcase: all 4 general tones + 1 rotating tone across each of the 8 specific triggers (12 templates total)
  const generalTemplates = VALID_SPICE_LEVELS.map((spice) =>
    getTemplate('general', spice, locale),
  );
  const triggerSamples = SPECIFIC_CULPRITS.map((culprit, idx) => {
    const spice = VALID_SPICE_LEVELS[idx % VALID_SPICE_LEVELS.length];
    return getTemplate(culprit, spice, locale);
  });
  const featuredTemplates = [...generalTemplates, ...triggerSamples];

  const toneCardsHtml = content.spiceLevels
    .map((sp) => {
      const slug = SPICE_LEVEL_TO_SLUG[sp.level];
      return `<a class="card card-link" href="${base}templates/${slug}/">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
          <span class="dot" style="background:${sp.color};"></span>
          <strong style="font-size:15px;">${escapeHtml(sp.label)}</strong>
        </div>
        <p class="muted" style="margin:0 0 10px;font-size:14px;">${escapeHtml(sp.summary)}</p>
        <span class="mono" style="font-size:12px;color:var(--stamp);">${escapeHtml(ui.viewToneCount(VALID_CULPRITS.length))}</span>
      </a>`;
    })
    .join('');

  const triggerCardsHtml = VALID_CULPRITS.map((culpritId) => {
    const label = getWorkerCulpritLabel(culpritId, locale);
    const sample = getTemplate(culpritId, 3, locale);
    const renderedSample = renderTemplateWithDefaults(sample, locale);
    return `<a class="card card-link" href="${base}templates/${culpritId}/">
      <h3>${escapeHtml(label)}</h3>
      <p class="muted" style="margin:4px 0 10px;font-size:13px;">“${escapeHtml(renderedSample.subject)}”</p>
      <span class="mono" style="font-size:12px;color:var(--stamp);">${escapeHtml(ui.viewTriggerCount)}</span>
    </a>`;
  }).join('');

  const bodyHtml = `
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="${base}">${escapeHtml(content.appName)}</a>
      <span aria-hidden="true">/</span>
      <span aria-current="page">${escapeHtml(content.navLinks.templates)}</span>
    </nav>
    <div class="eyebrow">${escapeHtml(ui.hubEyebrow)}</div>
    <h1>${escapeHtml(ui.hubHeading)}</h1>
    <p class="lede">${escapeHtml(ui.hubLede)}</p>
    ${renderFilterBar(locale, { kind: 'hub' })}

    <section class="section" style="margin-top:8px;">
      <h2>${escapeHtml(ui.browseByToneHeading)}</h2>
      <div class="grid grid-2">${toneCardsHtml}</div>
    </section>

    <section class="section">
      <h2>${escapeHtml(ui.browseByTriggerHeading)}</h2>
      <div class="grid grid-3">${triggerCardsHtml}</div>
    </section>

    <section class="section">
      <h2>${escapeHtml(ui.featuredHeading)}</h2>
      <p class="muted" style="margin:0 0 16px;font-size:14px;">${escapeHtml(ui.featuredSub)}</p>
      <div class="grid">${featuredTemplates
        .map((tpl) =>
          renderTemplateCard(tpl, locale, { showViewAllLink: tpl.culprit !== 'general' }),
        )
        .join('')}</div>
      <p class="subtle" style="font-size:13px;margin:18px 0 0;">${escapeHtml(ui.notePrivacy)}</p>
    </section>
  `;

  const allCategoryUrls = [
    ...content.spiceLevels.map((sp) => ({
      name: sp.label,
      url: buildCanonicalSubpageUrl(locale, `templates/${SPICE_LEVEL_TO_SLUG[sp.level]}/`),
    })),
    ...VALID_CULPRITS.map((culpritId) => ({
      name: getWorkerCulpritLabel(culpritId, locale),
      url: buildCanonicalSubpageUrl(locale, `templates/${culpritId}/`),
    })),
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonicalUrl}#collection`,
        url: canonicalUrl,
        name: ui.hubTitle,
        description: ui.hubDescription,
        inLanguage: LOCALE_META[locale].htmlLang,
      },
      {
        '@type': 'ItemList',
        name: ui.hubHeading,
        numberOfItems: allCategoryUrls.length,
        itemListElement: allCategoryUrls.map((entry, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: entry.name,
          url: entry.url,
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: content.appName, item: homeUrl },
          { '@type': 'ListItem', position: 2, name: content.navLinks.templates, item: canonicalUrl },
        ],
      },
    ],
  };

  return renderSsrDocument({
    locale,
    subpath: 'templates/',
    activeNav: 'templates',
    title: ui.hubTitle,
    description: ui.hubDescription,
    jsonLd,
    bodyHtml,
    inlineScript: buildCopyScript(ui.copiedBtn),
  });
}

export function renderTemplatesSpicePage(locale: Locale, spice: SpiceLevel): string {
  const ui = TEMPLATE_UI_COPY[locale];
  const content = LOCALE_SEO_GEO_CONTENT[locale];
  const base = getLocalePath(locale);
  const spiceInfo = getWorkerSpiceInfo(spice, locale);
  const slug = SPICE_LEVEL_TO_SLUG[spice];
  const subpath = `templates/${slug}/`;
  const canonicalUrl = buildCanonicalSubpageUrl(locale, subpath);
  const homeUrl = buildCanonicalSubpageUrl(locale, '');
  const hubUrl = buildCanonicalSubpageUrl(locale, 'templates/');

  const matchingTemplates = getTemplates(locale).filter((tpl) => tpl.spice === spice);

  const bodyHtml = `
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="${base}">${escapeHtml(content.appName)}</a>
      <span aria-hidden="true">/</span>
      <a href="${base}templates/">${escapeHtml(content.navLinks.templates)}</a>
      <span aria-hidden="true">/</span>
      <span aria-current="page">${escapeHtml(spiceInfo.shortLabel)}</span>
    </nav>
    <div class="eyebrow"><span class="dot" style="background:${spiceInfo.color};"></span>${escapeHtml(spiceInfo.label)}</div>
    <h1>${escapeHtml(ui.spiceHeading(spiceInfo.shortLabel))}</h1>
    <p class="lede">${escapeHtml(ui.spiceLede(spiceInfo.shortLabel, spiceInfo.summary))}</p>
    ${renderFilterBar(locale, { kind: 'spice', spice })}

    <section class="grid" aria-label="${escapeHtml(spiceInfo.label)}">
      ${matchingTemplates
        .map((tpl) => renderTemplateCard(tpl, locale, { showViewAllLink: true }))
        .join('')}
    </section>

    <p class="subtle" style="font-size:13px;margin:20px 0 0;">${escapeHtml(ui.notePrivacy)}</p>
  `;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonicalUrl}#collection`,
        url: canonicalUrl,
        name: ui.spiceTitle(spiceInfo.shortLabel),
        description: ui.spiceDescription(spiceInfo.shortLabel, spiceInfo.summary),
        inLanguage: LOCALE_META[locale].htmlLang,
      },
      {
        '@type': 'ItemList',
        name: ui.spiceHeading(spiceInfo.shortLabel),
        numberOfItems: matchingTemplates.length,
        itemListElement: matchingTemplates.map((tpl, idx) => {
          const rendered = renderTemplateWithDefaults(tpl, locale);
          return {
            '@type': 'ListItem',
            position: idx + 1,
            name: `${getWorkerCulpritLabel(tpl.culprit, locale)} — ${rendered.subject}`,
            url: `${canonicalUrl}#tpl-${tpl.culprit}-l${tpl.spice}`,
          };
        }),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: content.appName, item: homeUrl },
          { '@type': 'ListItem', position: 2, name: content.navLinks.templates, item: hubUrl },
          { '@type': 'ListItem', position: 3, name: spiceInfo.shortLabel, item: canonicalUrl },
        ],
      },
    ],
  };

  return renderSsrDocument({
    locale,
    subpath,
    activeNav: 'templates',
    title: ui.spiceTitle(spiceInfo.shortLabel),
    description: ui.spiceDescription(spiceInfo.shortLabel, spiceInfo.summary),
    jsonLd,
    bodyHtml,
    inlineScript: buildCopyScript(ui.copiedBtn),
  });
}

export function renderTemplatesCulpritPage(locale: Locale, culprit: CulpritId): string {
  const ui = TEMPLATE_UI_COPY[locale];
  const content = LOCALE_SEO_GEO_CONTENT[locale];
  const base = getLocalePath(locale);
  const culpritLabel = getWorkerCulpritLabel(culprit, locale);
  const subpath = `templates/${culprit}/`;
  const canonicalUrl = buildCanonicalSubpageUrl(locale, subpath);
  const homeUrl = buildCanonicalSubpageUrl(locale, '');
  const hubUrl = buildCanonicalSubpageUrl(locale, 'templates/');

  const matchingTemplates = VALID_SPICE_LEVELS.map((spice) =>
    getTemplate(culprit, spice, locale),
  );
  const lede =
    culprit === 'general' ? ui.culpritGeneralLede : ui.culpritLede(culpritLabel);

  const bodyHtml = `
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="${base}">${escapeHtml(content.appName)}</a>
      <span aria-hidden="true">/</span>
      <a href="${base}templates/">${escapeHtml(content.navLinks.templates)}</a>
      <span aria-hidden="true">/</span>
      <span aria-current="page">${escapeHtml(culpritLabel)}</span>
    </nav>
    <div class="eyebrow eyebrow-red">${escapeHtml(culpritLabel)}</div>
    <h1>${escapeHtml(ui.culpritHeading(culpritLabel))}</h1>
    <p class="lede">${escapeHtml(lede)}</p>
    ${renderFilterBar(locale, { kind: 'culprit', culprit })}

    <section class="grid" aria-label="${escapeHtml(culpritLabel)}">
      ${matchingTemplates.map((tpl) => renderTemplateCard(tpl, locale)).join('')}
    </section>

    <p class="subtle" style="font-size:13px;margin:20px 0 0;">${escapeHtml(ui.notePrivacy)}</p>
  `;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonicalUrl}#collection`,
        url: canonicalUrl,
        name: ui.culpritTitle(culpritLabel),
        description: ui.culpritDescription(culpritLabel),
        inLanguage: LOCALE_META[locale].htmlLang,
      },
      {
        '@type': 'ItemList',
        name: ui.culpritHeading(culpritLabel),
        numberOfItems: matchingTemplates.length,
        itemListElement: matchingTemplates.map((tpl, idx) => {
          const rendered = renderTemplateWithDefaults(tpl, locale);
          const spiceInfo = getWorkerSpiceInfo(tpl.spice, locale);
          return {
            '@type': 'ListItem',
            position: idx + 1,
            name: `${spiceInfo.label} — ${rendered.subject}`,
            url: `${canonicalUrl}#tpl-${tpl.culprit}-l${tpl.spice}`,
          };
        }),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: content.appName, item: homeUrl },
          { '@type': 'ListItem', position: 2, name: content.navLinks.templates, item: hubUrl },
          { '@type': 'ListItem', position: 3, name: culpritLabel, item: canonicalUrl },
        ],
      },
    ],
  };

  return renderSsrDocument({
    locale,
    subpath,
    activeNav: 'templates',
    title: ui.culpritTitle(culpritLabel),
    description: ui.culpritDescription(culpritLabel),
    jsonLd,
    bodyHtml,
    inlineScript: buildCopyScript(ui.copiedBtn),
  });
}

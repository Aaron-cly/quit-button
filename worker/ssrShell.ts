import { SITE_URL } from '../src/config';
import {
  DOCUMENT_SEO_META,
  LOCALE_META,
  type Locale,
  SUPPORTED_LOCALES,
  getCanonicalLocaleUrl,
  getLocalePath,
  getOgImageUrl,
} from '../src/i18n/locale';
import { LOCALE_SEO_GEO_CONTENT, escapeHtml, serializeJsonLd } from './seoGeo';

export type ActiveSsrNav = 'templates' | 'pulse' | 'about' | 'none';

export interface SsrDocumentOptions {
  locale: Locale;
  /** Trailing-slash subpath after `/{locale}/`, e.g. `pulse/`, `about/`, `templates/`, `templates/micromanager/` */
  subpath: string;
  activeNav: ActiveSsrNav;
  title: string;
  description: string;
  ogType?: 'website' | 'article';
  robots?: string;
  jsonLd?: unknown;
  bodyHtml: string;
  inlineScript?: string;
  /** Set false on 404 pages so canonical/hreflang links aren't emitted for broken URLs */
  includeAlternates?: boolean;
}

const SHARED_SSR_CSS = `
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;padding:0;min-height:100%;background:#0d1316;color:#e1e9e6;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;overflow-x:clip}
:root{
  --paper:#0d1316;--wall-top:#10191e;--wall-bottom:#0b1115;--card:#141d21;--card2:#1a2428;
  --ink:#e1e9e6;--ink2:#a3b2af;--ink3:#7e8e8a;--rule:#263439;--rule2:#1c272b;
  --accent:#ff3b1f;--accent-soft:rgba(255,59,31,0.16);--stamp:#4cc0af;--stamp-soft:rgba(76,192,175,0.14);
  --good:#5cc38b;--warn:#e2b04c;
  --f-display:Georgia,"Iowan Old Style","Palatino Linotype","PingFang TC","PingFang HK","Noto Serif TC","Noto Sans TC","Noto Sans HK","Microsoft JhengHei",ui-serif,serif;
  --f-body:ui-sans-serif,-apple-system,BlinkMacSystemFont,"PingFang TC","PingFang HK","Noto Sans TC","Noto Sans HK","Microsoft JhengHei","Segoe UI",Roboto,sans-serif;
  --f-mono:ui-monospace,"SF Mono",SFMono-Regular,Menlo,Monaco,Consolas,"PingFang TC","PingFang HK",monospace;
}
:lang(zh-Hant-HK){
  --f-display:Georgia,"Iowan Old Style","Palatino Linotype","PingFang HK","Noto Sans HK","PingFang TC","Noto Serif TC","Microsoft JhengHei",ui-serif,serif;
  --f-body:ui-sans-serif,-apple-system,BlinkMacSystemFont,"PingFang HK","Noto Sans HK","PingFang TC","Microsoft JhengHei","Segoe UI",Roboto,sans-serif;
}
body{font-family:var(--f-body);line-height:1.6}
a{color:inherit;text-decoration:none}
a:focus-visible,button:focus-visible{outline:2px solid var(--stamp);outline-offset:2px}
.shell{max-width:960px;margin:0 auto;min-height:100dvh;display:flex;flex-direction:column;background:var(--paper)}
@media(min-width:768px){
  .shell{margin:24px auto;min-height:calc(100dvh - 48px);border:1px solid var(--rule);border-radius:16px;overflow:hidden;box-shadow:0 2px 0 rgba(0,0,0,0.4),0 18px 40px -14px rgba(0,0,0,0.75)}
}
.topbar{background:var(--wall-top);border-bottom:1px solid var(--rule2);padding:12px 16px;display:flex;flex-direction:column;gap:10px}
@media(min-width:640px){
  .topbar{padding:14px 28px;flex-direction:row;align-items:center;justify-content:space-between;gap:16px}
}
.topbar-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
.brand{display:inline-flex;align-items:center;gap:8px;font-family:var(--f-display);font-weight:700;font-size:18px;letter-spacing:-0.02em;min-height:36px}
.brand-dot{width:10px;height:10px;border-radius:999px;background:var(--accent);box-shadow:0 0 10px rgba(255,59,31,0.55);flex:0 0 auto}
.lang-switch{display:inline-flex;align-items:center;gap:4px;font-family:var(--f-mono);font-size:12px}
.lang-pill{display:inline-flex;align-items:center;justify-content:center;min-height:32px;padding:0 9px;border-radius:999px;border:1px solid var(--rule);color:var(--ink2);transition:background-color 140ms ease,color 140ms ease,border-color 140ms ease}
.lang-pill:hover{border-color:var(--ink2);color:var(--ink)}
.lang-pill.is-active{background:var(--ink);color:var(--paper);border-color:var(--ink);font-weight:600}
.primary-nav{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.nav-link{display:inline-flex;align-items:center;min-height:36px;padding:0 12px;border-radius:999px;border:1px solid transparent;font-size:13px;font-weight:500;color:var(--ink2);transition:all 140ms ease}
.nav-link:hover{color:var(--ink);background:var(--card)}
.nav-link.is-active{color:var(--ink);background:var(--card2);border-color:var(--rule)}
.nav-link.is-cta{background:var(--accent-soft);border-color:rgba(255,59,31,0.38);color:#ff846e}
.nav-link.is-cta:hover{background:rgba(255,59,31,0.24);color:#ffd2c9}
.content{flex:1;background:linear-gradient(180deg,var(--wall-top) 0%,var(--wall-bottom) 100%);padding:22px 16px 36px}
@media(min-width:640px){.content{padding:32px 28px 48px}}
.breadcrumbs{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-family:var(--f-mono);font-size:12px;color:var(--ink3);margin:0 0 14px}
.breadcrumbs a:hover{color:var(--ink)}
.eyebrow{display:inline-flex;align-items:center;gap:8px;font-family:var(--f-mono);font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:var(--stamp);background:var(--stamp-soft);border:1px solid rgba(76,192,175,0.25);padding:4px 10px;border-radius:999px;margin-bottom:12px}
.eyebrow-red{color:#ff846e;background:var(--accent-soft);border-color:rgba(255,59,31,0.3)}
h1{font-family:var(--f-display);font-weight:700;letter-spacing:-0.025em;line-height:1.1;font-size:clamp(28px,5.5vw,44px);margin:0 0 12px;color:var(--ink)}
h2{font-family:var(--f-display);font-weight:700;letter-spacing:-0.015em;line-height:1.25;font-size:clamp(20px,3.6vw,26px);margin:0 0 12px;color:var(--ink)}
h3{font-size:16px;font-weight:600;line-height:1.35;margin:0 0 6px;color:var(--ink)}
.lede{font-size:15px;line-height:1.65;color:var(--ink2);max-width:58ch;margin:0 0 20px}
@media(min-width:640px){.lede{font-size:16px}}
.section{margin-top:28px;padding-top:24px;border-top:1px solid var(--rule2)}
.section-label{font-family:var(--f-mono);font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:var(--ink3);margin:0 0 10px}
.grid{display:grid;gap:14px}
.grid-2{grid-template-columns:1fr}
.grid-3{grid-template-columns:1fr}
@media(min-width:640px){
  .grid-2{grid-template-columns:repeat(2,minmax(0,1fr))}
  .grid-3{grid-template-columns:repeat(3,minmax(0,1fr))}
}
.card{background:var(--card);border:1px solid var(--rule);border-radius:14px;padding:16px}
@media(min-width:640px){.card{padding:20px}}
.card-link{display:block;transition:border-color 140ms ease,transform 140ms ease,background-color 140ms ease}
.card-link:hover{border-color:#3a4e56;background:var(--card2);transform:translateY(-1px)}
.kpi-val{font-family:var(--f-mono);font-size:clamp(28px,6vw,40px);font-weight:700;letter-spacing:-0.03em;line-height:1.05;color:var(--ink);margin:6px 0 4px}
.kpi-val-accent{color:var(--accent)}
.kpi-label{font-family:var(--f-mono);font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:var(--ink3)}
.kpi-sub{font-size:13px;color:var(--ink2);margin:4px 0 0}
.pill-row{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}
.pill{display:inline-flex;align-items:center;gap:6px;min-height:38px;padding:6px 12px;border-radius:999px;border:1px solid var(--rule);background:var(--card);color:var(--ink2);font-size:13px;font-weight:500;transition:all 140ms ease}
.pill:hover{border-color:var(--ink2);color:var(--ink);background:var(--card2)}
.pill.is-active{background:var(--ink);color:var(--paper);border-color:var(--ink);font-weight:600}
.dot{width:8px;height:8px;border-radius:999px;flex:0 0 auto}
.btn-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 16px;border-radius:10px;border:1px solid var(--rule);background:var(--card2);color:var(--ink);font-family:var(--f-body);font-size:14px;font-weight:600;cursor:pointer;transition:all 140ms ease;text-align:center}
.btn:hover{border-color:var(--ink2);filter:brightness(1.08)}
.btn-primary{background:var(--accent);border-color:var(--accent);color:#fff}
.btn-primary:hover{border-color:#ff634c;filter:brightness(1.08)}
.btn-copy.is-copied{background:rgba(92,195,139,0.16);border-color:var(--good);color:#8ce4b3}
.template-card{display:flex;flex-direction:column;gap:12px}
.template-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-family:var(--f-mono);font-size:11px;text-transform:uppercase;letter-spacing:0.05em}
.badge{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;border:1px solid var(--rule);background:var(--card2);color:var(--ink2)}
.email-box{background:#0b1114;border:1px solid var(--rule2);border-radius:10px;padding:14px;font-size:14px;line-height:1.65;color:var(--ink)}
.email-subject{font-weight:600;padding-bottom:10px;margin-bottom:10px;border-bottom:1px solid var(--rule2);color:var(--ink)}
.email-subject-label{font-family:var(--f-mono);font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:var(--ink3);margin-right:6px}
.email-body{white-space:pre-line;color:#cdd8d4;margin:0;word-break:break-word}
.bar-track{height:8px;background:#0b1114;border-radius:999px;overflow:hidden;border:1px solid var(--rule2);margin-top:8px}
.bar-fill{height:100%;background:linear-gradient(90deg,var(--accent),#ff6b4a);border-radius:999px}
.rank-row{display:flex;flex-direction:column;gap:6px;padding:14px 0;border-bottom:1px solid var(--rule2)}
.rank-row:last-child{border-bottom:0;padding-bottom:0}
.rank-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}
.rank-meta{display:flex;align-items:center;gap:10px;font-family:var(--f-mono);font-size:12px;color:var(--ink2)}
.dispatch-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.dispatch-item{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:10px;background:#0b1114;border:1px solid var(--rule2);font-size:13px}
.mono{font-family:var(--f-mono)}
.muted{color:var(--ink2)}
.subtle{color:var(--ink3)}
.faq-list{display:flex;flex-direction:column;gap:12px;margin:0}
.faq-item{background:var(--card);border:1px solid var(--rule);border-radius:12px;padding:16px}
.faq-item dt{font-weight:600;font-size:15px;color:var(--ink);margin:0 0 6px}
.faq-item dd{margin:0;font-size:14px;line-height:1.65;color:var(--ink2)}
.list-clean{margin:0;padding-left:20px;color:var(--ink2)}
.list-clean li{margin:6px 0}
.footer{background:var(--paper);border-top:1px solid var(--rule2);padding:16px;padding-bottom:max(16px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;font-family:var(--f-mono);font-size:12px;color:var(--ink3)}
@media(min-width:640px){
  .footer{padding:16px 28px;flex-direction:row;align-items:center;justify-content:space-between}
}
.footer-links{display:flex;flex-wrap:wrap;align-items:center;gap:14px}
.footer-links a{color:var(--ink2);padding:4px 0}
.footer-links a:hover{color:var(--ink)}
`;

export function buildCanonicalSubpageUrl(locale: Locale, subpath: string): string {
  const cleanSubpath = subpath.replace(/^\/+/, '');
  return `${getCanonicalLocaleUrl(locale)}${cleanSubpath}`;
}

export function buildRelativeSubpagePath(locale: Locale, subpath: string): string {
  const cleanSubpath = subpath.replace(/^\/+/, '');
  return `${getLocalePath(locale)}${cleanSubpath}`;
}

export function renderSsrDocument(options: SsrDocumentOptions): string {
  const {
    locale,
    subpath,
    activeNav,
    title,
    description,
    ogType = 'website',
    robots,
    jsonLd,
    bodyHtml,
    inlineScript,
    includeAlternates = true,
  } = options;

  const seo = DOCUMENT_SEO_META[locale];
  const content = LOCALE_SEO_GEO_CONTENT[locale];
  const localeMeta = LOCALE_META[locale];
  const canonicalUrl = buildCanonicalSubpageUrl(locale, subpath);
  const xDefaultUrl = buildCanonicalSubpageUrl('en', subpath);
  const ogImageUrl = getOgImageUrl(locale);
  const base = getLocalePath(locale);

  const altLocaleTags = SUPPORTED_LOCALES.filter((loc) => loc !== locale)
    .map((loc) => `<meta property="og:locale:alternate" content="${LOCALE_META[loc].ogLocale}" />`)
    .join('\n    ');

  const alternateHeadTags = includeAlternates
    ? [
        `<link rel="canonical" href="${canonicalUrl}" />`,
        ...SUPPORTED_LOCALES.map(
          (loc) =>
            `<link rel="alternate" hreflang="${LOCALE_META[loc].htmlLang}" href="${buildCanonicalSubpageUrl(loc, subpath)}" />`,
        ),
        `<link rel="alternate" hreflang="x-default" href="${xDefaultUrl}" />`,
      ].join('\n    ')
    : '';

  const robotsTag = robots ? `<meta name="robots" content="${escapeHtml(robots)}" />` : '';
  const jsonLdTag = jsonLd
    ? `<script type="application/ld+json">${serializeJsonLd(jsonLd)}</script>`
    : '';

  const langSwitchLinks = SUPPORTED_LOCALES.map((loc) => {
    const meta = LOCALE_META[loc];
    const href = includeAlternates ? buildRelativeSubpagePath(loc, subpath) : getLocalePath(loc);
    const active = loc === locale ? ' is-active" aria-current="page' : '';
    return `<a class="lang-pill${active}" href="${href}" hreflang="${meta.htmlLang}">${escapeHtml(meta.shortLabel)}</a>`;
  }).join('');

  const scriptTag = inlineScript ? `<script>${inlineScript}</script>` : '';

  return `<!doctype html>
<html lang="${localeMeta.htmlLang}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#0d1316" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    ${robotsTag}
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="icon" type="image/x-icon" href="/favicon.ico" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <meta property="og:type" content="${ogType}" />
    <meta property="og:url" content="${canonicalUrl}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:site_name" content="${escapeHtml(seo.ogSiteName)}" />
    <meta property="og:locale" content="${localeMeta.ogLocale}" />
    ${altLocaleTags}
    <meta property="og:image" content="${ogImageUrl}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapeHtml(seo.ogImageAlt)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${canonicalUrl}" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${ogImageUrl}" />
    <meta name="twitter:image:alt" content="${escapeHtml(seo.ogImageAlt)}" />
    ${alternateHeadTags}
    ${jsonLdTag}
    <style>${SHARED_SSR_CSS}</style>
  </head>
  <body>
    <div class="shell">
      <header class="topbar">
        <div class="topbar-row">
          <a class="brand" href="${base}">
            <span class="brand-dot" aria-hidden="true"></span>
            <span>${escapeHtml(content.appName)}</span>
          </a>
          <nav class="lang-switch" aria-label="${escapeHtml(content.languagesLabel)}">${langSwitchLinks}</nav>
        </div>
        <nav class="primary-nav" aria-label="Main navigation">
          <a class="nav-link is-cta" href="${base}">${escapeHtml(content.navLinks.button)}</a>
          <a class="nav-link${activeNav === 'templates' ? ' is-active" aria-current="page' : ''}" href="${base}templates/">${escapeHtml(content.navLinks.templates)}</a>
          <a class="nav-link${activeNav === 'pulse' ? ' is-active" aria-current="page' : ''}" href="${base}pulse/">${escapeHtml(content.navLinks.pulse)}</a>
          <a class="nav-link${activeNav === 'about' ? ' is-active" aria-current="page' : ''}" href="${base}about/">${escapeHtml(content.navLinks.about)}</a>
        </nav>
      </header>
      <main class="content">
        ${bodyHtml}
      </main>
      <footer class="footer">
        <div class="footer-links">
          <span>${SITE_URL}</span>
          <a href="${base}">${escapeHtml(content.navLinks.button)}</a>
          <a href="${base}templates/">${escapeHtml(content.navLinks.templates)}</a>
          <a href="${base}pulse/">${escapeHtml(content.navLinks.pulse)}</a>
          <a href="${base}about/">${escapeHtml(content.navLinks.about)}</a>
          <a href="/llms.txt">llms.txt</a>
        </div>
        <span>${escapeHtml(content.footerTagline)}</span>
      </footer>
    </div>
    ${scriptTag}
  </body>
</html>`;
}

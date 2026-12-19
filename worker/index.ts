import { API_STATE_EDGE_CACHE_SECONDS, SITE_URL } from '../src/config';
import {
  DOCUMENT_SEO_META,
  type Locale,
  getLocalePath,
  resolveLocaleFromCountry,
} from '../src/i18n/locale';
import {
  type InitStatePayload,
  type WireInitMessage,
  decodeWireInit,
} from '../src/types/protocol';
import {
  buildAssetFetchHeaders,
  buildHtmlResponseMetadata,
  resolveHtmlRouteDecision,
} from './localeRouting';
import { renderAboutPage, renderNotFoundPage, renderPulsePage } from './pulseAndAboutPages';
import { QuitHubDO } from './quitHub';
import { buildSitemapXml } from './sitemap';
import {
  renderTemplatesCulpritPage,
  renderTemplatesHubPage,
  renderTemplatesSpicePage,
} from './templatePages';

export { QuitHubDO };

export interface Env {
  QUIT_HUB: DurableObjectNamespace<QuitHubDO>;
  ASSETS: Fetcher;
}

const STATIC_ASSET_EXT_RE =
  /\.(?:js|mjs|cjs|css|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|json|txt|xml|pdf|mp3|wav)$/i;

function isLocalHostname(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

function resolveRequestCountry(request: Request, url: URL): string | undefined {
  if (isLocalHostname(url.hostname)) {
    const devCountry = url.searchParams.get('country');
    if (devCountry) return devCountry;
  }
  const cf = (request as Request & { cf?: IncomingRequestCfProperties }).cf;
  return typeof cf?.country === 'string' ? cf.country : undefined;
}

function htmlResponse(
  html: string,
  method: string,
  options: {
    status?: number;
    cacheControl: string;
    vary?: string;
    robotsHeader?: string;
  },
): Response {
  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': options.cacheControl,
  });
  if (options.vary) {
    headers.set('Vary', options.vary);
  }
  if (options.robotsHeader) {
    headers.set('X-Robots-Tag', options.robotsHeader);
  }
  return new Response(method === 'HEAD' ? null : html, {
    status: options.status ?? 200,
    headers,
  });
}

function rewriteDocumentForLocale(
  response: Response,
  defaultLocale: Locale,
  seoLocale: Locale,
  isCanonicalLocaleRoute: boolean,
): Response {
  const seo = DOCUMENT_SEO_META[seoLocale];
  const {
    canonicalUrl,
    ogImageUrl,
    ogImageAlt,
    cacheControl,
    vary,
    headTagsHtml,
    initialRootHtml,
  } = buildHtmlResponseMetadata({
    isCanonicalLocaleRoute,
    defaultLocale,
    seoLocale,
  });

  const headers = new Headers(response.headers);
  headers.set('Cache-Control', cacheControl);
  if (vary) {
    headers.set('Vary', vary);
  } else {
    headers.delete('Vary');
  }

  const rewritten = new HTMLRewriter()
    .on('html', {
      element(el) {
        el.setAttribute('lang', seo.htmlLang);
      },
    })
    .on('head', {
      element(el) {
        el.append(headTagsHtml, {
          html: true,
        });
      },
    })
    .on('title', {
      element(el) {
        el.setInnerContent(seo.title);
      },
    })
    .on('meta[name="description"]', {
      element(el) {
        el.setAttribute('content', seo.description);
      },
    })
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute('content', canonicalUrl);
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute('content', seo.ogTitle);
      },
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute('content', seo.ogDescription);
      },
    })
    .on('meta[property="og:site_name"]', {
      element(el) {
        el.setAttribute('content', seo.ogSiteName);
      },
    })
    .on('meta[property="og:image"]', {
      element(el) {
        el.setAttribute('content', ogImageUrl);
      },
    })
    .on('meta[property="og:image:alt"]', {
      element(el) {
        el.setAttribute('content', ogImageAlt);
      },
    })
    .on('meta[name="twitter:url"]', {
      element(el) {
        el.setAttribute('content', canonicalUrl);
      },
    })
    .on('meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute('content', seo.twitterTitle);
      },
    })
    .on('meta[name="twitter:description"]', {
      element(el) {
        el.setAttribute('content', seo.twitterDescription);
      },
    })
    .on('meta[name="twitter:image"]', {
      element(el) {
        el.setAttribute('content', ogImageUrl);
      },
    })
    .on('meta[name="twitter:image:alt"]', {
      element(el) {
        el.setAttribute('content', ogImageAlt);
      },
    })
    .on('#root', {
      element(el) {
        el.setInnerContent(initialRootHtml, { html: true });
      },
    })
    .transform(
      new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      }),
    );

  return rewritten;
}

function isOriginAllowed(request: Request, requestUrl: URL): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) {
    // Allow non-browser / dev tooling requests only on localhost;
    // production /ws and POST /api/* must include a valid Origin header.
    return isLocalHostname(requestUrl.hostname);
  }

  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }

  const host = originUrl.hostname.toLowerCase();
  const configured = SITE_URL.toLowerCase();

  return (
    host === requestUrl.hostname.toLowerCase() ||
    host === configured ||
    host === `www.${configured}` ||
    isLocalHostname(host)
  );
}

async function fetchEdgeCachedStateResponse(
  origin: string,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const stateUrl = new URL('/api/state', origin).toString();
  const cacheKey = new Request(stateUrl, { method: 'GET' });

  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      return cached;
    }
  }

  const id = env.QUIT_HUB.idFromName('global');
  const stub = env.QUIT_HUB.get(id);
  const upstream = await stub.fetch(cacheKey);

  if (!upstream.ok) {
    return upstream;
  }

  const headers = new Headers(upstream.headers);
  headers.set(
    'Cache-Control',
    `public, max-age=0, s-maxage=${API_STATE_EDGE_CACHE_SECONDS}`,
  );
  const cacheable = new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers,
  });

  if (cache) {
    ctx.waitUntil(cache.put(cacheKey, cacheable.clone()));
  }

  return cacheable;
}

async function loadPulseState(
  origin: string,
  env: Env,
  ctx: ExecutionContext,
  nowMs: number,
): Promise<InitStatePayload> {
  const fallback: InitStatePayload = {
    type: 'init',
    wantToQuit24h: 0,
    allTimePresses: 0,
    activeUsers: null,
    lastSignalAt: null,
    recentEvents: [],
    topCulprits: [],
  };

  try {
    const resp = await fetchEdgeCachedStateResponse(origin, env, ctx);
    if (!resp.ok) return fallback;
    const raw = (await resp.json()) as Partial<WireInitMessage>;
    if (raw && raw.t === 'i') {
      return decodeWireInit(raw as WireInitMessage, nowMs);
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    const isRealtimeRoute =
      url.pathname === '/ws' ||
      url.pathname === '/api/state' ||
      url.pathname === '/api/press' ||
      url.pathname === '/api/enrich';

    if (isRealtimeRoute) {
      const requiresOriginCheck =
        url.pathname === '/ws' ||
        (request.method === 'POST' && url.pathname.startsWith('/api/'));

      if (requiresOriginCheck && !isOriginAllowed(request, url)) {
        return new Response(JSON.stringify({ error: 'Forbidden origin' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        });
      }

      // Edge-cache GET /api/state for 3s per Cloudflare PoP to shield the DO from HTTP fallback floods
      if (url.pathname === '/api/state' && request.method === 'GET') {
        return fetchEdgeCachedStateResponse(url.origin, env, ctx);
      }

      const id = env.QUIT_HUB.idFromName('global');
      const stub = env.QUIT_HUB.get(id);
      return stub.fetch(request);
    }

    if (request.method === 'GET' || request.method === 'HEAD') {
      const route = resolveHtmlRouteDecision(url);

      if (route.kind === 'sitemap') {
        const xml = buildSitemapXml();
        return new Response(request.method === 'HEAD' ? null : xml, {
          status: 200,
          headers: {
            'Content-Type': 'application/xml; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
          },
        });
      }

      if (route.kind === 'redirect') {
        return new Response(null, {
          status: route.status,
          headers: {
            Location: route.location,
            'Cache-Control': 'public, max-age=3600',
          },
        });
      }

      if (route.kind === 'geo-redirect') {
        const country = resolveRequestCountry(request, url);
        const defaultLocale = resolveLocaleFromCountry(country);
        const targetLocation = `${url.origin}${getLocalePath(defaultLocale)}${route.subpath}${route.search}`;
        return new Response(null, {
          status: route.status,
          headers: {
            Location: targetLocation,
            Vary: 'CF-IPCountry',
            'Cache-Control': 'private, no-store',
          },
        });
      }

      if (route.kind === 'pulse') {
        const nowMs = Date.now();
        const state = await loadPulseState(url.origin, env, ctx, nowMs);
        return htmlResponse(renderPulsePage(route.locale, state, nowMs), request.method, {
          cacheControl: 'public, max-age=15, s-maxage=30',
        });
      }

      if (route.kind === 'about') {
        return htmlResponse(renderAboutPage(route.locale), request.method, {
          cacheControl: 'public, max-age=300, s-maxage=3600',
        });
      }

      if (route.kind === 'templates-hub') {
        return htmlResponse(renderTemplatesHubPage(route.locale), request.method, {
          cacheControl: 'public, max-age=300, s-maxage=3600',
        });
      }

      if (route.kind === 'templates-spice') {
        return htmlResponse(
          renderTemplatesSpicePage(route.locale, route.spice),
          request.method,
          {
            cacheControl: 'public, max-age=300, s-maxage=3600',
          },
        );
      }

      if (route.kind === 'templates-culprit') {
        return htmlResponse(
          renderTemplatesCulpritPage(route.locale, route.culprit),
          request.method,
          {
            cacheControl: 'public, max-age=300, s-maxage=3600',
          },
        );
      }

      if (route.kind === 'not-found') {
        return htmlResponse(renderNotFoundPage(route.locale, url.pathname), request.method, {
          status: 404,
          cacheControl: 'no-store',
          robotsHeader: 'noindex',
        });
      }

      if (route.kind === 'locale' || route.kind === 'root') {
        const assetUrl = new URL('/', url.origin);
        const assetReq = new Request(assetUrl.toString(), {
          method: request.method,
          headers: buildAssetFetchHeaders(request.headers),
        });
        const assetResp = await env.ASSETS.fetch(assetReq);
        const contentType = assetResp.headers.get('Content-Type') ?? '';
        if (!assetResp.ok || !contentType.toLowerCase().includes('text/html')) {
          return assetResp;
        }

        if (route.kind === 'locale') {
          return rewriteDocumentForLocale(assetResp, route.locale, route.locale, true);
        }

        const country = resolveRequestCountry(request, url);
        const defaultLocale = resolveLocaleFromCountry(country);
        return rewriteDocumentForLocale(assetResp, defaultLocale, defaultLocale, false);
      }
    }

    const assetResp = await env.ASSETS.fetch(request);
    if (
      assetResp.status === 404 &&
      (request.method === 'GET' || request.method === 'HEAD') &&
      !STATIC_ASSET_EXT_RE.test(url.pathname)
    ) {
      const country = resolveRequestCountry(request, url);
      const fallbackLocale = resolveLocaleFromCountry(country);
      return htmlResponse(renderNotFoundPage(fallbackLocale, url.pathname), request.method, {
        status: 404,
        cacheControl: 'no-store',
        vary: 'CF-IPCountry',
        robotsHeader: 'noindex',
      });
    }

    return assetResp;
  },
} satisfies ExportedHandler<Env>;

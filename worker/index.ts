import { API_STATE_EDGE_CACHE_SECONDS, SITE_URL } from '../src/config';
import {
  DOCUMENT_SEO_META,
  type Locale,
  parseLocaleParam,
  resolveLocaleFromCountry,
} from '../src/i18n/locale';
import { QuitHubDO } from './quitHub';

export { QuitHubDO };

export interface Env {
  QUIT_HUB: DurableObjectNamespace<QuitHubDO>;
  ASSETS: Fetcher;
}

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

function rewriteDocumentForLocale(
  response: Response,
  defaultLocale: Locale,
  seoLocale: Locale,
): Response {
  const seo = DOCUMENT_SEO_META[seoLocale];

  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'private, no-store');
  headers.set('Vary', 'CF-IPCountry');

  const rewritten = new HTMLRewriter()
    .on('html', {
      element(el) {
        el.setAttribute('lang', seo.htmlLang);
      },
    })
    .on('head', {
      element(el) {
        el.append(`<meta name="x-default-locale" content="${defaultLocale}" />`, {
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
        const cache = typeof caches !== 'undefined' ? caches.default : null;
        const cacheKey = new Request(new URL('/api/state', url.origin).toString(), {
          method: 'GET',
        });

        if (cache) {
          const cached = await cache.match(cacheKey);
          if (cached) {
            return cached;
          }
        }

        const id = env.QUIT_HUB.idFromName('global');
        const stub = env.QUIT_HUB.get(id);
        const upstream = await stub.fetch(request);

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

      const id = env.QUIT_HUB.idFromName('global');
      const stub = env.QUIT_HUB.get(id);
      return stub.fetch(request);
    }

    if (
      (request.method === 'GET' || request.method === 'HEAD') &&
      (url.pathname === '/' || url.pathname === '/index.html')
    ) {
      const assetUrl = new URL('/', url.origin);
      const assetReq = new Request(assetUrl.toString(), {
        method: request.method,
        headers: request.headers,
      });
      const assetResp = await env.ASSETS.fetch(assetReq);
      const contentType = assetResp.headers.get('Content-Type') ?? '';
      if (!assetResp.ok || !contentType.toLowerCase().includes('text/html')) {
        return assetResp;
      }

      const country = resolveRequestCountry(request, url);
      const defaultLocale = resolveLocaleFromCountry(country);
      const seoLocale = parseLocaleParam(url.searchParams.get('lang')) ?? defaultLocale;
      return rewriteDocumentForLocale(assetResp, defaultLocale, seoLocale);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;

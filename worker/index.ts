import { SITE_URL } from '../src/config';
import { QuitHubDO } from './quitHub';

export { QuitHubDO };

export interface Env {
  QUIT_HUB: DurableObjectNamespace<QuitHubDO>;
  ASSETS: Fetcher;
}

function isLocalHostname(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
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
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    const isRealtimeRoute =
      url.pathname === '/ws' ||
      url.pathname === '/api/state' ||
      url.pathname === '/api/press' ||
      url.pathname === '/api/enrich' ||
      url.pathname === '/api/sent';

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

      const id = env.QUIT_HUB.idFromName('global');
      const stub = env.QUIT_HUB.get(id);
      return stub.fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;

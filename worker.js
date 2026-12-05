const snapshot = 'https://raw.githubusercontent.com/linyuxuanlin/trend-radar/snapshots/public/data.json';

export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname !== '/data.json' || request.method !== 'GET') {
      return env.ASSETS.fetch(request);
    }

    const key = new Request(new URL('/data.json', request.url));
    const cache = caches.default;
    const cached = await cache.match(key);
    if (cached) return cached;

    try {
      const upstream = await fetch(snapshot, { signal: AbortSignal.timeout(6000) });
      if (upstream.ok) {
        const headers = new Headers({
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'public, max-age=60',
          'x-content-type-options': 'nosniff',
          'x-trend-snapshot': 'github'
        });
        const response = new Response(upstream.body, { headers });
        ctx.waitUntil(cache.put(key, response.clone()));
        return response;
      }
    } catch (error) {
      console.warn('Could not load snapshot', error.message);
    }

    const fallback = await env.ASSETS.fetch(request);
    const response = new Response(fallback.body, fallback);
    response.headers.set('cache-control', 'public, max-age=30');
    response.headers.set('x-trend-snapshot', 'bundled');
    return response;
  }
};

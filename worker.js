import { collectFeeds, feedCatalog, shardCount } from './scripts/sources.mjs';
import { localizeKeywords } from './scripts/keywords.mjs';

const githubSnapshot = 'https://raw.githubusercontent.com/linyuxuanlin/trend-radar/refs/heads/snapshots/public/data.json';
const snapshotFormat = 'chinese-keywords-v3:' + feedCatalog;
const freshnessLimit = 45 * 60 * 1000;

function fromGitHub() {
  const url = new URL(githubSnapshot);
  url.searchParams.set('window', String(Math.floor(Date.now() / 60000)));
  return fetch(url, { signal: AbortSignal.timeout(6000) });
}

function snapshotObject(env, name = 'collect-v1') {
  const id = env.TREND_SNAPSHOTS.idFromName(name);
  return env.TREND_SNAPSHOTS.get(id);
}

export class TrendSnapshots {
  constructor(ctx, env) {
    this.storage = ctx.storage;
    this.env = env;
  }

  async alarm() {
    const time = Date.now();
    await this.storage.setAlarm(time + 10 * 60 * 1000);
    const results = await Promise.allSettled(Array.from({ length: shardCount }, async (_, shard) => {
      const response = await snapshotObject(this.env, 'source-' + shard).fetch(
        'https://snapshots.internal/refresh/' + shard + '?time=' + time, { method: 'POST' }
      );
      if (!response.ok) throw new Error('Collection group ' + shard + ' returned ' + response.status);
      const snapshot = await response.json();
      return ['shard:' + shard, snapshot];
    }));
    const completed = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
    if (completed.length) await this.storage.put(Object.fromEntries(completed));
    const degraded = completed.length < shardCount || completed.some(([, snapshot]) => snapshot.feeds.some(feed => feed.failed));
    if (degraded) await this.storage.setAlarm(Math.max(Date.now() + 1000, time + 5 * 60 * 1000));
    for (const result of results) {
      if (result.status === 'rejected') console.warn('Collection group failed', result.reason?.message);
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/latest') {
      let nextRefresh = await this.storage.getAlarm();
      const catalog = await this.storage.get('catalog');
      if (nextRefresh === null || catalog !== snapshotFormat) {
        nextRefresh = Date.now() + 1000;
        await this.storage.setAlarm(nextRefresh);
        await this.storage.put('catalog', snapshotFormat);
      }
      const records = await this.storage.list({ prefix: 'shard:' });
      if (records.size !== shardCount) return new Response(null, { status: 503 });
      const feeds = [...records.values()].flatMap(record => record.feeds);
      const updated = feeds.map(feed => feed.updated).filter(Boolean).sort().at(-1);
      if (!updated || Date.now() - Date.parse(updated) > freshnessLimit) {
        return new Response(null, { status: 503 });
      }
      return Response.json({ updated, nextRefresh: new Date(nextRefresh).toISOString(), feeds });
    }

    const shard = Number(url.pathname.split('/').at(-1));
    const time = Number(url.searchParams.get('time'));
    if (request.method !== 'POST' || !Number.isInteger(shard) || shard < 0 ||
        shard >= shardCount || !Number.isFinite(time) || time <= 0) {
      return new Response(null, { status: 404 });
    }

    const key = 'shard:' + shard;
    const local = await this.storage.get(key);
    if (local && local.time >= time) return Response.json(local);
    const old = local ?? { feeds: [] };
    const snapshot = await collectFeeds({ old, shard });
    let backupFeeds = [];
    if (snapshot.feeds.some(feed => feed.failed)) {
      try {
        const upstream = await fromGitHub();
        if (upstream.ok) {
          const backup = await upstream.json();
          backupFeeds = backup.feeds;
          const byId = new Map(backupFeeds.map(feed => [feed.id, feed]));
          snapshot.feeds = snapshot.feeds.map(feed => {
            if (!feed.failed) return feed;
            const candidate = byId.get(feed.id);
            if (!candidate?.updated || candidate.failed || candidate.updated < (feed.updated ?? '') ||
                Date.now() - Date.parse(candidate.updated) > freshnessLimit || !candidate.entries?.length) return feed;
            if (candidate.updated === feed.updated && feed.origin === 'github') {
              const { failed, issue, ...retained } = feed;
              return retained;
            }
            const existing = new Map(feed.entries.map(row => [row.id, row]));
            const entries = candidate.entries.map(row => {
              const prev = existing.get(row.id);
              if (!prev) return row;
              const points = new Map([...row.history, ...prev.history].map(point => [point.at, point]));
              return {
                ...row,
                firstSeen: row.firstSeen < prev.firstSeen ? row.firstSeen : prev.firstSeen,
                history: [...points.values()].sort((a, b) => a.at.localeCompare(b.at)).slice(-32)
              };
            });
            return { ...candidate, entries, origin: 'github' };
          });
        }
      } catch (error) {
        console.warn('Could not load collection backup', error.message);
      }
    }
    await localizeKeywords(this.env.AI, this.storage, snapshot.feeds, { feeds: [...backupFeeds, ...old.feeds] });
    const result = await this.storage.transaction(async transaction => {
      const current = await transaction.get(key);
      if (current && current.time >= time) return current;
      const record = { time, feeds: snapshot.feeds };
      await transaction.put(key, record);
      return record;
    });
    return Response.json(result);
  }
}

export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname !== '/data.json' || request.method !== 'GET') {
      return env.ASSETS.fetch(request);
    }

    const cacheURL = new URL('/data.json', request.url);
    cacheURL.searchParams.set('catalog', snapshotFormat);
    const key = new Request(cacheURL);
    const cache = caches.default;
    const cached = await cache.match(key);
    if (cached) return cached;

    for (const [origin, load] of [
      ['cloudflare', () => snapshotObject(env).fetch('https://snapshots.internal/latest')],
      ['github', fromGitHub]
    ]) {
      try {
        const upstream = await load();
        if (upstream.ok) {
          const headers = new Headers({
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'public, max-age=60',
            'x-content-type-options': 'nosniff',
            'x-trend-snapshot': origin
          });
          const response = new Response(upstream.body, { headers });
          ctx.waitUntil(cache.put(key, response.clone()));
          return response;
        }
      } catch (error) {
        console.warn('Could not load snapshot from ' + origin, error.message);
      }
    }

    const fallback = await env.ASSETS.fetch(request);
    const response = new Response(fallback.body, fallback);
    response.headers.set('cache-control', 'public, max-age=30');
    response.headers.set('x-trend-snapshot', 'bundled');
    return response;
  }
};

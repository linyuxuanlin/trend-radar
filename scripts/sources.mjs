const text = (value = '') => String(value).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (whole, name) => {
    if (name.startsWith('#')) {
      const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[name] ?? whole;
  }).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const tag = (xml, key) => xml.match(new RegExp('<' + key + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + key + '>'))?.[1] ?? '';
const language = (title, hint) => {
  if (/[ぁ-ゟ゠-ヿ]/u.test(title)) return 'ja';
  if (/\p{Script=Hangul}/u.test(title)) return 'ko';
  if (/\p{Script=Han}/u.test(title)) return hint === 'ja' ? 'ja' : 'zh';
  if (/\p{Script=Devanagari}/u.test(title)) return 'hi';
  if (/\p{Script=Arabic}/u.test(title)) return 'ar';
  if (/\p{Script=Cyrillic}/u.test(title)) return hint || 'other';
  return /[a-z]/i.test(title) ? hint || 'en' : 'other';
};
const rules = [
  ['ai', /\b(ai|llm|gpt|chatgpt|claude|gemini|openai|agentic|machine learning)\b|人工智能|大模型|智能体/i],
  ['tech', /\b(github|app|software|developer|linux|iphone|android|coding|python|database|browser)\b|程序|开源|开发|软件|浏览器|系统/i],
  ['sports', /\b(nba|nfl|mlb|soccer|football|vs|match|cricket|ufc|league)\b|足球|篮球|联赛|対戦/i],
  ['finance', /\b(stock|bitcoin|nasdaq|earnings|crypto|economy|bank|inflation)\b|股票|金融|银行|经济/i],
  ['culture', /\b(movie|film|netflix|anime|game|concert|music|trailer)\b|电影|音乐|游戏|演唱会|ドラマ/i],
  ['life', /\b(travel|flight|weather|recipe|food|school|health|train)\b|旅行|天气|生活|美食|医疗|出行/i]
];
const intent = (title) => /\b(how (do|to|can)|alternative|looking for|recommend|anyone use|wish there|struggle|need a)\b|求推荐|有没有|怎么|如何|替代|求助/i.test(title);
const safeURL = (value) => {
  try { const url = new URL(value); return /^https?:$/.test(url.protocol) ? url.href : ''; }
  catch { return ''; }
};
async function item(feed, raw, index) {
  const title = text(raw.title);
  const url = safeURL(raw.url);
  const key = new TextEncoder().encode(feed.id + ':' + (raw.key ?? title.toLowerCase()));
  const digest = await crypto.subtle.digest('SHA-256', key);
  const identity = Array.from(new Uint8Array(digest, 0, 9), byte => byte.toString(16).padStart(2, '0')).join('');
  return {
    id: identity, title, url, relatedUrl: safeURL(raw.relatedUrl), description: text(raw.description).slice(0, 280),
    source: feed.source, region: feed.region, language: language(title, raw.hint),
    category: rules.find(([, rule]) => rule.test(title))?.[0] ?? raw.category ?? 'other',
    ...(raw.via && { via: raw.via }),
    intent: raw.intent ?? intent(title), metric: raw.metric ?? null, metricType: raw.metricType ?? 'rank',
    rank: index + 1, published: raw.published && Number.isFinite(Date.parse(raw.published)) ? new Date(raw.published).toISOString() : null
  };
}

export async function fetchSource(url, format = 'json', headers = {}) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(14000),
    headers: { 'User-Agent': 'TrendRadar/1.0 (+https://trends.wiki-power.com)', ...headers }
  });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response[format]();
}

export const shardCount = 6;

function sources(http, token) {
  const feeds = new Map();
  const add = (id, source, region, load) => feeds.set(id, { id, source, region, load });
  const markets = { US:'en', GB:'en', CA:'en', AU:'en', HK:'zh', TW:'zh', SG:'en', JP:'ja', KR:'ko', IN:'en', DE:'de', FR:'fr', BR:'pt', MX:'es', ES:'es', ID:'id', VN:'vi', TH:'th', NL:'nl', IT:'it', PH:'en', ZA:'en', TR:'tr', AR:'es', MY:'ms', NZ:'en', CH:'de', SE:'sv', SA:'ar', AE:'ar' };
  const googleHosts = ['trends.google.com', 'trends.google.co.uk', 'trends.google.co.jp', 'trends.google.com.au',
    'trends.google.ca', 'trends.google.de', 'trends.google.fr', 'trends.google.com.hk', 'trends.google.com.tw', 'trends.google.co.in'];
  for (const [marketIndex, [region, hint]] of Object.entries(markets).entries()) add('google-' + region, 'Google Trends', region, async () => {
    let xml;
    let lastError;
    for (const index of [marketIndex, marketIndex + 3, marketIndex + 6]) {
      try {
        const host = googleHosts[index % googleHosts.length];
        const response = await http('https://' + host + '/trending/rss?geo=' + region, 'text');
        if (!response.includes('<rss') || !response.includes('<item>')) throw new Error('RSS did not contain trends');
        xml = response;
        break;
      } catch (error) {
        lastError = error;
      }
    }
    if (!xml) throw lastError;
    return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 35).map(([, entry]) => {
      const title = text(tag(entry, 'title'));
      const tokens = value => new Set(value.toLowerCase().match(/[\p{Letter}\p{Number}]{3,}/gu) ?? []);
      const terms = [...tokens(title)].filter(word => !/^20\d{2}$/.test(word));
      const news = [...entry.matchAll(/<ht:news_item>([\s\S]*?)<\/ht:news_item>/g)].flatMap(([, block]) => {
        const headline = text(tag(block, 'ht:news_item_title'));
        const words = tokens(headline);
        const matches = terms.filter(term => words.has(term)).length;
        const directMatch = title.length >= 3 && headline.toLowerCase().includes(title.toLowerCase());
        return directMatch || (matches >= Math.min(2, terms.length) && matches > 0)
          ? [{ headline, url: text(tag(block, 'ht:news_item_url')) }] : [];
      }).slice(0, 2);
      return { title: tag(entry, 'title'), hint, url: 'https://trends.google.com/trending?geo=' + region + '&q=' + encodeURIComponent(title), description: news.map(item => item.headline).join(' · '), relatedUrl: news[0]?.url, published: tag(entry, 'pubDate'), metric: Number(tag(entry, 'ht:approx_traffic').replace(/\D/g, '')) || null, metricType: 'searches' };
    });
  });
  for (const kind of ['top', 'ask']) add('hn-' + kind, kind === 'ask' ? 'Ask HN' : 'Hacker News', 'GLOBAL', async () => {
    const base = 'https://hacker-news.firebaseio.com/v0/';
    const ids = (await http(base + kind + 'stories.json')).slice(0, 18);
    const results = [];
    for (let offset = 0; offset < ids.length; offset += 6) {
      results.push(...await Promise.allSettled(ids.slice(offset, offset + 6).map(id => http(base + 'item/' + id + '.json'))));
    }
    const posts = results.flatMap(result => result.status === 'fulfilled' && result.value?.title ? [result.value] : []);
    if (!posts.length && ids.length) throw new Error('Unavailable story details');
    return posts.map(post => ({ title: post.title, key: post.id, url: 'https://news.ycombinator.com/item?id=' + post.id, hint: 'en', published: new Date(post.time * 1000).toISOString(), category: 'tech', metric: post.descendants ?? 0, metricType: 'comments' }));
  });
  add('v2ex', 'V2EX', 'GLOBAL', async () => (await http('https://www.v2ex.com/api/topics/hot.json')).map(post => ({
    title: post.title, key: post.id, url: post.url, hint: 'zh', published: new Date(post.created * 1000).toISOString(), metric: post.replies, metricType: 'comments'
  })));
  add('bsky', 'Bluesky', 'GLOBAL', async () => (await http('https://public.api.bsky.app/xrpc/app.bsky.unspecced.getTrendingTopics')).topics.map(post => ({
    title: post.displayName ?? post.topic, description: post.description, url: 'https://bsky.app' + post.link
  })));
  add('github', 'GitHub', 'GLOBAL', async () => {
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    const headers = token ? { Authorization: 'Bearer ' + token } : {};
    const data = await http('https://api.github.com/search/repositories?q=' + encodeURIComponent('created:>' + weekAgo + ' archived:false fork:false') + '&sort=stars&order=desc&per_page=20', 'json', headers);
    return data.items.map(repo => ({ title: repo.full_name, key: repo.id, url: repo.html_url, description: repo.description ?? '', published: repo.created_at, category: 'tech', metric: repo.stargazers_count, metricType: 'stars' }));
  });
  add('lobsters', 'Lobsters', 'GLOBAL', async () => (await http('https://lobste.rs/hottest.json')).slice(0, 20).map(post => ({
    title: post.title, key: post.short_id, url: post.comments_url, published: post.created_at, category: 'tech', metric: post.comment_count, metricType: 'comments'
  })));
  add('dev', 'DEV Community', 'GLOBAL', async () => (await http('https://dev.to/api/articles?top=1&per_page=15')).map(post => ({
    title: post.title, key: post.id, url: post.url, description: post.description, published: post.published_at, category: 'tech', metric: post.public_reactions_count, metricType: 'reactions'
  })));
  for (const lang of ['en', 'zh', 'ja']) add('wiki-' + lang, 'Wikipedia', 'GLOBAL', async () => {
    const day = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
    const data = await http('https://wikimedia.org/api/rest_v1/metrics/pageviews/top/' + lang + '.wikipedia/all-access/' + day.replaceAll('-', '/'));
    return data.items[0].articles.filter(row => !/^(Main_Page|Special:|Wikipedia:|Portal:|首页|メインページ|ファイル:)/.test(row.article) && !row.article.includes(':')).slice(0, 15).map(row => ({
      title: row.article.replaceAll('_', ' '), url: 'https://' + lang + '.wikipedia.org/wiki/' + encodeURIComponent(row.article), hint: lang, published: day, metric: row.views, metricType: 'views'
    }));
  });
  add('baidu-cn', 'Baidu Hot Search', 'CN', async () => {
    const html = await http('https://top.baidu.com/board?tab=realtime', 'text');
    const payload = html.match(/<!--s-data:([\s\S]*?)-->/)?.[1];
    if (!payload) throw new Error('Hot search list unavailable');
    const rows = JSON.parse(payload).data.cards.find(card => card.component === 'rankList')?.content;
    if (!Array.isArray(rows)) throw new Error('Invalid hot search list');
    return rows.filter(row => !row.isTop).slice(0, 25).map(row => ({
      title: row.word, hint: 'zh', url: 'https://www.baidu.com/s?wd=' + encodeURIComponent(row.word),
      description: row.desc, metric: Number(row.hotScore) || null, metricType: 'heat'
    }));
  });
  add('product-hunt', 'Product Hunt', 'GLOBAL', async () => {
    const atom = await http('https://www.producthunt.com/feed', 'text');
    if (!atom.includes('<feed')) throw new Error('Invalid Atom feed');
    return [...atom.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 20).map(([, entry]) => ({
      title: tag(entry, 'title'), key: tag(entry, 'id'), url: text(entry.match(/<link[^>]+href="([^"]+)"/)?.[1]),
      description: tag(entry, 'content').split('&lt;/p&gt;')[0], hint: 'en',
      published: tag(entry, 'published'), category: 'tech'
    }));
  });
  for (const [region, hint] of Object.entries({ US:'en', GB:'en', CN:'zh', HK:'zh', TW:'zh', JP:'ja' })) {
    add('app-store-' + region, 'Apple App Store', region, async () => {
      const country = region.toLowerCase();
      try {
        const data = await http('https://itunes.apple.com/' + country + '/rss/topfreeapplications/limit=25/json');
        const genres = { '6016':'culture', '6014':'culture', '6008':'culture', '6012':'life', '6007':'life', '6013':'life', '6015':'finance', '6000':'finance', '6004':'sports' };
        return data.feed.entry.map(app => ({
          title: app['im:name'].label, key: app.id.attributes['im:id'],
          url: app.id.label, description: app['im:artist'].label, hint,
          published: app['im:releaseDate']?.label,
          category: genres[app.category?.attributes?.['im:id']] ?? 'tech'
        }));
      } catch {
        const data = await http('https://rss.marketingtools.apple.com/api/v2/' + country + '/apps/top-free/25/apps.json');
        return data.feed.results.map(app => ({
          title: app.name, key: app.id, url: app.url, description: app.artistName,
          hint, published: app.releaseDate, category: 'tech'
        }));
      }
    });
  }
  const publicBoards = [
    { id: 'weibo', source: 'Weibo', heading: '微博热搜榜', search: 'https://s.weibo.com/weibo?q=' },
    { id: 'douyin', source: 'Douyin', heading: '抖音热点榜', search: 'https://www.douyin.com/search/' },
    { id: 'zhihu', source: 'Zhihu', heading: '知乎热榜', search: 'https://www.zhihu.com/search?type=content&q=' },
    { id: 'xiaohongshu', source: 'Xiaohongshu', heading: '小红书热点榜', search: 'https://www.xiaohongshu.com/search_result?keyword=' }
  ];
  let publicPage;
  for (const { id, source, heading, search } of publicBoards) {
    add(id, source, 'CN', async () => {
      if (id !== 'xiaohongshu') {
        try {
          const data = await http('https://60s.viki.moe/v2/' + id);
          const rows = Array.isArray(data.data) ? data.data.filter(row => row.title && safeURL(row.link)) : [];
          if (data.code !== 200 || !rows.length) throw new Error('Invalid 60s board');
          return rows.slice(0, 25).map(row => ({
            title: row.title, url: row.link, hint: 'zh', via: '60s API',
            metric: Number(row.hot_value) || null, metricType: 'heat'
          }));
        } catch (error) {
          console.warn(id + ' primary board: ' + error.message);
        }
      }
      publicPage ??= http('https://www.vrank.cn/', 'text');
      const html = await publicPage;
      const marker = '<section><h2>' + heading + '</h2>';
      const start = html.indexOf(marker);
      const end = html.indexOf('</section>', start);
      if (start < 0 || end < 0) throw new Error('Public board unavailable');
      const rows = Array.from(html.slice(start, end).matchAll(/<li><span>\d+\.<\/span>([\s\S]*?)<\/li>/g),
        ([, label]) => text(label)).filter(Boolean);
      if (!rows.length) throw new Error('Public board is empty');
      return rows.slice(0, 25).map(title => ({
        title, url: search + encodeURIComponent(title), hint: 'zh', via: 'VRank'
      }));
    });
  }
  return [...feeds.values()];
}

export const feedCatalog = sources().map(feed => feed.id).join(',');

async function collect(feed, prior, now) {
  const { load, ...meta } = feed;
  try {
    const entries = (await Promise.all((await load()).map((row, index) => item(feed, row, index)))).filter(row => row.title && row.url);
    if (!entries.length && prior?.entries?.length) throw new Error('Source returned an empty board');
    const byId = new Map((prior?.entries ?? []).map(row => [row.id, row]));
    const seen = new Set();
    const retained = entries.filter(row => !seen.has(row.id) && seen.add(row.id));
    return { ...meta, updated: now, entries: retained.map(row => {
      const prev = byId.get(row.id);
      const last = prev?.history?.at(-1);
      const history = [...(prev?.history ?? [])].filter(point => Date.parse(point.at) >= Date.now() - 48 * 3600000);
      if (!last || Date.parse(now) - Date.parse(last.at) >= 5 * 60000) history.push({ at: now, rank: row.rank, metric: row.metric, metricType: row.metricType });
      return { ...row, firstSeen: prev?.firstSeen ?? now, history: history.slice(-32) };
    }) };
  } catch (error) {
    console.warn(feed.id + ' ' + error.message);
    return { ...meta, updated: prior?.updated ?? null, entries: prior?.entries ?? [], failed: true,
      ...(prior?.origin && { origin: prior.origin }), issue: /HTTP \d{3}/.exec(error.message)?.[0] ?? 'Source unavailable' };
  }
}

export async function collectFeeds({ old, http = fetchSource, token, shard, now = new Date().toISOString() }) {
  const previous = new Map(old.feeds.map(feed => [feed.id, feed]));
  const all = sources(http, token);
  const google = all.filter(feed => feed.source === 'Google Trends');
  const groups = [
    google.slice(0, 10),
    google.slice(10, 20),
    google.slice(20),
    all.filter(feed => feed.id === 'hn-top'),
    all.filter(feed => feed.id === 'hn-ask'),
    all.filter(feed => !feed.id.startsWith('google-') && !feed.id.startsWith('hn-'))
  ];
  const selected = shard == null ? all : groups[shard];
  const results = [];
  for (let offset = 0; offset < selected.length; offset += 6) {
    results.push(...await Promise.all(selected.slice(offset, offset + 6).map(feed => collect(feed, previous.get(feed.id), now))));
  }
  return { updated: now, feeds: results };
}

const copy = {
  zh: {
    title:'趋势雷达', intro:'追踪搜索热词和社区讨论，找到值得验证的 AI 产品方向。', discover:'发现趋势',
    all:'全部趋势', ideas:'需求线索', categories:'类别分布', sources:'来源状态', more:'显示更多', search:'搜索趋势',
    region:'所有地区', category:'所有类别', language:'所有语言', source:'所有来源', global:'全球社区',
    order:'排序方式', period:'时间范围', recent:'最新优先', ranked:'来源排名', rising:'近 2 小时排名升幅',
    hours6:'最近 6 小时', hours24:'最近 24 小时', hours48:'最近 48 小时', anyTime:'所有时间', reset:'清除筛选',
    feedsDelayed:'个分支延迟', lastFeed:'来源上次更新', missingHistory:'采样中', rise:'上升', staleList:'暂未收到更新，正在显示上次快照。', dataAge:'快照',
    chartLink:'曲线', sourceLink:'来源', curveGap:'曲线断开处表示缺少连续采样。',
    signals:'趋势条目', feeds:'可用来源', markets:'覆盖地区', opportunities:'需求线索', total:'条结果',
    ai:'人工智能', tech:'科技与开发', sports:'体育', finance:'商业与金融', culture:'文娱', life:'生活', other:'其他',
    searches:'搜索', heat:'热度', comments:'评论', stars:'星标', views:'浏览', reactions:'互动', rank:'来源排名',
    updated:'采集于', loading:'正在加载数据…', error:'暂时无法读取趋势，请刷新重试。', empty:'当前筛选下没有趋势。',
    online:'正常', backup:'含备用采集', partial:'部分延迟', stale:'已延迟', offline:'暂不可用', close:'关闭', open:'查看来源',
    history:'来源排名变化', noHistory:'需要至少两次采集才能显示排名变化。', brief:'AI 产品验证提示词',
    copied:'已复制', copy:'复制提示词', theme:'切换亮色或暗色', selectLanguage:'Switch interface to English', context:'相关内容',
    date:'来源日期', observed:'首次采集', verify:'先查找独立证据并确认需求是否反复出现，再决定是否开发。',
    refresh:'检查更新', checking:'检查中…', activity:'新发现的关键词', activityNote:'过去 6 小时内，按半小时统计符合筛选条件的首次收录条目。',
    samples:'采集时间点', metricHistory:'来源热度变化', original:'原始标题', pending:'中文关键词待更新',
    explain:'发生了什么', sourceExcerpt:'来源提供的线索', summaryPending:'中文事件说明生成中，可先查看来源线索。', related:'查看相关报道', limitedContext:'榜单只提供了关键词或标题，具体背景可查看原始来源。',
    noCurve:'再积累一些采集记录后即可显示曲线。',
    estimate:'类别与标题语言为系统估计。热度指标采用各来源自身口径。'
  },
  en: {
    title:'Trend Radar', intro:'Track search spikes and community discussions to find AI product ideas worth testing.', discover:'Explore trends',
    all:'All trends', ideas:'Demand signals', categories:'Category breakdown', sources:'Source health', more:'Show more', search:'Search trends',
    region:'All regions', category:'All categories', language:'All languages', source:'All sources', global:'Global communities',
    order:'Sort order', period:'Time window', recent:'Newest first', ranked:'Source rank', rising:'Rank gain · 2 h',
    hours6:'Last 6 hours', hours24:'Last 24 hours', hours48:'Last 48 hours', anyTime:'Any time', reset:'Clear filters',
    feedsDelayed:'feeds delayed', lastFeed:'Source last updated', missingHistory:'Sampling', rise:'Up', staleList:'Update unavailable. Showing the previous snapshot.', dataAge:'Snapshot',
    chartLink:'Chart', sourceLink:'Sources', curveGap:'Gaps indicate missing observations.',
    signals:'Trend entries', feeds:'Active sources', markets:'Markets', opportunities:'Demand signals', total:'results',
    ai:'Artificial intelligence', tech:'Tech & development', sports:'Sports', finance:'Business & finance', culture:'Entertainment', life:'Lifestyle', other:'Other',
    searches:'searches', heat:'heat', comments:'comments', stars:'stars', views:'views', reactions:'reactions', rank:'Source rank',
    updated:'Collected', loading:'Loading trends…', error:'Trends are temporarily unavailable. Refresh to try again.', empty:'No trends match these filters.',
    online:'Current', backup:'Includes backup data', partial:'Some delayed', stale:'Delayed', offline:'Unavailable', close:'Close', open:'View source',
    history:'Rank history within source', noHistory:'Rank history requires at least two observations.', brief:'AI product validation prompt',
    copied:'Copied', copy:'Copy prompt', theme:'Switch light or dark mode', selectLanguage:'切换到中文', context:'Related context',
    date:'Source date', observed:'First collected', verify:'Find independent evidence and check whether the problem recurs before building.',
    refresh:'Check for updates', checking:'Checking…', activity:'Newly discovered keywords', activityNote:'First observations in the current selection over the past six hours, grouped into half-hour intervals.',
    samples:'Observation time', metricHistory:'Source popularity history', original:'Original title', pending:'Chinese keyword pending',
    explain:'What happened', sourceExcerpt:'Source context', summaryPending:'A Chinese explanation is pending. Source context is available below.', related:'Read related coverage', limitedContext:'The chart provides a keyword or headline. Open the original source for more context.',
    noCurve:'The chart appears as more observations are collected.',
    estimate:'Category and title language are estimated. Popularity metrics use each source’s own units.'
  }
};
const $ = id => document.getElementById(id);
const categories = ['ai', 'tech', 'sports', 'finance', 'culture', 'life', 'other'];
const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch {} }
};
const prefersDark = matchMedia('(prefers-color-scheme: dark)');
let locale = storage.get('locale') === 'en' ? 'en' : 'zh';
let theme = storage.get('theme') || (prefersDark.matches ? 'dark' : 'light');
let state = { feeds: [], entries: [], updated: null, error: false };
let listLimit = 24;
let ideasOnly = false;
let activeItem = null;
let checking = false;
const t = key => copy[locale][key];
const local = () => locale === 'zh' ? 'zh-Hans' : 'en';
const number = n => new Intl.NumberFormat(local()).format(n);
const when = iso => new Intl.DateTimeFormat(local(), { month:'short', day:'numeric', hour:'numeric', minute:'2-digit' }).format(new Date(iso));
const regionName = code => code === 'GLOBAL' ? t('global') : new Intl.DisplayNames(local(), { type:'region' }).of(code);
const sourceName = source => locale === 'zh' ? ({
  'Google Trends': 'Google 趋势', 'Baidu Hot Search': '百度热搜', 'Apple App Store': 'App Store 免费榜', Wikipedia: '维基百科', Weibo: '微博', Douyin: '抖音', Zhihu: '知乎', Xiaohongshu: '小红书'
}[source] ?? source) : source;
const languageName = code => code === 'other' ? t('other') : new Intl.DisplayNames(local(), { type:'language' }).of(code);
function el(tag, value, className) {
  const node = document.createElement(tag);
  if (value != null) node.textContent = value;
  if (className) node.className = className;
  return node;
}
function setOptions(id, values, label, initial = '') {
  const select = $(id);
  const previous = select.options.length ? select.value : initial;
  select.replaceChildren(new Option(t(id), ''), ...values.map(value => new Option(label(value), value)));
  select.value = values.includes(previous) ? previous : '';
  select.setAttribute('aria-label', t(id));
}
function applyTheme() {
  document.documentElement.dataset.theme = theme;
  $('theme').textContent = theme === 'dark' ? '☼' : '☾';
  $('theme').setAttribute('aria-label', t('theme'));
}
function applyLocale() {
  document.documentElement.lang = local();
  document.title = locale === 'zh' ? '趋势雷达 · Trend Radar' : 'Trend Radar';
  for (const node of document.querySelectorAll('[data-t]')) node.textContent = t(node.dataset.t);
  $('locale').textContent = locale === 'zh' ? 'EN' : '中文';
  $('locale').setAttribute('aria-label', t('selectLanguage'));
  $('close').setAttribute('aria-label', t('close'));
  $('query').placeholder = t('search');
  $('query').setAttribute('aria-label', t('search'));
  $('summary').setAttribute('aria-label', t('signals'));
  applyTheme();
  setOptions('region', [...new Set(state.feeds.map(feed => feed.region))].sort(), regionName);
  setOptions('category', categories, t, 'tech');
  setOptions('language', [...new Set(state.entries.map(item => item.language))].sort(), languageName);
  setOptions('source', [...new Set(state.feeds.map(feed => feed.source))].sort(), sourceName);
  const order = $('order');
  const previousOrder = order.value || 'recent';
  order.replaceChildren(...['recent', 'rising', 'ranked'].map(key => new Option(t(key), key)));
  order.value = previousOrder;
  order.setAttribute('aria-label', t('order'));
  const period = $('period');
  const previousPeriod = period.value || '24';
  period.replaceChildren(...[[6,'hours6'],[24,'hours24'],[48,'hours48'],[0,'anyTime']].map(([hours, key]) => new Option(t(key), String(hours))));
  period.value = previousPeriod;
  period.setAttribute('aria-label', t('period'));
  render();
  if (activeItem) showDetail(activeItem);
}
function matches(row, ignoreCategory = false) {
  const query = $('query').value.trim().toLocaleLowerCase(local());
  return (!ideasOnly || row.intent) &&
    (!$('region').value || $('region').value === row.region) &&
    (ignoreCategory || !$('category').value || $('category').value === row.category) &&
    (!$('language').value || $('language').value === row.language) &&
    (!$('source').value || $('source').value === row.source) &&
    (!query || [row.title, row.keywordZh ?? '', row.summaryZh ?? '', row.description, row.source, sourceName(row.source)].some(value => value.toLocaleLowerCase(local()).includes(query)));
}
const itemTime = item => Date.parse(item.published ?? item.firstSeen);
const rankOrder = (a, b) => a.rank - b.rank || a.source.localeCompare(b.source) || a.region.localeCompare(b.region);
function rankGain(item) {
  const points = item.history;
  if (points.length < 2) return 0;
  const last = points.at(-1);
  const first = points.find(point => Date.parse(last.at) - Date.parse(point.at) <= 2 * 3600000) ?? last;
  return first.rank - last.rank;
}
function displayedEntries(entries) {
  const hours = Number($('period').value);
  const now = Date.now();
  const rows = hours ? entries.filter(item => itemTime(item) >= now - hours * 3600000 && itemTime(item) <= now) : [...entries];
  const order = $('order').value;
  if (order === 'ranked') return rows.sort(rankOrder);
  const byTime = (a, b) => itemTime(b) - itemTime(a) || rankOrder(a, b);
  if (order === 'rising') return rows.sort((a, b) => rankGain(b) - rankGain(a) || byTime(a, b));
  return rows.sort(byTime);
}
const metric = item => item.metric == null ? '#' + item.rank : number(item.metric) + (item.metricType === 'searches' ? '+' : '') + ' ' + t(item.metricType);
const isChinese = value => Boolean(value && /\p{Script=Han}/u.test(value)
  && !/[\p{Script=Cyrillic}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(value));
const keyword = item => {
  if (locale === 'en') return item.title;
  if (isChinese(item.keywordZh)) return item.keywordZh;
  return item.language === 'zh' && isChinese(item.title) ? item.title : t('pending');
};
function activityChart(rows) {
  const buckets = new Map();
  const interval = 30 * 60000;
  const cutoff = Date.now() - 6 * 3600000;
  const bucketFor = time => Math.floor(time / interval) * interval;
  for (const item of rows) {
    for (const point of item.history) {
      const time = Date.parse(point.at);
      if (time >= cutoff && !buckets.has(bucketFor(time))) buckets.set(bucketFor(time), 0);
    }
    const first = Date.parse(item.firstSeen);
    if (first >= cutoff) buckets.set(bucketFor(first), (buckets.get(bucketFor(first)) ?? 0) + 1);
  }
  const points = [...buckets].sort(([a], [b]) => a - b);
  $('activity').replaceChildren(points.length > 1 ? lineChart(points, number, false, interval * 1.5, true)
    : el('p', t('noCurve'), 'meta'));
}
function popularityPoints(item) {
  return item.history.filter(point => point.metricType === item.metricType && Number.isFinite(point.metric));
}

function compactTrend(item) {
  const measured = popularityPoints(item);
  const hasMetric = measured.length > 1;
  const points = hasMetric ? measured : item.history;
  const wrap = el('span', null, 'card-trend');
  if (points.length < 2) { wrap.append(el('span', t('missingHistory'), 'meta')); return wrap; }

  const canvas = el('canvas', null, 'mini-trend');
  canvas.width = 152;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  const stamps = points.map(point => Date.parse(point.at));
  const data = points.map(point => hasMetric ? point.metric : -point.rank);
  const lo = Math.min(...data);
  const hi = Math.max(...data);
  const range = Math.max(1, stamps.at(-1) - stamps[0]);
  ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent');
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let index = 0; index < data.length; index++) {
    const x = 3 + (stamps[index] - stamps[0]) / range * 146;
    const y = hi === lo ? 24 : 44 - (data[index] - lo) / (hi - lo) * 40;
    if (index && stamps[index] - stamps[index - 1] <= 25 * 60000) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  ctx.stroke();
  const type = hasMetric ? t(item.metricType) : t('rank');
  canvas.setAttribute('aria-hidden', 'true');
  wrap.append(canvas, el('span', type, 'meta'));
  return wrap;
}

function render() {
  const { feeds, entries, updated, error } = state;
  const ready = Boolean(updated);
  const current = feeds.filter(feed => feed.updated && !feed.failed && Date.now() - Date.parse(feed.updated) < 3600000);
  const delayed = ready && (error || Date.now() - Date.parse(updated) > 30 * 60000);
  const late = feeds.length - current.length;
  const stamp = t('dataAge') + ' · ' + (ready ? when(updated) : '') + (late ? ' · ' + number(late) + ' ' + t('feedsDelayed') : '');
  $('stamp').textContent = ready ? (delayed ? t('staleList') + ' ' : '') + stamp : t(error ? 'error' : 'loading');
  $('stamp').classList.toggle('delayed', delayed);
  $('summary').replaceChildren(...[
    ['signals', entries.length], ['feeds', new Set(current.map(feed => feed.source)).size],
    ['markets', new Set(current.filter(feed => feed.region !== 'GLOBAL').map(feed => feed.region)).size],
    ['opportunities', entries.filter(row => row.intent).length]
  ].map(([label, value]) => {
    const stat = el('div', null, 'stat');
    stat.append(el('strong', ready ? number(value) : '—'), el('span', t(label)));
    return stat;
  }));
  $('all').setAttribute('aria-pressed', String(!ideasOnly));
  $('ideas').setAttribute('aria-pressed', String(ideasOnly));
  const shown = displayedEntries(entries);
  const rows = shown.filter(row => matches(row));
  activityChart(rows);
  $('count').textContent = ready ? number(rows.length) + ' ' + t('total') : '';
  $('healthCount').textContent = ready ? number(current.length) + '/' + number(feeds.length) : '';
  $('reset').hidden = !$('query').value && ['region','category','language','source'].every(id => !$(id).value)
    && $('period').value === '24' && $('order').value === 'recent' && !ideasOnly;
  const cards = rows.slice(0, listLimit).map(item => {
    const card = el('button', null, 'card');
    card.type = 'button';
    card.dataset.itemId = item.id;
    const main = el('span');
    main.append(el('span', keyword(item), 'topic'), el('span', [sourceName(item.source), regionName(item.region), t(item.category),
      (item.published ? t('date') : t('observed')) + ' ' + when(itemTime(item))].join(' · '), 'meta'));
    if (item.feedDelayed) main.append(el('span', t('lastFeed') + ' ' + when(item.feedUpdated), 'meta is-delayed'));
    if (locale === 'zh' && item.summaryZh) main.append(el('span', item.summaryZh, 'card-summary'));
    const figures = compactTrend(item);
    figures.append(el('span', metric(item), 'metric'));
    const improvement = rankGain(item);
    if (improvement > 0) figures.append(el('span', t('rise') + ' ' + number(improvement), 'gain'));
    card.append(el('span', String(item.rank).padStart(2, '0'), 'rank'), main, figures);
    card.onclick = () => showDetail(item);
    return card;
  });
  const focused = document.activeElement?.dataset.itemId;
  $('items').replaceChildren(...cards);
  if (focused) cards.find(card => card.dataset.itemId === focused)?.focus({ preventScroll: true });
  if (!rows.length) $('items').append(el('p', t(ready ? 'empty' : error ? 'error' : 'loading'), 'empty'));
  $('more').hidden = rows.length <= listLimit;
  const totals = Object.fromEntries(categories.map(category => [category, 0]));
  shown.filter(row => matches(row, true)).forEach(row => totals[row.category]++);
  const maximum = Math.max(1, ...Object.values(totals));
  const bars = categories.map(category => {
    const button = el('button', null, 'bar');
    const selected = $('category').value === category;
    button.setAttribute('aria-pressed', String(selected));
    const fill = el('span', null, 'fill');
    fill.style.width = (100 * totals[category] / maximum) + '%';
    button.append(fill, el('span', t(category)), el('span', number(totals[category])));
    button.onclick = () => {
      $('category').value = selected ? '' : category;
      reset();
      $('chart').children[categories.indexOf(category)].focus();
    };
    return button;
  });
  $('chart').replaceChildren(...bars, el('p', t('estimate'), 'meta'));
  const sourceNames = [...new Set(feeds.map(feed => feed.source))];
  $('sourceStatus').replaceChildren(...sourceNames.map(source => {
    const group = feeds.filter(feed => feed.source === source);
    const live = current.filter(feed => feed.source === source).length;
    const status = live === group.length ? 'online' : live ? 'partial' : group.some(feed => feed.updated) ? 'stale' : 'offline';
    const row = el('div', null, 'source-row');
    const backup = group.filter(feed => feed.origin === 'github').length;
    const label = t(status) + (group.length > 1 ? ' ' + live + '/' + group.length : '') +
      (backup ? ' · ' + t('backup') + ' ' + backup : '');
    row.append(el('span', sourceName(source)), el('span', label));
    return row;
  }));
}
function lineChart(points, format, descending = false, maximumGap = 25 * 60000, compact = false) {
  const box = el('div');
  const canvas = el('canvas', null, 'spark');
  canvas.width = compact ? 350 : 640;
  canvas.height = 170;
  const ctx = canvas.getContext('2d');
  const slider = el('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(points.length - 1);
  slider.value = slider.max;
  slider.setAttribute('aria-label', t('samples'));
  const current = el('output', null, 'meta');
  const values = points.map(([, value]) => value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const minTime = points[0][0];
  const span = Math.max(1, points.at(-1)[0] - minTime);
  const coords = points.map(([time, value]) => {
    const fraction = high === low ? .5 : (value - low) / (high - low);
    return [67 + (canvas.width - 81) * (time - minTime) / span, 18 + 132 * (descending ? fraction : 1 - fraction)];
  });
  function draw() {
    const color = getComputedStyle(document.documentElement);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = color.getPropertyValue('--line');
    ctx.fillStyle = color.getPropertyValue('--muted');
    ctx.font = '18px system-ui';
    for (const [label, y] of [[descending ? low : high, 18], [descending ? high : low, 150]]) {
      ctx.fillText(format(label), 0, y + 5, 68);
      ctx.beginPath();
      ctx.moveTo(67, y);
      ctx.lineTo(canvas.width - 14, y);
      ctx.stroke();
    }
    ctx.strokeStyle = color.getPropertyValue('--accent');
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    coords.forEach(([x, y], index) => {
      if (index && points[index][0] - points[index - 1][0] <= maximumGap) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    for (const [x, y] of coords) {
      ctx.beginPath();
      ctx.arc(x, y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    const index = Number(slider.value);
    const [x, y] = coords[index];
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    current.textContent = when(points[index][0]) + ' · ' + format(points[index][1]);
    slider.setAttribute('aria-valuetext', current.textContent);
  }
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', points.map(([time, value]) => when(time) + ' ' + format(value)).join(', '));
  slider.oninput = draw;
  box.append(canvas, slider, current);
  if (points.some(([time], index) => index > 0 && time - points[index - 1][0] > maximumGap)) {
    box.append(el('p', t('curveGap'), 'meta'));
  }
  draw();
  return box;
}
function showDetail(item) {
  activeItem = item;
  const title = el('h2', keyword(item), 'detail-title');
  title.id = 'detail-title';
  const trail = [sourceName(item.source), item.via && (locale === 'zh' ? '榜单由 ' + item.via + ' 提供' : 'Chart via ' + item.via), regionName(item.region), languageName(item.language), metric(item)].filter(Boolean).join(' · ');
  const source = el('a', t('open'), 'link');
  source.href = item.url;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  const context = el('section', null, 'detail-section');
  const explanation = locale === 'zh' ? item.summaryZh : item.description || item.summaryZh;
  context.append(el('h3', t('explain')), el('p', explanation || t(item.description ? 'summaryPending' : 'limitedContext')));
  if (item.description && explanation !== item.description) {
    const originalContext = el('details');
    originalContext.open = locale === 'en' && !explanation;
    originalContext.append(el('summary', t('sourceExcerpt')), el('p', item.description));
    context.append(originalContext);
  }
  if (item.relatedUrl) {
    const related = el('a', t('related'), 'link');
    related.href = item.relatedUrl;
    related.target = '_blank';
    related.rel = 'noopener noreferrer';
    context.append(related);
  }
  const history = el('section', null, 'detail-section');
  history.append(el('h3', t('history')));
  if (item.history.length > 1) {
    const ranks = item.history.map(point => [Date.parse(point.at), point.rank]);
    history.append(lineChart(ranks, value => '#' + value, true));
  } else history.append(el('p', t('noHistory')));
  const observations = popularityPoints(item);
  if (observations.length > 1) {
    history.append(el('h3', t('metricHistory') + ' · ' + t(item.metricType)),
      lineChart(observations.map(point => [Date.parse(point.at), point.metric]), number));
  }
  if (keyword(item) !== item.title) {
    const original = el('details', null, 'original-title');
    original.append(el('summary', t('original')), el('p', item.title));
    context.append(original);
  }
  const brief = el('section', null, 'detail-section');
  const evidence = item.summaryZh || item.description;
  const prompt = locale === 'zh'
    ? '围绕「' + (item.keywordZh || item.title) + '」寻找可重复的用户问题。原始线索来自 ' + item.source + '（' + item.url + '）。' + (evidence ? '来源背景：' + evidence + ' ' : '') + '区分事实和假设，明确目标用户、当前做法和痛点，提出一个最小 AI 产品，列出一周内的验证实验与放弃标准。'
    : 'Find a recurring user problem behind “' + item.title + '”. The original signal is from ' + item.source + ' (' + item.url + '). ' + (item.description ? 'Source context: ' + item.description + ' ' : '') + 'Separate evidence from assumptions, identify target users and workarounds, propose one small AI product, and outline a one-week validation experiment and a stopping criterion.';
  const button = el('button', t('copy'));
  button.onclick = async () => {
    try { await navigator.clipboard.writeText(prompt); button.textContent = t('copied'); }
    catch { window.getSelection()?.selectAllChildren(brief.querySelector('.prompt')); }
  };
  brief.append(el('h3', t('brief')), el('p', t('verify')), el('p', prompt, 'prompt'), button);
  const timing = [item.published && t('date') + ' ' + when(item.published), t('observed') + ' ' + when(item.firstSeen), item.feedUpdated && t('lastFeed') + ' ' + when(item.feedUpdated)].filter(Boolean).join(' · ');
  $('detailContent').replaceChildren(title, el('p', trail, 'meta'), el('p', timing, 'meta'), source, context, history, brief);
  $('detail').setAttribute('aria-labelledby', title.id);
  if (!$('detail').open) $('detail').showModal();
}
function reset() { listLimit = 24; render(); }
for (const id of ['region','category','language','source','order','period']) $(id).onchange = reset;
$('query').oninput = reset;
$('healthLink').onclick = () => { $('health-panel').open = true; };
$('reset').onclick = () => {
  for (const id of ['query','region','category','language','source']) $(id).value = '';
  $('period').value = '24';
  $('order').value = 'recent';
  ideasOnly = false;
  $('query').focus();
  reset();
};
$('all').onclick = () => { ideasOnly = false; reset(); };
$('ideas').onclick = () => { ideasOnly = true; reset(); };
$('more').onclick = () => { listLimit += 24; render(); $('items').children[listLimit - 24]?.focus(); };
$('locale').onclick = () => { locale = locale === 'zh' ? 'en' : 'zh'; storage.set('locale', locale); applyLocale(); };
$('theme').onclick = () => { theme = theme === 'dark' ? 'light' : 'dark'; storage.set('theme', theme); applyTheme(); render(); if (activeItem) showDetail(activeItem); };
$('close').onclick = () => $('detail').close();
$('detail').onclose = () => { activeItem = null; };
applyLocale();
async function loadSnapshot() {
  const hostedPreview = location.hostname === 'linyuxuanlin.github.io';
  const url = hostedPreview
    ? 'https://raw.githubusercontent.com/linyuxuanlin/trend-radar/refs/heads/snapshots/public/data.json?window=' + Math.floor(Date.now() / 60000)
    : './data.json';
  const response = await fetch(url, { cache:'no-cache', signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('Data unavailable');
  return response.json();
}
async function refresh() {
  if (checking) return;
  checking = true;
  $('refresh').disabled = true;
  $('refresh').textContent = t('checking');
  try {
    const snapshot = await loadSnapshot();
    if (snapshot.updated === state.updated && !state.error) return;
    state = {
      ...snapshot,
      entries: snapshot.feeds.flatMap(feed => {
        const age = Date.now() - Date.parse(feed.updated);
        if (!Number.isFinite(age) || age >= 72 * 3600000) return [];
        return (feed.entries ?? []).map(item => ({
          ...item, feedUpdated: feed.updated, feedDelayed: Boolean(feed.failed) || age >= 3600000
        }));
      })
    };
    if (activeItem) activeItem = state.entries.find(item => item.id === activeItem.id) ?? activeItem;
    applyLocale();
  } catch {
    state.error = true;
    render();
  } finally {
    checking = false;
    $('refresh').disabled = false;
    $('refresh').textContent = t('refresh');
  }
}
$('refresh').onclick = refresh;
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
refresh();
setInterval(refresh, 60000);

import { readFile, writeFile, rename } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { collectFeeds, fetchSource } from './sources.mjs';

const output = new URL('../public/data.json', import.meta.url);
const old = await readFile(output, 'utf8').then(JSON.parse).catch(() => ({ feeds: [] }));
const curl = promisify(execFile);
const http = async (url, format = 'json', headers = {}) => {
  if (process.env.TREND_USE_CURL === '1' && !headers.Authorization) {
    const { stdout } = await curl('curl', ['--fail', '--silent', '--show-error', '--location', '--max-time', '14', '--user-agent', 'TrendRadar/1.0 (+https://trends.wiki-power.com)', url], { maxBuffer: 4 * 1024 * 1024 });
    return format === 'json' ? JSON.parse(stdout) : stdout;
  }
  return fetchSource(url, format, headers);
};

const data = await collectFeeds({ old, http, token: process.env.GH_TOKEN });
const results = data.feeds;
if (results.every(feed => feed.failed)) throw new Error('All sources failed');
await writeFile(new URL('../public/data.tmp', import.meta.url), JSON.stringify(data));
await rename(new URL('../public/data.tmp', import.meta.url), output);
console.log(results.filter(feed => !feed.failed).length + '/' + results.length + ' feeds, ' + results.reduce((sum, feed) => sum + feed.entries.length, 0) + ' entries');

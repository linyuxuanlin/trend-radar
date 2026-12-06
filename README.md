# 趋势雷达 · Trend Radar

[主站](https://trends.wiki-power.com/)使用 Cloudflare Workers 和 SQLite Durable Objects。主站首次请求数据时启动云端采集，此后由 Durable Object Alarm 约每 10 分钟刷新，浏览器每分钟检查快照。GitHub Actions 另配置了 15 分钟一次的采集，供 [GitHub Pages](https://linyuxuanlin.github.io/trend-radar/) 和主站回退使用。各源单独失败时保留上次成功数据。来源状态显示延迟，超过 72 小时的源数据会移出趋势列表。

Google Trends 按地区抓取 RSS。百度热搜覆盖中国大陆，Apple App Store 提供商店地区榜单。Hacker News、Ask HN、V2EX、Bluesky、GitHub、Lobsters、DEV、Wikipedia 和 Product Hunt 的条目标记为全球。地区、类别和标题语言可独立筛选。类别与标题语言使用规则推断。需求线索选取包含求助、寻找替代和操作方法等表达的标题。详情显示来源指标、时间、站内收集的排名轨迹以及可复制的验证提示词。

微博、抖音和知乎优先读取 [60s API](https://60s.viki.moe/)，并在接口不可用时读取 [锐榜](https://www.vrank.cn/) 的公开榜单。小红书使用锐榜。上线条目显示榜单提供方，并链接到平台原帖或平台搜索。

## 本地运行

需要 Node.js 22。网络代理环境若 Node fetch 无法直连，可使用 Curl。

```sh
node scripts/collect.mjs
# TREND_USE_CURL=1 node scripts/collect.mjs
python3 -m http.server --directory public 8080
```

打开 http://localhost:8080。调整数据源后可从 Actions 手动运行 Refresh trend snapshots。自动更新写入 `snapshots` 分支，Cloudflare Worker 在云端快照不可用时读取该分支的快照，并短时缓存响应。更新界面时运行 `npx wrangler deploy`。

中文版在云端采集时生成简体中文关键词，并保留原始标题。页面每分钟自动检查，也可手动检查。首页曲线按半小时统计当前筛选内条目的历史上榜记录，详情按来源展示排名及可用的热度历史。

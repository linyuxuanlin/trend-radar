# 趋势雷达 · Trend Radar

主站配置使用 Cloudflare Workers 和 `trends.wiki-power.com`。备用入口为 [GitHub Pages](https://linyuxuanlin.github.io/trend-radar/)。GitHub Actions 每 15 分钟尝试刷新一次采集快照，调度高峰时可能延后。浏览器每分钟检查一次快照。各源使用公开接口，单独失败时保留上次成功数据。来源状态显示延迟，超过 72 小时的源数据不再进入趋势列表。

Google Trends 按地区抓取 RSS。百度热搜覆盖中国大陆，Apple App Store 提供商店地区榜单。Hacker News、Ask HN、V2EX、Bluesky、GitHub、Lobsters、DEV、Wikipedia 和 Product Hunt 的条目标记为全球。地区、类别和标题语言可独立筛选。类别与标题语言使用规则推断。需求线索选取包含求助、寻找替代和操作方法等表达的标题。详情显示来源指标、时间、站内收集的排名轨迹以及可复制的验证提示词。

## 本地运行

需要 Node.js 22。网络代理环境若 Node fetch 无法直连，可使用 Curl。

```sh
node scripts/collect.mjs
# TREND_USE_CURL=1 node scripts/collect.mjs
python3 -m http.server --directory public 8080
```

打开 http://localhost:8080。调整数据源后可从 Actions 手动运行 Refresh trend snapshots。自动更新写入 `snapshots` 分支，Cloudflare Worker 读取该分支的快照并短时缓存。更新界面时运行 `npx wrangler deploy`。

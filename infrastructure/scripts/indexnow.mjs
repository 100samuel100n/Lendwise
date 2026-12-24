#!/usr/bin/env node
/**
 * Tells IndexNow search engines (Bing, Yandex, Seznam, Naver, Yep) that your pages exist or changed, so they are crawled in hours not weeks.
 * Google does not use IndexNow: submit /sitemap.xml once in Google Search Console instead.
 *
 *   PUBLIC_WEB_URL=https://www.example.com INDEXNOW_KEY=<your-key> node apps/web/scripts/indexnow.mjs
 *
 * The same INDEXNOW_KEY must be set on the running web service (it serves https://<domain>/indexnow.txt).
 */
const base = (process.env.PUBLIC_WEB_URL || '').replace(/\/+$/, '');
const key = process.env.INDEXNOW_KEY;
if (!base || !key) { console.error('Set PUBLIC_WEB_URL and INDEXNOW_KEY'); process.exit(1); }
const xml = await (await fetch(`${base}/sitemap.xml`)).text();
const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!urlList.length) { console.error('No URLs found in the sitemap'); process.exit(1); }
const res = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(base).host, key, keyLocation: `${base}/indexnow.txt`, urlList }) });
console.log(`Submitted ${urlList.length} URLs -> HTTP ${res.status} ${res.status === 200 || res.status === 202 ? '(accepted)' : await res.text()}`);
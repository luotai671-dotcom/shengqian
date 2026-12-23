import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAV_GROUPS } from '../src/config/site.mjs';
import { createPreviewServer } from './preview-server.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const EXPECTED_SERVICES = [
  { rank: 1, id: 'shandianshu', name: '闪电鼠', featured: true, startingPrice: '8元/月', couponCode: 'sd88', routeType: 'IEPL+内网专线', protocol: 'VLESS', officialUrl: 'https://chenpin.shandianshuaff.com/#/?code=m28TvPVX' },
  { rank: 2, id: 'dalaoyun', name: '大佬云', featured: false, startingPrice: '8元/月', couponCode: 'dly88', routeType: 'IEPL', protocol: 'VLESS', officialUrl: 'https://chenpin01.dalaoyunaff.com/#/?code=GQ6CL6Km' },
  { rank: 3, id: 'shenxingjiasu', name: '神行加速', featured: false, startingPrice: '8元/月', couponCode: 'sx0077', routeType: 'IEPL', protocol: 'VLESS', officialUrl: 'https://chenpingan01.shenxingaff.com/#/?code=RZ48f9wP' },
  { rank: 4, id: 'huanqiuti', name: '环球梯', featured: false, startingPrice: '8元/月', couponCode: 'hq66', routeType: '内网专线+IEPL', protocol: 'VLESS', officialUrl: 'https://chenpingan01.huanqiutiaff.com/#/?code=FGCcYdFo' },
  { rank: 5, id: 'liulianyun', name: '榴莲云', featured: false, startingPrice: '8元/月', couponCode: 'll88', routeType: 'IEPL', protocol: 'VLESS', officialUrl: 'https://chenpingan.liulianyunaff.com/#/?code=7pdjs9zt' },
  { rank: 6, id: 'yunjiexian', name: '云界线', featured: false, startingPrice: '8元/月', couponCode: 'yjx888', routeType: 'IEPL', protocol: 'VLESS', officialUrl: 'https://chenpinga.yunjiexianaff.com/#/?code=rTCMGvQT' },
  { rank: 7, id: 'jilianyun', name: '极连云', featured: false, startingPrice: '18元/月', couponCode: 'jly888', routeType: 'IEPL', protocol: 'VLESS', officialUrl: 'https://haozevpn.jlyvipaff.com/#/?code=6h2TMD5b' },
  { rank: 8, id: 'guangnianti', name: '光年梯', featured: false, startingPrice: '15元/月', couponCode: '未提供', routeType: 'IEPL', protocol: 'VLESS', officialUrl: 'https://gnt001.gntvipaff.cc/#/?code=rN3ybxa7' },
  { rank: 9, id: 'ermaoyun', name: '二猫云', featured: false, startingPrice: '25元/月', couponCode: '未提供', routeType: 'IEPL', protocol: 'VLESS', officialUrl: 'https://server.ermaotztz3.homes/#/?code=Vf45aB7S' },
  { rank: 10, id: 'guangsuyun', name: '光速云', featured: false, startingPrice: '24元/月', couponCode: '未提供', routeType: 'IPLC专线', protocol: 'VLESS', officialUrl: 'https://hu8jnfv.gsyvipaff.com/#/?code=vELLETdq' },
  { rank: 11, id: 'muguangjiasu', name: '暮光加速', featured: false, startingPrice: '20元/月', couponCode: 'mm88', routeType: 'IPLC专线', protocol: 'VLESS', officialUrl: 'https://njn.twilightaff.com/#/?code=AwUDlUfF' },
  { rank: 12, id: 'xingdaomeng', name: '星岛梦', featured: false, startingPrice: '20元/月', couponCode: '未提供', routeType: 'IPLC专线', protocol: 'VLESS', officialUrl: 'https://rweqr.xdmttt4.click/#/?code=lSVhHFnY' },
  { rank: 13, id: 'feiv', name: '飞V', featured: false, startingPrice: '25元/月', couponCode: 'fly1111', routeType: 'IEPL', protocol: 'VLESS', officialUrl: 'https://xz.flyvaff.com/#/?code=MfoDYZhb' },
  { rank: 14, id: 'bianyuanjiedian', name: '边缘节点', featured: false, startingPrice: '22元/月', couponCode: 'xk808', routeType: '未提供', protocol: 'VLESS', officialUrl: 'https://wep.edgenovaaff.com/#/?code=papME7sh' },
  { rank: 15, id: 'lingdongyun', name: '灵动云', featured: false, startingPrice: '20元/月', couponCode: 'ld888', routeType: 'IPLC专线', protocol: 'VLESS', officialUrl: 'https://xv.lingdongaff.com/#/?code=o90hdEVFl' },
  { rank: 16, id: 'shunyun', name: '瞬云', featured: false, startingPrice: '20元/月', couponCode: '未提供', routeType: 'IPLC专线', protocol: 'VLESS', officialUrl: 'https://ddd.jichang.best/#/register?code=weN73kGq' },
  { rank: 17, id: 'sujie', name: '速界', featured: false, startingPrice: '15元/月', couponCode: 'sujie80', routeType: 'IPLC专线', protocol: 'VLESS', officialUrl: 'https://pygllc.speedworldaff.cc/#/?code=ll8LjYBJ' },
  { rank: 18, id: 'langwang', name: '浪网', featured: false, startingPrice: '30元/月', couponCode: 'lw888', routeType: 'IPLC专线', protocol: 'VLESS', officialUrl: 'https://sa.wavenetaff.com/#/?code=SYKgKyc7' },
  { rank: 19, id: 'tiziyun', name: '梯子云', featured: false, startingPrice: '25元/月', couponCode: '2hy85', routeType: 'IPLC专线', protocol: 'VLESS', officialUrl: 'https://hz.ladderaff.com/#/?code=F0toRraB' },
  { rank: 20, id: 'kunpengjiasu', name: '鲲鹏加速', featured: false, startingPrice: '15元/月', couponCode: '未提供', routeType: 'IPLC专线', protocol: 'VLESS', officialUrl: 'https://kunpengjiasu.com/#/register?code=oBWoiCcv' },
  { rank: 21, id: 'shanyue', name: '闪跃', featured: false, startingPrice: '24元/月', couponCode: 'shanyue', routeType: 'IEPL', protocol: 'VLESS', officialUrl: 'https://koolykh88.flashleapaff.com/#/?code=vIqdvntr' },
  { rank: 22, id: 'yinxingren', name: '隐形人', featured: false, startingPrice: '24元/月', couponCode: 'yxr888', routeType: 'IPLC专线', protocol: 'VLESS', officialUrl: 'https://lw.invisibleaff.com/#/?code=8msgQBgl' },
  { rank: 23, id: 'yuntu', name: '云图', featured: false, startingPrice: '20元/月', couponCode: '未提供', routeType: 'IPLC专线', protocol: 'VLESS', officialUrl: 'https://super.ytjcok.org/#/register?code=BKvuyYJI' }
];

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

function httpGet(port, reqPath) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port, path: reqPath, method: 'GET' },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          resolve({ status: res.statusCode, headers: res.headers, body });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

async function run() {
  // 1. Validate src/data/services.json verbatim against expected baseline
  const servicesPath = path.join(ROOT, 'src', 'data', 'services.json');
  assert.ok(fs.existsSync(servicesPath), 'Missing src/data/services.json');
  const services = JSON.parse(fs.readFileSync(servicesPath, 'utf8'));
  assert.equal(services.length, 23, 'services.json must contain 23 records');

  const seenRanks = new Set();
  const seenIds = new Set();
  const sensitiveTokens = [];

  for (let i = 0; i < EXPECTED_SERVICES.length; i += 1) {
    const exp = EXPECTED_SERVICES[i];
    const act = services[i];
    assert.ok(act, `Missing record at index ${i}`);
    assert.equal(act.rank, exp.rank, `rank mismatch for ${exp.name}`);
    assert.equal(act.id, exp.id, `id mismatch for ${exp.name}`);
    assert.equal(act.name, exp.name, `name mismatch at rank ${exp.rank}`);
    assert.equal(Boolean(act.featured), exp.featured, `featured mismatch for ${exp.name}`);
    assert.equal(act.startingPrice, exp.startingPrice, `startingPrice mismatch for ${exp.name}`);
    assert.equal(act.couponCode, exp.couponCode, `couponCode mismatch for ${exp.name}`);
    assert.equal(act.routeType, exp.routeType, `routeType mismatch for ${exp.name}`);
    assert.equal(act.protocol, exp.protocol, `protocol mismatch for ${exp.name}`);
    assert.equal(act.officialUrl, exp.officialUrl, `officialUrl mismatch for ${exp.name}`);
    assert.ok(!seenRanks.has(act.rank), `Duplicate rank ${act.rank}`);
    assert.ok(!seenIds.has(act.id), `Duplicate id ${act.id}`);
    seenRanks.add(act.rank);
    seenIds.add(act.id);

    const parsed = new URL(act.officialUrl);
    const codeMatch = act.officialUrl.match(/[?&]code=([^&]+)/);
    assert.ok(codeMatch && codeMatch[1].length >= 4, `Invalid code param in ${act.officialUrl}`);
    sensitiveTokens.push(act.officialUrl, parsed.hostname, codeMatch[1]);
  }
  console.log('[check 1/5] src/data/services.json 23 条数据、排名唯一性与邀请码完整性校验通过');

  // 2. Scan dist/ for zero AFF leaks, zero forbidden labels, zero blocking UI, zero sitemap links in HTML
  assert.ok(fs.existsSync(DIST), 'Missing dist/ directory');
  const distFiles = walkFiles(DIST);
  const bannedPhrases = [
    '固定第1名',
    '固定第2名',
    '固定第7名',
    '固定席位',
    '年度主推席位',
    '永久主推',
    'alert(',
    'confirm(',
    'window.confirm',
    '离线双击模式',
    'npm run preview',
    'file:///'
  ];

  const htmlCount = distFiles.filter((f) => f.endsWith('.html')).length;
  for (const file of distFiles) {
    const base = path.basename(file);
    assert.notEqual(base, 'offline-go-map.js', 'offline-go-map.js must not be inside dist/');
    assert.notEqual(base, 'go-redirects.json', 'go-redirects.json must not be inside dist/');
    assert.notEqual(base, 'services.json', 'services.json must not be inside dist/');

    if (!/\.(html|js|css|json|xml|txt|webmanifest|svg)$/i.test(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    const rel = path.relative(DIST, file);

    for (const token of sensitiveTokens) {
      assert.ok(!text.includes(token), `Sensitive AFF token leaked in dist/${rel}: ${token}`);
    }
    for (const phrase of bannedPhrases) {
      assert.ok(!text.includes(phrase), `Banned phrase found in dist/${rel}: ${phrase}`);
    }
    if (file.endsWith('.html')) {
      assert.ok(
        !/href=["'][^"']*sitemap\.xml["']/i.test(text),
        `Visible sitemap.xml link found in dist/${rel}`
      );
    }
  }
  console.log(`[check 2/5] dist/ 安全与规范扫描通过（${distFiles.length} 个文件，${htmlCount} 个 HTML，零 AFF 泄露，零禁用词）`);

  // 3. Verify server artifacts exist outside dist/
  assert.ok(fs.existsSync(path.join(ROOT, 'functions', 'go', '[id].js')), 'Missing functions/go/[id].js');
  assert.ok(fs.existsSync(path.join(ROOT, 'server', 'go-redirects.json')), 'Missing server/go-redirects.json');
  assert.ok(fs.existsSync(path.join(ROOT, 'server', 'offline-go-map.js')), 'Missing server/offline-go-map.js');

  // 4. Live HTTP verification on ephemeral port
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const navHrefs = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href));
    const pageRoutes = Array.from(new Set([...navHrefs, '/privacy/', '/disclaimer/']));
    for (const route of pageRoutes) {
      const res = await httpGet(port, route);
      assert.equal(res.status, 200, `Expected 200 for ${route}, got ${res.status}`);
    }

    // Assets & SEO files
    for (const asset of [
      '/assets/styles.css',
      '/assets/app.js',
      '/assets/logo.svg',
      '/favicon.svg',
      '/manifest.webmanifest',
      '/sitemap.xml',
      '/robots.txt'
    ]) {
      const res = await httpGet(port, asset);
      assert.equal(res.status, 200, `Expected 200 for asset ${asset}, got ${res.status}`);
    }

    // Verify all 23 brand pages with & without trailing slash
    for (const s of EXPECTED_SERVICES) {
      const withSlash = await httpGet(port, `/brands/${s.id}/`);
      const noSlash = await httpGet(port, `/brands/${s.id}`);
      assert.equal(withSlash.status, 200, `Brand page /brands/${s.id}/ returned ${withSlash.status}`);
      assert.equal(noSlash.status, 200, `Brand page /brands/${s.id} returned ${noSlash.status}`);
      assert.ok(withSlash.body.includes(s.name), `Brand page missing name ${s.name}`);
      assert.ok(withSlash.body.includes(`/go/${s.id}`), `Brand page missing /go/${s.id} link`);
    }

    // Verify all 23 HTTP 302 redirects and security headers
    for (const s of EXPECTED_SERVICES) {
      const res = await httpGet(port, `/go/${s.id}`);
      assert.equal(res.status, 302, `Expected 302 for /go/${s.id}, got ${res.status}`);
      assert.equal(res.headers.location, s.officialUrl, `Wrong Location header for /go/${s.id}`);
      assert.equal(
        res.headers['cache-control'],
        'no-store, no-cache, must-revalidate, max-age=0',
        `Missing no-store header for /go/${s.id}`
      );
      assert.equal(res.headers['referrer-policy'], 'no-referrer', `Missing no-referrer for /go/${s.id}`);
      assert.equal(res.headers['x-robots-tag'], 'noindex, nofollow', `Missing X-Robots-Tag for /go/${s.id}`);
    }

    // Verify private files & non-existent paths return 404
    for (const blocked of ['/server/offline-go-map.js', '/server/go-redirects.json', '/non-existent-page/']) {
      const res = await httpGet(port, blocked);
      assert.equal(res.status, 404, `Expected 404 for ${blocked}, got ${res.status}`);
    }
    console.log(`[check 3/5] 本地 HTTP 预览服务验收通过（${pageRoutes.length} 导航/合规页 + 46 品牌页双路径 + 23 条 302 + 3 条 404 防护）`);

    // 5. Verify rank 1..23 DOM order consistency across home, brands, rankings, coupons
    for (const listRoute of ['/', '/brands/', '/rankings/', '/coupons/']) {
      const res = await httpGet(port, listRoute);
      let cursor = -1;
      for (const s of EXPECTED_SERVICES) {
        const needle = listRoute === '/' || listRoute === '/brands/' ? `data-id="${s.id}"` : `/brands/${s.id}/`;
        const idx = res.body.indexOf(needle, cursor + 1);
        assert.ok(idx > cursor, `Order mismatch on ${listRoute} for rank ${s.rank} (${s.name})`);
        cursor = idx;
      }
    }
    console.log('[check 4/5] 首页 / 品牌库 / 推荐榜 / 优惠码页 23 家顺序严格一致（1→23）');

    // Check internal links from every HTML page exist (no broken internal href)
    const sitemapXml = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
    const sitemapPaths = Array.from(sitemapXml.matchAll(/<loc>https?:\/\/[^/]+([^<]+)<\/loc>/g)).map(
      (m) => m[1]
    );
    const knownRoutes = new Set([
      ...pageRoutes,
      ...sitemapPaths,
      ...EXPECTED_SERVICES.map((s) => `/brands/${s.id}/`),
      ...EXPECTED_SERVICES.map((s) => `/go/${s.id}`)
    ]);
    for (const file of distFiles.filter((f) => f.endsWith('.html'))) {
      const html = fs.readFileSync(file, 'utf8');
      const rel = path.relative(DIST, file);
      const matches = html.matchAll(/href="(\/[^"#?]*)(?:[#?][^"]*)?"/g);
      for (const m of matches) {
        const href = m[1];
        if (href === '/favicon.svg' || href === '/manifest.webmanifest' || href.startsWith('/assets/')) continue;
        assert.ok(knownRoutes.has(href), `Broken internal link "${href}" in dist/${rel}`);
      }
    }
    console.log('[check 5/5] 全站内部链接完整性检查通过（0 失效链接）');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log('\n[PASS] 机场省钱网第一阶段全部自动化验收通过！');
}

run().catch((err) => {
  console.error('\n[FAIL]', err.message);
  process.exit(1);
});

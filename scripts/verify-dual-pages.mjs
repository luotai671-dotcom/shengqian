import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE } from '../src/config/site.mjs';
import { DEEP_REVIEWS_BY_ID } from '../src/data/deep-reviews.mjs';
import { BRAND_REVIEWS_BY_ID } from '../src/data/brand-reviews.mjs';
import { BRAND_ARCHIVE_META } from '../src/data/brand-archive-meta.mjs';
import { createPreviewServer } from './preview-server.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

function cnCount(text) {
  const m = String(text || '').match(/[\u4e00-\u9fa5]/g);
  return m ? m.length : 0;
}

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMainProseFromHtml(html) {
  const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  let body = mainMatch ? mainMatch[1] : html;
  body = body
    .replace(/<nav[\s\S]*?<\/nav>/gi, '')
    .replace(/<header[\s\S]*?<\/header>/gi, '')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '')
    .replace(/<aside[\s\S]*?<\/aside>/gi, '')
    .replace(/<table[\s\S]*?<\/table>/gi, '')
    .replace(/<pre[\s\S]*?<\/pre>/gi, '')
    .replace(/<code[\s\S]*?<\/code>/gi, '')
    .replace(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/gi, '')
    .replace(/<div class="dual-switch-bar"[\s\S]*?<\/div>\s*<\/div>/gi, '')
    .replace(/<div class="disclosure-banner"[\s\S]*?<\/div>/gi, '')
    .replace(/<section class="content-card" id="review-snapshot"[\s\S]*?<\/section>/gi, '')
    .replace(/<div class="faq-list"[\s\S]*?<\/div>\s*<\/section>/gi, '')
    .replace(/<section class="section-block" id="long-articles"[\s\S]*?<\/section>/gi, '')
    .replace(/<section class="section-block" id="related-articles"[\s\S]*?<\/section>/gi, '')
    .replace(/<section class="section-block" id="peer-(?:brands|reviews)"[\s\S]*?<\/section>/gi, '')
    .replace(/<section class="content-card" id="related-topics"[\s\S]*?<\/section>/gi, '')
    .replace(/<div class="related-links"[\s\S]*?<\/div>/gi, '');

  const parts = [];
  for (const m of body.matchAll(/<(?:p|li)[^>]*>([\s\S]*?)<\/(?:p|li)>/gi)) {
    const t = stripTags(m[1]);
    if (t) parts.push(t);
  }
  return parts.join('\n');
}

function buildNgrams(text, n = 8) {
  const clean = text.replace(/[^\u4e00-\u9fa5]/g, '');
  const set = new Set();
  for (let i = 0; i <= clean.length - n; i += 1) {
    set.add(clean.slice(i, i + n));
  }
  return set;
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter += 1;
  return inter / (a.size + b.size - inter);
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
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
      }
    );
    req.on('error', reject);
    req.end();
  });
}

function stripBrandNames(text, names) {
  let out = text;
  for (const n of names) {
    out = out.split(n).join('');
  }
  return out;
}

const BANNED_PHRASES = [
  '固定第1名',
  '固定第2名',
  '固定第7名',
  '固定席位',
  '第3—6名固定池',
  '年度主推席位',
  '永久主推',
  '实测速度达到',
  '实测丢包率0%',
  '99.9%在线率',
  '真实用户好评'
];

async function run() {
  const services = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'services.json'), 'utf8'));
  const allNames = services.map((s) => s.name);
  const sitemapXml = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
  assert.equal(services.length, 23, 'Expected exactly 23 services');

  const docs = [];
  const seenTitles = new Map();
  const seenDescs = new Map();
  const seenH1s = new Map();
  const seenOpenings = new Map();
  const seenClosings = new Map();
  const seenH2Sigs = new Map();
  const sentenceOwner = new Map();

  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    // 1. Validate all 46 dual pages (23 brand archives + 23 deep reviews)
    for (const s of services) {
      assert.ok(BRAND_REVIEWS_BY_ID[s.id], `Missing BRAND_REVIEWS_BY_ID for ${s.id}`);
      assert.ok(BRAND_ARCHIVE_META[s.id], `Missing BRAND_ARCHIVE_META for ${s.id}`);
      assert.ok(DEEP_REVIEWS_BY_ID[s.id], `Missing DEEP_REVIEWS_BY_ID for ${s.id}`);

      const pairs = [
        { kind: 'archive', route: `/brands/${s.id}/`, otherRoute: `/reviews/${s.id}/` },
        { kind: 'review', route: `/reviews/${s.id}/`, otherRoute: `/brands/${s.id}/` }
      ];

      for (const p of pairs) {
        // Check dist and root files exist
        const relFile = path.join(p.route.replace(/^\/+|\/+$/g, ''), 'index.html');
        assert.ok(fs.existsSync(path.join(DIST, relFile)), `Missing dist/${relFile}`);
        assert.ok(fs.existsSync(path.join(ROOT, relFile)), `Missing root ${relFile}`);

        // HTTP 200 with and without trailing slash
        const r1 = await httpGet(port, p.route);
        const r2 = await httpGet(port, p.route.replace(/\/$/, ''));
        assert.equal(r1.status, 200, `${p.route} returned ${r1.status}`);
        assert.equal(r2.status, 200, `${p.route} (no slash) returned ${r2.status}`);
        assert.ok(sitemapXml.includes(`${SITE.url}${p.route}</loc>`), `sitemap missing ${p.route}`);

        const html = r1.body;
        const title = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '';
        const desc = (html.match(/<meta\s+name="description"\s+content="([^"]*)"/i) || [])[1] || '';
        const h1Matches = Array.from(html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi));
        assert.equal(h1Matches.length, 1, `Expected 1 <h1> in ${p.route}`);
        const h1 = stripTags(h1Matches[0][1]);
        const h2List = Array.from(html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)).map((m) =>
          stripTags(m[1])
        );
        const h3List = Array.from(html.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/gi)).map((m) =>
          stripTags(m[1])
        );
        assert.ok(h2List.length >= 5, `${p.route} has too few H2s: ${h2List.length}`);
        assert.ok(h3List.length >= 2, `${p.route} must have H3 subsections, got ${h3List.length}`);

        // Unique title / desc / h1
        assert.ok(!seenTitles.has(title), `Duplicate title: ${p.route} vs ${seenTitles.get(title)}`);
        assert.ok(!seenDescs.has(desc), `Duplicate description: ${p.route} vs ${seenDescs.get(desc)}`);
        assert.ok(!seenH1s.has(h1), `Duplicate H1: ${p.route} vs ${seenH1s.get(h1)}`);
        seenTitles.set(title, p.route);
        seenDescs.set(desc, p.route);
        seenH1s.set(h1, p.route);

        // Unique canonical & breadcrumb
        assert.ok(
          html.includes(`<link rel="canonical" href="${SITE.url}${p.route}">`),
          `Missing/wrong canonical in ${p.route}`
        );
        assert.ok(html.includes('class="breadcrumb"'), `Missing breadcrumb in ${p.route}`);

        // TOC anchor validity
        const ids = new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g)).map((m) => m[1]));
        const tocMatch = html.match(/<nav class="page-toc"[\s\S]*?<\/nav>/i);
        assert.ok(tocMatch, `Missing TOC on ${p.route}`);
        for (const am of tocMatch[0].matchAll(/href="#([^"]+)"/g)) {
          assert.ok(ids.has(am[1]), `Broken TOC anchor #${am[1]} on ${p.route}`);
        }

        // JSON-LD check: Article + FAQPage + BreadcrumbList (+ Service on archive)
        const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
        assert.ok(ldMatch, `Missing JSON-LD on ${p.route}`);
        const ldTypes = new Set(JSON.parse(ldMatch[1])['@graph'].map((n) => n['@type']));
        assert.ok(ldTypes.has('Article'), `Missing Article schema on ${p.route}`);
        assert.ok(ldTypes.has('FAQPage'), `Missing FAQPage schema on ${p.route}`);
        assert.ok(ldTypes.has('BreadcrumbList'), `Missing BreadcrumbList schema on ${p.route}`);
        if (p.kind === 'archive') {
          assert.ok(ldTypes.has('Service'), `Missing Service schema on ${p.route}`);
        }

        // Bidirectional link between /brands/<id>/ and /reviews/<id>/
        assert.ok(html.includes(`href="${p.otherRoute}"`), `Missing bidirectional link to ${p.otherRoute} on ${p.route}`);

        // Service data binding check
        assert.ok(html.includes(s.name), `${p.route} missing brand name ${s.name}`);
        assert.ok(html.includes(s.startingPrice), `${p.route} missing startingPrice ${s.startingPrice}`);
        assert.ok(html.includes(s.routeType), `${p.route} missing routeType ${s.routeType}`);
        assert.ok(html.includes(s.protocol), `${p.route} missing protocol ${s.protocol}`);
        assert.ok(html.includes(s.couponCode), `${p.route} missing couponCode ${s.couponCode}`);
        assert.ok(html.includes(`/go/${s.id}`), `${p.route} missing /go/${s.id}`);

        // Zero banned/fabricated phrases & zero AFF leaks
        const rawText = stripTags(html);
        for (const bp of BANNED_PHRASES) {
          assert.ok(!rawText.includes(bp), `Banned/fabricated phrase "${bp}" in ${p.route}`);
        }
        assert.ok(!html.includes(s.officialUrl), `AFF URL leaked into HTML ${p.route}`);

        // Pure Chinese body word count
        const prose = extractMainProseFromHtml(html);
        const cn = cnCount(prose);
        assert.ok(cn >= 1500, `${p.route} pure Chinese prose too short: ${cn} < 1500`);

        // Track opening / closing / H2 signature / sentences / 8-gram set
        let openingKey = '';
        let closingKey = '';
        let dataProse = '';
        let h2Sig = '';
        if (p.kind === 'archive') {
          const br = BRAND_REVIEWS_BY_ID[s.id];
          const am = BRAND_ARCHIVE_META[s.id];
          openingKey = br.intro.paragraphs[0];
          closingKey = am.editorialSummary.paragraphs.at(-1);
          h2Sig = h2List.slice(2, -3).join('|');
          dataProse = [
            ...['intro', 'positioning', 'pricingPlans', 'routeArch', 'vlessSupport', 'quotaMultiplier', 'fitScenarios', 'unfitScenarios', 'windowsGuide', 'macosGuide', 'mobileGuide', 'renewalNotes', 'prosConsAnalysis', 'testMethodology']
              .flatMap((k) => [...(br[k].paragraphs || []), ...(br[k].list || [])]),
            ...(am.subSections?.clientCompat?.paragraphs || []),
            ...(am.subSections?.prePurchaseCheck?.paragraphs || []),
            ...(am.editorialSummary?.paragraphs || []),
            ...(am.editorialSummary?.takeaways || [])
          ].join('\n');
        } else {
          const dr = DEEP_REVIEWS_BY_ID[s.id];
          openingKey = dr.opening[0];
          closingKey = dr.verdict.paragraphs.at(-1);
          h2Sig = (dr.sections || []).map((sec) => sec.heading).join('|');
          dataProse = [
            ...(dr.opening || []),
            ...(dr.sections || []).flatMap((sec) => [
              ...(sec.paragraphs || []),
              ...(sec.list || []),
              ...(sec.subsections || []).flatMap((sub) => [...(sub.paragraphs || []), ...(sub.list || [])])
            ]),
            ...(dr.verdict?.paragraphs || [])
          ].join('\n');
          // Verify deep review FAQ count and length >= 200 pure CN chars
          assert.ok((dr.faq || []).length >= 3, `${p.route} needs >=3 FAQs`);
          for (const f of dr.faq) {
            const fc = cnCount(f.a);
            assert.ok(fc >= 200, `${p.route} FAQ "${f.q}" too short: ${fc} < 200`);
          }
        }

        assert.ok(openingKey && !seenOpenings.has(openingKey), `Duplicate opening on ${p.route}`);
        assert.ok(closingKey && !seenClosings.has(closingKey), `Duplicate closing on ${p.route}`);
        assert.ok(!seenH2Sigs.has(h2Sig), `Duplicate H2 template signature on ${p.route} vs ${seenH2Sigs.get(h2Sig)}`);
        seenOpenings.set(openingKey, p.route);
        seenClosings.set(closingKey, p.route);
        seenH2Sigs.set(h2Sig, p.route);

        const dataCn = cnCount(dataProse);
        assert.ok(dataCn >= 1500, `${p.route} raw data prose too short: ${dataCn} < 1500`);

        // Duplicate >=30 char sentence detector
        for (const sent of dataProse.split(/[。！？；\n]+/)) {
          const cleanSent = stripBrandNames(sent, allNames).replace(/[^\u4e00-\u9fa5]/g, '');
          if (cleanSent.length >= 30) {
            if (sentenceOwner.has(cleanSent) && sentenceOwner.get(cleanSent) !== p.route) {
              throw new Error(
                `Duplicate >=30 CN char sentence between ${sentenceOwner.get(cleanSent)} and ${p.route}: "${sent.trim()}"`
              );
            }
            sentenceOwner.set(cleanSent, p.route);
          }
        }

        docs.push({
          id: s.id,
          name: s.name,
          kind: p.kind,
          route: p.route,
          cn,
          dataCn,
          h1,
          ngrams: buildNgrams(stripBrandNames(dataProse, allNames), 8)
        });
      }
    }

    // 2. Pairwise 8-gram Jaccard across ALL 1,035 pairs (including 23 self-pairs)
    let maxJaccard = 0;
    let maxPair = '';
    let maxSelfJaccard = 0;
    let maxSelfPair = '';
    let pairCount = 0;

    for (let i = 0; i < docs.length; i += 1) {
      for (let j = i + 1; j < docs.length; j += 1) {
        pairCount += 1;
        const sim = jaccard(docs[i].ngrams, docs[j].ngrams);
        if (sim > maxJaccard) {
          maxJaccard = sim;
          maxPair = `${docs[i].route} <-> ${docs[j].route}`;
        }
        if (docs[i].id === docs[j].id && sim > maxSelfJaccard) {
          maxSelfJaccard = sim;
          maxSelfPair = `${docs[i].route} <-> ${docs[j].route}`;
        }
        assert.ok(
          sim < 0.12,
          `Jaccard too high (${sim.toFixed(4)}) between ${docs[i].route} and ${docs[j].route}`
        );
      }
    }

    // 3. Check 3 distinct action buttons on /, /recommend/, /brands/, /budget/
    const cardPages = ['/', '/recommend/', '/brands/', '/budget/'];
    for (const cp of cardPages) {
      const r = await httpGet(port, cp);
      assert.equal(r.status, 200, `${cp} returned ${r.status}`);
      for (const s of services) {
        if (cp === '/budget/' && s.startingPriceNum > 18) continue;
        assert.ok(r.body.includes(`href="/brands/${s.id}/"`), `${cp} missing /brands/${s.id}/`);
        assert.ok(r.body.includes(`href="/reviews/${s.id}/"`), `${cp} missing /reviews/${s.id}/`);
        assert.ok(r.body.includes(`href="/go/${s.id}"`), `${cp} missing /go/${s.id}`);
      }
    }

    // Also check /reviews/ hub links all 23 deep reviews
    const revHub = await httpGet(port, '/reviews/');
    assert.equal(revHub.status, 200);
    for (const s of services) {
      assert.ok(revHub.body.includes(`href="/reviews/${s.id}/"`), `/reviews/ missing /reviews/${s.id}/`);
    }

    // 4. Print complete summary report
    const archives = docs.filter((d) => d.kind === 'archive');
    const reviews = docs.filter((d) => d.kind === 'review');
    const minArch = Math.min(...archives.map((d) => d.dataCn));
    const maxArch = Math.max(...archives.map((d) => d.dataCn));
    const minRev = Math.min(...reviews.map((d) => d.dataCn));
    const maxRev = Math.max(...reviews.map((d) => d.dataCn));

    console.log(`[dual 1/4] 46 个独立双页面（23 档案 + 23 深度测评）dist/ 与根目录齐全、HTTP 200、sitemap 收录通过`);
    console.log(`[dual 2/4] 正文字数达标：品牌档案 ${minArch}–${maxArch} 纯中文字；独立深度测评 ${minRev}–${maxRev} 纯中文字`);
    console.log(
      `[dual 3/4] 去重相似度审计通过：共对比 ${pairCount} 对，0 条 ≥30 字重复句；全局最高 8-gram Jaccard = ${maxJaccard.toFixed(
        4
      )} (${maxPair})；同品牌档案vs测评最高 Jaccard = ${maxSelfJaccard.toFixed(4)} (${maxSelfPair})`
    );
    console.log(`[dual 4/4] 首页/推荐页/品牌库/便宜专场三按钮及 /reviews/ 枢纽矩阵 23 条独立入口验证通过`);
    console.log('\n--- 46 页纯中文正文字数清单 ---');
    for (const s of services) {
      const a = archives.find((d) => d.id === s.id);
      const v = reviews.find((d) => d.id === s.id);
      console.log(
        `#${String(s.rank).padStart(2, '0')} ${s.name.padEnd(4, '　')} | archive=${a.dataCn}字 (html=${a.cn}字) | review=${v.dataCn}字 (html=${v.cn}字)`
      );
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error('[dual FAIL]', err.message);
  process.exit(1);
});

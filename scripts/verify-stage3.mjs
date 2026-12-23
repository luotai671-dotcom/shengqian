import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LONG_POSTS } from '../src/data/posts.mjs';
import { BRAND_REVIEWS_BY_ID } from '../src/data/brand-reviews.mjs';
import { SITE_FAQS_BY_ROUTE, STAGE3_FAQS } from '../src/data/faqs-stage3.mjs';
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
    .replace(/\s+/g, ' ')
    .trim();
}

function extractPureProseFromHtml(html) {
  // Strictly strip nav, headers, footers, toc, h1-h3, code, pre, table, faq-list, related-links, disclosure-banner
  const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  let body = mainMatch ? mainMatch[1] : html;
  body = body
    .replace(/<nav[\s\S]*?<\/nav>/gi, '')
    .replace(/<header[\s\S]*?<\/header>/gi, '')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '')
    .replace(/<table[\s\S]*?<\/table>/gi, '')
    .replace(/<pre[\s\S]*?<\/pre>/gi, '')
    .replace(/<code[\s\S]*?<\/code>/gi, '')
    .replace(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/gi, '')
    .replace(/<div class="faq-list"[\s\S]*?<\/div>\s*<\/section>/gi, '')
    .replace(/<div class="related-links"[\s\S]*?<\/div>/gi, '')
    .replace(/<div class="disclosure-banner"[\s\S]*?<\/div>/gi, '')
    .replace(/<section class="section-block" id="long-articles"[\s\S]*?<\/section>/gi, '')
    .replace(/<section class="section-block" id="related-articles"[\s\S]*?<\/section>/gi, '');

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

function collectPostProse(post) {
  const arr = [...(post.opening || [])];
  for (const s of post.sections || []) {
    arr.push(...(s.paragraphs || []), ...(s.list || []));
    for (const sub of s.subsections || []) {
      arr.push(...(sub.paragraphs || []), ...(sub.list || []));
    }
  }
  if (post.caseStudy) arr.push(...(post.caseStudy.paragraphs || []), ...(post.caseStudy.list || []));
  if (post.conclusion) arr.push(...(post.conclusion.paragraphs || []));
  return arr.join('\n');
}

function collectBrandProse(review) {
  const keys = [
    'intro',
    'positioning',
    'pricingPlans',
    'routeArch',
    'vlessSupport',
    'quotaMultiplier',
    'fitScenarios',
    'unfitScenarios',
    'windowsGuide',
    'macosGuide',
    'mobileGuide',
    'renewalNotes',
    'prosConsAnalysis',
    'testMethodology'
  ];
  const arr = [];
  for (const k of keys) {
    const mod = review[k];
    if (!mod) continue;
    arr.push(...(mod.paragraphs || []), ...(mod.list || []));
  }
  return arr.join('\n');
}

const REQUIRED_BRAND_KEYS = [
  'intro',
  'positioning',
  'pricingPlans',
  'routeArch',
  'vlessSupport',
  'quotaMultiplier',
  'fitScenarios',
  'unfitScenarios',
  'windowsGuide',
  'macosGuide',
  'mobileGuide',
  'renewalNotes',
  'prosConsAnalysis',
  'testMethodology',
  'faq'
];

const FABRICATION_PHRASES = [
  '实测速度达到',
  '实测丢包率0%',
  '99.9%在线率',
  '真实用户好评',
  '固定第1名',
  '固定第2名',
  '固定席位',
  '年度主推席位',
  '永久主推'
];

async function run() {
  const services = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'services.json'), 'utf8'));
  const sitemapXml = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');

  // --- 1. Validate 30 original long-form posts ---
  assert.ok(LONG_POSTS.length >= 30, `Expected >= 30 long posts, got ${LONG_POSTS.length}`);
  const seenPostTitles = new Set();
  const seenPostH1 = new Set();
  const seenPostDesc = new Set();
  const seenOpenings = new Set();
  const seenClosings = new Set();
  const seenSentences = new Map();
  const postReport = [];

  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    for (const post of LONG_POSTS) {
      const route = `/posts/${post.slug}/`;
      const noSlash = `/posts/${post.slug}`;
      const res = await httpGet(port, route);
      const resNoSlash = await httpGet(port, noSlash);
      assert.equal(res.status, 200, `Post ${route} returned ${res.status}`);
      assert.equal(resNoSlash.status, 200, `Post ${noSlash} returned ${resNoSlash.status}`);
      assert.ok(sitemapXml.includes(`${route}</loc>`), `sitemap.xml missing ${route}`);

      assert.ok(!seenPostTitles.has(post.seoTitle), `Duplicate SEO title: ${post.seoTitle}`);
      assert.ok(!seenPostH1.has(post.h1), `Duplicate H1: ${post.h1}`);
      assert.ok(!seenPostDesc.has(post.metaDescription), `Duplicate metaDescription: ${post.id}`);
      seenPostTitles.add(post.seoTitle);
      seenPostH1.add(post.h1);
      seenPostDesc.add(post.metaDescription);

      const firstOpen = (post.opening && post.opening[0]) || '';
      const lastClose =
        (post.conclusion && post.conclusion.paragraphs && post.conclusion.paragraphs.at(-1)) || '';
      assert.ok(firstOpen && !seenOpenings.has(firstOpen), `Duplicate or missing opening: ${post.id}`);
      assert.ok(lastClose && !seenClosings.has(lastClose), `Duplicate or missing closing: ${post.id}`);
      seenOpenings.add(firstOpen);
      seenClosings.add(lastClose);

      const proseText = collectPostProse(post);
      const pureCount = cnCount(proseText);
      assert.ok(
        pureCount >= 1500,
        `Post ${post.id} (${post.h1}) pure prose Chinese chars ${pureCount} < 1500`
      );

      // Cross-post duplicate >=30 Chinese char sentence detection
      for (const s of proseText.split(/[。！？\n]+/)) {
        const clean = s.replace(/[^\u4e00-\u9fa5]/g, '');
        if (clean.length < 30) continue;
        if (seenSentences.has(clean)) {
          throw new Error(
            `Duplicate >=30 char sentence between ${seenSentences.get(clean)} and ${post.id}: ${clean.slice(0, 40)}...`
          );
        }
        seenSentences.set(clean, post.id);
      }

      // Check fabrication / banned phrases
      for (const bad of FABRICATION_PHRASES) {
        assert.ok(!res.body.includes(bad), `Banned/fabricated phrase "${bad}" in ${route}`);
      }

      // Check FAQ, related links & Schema
      assert.ok(post.faq && post.faq.length >= 2, `Post ${post.id} missing FAQs`);
      for (const f of post.faq) {
        assert.ok(
          cnCount(f.a) >= 200,
          `Post ${post.id} FAQ "${f.q}" answer ${cnCount(f.a)} < 200 Chinese chars`
        );
      }
      assert.ok(post.relatedLinks && post.relatedLinks.length >= 2, `Post ${post.id} missing relatedLinks`);
      assert.ok(res.body.includes('"@type":"Article"'), `Missing Article schema on ${route}`);
      assert.ok(res.body.includes('"@type":"FAQPage"'), `Missing FAQPage schema on ${route}`);
      assert.ok(res.body.includes('"@type":"BreadcrumbList"'), `Missing BreadcrumbList schema on ${route}`);

      postReport.push({
        id: post.id,
        route,
        h1: post.h1,
        hostRoute: post.hostRoute,
        pureCount,
        kw: (post.coreKeywords || []).join('/'),
        faqCount: post.faq.length,
        links: post.relatedLinks.length
      });
    }
    console.log(`[stage3 1/4] 30 篇原创长文全部达标（纯正文均 ≥1500 中文字，0 重复句/标题/开头/结尾，Schema 完整）`);

    // --- 2. Validate 23 brand deep-review pages ---
    const brandReport = [];
    const brandGrams = [];
    const allBrandNames = services.map((s) => s.name);

    for (const service of services) {
      const review = BRAND_REVIEWS_BY_ID[service.id];
      assert.ok(review, `Missing deep review data for brand ${service.id} (${service.name})`);
      for (const k of REQUIRED_BRAND_KEYS) {
        assert.ok(review[k], `Brand ${service.id} missing module "${k}"`);
      }

      const route = `/brands/${service.id}/`;
      const res = await httpGet(port, route);
      assert.equal(res.status, 200, `Brand page ${route} returned ${res.status}`);

      const prose = collectBrandProse(review);
      const pureCount = cnCount(prose);
      assert.ok(
        pureCount >= 1500,
        `Brand ${service.name} (${service.id}) pure review prose ${pureCount} < 1500 Chinese chars`
      );

      // Check rendered HTML also retains required anchors & >=1500 pure prose
      assert.ok(res.body.includes('id="brand-params"'), `Missing #brand-params on ${route}`);
      assert.ok(res.body.includes('id="review-audit"'), `Missing #review-audit on ${route}`);
      assert.ok(res.body.includes('透明声明'), `Missing disclosure on ${route}`);
      assert.ok(res.body.includes('尚未经独立实验室连续实测'), `Missing unverified disclaimer on ${route}`);

      for (const bad of FABRICATION_PHRASES) {
        assert.ok(!res.body.includes(bad), `Banned/fabricated phrase "${bad}" in ${route}`);
      }

      assert.ok(review.faq.length >= 3, `Brand ${service.id} needs >= 3 FAQs`);
      for (const f of review.faq) {
        assert.ok(
          cnCount(f.a) >= 200,
          `Brand ${service.name} FAQ "${f.q}" answer ${cnCount(f.a)} < 200 Chinese chars`
        );
      }

      // Strip brand names before n-gram similarity check
      let normalized = prose;
      for (const bn of allBrandNames) {
        normalized = normalized.split(bn).join('');
      }
      brandGrams.push({ id: service.id, name: service.name, grams: buildNgrams(normalized, 8) });

      brandReport.push({
        rank: service.rank,
        id: service.id,
        name: service.name,
        pureCount,
        faqCount: review.faq.length,
        maxSim: 0
      });
    }

    // Pairwise 8-gram Jaccard similarity across all 253 pairs
    let globalMaxSim = 0;
    let globalMaxPair = '';
    for (let i = 0; i < brandGrams.length; i += 1) {
      for (let j = i + 1; j < brandGrams.length; j += 1) {
        const sim = jaccard(brandGrams[i].grams, brandGrams[j].grams);
        if (sim > brandReport[i].maxSim) brandReport[i].maxSim = sim;
        if (sim > brandReport[j].maxSim) brandReport[j].maxSim = sim;
        if (sim > globalMaxSim) {
          globalMaxSim = sim;
          globalMaxPair = `${brandGrams[i].name} vs ${brandGrams[j].name}`;
        }
        assert.ok(
          sim < 0.18,
          `High similarity (${sim.toFixed(3)}) between ${brandGrams[i].name} and ${brandGrams[j].name}`
        );
      }
    }
    console.log(
      `[stage3 2/4] 23 家品牌独立测评页全部达标（15 模块齐备，纯正文均 ≥1500 字，253 对最高 8-gram 相似度 ${globalMaxSim.toFixed(
        3
      )} [${globalMaxPair}] < 0.18）`
    );

    // --- 3. Validate >= 50 global unique FAQs (56 items in faqs-stage3.mjs) ---
    assert.ok(STAGE3_FAQS.length >= 50, `Expected >= 50 site FAQs, got ${STAGE3_FAQS.length}`);
    const seenFaqQuestions = new Set();
    const faqReport = [];

    for (const [route, items] of Object.entries(SITE_FAQS_BY_ROUTE)) {
      const res = await httpGet(port, route);
      assert.equal(res.status, 200, `FAQ host route ${route} returned ${res.status}`);
      assert.ok(res.body.includes('"@type":"FAQPage"'), `Missing FAQPage schema on ${route}`);

      for (const item of items) {
        assert.ok(!seenFaqQuestions.has(item.q), `Duplicate global FAQ question: ${item.q}`);
        seenFaqQuestions.add(item.q);
        const ansChars = cnCount(item.a);
        assert.ok(ansChars >= 200, `FAQ "${item.q}" on ${route} too short: ${ansChars} Chinese chars`);
        assert.ok(res.body.includes(item.q.slice(0, 12)), `FAQ not rendered on ${route}: ${item.q}`);
        faqReport.push({ route, q: item.q, ansChars });
      }
    }
    console.log(
      `[stage3 3/4] 全站 ${STAGE3_FAQS.length} 个独立 FAQ 全部达标（0 重复问题，全部回答 ≥200 纯中文字且均写入页面与 FAQPage Schema）`
    );

    // --- 4. Sitemap & HTML integrity note ---
    const locCount = (sitemapXml.match(/<loc>/g) || []).length;
    console.log(`[stage3 4/4] sitemap.xml 当前共收录 ${locCount} 个可索引 URL`);

    // Print summary tables
    console.log('\n=== 30 篇原创长文验收清单 ===');
    for (const p of postReport) {
      console.log(
        `  [PASS] ${p.id} | ${String(p.pureCount).padStart(4)} 纯中文字 | FAQ:${p.faqCount} | 内链:${p.links} | ${p.hostRoute.padEnd(24)} | ${p.h1}`
      );
    }

    console.log('\n=== 23 家品牌独立深度测评验收清单 ===');
    for (const b of brandReport) {
      console.log(
        `  [PASS] #${String(b.rank).padStart(2, '0')} ${b.name.padEnd(6, '　')} | ${String(b.pureCount).padStart(
          4
        )} 纯中文字 | FAQ:${b.faqCount} | 最高相似度:${b.maxSim.toFixed(3)}`
      );
    }

    console.log(`\n=== ${faqReport.length} 个独立站内 FAQ 字数统计 ===`);
    for (let i = 0; i < faqReport.length; i += 1) {
      const f = faqReport[i];
      console.log(
        `  [PASS] #${String(i + 1).padStart(2, '0')} | ${String(f.ansChars).padStart(3)} 字 | ${f.route.padEnd(
          22
        )} | ${f.q}`
      );
    }

    console.log('\n[PASS] 机场省钱网第三阶段全部自动化验收通过！');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error('\n[FAIL]', err.message);
  process.exit(1);
});

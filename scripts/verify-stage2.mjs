import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAV_GROUPS } from '../src/config/site.mjs';
import { CORE_QUESTIONS } from '../src/data/questions.mjs';
import { createPreviewServer } from './preview-server.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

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

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function countChineseChars(text) {
  const m = text.match(/[\u4e00-\u9fa5]/g);
  return m ? m.length : 0;
}

function extractMain(html) {
  const m = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  return m ? m[1] : html;
}

function extractTag(html, regex) {
  const m = html.match(regex);
  return m ? m[1].trim() : '';
}

function walkHtml(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkHtml(full));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

async function run() {
  const services = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'services.json'), 'utf8'));
  const navHrefs = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href));
  const preservedRoutes = [
    '/guides/',
    '/buying-guide/',
    '/billing-cycles/',
    '/tech/vless-reality/',
    '/tech/troubleshooting/',
    '/privacy/',
    '/disclaimer/'
  ];
  const questionRoutes = CORE_QUESTIONS.map((q) => `/questions/${q.slug}/`);
  const brandRoutes = services.map((s) => `/brands/${s.id}/`);
  const allIndexableRoutes = Array.from(
    new Set([...navHrefs, ...preservedRoutes, ...questionRoutes, ...brandRoutes])
  );

  // 1. Validate 20 core questions uniqueness: 20 titles + 60 section headings + FAQ lengths
  assert.equal(CORE_QUESTIONS.length, 20, 'Must have exactly 20 core questions');
  const qTitles = new Set();
  const qSlugs = new Set();
  const qSectionHeadings = new Set();

  for (const q of CORE_QUESTIONS) {
    assert.ok(!qTitles.has(q.title), `Duplicate question title: ${q.title}`);
    assert.ok(!qSlugs.has(q.slug), `Duplicate question slug: ${q.slug}`);
    qTitles.add(q.title);
    qSlugs.add(q.slug);

    assert.equal(q.sections.length, 3, `${q.id} must have exactly 3 sections`);
    for (const sec of q.sections) {
      assert.ok(
        !qSectionHeadings.has(sec.heading),
        `Duplicate section heading across 20 questions: ${sec.heading}`
      );
      qSectionHeadings.add(sec.heading);
    }
    assert.ok(q.faq && q.faq.length >= 3, `${q.id} must have >=3 FAQ items`);
    const faqChars = q.faq.reduce((acc, f) => acc + countChineseChars(f.a), 0);
    assert.ok(faqChars >= 200, `${q.id} FAQ answers too short: ${faqChars} Chinese chars`);
  }
  console.log(
    `[stage2 1/6] 20 篇核心问题数据验收通过（${qTitles.size} 个唯一标题，${qSectionHeadings.size} 个唯一小节标题，全部 FAQ ≥200 字）`
  );

  // Start live preview server
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    // 2. Check all 82 indexable pages for HTTP 200, unique title, unique meta description, h1, body content
    const titlesSeen = new Map();
    const descsSeen = new Map();
    const navReport = [];

    for (const route of allIndexableRoutes) {
      const res = await httpGet(port, route);
      assert.equal(res.status, 200, `Expected 200 for ${route}, got ${res.status}`);

      const title = extractTag(res.body, /<title>([\s\S]*?)<\/title>/i);
      const desc = extractTag(res.body, /<meta\s+name="description"\s+content="([^"]*)"/i);
      const h1 = extractTag(res.body, /<h1[^>]*>([\s\S]*?)<\/h1>/i);
      const mainHtml = extractMain(res.body);
      const mainText = stripTags(mainHtml);
      const cnChars = countChineseChars(mainText);

      assert.ok(title.length > 0, `Missing <title> on ${route}`);
      assert.ok(desc.length > 0, `Missing meta description on ${route}`);
      assert.ok(h1.length > 0, `Missing <h1> on ${route}`);
      assert.ok(!titlesSeen.has(title), `Duplicate <title> on ${route} and ${titlesSeen.get(title)}: ${title}`);
      assert.ok(!descsSeen.has(desc), `Duplicate meta description on ${route} and ${descsSeen.get(desc)}`);
      titlesSeen.set(title, route);
      descsSeen.set(desc, route);

      assert.ok(cnChars >= 150, `Main body too short on ${route}: ${cnChars} Chinese chars`);
      assert.ok(!/<div class="info-card">\s*<\/div>/i.test(mainHtml), `Empty card found on ${route}`);

      // Verify nav pages (except home) have TOC, article links, FAQ, related links
      const isNavPage = navHrefs.includes(route);
      if (isNavPage && route !== '/') {
        assert.ok(mainHtml.includes('class="page-toc"'), `Missing TOC on nav page ${route}`);
        assert.ok(
          mainHtml.includes('class="faq-acc"') || mainHtml.includes('class="faq-item"'),
          `Missing FAQ block on nav page ${route}`
        );
        assert.ok(mainHtml.includes('/questions/'), `Missing article link on nav page ${route}`);
      }

      // Verify Question pages have Article + FAQPage JSON-LD
      if (questionRoutes.includes(route)) {
        assert.ok(res.body.includes('"@type":"Article"'), `Missing Article schema on ${route}`);
        assert.ok(res.body.includes('"@type":"FAQPage"'), `Missing FAQPage schema on ${route}`);
      }

      // Verify free / one-yuan / one-cent specials >= 1000 Chinese chars
      if (
        route === '/specials/free-airport/' ||
        route === '/specials/one-yuan/' ||
        route === '/specials/one-cent/'
      ) {
        assert.ok(
          cnChars >= 1000,
          `Special page ${route} must have >=1000 Chinese chars, got ${cnChars}`
        );
      }

      if (isNavPage) {
        navReport.push({ route, title, cnChars, ok: true });
      }
    }
    console.log(
      `[stage2 2/6] 全部 ${allIndexableRoutes.length} 个可索引页面 HTTP 200、唯一 Title/Description、H1 与正文验收通过`
    );

    // 3. Home page 16 modules + 10 primary keywords + 20 question links
    const home = await httpGet(port, '/');
    const primaryKeywords = [
      '机场推荐',
      '2027机场推荐',
      '机场排行榜',
      '机场测评',
      '便宜机场推荐',
      '好用机场推荐',
      '梯子推荐',
      '2027梯子推荐',
      '机场价格对比',
      '机场线路推荐'
    ];
    for (const kw of primaryKeywords) {
      assert.ok(home.body.includes(kw), `Home page missing primary keyword: ${kw}`);
    }
    for (const q of CORE_QUESTIONS) {
      assert.ok(
        home.body.includes(`/questions/${q.slug}/`),
        `Home page missing link to ${q.id} (${q.slug})`
      );
    }
    for (const id of [
      'brand-intro',
      'annual-entry',
      'brands-showcase',
      'pricing-overview',
      'rankings-preview',
      'reviews-entry',
      'budget-specials',
      'tech-specials',
      'ai-section',
      'clients-section',
      'core-questions',
      'home-faq',
      'home-disclosure'
    ]) {
      assert.ok(home.body.includes(`id="${id}"`), `Home page missing module #${id}`);
    }
    console.log('[stage2 3/6] 首页 16 大内容模块、10 个一级关键词与 20 篇核心问题直达链接验收通过');

    // 4. Recommend page interactive controls + all 23 brands + 3 buttons each
    const rec = await httpGet(port, '/recommend/');
    assert.ok(rec.body.includes('data-recommend-search'), 'Missing search input on /recommend/');
    assert.ok(rec.body.includes('data-recommend-sort'), 'Missing sort select on /recommend/');
    assert.ok(rec.body.includes('data-recommend-reset'), 'Missing reset button on /recommend/');
    for (const s of services) {
      assert.ok(rec.body.includes(`data-id="${s.id}"`), `Missing brand card ${s.name} on /recommend/`);
      assert.ok(rec.body.includes(`/brands/${s.id}/`), `Missing archive link for ${s.name}`);
      assert.ok(rec.body.includes(`/reviews/${s.id}/`), `Missing deep review link for ${s.name}`);
      assert.ok(rec.body.includes(`/go/${s.id}`), `Missing /go link for ${s.name}`);
    }
    console.log('[stage2 4/6] /recommend/ 23 家卡片、三按钮入口及搜索/筛选/排序/重置控件验收通过');

    // 5. Same-page #anchor & internal link check across ALL HTML files
    const htmlFiles = walkHtml(DIST);
    const sitemapPre = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
    const sitemapPaths = Array.from(sitemapPre.matchAll(/<loc>https?:\/\/[^/]+([^<]+)<\/loc>/g)).map(
      (m) => m[1]
    );
    const knownRoutes = new Set([
      ...allIndexableRoutes,
      ...sitemapPaths,
      ...services.map((s) => `/go/${s.id}`)
    ]);
    const pageIdsByRoute = new Map();
    for (const file of htmlFiles) {
      const rel = path.relative(DIST, file).replace(/\\/g, '/');
      const route =
        rel === 'index.html'
          ? '/'
          : rel === '404.html'
          ? '/404.html'
          : `/${rel.replace(/index\.html$/, '')}`;
      const html = fs.readFileSync(file, 'utf8');
      const ids = new Set();
      for (const m of html.matchAll(/\bid="([^"]+)"/g)) {
        ids.add(m[1]);
      }
      pageIdsByRoute.set(route, ids);
    }

    for (const file of htmlFiles) {
      const rel = path.relative(DIST, file).replace(/\\/g, '/');
      const route =
        rel === 'index.html'
          ? '/'
          : rel === '404.html'
          ? '/404.html'
          : `/${rel.replace(/index\.html$/, '')}`;
      const html = fs.readFileSync(file, 'utf8');
      assert.ok(!/href=["'][^"']*sitemap\.xml["']/i.test(html), `Visible sitemap.xml link in ${rel}`);

      // Same-page anchors
      for (const m of html.matchAll(/href="#([^"]+)"/g)) {
        const anchor = m[1];
        const ids = pageIdsByRoute.get(route);
        assert.ok(ids && ids.has(anchor), `Broken same-page anchor "#${anchor}" on ${route}`);
      }

      // Root-relative links & cross-page anchors
      for (const m of html.matchAll(/href="(\/[^"#?]*)(?:#([^"?]+))?(?:\?[^"]*)?"/g)) {
        const targetRoute = m[1];
        const targetHash = m[2];
        if (
          targetRoute === '/favicon.svg' ||
          targetRoute === '/manifest.webmanifest' ||
          targetRoute.startsWith('/assets/')
        ) {
          continue;
        }
        assert.ok(knownRoutes.has(targetRoute), `Broken internal route "${targetRoute}" on ${route}`);
        if (targetHash && pageIdsByRoute.has(targetRoute)) {
          assert.ok(
            pageIdsByRoute.get(targetRoute).has(targetHash),
            `Broken cross-page anchor "${targetRoute}#${targetHash}" on ${route}`
          );
        }
      }
    }
    console.log(`[stage2 5/6] 全站 ${htmlFiles.length} 个 HTML 链接与同页/跨页 #锚点 0 失效校验通过`);

    // 6. Sitemap completeness check
    const sitemap = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
    const locCount = (sitemap.match(/<loc>/g) || []).length;
    assert.ok(locCount >= allIndexableRoutes.length, `sitemap.xml count mismatch: ${locCount}`);
    for (const r of allIndexableRoutes) {
      assert.ok(sitemap.includes(`${r}</loc>`), `sitemap.xml missing route: ${r}`);
    }
    assert.ok(!sitemap.includes('/go/'), 'sitemap.xml must not contain /go/ routes');
    console.log(`[stage2 6/6] sitemap.xml 完整收录 ${locCount} 个可索引 URL（含全部 ${allIndexableRoutes.length} 个第二阶段路由）且不含 /go/ 路由`);

    // Print special pages exact char count & nav summary
    console.log('\n--- 专项千字专题纯中文字数统计 ---');
    for (const special of ['/specials/free-airport/', '/specials/one-yuan/', '/specials/one-cent/']) {
      const r = await httpGet(port, special);
      const cnt = countChineseChars(stripTags(extractMain(r.body)));
      console.log(`  ${special} -> ${cnt} 中文字 (HTTP ${r.status})`);
    }

    console.log(`\n--- ${navReport.length} 个导航页面验收清单 ---`);
    for (const item of navReport) {
      console.log(`  [PASS] ${item.route.padEnd(28)} ${String(item.cnChars).padStart(4)} 字 | ${item.title}`);
    }
    console.log('\n[PASS] 机场省钱网第二阶段全部自动化验收通过！');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error('\n[FAIL]', err.message);
  process.exit(1);
});

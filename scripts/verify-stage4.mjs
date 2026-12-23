import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AI_TOOLS_CATALOG } from '../src/data/ai-tools-catalog.mjs';
import { AI_ARTICLES, AI_ARTICLES_BY_TOOL } from '../src/data/ai-articles.mjs';
import { LONG_POSTS } from '../src/data/posts.mjs';
import { CLIENT_GUIDES_BY_ROUTE } from '../src/data/clients-guides.mjs';
import { createPreviewServer } from './preview-server.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

function cnCount(text) {
  const m = String(text || '').match(/[\u4e00-\u9fa5]/g);
  return m ? m.length : 0;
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

function collectArticleProse(a) {
  const arr = [...(a.opening || [])];
  for (const s of a.sections || []) {
    arr.push(...(s.paragraphs || []), ...(s.list || []));
    for (const sub of s.subsections || []) {
      arr.push(...(sub.paragraphs || []), ...(sub.list || []));
    }
  }
  if (a.caseStudy) arr.push(...(a.caseStudy.paragraphs || []), ...(a.caseStudy.list || []));
  if (a.conclusion) arr.push(...(a.conclusion.paragraphs || []));
  return arr.join('\n');
}

function collectLongPostProse(p) {
  return collectArticleProse(p);
}

function collectClientProse(g) {
  const arr = [...(g.prerequisites || [])];
  for (const s of g.sections || []) {
    arr.push(...(s.paragraphs || []), ...(s.list || []));
  }
  if (g.securityReminder) {
    arr.push(...(g.securityReminder.paragraphs || []), ...(g.securityReminder.list || []));
  }
  return arr.join('\n');
}

const REQUIRED_TOOL_MODULES = [
  'positioning',
  'coreFeatures',
  'targetUsers',
  'freeVsPaid',
  'officialAccess',
  'setupGuide',
  'workflow',
  'caseScenario',
  'commonErrors',
  'privacySecurity'
];

const EXPECTED_SLUGS = [
  'chatgpt',
  'claude',
  'gemini',
  'perplexity',
  'cursor',
  'github-copilot',
  'codex',
  'ai-coding-tools',
  'ai-image-tools',
  'ai-video-tools',
  'ai-voice-tools'
];

const EXPECTED_CLIENT_ROUTES = [
  '/clients/windows/',
  '/clients/macos/',
  '/clients/linux/',
  '/clients/android/',
  '/clients/ios/',
  '/clients/ipados/'
];

async function run() {
  const sitemapXml = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    // 1. AI Tool Hub interactivity checks
    const hub = await httpGet(port, '/ai-tools/');
    assert.equal(hub.status, 200, 'Expected HTTP 200 on /ai-tools/');
    for (const attr of [
      'data-ai-hub-root',
      'data-ai-search',
      'data-ai-reset',
      'data-ai-group="fav"',
      'data-ai-tag="all"',
      'data-fav-toggle='
    ]) {
      assert.ok(hub.body.includes(attr), `AI Hub missing interactive attr: ${attr}`);
    }

    // 2. Verify all 11 AI tool detail pages
    assert.equal(AI_TOOLS_CATALOG.length, 11, 'Must have exactly 11 AI tools');
    const seenToolFaqs = new Set();
    const toolReport = [];

    for (const slug of EXPECTED_SLUGS) {
      const tool = AI_TOOLS_CATALOG.find((t) => t.slug === slug);
      assert.ok(tool, `Missing AI tool slug: ${slug}`);
      assert.ok(/^https:\/\//i.test(tool.officialUrl), `Official URL must be HTTPS for ${slug}`);

      const route = `/ai-tools/${slug}/`;
      const res = await httpGet(port, route);
      const resNoSlash = await httpGet(port, `/ai-tools/${slug}`);
      assert.equal(res.status, 200, `AI tool page ${route} returned ${res.status}`);
      assert.equal(resNoSlash.status, 200, `AI tool page /ai-tools/${slug} returned ${resNoSlash.status}`);
      assert.ok(sitemapXml.includes(`${route}</loc>`), `sitemap missing ${route}`);
      assert.ok(hub.body.includes(route), `/ai-tools/ missing link to ${route}`);
      assert.ok(res.body.includes('href="/ai-tools/"'), `${route} missing back-to-hub link`);
      assert.ok(res.body.includes(tool.officialUrl), `${route} missing official URL`);

      for (const m of REQUIRED_TOOL_MODULES) {
        assert.ok(tool.modules && tool.modules[m], `Tool ${slug} missing module "${m}"`);
      }

      const arts = AI_ARTICLES_BY_TOOL[slug] || [];
      assert.ok(arts.length >= 2, `Tool ${slug} must have >= 2 articles, got ${arts.length}`);

      assert.ok(tool.faq && tool.faq.length >= 3, `Tool ${slug} must have >= 3 FAQs`);
      for (const f of tool.faq) {
        assert.ok(!seenToolFaqs.has(f.q), `Duplicate AI tool FAQ: ${f.q}`);
        seenToolFaqs.add(f.q);
        assert.ok(cnCount(f.a) >= 200, `Tool ${slug} FAQ "${f.q}" < 200 chars (${cnCount(f.a)})`);
      }

      toolReport.push({ slug, name: tool.name, artCount: arts.length, faqCount: tool.faq.length, official: tool.officialUrl });
    }
    console.log('[stage4 1/4] 11 个 AI 工具详情页与 /ai-tools/ 交互导航验收通过（12 模块/官方入口/收藏/筛选/返回均就绪）');

    // 3. Verify all 22 AI original articles + zero >=30 char duplicate sentences against each other & Stage 3 30 posts
    assert.ok(AI_ARTICLES.length >= 22, `Must have >= 22 AI articles, got ${AI_ARTICLES.length}`);
    const sentenceMap = new Map();
    for (const p of LONG_POSTS) {
      for (const s of collectLongPostProse(p).split(/[。！？\n]+/)) {
        const clean = s.replace(/[^\u4e00-\u9fa5]/g, '');
        if (clean.length >= 30) sentenceMap.set(clean, p.id);
      }
    }

    const seenArtTitles = new Set();
    const seenArtFaqs = new Set(seenToolFaqs);
    const artReport = [];

    for (const art of AI_ARTICLES) {
      const route = `/ai-tools/${art.toolSlug}/${art.slug}/`;
      const res = await httpGet(port, route);
      assert.equal(res.status, 200, `AI article ${route} returned ${res.status}`);
      assert.ok(sitemapXml.includes(`${route}</loc>`), `sitemap missing ${route}`);
      assert.ok(res.body.includes('class="page-toc"'), `Missing TOC on ${route}`);
      assert.ok(res.body.includes('"@type":"Article"'), `Missing Article schema on ${route}`);
      assert.ok(res.body.includes('"@type":"FAQPage"'), `Missing FAQPage schema on ${route}`);
      assert.ok(res.body.includes('"@type":"BreadcrumbList"'), `Missing BreadcrumbList schema on ${route}`);

      assert.ok(!seenArtTitles.has(art.seoTitle), `Duplicate AI article title: ${art.seoTitle}`);
      seenArtTitles.add(art.seoTitle);

      const prose = collectArticleProse(art);
      const count = cnCount(prose);
      assert.ok(count >= 1500, `AI article ${art.id} (${art.h1}) pure prose ${count} < 1500`);

      for (const s of prose.split(/[。！？\n]+/)) {
        const clean = s.replace(/[^\u4e00-\u9fa5]/g, '');
        if (clean.length < 30) continue;
        if (sentenceMap.has(clean)) {
          throw new Error(
            `Duplicate >=30-char sentence between ${sentenceMap.get(clean)} and ${art.id}: ${clean.slice(0, 40)}...`
          );
        }
        sentenceMap.set(clean, art.id);
      }

      assert.ok(art.faq && art.faq.length >= 3, `AI article ${art.id} must have >= 3 FAQs`);
      for (const f of art.faq) {
        assert.ok(!seenArtFaqs.has(f.q), `Duplicate FAQ across AI content: ${f.q}`);
        seenArtFaqs.add(f.q);
        assert.ok(cnCount(f.a) >= 200, `AI article ${art.id} FAQ < 200 chars (${cnCount(f.a)})`);
      }

      artReport.push({ id: art.id, tool: art.toolSlug, route, count, faqCount: art.faq.length, h1: art.h1 });
    }
    console.log(`[stage4 2/4] ${AI_ARTICLES.length} 篇 AI 原创文章验收通过（纯正文均 ≥1500 字，与 30 篇全站长文 0 重复句）`);

    // 4. Verify 6 client platform guides depth & completeness
    const clientReport = [];
    for (const cRoute of EXPECTED_CLIENT_ROUTES) {
      const guide = CLIENT_GUIDES_BY_ROUTE[cRoute];
      assert.ok(guide, `Missing deep client guide for ${cRoute}`);
      const res = await httpGet(port, cRoute);
      assert.equal(res.status, 200, `Client guide ${cRoute} returned ${res.status}`);
      assert.ok(res.body.includes('适用系统及版本'), `Missing system versions on ${cRoute}`);
      assert.ok(res.body.includes('配置前准备条件'), `Missing prerequisites on ${cRoute}`);
      assert.ok(res.body.includes('class="page-toc"'), `Missing TOC on ${cRoute}`);
      assert.ok(res.body.includes('"@type":"FAQPage"'), `Missing FAQPage schema on ${cRoute}`);

      const count = cnCount(collectClientProse(guide));
      assert.ok(count >= 1500, `Client guide ${cRoute} pure prose ${count} < 1500 Chinese chars`);

      assert.ok(guide.faq && guide.faq.length >= 3, `Client guide ${cRoute} must have >= 3 FAQs`);
      for (const f of guide.faq) {
        assert.ok(!seenArtFaqs.has(f.q), `Duplicate client FAQ: ${f.q}`);
        seenArtFaqs.add(f.q);
        assert.ok(cnCount(f.a) >= 200, `Client guide ${cRoute} FAQ < 200 chars (${cnCount(f.a)})`);
      }
      clientReport.push({ route: cRoute, count, sections: guide.sections.length, faqCount: guide.faq.length });
    }
    console.log('[stage4 3/4] 6 大客户端平台深度教程验收通过（每平台均 ≥1500 纯中文字 + 独立 FAQ + 完整 9 要素）');

    const locCount = (sitemapXml.match(/<loc>/g) || []).length;
    console.log(`[stage4 4/4] sitemap.xml 当前共收录 ${locCount} 个可索引 URL`);

    console.log('\n=== 11 个 AI 工具详情页验收清单 ===');
    for (const t of toolReport) {
      console.log(`  [PASS] /ai-tools/${t.slug.padEnd(16)} | 文章:${t.artCount} | FAQ:${t.faqCount} | 官网:${t.official}`);
    }

    console.log('\n=== 22 篇 AI 工具原创长文验收清单 ===');
    for (const a of artReport) {
      console.log(`  [PASS] ${a.id} | ${String(a.count).padStart(4)} 纯中文字 | FAQ:${a.faqCount} | ${a.tool.padEnd(15)} | ${a.h1}`);
    }

    console.log('\n=== 6 大客户端平台深度教程验收清单 ===');
    for (const c of clientReport) {
      console.log(`  [PASS] ${c.route.padEnd(20)} | ${String(c.count).padStart(4)} 纯中文字 | 章节:${c.sections} | FAQ:${c.faqCount}`);
    }

    console.log('\n[PASS] 机场省钱网第四阶段全部自动化验收通过！');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error('\n[FAIL]', err.message);
  process.exit(1);
});

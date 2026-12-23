import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, AI_CATEGORIES } from '../src/config/site.mjs';
import { CORE_QUESTIONS, QUESTIONS_BY_ID } from '../src/data/questions.mjs';
import { LONG_POSTS, POSTS_BY_ID, POSTS_BY_HOST_ROUTE } from '../src/data/posts.mjs';
import { BRAND_REVIEWS_BY_ID } from '../src/data/brand-reviews.mjs';
import { BRAND_ARCHIVE_META } from '../src/data/brand-archive-meta.mjs';
import { DEEP_REVIEWS_BY_ID } from '../src/data/deep-reviews.mjs';
import { AI_TOOLS_CATALOG } from '../src/data/ai-tools-catalog.mjs';
import { AI_ARTICLES, AI_ARTICLES_BY_TOOL } from '../src/data/ai-articles.mjs';
import { CLIENT_GUIDES_BY_ROUTE } from '../src/data/clients-guides.mjs';
import { SITE_FAQS_BY_ROUTE, STAGE3_FAQS } from '../src/data/faqs-stage3.mjs';
import { SPECIAL_PAGES } from '../src/data/specials.mjs';
import { STATIC_PAGES } from '../src/data/pages.mjs';
import { renderLayout } from '../src/templates/layout.mjs';
import {
  escapeHtml,
  renderArticleTocAside,
  renderBreadcrumbs,
  renderComparisonTable,
  renderDisclosureBanner,
  renderFaqBlock,
  renderFilterBar,
  renderGeoAnswerBox,
  renderHomeServiceCard,
  renderLongPostLinks,
  renderPageToc,
  renderQuestionArticleLinks,
  renderRecommendCard,
  renderServiceCard,
  renderStepsCard,
  renderVerdictCard
} from '../src/templates/components.mjs';
import {
  getTechDiagramKeyForPost,
  getTechDiagramKeyForRoute,
  renderTechDiagram
} from '../src/templates/tech-diagrams.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const SERVER_DIR = path.join(ROOT, 'server');
const FUNCTIONS_GO_DIR = path.join(ROOT, 'functions', 'go');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writePage(route, html) {
  if (route === '/404.html') {
    ensureDir(DIST);
    fs.writeFileSync(path.join(DIST, '404.html'), html, 'utf8');
    return;
  }
  const clean = route.replace(/^\/+|\/+$/g, '');
  const targetDir = clean ? path.join(DIST, clean) : DIST;
  ensureDir(targetDir);
  fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf8');
}

function loadAndValidateServices() {
  const raw = fs.readFileSync(path.join(ROOT, 'src', 'data', 'services.json'), 'utf8');
  const services = JSON.parse(raw);

  if (!Array.isArray(services) || services.length !== 23) {
    throw new Error(`services.json 必须包含恰好 23 条记录，当前为 ${services?.length}`);
  }

  const seenIds = new Set();
  const seenRanks = new Set();

  for (let i = 0; i < services.length; i += 1) {
    const s = services[i];
    if (!s.id || seenIds.has(s.id)) throw new Error(`重复或缺失 id: ${s.id}`);
    if (s.rank !== i + 1 || seenRanks.has(s.rank)) {
      throw new Error(`rank 必须严格按 1..23 唯一递增，索引 ${i} 得到 rank=${s.rank}`);
    }
    if (!s.officialUrl || !s.officialUrl.includes('code=')) {
      throw new Error(`品牌 ${s.name} 缺少包含 code= 的 officialUrl`);
    }
    seenIds.add(s.id);
    seenRanks.add(s.rank);
  }

  return services;
}

function generateRedirectArtifacts(services) {
  ensureDir(SERVER_DIR);
  ensureDir(FUNCTIONS_GO_DIR);

  const redirectMap = {};
  for (const s of services) {
    redirectMap[s.id] = s.officialUrl;
  }

  fs.writeFileSync(
    path.join(SERVER_DIR, 'go-redirects.json'),
    JSON.stringify(redirectMap, null, 2) + '\n',
    'utf8'
  );

  const offlineJs = `/* 本地 file:// 离线直达私有映射（严禁部署至公开静态目录 dist/） */\nwindow.__OFFLINE_GO_MAP__ = ${JSON.stringify(
    redirectMap,
    null,
    2
  )};\n`;
  fs.writeFileSync(path.join(SERVER_DIR, 'offline-go-map.js'), offlineJs, 'utf8');

  const cfFunctionCode = `const REDIRECTS = ${JSON.stringify(redirectMap, null, 2)};

export function onRequest(context) {
  const id = context.params && context.params.id ? String(context.params.id).trim() : '';
  const target = REDIRECTS[id];
  if (!target) {
    return new Response('Not Found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        'X-Robots-Tag': 'noindex, nofollow'
      }
    });
  }
  return new Response(null, {
    status: 302,
    headers: {
      Location: target,
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex, nofollow'
    }
  });
}
`;
  fs.writeFileSync(path.join(FUNCTIONS_GO_DIR, '[id].js'), cfFunctionCode, 'utf8');

  const workerCode = `const REDIRECTS = ${JSON.stringify(redirectMap, null, 2)};
const BLOCKED_PREFIXES = ['/src/', '/server/', '/scripts/', '/docs/', '/dist/', '/functions/'];
const BLOCKED_EXACT = new Set(['/package.json', '/package-lock.json', '/.gitignore', '/worker.js', '/wrangler.jsonc']);

function notFound() {
  return new Response('Not Found', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      'X-Robots-Tag': 'noindex, nofollow'
    }
  });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    let decodedPath = pathname;
    try {
      decodedPath = decodeURIComponent(pathname);
    } catch {
      return notFound();
    }

    if (
      BLOCKED_EXACT.has(decodedPath) ||
      BLOCKED_PREFIXES.some((prefix) => decodedPath === prefix.slice(0, -1) || decodedPath.startsWith(prefix)) ||
      decodedPath.includes('offline-go-map') ||
      decodedPath.includes('go-redirects') ||
      decodedPath.includes('services.json')
    ) {
      return notFound();
    }

    const goMatch = decodedPath.match(/^\\/go\\/([^/]+)\\/?$/);
    if (goMatch) {
      const target = REDIRECTS[goMatch[1].trim()];
      if (!target) {
        return notFound();
      }
      return new Response(null, {
        status: 302,
        headers: {
          Location: target,
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
          'Referrer-Policy': 'no-referrer',
          'X-Robots-Tag': 'noindex, nofollow'
        }
      });
    }

    return env.ASSETS.fetch(request);
  }
};
`;
  fs.writeFileSync(path.join(ROOT, 'worker.js'), workerCode, 'utf8');
}

function renderRelatedButtons(links, id = 'related-topics') {
  if (!links || !links.length) return '';
  return `<section class="content-card" id="${escapeHtml(id)}">
  <h2>相关专题内链</h2>
  <div class="related-links">
    ${links
      .map(
        (l) =>
          `<a class="btn btn-secondary btn-sm" href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`
      )
      .join('')}
  </div>
</section>`;
}

function resolveFaq(route, fallback) {
  return SITE_FAQS_BY_ROUTE[route] || fallback || [];
}

function buildHomePage(services) {
  const withCouponCount = services.filter((s) => s.couponCode !== '未提供').length;
  const under10Count = services.filter((s) => s.startingPriceNum <= 10).length;
  const t15to18 = services.filter((s) => s.startingPriceNum >= 11 && s.startingPriceNum <= 18).length;
  const t20to22 = services.filter((s) => s.startingPriceNum >= 20 && s.startingPriceNum <= 22).length;
  const t24to30 = services.filter((s) => s.startingPriceNum >= 24).length;
  const minPrice = Math.min(...services.map((s) => s.startingPriceNum));
  const maxPrice = Math.max(...services.map((s) => s.startingPriceNum));

  const homeFaq = resolveFaq('/', []);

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

  const cardsHtml = services.map((s) => renderHomeServiceCard(s)).join('\n');
  const qCardsHtml = CORE_QUESTIONS.map(
    (q) => `<a class="info-card" style="padding:12px 14px;" href="/questions/${escapeHtml(q.slug)}/">
      <span class="info-card-tag">${escapeHtml(q.id)} · ${escapeHtml(q.category)}</span>
      <h3 style="font-size:0.88rem;">${escapeHtml(q.title)}</h3>
      <p style="font-size:0.78rem;">${escapeHtml(q.summary)}</p>
    </a>`
  ).join('\n');

  const aiChipsHtml = AI_CATEGORIES.map(
    (cat) => `<a class="anchor-tab" href="/ai-tools/${escapeHtml(cat.id)}/">${escapeHtml(cat.name)}</a>`
  ).join('');

  const featuredLongPosts = LONG_POSTS.filter((p) =>
    ['P-01', 'P-03', 'P-11', 'P-12', 'P-14', 'P-15', 'P-21', 'P-22', 'P-26', 'P-30'].includes(p.id)
  );

  const homeFaqCardsHtml = homeFaq
    .map(
      (f) => `<article class="faq-item"><h3 class="faq-q">${escapeHtml(
        f.q
      )}</h3><p class="faq-a">${escapeHtml(f.a)}</p></article>`
    )
    .join('\n');

  const content = `<section class="hero-wide" id="brand-intro">
  <div class="hero-wide-grid">
    <div>
      <span class="hero-eyebrow">Cobalt Ledger · 客观比价与省钱账本</span>
      <h1>${escapeHtml(SITE.name)}：面向 2027 的客观机场推荐、价格对比与技术研究库</h1>
      <p class="hero-lead">聚焦机场推荐、2027机场推荐、机场排行榜、机场测评、便宜机场推荐、好用机场推荐、梯子推荐、2027梯子推荐、机场价格对比与机场线路推荐。把 23 家统一档案与深度测评、${LONG_POSTS.length} 篇全站长文、${AI_ARTICLES.length} 篇 AI 原创教程、20 篇核心问题与六端配置整合在同一宽屏工作台。</p>
      <div class="hero-actions">
        <a class="btn btn-mint" href="/recommend/">进入机场推荐（筛选/排序23家）</a>
        <a class="btn btn-ghost-light" href="/rankings/">查看 23 家排行榜</a>
        <a class="btn btn-ghost-light" href="/articles/#long-posts">浏览 ${LONG_POSTS.length} 篇原创长文</a>
      </div>
      <div class="keyword-pills" aria-label="核心覆盖主题">
        ${primaryKeywords.map((kw) => `<span class="keyword-pill">${escapeHtml(kw)}</span>`).join('')}
      </div>
    </div>
    <div class="hero-right">
      <div class="hero-stats-compact">
        <div class="hero-stat">
          <div class="hero-stat-value">${services.length} 家</div>
          <div class="hero-stat-label">15 模块独立深度测评档案（${minPrice}–${maxPrice}元参考）</div>
        </div>
        <div class="hero-stat">
          <div class="hero-stat-value">${LONG_POSTS.length} 篇</div>
          <div class="hero-stat-label">≥1500字原创深度长文（含选购/技术/端/AI）</div>
        </div>
        <div class="hero-stat">
          <div class="hero-stat-value">${AI_ARTICLES.length} 篇</div>
          <div class="hero-stat-label">11 大 AI 工具专属教程（每工具 2 篇）</div>
        </div>
        <div class="hero-stat">
          <div class="hero-stat-value">${STAGE3_FAQS.length} 条</div>
          <div class="hero-stat-label">≥200字独立站内 FAQ · ${withCouponCount} 家有优惠码</div>
        </div>
      </div>
      <div class="hero-entry-grid" aria-label="四大核心内容入口">
        <a class="hero-entry-link" href="/recommend/">机场推荐<span>23 家搜索、筛选与排序</span></a>
        <a class="hero-entry-link" href="/rankings/">机场排行榜<span>统一数据源横向对照表</span></a>
        <a class="hero-entry-link" href="/tech/">技术研究<span>IEPL / IPLC / VLESS / Reality</span></a>
        <a class="hero-entry-link" href="/ai-tools/">AI 工具<span>11 大分类导航与收藏</span></a>
      </div>
    </div>
  </div>
</section>

<nav class="hero-quick-bar" aria-label="首页快速导航与研究主题">
  <strong>快速直达：</strong>
  <a href="#annual-entry">年度机场推荐</a>
  <a href="#brands-showcase">23 家品牌网格</a>
  <a href="#pricing-overview">价格与线路对比</a>
  <a href="#tech-specials">专线与协议研究</a>
  <a href="#ai-section">AI 工具与六端教程</a>
  <a href="#long-articles">原创深度长文</a>
  <a href="#core-questions">20 篇核心问题</a>
  <a href="#home-faq">常见问题 FAQ</a>
</nav>

${renderDisclosureBanner(SITE.disclosure)}

<section class="section-block" id="annual-entry">
  <div class="section-header">
    <div>
      <h2>第一部分：年度机场推荐与核心决策入口</h2>
      <p class="section-subtitle">覆盖 2027 机场推荐、年度选购指南、机场综合排行、机场深度测评及低预算专项风险专题。</p>
    </div>
  </div>
  <div class="card-grid-4" style="margin-bottom:12px;">
    <a class="info-card" href="/recommend/">
      <span class="info-card-tag">2027机场推荐</span>
      <h3>机场推荐：23 家筛选与排序</h3>
      <p>按参考价位、线路标注、优惠码与关键词即时筛选，直达品牌档案与深度测评。</p>
    </a>
    <a class="info-card" href="/specials/2027-proxy-picks/">
      <span class="info-card-tag">年度选购指南</span>
      <h3>2027梯子推荐与五步上手</h3>
      <p>从协议收敛、预算分层到新手避坑，建立可复核的年度选型框架。</p>
    </a>
    <a class="info-card" href="/rankings/">
      <span class="info-card-tag">综合排行</span>
      <h3>机场排行榜（23 家总表）</h3>
      <p>统一读取核心数据源，透明标明建档顺序非实测排行。</p>
    </a>
    <a class="info-card" href="/reviews/">
      <span class="info-card-tag">深度测评</span>
      <h3>机场深度测评与五维核验</h3>
      <p>拆解价格透明度、线路标注、协议兼容、优惠码与待核实项边界。</p>
    </a>
  </div>
  <div class="card-grid-4" id="budget-specials">
    <a class="info-card" style="padding:12px 14px;" href="/specials/free-airport/">
      <span class="info-card-tag">低预算风险</span>
      <h3>免费机场专题</h3>
      <p>运营逻辑、资源限制与隐私安全边界解析。</p>
    </a>
    <a class="info-card" style="padding:12px 14px;" href="/specials/one-yuan/">
      <span class="info-card-tag">获客拆解</span>
      <h3>一元机场专题</h3>
      <p>低价获客、续费价差与倍率设备限制。</p>
    </a>
    <a class="info-card" style="padding:12px 14px;" href="/specials/one-cent/">
      <span class="info-card-tag">活动边界</span>
      <h3>一分机场专题</h3>
      <p>0.01 元测试边界、免密续费风险与替代方案。</p>
    </a>
    <a class="info-card" style="padding:12px 14px;" href="/budget/">
      <span class="info-card-tag">平价选型</span>
      <h3>便宜机场与好用推荐</h3>
      <p>集中展示 8–18 元参考起步档品牌与单 GB 核算。</p>
    </a>
  </div>
</section>

<section class="section-block" id="brands-showcase" data-service-filter-root>
  <div class="section-header">
    <div>
      <h2>第二部分：23 家机场品牌统一展示（4–5 列宽屏网格）</h2>
      <p class="section-subtitle">严格读取统一数据源与 1–23 既定展示顺序；每卡提供独立品牌档案、独立深度测评与套餐跳转入口。</p>
    </div>
    <div class="related-links">
      <a class="btn btn-secondary btn-sm" href="/rankings/">23 家横向对比表</a>
      <a class="btn btn-secondary btn-sm" href="/brands/">完整品牌档案库</a>
    </div>
  </div>
  ${renderFilterBar(services.length)}
  <div class="home-services-grid">
    ${cardsHtml}
  </div>
  <div class="empty-state" data-filter-empty>当前筛选条件下没有匹配品牌，请切换筛选标签。</div>
</section>

<section class="section-block" id="pricing-overview">
  <div class="section-header">
    <div>
      <h2>第三部分：价格档位分布与机场排行榜预览</h2>
      <p class="section-subtitle">左侧按参考起步价观察四档分布，右侧快速预览建档前 7 家参数对照。</p>
    </div>
    <div class="related-links">
      <a class="btn btn-secondary btn-sm" href="/pricing/">完整价格与套餐对比</a>
      <a class="btn btn-secondary btn-sm" href="/coupons/">优惠码汇总（${withCouponCount}家有码）</a>
    </div>
  </div>
  <div class="home-split-pricing">
    <div>
      <div class="home-tier-grid">
        <a class="tier-card" href="/budget/">
          <div class="tier-card-price">8元/月档</div>
          <div class="tier-card-count">${under10Count} 家建档品牌</div>
          <p>均标注含 IEPL 且均附优惠码，适合轻度日常与月付小额试错。</p>
        </a>
        <a class="tier-card" href="/budget/">
          <div class="tier-card-price">15–18元/月档</div>
          <div class="tier-card-count">${t15to18} 家建档品牌</div>
          <p>覆盖 IEPL 与 IPLC 标注，适合横向对比折算单 GB 成本。</p>
        </a>
        <a class="tier-card" href="/pricing/">
          <div class="tier-card-price">20–22元/月档</div>
          <div class="tier-card-count">${t20to22} 家建档品牌</div>
          <p>以 IPLC 标注为主（含 1 家线路未提供待核实），建议先查细节。</p>
        </a>
        <a class="tier-card" href="/pricing/">
          <div class="tier-card-price">24–30元/月档</div>
          <div class="tier-card-count">${t24to30} 家建档品牌</div>
          <p>中高预算观察带，购买前需核验流量配额、并发数与稳态表现。</p>
        </a>
      </div>
      <div class="card-grid-2" id="reviews-entry" style="margin-top:12px;">
        <a class="info-card" style="padding:12px 14px;" href="/buying-guide/">
          <span class="info-card-tag">购前避坑</span>
          <h3>下单前必查 7 项账单细节</h3>
          <p>核对倍率系数、重置日、设备数与退款红线。</p>
        </a>
        <a class="info-card" style="padding:12px 14px;" href="/billing-cycles/">
          <span class="info-card-tag">周期账本</span>
          <h3>月付 / 季付 / 年付风险对比</h3>
          <p>先月付验证晚高峰再决定是否拉长周期。</p>
        </a>
      </div>
    </div>
    <div id="rankings-preview">
      ${renderComparisonTable(services.slice(0, 7))}
    </div>
  </div>
</section>

<section class="section-block" id="tech-specials">
  <div class="section-header">
    <div>
      <h2>第四部分：技术研究区域（专线、协议、测速与排障）</h2>
      <p class="section-subtitle">把底层网络原理讲清楚，帮您一眼识破宣传话术并自主排查常见故障。</p>
    </div>
    <a class="btn btn-secondary btn-sm" href="/tech/">进入专线技术研究总览</a>
  </div>
  <div class="card-grid-3">
    <a class="info-card" href="/tech/iepl/">
      <span class="info-card-tag">IEPL 专线</span>
      <h3>IEPL 以太网专线技术</h3>
      <p>解析二层以太网透传、多线入口与晚高峰抗波动及超售辨别思路。</p>
    </a>
    <a class="info-card" href="/tech/iplc/">
      <span class="info-card-tag">IPLC 电路</span>
      <h3>IPLC 专线技术研究</h3>
      <p>区分点对点国际私用出租电路与消费级共享池现实，理性看溢价。</p>
    </a>
    <a class="info-card" href="/tech/vless/">
      <span class="info-card-tag">VLESS 协议</span>
      <h3>VLESS 协议原理与兼容</h3>
      <p>理解无状态轻量化协议头、加密解耦设计与现代客户端内核适配。</p>
    </a>
    <a class="info-card" href="/tech/reality/">
      <span class="info-card-tag">Reality 协议</span>
      <h3>Reality 协议与回落握手</h3>
      <p>解读免自有域名证书抗探测机制及 SNI/pbk/sid/fp 五项排查。</p>
    </a>
    <a class="info-card" href="/tech/speed-stability/">
      <span class="info-card-tag">稳态基准</span>
      <h3>跨境测速与稳态基准</h3>
      <p>拆解延迟、丢包、抖动、单流持续吞吐与晚高峰可重复测试方法。</p>
    </a>
    <a class="info-card" href="/tech/troubleshooting/">
      <span class="info-card-tag">排障手册</span>
      <h3>网络故障诊断与订阅安全</h3>
      <p>四层隔离定位本地宽带、系统代理、DNS 与订阅 Token 问题。</p>
    </a>
  </div>
</section>

<section class="section-block" id="ai-section">
  <div class="home-dual-hub">
    <div class="home-hub-panel">
      <div class="section-header">
        <div>
          <h2>第五部分（左）：AI 工具导航与深度教程</h2>
          <p class="section-subtitle">11 大独立工具详情页 + ${AI_ARTICLES.length} 篇原创深度教程，支持搜索与本地收藏。</p>
        </div>
        <a class="btn btn-secondary btn-sm" href="/ai-tools/">进入 AI 工具导航</a>
      </div>
      <div class="anchor-tabs" style="margin-bottom:4px;">${aiChipsHtml}</div>
      <div class="card-grid-2">
        <a class="info-card" style="padding:12px 14px;" href="/ai-tools/">
          <span class="info-card-tag">交互式导航</span>
          <h3>ChatGPT / Claude / Gemini 等 11 类</h3>
          <p>按分类、标签、关键词筛选并收藏常用工具，直达真实官方入口。</p>
        </a>
        <a class="info-card" style="padding:12px 14px;" href="/ai-tutorials/">
          <span class="info-card-tag">深度教程</span>
          <h3>AI 深度教程总中心（${AI_ARTICLES.length} 篇）</h3>
          <p>固定出口区域防风控、IDE/CLI 代理对齐与多媒体 AI 省流方案。</p>
        </a>
      </div>
    </div>

    <div class="home-hub-panel" id="clients-section">
      <div class="section-header">
        <div>
          <h2>第五部分（右）：六端客户端教程中心</h2>
          <p class="section-subtitle">全部 6 大平台均配备 ≥3400 纯中文字深度教程与独立 FAQ。</p>
        </div>
        <a class="btn btn-secondary btn-sm" href="/clients/">客户端总览</a>
      </div>
      <div class="card-grid-3">
        <a class="info-card" style="padding:11px 12px;" href="/clients/windows/"><span class="info-card-tag">桌面</span><h3>Windows教程</h3><p>代理、TUN 与排障。</p></a>
        <a class="info-card" style="padding:11px 12px;" href="/clients/macos/"><span class="info-card-tag">桌面</span><h3>macOS教程</h3><p>权限、DNS 与唤醒。</p></a>
        <a class="info-card" style="padding:11px 12px;" href="/clients/linux/"><span class="info-card-tag">CLI</span><h3>Linux教程</h3><p>服务、日志与回环。</p></a>
        <a class="info-card" style="padding:11px 12px;" href="/clients/android/"><span class="info-card-tag">移动</span><h3>Android教程</h3><p>分应用与防查杀。</p></a>
        <a class="info-card" style="padding:11px 12px;" href="/clients/ios/"><span class="info-card-tag">移动</span><h3>iOS教程</h3><p>规则精简与省电。</p></a>
        <a class="info-card" style="padding:11px 12px;" href="/clients/ipados/"><span class="info-card-tag">平板</span><h3>iPadOS教程</h3><p>分屏同步与并发。</p></a>
      </div>
    </div>
  </div>
</section>

${renderLongPostLinks(featuredLongPosts, 'long-articles', `第六部分：原创深度长文精选（${LONG_POSTS.length} 篇已上线）`)}

<section class="section-block" id="core-questions">
  <div class="section-header">
    <div>
      <h2>20 个核心研究问题（覆盖选购、线路、客户端与 AI）</h2>
      <p class="section-subtitle">每篇均为独立网址原创文章，含 3 个独立小节、操作流程与 3 条独立 FAQ。</p>
    </div>
    <a class="btn btn-secondary btn-sm" href="/articles/">浏览全部文章索引</a>
  </div>
  <div class="home-services-grid">
    ${qCardsHtml}
  </div>
</section>

<section class="content-card" id="home-faq">
  <h2>常见问题 FAQ（${homeFaq.length} 条首页精选）</h2>
  <div class="home-faq-grid">${homeFaqCardsHtml}</div>
</section>

<section class="content-card" id="home-disclosure">
  <h2>网站评测标准与商业合作披露</h2>
  <p>${escapeHtml(SITE.disclosure)}</p>
  <div class="related-links">
    <a class="btn btn-secondary btn-sm" href="/about/">查看完整评测标准与推广披露</a>
    <a class="btn btn-secondary btn-sm" href="/privacy/">隐私政策</a>
    <a class="btn btn-secondary btn-sm" href="/disclaimer/">免责声明</a>
  </div>
</section>`;

  return renderLayout({
    route: '/',
    title: SITE.name,
    metaDescription: SITE.description,
    content,
    faqItems: homeFaq
  });
}

function buildRecommendPage(services) {
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: '机场推荐' }
  ];
  const hostPosts = POSTS_BY_HOST_ROUTE['/recommend/'] || [];
  const faq = resolveFaq('/recommend/', []);
  const toc = [
    { id: 'rec-interactive', label: '23家搜索、筛选与排序' },
    { id: 'rec-workflow', label: '理性选型四步流程' },
    ...(hostPosts.length ? [{ id: 'long-articles', label: '相关深度原创长文' }] : []),
    { id: 'related-articles', label: '对应原创问题入口' },
    { id: 'page-faq', label: '常见问题 FAQ' },
    { id: 'related-topics', label: '相关专题内链' }
  ];

  const cardsHtml = services.map((s) => renderRecommendCard(s)).join('\n');

  const content = `${renderBreadcrumbs(breadcrumbs)}
<header class="page-header">
  <span class="page-eyebrow">核心选型大厅 · 全部 23 家直出</span>
  <h1>机场推荐：23 家统一档案筛选、搜索与排序中心</h1>
  <p class="page-lead">本页直接完整显示全部 23 家建档机场，提供真实可用的关键词搜索、价位/线路/优惠码多维筛选、排序切换与一键重置功能，每家均含品牌档案、深度测评核验与官网直达入口。</p>
</header>
${renderDisclosureBanner(SITE.disclosure)}
${renderPageToc(toc)}

<section class="section-block" id="rec-interactive" data-recommend-root>
  <div class="recommend-toolbar" aria-label="机场筛选与排序工具栏">
    <div class="recommend-row">
      <input type="search" class="search-input" data-recommend-search placeholder="输入品牌名、IEPL、IPLC、优惠码或场景搜索…" aria-label="搜索机场品牌">
      <select class="sort-select" data-recommend-sort aria-label="排序方式">
        <option value="default">排序：默认建档序位（1→23）</option>
        <option value="price-asc">排序：参考起步价从低到高</option>
        <option value="price-desc">排序：参考起步价从高到低</option>
        <option value="coupon-first">排序：优先显示有优惠码</option>
      </select>
      <button type="button" class="btn-reset" data-recommend-reset>重置筛选</button>
    </div>
    <div class="recommend-row">
      <div class="filter-group">
        <span class="filter-label">参考价位：</span>
        <button type="button" class="filter-chip active" data-rec-filter="price" data-rec-value="all">全部</button>
        <button type="button" class="filter-chip" data-rec-filter="price" data-rec-value="under10">≤10元/月</button>
        <button type="button" class="filter-chip" data-rec-filter="price" data-rec-value="11to20">11–20元/月</button>
        <button type="button" class="filter-chip" data-rec-filter="price" data-rec-value="above20">21元/月+</button>
      </div>
      <div class="filter-group">
        <span class="filter-label">线路标注：</span>
        <button type="button" class="filter-chip active" data-rec-filter="route" data-rec-value="all">全部</button>
        <button type="button" class="filter-chip" data-rec-filter="route" data-rec-value="iepl">含 IEPL</button>
        <button type="button" class="filter-chip" data-rec-filter="route" data-rec-value="iplc">含 IPLC</button>
        <button type="button" class="filter-chip" data-rec-filter="route" data-rec-value="unknown">未提供</button>
      </div>
      <div class="filter-group">
        <span class="filter-label">优惠码：</span>
        <button type="button" class="filter-chip active" data-rec-filter="coupon" data-rec-value="all">全部</button>
        <button type="button" class="filter-chip" data-rec-filter="coupon" data-rec-value="yes">仅看有码</button>
      </div>
      <span class="filter-count" data-recommend-count>当前显示 ${services.length} / ${services.length} 家</span>
    </div>
  </div>
  <div class="services-grid" data-recommend-grid>
    ${cardsHtml}
  </div>
  <div class="empty-state" data-recommend-empty>未找到匹配条件的品牌，请点击上方“重置筛选”查看全部 23 家档案。</div>
</section>

<section class="content-card" id="rec-workflow">
  <h2>使用本页筛选候选的四步省钱流程</h2>
  <ul>
    <li><strong>第一步锁定预算带：</strong>先用价位筛选器圈定符合心理预期的档位（如 ≤10元/月 或 11–20元/月）。</li>
    <li><strong>第二步对照线路与优惠码：</strong>留意“未提供”字段，不凭空编造折扣或线路假设。</li>
    <li><strong>第三步查阅独立深度测评：</strong>点击候选品牌的“深度测评”进入独立文章页（<code>/reviews/&lt;id&gt;/</code>），核对线路剖析、成本账本、实测方法与同价位横向比较。</li>
    <li><strong>第四步月付验证：</strong>点击“前往官网”核对实时流量包、倍率表与退款说明，优先月付测试。</li>
  </ul>
</section>

${renderLongPostLinks(hostPosts)}
${renderQuestionArticleLinks(['SQ-02', 'SQ-05', 'SQ-14'], QUESTIONS_BY_ID)}
${renderFaqBlock(faq)}
${renderRelatedButtons([
  { label: '2027机场排行榜', href: '/rankings/' },
  { label: '机场价格与套餐', href: '/pricing/' },
  { label: '便宜机场专场', href: '/budget/' },
  { label: '高性价比机场专题', href: '/specials/best-value/' }
])}`;

  return renderLayout({
    route: '/recommend/',
    title: '机场推荐（23家筛选、搜索与排序）',
    metaDescription: '直接展示全部 23 家建档机场，支持关键词搜索、价位/线路/优惠码筛选与排序，提供品牌档案、深度测评与官网直达入口。',
    content,
    breadcrumbs,
    faqItems: faq
  });
}

function buildRankingsPage(services) {
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: '2027机场排行榜' }
  ];
  const hostPosts = POSTS_BY_HOST_ROUTE['/rankings/'] || [];
  const faq = resolveFaq('/rankings/', []);
  const toc = [
    { id: 'rank-table', label: '23家核心参数对照表' },
    { id: 'rank-method', label: '排序依据与透明说明' },
    ...(hostPosts.length ? [{ id: 'long-articles', label: '相关深度原创长文' }] : []),
    { id: 'related-articles', label: '对应原创问题入口' },
    { id: 'page-faq', label: '常见问题 FAQ' },
    { id: 'related-topics', label: '相关专题内链' }
  ];

  const content = `${renderBreadcrumbs(breadcrumbs)}
<header class="page-header">
  <span class="page-eyebrow">统一数据源 · 客观对照表</span>
  <h1>2027机场排行榜（23家服务商核心参数总表）</h1>
  <p class="page-lead">按项目统一数据源中的既定顺序完整呈现全部 23 家服务商的参考起步价、线路架构标注、协议支持与优惠码状态。如需搜索、筛选与按价格重排，请前往「机场推荐」交互页。</p>
</header>
${renderDisclosureBanner(SITE.disclosure)}
${renderPageToc(toc)}
<section class="section-block" id="rank-table">
  <div class="section-header">
    <div>
      <h2>23 家核心参数总表</h2>
      <p class="section-subtitle">移动端可左右滑动查看全部列；点击品牌名称进入独立档案页。</p>
    </div>
    <a class="btn btn-secondary btn-sm" href="/recommend/">去机场推荐页筛选排序</a>
  </div>
  ${renderComparisonTable(services)}
</section>
<section class="content-card" id="rank-method">
  <h2>排序依据与评价透明说明</h2>
  <ul>
    <li><strong>统一数据源：</strong>所有字段直接由 <code>src/data/services.json</code> 自动生成，与首页、推荐页、品牌档案和优惠码页严格一致。</li>
    <li><strong>客观展示红线：</strong>本站不使用任何人为权威排位宣传标签，也不把合作推广顺序包装成独立实验室实测结论。</li>
    <li><strong>购前复核动作：</strong>进入官网后请重点确认当前流量额度、倍率表、在线设备数上限与退款规则。</li>
  </ul>
</section>
${renderLongPostLinks(hostPosts)}
${renderQuestionArticleLinks(['SQ-02', 'SQ-05', 'SQ-01'], QUESTIONS_BY_ID)}
${renderFaqBlock(faq)}
${renderRelatedButtons([
  { label: '机场推荐（筛选排序）', href: '/recommend/' },
  { label: '机场价格与套餐', href: '/pricing/' },
  { label: '机场深度测评', href: '/reviews/' }
])}`;

  return renderLayout({
    route: '/rankings/',
    title: '2027机场排行榜与23家客观对照表',
    metaDescription: '机场省钱网 23 家机场服务商统一对照表，客观展示参考起步价、线路标注、VLESS 协议、优惠码及数据来源说明。',
    content,
    breadcrumbs,
    faqItems: faq
  });
}

function buildBrandsPage(services) {
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: '23家机场品牌档案' }
  ];
  const faq = resolveFaq('/brands/', []);
  const toc = [
    { id: 'brands-grid', label: '23家完整品牌档案卡片' },
    { id: 'related-articles', label: '对应原创问题入口' },
    { id: 'page-faq', label: '常见问题 FAQ' },
    { id: 'related-topics', label: '相关专题内链' }
  ];

  const content = `${renderBreadcrumbs(breadcrumbs)}
<header class="page-header">
  <span class="page-eyebrow">统一档案库 · 15 模块深度测评</span>
  <h1>23家机场品牌档案库</h1>
  <p class="page-lead">集中展示全部 23 家建档服务商的独立档案卡片，统一视觉权重与字段口径。点击任意品牌可阅读完整的 15 模块独立深度测评（均 ≥1500 纯中文字）。</p>
</header>
${renderDisclosureBanner(SITE.disclosure)}
${renderPageToc(toc)}
<section class="section-block" id="brands-grid" data-service-filter-root>
  ${renderFilterBar(services.length)}
  <div class="services-grid">
    ${services.map((s) => renderServiceCard(s)).join('\n')}
  </div>
  <div class="empty-state" data-filter-empty>没有符合当前筛选条件的服务商，请切换回“全部”查看完整 23 家档案。</div>
</section>
${renderQuestionArticleLinks(['SQ-05', 'SQ-14', 'SQ-04'], QUESTIONS_BY_ID)}
${renderFaqBlock(faq)}
${renderRelatedButtons([
  { label: '机场推荐（搜索排序）', href: '/recommend/' },
  { label: '机场价格与套餐', href: '/pricing/' },
  { label: '优惠码汇总表', href: '/coupons/' }
])}`;

  return renderLayout({
    route: '/brands/',
    title: '23家机场品牌档案库',
    metaDescription: '集中浏览并筛选全部 23 家建档机场品牌独立档案，统一展示参考起步价、线路标注、优缺点与 15 模块深度测评。',
    content,
    breadcrumbs,
    faqItems: faq
  });
}

function buildPricingPage(services) {
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: '机场价格与套餐' }
  ];
  const hostPosts = POSTS_BY_HOST_ROUTE['/pricing/'] || [];
  const faq = resolveFaq('/pricing/', []);
  const toc = [
    { id: 'price-bands', label: '四个参考价格带统计' },
    { id: 'price-case', label: '单GB折算成本计算案例' },
    { id: 'price-table', label: '23家价格与优惠码总表' },
    ...(hostPosts.length ? [{ id: 'long-articles', label: '相关深度原创长文' }] : []),
    { id: 'related-articles', label: '对应原创问题入口' },
    { id: 'page-faq', label: '常见问题 FAQ' },
    { id: 'related-topics', label: '相关专题内链' }
  ];
  const bands = [
    { label: '8元/月档', items: services.filter((s) => s.startingPriceNum <= 10), note: '均标注含 IEPL 且均提供优惠码' },
    { label: '15–18元/月档', items: services.filter((s) => s.startingPriceNum >= 11 && s.startingPriceNum <= 18), note: 'IEPL 与 IPLC 标注各占一半' },
    { label: '20–22元/月档', items: services.filter((s) => s.startingPriceNum >= 20 && s.startingPriceNum <= 22), note: '以 IPLC 标注为主（边缘节点线路未提供）' },
    { label: '24–30元/月档', items: services.filter((s) => s.startingPriceNum >= 24), note: '中高价位档，建议重点核验大流量配额' }
  ];

  const bandsHtml = bands
    .map(
      (b) => `<div class="tier-card">
      <div class="tier-card-price">${escapeHtml(b.label)}</div>
      <div class="tier-card-count">${b.items.length} 家品牌</div>
      <p>${escapeHtml(b.items.map((x) => x.name).join('、'))}</p>
      <p style="margin-top:6px;color:#64748b;">${escapeHtml(b.note)}</p>
    </div>`
    )
    .join('\n');

  const content = `${renderBreadcrumbs(breadcrumbs)}
<header class="page-header">
  <span class="page-eyebrow">价格账本 · 四档分布</span>
  <h1>机场价格与套餐对比（23家参考起步价解析）</h1>
  <p class="page-lead">系统拆解 23 家服务商在 8元/月 至 30元/月 四个价格带的分布情况，并给出单 GB 折算成本实操案例，帮助您合理分配年度跨境网络预算。</p>
</header>
${renderDisclosureBanner(SITE.disclosure)}
${renderPageToc(toc)}
<section class="section-block" id="price-bands">
  <div class="section-header"><div><h2>四个参考起步价档位分布</h2></div></div>
  <div class="home-tier-grid">${bandsHtml}</div>
</section>
<section class="content-card" id="price-case">
  <h2>实操案例：如何计算折算单 GB 真实成本</h2>
  <p>以下为说明公式用的<strong>假设演示数字</strong>（不代表任何特定品牌的实时套餐配额）：</p>
  <div class="table-wrap">
    <table class="data-table">
      <thead><tr><th>假设方案</th><th>实付月费</th><th>标称流量</th><th>常用节点倍率</th><th>真实有效流量</th><th>折算单GB成本</th></tr></thead>
      <tbody>
        <tr><td>假设方案 A（低价高倍率）</td><td>8 元</td><td>100 GB</td><td>2x</td><td>50 GB</td><td>0.16 元/GB</td></tr>
        <tr><td>假设方案 B（中档 1x）</td><td>15 元</td><td>120 GB</td><td>1x</td><td>120 GB</td><td>0.125 元/GB</td></tr>
        <tr><td>假设方案 C（高档大包）</td><td>25 元</td><td>250 GB</td><td>1x</td><td>250 GB</td><td>0.10 元/GB</td></tr>
      </tbody>
    </table>
  </div>
</section>
<section class="section-block" id="price-table">
  <div class="section-header"><div><h2>23 家价格与优惠码对照总表</h2></div></div>
  ${renderComparisonTable(services)}
</section>
${renderLongPostLinks(hostPosts)}
${renderQuestionArticleLinks(['SQ-01', 'SQ-03', 'SQ-04', 'SQ-05'], QUESTIONS_BY_ID)}
${renderFaqBlock(faq)}
${renderRelatedButtons([
  { label: '便宜机场专场', href: '/budget/' },
  { label: '优惠码与成本核算', href: '/coupons/' },
  { label: '月付季付年付账本', href: '/billing-cycles/' }
])}`;

  return renderLayout({
    route: '/pricing/',
    title: '机场价格与套餐对比（四档分布与单GB成本）',
    metaDescription: '对比 23 家机场品牌在 8元、15–18元、20–22元与 24–30元四档的参考起步价分布，附单 GB 真实成本折算案例与优惠码对照表。',
    content,
    breadcrumbs,
    faqItems: faq
  });
}

function buildBudgetPage(services) {
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: '便宜机场' }
  ];
  const hostPosts = POSTS_BY_HOST_ROUTE['/budget/'] || [];
  const faq = resolveFaq('/budget/', []);
  const tierUnder10 = services.filter((s) => s.startingPriceNum <= 10);
  const tier11to18 = services.filter((s) => s.startingPriceNum >= 11 && s.startingPriceNum <= 18);
  const toc = [
    { id: 'tier-under-10', label: '10元及以内参考起步档（6家）' },
    { id: 'tier-11-18', label: '11–18元参考起步档（4家）' },
    { id: 'budget-risks', label: '低价选购风险提示' },
    ...(hostPosts.length ? [{ id: 'long-articles', label: '相关深度原创长文' }] : []),
    { id: 'related-articles', label: '对应原创问题入口' },
    { id: 'page-faq', label: '常见问题 FAQ' },
    { id: 'related-topics', label: '相关专题内链' }
  ];

  const content = `${renderBreadcrumbs(breadcrumbs)}
<header class="page-header">
  <span class="page-eyebrow">低预算专场 · 理性试错</span>
  <h1>便宜机场推荐专场（8元–18元参考起步档）</h1>
  <p class="page-lead">汇总本库参考起步价在 18元/月 及以内的全部 10 家建档品牌，帮助你先把首月试错成本压在低位，再按实际流量与倍率核算性价比。</p>
</header>
${renderDisclosureBanner(SITE.disclosure)}
${renderPageToc(toc)}
<section class="section-block" id="tier-under-10">
  <div class="section-header">
    <div>
      <h2>10 元及以内参考起步档（${tierUnder10.length} 家）</h2>
      <p class="section-subtitle">适合先进行月付小额体验；购买前仍需确认套餐流量配额与节点倍率。</p>
    </div>
  </div>
  <div class="services-grid">
    ${tierUnder10.map((s) => renderServiceCard(s)).join('\n')}
  </div>
</section>
<section class="section-block" id="tier-11-18">
  <div class="section-header">
    <div>
      <h2>11–18 元参考起步档（${tier11to18.length} 家）</h2>
      <p class="section-subtitle">包含 15 元与 18 元档位的 IEPL / IPLC 标注服务，适合与 8 元档横向对比单位流量成本。</p>
    </div>
  </div>
  <div class="services-grid">
    ${tier11to18.map((s) => renderServiceCard(s)).join('\n')}
  </div>
</section>
<section class="content-card" id="budget-risks">
  <h2>低价选购风险提示</h2>
  <ul>
    <li>超低起步价通常对应较低流量包或存在倍率差异，请务必在官网核算折算后的真实单 GB 价格。</li>
    <li>对于免费、一元与一分超低价入口，请先阅读对应专项风险专题后再决定是否尝试。</li>
    <li>建议优先采用月付验证晚高峰连续性，确认合适后再考虑更长订阅周期。</li>
  </ul>
</section>
${renderLongPostLinks(hostPosts)}
${renderQuestionArticleLinks(['SQ-01', 'SQ-06', 'SQ-07'], QUESTIONS_BY_ID)}
${renderFaqBlock(faq)}
${renderRelatedButtons([
  { label: '免费机场专题', href: '/specials/free-airport/' },
  { label: '一元机场专题', href: '/specials/one-yuan/' },
  { label: '一分机场专题', href: '/specials/one-cent/' },
  { label: '高性价比机场专题', href: '/specials/best-value/' }
])}`;

  return renderLayout({
    route: '/budget/',
    title: '便宜机场推荐专场（8–18元参考起步档）',
    metaDescription: '汇总机场省钱网 23 家统一档案中 8–18 元参考起步价的便宜机场品牌，附低预算试错与倍率核算提示。',
    content,
    breadcrumbs,
    faqItems: faq
  });
}

function buildCouponsPage(services) {
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: '优惠码与成本核算' }
  ];
  const withCoupon = services.filter((s) => s.couponCode !== '未提供');
  const withoutCoupon = services.filter((s) => s.couponCode === '未提供');
  const toc = [
    { id: 'coupon-table', label: '23家优惠码总表' },
    { id: 'coupon-checks', label: '三项结算核对动作' },
    { id: 'related-articles', label: '对应原创问题入口' },
    { id: 'page-faq', label: '常见问题 FAQ' },
    { id: 'related-topics', label: '相关专题内链' }
  ];
  const faq = [
    {
      q: '为什么不能为7家“未提供”的品牌补填网上搜到的码？',
      a: '网络流传的第三方代码多为失效或引流虚假码。本站坚持数据真实底线，仅原样保存建档提交的 16 个优惠码，其余 7 家明确标为“未提供”。'
    },
    {
      q: '点击“复制”按钮没反应怎么办？',
      a: '部分旧版浏览器或非安全上下文可能限制自动剪贴板写入，我们已内置回退方案；若仍失败，直接长按或选中等宽字体代码手动复制即可。'
    },
    {
      q: '如果优惠码仅限年付使用，新手还要强行凑年付吗？',
      a: '不建议。未完成月付晚高峰体验前，为了折扣提前锁定一整年资金反而可能放大沉没风险。'
    }
  ];

  const rows = services
    .map((s) => {
      const hasCoupon = s.couponCode !== '未提供';
      return `<tr>
  <td><strong>#${String(s.rank).padStart(2, '0')}</strong></td>
  <td><a href="/brands/${escapeHtml(s.id)}/"><strong>${escapeHtml(s.name)}</strong></a></td>
  <td>${escapeHtml(s.startingPrice)}</td>
  <td>${
    hasCoupon
      ? `<code>${escapeHtml(s.couponCode)}</code> <button type="button" class="copy-btn" data-copy-coupon="${escapeHtml(
          s.couponCode
        )}">复制</button>`
      : `<span style="color:#64748b">未提供</span>`
  }</td>
  <td>${hasCoupon ? '折扣比例、首单/循环范围以结算页为准' : '未提供优惠码，以官网实时标价为准'}</td>
  <td><a class="btn btn-primary btn-sm" href="/go/${escapeHtml(
    s.id
  )}" rel="sponsored nofollow noopener">查看套餐</a></td>
</tr>`;
    })
    .join('\n');

  const content = `${renderBreadcrumbs(breadcrumbs)}
<header class="page-header">
  <span class="page-eyebrow">优惠码账本 · 原样记录</span>
  <h1>优惠码汇总与折后成本核算</h1>
  <p class="page-lead">严格原样展示 23 家服务商建档优惠码：当前共有 ${withCoupon.length} 家已提供优惠码，${withoutCoupon.length} 家明确标注为“未提供”。</p>
</header>
${renderDisclosureBanner(SITE.disclosure)}
${renderPageToc(toc)}
<section class="section-block" id="coupon-table">
  <div class="table-wrap">
    <table class="data-table">
      <thead>
        <tr>
          <th>序位</th>
          <th>品牌名称</th>
          <th>参考起步价</th>
          <th>优惠码</th>
          <th>使用核验提示</th>
          <th>入口</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  </div>
</section>
<section class="content-card" id="coupon-checks">
  <h2>使用优惠码时的三项核对动作</h2>
  <ul>
    <li><strong>区分首单与循环折扣：</strong>结账前确认优惠仅在首月生效还是续费同样有效。</li>
    <li><strong>核算折扣门槛：</strong>对比“无码月付试错”与“有码长周期”之间的资金风险差。</li>
    <li><strong>以结算页实付为准：</strong>若优惠码提示失效，请以官网当前公告活动为准。</li>
  </ul>
</section>
${renderQuestionArticleLinks(['SQ-03', 'SQ-01', 'SQ-04'], QUESTIONS_BY_ID)}
${renderFaqBlock(faq)}
${renderRelatedButtons([
  { label: '机场价格与套餐', href: '/pricing/' },
  { label: '月付季付年付账本', href: '/billing-cycles/' },
  { label: '机场推荐（仅看有码筛选）', href: '/recommend/' }
])}`;

  return renderLayout({
    route: '/coupons/',
    title: '优惠码汇总与折后成本核算',
    metaDescription: '完整汇总 23 家建档机场品牌的已知优惠码（未提供的如实标注“未提供”），附一键复制与结算核验提醒。',
    content,
    breadcrumbs,
    faqItems: faq
  });
}

function buildArticlesPage() {
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: '最新文章' }
  ];
  const longCats = ['机场推荐与选购', '线路技术', '客户端教程', 'AI工具'];
  const qCats = ['省钱预算与避坑', '低预算与风险专题', '专线与协议工程', '测速与客户端实务', 'AI工具与场景'];

  const toc = [
    { id: 'long-posts', label: '30篇原创深度长文（≥1500字）' },
    { id: 'core-q-archive', label: '20篇核心研究问题合辑' },
    { id: 'page-faq', label: '常见问题 FAQ' }
  ];

  const faq = [
    {
      q: '这 30 篇原创长文和 20 篇核心问题有什么区别？',
      a: '20 篇核心问题聚焦具体痛点，以“三小节 + 3 个 FAQ”帮助快速解决单个疑惑；30 篇原创长文则是系统化专题深度解析，每篇纯正文均超过 1500 个中文字，涵盖完整 H2/H3 结构、具体案例、结论分析与独立 FAQ。'
    },
    {
      q: '所有 30 篇长文都经过去重和客观性审查吗？',
      a: '是的。全部 30 篇文章均已通过自动化脚本校验：独立 SEO 标题、独立 H1、不同开篇与结尾、零跨文 30 字重复句、零虚构测速数字与零禁用排位标签。'
    },
    {
      q: '后续如何快速按主题找到需要阅读的文章？',
      a: '本页已将 30 篇长文按「机场推荐与选购（10篇）」「线路技术（10篇）」「客户端教程（5篇）」「AI工具（5篇）」四大方向分组展示，同时也可从各个左侧导航栏页面直达对应文章。'
    }
  ];

  const longBlocks = longCats
    .map((cat) => {
      const items = LONG_POSTS.filter((p) => p.category === cat);
      const cards = items
        .map(
          (p) => `<a class="info-card" href="/posts/${escapeHtml(p.slug)}/">
          <span class="info-card-tag">${escapeHtml(p.id)} · 原创长文</span>
          <h3>${escapeHtml(p.h1)}</h3>
          <p>${escapeHtml(p.metaDescription)}</p>
        </a>`
        )
        .join('\n');
      return `<div style="margin-bottom:22px;">
        <h3 style="margin:0 0 10px;color:#0f213e;">${escapeHtml(cat)}（${items.length} 篇）</h3>
        <div class="card-grid-2">${cards}</div>
      </div>`;
    })
    .join('\n');

  const qBlocks = qCats
    .map((cat) => {
      const items = CORE_QUESTIONS.filter((q) => q.category === cat);
      const cards = items
        .map(
          (q) => `<a class="info-card" href="/questions/${escapeHtml(q.slug)}/">
          <span class="info-card-tag">${escapeHtml(q.id)} · ${escapeHtml(q.publishedAt)}</span>
          <h3>${escapeHtml(q.title)}</h3>
          <p>${escapeHtml(q.summary)}</p>
        </a>`
        )
        .join('\n');
      return `<div style="margin-bottom:20px;">
        <h3 style="margin:0 0 10px;color:#0f213e;">${escapeHtml(cat)}（${items.length} 篇）</h3>
        <div class="card-grid-2">${cards}</div>
      </div>`;
    })
    .join('\n');

  const content = `${renderBreadcrumbs(breadcrumbs)}
<header class="page-header">
  <span class="page-eyebrow">原创内容库 · 30 篇长文 + 20 篇核心问题</span>
  <h1>最新文章：30 篇原创深度长文与 20 篇核心问题索引</h1>
  <p class="page-lead">全面汇总机场省钱网 30 篇 ≥1500 字独立原创长文（选购/线路技术/客户端/AI 工具）与 20 篇核心省钱研究问题，均具备独立网址、结构化数据与站内关联内链。</p>
</header>
${renderPageToc(toc)}
<section class="section-block" id="long-posts">
  <div class="section-header"><div><h2>第三阶段：30 篇独立原创深度长文</h2></div></div>
  ${longBlocks}
</section>
<section class="section-block" id="core-q-archive">
  <div class="section-header"><div><h2>第二阶段：20 篇核心研究问题</h2></div></div>
  ${qBlocks}
</section>
${renderFaqBlock(faq)}
${renderRelatedButtons([
  { label: '前往机场推荐页', href: '/recommend/' },
  { label: '专线技术研究', href: '/tech/' },
  { label: 'AI工具深度教程', href: '/ai-tutorials/' }
])}`;

  return renderLayout({
    route: '/articles/',
    title: '最新文章（30篇原创长文与20篇核心问题）',
    metaDescription: '汇总机场省钱网 30 篇 ≥1500 字原创深度长文及 20 篇核心研究问题，覆盖预算选购、IEPL/IPLC、VLESS/Reality、五端客户端与 AI 工具。',
    content,
    breadcrumbs,
    faqItems: faq
  });
}

function buildGuidesPage() {
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: '核心省钱问答索引' }
  ];
  const toc = [
    { id: 'guides-grid', label: '20篇核心研究问题直达' },
    { id: 'page-faq', label: '常见问题 FAQ' }
  ];
  const faq = [
    {
      q: '本页与“最新文章”有什么区别？',
      a: '本页为第一阶段保留的兼容索引路由，现已全部直连至 20 篇独立文章 URL（/questions/<slug>/），最新 30 篇原创深度长文请访问 /articles/#long-posts。'
    },
    {
      q: '20篇核心问题的标题和内容会有重复吗？',
      a: '不会。20 篇文章拥有 20 个唯一标题、60 个完全不重复的独立小节标题与 60 个独立 FAQ 问答，并已通过自动化脚本校验。'
    },
    {
      q: '可以从首页直接进入任意一篇吗？',
      a: '可以。研究首页已完整展示 20 个核心研究问题直达卡片，点击即可直达对应文章页。'
    }
  ];

  const cards = CORE_QUESTIONS.map(
    (q) => `<a class="info-card" href="/questions/${escapeHtml(q.slug)}/">
      <span class="info-card-tag">${escapeHtml(q.id)} · ${escapeHtml(q.category)}</span>
      <h3>${escapeHtml(q.title)}</h3>
      <p>${escapeHtml(q.summary)}</p>
    </a>`
  ).join('\n');

  const content = `${renderBreadcrumbs(breadcrumbs)}
<header class="page-header">
  <span class="page-eyebrow">核心研究矩阵 · 已全部上线</span>
  <h1>核心省钱问答 20 篇直达索引</h1>
  <p class="page-lead">全部 20 篇核心问题均已拥有独立 URL 与完整三小节正文，可按编号顺序查阅。</p>
</header>
${renderPageToc(toc)}
<section class="section-block" id="guides-grid">
  <div class="card-grid-2">${cards}</div>
</section>
${renderFaqBlock(faq)}
${renderRelatedButtons([
  { label: '查看全部 30 篇原创长文', href: '/articles/#long-posts' },
  { label: '前往机场推荐页', href: '/recommend/' }
])}`;

  return renderLayout({
    route: '/guides/',
    title: '核心省钱问答 20 篇直达索引',
    metaDescription: '机场省钱网 20 篇核心省钱研究问答正式上线索引，每篇含三小节独立正文、实操方案与专属 FAQ。',
    content,
    breadcrumbs,
    faqItems: faq
  });
}

function buildAiToolsPage() {
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: 'AI工具导航' }
  ];
  const hostPosts = POSTS_BY_HOST_ROUTE['/ai-tools/'] || [];
  const faq = resolveFaq('/ai-tools/', []);
  const allTags = Array.from(new Set(AI_TOOLS_CATALOG.flatMap((t) => t.tags || [])));

  const toc = [
    { id: 'ai-hub', label: '11大AI工具交互导航与筛选' },
    { id: 'ai-articles-index', label: '22篇AI原创深度教程速览' },
    ...(hostPosts.length ? [{ id: 'long-articles', label: '相关深度原创长文' }] : []),
    { id: 'related-articles', label: '对应原创问题入口' },
    { id: 'page-faq', label: '常见问题 FAQ' },
    { id: 'related-topics', label: '相关专题内链' }
  ];

  const tagButtons = allTags
    .map(
      (tag) =>
        `<button type="button" class="tag-chip-btn" data-ai-tag="${escapeHtml(tag)}">${escapeHtml(
          tag
        )}</button>`
    )
    .join('');

  const cardsHtml = AI_TOOLS_CATALOG.map((tool) => {
    const articles = AI_ARTICLES_BY_TOOL[tool.slug] || [];
    const searchBlob = [tool.name, tool.slug, tool.groupLabel, tool.summary, ...(tool.tags || [])]
      .join(' ')
      .toLowerCase();
    const cardTags = (tool.tags || [])
      .map(
        (tag) =>
          `<button type="button" class="tag-chip-btn" data-ai-tag="${escapeHtml(tag)}">${escapeHtml(
            tag
          )}</button>`
      )
      .join('');
    const artLinks = articles
      .map(
        (a) =>
          `<a href="/ai-tools/${escapeHtml(tool.slug)}/${escapeHtml(a.slug)}/">→ ${escapeHtml(
            a.h1
          )}</a>`
      )
      .join('');

    return `<article class="ai-tool-card" id="${escapeHtml(tool.slug)}" data-ai-card data-slug="${escapeHtml(
      tool.slug
    )}" data-group="${escapeHtml(tool.group)}" data-tags="${escapeHtml(
      (tool.tags || []).join(',')
    )}" data-search="${escapeHtml(searchBlob)}">
  <div class="ai-tool-head">
    <div>
      <h3><a href="/ai-tools/${escapeHtml(tool.slug)}/">${escapeHtml(tool.name)}</a></h3>
      <span class="ai-tool-group">${escapeHtml(tool.groupLabel)}</span>
    </div>
    <button type="button" class="fav-btn" data-fav-toggle="${escapeHtml(tool.slug)}" aria-pressed="false">☆ 收藏</button>
  </div>
  <p class="ai-tool-summary">${escapeHtml(tool.summary)}</p>
  <div class="meta-pills" style="margin-bottom:4px;">${cardTags}</div>
  <div class="ai-tool-articles">${artLinks}</div>
  <div class="ai-tool-actions">
    <a class="btn btn-secondary btn-sm" href="/ai-tools/${escapeHtml(tool.slug)}/">工具详情</a>
    <a class="btn btn-primary btn-sm" href="${escapeHtml(
      tool.officialUrl
    )}" target="_blank" rel="noopener noreferrer">官方网站</a>
  </div>
</article>`;
  }).join('\n');

  const articleSummaryCards = AI_TOOLS_CATALOG.map((tool) => {
    const arts = AI_ARTICLES_BY_TOOL[tool.slug] || [];
    return `<div class="content-card" style="margin-bottom:0;padding:16px 18px;">
      <h3 style="margin:0 0 8px;"><a href="/ai-tools/${escapeHtml(tool.slug)}/">${escapeHtml(
      tool.name
    )}</a>（${arts.length} 篇）</h3>
      <ul style="margin:0;padding-left:18px;font-size:0.86rem;">
        ${arts
          .map(
            (a) =>
              `<li><a href="/ai-tools/${escapeHtml(tool.slug)}/${escapeHtml(a.slug)}/">${escapeHtml(
                a.h1
              )}</a></li>`
          )
          .join('')}
      </ul>
    </div>`;
  }).join('\n');

  const content = `${renderBreadcrumbs(breadcrumbs)}
<header class="page-header">
  <span class="page-eyebrow">AI 工具导航中心 · 11 大独立详情 + 22 篇原创长文</span>
  <h1>AI工具导航中心（可搜索、筛选与收藏）</h1>
  <p class="page-lead">完整覆盖 ChatGPT、Claude、Gemini、Perplexity、Cursor、GitHub Copilot、Codex、AI编程工具、AI图像工具、AI视频工具与 AI语音工具 11 个分类，支持分类筛选、标签过滤、关键词搜索、本地收藏、工具详情与官方直达。</p>
</header>
${renderPageToc(toc)}
<section class="section-block" id="ai-hub" data-ai-hub-root>
  <div class="ai-hub-toolbar" aria-label="AI工具交互筛选栏">
    <div class="recommend-row">
      <input type="search" class="search-input" data-ai-search placeholder="输入工具名、编程、绘图、视频、语音或工作场景搜索…" aria-label="搜索AI工具">
      <button type="button" class="btn-reset" data-ai-reset>重置筛选</button>
    </div>
    <div class="recommend-row">
      <div class="filter-group">
        <span class="filter-label">分类：</span>
        <button type="button" class="filter-chip active" data-ai-group="all">全部 (${AI_TOOLS_CATALOG.length})</button>
        <button type="button" class="filter-chip" data-ai-group="chat-search">对话与搜索</button>
        <button type="button" class="filter-chip" data-ai-group="coding">AI编程开发</button>
        <button type="button" class="filter-chip" data-ai-group="media">图像视频与语音</button>
        <button type="button" class="filter-chip" data-ai-group="fav">我的收藏 (<span data-fav-count>0</span>)</button>
      </div>
      <span class="filter-count" data-ai-count>当前显示 ${AI_TOOLS_CATALOG.length} / ${AI_TOOLS_CATALOG.length} 个工具</span>
    </div>
    <div class="recommend-row">
      <span class="filter-label">标签：</span>
      <button type="button" class="tag-chip-btn active" data-ai-tag="all">全部标签</button>
      ${tagButtons}
    </div>
  </div>
  <div class="ai-tool-grid">${cardsHtml}</div>
  <div class="empty-state" data-ai-empty>没有匹配当前筛选条件的 AI 工具（若选择了“我的收藏”，请先点击卡片右上角收藏）。</div>
</section>
<section class="section-block" id="ai-articles-index">
  <div class="section-header">
    <div>
      <h2>11 大分类 22 篇 AI 原创深度文章速览</h2>
      <p class="section-subtitle">每个工具/分类均配备 2 篇 ≥1500 纯中文字独立教程，覆盖设置、工作流、排障与省流。</p>
    </div>
    <a class="btn btn-secondary btn-sm" href="/ai-tutorials/">前往 AI 教程总中心</a>
  </div>
  <div class="card-grid-2">${articleSummaryCards}</div>
</section>
${renderLongPostLinks(hostPosts)}
${renderQuestionArticleLinks(['SQ-20', 'SQ-15', 'SQ-16'], QUESTIONS_BY_ID)}
${renderFaqBlock(faq)}
${renderRelatedButtons([
  { label: 'AI工具深度教程', href: '/ai-tutorials/' },
  { label: 'Windows教程', href: '/clients/windows/' },
  { label: 'macOS教程', href: '/clients/macos/' },
  { label: '机场推荐（23家筛选）', href: '/recommend/' }
])}`;

  return renderLayout({
    route: '/ai-tools/',
    title: 'AI工具导航中心（11大工具详情与22篇教程）',
    metaDescription: '交互式 AI 工具导航中心，完整覆盖 ChatGPT、Claude、Gemini、Perplexity、Cursor、GitHub Copilot、Codex 与编程/图像/视频/语音 11 大分类，附 22 篇原创深度长文与官方入口。',
    content,
    breadcrumbs,
    faqItems: faq
  });
}

function buildAiToolDetailPage(tool) {
  const route = `/ai-tools/${tool.slug}/`;
  const articles = AI_ARTICLES_BY_TOOL[tool.slug] || [];
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: 'AI工具导航', href: '/ai-tools/' },
    { label: tool.name }
  ];

  const moduleDefs = [
    ['positioning', '工具定位与产品介绍'],
    ['coreFeatures', '核心功能和实际用途'],
    ['targetUsers', '适用人群'],
    ['freeVsPaid', '免费版与付费版的区别'],
    ['officialAccess', '官方使用入口说明'],
    ['setupGuide', '注册和初始设置教程'],
    ['workflow', '完整使用流程'],
    ['caseScenario', '实际工作场景案例'],
    ['commonErrors', '常见错误及解决办法'],
    ['privacySecurity', '隐私与安全注意事项']
  ];

  const toc = [
    ...moduleDefs.map(([key], idx) => ({
      id: `mod-${key}`,
      label: (tool.modules[key] && tool.modules[key].heading) || `模块 ${idx + 1}`
    })),
    { id: 'tool-articles', label: '相关教程和原创文章' },
    { id: 'page-faq', label: '独立 FAQ' }
  ];

  const modulesHtml = moduleDefs
    .map(([key]) => {
      const mod = tool.modules[key];
      if (!mod) return '';
      const paras = (mod.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
      const list = mod.list
        ? `<ul>${mod.list.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>`
        : '';
      return `<section class="article-chapter article-section" id="mod-${escapeHtml(key)}">
  <h2>${escapeHtml(mod.heading)}</h2>
  ${paras}${list}
</section>`;
    })
    .join('\n');

  const officialButtons = (tool.officialLinks || [{ label: `${tool.name} 官方入口`, url: tool.officialUrl }])
    .map(
      (l) =>
        `<a class="btn btn-primary btn-sm" href="${escapeHtml(
          l.url
        )}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.label)} ↗</a>`
    )
    .join('');

  const articleCards = articles
    .map(
      (a) => `<a class="info-card" href="/ai-tools/${escapeHtml(tool.slug)}/${escapeHtml(a.slug)}/">
  <span class="info-card-tag">${escapeHtml(a.id)} · 原创深度长文</span>
  <h3>${escapeHtml(a.h1)}</h3>
  <p>${escapeHtml(a.metaDescription)}</p>
</a>`
    )
    .join('\n');

  const relatedPosts = (tool.relatedPostIds || []).map((id) => POSTS_BY_ID[id]).filter(Boolean);
  const asideQuick = `<div class="aside-quick-card">
  <h3>${escapeHtml(tool.name)} 快捷入口</h3>
  <p>点击直达官方网站核对最新套餐与功能变动，或返回导航页横向比较其他 10 类工具。</p>
  <div class="aside-quick-actions">
    <a class="btn btn-primary btn-sm" href="${escapeHtml(tool.officialUrl)}" target="_blank" rel="noopener noreferrer">前往官方网站 ↗</a>
    <a class="btn btn-secondary btn-sm" href="/ai-tools/">← 返回 AI 工具导航</a>
  </div>
</div>`;

  const content = `<div class="article-shell">
  ${renderBreadcrumbs(breadcrumbs)}
  <header class="page-header">
    <span class="page-eyebrow">AI 工具详情 · ${escapeHtml(tool.groupLabel)}</span>
    <h1>${escapeHtml(tool.name)} 完整使用指南、设置教程与排障档案</h1>
    <p class="page-lead">${escapeHtml(tool.summary)}</p>
    <div class="meta-pills" style="margin-top:10px;">
      ${(tool.tags || []).map((t) => `<span class="pill pill-blue">${escapeHtml(t)}</span>`).join('')}
    </div>
  </header>
  <div class="official-link-box">
    <div class="official-link-list">
      ${officialButtons}
      <button type="button" class="fav-btn" data-fav-toggle="${escapeHtml(tool.slug)}" aria-pressed="false">☆ 收藏</button>
    </div>
    <a class="btn btn-secondary btn-sm" href="/ai-tools/">← 返回 AI 工具导航</a>
  </div>
  ${renderGeoAnswerBox({
    label: `工具速览 · ${tool.name}`,
    summary: tool.metaDescription,
    bullets: [
      `所属分类：${tool.groupLabel} · 配套 ${articles.length} 篇 ≥1500 字独立原创教程`,
      '提示：免费/付费额度与区域政策以官方实时页面为准，建议结合稳定出口与分流规则使用'
    ]
  })}
  <div class="article-grid">
    <div class="article-main">
      <div class="article-paper">${modulesHtml}</div>
      <section class="content-card" id="tool-articles">
        <div class="section-header">
          <div>
            <h2>${escapeHtml(tool.name)} 专属原创深度文章（${articles.length} 篇）</h2>
            <p class="section-subtitle">每篇均为 ≥1500 纯中文字实操教程，含独立目录、案例分析与专属 FAQ。</p>
          </div>
          <a class="btn btn-secondary btn-sm" href="/ai-tools/">返回工具导航中心</a>
        </div>
        <div class="card-grid-2">${articleCards}</div>
      </section>
      ${renderLongPostLinks(relatedPosts, 'long-articles', '关联全站深度文章')}
      ${renderFaqBlock(tool.faq, 'page-faq', `${tool.name} 独立 FAQ`)}
    </div>
    ${renderArticleTocAside(toc, asideQuick)}
  </div>
</div>`;

  return renderLayout({
    route,
    title: `${tool.name} 详情指南与使用教程`,
    metaDescription: tool.metaDescription,
    content,
    breadcrumbs,
    faqItems: tool.faq || []
  });
}

function buildAiArticlePage(article, tool) {
  const route = `/ai-tools/${article.toolSlug}/${article.slug}/`;
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: 'AI工具导航', href: '/ai-tools/' },
    { label: tool.name, href: `/ai-tools/${tool.slug}/` },
    { label: article.id }
  ];

  const toc = [
    ...article.sections.map((s) => ({ id: s.id, label: s.heading })),
    ...(article.caseStudy ? [{ id: article.caseStudy.id, label: article.caseStudy.heading }] : []),
    ...(article.conclusion ? [{ id: article.conclusion.id, label: article.conclusion.heading }] : []),
    { id: 'page-faq', label: '独立 FAQ' },
    { id: 'related-topics', label: '推荐阅读内链' }
  ];

  const openingHtml = (article.opening || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
  const sectionsHtml = (article.sections || [])
    .map((sec) => {
      const paras = (sec.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
      const list = sec.list
        ? `<ul>${sec.list.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>`
        : '';
      const table = sec.table
        ? `<div class="table-wrap" style="margin-top:12px;"><table class="data-table"><thead><tr>${sec.table.headers
            .map((h) => `<th>${escapeHtml(h)}</th>`)
            .join('')}</tr></thead><tbody>${sec.table.rows
            .map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
            .join('')}</tbody></table></div>`
        : '';
      const subs = (sec.subsections || [])
        .map((sub) => {
          const sp = (sub.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
          const sl = sub.list
            ? `<ul>${sub.list.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>`
            : '';
          return `<h3>${escapeHtml(sub.heading)}</h3>${sp}${sl}`;
        })
        .join('\n');
      return `<section class="article-chapter article-section" id="${escapeHtml(sec.id)}">
  <h2>${escapeHtml(sec.heading)}</h2>
  ${paras}${list}${table}${subs}
</section>`;
    })
    .join('\n');

  const caseHtml = article.caseStudy
    ? `<section class="article-chapter article-section" id="${escapeHtml(article.caseStudy.id)}">
  <h2>${escapeHtml(article.caseStudy.heading)}</h2>
  ${(article.caseStudy.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n')}
  ${
    article.caseStudy.list
      ? `<ul>${article.caseStudy.list.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>`
      : ''
  }
</section>`
    : '';

  const endHtml = article.conclusion
    ? renderVerdictCard({
        id: article.conclusion.id,
        badge: '文章结论与执行建议',
        heading: article.conclusion.heading,
        paragraphs: article.conclusion.paragraphs || []
      })
    : '';

  const aiAsideQuick = `<div class="aside-quick-card">
  <h3>所属工具：${escapeHtml(tool.name)}</h3>
  <p>返回工具详情页查看免费/付费对比与更多原创教程。</p>
  <div class="aside-quick-actions">
    <a class="btn btn-secondary btn-sm" href="/ai-tools/${escapeHtml(tool.slug)}/">← ${escapeHtml(tool.name)} 详情</a>
    <a class="btn btn-primary btn-sm" href="${escapeHtml(tool.officialUrl)}" target="_blank" rel="noopener noreferrer">官方入口 ↗</a>
  </div>
</div>`;

  const content = `<div class="article-shell">
${renderBreadcrumbs(breadcrumbs)}
<article>
  <header class="page-header">
    <span class="page-eyebrow">${escapeHtml(article.id)} · ${escapeHtml(tool.name)} · 原创教程</span>
    <h1>${escapeHtml(article.h1)}</h1>
    <p class="page-lead">${escapeHtml(article.metaDescription)}</p>
    <div class="article-meta">
      <span>作者：机场省钱网编辑部</span>
      <span>发布日期：${escapeHtml(article.publishedAt)}</span>
      <span>所属工具：<a href="/ai-tools/${escapeHtml(tool.slug)}/">${escapeHtml(tool.name)}</a></span>
      <span>独立 FAQ：${article.faq.length} 条</span>
    </div>
    <div class="related-links" style="margin-top:12px;">
      <a class="btn btn-secondary btn-sm" href="/ai-tools/${escapeHtml(tool.slug)}/">← 返回 ${escapeHtml(
    tool.name
  )} 详情</a>
      <a class="btn btn-secondary btn-sm" href="/ai-tools/">返回 AI 工具导航</a>
      <a class="btn btn-primary btn-sm" href="${escapeHtml(
        tool.officialUrl
      )}" target="_blank" rel="noopener noreferrer">官方入口 ↗</a>
    </div>
  </header>
  ${renderGeoAnswerBox({
    label: 'GEO 核心摘要 · 快速解答',
    summary: article.metaDescription,
    bullets: (article.opening && article.opening[0]) ? [article.opening[0].slice(0, 120) + (article.opening[0].length > 120 ? '…' : '')] : []
  })}
  <div class="article-grid">
    <div class="article-main">
      <div class="article-paper">
        <section class="article-chapter article-section" id="article-opening">${openingHtml}</section>
        ${sectionsHtml}
        ${caseHtml}
      </div>
      ${endHtml}
      ${renderFaqBlock(article.faq, 'page-faq', '本文独立 FAQ')}
      ${renderRelatedButtons(article.relatedLinks, 'related-topics')}
    </div>
    ${renderArticleTocAside(toc, aiAsideQuick)}
  </div>
</article>
</div>`;

  return renderLayout({
    route,
    title: article.seoTitle,
    metaDescription: article.metaDescription,
    content,
    breadcrumbs,
    pageType: 'Article',
    faqItems: article.faq,
    articleMeta: {
      headline: article.h1,
      datePublished: article.publishedAt
    }
  });
}

function buildClientPlatformPage(route, guide) {
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: '客户端教程中心', href: '/clients/' },
    { label: guide.title.split('：')[0] }
  ];
  const hostPosts = POSTS_BY_HOST_ROUTE[route] || [];
  const mergedPosts = Array.from(
    new Set([...(guide.postIds || []).map((id) => POSTS_BY_ID[id]).filter(Boolean), ...hostPosts])
  );

  const toc = [
    ...guide.sections.map((s) => ({ id: s.id, label: s.heading })),
    ...(guide.securityReminder
      ? [{ id: guide.securityReminder.id, label: guide.securityReminder.heading }]
      : []),
    ...(mergedPosts.length ? [{ id: 'long-articles', label: '相关深度原创长文' }] : []),
    { id: 'related-articles', label: '对应原创问题入口' },
    { id: 'page-faq', label: '独立 FAQ' },
    { id: 'related-topics', label: '相关教程内链' }
  ];

  const sectionsHtml = guide.sections
    .map((sec) => {
      const paras = (sec.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
      const list = sec.list
        ? `<ul>${sec.list.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>`
        : '';
      const table = sec.table
        ? `<div class="table-wrap" style="margin-top:12px;"><table class="data-table"><thead><tr>${sec.table.headers
            .map((h) => `<th>${escapeHtml(h)}</th>`)
            .join('')}</tr></thead><tbody>${sec.table.rows
            .map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
            .join('')}</tbody></table></div>`
        : '';
      return `<section class="article-chapter article-section" id="${escapeHtml(sec.id)}">
  <h2>${escapeHtml(sec.heading)}</h2>
  ${paras}${list}${table}
</section>`;
    })
    .join('\n');

  const secBox = guide.securityReminder
    ? renderVerdictCard({
        id: guide.securityReminder.id,
        badge: '安全与隐私提醒',
        heading: guide.securityReminder.heading,
        paragraphs: guide.securityReminder.paragraphs || [],
        takeaways: guide.securityReminder.list || []
      })
    : '';

  const content = `<div class="article-shell">
${renderBreadcrumbs(breadcrumbs)}
<header class="page-header">
  <span class="page-eyebrow">${escapeHtml(guide.eyebrow)}</span>
  <h1>${escapeHtml(guide.title)}</h1>
  <p class="page-lead">${escapeHtml(guide.lead)}</p>
</header>
<div class="client-meta-strip">
  <div>
    <h2>适用系统及版本</h2>
    <p>${escapeHtml(guide.systemVersions)}</p>
  </div>
  <div>
    <h2>配置前准备条件</h2>
    <ul>${(guide.prerequisites || []).map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
  </div>
</div>
<div class="article-grid">
  <div class="article-main">
    <div class="article-paper">${sectionsHtml}</div>
    ${secBox}
    ${renderLongPostLinks(mergedPosts)}
    ${renderQuestionArticleLinks(guide.articleIds, QUESTIONS_BY_ID)}
    ${renderFaqBlock(guide.faq)}
    ${renderRelatedButtons(guide.relatedLinks)}
  </div>
  ${renderArticleTocAside(toc)}
</div>
</div>`;

  return renderLayout({
    route,
    title: guide.title,
    metaDescription: guide.metaDescription,
    content,
    breadcrumbs,
    faqItems: guide.faq || []
  });
}

function buildStructuredPage(route, pageData) {
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: pageData.title }
  ];
  const hostPosts = POSTS_BY_HOST_ROUTE[route] || [];
  const faq = resolveFaq(route, pageData.faq || []);
  const toc = (pageData.sections || []).map((s, idx) => ({
    id: s.id || `sec-${idx + 1}`,
    label: s.heading
  }));
  if (hostPosts.length) {
    toc.push({ id: 'long-articles', label: '相关深度原创长文' });
  }
  if (pageData.articleIds && pageData.articleIds.length) {
    toc.push({ id: 'related-articles', label: '对应原创问题入口' });
  }
  if (faq.length) {
    toc.push({ id: 'page-faq', label: '常见问题 FAQ' });
  }
  if (pageData.relatedLinks && pageData.relatedLinks.length) {
    toc.push({ id: 'related-topics', label: '相关专题内链' });
  }

  const diagramKey = getTechDiagramKeyForRoute(route);
  const diagramHtml = diagramKey ? renderTechDiagram(diagramKey) : '';
  const hasAnyCards = (pageData.sections || []).some((sec) => sec.cards && sec.cards.length);
  const sectionsHtml = pageData.sections
    .map((sec, idx) => {
      const secId = sec.id || `sec-${idx + 1}`;
      const paras = (sec.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
      const list = sec.list
        ? `<ul>${sec.list.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>`
        : '';
      const table = sec.table
        ? `<div class="table-wrap" style="margin-top:12px;"><table class="data-table"><thead><tr>${sec.table.headers
            .map((h) => `<th>${escapeHtml(h)}</th>`)
            .join('')}</tr></thead><tbody>${sec.table.rows
            .map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
            .join('')}</tbody></table></div>`
        : '';
      const cards = sec.cards
        ? `<div class="card-grid-${hasAnyCards && sec.cards.length >= 4 ? '2' : '3'}" style="margin-top:12px;">${sec.cards
            .map(
              (c) => `<a class="info-card" href="${escapeHtml(c.href)}">
                <h3>${escapeHtml(c.title)}</h3>
                <p>${escapeHtml(c.desc)}</p>
              </a>`
            )
            .join('\n')}</div>`
        : '';

      return `<section class="article-chapter" id="${escapeHtml(secId)}"><h2>${escapeHtml(
        sec.heading
      )}</h2>${paras}${list}${table}${cards}</section>`;
    })
    .join('\n');

  const content = `<div class="article-shell">
${renderBreadcrumbs(breadcrumbs)}
<header class="page-header">
  <span class="page-eyebrow">${escapeHtml(pageData.eyebrow)}</span>
  <h1>${escapeHtml(pageData.title)}</h1>
  <p class="page-lead">${escapeHtml(pageData.lead)}</p>
</header>
${renderGeoAnswerBox({
  label: diagramKey ? '技术专题速览 · 直接答案' : '专题要点速览',
  summary: pageData.metaDescription
})}
<div class="article-grid">
  <div class="article-main">
    ${diagramHtml}
    <div class="article-paper">${sectionsHtml}</div>
    ${renderLongPostLinks(hostPosts)}
    ${renderQuestionArticleLinks(pageData.articleIds, QUESTIONS_BY_ID)}
    ${renderFaqBlock(faq)}
    ${renderRelatedButtons(pageData.relatedLinks)}
  </div>
  ${renderArticleTocAside(toc)}
</div>
</div>`;

  return renderLayout({
    route,
    title: pageData.title,
    metaDescription: pageData.metaDescription,
    content,
    breadcrumbs,
    faqItems: faq
  });
}

function buildQuestionArticlePage(q) {
  const route = `/questions/${q.slug}/`;
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: '最新文章', href: '/articles/' },
    { label: q.id }
  ];
  const toc = q.sections.map((s) => ({ id: s.id, label: s.heading }));
  toc.push({ id: 'page-faq', label: '独立 FAQ' });
  toc.push({ id: 'related-topics', label: '相关站内链接' });

  const sectionsHtml = q.sections
    .map((sec) => {
      const paras = (sec.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
      const list = sec.list
        ? `<ul>${sec.list.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>`
        : '';
      const table = sec.table
        ? `<div class="table-wrap" style="margin-top:12px;"><table class="data-table"><thead><tr>${sec.table.headers
            .map((h) => `<th>${escapeHtml(h)}</th>`)
            .join('')}</tr></thead><tbody>${sec.table.rows
            .map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
            .join('')}</tbody></table></div>`
        : '';

      return `<section class="article-chapter article-section" id="${escapeHtml(sec.id)}">
  <h2>${escapeHtml(sec.heading)}</h2>
  ${paras}${list}${table}
</section>`;
    })
    .join('\n');

  const content = `<div class="article-shell">
${renderBreadcrumbs(breadcrumbs)}
<article>
  <header class="page-header">
    <span class="page-eyebrow">${escapeHtml(q.id)} · ${escapeHtml(q.category)}</span>
    <h1>${escapeHtml(q.title)}</h1>
    <p class="page-lead">${escapeHtml(q.summary)}</p>
    <div class="article-meta">
      <span>作者：机场省钱网编辑部</span>
      <span>发布日期：${escapeHtml(q.publishedAt)}</span>
      <span>所属栏目：${escapeHtml(q.category)}</span>
      <span>结构：3 个独立小节 + ${q.faq.length} 个独立 FAQ</span>
    </div>
  </header>
  ${renderGeoAnswerBox({
    label: 'GEO 直接答案 · 核心结论',
    summary: q.metaDescription
  })}
  <div class="article-grid">
    <div class="article-main">
      <div class="article-paper">${sectionsHtml}</div>
      ${renderFaqBlock(q.faq, 'page-faq', '本文独立 FAQ')}
      ${renderRelatedButtons(q.relatedLinks)}
    </div>
    ${renderArticleTocAside(toc)}
  </div>
</article>
</div>`;

  return renderLayout({
    route,
    title: q.title,
    metaDescription: q.metaDescription,
    content,
    breadcrumbs,
    pageType: 'Article',
    faqItems: q.faq,
    articleMeta: {
      headline: q.title,
      datePublished: q.publishedAt
    }
  });
}

function buildLongPostPage(post) {
  const route = `/posts/${post.slug}/`;
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: '最新文章', href: '/articles/#long-posts' },
    { label: post.id }
  ];
  const toc = [
    ...post.sections.map((s) => ({ id: s.id, label: s.heading })),
    ...(post.caseStudy ? [{ id: post.caseStudy.id, label: post.caseStudy.heading }] : []),
    ...(post.conclusion ? [{ id: post.conclusion.id, label: post.conclusion.heading }] : []),
    { id: 'page-faq', label: '本文独立 FAQ' },
    { id: 'related-topics', label: '推荐阅读内链' }
  ];

  const openingHtml = (post.opening || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');

  const sectionsHtml = (post.sections || [])
    .map((sec) => {
      const paras = (sec.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
      const list = sec.list
        ? `<ul>${sec.list.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>`
        : '';
      const table = sec.table
        ? `<div class="table-wrap" style="margin-top:12px;"><table class="data-table"><thead><tr>${sec.table.headers
            .map((h) => `<th>${escapeHtml(h)}</th>`)
            .join('')}</tr></thead><tbody>${sec.table.rows
            .map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
            .join('')}</tbody></table></div>`
        : '';
      const subs = (sec.subsections || [])
        .map((sub) => {
          const sp = (sub.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
          const sl = sub.list
            ? `<ul>${sub.list.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>`
            : '';
          return `<h3>${escapeHtml(sub.heading)}</h3>${sp}${sl}`;
        })
        .join('\n');

      return `<section class="article-chapter article-section" id="${escapeHtml(sec.id)}">
  <h2>${escapeHtml(sec.heading)}</h2>
  ${paras}${list}${table}${subs}
</section>`;
    })
    .join('\n');

  const caseHtml = post.caseStudy
    ? `<section class="article-chapter article-section" id="${escapeHtml(post.caseStudy.id)}">
  <h2>${escapeHtml(post.caseStudy.heading)}</h2>
  ${(post.caseStudy.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n')}
  ${
    post.caseStudy.list
      ? `<ul>${post.caseStudy.list.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>`
      : ''
  }
</section>`
    : '';

  const conclusionHtml = post.conclusion
    ? renderVerdictCard({
        id: post.conclusion.id,
        badge: '研究结论与行动建议',
        heading: post.conclusion.heading,
        paragraphs: post.conclusion.paragraphs || []
      })
    : '';

  const kwPills = [...(post.coreKeywords || []), ...(post.longTailKeywords || [])]
    .map((kw) => `<span class="pill">${escapeHtml(kw)}</span>`)
    .join('');

  const postDiagramKey = getTechDiagramKeyForPost(post.id);
  const postDiagramHtml = postDiagramKey ? renderTechDiagram(postDiagramKey) : '';

  const content = `<div class="article-shell">
${renderBreadcrumbs(breadcrumbs)}
<article>
  <header class="page-header">
    <span class="page-eyebrow">${escapeHtml(post.id)} · ${escapeHtml(post.category)} · 原创深度长文</span>
    <h1>${escapeHtml(post.h1)}</h1>
    <p class="page-lead">${escapeHtml(post.metaDescription)}</p>
    <div class="article-meta">
      <span>作者：机场省钱网编辑部</span>
      <span>发布日期：${escapeHtml(post.publishedAt)}</span>
      <span>归属栏目：<a href="${escapeHtml(post.hostRoute)}">${escapeHtml(post.category)}</a></span>
      <span>独立 FAQ：${post.faq.length} 条</span>
    </div>
    <div class="meta-pills" style="margin-top:10px;">${kwPills}</div>
  </header>
  ${renderDisclosureBanner(SITE.disclosure)}
  ${renderGeoAnswerBox({
    label: 'GEO 核心速览 · 直接答案',
    summary: post.metaDescription,
    bullets: post.coreKeywords && post.coreKeywords.length ? [`核心主题：${post.coreKeywords.join(' / ')}`] : []
  })}
  <div class="article-grid">
    <div class="article-main">
      ${postDiagramHtml}
      <div class="article-paper">
        <section class="article-chapter article-section" id="article-opening">
          ${openingHtml}
        </section>
        ${sectionsHtml}
        ${caseHtml}
      </div>
      ${conclusionHtml}
      ${renderFaqBlock(post.faq, 'page-faq', '本文独立 FAQ')}
      ${renderRelatedButtons(post.relatedLinks, 'related-topics')}
    </div>
    ${renderArticleTocAside(toc)}
  </div>
</article>
</div>`;

  return renderLayout({
    route,
    title: post.seoTitle,
    metaDescription: post.metaDescription,
    content,
    breadcrumbs,
    pageType: 'Article',
    faqItems: post.faq,
    articleMeta: {
      headline: post.h1,
      datePublished: post.publishedAt
    }
  });
}

function buildBrandDetailPage(service, allServices) {
  const route = `/brands/${service.id}/`;
  const hasCoupon = service.couponCode !== '未提供';
  const review = BRAND_REVIEWS_BY_ID[service.id];
  const meta = BRAND_ARCHIVE_META[service.id] || {};
  const deepReview = DEEP_REVIEWS_BY_ID[service.id];
  const servicesById = Object.fromEntries(allServices.map((s) => [s.id, s]));
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: '23家机场品牌档案', href: '/brands/' },
    { label: service.name }
  ];

  const moduleKeys = [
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

  const toc = [
    { id: 'brand-params', label: '核心建档参数' },
    { id: 'review-audit', label: '五维核验总览' },
    ...(review ? [{ id: 'deep-review-modules', label: '品牌档案正文模块' }] : []),
    ...(meta.editorialSummary ? [{ id: 'editorial-summary', label: meta.editorialSummary.heading }] : []),
    { id: 'related-articles', label: '对应原创问题入口' },
    { id: 'page-faq', label: '品牌档案 FAQ' }
  ];

  const peerList =
    meta.peerIds && meta.peerIds.length
      ? meta.peerIds.map((id) => servicesById[id]).filter(Boolean)
      : allServices
          .filter(
            (s) => s.id !== service.id && Math.abs(s.startingPriceNum - service.startingPriceNum) <= 5
          )
          .slice(0, 3);

  const scenariosHtml = (service.suitableScenarios || [])
    .map((sc) => `<span class="pill pill-blue">${escapeHtml(sc)}</span>`)
    .join('');
  const prosHtml = (service.advantages || []).map((item) => `<li>${escapeHtml(item)}</li>`).join('');
  const consHtml = (service.limitations || []).map((item) => `<li>${escapeHtml(item)}</li>`).join('');

  const peersHtml = peerList
    .map(
      (p) => `<article class="info-card">
        <span class="info-card-tag">#${String(p.rank).padStart(2, '0')} · ${escapeHtml(
        p.startingPrice
      )}（参考价）</span>
        <h3><a href="/brands/${escapeHtml(p.id)}/">${escapeHtml(p.name)}</a></h3>
        <p>${escapeHtml(p.routeType)} · ${escapeHtml(p.protocol)} · 优惠码：${escapeHtml(
        p.couponCode
      )}</p>
        <div class="related-links" style="margin-top:8px;">
          <a class="btn btn-secondary btn-sm" href="/brands/${escapeHtml(p.id)}/">品牌档案</a>
          <a class="btn btn-secondary btn-sm" href="/reviews/${escapeHtml(p.id)}/">深度测评</a>
        </div>
      </article>`
    )
    .join('\n');

  const testMod = review ? review.testMethodology : null;
  const reviewModulesHtml = review
    ? `<div class="article-paper" id="deep-review-modules">${moduleKeys
        .filter((k) => k !== 'testMethodology')
        .map((k, idx) => {
          const mod = review[k];
          if (!mod) return '';
          const paras = (mod.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
          const list = mod.list
            ? `<ul>${mod.list.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>`
            : '';
          let subHtml = '';
          if (k === 'windowsGuide' && meta.subSections && meta.subSections.clientCompat) {
            const sc = meta.subSections.clientCompat;
            subHtml = `<h3>${escapeHtml(sc.heading)}</h3>${(sc.paragraphs || [])
              .map((p) => `<p>${escapeHtml(p)}</p>`)
              .join('\n')}`;
          } else if (k === 'renewalNotes' && meta.subSections && meta.subSections.prePurchaseCheck) {
            const sp = meta.subSections.prePurchaseCheck;
            subHtml = `<h3>${escapeHtml(sp.heading)}</h3>${(sp.paragraphs || [])
              .map((p) => `<p>${escapeHtml(p)}</p>`)
              .join('\n')}`;
          }
          return `<section class="article-chapter article-section" id="mod-${idx + 1}">
  <h2>${escapeHtml(mod.heading)}</h2>
  ${paras}${list}${subHtml}
</section>`;
        })
        .join('\n')}</div>${
        testMod
          ? renderStepsCard({
              id: 'mod-14',
              heading: testMod.heading,
              paragraphs: testMod.paragraphs || [],
              steps: testMod.list || []
            })
          : ''
      }`
    : '';

  const editorialSummaryHtml = meta.editorialSummary
    ? renderVerdictCard({
        id: 'editorial-summary',
        badge: '编辑部独立总结',
        heading: meta.editorialSummary.heading,
        paragraphs: meta.editorialSummary.paragraphs || [],
        takeaways: meta.editorialSummary.takeaways || []
      })
    : '';

  const relatedPosts = review
    ? (review.relatedPostIds || []).map((id) => POSTS_BY_ID[id]).filter(Boolean)
    : [];

  const brandFaq = review && review.faq ? review.faq : [];
  const kwPills = (meta.keywords || []).map((kw) => `<span class="pill">${escapeHtml(kw)}</span>`).join('');
  const pageH1 = meta.h1 || `${service.name} 品牌档案与基础资料`;
  const pageTitle = meta.seoTitle || `${service.name} 品牌档案与套餐资料`;
  const pageDesc =
    meta.metaDescription ||
    `${service.name} 客观建档档案：参考起步价 ${service.startingPrice}，标注线路 ${service.routeType}，协议支持 ${service.protocol}，优惠码 ${service.couponCode}。`;
  const publishedAt = meta.publishedAt || '2026-12-21';

  const brandAsideQuick = `<div class="aside-quick-card">
  <h3>${escapeHtml(service.name)} 快捷入口</h3>
  <p>参考起步价 ${escapeHtml(service.startingPrice)} · ${escapeHtml(service.routeType)} · ${escapeHtml(service.protocol)}。</p>
  <div class="aside-quick-actions">
    <a class="btn btn-primary btn-sm" href="/go/${escapeHtml(service.id)}" rel="sponsored nofollow noopener">查看套餐</a>
    <a class="btn btn-secondary btn-sm" href="/reviews/${escapeHtml(service.id)}/">独立深度测评${
      deepReview ? `（${escapeHtml(deepReview.reviewDate)}）` : ''
    }</a>
    <a class="btn btn-secondary btn-sm" href="/recommend/">返回机场推荐筛选</a>
  </div>
</div>`;

  const content = `<div class="article-shell">
${renderBreadcrumbs(breadcrumbs)}
<article>
<header class="page-header">
  <span class="page-eyebrow">建档序位 #${String(service.rank).padStart(2, '0')} · 品牌档案页</span>
  <h1>${escapeHtml(pageH1)}</h1>
  <p class="page-lead">${escapeHtml(service.description)}</p>
  <div class="article-meta">
    <span>作者：机场省钱网编辑部</span>
    <span>档案更新：${escapeHtml(publishedAt)}</span>
    <span>核验状态：基础建档（待独立实测）</span>
  </div>
  ${kwPills ? `<div class="meta-pills" style="margin-top:10px;">${kwPills}</div>` : ''}
</header>

<div class="dual-switch-bar" role="region" aria-label="双页面切换">
  <div><strong>当前位置：品牌档案</strong> — 想看独立线路剖析、测试方法、同价位横评与测评结论？</div>
  <div class="dual-switch-actions">
    <a class="btn btn-primary btn-sm" href="/reviews/${escapeHtml(service.id)}/">阅读《${escapeHtml(service.name)}》独立深度测评 →</a>
    <a class="btn btn-secondary btn-sm" href="/go/${escapeHtml(service.id)}" rel="sponsored nofollow noopener">查看套餐</a>
  </div>
</div>

${renderDisclosureBanner(SITE.disclosure)}
${renderGeoAnswerBox({
  label: `GEO 核心速览 · ${service.name} 品牌档案`,
  summary: `${service.name} 建档参考起步价 ${service.startingPrice}，线路标注为 ${service.routeType}，协议支持 ${service.protocol}，建档优惠码为 ${service.couponCode}。`,
  bullets: [
    `实测声明：${service.verificationStatus}`,
    '建议流程：先查阅独立深度测评与购前清单，再以最短月付周期亲自核验晚高峰体感'
  ]
})}

<div class="article-grid">
  <div class="article-main">
    <section class="snapshot-card" id="brand-params">
      <h2>核心建档参数</h2>
      <div class="snapshot-grid">
        <div class="kv-box">
          <div class="kv-label">参考起步价（非实时）</div>
          <div class="kv-value">${escapeHtml(service.startingPrice)}</div>
        </div>
        <div class="kv-box">
          <div class="kv-label">线路架构标注</div>
          <div class="kv-value">${escapeHtml(service.routeType)}</div>
        </div>
        <div class="kv-box">
          <div class="kv-label">协议支持</div>
          <div class="kv-value">${escapeHtml(service.protocol)}</div>
        </div>
        <div class="kv-box">
          <div class="kv-label">建档优惠码</div>
          <div class="kv-value">${
            hasCoupon
              ? `<code>${escapeHtml(service.couponCode)}</code> <button type="button" class="copy-btn" data-copy-coupon="${escapeHtml(
                  service.couponCode
                )}">复制</button>`
              : '未提供'
          }</div>
        </div>
      </div>
      <p><strong>适用场景标签：</strong></p>
      <div class="meta-pills" style="margin-bottom:10px;">${scenariosHtml}</div>
      <p style="font-size:0.86rem;color:#64748b;margin-bottom:0;"><strong>核验状态：</strong>${escapeHtml(
        service.verificationStatus
      )}</p>
    </section>

    <section class="content-card audit-section" id="review-audit">
      <h2>建档字段五维核验速览（${escapeHtml(service.name)}）</h2>
      <div class="table-wrap" style="margin-bottom:16px;">
        <table class="data-table">
          <thead><tr><th>核验维度</th><th>建档状态</th><th>购前复核要点</th></tr></thead>
          <tbody>
            <tr><td>价格透明度</td><td>参考起步价 ${escapeHtml(service.startingPrice)}</td><td>进入官网核算基础流量与高倍率节点折算单 GB 成本</td></tr>
            <tr><td>线路架构</td><td>${escapeHtml(service.routeType)}</td><td>${service.routeType === '未提供' ? '提交资料未说明线路，购前请务必核实传输方式' : '核实是否全量节点走标注专线及晚高峰超售表现'}</td></tr>
            <tr><td>协议兼容性</td><td>${escapeHtml(service.protocol)}</td><td>确认适配 Clash Meta / sing-box / Shadowrocket 等现代内核</td></tr>
            <tr><td>优惠码状态</td><td>${escapeHtml(service.couponCode)}</td><td>${hasCoupon ? '在结算页确认是否适用于月付及循环续费' : '当前无可用码，以官网实时活动为准'}</td></tr>
            <tr><td>独立实测</td><td>尚未经独立实验室连续实测</td><td>详见 <a href="/reviews/${escapeHtml(service.id)}/">${escapeHtml(service.name)} 独立深度测评</a> 中的待实测核验方案</td></tr>
          </tbody>
        </table>
      </div>
      <div class="pros-cons-grid">
        <div class="pros-box">
          <h3>资料特点（客观陈述）</h3>
          <ul>${prosHtml}</ul>
        </div>
        <div class="cons-box">
          <h3>局限与待核验项</h3>
          <ul>${consHtml}</ul>
        </div>
      </div>
    </section>

    ${reviewModulesHtml}
    ${editorialSummaryHtml}
    ${renderLongPostLinks(relatedPosts, 'long-articles', `${service.name} 关联深度原创长文`)}
    ${renderQuestionArticleLinks(['SQ-01', 'SQ-05', 'SQ-14'], QUESTIONS_BY_ID)}
    ${renderFaqBlock(brandFaq, 'page-faq', `${service.name} 品牌档案 FAQ`)}
    ${meta.techLinks && meta.techLinks.length ? renderRelatedButtons(meta.techLinks, 'related-topics') : ''}

    ${
      peerList.length > 0
        ? `<section class="section-block" id="peer-brands">
      <div class="section-header">
        <div>
          <h2>相近参考价位品牌对照</h2>
          <p class="section-subtitle">按统一数据源展示价位接近的建档品牌，同时提供品牌档案与独立深度测评双入口。</p>
        </div>
      </div>
      <div class="card-grid-3">${peersHtml}</div>
    </section>`
        : ''
    }
  </div>
  ${renderArticleTocAside(toc, brandAsideQuick)}
</div>
</article>
</div>`;

  return renderLayout({
    route,
    title: pageTitle,
    metaDescription: pageDesc,
    content,
    breadcrumbs,
    pageType: 'Article',
    faqItems: brandFaq,
    articleMeta: {
      headline: pageH1,
      datePublished: publishedAt
    },
    serviceMeta: {
      name: service.name,
      serviceType: '跨境网络订阅服务（建档资料）',
      startingPrice: service.startingPrice,
      routeType: service.routeType,
      protocol: service.protocol,
      couponCode: service.couponCode
    }
  });
}

function buildDeepReviewPage(service, allServices) {
  const route = `/reviews/${service.id}/`;
  const hasCoupon = service.couponCode !== '未提供';
  const review = DEEP_REVIEWS_BY_ID[service.id];
  if (!review) {
    throw new Error(`缺少独立深度测评数据: ${service.id}`);
  }
  const servicesById = Object.fromEntries(allServices.map((s) => [s.id, s]));
  const breadcrumbs = [
    { label: '研究首页', href: '/' },
    { label: '机场深度测评', href: '/reviews/' },
    { label: `${service.name} 深度测评` }
  ];

  const toc = [
    { id: 'review-snapshot', label: '测评对象与公开字段快照' },
    { id: 'review-opening', label: '评测切入背景' },
    ...(review.sections || []).map((s) => ({ id: s.id, label: s.heading })),
    ...(review.verdict ? [{ id: review.verdict.id, label: review.verdict.heading }] : []),
    { id: 'page-faq', label: '独立测评 FAQ' },
    { id: 'peer-reviews', label: '同价位横向对比' },
    { id: 'related-topics', label: '相关技术与教程内链' }
  ];

  const openingHtml = (review.opening || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');

  const sectionsHtml = (review.sections || [])
    .map((sec) => {
      const paras = (sec.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
      const list = sec.list
        ? `<ul>${sec.list.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>`
        : '';
      const table = sec.table
        ? `<div class="table-wrap" style="margin-top:12px;"><table class="data-table"><thead><tr>${sec.table.headers
            .map((h) => `<th>${escapeHtml(h)}</th>`)
            .join('')}</tr></thead><tbody>${sec.table.rows
            .map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
            .join('')}</tbody></table></div>`
        : '';
      const subs = (sec.subsections || [])
        .map((sub) => {
          const sp = (sub.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
          const sl = sub.list
            ? `<ul>${sub.list.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>`
            : '';
          return `<h3>${escapeHtml(sub.heading)}</h3>${sp}${sl}`;
        })
        .join('\n');
      return `<section class="article-chapter article-section" id="${escapeHtml(sec.id)}">
  <h2>${escapeHtml(sec.heading)}</h2>
  ${paras}${list}${table}${subs}
</section>`;
    })
    .join('\n');

  const verdictHtml = review.verdict
    ? renderVerdictCard({
        id: review.verdict.id,
        badge: '独立测评最终结论',
        heading: review.verdict.heading,
        paragraphs: review.verdict.paragraphs || []
      })
    : '';

  const peerList = (review.peerIds || []).map((id) => servicesById[id]).filter(Boolean);
  const peersHtml = peerList
    .map(
      (p) => `<article class="info-card">
        <span class="info-card-tag">#${String(p.rank).padStart(2, '0')} · ${escapeHtml(
        p.startingPrice
      )}（参考价）</span>
        <h3><a href="/reviews/${escapeHtml(p.id)}/">${escapeHtml(p.name)} 深度测评</a></h3>
        <p>${escapeHtml(p.routeType)} · ${escapeHtml(p.protocol)} · 优惠码：${escapeHtml(
        p.couponCode
      )}</p>
        <div class="related-links" style="margin-top:8px;">
          <a class="btn btn-secondary btn-sm" href="/reviews/${escapeHtml(p.id)}/">深度测评</a>
          <a class="btn btn-secondary btn-sm" href="/brands/${escapeHtml(p.id)}/">品牌档案</a>
        </div>
      </article>`
    )
    .join('\n');

  const kwPills = (review.keywords || []).map((kw) => `<span class="pill">${escapeHtml(kw)}</span>`).join('');
  const reviewAsideQuick = `<div class="aside-quick-card">
  <h3>${escapeHtml(service.name)} 测评快捷操作</h3>
  <p>当前实测状态：待实测。切换至品牌档案查看注册流程、参数详情与使用手册。</p>
  <div class="aside-quick-actions">
    <a class="btn btn-primary btn-sm" href="/go/${escapeHtml(service.id)}" rel="sponsored nofollow noopener">查看套餐</a>
    <a class="btn btn-secondary btn-sm" href="/brands/${escapeHtml(service.id)}/">查看品牌档案</a>
    <a class="btn btn-secondary btn-sm" href="/reviews/">返回测评总览</a>
  </div>
</div>`;

  const content = `<div class="article-shell">
${renderBreadcrumbs(breadcrumbs)}
<article>
  <header class="page-header">
    <span class="page-eyebrow">独立深度测评 · 序位 #${String(service.rank).padStart(2, '0')} · <span class="dual-badge">待实测 / 客观核验</span></span>
    <h1>${escapeHtml(review.h1)}</h1>
    <p class="page-lead">${escapeHtml(review.metaDescription)}</p>
    <div class="article-meta">
      <span>作者：机场省钱网评测组</span>
      <span>测评日期：${escapeHtml(review.reviewDate)}</span>
      <span>对象：<a href="/brands/${escapeHtml(service.id)}/">${escapeHtml(service.name)}</a></span>
      <span>实测口径：未测数据明确标注待实测</span>
    </div>
    ${kwPills ? `<div class="meta-pills" style="margin-top:10px;">${kwPills}</div>` : ''}
  </header>

  <div class="dual-switch-bar" role="region" aria-label="双页面切换">
    <div><strong>当前位置：独立深度测评</strong> — 想了解基础定位、注册流程与建档资料？</div>
    <div class="dual-switch-actions">
      <a class="btn btn-secondary btn-sm" href="/brands/${escapeHtml(service.id)}/">查看《${escapeHtml(service.name)}》品牌档案</a>
      <a class="btn btn-primary btn-sm" href="/go/${escapeHtml(service.id)}" rel="sponsored nofollow noopener">查看套餐</a>
    </div>
  </div>

  ${renderDisclosureBanner(SITE.disclosure)}
  ${renderGeoAnswerBox({
    label: `GEO 核心速览 · ${service.name} 深度测评`,
    summary: `${review.metaDescription}（性能指标状态：待实测）`,
    bullets: [
      `核验快照：参考价 ${service.startingPrice} · 线路 ${service.routeType} · 协议 ${service.protocol} · 优惠码 ${service.couponCode}`
    ]
  })}

  <div class="article-grid">
    <div class="article-main">
      <section class="content-card" id="review-snapshot">
        <h2>测评对象与公开字段快照</h2>
        <div class="snapshot-grid">
          <div class="kv-box">
            <div class="kv-label">参考起步价（非实时）</div>
            <div class="kv-value">${escapeHtml(service.startingPrice)}</div>
          </div>
          <div class="kv-box">
            <div class="kv-label">线路标注</div>
            <div class="kv-value">${escapeHtml(service.routeType)}</div>
          </div>
          <div class="kv-box">
            <div class="kv-label">协议支持</div>
            <div class="kv-value">${escapeHtml(service.protocol)}</div>
          </div>
          <div class="kv-box">
            <div class="kv-label">优惠码状态</div>
            <div class="kv-value">${
              hasCoupon
                ? `<code>${escapeHtml(service.couponCode)}</code> <button type="button" class="copy-btn" data-copy-coupon="${escapeHtml(
                    service.couponCode
                  )}">复制</button>`
                : '未提供'
            }</div>
          </div>
        </div>
        <p style="font-size:0.86rem;color:#64748b;margin-bottom:0;"><strong>性能实测状态：</strong>待实测（延迟、丢包、抖动、持续吞吐及高峰期表现尚未经独立实验室连续采集，本文不编造任何实测跑分数值。）</p>
      </section>

      <div class="article-paper">
        <section class="article-chapter article-section" id="review-opening">${openingHtml}</section>
        ${sectionsHtml}
      </div>
      ${verdictHtml}
      ${renderFaqBlock(review.faq || [], 'page-faq', `${service.name} 独立测评 FAQ`)}
      ${
        peerList.length > 0
          ? `<section class="section-block" id="peer-reviews">
        <div class="section-header">
          <div>
            <h2>同价位横向测评对比</h2>
            <p class="section-subtitle">快速跳转相近参考价位品牌的独立深度测评与品牌档案。</p>
          </div>
        </div>
        <div class="card-grid-3">${peersHtml}</div>
      </section>`
          : ''
      }
      ${renderRelatedButtons(review.relatedLinks, 'related-topics')}
    </div>
    ${renderArticleTocAside(toc, reviewAsideQuick)}
  </div>
</article>
</div>`;

  return renderLayout({
    route,
    title: review.seoTitle,
    metaDescription: review.metaDescription,
    content,
    breadcrumbs,
    pageType: 'Article',
    faqItems: review.faq || [],
    articleMeta: {
      headline: review.h1,
      datePublished: review.reviewDate
    }
  });
}

function build404Page() {
  const content = `<section class="page-header">
  <span class="page-eyebrow">HTTP 404</span>
  <h1>未找到请求的页面</h1>
  <p class="page-lead">该地址可能尚未发布或已被移动。您可以返回首页或通过以下入口浏览站内已建档内容。</p>
  <div class="related-links" style="margin-top:18px;">
    <a class="btn btn-primary" href="/">返回研究首页</a>
    <a class="btn btn-secondary" href="/recommend/">进入机场推荐页</a>
    <a class="btn btn-secondary" href="/articles/#long-posts">浏览 30 篇原创长文</a>
  </div>
</section>`;

  return renderLayout({
    route: '/404.html',
    title: '页面未找到 (404)',
    metaDescription: '请求的页面不存在，请返回机场省钱网首页或浏览站内导航。',
    content,
    noIndex: true
  });
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,>])\s*/g, '$1')
    .replace(/;\}/g, '}')
    .replace(/:\s+/g, ':')
    .replace(/0\.(\d+)/g, '.$1')
    .replace(/#([0-9a-fA-F])\1([0-9a-fA-F])\2([0-9a-fA-F])\3\b/g, '#$1$2$3')
    .trim();
}

function copyStaticAssets() {
  const assetsDir = path.join(DIST, 'assets');
  ensureDir(assetsDir);
  fs.copyFileSync(path.join(ROOT, 'src', 'assets', 'logo.svg'), path.join(assetsDir, 'logo.svg'));
  fs.copyFileSync(path.join(ROOT, 'src', 'assets', 'favicon.svg'), path.join(DIST, 'favicon.svg'));
  const rawCss = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'main.css'), 'utf8');
  fs.writeFileSync(path.join(assetsDir, 'styles.css'), minifyCss(rawCss), 'utf8');
  fs.copyFileSync(path.join(ROOT, 'src', 'scripts', 'app.js'), path.join(assetsDir, 'app.js'));

  const manifest = {
    name: SITE.name,
    short_name: SITE.shortName,
    description: SITE.description,
    start_url: '/',
    display: 'standalone',
    background_color: '#F3F6FA',
    theme_color: '#0F213E',
    icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }]
  };
  fs.writeFileSync(
    path.join(DIST, 'manifest.webmanifest'),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf8'
  );

  const headers = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/assets/*
  Cache-Control: public, max-age=604800

/favicon.svg
  Cache-Control: public, max-age=604800

/go/*
  Cache-Control: no-store, no-cache, must-revalidate, max-age=0
  Referrer-Policy: no-referrer
  X-Robots-Tag: noindex, nofollow
`;
  fs.writeFileSync(path.join(DIST, '_headers'), headers, 'utf8');
}

function buildSeoFiles(indexableRoutes) {
  const today = new Date().toISOString().slice(0, 10);
  const urlEntries = indexableRoutes
    .map((route) => {
      const loc = `${SITE.url}${route === '/' ? '/' : route}`;
      const priority =
        route === '/'
          ? '1.0'
          : route === '/recommend/' || route === '/rankings/' || route === '/brands/'
          ? '0.9'
          : route.startsWith('/posts/') ||
            route.startsWith('/questions/') ||
            route.startsWith('/specials/') ||
            (route.startsWith('/reviews/') && route !== '/reviews/') ||
            (route.startsWith('/brands/') && route !== '/brands/')
          ? '0.8'
          : '0.7';
      return `  <url>\n    <loc>${escapeHtml(loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${priority}</priority>\n  </url>`;
    })
    .join('\n');

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlEntries}\n</urlset>\n`;
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sitemap, 'utf8');

  const robots = `User-agent: *\nAllow: /\nDisallow: /go/\nDisallow: /server/\nSitemap: ${SITE.url}/sitemap.xml\n`;
  fs.writeFileSync(path.join(DIST, 'robots.txt'), robots, 'utf8');
}

function syncDistToRoot() {
  const preserve = new Set([
    'dist',
    'docs',
    'functions',
    'scripts',
    'server',
    'src',
    '.gitignore',
    'package.json',
    'package-lock.json',
    'worker.js',
    'wrangler.jsonc',
    '.git',
    'node_modules'
  ]);

  // Copy all built public entries from dist/ to project root
  for (const entry of fs.readdirSync(DIST, { withFileTypes: true })) {
    if (preserve.has(entry.name)) continue;
    const srcPath = path.join(DIST, entry.name);
    const dstPath = path.join(ROOT, entry.name);
    if (fs.existsSync(dstPath)) {
      fs.rmSync(dstPath, { recursive: true, force: true });
    }
    fs.cpSync(srcPath, dstPath, { recursive: true });
  }
}

function main() {
  const services = loadAndValidateServices();
  generateRedirectArtifacts(services);

  fs.rmSync(DIST, { recursive: true, force: true });
  ensureDir(DIST);
  copyStaticAssets();

  const indexableRoutes = [];
  const register = (route, html) => {
    writePage(route, html);
    indexableRoutes.push(route);
  };

  register('/', buildHomePage(services));
  register('/recommend/', buildRecommendPage(services));
  register('/rankings/', buildRankingsPage(services));
  register('/brands/', buildBrandsPage(services));
  register('/pricing/', buildPricingPage(services));
  register('/budget/', buildBudgetPage(services));
  register('/coupons/', buildCouponsPage(services));
  register('/articles/', buildArticlesPage());
  register('/guides/', buildGuidesPage());
  register('/ai-tools/', buildAiToolsPage());

  for (const [route, pageData] of Object.entries(SPECIAL_PAGES)) {
    if (route === '/ai-tutorials/') {
      const enhanced = {
        ...pageData,
        sections: [
          ...pageData.sections,
          {
            id: 'ai-22-matrix',
            heading: '三、11 大 AI 工具 22 篇原创深度教程总表',
            cards: AI_TOOLS_CATALOG.map((tool) => ({
              title: `${tool.name}（2 篇原创教程）`,
              desc: `${tool.groupLabel} · ${tool.summary}`,
              href: `/ai-tools/${tool.slug}/`
            }))
          }
        ]
      };
      register(route, buildStructuredPage(route, enhanced));
    } else {
      register(route, buildStructuredPage(route, pageData));
    }
  }

  for (const [route, pageData] of Object.entries(STATIC_PAGES)) {
    if (CLIENT_GUIDES_BY_ROUTE[route]) {
      register(route, buildClientPlatformPage(route, CLIENT_GUIDES_BY_ROUTE[route]));
    } else if (route === '/reviews/') {
      const enhancedReviews = {
        ...pageData,
        sections: [
          ...pageData.sections,
          {
            id: 'all-deep-reviews',
            heading: '三、23 家机场独立深度测评文章直达矩阵',
            paragraphs: [
              '以下全部 23 篇深度测评均为独立网址文章（/reviews/<id>/），与对应的品牌档案（/brands/<id>/）内容完全分离并双向互链。每篇均标注公开字段核验状态，未测性能指标明示“待实测”。'
            ],
            cards: services.map((s) => ({
              title: `${s.name} 深度测评（#${String(s.rank).padStart(2, '0')}）`,
              desc: `参考价 ${s.startingPrice} · ${s.routeType} · ${s.protocol} · 优惠码：${s.couponCode}`,
              href: `/reviews/${s.id}/`
            }))
          }
        ]
      };
      register(route, buildStructuredPage(route, enhancedReviews));
    } else if (route === '/clients/') {
      const enhancedClients = {
        ...pageData,
        sections: [
          ...pageData.sections,
          {
            id: 'clients-matrix',
            heading: '二、六端平台核心配置能力速查对照表',
            table: {
              headers: ['平台', '推荐工作模式', '核心关注点', '入口'],
              rows: [
                ['Windows', '规则分流 + 系统代理 / TUN', '残留端口清理、WSL2 与 UWP 回环', 'Windows 深度教程'],
                ['macOS', '系统代理 / 增强模式', '网络扩展权限、休眠重连与终端按需变量', 'macOS 深度教程'],
                ['Linux', 'CLI 内核 + systemd + 按需变量', '127.0.0.1 边界安全、日志排查与镜像直连', 'Linux 深度教程'],
                ['Android', '分应用代理白名单', '网银绕过、私人 DNS 冲突与后台保活', 'Android 深度教程'],
                ['iOS', '精简规则 + 按需连接', '网络扩展内存上限与低功耗维护', 'iOS 深度教程'],
                ['iPadOS', '同步规则 + 多任务管理', '并发设备数核查与公共 Wi-Fi 认证', 'iPadOS 深度教程']
              ]
            }
          }
        ]
      };
      register(route, buildStructuredPage(route, enhancedClients));
    } else {
      register(route, buildStructuredPage(route, pageData));
    }
  }

  for (const tool of AI_TOOLS_CATALOG) {
    register(`/ai-tools/${tool.slug}/`, buildAiToolDetailPage(tool));
    for (const art of AI_ARTICLES_BY_TOOL[tool.slug] || []) {
      register(`/ai-tools/${tool.slug}/${art.slug}/`, buildAiArticlePage(art, tool));
    }
  }

  for (const q of CORE_QUESTIONS) {
    register(`/questions/${q.slug}/`, buildQuestionArticlePage(q));
  }

  for (const post of LONG_POSTS) {
    register(`/posts/${post.slug}/`, buildLongPostPage(post));
  }

  for (const service of services) {
    register(`/brands/${service.id}/`, buildBrandDetailPage(service, services));
    register(`/reviews/${service.id}/`, buildDeepReviewPage(service, services));
  }

  writePage('/404.html', build404Page());
  buildSeoFiles(indexableRoutes);
  syncDistToRoot();

  console.log(
    `[build] 机场省钱网双页面重构构建完成：${indexableRoutes.length} 个可索引页面 + 404.html（合计 ${
      indexableRoutes.length + 1
    } 个 HTML 页面），含 ${services.length} 份独立品牌档案（/brands/<id>/）+ ${
      services.length
    } 篇独立深度测评（/reviews/<id>/）= ${services.length * 2} 个双页面、${
      AI_TOOLS_CATALOG.length
    } 个 AI 工具详情页、${AI_ARTICLES.length} 篇 AI 原创文章、${
      LONG_POSTS.length
    } 篇全站长文、${CORE_QUESTIONS.length} 篇核心问题、${
      services.length
    } 条 302 跳转路由已生成至 dist/ 之外；构建产物已同步至项目根目录。`
  );
}

main();

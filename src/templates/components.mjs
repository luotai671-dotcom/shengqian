export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderDisclosureBanner(disclosure) {
  return `<div class="disclosure-banner" role="note"><strong>透明声明：</strong>${escapeHtml(
    disclosure.replace(/^推广与数据披露：/, '')
  )}</div>`;
}

export function renderBreadcrumbs(items) {
  if (!items || !items.length) return '';
  const parts = items.map((item, idx) => {
    const isLast = idx === items.length - 1;
    if (isLast || !item.href) {
      return `<span aria-current="page">${escapeHtml(item.label)}</span>`;
    }
    return `<a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`;
  });
  return `<nav class="breadcrumb" aria-label="面包屑导航">${parts.join(
    '<span aria-hidden="true">/</span>'
  )}</nav>`;
}

export function renderPageToc(items, title = '本页内容目录') {
  if (!items || !items.length) return '';
  const links = items
    .map(
      (item, idx) =>
        `<li><a href="#${escapeHtml(item.id)}"><span class="toc-idx">${String(idx + 1).padStart(
          2,
          '0'
        )}</span><span>${escapeHtml(item.label)}</span></a></li>`
    )
    .join('');
  return `<nav class="page-toc" aria-label="${escapeHtml(title)}">
  <details class="toc-drawer" open>
    <summary class="page-toc-title">${escapeHtml(title)}<span class="toc-count">${
    items.length
  } 节</span></summary>
    <ul class="page-toc-list">${links}</ul>
  </details>
</nav>`;
}

export function renderArticleTocAside(tocItems, extraHtml = '', title = '本页内容目录') {
  return `<aside class="article-aside" aria-label="文章目录与快捷操作">
  <div class="article-aside-inner">
    ${renderPageToc(tocItems, title)}
    ${extraHtml || ''}
  </div>
</aside>`;
}

export function renderGeoAnswerBox({ label = 'GEO 核心速览 · 直接答案', summary = '', bullets = [] } = {}) {
  if (!summary && (!bullets || !bullets.length)) return '';
  const listHtml =
    bullets && bullets.length
      ? `<ul class="geo-answer-list">${bullets
          .map((b) => `<li>${escapeHtml(b)}</li>`)
          .join('')}</ul>`
      : '';
  return `<section class="geo-answer-box" aria-label="核心结论速览">
  <div class="geo-answer-label">${escapeHtml(label)}</div>
  ${summary ? `<p class="geo-answer-summary">${escapeHtml(summary)}</p>` : ''}
  ${listHtml}
</section>`;
}

export function renderStepsCard({ id = 'steps-guide', heading = '', paragraphs = [], steps = [] } = {}) {
  const parasHtml = (paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
  const stepsHtml = (steps || [])
    .map(
      (item, idx) => `<li class="step-item"><span class="step-num">${String(idx + 1).padStart(
        2,
        '0'
      )}</span><div class="step-body">${escapeHtml(item)}</div></li>`
    )
    .join('\n');
  return `<section class="steps-card article-section" id="${escapeHtml(id)}">
  <h2>${escapeHtml(heading)}</h2>
  ${parasHtml}
  ${stepsHtml ? `<ol class="step-list">${stepsHtml}</ol>` : ''}
</section>`;
}

export function renderVerdictCard({
  id = 'editorial-summary',
  badge = '编辑部独立结论',
  heading = '',
  paragraphs = [],
  takeaways = []
} = {}) {
  const parasHtml = (paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
  const takeawaysHtml =
    takeaways && takeaways.length
      ? `<div class="verdict-takeaways"><h3>核心核验要点</h3><ul>${takeaways
          .map((t) => `<li>${escapeHtml(t)}</li>`)
          .join('')}</ul></div>`
      : '';
  return `<section class="verdict-card article-section" id="${escapeHtml(id)}">
  <span class="verdict-badge">${escapeHtml(badge)}</span>
  <h2>${escapeHtml(heading)}</h2>
  ${parasHtml}
  ${takeawaysHtml}
</section>`;
}

export function renderFaqBlock(faqItems, id = 'page-faq', heading = '常见问题 FAQ') {
  if (!faqItems || !faqItems.length) return '';
  const itemsHtml = faqItems
    .map(
      (f, idx) => `<details class="faq-acc"${idx === 0 ? ' open' : ''}>
  <summary class="faq-acc-summary">
    <h3 class="faq-q">${escapeHtml(f.q)}</h3>
    <span class="faq-acc-icon" aria-hidden="true"></span>
  </summary>
  <div class="faq-acc-body">
    <p class="faq-a">${escapeHtml(f.a)}</p>
  </div>
</details>`
    )
    .join('\n');
  return `<section class="faq-section" id="${escapeHtml(id)}">
  <h2>${escapeHtml(heading)}</h2>
  <div class="faq-list">${itemsHtml}</div>
</section>`;
}

export function renderQuestionArticleLinks(articleIds, questionsById, id = 'related-articles', heading = '对应原创文章入口') {
  if (!articleIds || !articleIds.length) return '';
  const valid = articleIds.map((qid) => questionsById[qid]).filter(Boolean);
  if (!valid.length) return '';
  const cards = valid
    .map(
      (q) => `<a class="info-card" href="/questions/${escapeHtml(q.slug)}/">
  <span class="info-card-tag">${escapeHtml(q.id)} · ${escapeHtml(q.category)}</span>
  <h3>${escapeHtml(q.title)}</h3>
  <p>${escapeHtml(q.summary)}</p>
</a>`
    )
    .join('\n');
  return `<section class="section-block" id="${escapeHtml(id)}">
  <div class="section-header">
    <div>
      <h2>${escapeHtml(heading)}</h2>
      <p class="section-subtitle">点击直达独立原创研究文章，阅读背景拆解、操作流程、边界提醒与独立 FAQ。</p>
    </div>
    <a class="btn btn-secondary btn-sm" href="/articles/">查看全部文章</a>
  </div>
  <div class="card-grid-${valid.length >= 3 ? '3' : '2'}">${cards}</div>
</section>`;
}

export function renderLongPostLinks(posts, id = 'long-articles', heading = '相关深度原创长文') {
  if (!posts || !posts.length) return '';
  const cards = posts
    .map(
      (p) => `<a class="info-card" href="/posts/${escapeHtml(p.slug)}/">
  <span class="info-card-tag">${escapeHtml(p.id)} · ${escapeHtml(p.category)}</span>
  <h3>${escapeHtml(p.h1)}</h3>
  <p>${escapeHtml(p.metaDescription)}</p>
</a>`
    )
    .join('\n');
  return `<section class="section-block" id="${escapeHtml(id)}">
  <div class="section-header">
    <div>
      <h2>${escapeHtml(heading)}</h2>
      <p class="section-subtitle">每篇均为 ≥1500 纯中文字独立原创长文，含目录、案例、分析与独立 FAQ。</p>
    </div>
    <a class="btn btn-secondary btn-sm" href="/articles/#long-posts">浏览 30 篇长文</a>
  </div>
  <div class="card-grid-${posts.length >= 3 ? '3' : '2'}">${cards}</div>
</section>`;
}

export function renderServiceCard(service) {
  const hasCoupon = service.couponCode && service.couponCode !== '未提供';
  const advText = service.advantages && service.advantages[0] ? service.advantages[0] : '';
  const limText = service.limitations && service.limitations[0] ? service.limitations[0] : '';

  return `<article class="service-card" data-service-card data-id="${escapeHtml(
    service.id
  )}" data-rank="${service.rank}" data-price="${service.startingPriceNum}" data-route="${escapeHtml(
    service.routeType
  )}" data-has-coupon="${hasCoupon ? 'true' : 'false'}">
  <div class="service-card-top">
    <div class="service-name-wrap">
      <span class="service-index" title="建档序位 ${service.rank}">#${String(
    service.rank
  ).padStart(2, '0')}</span>
      <h3 class="service-title"><a href="/brands/${escapeHtml(service.id)}/">${escapeHtml(
    service.name
  )}</a></h3>
    </div>
    <div>
      <span class="price-badge">${escapeHtml(service.startingPrice)}</span>
      <span class="price-sub">参考起步价</span>
    </div>
  </div>
  <div class="meta-pills">
    <span class="pill pill-blue">${escapeHtml(service.routeType)}</span>
    <span class="pill">${escapeHtml(service.protocol)}</span>
  </div>
  <p class="service-desc">${escapeHtml(service.description)}</p>
  <div class="coupon-row">
    <div>
      <span class="coupon-label">优惠码：</span>
      <span class="coupon-code">${escapeHtml(service.couponCode)}</span>
    </div>
    ${
      hasCoupon
        ? `<button type="button" class="copy-btn" data-copy-coupon="${escapeHtml(
            service.couponCode
          )}">复制</button>`
        : `<span class="coupon-label">无可用码</span>`
    }
  </div>
  <ul class="service-bullets">
    <li><strong>资料特点：</strong>${escapeHtml(advText)}</li>
    <li><strong>待核验项：</strong>${escapeHtml(limText)}</li>
  </ul>
  <p class="service-status">${escapeHtml(service.verificationStatus)}</p>
  <div class="service-actions-3">
    <a class="btn btn-secondary btn-sm" href="/brands/${escapeHtml(service.id)}/">品牌档案</a>
    <a class="btn btn-secondary btn-sm" href="/reviews/${escapeHtml(service.id)}/">深度测评</a>
    <a class="btn btn-primary btn-sm" href="/go/${escapeHtml(
      service.id
    )}" rel="sponsored nofollow noopener">查看套餐</a>
  </div>
</article>`;
}

export function renderHomeServiceCard(service) {
  const hasCoupon = service.couponCode && service.couponCode !== '未提供';
  const isFeatured = Boolean(service.featured);

  return `<article class="service-card home-compact-card${
    isFeatured ? ' is-featured' : ''
  }" data-service-card data-id="${escapeHtml(service.id)}" data-rank="${
    service.rank
  }" data-price="${service.startingPriceNum}" data-route="${escapeHtml(
    service.routeType
  )}" data-has-coupon="${hasCoupon ? 'true' : 'false'}">
  <div class="service-card-top" style="margin-bottom:8px;">
    <div class="service-name-wrap">
      <span class="service-index" title="建档序位 ${service.rank}">#${String(
    service.rank
  ).padStart(2, '0')}</span>
      <h3 class="service-title" style="font-size:0.98rem;"><a href="/brands/${escapeHtml(
    service.id
  )}/">${escapeHtml(service.name)}</a>${
    isFeatured ? '<span class="featured-badge">重点建档</span>' : ''
  }</h3>
    </div>
    <div>
      <span class="price-badge" style="font-size:0.78rem;padding:2px 7px;">${escapeHtml(
        service.startingPrice
      )}</span>
      <span class="price-sub">参考价</span>
    </div>
  </div>
  <div class="meta-pills" style="margin-bottom:8px;">
    <span class="pill pill-blue">${escapeHtml(service.routeType)}</span>
    <span class="pill">${escapeHtml(service.protocol)}</span>
  </div>
  <p class="home-card-desc">${escapeHtml(service.description)}</p>
  <div class="coupon-row" style="padding:5px 8px;margin-bottom:10px;font-size:0.76rem;">
    <div>
      <span class="coupon-label">码：</span>
      <span class="coupon-code">${escapeHtml(service.couponCode)}</span>
    </div>
    ${
      hasCoupon
        ? `<button type="button" class="copy-btn" data-copy-coupon="${escapeHtml(
            service.couponCode
          )}">复制</button>`
        : `<span class="coupon-label">无可用码</span>`
    }
  </div>
  <div class="service-actions-3">
    <a class="btn btn-secondary btn-sm" href="/brands/${escapeHtml(service.id)}/">品牌档案</a>
    <a class="btn btn-secondary btn-sm" href="/reviews/${escapeHtml(service.id)}/">深度测评</a>
    <a class="btn btn-primary btn-sm" href="/go/${escapeHtml(
      service.id
    )}" rel="sponsored nofollow noopener">查看套餐</a>
  </div>
</article>`;
}

export function renderRecommendCard(service) {
  const hasCoupon = service.couponCode && service.couponCode !== '未提供';
  const searchBlob = [
    service.name,
    service.id,
    service.startingPrice,
    service.routeType,
    service.protocol,
    service.couponCode,
    service.description,
    ...(service.suitableScenarios || [])
  ]
    .join(' ')
    .toLowerCase();

  return `<article class="service-card" data-recommend-card data-id="${escapeHtml(
    service.id
  )}" data-rank="${service.rank}" data-price="${service.startingPriceNum}" data-route="${escapeHtml(
    service.routeType
  )}" data-has-coupon="${hasCoupon ? 'true' : 'false'}" data-search="${escapeHtml(searchBlob)}">
  <div class="service-card-top">
    <div class="service-name-wrap">
      <span class="service-index" title="建档序号 ${service.rank}">#${String(
    service.rank
  ).padStart(2, '0')}</span>
      <h3 class="service-title"><a href="/brands/${escapeHtml(service.id)}/">${escapeHtml(
    service.name
  )}</a></h3>
    </div>
    <div>
      <span class="price-badge">${escapeHtml(service.startingPrice)}</span>
      <span class="price-sub">参考起步价</span>
    </div>
  </div>
  <div class="meta-pills">
    <span class="pill pill-blue">${escapeHtml(service.routeType)}</span>
    <span class="pill">${escapeHtml(service.protocol)}</span>
  </div>
  <p class="service-desc">${escapeHtml(service.description)}</p>
  <div class="coupon-row">
    <div>
      <span class="coupon-label">优惠码：</span>
      <span class="coupon-code">${escapeHtml(service.couponCode)}</span>
    </div>
    ${
      hasCoupon
        ? `<button type="button" class="copy-btn" data-copy-coupon="${escapeHtml(
            service.couponCode
          )}">复制</button>`
        : `<span class="coupon-label">无可用码</span>`
    }
  </div>
  <p class="service-status">${escapeHtml(service.verificationStatus)}</p>
  <div class="service-actions-3">
    <a class="btn btn-secondary btn-sm" href="/brands/${escapeHtml(service.id)}/">品牌档案</a>
    <a class="btn btn-secondary btn-sm" href="/reviews/${escapeHtml(service.id)}/">深度测评</a>
    <a class="btn btn-primary btn-sm" href="/go/${escapeHtml(
      service.id
    )}" rel="sponsored nofollow noopener">查看套餐</a>
  </div>
</article>`;
}

export function renderComparisonTable(services) {
  const rows = services
    .map((s) => {
      const hasCoupon = s.couponCode && s.couponCode !== '未提供';
      return `<tr>
  <td><strong>#${String(s.rank).padStart(2, '0')}</strong></td>
  <td><a href="/brands/${escapeHtml(s.id)}/"><strong>${escapeHtml(s.name)}</strong></a></td>
  <td>${escapeHtml(s.startingPrice)}<br><small style="color:#64748b">参考价</small></td>
  <td>${escapeHtml(s.routeType)}</td>
  <td>${escapeHtml(s.protocol)}</td>
  <td>${
    hasCoupon
      ? `<code>${escapeHtml(s.couponCode)}</code>`
      : `<span style="color:#64748b">未提供</span>`
  }</td>
  <td><a class="btn btn-secondary btn-sm" href="/brands/${escapeHtml(
    s.id
  )}/">档案</a> <a class="btn btn-secondary btn-sm" href="/reviews/${escapeHtml(
    s.id
  )}/">测评</a> <a class="btn btn-primary btn-sm" href="/go/${escapeHtml(
        s.id
      )}" rel="sponsored nofollow noopener">查看套餐</a></td>
</tr>`;
    })
    .join('\n');

  return `<div class="table-wrap">
  <table class="data-table">
    <thead>
      <tr>
        <th>序位</th>
        <th>品牌名称</th>
        <th>参考起步价</th>
        <th>线路架构标注</th>
        <th>协议支持</th>
        <th>优惠码</th>
        <th>操作入口</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>
</div>`;
}

export function renderFilterBar(totalCount) {
  return `<div class="filter-bar" aria-label="品牌筛选栏">
  <div class="filter-group">
    <span class="filter-label">参考价位：</span>
    <button type="button" class="filter-chip active" data-filter-type="price" data-filter-value="all">全部</button>
    <button type="button" class="filter-chip" data-filter-type="price" data-filter-value="under10">≤10元/月</button>
    <button type="button" class="filter-chip" data-filter-type="price" data-filter-value="11to20">11–20元/月</button>
    <button type="button" class="filter-chip" data-filter-type="price" data-filter-value="above20">21元/月+</button>
  </div>
  <div class="filter-group">
    <span class="filter-label">线路标注：</span>
    <button type="button" class="filter-chip active" data-filter-type="route" data-filter-value="all">全部</button>
    <button type="button" class="filter-chip" data-filter-type="route" data-filter-value="iepl">含 IEPL</button>
    <button type="button" class="filter-chip" data-filter-type="route" data-filter-value="iplc">含 IPLC</button>
    <button type="button" class="filter-chip" data-filter-type="route" data-filter-value="unknown">未提供</button>
  </div>
  <div class="filter-group">
    <span class="filter-label">优惠码：</span>
    <button type="button" class="filter-chip active" data-filter-type="coupon" data-filter-value="all">全部</button>
    <button type="button" class="filter-chip" data-filter-type="coupon" data-filter-value="yes">仅看有码</button>
  </div>
  <span class="filter-count" data-filter-count>当前显示 ${totalCount} / ${totalCount} 家</span>
</div>`;
}

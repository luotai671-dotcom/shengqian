import { SITE, NAV_GROUPS, FOOTER_SECTIONS } from '../config/site.mjs';
import { escapeHtml } from './components.mjs';

function navIconSvg(icon) {
  switch (icon) {
    case 'compass':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`;
    case 'filter':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>`;
    case 'layers':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`;
    case 'cpu':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>`;
    default:
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
  }
}

export function getRootPrefix(route) {
  const clean = route.replace(/^\/+|\/+$/g, '');
  if (!clean) return '';
  return '../'.repeat(clean.split('/').length);
}

export function renderLayout({
  route,
  title,
  metaDescription,
  content,
  breadcrumbs = [],
  pageType = 'WebPage',
  noIndex = false,
  faqItems = [],
  articleMeta = null,
  serviceMeta = null
}) {
  const rootPrefix = getRootPrefix(route);
  const canonicalPath = route === '/' ? '/' : route.endsWith('/') ? route : `${route}/`;
  const canonicalUrl = `${SITE.url}${canonicalPath}`;
  const fullTitle = title === SITE.name ? `${SITE.name}｜${SITE.tagline}` : `${title} - ${SITE.name}`;
  const year = new Date().getFullYear();

  let activeNavHref = canonicalPath;
  if (route.startsWith('/brands/') && route !== '/brands/') {
    activeNavHref = '/brands/';
  } else if (route.startsWith('/reviews/') && route !== '/reviews/') {
    activeNavHref = '/reviews/';
  } else if (route.startsWith('/ai-tools/') && route !== '/ai-tools/') {
    activeNavHref = '/ai-tools/';
  } else if (route.startsWith('/questions/') || route.startsWith('/posts/')) {
    activeNavHref = '/articles/';
  }

  const navHtml = NAV_GROUPS.map((group) => {
    const itemsHtml = group.items
      .map((item) => {
        const isActive = activeNavHref === item.href;
        return `<li><a class="nav-link${isActive ? ' active' : ''}" href="${escapeHtml(
          item.href
        )}"${isActive ? ' aria-current="page"' : ''}>${escapeHtml(item.label)}</a></li>`;
      })
      .join('');

    return `<div class="nav-group" data-open="true">
      <button type="button" class="nav-group-toggle" aria-expanded="true">
        <span class="nav-group-left">${navIconSvg(group.icon)}<span>${escapeHtml(
      group.label
    )}</span></span>
        <span class="nav-group-chevron" aria-hidden="true">▼</span>
      </button>
      <ul class="nav-group-list">${itemsHtml}</ul>
    </div>`;
  }).join('\n');

  const footerColsHtml = FOOTER_SECTIONS.map((sec) => {
    const linksHtml = sec.links
      .map((link) => `<li><a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></li>`)
      .join('');
    return `<section class="footer-col"><h3>${escapeHtml(sec.title)}</h3><ul>${linksHtml}</ul></section>`;
  }).join('\n');

  const schemaGraph = [
    {
      '@type': 'Organization',
      name: SITE.name,
      url: SITE.url,
      logo: `${SITE.url}/assets/logo.svg`,
      email: SITE.email
    },
    {
      '@type': 'WebSite',
      name: SITE.name,
      url: SITE.url,
      description: SITE.description
    },
    {
      '@type': pageType,
      name: fullTitle,
      url: canonicalUrl,
      description: metaDescription
    }
  ];

  if (articleMeta) {
    schemaGraph.push({
      '@type': 'Article',
      headline: articleMeta.headline,
      description: metaDescription,
      datePublished: articleMeta.datePublished,
      dateModified: articleMeta.datePublished,
      author: { '@type': 'Organization', name: SITE.name },
      publisher: {
        '@type': 'Organization',
        name: SITE.name,
        logo: { '@type': 'ImageObject', url: `${SITE.url}/assets/logo.svg` }
      },
      mainEntityOfPage: canonicalUrl
    });
  }

  if (serviceMeta) {
    schemaGraph.push({
      '@type': 'Service',
      name: serviceMeta.name,
      serviceType: serviceMeta.serviceType,
      description: metaDescription,
      url: canonicalUrl,
      provider: {
        '@type': 'Organization',
        name: serviceMeta.name
      },
      additionalProperty: [
        { '@type': 'PropertyValue', name: '参考起步价（非实时）', value: serviceMeta.startingPrice },
        { '@type': 'PropertyValue', name: '线路架构标注', value: serviceMeta.routeType },
        { '@type': 'PropertyValue', name: '协议支持', value: serviceMeta.protocol },
        { '@type': 'PropertyValue', name: '优惠码状态', value: serviceMeta.couponCode }
      ]
    });
  }

  if (faqItems && faqItems.length > 0) {
    schemaGraph.push({
      '@type': 'FAQPage',
      mainEntity: faqItems.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a
        }
      }))
    });
  }

  if (breadcrumbs.length > 0) {
    schemaGraph.push({
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs.map((b, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: b.label,
        item: b.href ? `${SITE.url}${b.href}` : canonicalUrl
      }))
    });
  }

  const ldJson = JSON.stringify({ '@context': 'https://schema.org', '@graph': schemaGraph });

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(metaDescription)}">
  <meta name="robots" content="${noIndex ? 'noindex, nofollow' : 'index, follow'}">
  <meta name="theme-color" content="#0F213E">
  ${noIndex ? '' : `<link rel="canonical" href="${escapeHtml(canonicalUrl)}">`}
  ${SITE.googleVerification ? `<meta name="google-site-verification" content="${escapeHtml(SITE.googleVerification)}">` : ''}
  ${SITE.bingVerification ? `<meta name="msvalidate.01" content="${escapeHtml(SITE.bingVerification)}">` : ''}
  <meta property="og:type" content="${articleMeta ? 'article' : 'website'}">
  <meta property="og:site_name" content="${escapeHtml(SITE.name)}">
  <meta property="og:title" content="${escapeHtml(fullTitle)}">
  <meta property="og:description" content="${escapeHtml(metaDescription)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(`${SITE.url}${SITE.defaultOGImage}`)}">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${escapeHtml(fullTitle)}">
  <meta name="twitter:description" content="${escapeHtml(metaDescription)}">
  <link rel="icon" type="image/svg+xml" href="${rootPrefix}favicon.svg">
  <link rel="manifest" href="${rootPrefix}manifest.webmanifest">
  <link rel="stylesheet" href="${rootPrefix}assets/styles.css">
  <script type="application/ld+json">${ldJson}</script>
</head>
<body data-root-prefix="${rootPrefix}">
  <a class="skip-link" href="#main-content">跳至正文内容</a>
  <header class="mobile-topbar">
    <a class="mobile-brand" href="/">
      <img src="${rootPrefix}favicon.svg" alt="${escapeHtml(SITE.name)}图标" width="30" height="30" decoding="async">
      <span>${escapeHtml(SITE.name)}</span>
    </a>
    <button type="button" id="menu-toggle" class="menu-toggle" aria-controls="site-sidebar" aria-expanded="false">菜单导航</button>
  </header>
  <div id="sidebar-backdrop" class="sidebar-backdrop" aria-hidden="true"></div>

  <div class="app-shell">
    <aside id="site-sidebar" class="sidebar" aria-label="全站主导航">
      <div class="sidebar-header">
        <a class="sidebar-logo" href="/">
          <img src="${rootPrefix}assets/logo.svg" alt="${escapeHtml(SITE.name)}" width="196" height="40" decoding="async">
        </a>
        <button type="button" id="sidebar-close" class="sidebar-close" aria-label="关闭导航">关闭</button>
      </div>
      <div class="sidebar-meta">23 家档案与测评 · 52 篇长文 · AI 与六端教程</div>
      <nav class="sidebar-nav">
        ${navHtml}
      </nav>
    </aside>

    <div class="main-column">
      <main id="main-content" class="page-container">
        ${content}
      </main>

      <footer class="site-footer" role="contentinfo">
        <div class="footer-inner">
          <div class="footer-brand-row">
            <div>
              <img src="${rootPrefix}assets/logo.svg" alt="${escapeHtml(SITE.name)}" width="190" height="39" loading="lazy" decoding="async">
              <p class="footer-intro">${escapeHtml(SITE.footerIntro)}</p>
            </div>
            <div class="footer-disclosure">
              ${escapeHtml(SITE.disclosure)}
            </div>
          </div>

          <nav class="footer-grid" aria-label="页脚站内导航">
            ${footerColsHtml}
          </nav>

          <div class="footer-bottom">
            <span>© <span data-current-year>${year}</span> ${escapeHtml(SITE.name)} · 保留所有权利</span>
            <span>联系邮箱：${escapeHtml(SITE.email)} · ${escapeHtml(SITE.stageNote)}</span>
          </div>
        </div>
      </footer>
    </div>
  </div>

  <script src="${rootPrefix}assets/app.js" defer></script>
</body>
</html>`;
}

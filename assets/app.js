(function () {
  var isFileMode = window.location.protocol === 'file:';
  var rootPrefix = document.body.getAttribute('data-root-prefix') || '';

  // Dynamic copyright year
  var yearNodes = document.querySelectorAll('[data-current-year]');
  var currentYear = String(new Date().getFullYear());
  yearNodes.forEach(function (node) {
    node.textContent = currentYear;
  });

  // Mobile sidebar drawer
  var sidebar = document.getElementById('site-sidebar');
  var backdrop = document.getElementById('sidebar-backdrop');
  var openBtn = document.getElementById('menu-toggle');
  var closeBtn = document.getElementById('sidebar-close');

  function setDrawer(open) {
    if (!sidebar || !backdrop) return;
    sidebar.classList.toggle('open', open);
    backdrop.classList.toggle('open', open);
    if (openBtn) {
      openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    document.body.style.overflow = open ? 'hidden' : '';
  }

  if (openBtn) {
    openBtn.addEventListener('click', function () {
      setDrawer(true);
    });
  }
  if (closeBtn) {
    closeBtn.addEventListener('click', function () {
      setDrawer(false);
    });
  }
  if (backdrop) {
    backdrop.addEventListener('click', function () {
      setDrawer(false);
    });
  }
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      setDrawer(false);
    }
  });

  // Collapsible sidebar navigation groups
  var groupToggles = document.querySelectorAll('.nav-group-toggle');
  groupToggles.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var group = btn.closest('.nav-group');
      if (!group) return;
      var isOpen = group.getAttribute('data-open') !== 'false';
      var nextOpen = !isOpen;
      group.setAttribute('data-open', nextOpen ? 'true' : 'false');
      btn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
    });
  });

  // Coupon code copy helper (no alert/confirm)
  var copyButtons = document.querySelectorAll('[data-copy-coupon]');
  copyButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var code = btn.getAttribute('data-copy-coupon');
      if (!code || code === '未提供') return;

      function markCopied() {
        var orig = btn.getAttribute('data-orig-label') || '复制';
        btn.setAttribute('data-orig-label', orig);
        btn.textContent = '已复制';
        btn.classList.add('copied');
        window.setTimeout(function () {
          btn.textContent = orig;
          btn.classList.remove('copied');
        }, 1600);
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(markCopied).catch(function () {
          fallbackCopy(code, markCopied);
        });
      } else {
        fallbackCopy(code, markCopied);
      }
    });
  });

  function fallbackCopy(text, onDone) {
    var input = document.createElement('textarea');
    input.value = text;
    input.setAttribute('readonly', '');
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    document.body.appendChild(input);
    input.select();
    try {
      document.execCommand('copy');
      onDone();
    } finally {
      document.body.removeChild(input);
    }
  }

  // Filter chips for basic services list (preserves original rank 1-23 DOM order)
  var filterRoot = document.querySelector('[data-service-filter-root]');
  if (filterRoot) {
    var state = { price: 'all', route: 'all', coupon: 'all' };
    var cards = Array.prototype.slice.call(filterRoot.querySelectorAll('[data-service-card]'));
    var countEl = filterRoot.querySelector('[data-filter-count]');
    var emptyEl = filterRoot.querySelector('[data-filter-empty]');

    function applyFilters() {
      var visible = 0;
      cards.forEach(function (card) {
        var p = Number(card.getAttribute('data-price') || '0');
        var r = card.getAttribute('data-route') || '';
        var hasCoupon = card.getAttribute('data-has-coupon') === 'true';

        var priceOk =
          state.price === 'all' ||
          (state.price === 'under10' && p <= 10) ||
          (state.price === '11to20' && p >= 11 && p <= 20) ||
          (state.price === 'above20' && p > 20);

        var routeOk =
          state.route === 'all' ||
          (state.route === 'iepl' && r.indexOf('IEPL') !== -1) ||
          (state.route === 'iplc' && r.indexOf('IPLC') !== -1) ||
          (state.route === 'unknown' && r === '未提供');

        var couponOk = state.coupon === 'all' || (state.coupon === 'yes' && hasCoupon);

        var show = priceOk && routeOk && couponOk;
        card.style.display = show ? '' : 'none';
        if (show) visible += 1;
      });

      if (countEl) {
        countEl.textContent = '当前显示 ' + visible + ' / ' + cards.length + ' 家';
      }
      if (emptyEl) {
        emptyEl.style.display = visible === 0 ? 'block' : 'none';
      }
    }

    filterRoot.querySelectorAll('[data-filter-type]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var type = chip.getAttribute('data-filter-type');
        var value = chip.getAttribute('data-filter-value');
        state[type] = value;
        filterRoot
          .querySelectorAll('[data-filter-type="' + type + '"]')
          .forEach(function (peer) {
            peer.classList.toggle('active', peer === chip);
          });
        applyFilters();
      });
    });

    applyFilters();
  }

  // Recommend page interactive search + filter + sort + reset
  var recRoot = document.querySelector('[data-recommend-root]');
  if (recRoot) {
    var recGrid = recRoot.querySelector('[data-recommend-grid]');
    var recSearch = recRoot.querySelector('[data-recommend-search]');
    var recSort = recRoot.querySelector('[data-recommend-sort]');
    var recReset = recRoot.querySelector('[data-recommend-reset]');
    var recCount = recRoot.querySelector('[data-recommend-count]');
    var recEmpty = recRoot.querySelector('[data-recommend-empty]');
    var recCards = Array.prototype.slice.call(recRoot.querySelectorAll('[data-recommend-card]'));
    var recState = { price: 'all', route: 'all', coupon: 'all', query: '', sort: 'default' };

    function renderRecommend() {
      var q = recState.query.trim().toLowerCase();
      var sorted = recCards.slice().sort(function (a, b) {
        var ra = Number(a.getAttribute('data-rank') || '0');
        var rb = Number(b.getAttribute('data-rank') || '0');
        var pa = Number(a.getAttribute('data-price') || '0');
        var pb = Number(b.getAttribute('data-price') || '0');
        var ca = a.getAttribute('data-has-coupon') === 'true' ? 1 : 0;
        var cb = b.getAttribute('data-has-coupon') === 'true' ? 1 : 0;

        if (recState.sort === 'price-asc') return pa - pb || ra - rb;
        if (recState.sort === 'price-desc') return pb - pa || ra - rb;
        if (recState.sort === 'coupon-first') return cb - ca || ra - rb;
        return ra - rb;
      });

      var visible = 0;
      sorted.forEach(function (card) {
        if (recGrid) recGrid.appendChild(card);
        var p = Number(card.getAttribute('data-price') || '0');
        var r = card.getAttribute('data-route') || '';
        var hasCoupon = card.getAttribute('data-has-coupon') === 'true';
        var text = card.getAttribute('data-search') || '';

        var matchQuery = !q || text.indexOf(q) !== -1;
        var priceOk =
          recState.price === 'all' ||
          (recState.price === 'under10' && p <= 10) ||
          (recState.price === '11to20' && p >= 11 && p <= 20) ||
          (recState.price === 'above20' && p > 20);
        var routeOk =
          recState.route === 'all' ||
          (recState.route === 'iepl' && r.indexOf('IEPL') !== -1) ||
          (recState.route === 'iplc' && r.indexOf('IPLC') !== -1) ||
          (recState.route === 'unknown' && r === '未提供');
        var couponOk = recState.coupon === 'all' || (recState.coupon === 'yes' && hasCoupon);

        var show = matchQuery && priceOk && routeOk && couponOk;
        card.style.display = show ? '' : 'none';
        if (show) visible += 1;
      });

      if (recCount) {
        recCount.textContent = '当前显示 ' + visible + ' / ' + recCards.length + ' 家';
      }
      if (recEmpty) {
        recEmpty.style.display = visible === 0 ? 'block' : 'none';
      }
    }

    if (recSearch) {
      recSearch.addEventListener('input', function () {
        recState.query = recSearch.value || '';
        renderRecommend();
      });
    }
    if (recSort) {
      recSort.addEventListener('change', function () {
        recState.sort = recSort.value || 'default';
        renderRecommend();
      });
    }
    recRoot.querySelectorAll('[data-rec-filter]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var type = chip.getAttribute('data-rec-filter');
        var val = chip.getAttribute('data-rec-value');
        recState[type] = val;
        recRoot
          .querySelectorAll('[data-rec-filter="' + type + '"]')
          .forEach(function (peer) {
            peer.classList.toggle('active', peer === chip);
          });
        renderRecommend();
      });
    });
    if (recReset) {
      recReset.addEventListener('click', function () {
        recState.price = 'all';
        recState.route = 'all';
        recState.coupon = 'all';
        recState.query = '';
        recState.sort = 'default';
        if (recSearch) recSearch.value = '';
        if (recSort) recSort.value = 'default';
        recRoot.querySelectorAll('[data-rec-filter]').forEach(function (chip) {
          chip.classList.toggle('active', chip.getAttribute('data-rec-value') === 'all');
        });
        renderRecommend();
      });
    }

    renderRecommend();
  }

  // Offline file:// compatibility layer (never loaded on http/https)
  if (isFileMode) {
    var offlineMapScript = document.createElement('script');
    offlineMapScript.src = rootPrefix + 'server/offline-go-map.js';
    offlineMapScript.async = true;
    offlineMapScript.onerror = function () {
      var fallbackScript = document.createElement('script');
      fallbackScript.src = rootPrefix + '../server/offline-go-map.js';
      fallbackScript.async = true;
      document.head.appendChild(fallbackScript);
    };
    document.head.appendChild(offlineMapScript);

    document.addEventListener('click', function (event) {
      var anchor = event.target.closest('a[href]');
      if (!anchor) return;
      var rawHref = anchor.getAttribute('href') || '';
      if (!rawHref || rawHref.startsWith('#') || /^https?:\/\//i.test(rawHref) || rawHref.startsWith('mailto:')) {
        return;
      }

      var goMatch = rawHref.match(/^\/go\/([^/?#]+)\/?$/);
      if (goMatch) {
        var map = window.__OFFLINE_GO_MAP__;
        var targetUrl = map && map[goMatch[1]];
        if (targetUrl) {
          event.preventDefault();
          window.location.href = targetUrl;
        }
        return;
      }

      if (rawHref.startsWith('/')) {
        var hashSplit = rawHref.split('#');
        var cleanPath = hashSplit[0];
        var hashPart = hashSplit[1] ? '#' + hashSplit[1] : '';
        var normalized = cleanPath.replace(/^\/+/, '');
        if (!normalized) {
          event.preventDefault();
          window.location.href = rootPrefix + 'index.html' + hashPart;
        } else if (!/\.[a-z0-9]+$/i.test(normalized)) {
          var withSlash = normalized.endsWith('/') ? normalized : normalized + '/';
          event.preventDefault();
          window.location.href = rootPrefix + withSlash + 'index.html' + hashPart;
        }
      }
    });
  }
})();

/* Stage 4: AI Tool Hub interactive search, group/tag filter & localStorage favorites */
(function () {
  var FAV_KEY = 'jcsqw_ai_favs_v1';

  function loadFavs() {
    try {
      var raw = window.localStorage.getItem(FAV_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveFavs(list) {
    try {
      window.localStorage.setItem(FAV_KEY, JSON.stringify(list));
    } catch (e) {
      /* ignore storage errors */
    }
  }

  function syncFavButtons() {
    var favs = loadFavs();
    document.querySelectorAll('[data-fav-toggle]').forEach(function (btn) {
      var slug = btn.getAttribute('data-fav-toggle');
      var active = favs.indexOf(slug) !== -1;
      btn.classList.toggle('is-fav', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.textContent = active ? '★ 已收藏' : '☆ 收藏';
    });
    document.querySelectorAll('[data-fav-count]').forEach(function (node) {
      node.textContent = String(favs.length);
    });
  }

  document.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-fav-toggle]');
    if (!btn) return;
    var slug = btn.getAttribute('data-fav-toggle');
    if (!slug) return;
    var favs = loadFavs();
    var idx = favs.indexOf(slug);
    if (idx === -1) favs.push(slug);
    else favs.splice(idx, 1);
    saveFavs(favs);
    syncFavButtons();
    if (window.__APPLY_AI_FILTERS__) window.__APPLY_AI_FILTERS__();
  });

  syncFavButtons();

  var hub = document.querySelector('[data-ai-hub-root]');
  if (!hub) return;

  var state = { group: 'all', tag: 'all', query: '' };
  var cards = Array.prototype.slice.call(hub.querySelectorAll('[data-ai-card]'));
  var searchEl = hub.querySelector('[data-ai-search]');
  var resetEl = hub.querySelector('[data-ai-reset]');
  var countEl = hub.querySelector('[data-ai-count]');
  var emptyEl = hub.querySelector('[data-ai-empty]');

  function applyAiFilters() {
    var favs = loadFavs();
    var q = state.query.trim().toLowerCase();
    var visible = 0;

    cards.forEach(function (card) {
      var slug = card.getAttribute('data-slug') || '';
      var grp = card.getAttribute('data-group') || '';
      var tags = (card.getAttribute('data-tags') || '').split(',');
      var blob = card.getAttribute('data-search') || '';

      var groupOk =
        state.group === 'all' ||
        (state.group === 'fav' && favs.indexOf(slug) !== -1) ||
        grp === state.group;
      var tagOk = state.tag === 'all' || tags.indexOf(state.tag) !== -1;
      var queryOk = !q || blob.indexOf(q) !== -1;

      var show = groupOk && tagOk && queryOk;
      card.style.display = show ? '' : 'none';
      if (show) visible += 1;
    });

    if (countEl) countEl.textContent = '当前显示 ' + visible + ' / ' + cards.length + ' 个工具';
    if (emptyEl) emptyEl.style.display = visible === 0 ? 'block' : 'none';
  }

  window.__APPLY_AI_FILTERS__ = applyAiFilters;

  if (searchEl) {
    searchEl.addEventListener('input', function () {
      state.query = searchEl.value || '';
      applyAiFilters();
    });
  }

  hub.querySelectorAll('[data-ai-group]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.group = btn.getAttribute('data-ai-group') || 'all';
      hub.querySelectorAll('[data-ai-group]').forEach(function (peer) {
        peer.classList.toggle('active', peer === btn);
      });
      applyAiFilters();
    });
  });

  hub.querySelectorAll('[data-ai-tag]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var t = btn.getAttribute('data-ai-tag') || 'all';
      state.tag = state.tag === t && t !== 'all' ? 'all' : t;
      hub.querySelectorAll('[data-ai-tag]').forEach(function (peer) {
        peer.classList.toggle('active', peer.getAttribute('data-ai-tag') === state.tag);
      });
      applyAiFilters();
    });
  });

  if (resetEl) {
    resetEl.addEventListener('click', function () {
      state.group = 'all';
      state.tag = 'all';
      state.query = '';
      if (searchEl) searchEl.value = '';
      hub.querySelectorAll('[data-ai-group]').forEach(function (peer) {
        peer.classList.toggle('active', peer.getAttribute('data-ai-group') === 'all');
      });
      hub.querySelectorAll('[data-ai-tag]').forEach(function (peer) {
        peer.classList.toggle('active', peer.getAttribute('data-ai-tag') === 'all');
      });
      applyAiFilters();
    });
  }

  applyAiFilters();
})();

/* Responsive TOC drawer & active section scroll-spy */
(function () {
  var drawer = document.querySelector('.toc-drawer');
  if (!drawer) return;

  var mq = window.matchMedia('(max-width: 1199px)');
  function syncDrawerState() {
    if (mq.matches) {
      drawer.removeAttribute('open');
    } else {
      drawer.setAttribute('open', '');
    }
  }
  syncDrawerState();
  if (mq.addEventListener) {
    mq.addEventListener('change', syncDrawerState);
  }

  var links = Array.prototype.slice.call(drawer.querySelectorAll('.page-toc-list a[href^="#"]'));
  if (!links.length) return;

  links.forEach(function (link) {
    link.addEventListener('click', function () {
      if (mq.matches) {
        drawer.removeAttribute('open');
      }
    });
  });

  if (!('IntersectionObserver' in window)) return;
  var map = {};
  var targets = [];
  links.forEach(function (link) {
    var id = (link.getAttribute('href') || '').slice(1);
    var el = id ? document.getElementById(id) : null;
    if (el) {
      map[id] = link;
      targets.push(el);
    }
  });
  if (!targets.length) return;

  var currentActive = null;
  function setActive(id) {
    var next = map[id];
    if (!next || next === currentActive) return;
    if (currentActive) currentActive.classList.remove('toc-active');
    next.classList.add('toc-active');
    currentActive = next;
  }

  var observer = new IntersectionObserver(
    function (entries) {
      var visible = entries.filter(function (e) {
        return e.isIntersecting;
      });
      if (visible.length) {
        visible.sort(function (a, b) {
          return a.boundingClientRect.top - b.boundingClientRect.top;
        });
        setActive(visible[0].target.id);
      }
    },
    { rootMargin: '-80px 0px -65% 0px', threshold: [0, 0.25] }
  );

  targets.forEach(function (t) {
    observer.observe(t);
  });
})();

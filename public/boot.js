// Synchronous storefront pre-hydration SEO & boot shell
(function () {
  try {
    var host = location.hostname.toLowerCase();
    var path = location.pathname.replace(/^\/+|\/+$/g, '');
    var first = (path.split('/')[0] || '').toLowerCase();
    var reserved = [
      'login',
      'auth',
      'signup',
      'reset-password',
      'dashboard',
      'whatsapp-campaigns',
      'contact',
      'terms',
      'privacy',
    ];
    var seller =
      host.startsWith('adm.') ||
      first === 'dashboard' ||
      first === 'auth' ||
      first === 'whatsapp-campaigns';
    var authOrLegal =
      reserved.indexOf(first) !== -1;
    var storefront = !seller && !authOrLegal;
    var isStore = storefront;

    var storeSlug = '&slug=kingsley';
    var href = seller
      ? '/api/storefront?manifest=1&type=seller'
      : '/api/storefront?manifest=1&type=store' + storeSlug;

    var link = document.querySelector('link[rel="manifest"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'manifest';
      document.head.appendChild(link);
    }
    link.href = href;

    if (storefront) {
      var bareHost = host.replace(/^www\./, '');
      var canonicalOrigin =
        bareHost === 'blackhole.co.ke' ? 'https://blackhole.co.ke' : location.origin;
      var canonicalLink = document.querySelector('link[rel="canonical"]');
      if (canonicalLink && /dasmarket\.co\.ke/i.test(canonicalLink.getAttribute('href') || '')) {
        canonicalLink.setAttribute('href', canonicalOrigin + location.pathname);
      }
      var ogUrl = document.querySelector('meta[property="og:url"]');
      if (ogUrl && /dasmarket\.co\.ke/i.test(ogUrl.getAttribute('content') || '')) {
        ogUrl.setAttribute('content', canonicalOrigin + location.pathname);
      }
      var ogSite = document.querySelector('meta[property="og:site_name"]');
      var appMeta = document.querySelector('meta[name="application-name"]');
      var appleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
      if (ogSite) ogSite.setAttribute('content', 'KINGSLEY COLLECTION');
      if (appMeta) appMeta.setAttribute('content', 'KINGSLEY COLLECTION');
      if (appleMeta) appleMeta.setAttribute('content', 'KINGSLEY COLLECTION');
      var iconLinkEarly = document.querySelector('link[rel="icon"]');
      if (iconLinkEarly) {
        iconLinkEarly.setAttribute('type', 'image/png');
        iconLinkEarly.setAttribute('href', '/kingsley-icon-192.png');
      }
      if (!window.__dasmarketSeoActive && /dasmarket/i.test(document.title || '')) {
        document.title =
          'KINGSLEY COLLECTION | Online Shopping for Electronics, Fashion, Phones & Home';
      }
      var hasServerInjectedMeta =
        Boolean(appMeta && appMeta.getAttribute('content') && !/dasmarket/i.test(appMeta.getAttribute('content') || ''));
      if (!hasServerInjectedMeta) {
        fetch(href)
          .then(function (response) {
            return response.ok ? response.json() : null;
          })
          .then(function (manifest) {
            if (!manifest) return;
            var appName = manifest.name || manifest.short_name || 'KINGSLEY COLLECTION';
            var appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
            var applicationName = document.querySelector('meta[name="application-name"]');
            var ogSiteName = document.querySelector('meta[property="og:site_name"]');
            if (appleTitle) appleTitle.setAttribute('content', appName);
            if (applicationName) applicationName.setAttribute('content', appName);
            if (ogSiteName) ogSiteName.setAttribute('content', appName);
            var iconEl = document.querySelector('link[rel="icon"]');
            var appleEl = document.querySelector('link[rel="apple-touch-icon"]');
            if (iconEl) {
              iconEl.setAttribute('type', 'image/png');
              iconEl.setAttribute('href', '/kingsley-icon-192.png');
            }
            if (appleEl) appleEl.setAttribute('href', '/kingsley-icon-512.png');
            if (!window.__dasmarketSeoActive && /dasmarket/i.test(document.title || '')) {
              document.title =
                appName + ' | Online Shopping for Electronics, Fashion, Phones & Home';
            }
          })
          .catch(function () {});
      }
    }

    if (isStore) {
      document.documentElement.classList.add('sf-boot');
      var tc = document.querySelector('meta[name="theme-color"]');
      if (tc) tc.setAttribute('content', '#fafafa');
    }

    var BOOT_RETRY_KEY = 'dasmarket-boot-retry';
    var GOOGLE_FONTS_URL =
      'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600&family=Manrope:wght@500;600;700;800&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap';

    var loadFontsAsync = function () {
      try {
        if (document.querySelector('link[data-dasnet-fonts="1"]')) return;
        var fontLink = document.createElement('link');
        fontLink.rel = 'stylesheet';
        fontLink.href = GOOGLE_FONTS_URL;
        fontLink.setAttribute('data-dasnet-fonts', '1');
        document.head.appendChild(fontLink);
      } catch (e) {}
    };

    var clearSwAndCaches = function () {
      var tasks = [];
      try {
        if ('caches' in window) {
          tasks.push(
            caches.keys().then(function (names) {
              return Promise.all(
                names
                  .filter(function (name) {
                    return /workbox-precache|workbox-runtime|vite-pwa/i.test(name);
                  })
                  .map(function (name) {
                    return caches.delete(name);
                  }),
              );
            }),
          );
        }
      } catch (e) {}
      try {
        if ('serviceWorker' in navigator) {
          tasks.push(
            navigator.serviceWorker.getRegistrations().then(function (regs) {
              return Promise.all(
                regs.map(function (reg) {
                  return reg.unregister().catch(function () {
                    return false;
                  });
                }),
              );
            }),
          );
        }
      } catch (e) {}
      return Promise.all(tasks);
    };

    var hardRefreshApp = function () {
      clearSwAndCaches().finally(function () {
        try {
          var url = new URL(window.location.href);
          url.searchParams.set('_cb', String(Date.now()));
          window.location.replace(url.toString());
        } catch (e) {
          window.location.reload();
        }
      });
    };

    var showBootRecoveryBanner = function (reasonText) {
      try {
        if (window.__dasmarketBootMounted) return;
        var shell = document.querySelector('.sf-boot-shell');
        if (!shell || shell.querySelector('.sf-boot-recovery')) return;
        var bar = document.createElement('div');
        bar.className = 'sf-boot-recovery';
        bar.setAttribute('role', 'status');
        bar.style.cssText =
          'max-width:1280px;margin:12px auto 0;padding:12px 16px;background:#fff;border:1px solid rgba(15,23,42,.14);border-radius:12px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;box-shadow:0 6px 18px rgba(15,23,42,.08);font-size:13px;color:#0a1628';
        var copy = document.createElement('span');
        copy.textContent =
          reasonText || 'Storefront is taking longer than usual to load. Refresh to get the latest version.';
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Refresh store';
        btn.style.cssText =
          'border:0;border-radius:8px;background:#0068B5;color:#fff;padding:8px 14px;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap';
        btn.addEventListener('click', function () {
          btn.disabled = true;
          btn.textContent = 'Refreshing...';
          hardRefreshApp();
        });
        bar.appendChild(copy);
        bar.appendChild(btn);
        var body = shell.querySelector('.sf-boot-body');
        if (body) {
          body.insertBefore(bar, body.firstChild);
        } else {
          shell.insertBefore(bar, shell.firstChild);
        }
      } catch (e) {}
    };

    var tryAutoRecoverBoot = function (reasonText) {
      if (window.__dasmarketBootMounted) return;
      try {
        var lastRetry = Number(sessionStorage.getItem(BOOT_RETRY_KEY) || 0);
        if (!lastRetry || Date.now() - lastRetry > 30000) {
          sessionStorage.setItem(BOOT_RETRY_KEY, String(Date.now()));
          hardRefreshApp();
          return;
        }
      } catch (e) {}
      showBootRecoveryBanner(reasonText);
    };

    window.addEventListener(
      'error',
      function (event) {
        if (window.__dasmarketBootMounted) return;
        var target = event && event.target;
        var tag = target && target.tagName ? String(target.tagName).toUpperCase() : '';
        var src = (target && (target.src || target.href)) || '';
        if ((tag === 'SCRIPT' || tag === 'LINK') && /\/assets\//i.test(src)) {
          tryAutoRecoverBoot('A new store update is ready. Tap Refresh to load it.');
        }
      },
      true,
    );

    window.addEventListener('unhandledrejection', function (event) {
      if (window.__dasmarketBootMounted) return;
      var msg = String((event && event.reason && (event.reason.message || event.reason)) || '');
      if (/dynamically imported module|failed to fetch|loading chunk|preload/i.test(msg)) {
        tryAutoRecoverBoot('A new store update is ready. Tap Refresh to load it.');
      }
    });

    window.setTimeout(function () {
      if (window.__dasmarketBootMounted) return;
      tryAutoRecoverBoot('Still loading KINGSLEY COLLECTION. Check your connection or tap Refresh.');
    }, 10000);

    var mountSkeleton = function () {
      loadFontsAsync();
      if (!document.documentElement.classList.contains('sf-boot')) return;
      var root = document.getElementById('root');
      if (!root || root.children.length) return;
      var cards = '';
      for (var i = 0; i < 8; i++) {
        cards +=
          '<div class="sf-boot-card">' +
          '<div class="sf-sk" style="aspect-ratio:1/1;width:100%"></div>' +
          '<div class="sf-sk" style="height:11px;width:48%"></div>' +
          '<div class="sf-sk" style="height:15px;width:88%"></div>' +
          '<div class="sf-sk" style="height:18px;width:42%;margin-top:auto"></div>' +
          '<div class="sf-sk" style="height:36px;width:100%"></div>' +
          '</div>';
      }
      root.innerHTML =
        '<div class="sf-boot-shell" aria-busy="true" aria-label="Loading storefront">' +
        '<div class="sf-boot-head"><div class="sf-boot-head-in">' +
        '<div class="sf-boot-row"><div class="sf-sk" style="width:36px;height:36px"></div><div class="sf-sk" style="width:140px;height:20px"></div></div>' +
        '<div class="sf-sk" style="flex:1;max-width:460px;height:38px"></div>' +
        '<div class="sf-sk" style="width:74px;height:34px"></div>' +
        '</div></div>' +
        '<div class="sf-boot-body">' +
        '<div class="sf-boot-hero">' +
        '<div style="display:flex;flex-direction:column;gap:10px">' +
        '<div class="sf-sk" style="width:38%;height:12px"></div>' +
        '<div class="sf-sk" style="width:82%;height:24px"></div>' +
        '<div class="sf-sk" style="width:65%;height:14px"></div>' +
        '<div class="sf-sk" style="width:110px;height:34px;margin-top:6px"></div>' +
        '</div>' +
        '<div class="sf-sk" style="width:100%;aspect-ratio:4/3;max-height:175px"></div>' +
        '</div>' +
        '<div class="sf-boot-grid">' +
        cards +
        '</div>' +
        '</div></div>';
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountSkeleton, { once: true });
    } else {
      mountSkeleton();
    }
  } catch (e) {}
})();

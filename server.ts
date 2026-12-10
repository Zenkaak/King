import express from 'express';
import compression from 'compression';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

for (const envFile of ['.env.local', '.env']) {
  if (existsSync(envFile) && typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(envFile);
    } catch {
      // Ignore unreadable local env file; host env vars remain authoritative
    }
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT) || 3000;

async function startServer() {
  // Register tsx ESM hooks when invoked directly via `node server.ts`
  try {
    const { register } = await import('tsx/esm/api');
    register();
  } catch {
    // Already running under tsx or loader already registered
  }

  const [
    { default: aiHandler },
    { default: authHandler },
    { default: buyerAuthHandler },
    { default: commerceHandler },
    { default: customDomainHandler },
    { default: disputeCronHandler },
    { default: disputesHandler },
    { default: emailCronHandler },
    { default: paystackCallbackHandler },
    { default: paystackWebhookHandler },
    { default: storeHandler },
    { default: storefrontHandler },
    {
      handleSeoRobots,
      handleSeoSitemap,
      handleSeoShopLogo,
      applyServerSeoToHtml,
    },
    { getDbForHost },
  ] = await Promise.all([
    import('./server/ai.ts'),
    import('./api/auth.ts'),
    import('./api/buyer-auth.ts'),
    import('./api/commerce.ts'),
    import('./api/custom-domain.ts'),
    import('./api/dispute-cron.ts'),
    import('./api/disputes.ts'),
    import('./api/email-cron.ts'),
    import('./api/paystack/callback.ts'),
    import('./api/paystack/webhook.ts'),
    import('./api/store.ts'),
    import('./api/storefront.ts'),
    import('./server/seo.ts'),
    import('./server/db.ts'),
  ]);

  const app = express();
  app.set('trust proxy', true);
  app.use(compression({ threshold: 1024 }));
  app.use('/api/paystack/webhook', express.raw({ type: 'application/json', limit: '1mb' }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  const wrap = (handler: (req: any, res: any) => Promise<any> | any) => {
    return async (req: express.Request, res: express.Response, next: express.NextFunction) => {
      try {
        await handler(req, res);
      } catch (err) {
        next(err);
      }
    };
  };

  const commerceGroup = (group: 'buyer' | 'merchant' | 'payments') => {
    const handler = wrap(commerceHandler);
    return (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const parsed = new URL(req.url, 'http://localhost');
      parsed.searchParams.set('group', group);
      req.url = parsed.pathname + parsed.search;
      return handler(req, res, next);
    };
  };

  app.all('/api/ai', wrap(aiHandler));
  app.all('/api/auth', wrap(authHandler));
  app.all('/api/buyer-auth', wrap(buyerAuthHandler));
  app.all('/api/buyer', commerceGroup('buyer'));
  app.all('/api/merchant', commerceGroup('merchant'));
  app.all('/api/payments', commerceGroup('payments'));
  app.all('/api/commerce', wrap(commerceHandler));
  app.all('/api/custom-domain', wrap(customDomainHandler));
  app.all('/api/dispute-cron', wrap(disputeCronHandler));
  app.all('/api/disputes', wrap(disputesHandler));
  app.all('/api/email-cron', wrap(emailCronHandler));
  app.all('/api/paystack/callback', wrap(paystackCallbackHandler));
  app.all('/api/paystack/webhook', wrap(paystackWebhookHandler));
  app.all('/api/store', wrap(storeHandler));
  app.all('/api/storefront', wrap(storefrontHandler));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  const escapeHtmlAttr = (value: string) =>
    String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const NON_STORE_FIRST_SEGMENTS = new Set([
    'login',
    'auth',
    'signup',
    'reset-password',
    'dashboard',
    'whatsapp-campaigns',
    'contact',
    'terms',
    'privacy',
  ]);

  const isPlatformHostname = (host: string) => {
    const bare = host.replace(/^www\./, '');
    return (
      bare === 'blackhole.co.ke' ||
      host === 'adm.blackhole.co.ke' ||
      host.endsWith('.vercel.app') ||
      host.endsWith('.run.app') ||
      host.endsWith('.googleusercontent.com') ||
      host.endsWith('.aistudio.google.com') ||
      host === 'localhost' ||
      host === '127.0.0.1'
    );
  };

  const getRequestHost = (req: express.Request) =>
    String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .split(':')[0]
      .toLowerCase();

  const kingsleyIcons = [
    { src: '/kingsley-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/kingsley-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ];

  async function resolveStoreMeta(host: string, explicitSlug: string) {
    const fallback = {
      name: 'KINGSLEY COLLECTION',
      shortName: 'KINGSLEY',
      description: 'Shop electronics, smartphones, laptops, fashion and home essentials at KINGSLEY COLLECTION.',
      slug: explicitSlug || 'kingsley',
      themeColor: '#0068B5',
    };
    try {
      const sql = getDbForHost(host, explicitSlug || 'kingsley');
      const isCustom = Boolean(host && !isPlatformHostname(host));
      let rows: any[] = [];
      if (isCustom) {
        rows = await sql`
          SELECT t.name, t.slug, s.description, s.theme
          FROM public.domains d
          JOIN public.tenants t ON t.id = d.tenant_id
          LEFT JOIN public.sites s ON s.tenant_id = t.id
          WHERE lower(d.hostname) IN (${host}, ${host.replace(/^www\./, '')})
            AND (d.verified_at IS NOT NULL OR d.verification_data->>'storefrontVerified' = 'true')
            AND t.status IN ('trial', 'active')
          LIMIT 1
        `;
      }
      if (!rows.length) {
        const lookupSlug = (explicitSlug || 'kingsley').toLowerCase().trim();
        if (lookupSlug && /^[a-z0-9-]+$/.test(lookupSlug)) {
          rows = await sql`
            SELECT t.name, t.slug, s.description, s.theme
            FROM public.tenants t
            LEFT JOIN public.sites s ON s.tenant_id = t.id
            WHERE lower(t.slug) = ${lookupSlug}
              AND t.status IN ('trial', 'active')
            LIMIT 1
          `;
        }
      }
      if (rows[0]?.name) {
        const name = String(rows[0].name).trim().slice(0, 80);
        const slug = String(rows[0].slug || explicitSlug || 'kingsley').trim();
        const theme = /^#[0-9a-f]{6}$/i.test(String(rows[0].theme || ''))
          ? String(rows[0].theme)
          : '#ea580c';
        return {
          name,
          shortName: name.slice(0, 12).trim() || 'KINGSLEY',
          description: String(rows[0].description || fallback.description).slice(0, 200),
          slug,
          themeColor: theme,
        };
      }
    } catch {
      // Safe fallback when database is unavailable
    }
    return fallback;
  }

  app.get('/manifest-seller.webmanifest', (req, res) => {
    const host = getRequestHost(req);
    const baseStart = host.startsWith('adm.') ? '/' : '/dashboard';
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).json({
      id: baseStart,
      name: 'KINGSLEY COLLECTION Seller Dashboard',
      short_name: 'KINGSLEY Seller',
      description: 'Manage KINGSLEY COLLECTION products, bulk catalogue imports, orders, and M-PESA payments.',
      theme_color: '#0f52ba',
      background_color: '#f8fafc',
      display: 'standalone',
      start_url: baseStart,
      scope: '/',
      icons: kingsleyIcons,
    });
  });

  app.get('/manifest-store.webmanifest', async (req, res) => {
    const host = getRequestHost(req);
    const rawSlug = String(req.query?.slug || 'kingsley').toLowerCase().trim();
    const safeSlug = /^[a-z0-9-]+$/.test(rawSlug) ? rawSlug : 'kingsley';
    const meta = await resolveStoreMeta(host, safeSlug);
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).json({
      id: '/',
      name: meta.name,
      short_name: meta.shortName,
      description: meta.description,
      theme_color: meta.themeColor,
      background_color: '#f8fafc',
      display: 'standalone',
      start_url: '/',
      scope: '/',
      icons: kingsleyIcons,
    });
  });

  app.get('/robots.txt', wrap(handleSeoRobots));
  app.get('/sitemap.xml', (req, res, next) =>
    wrap((r, s) => handleSeoSitemap(r, s, 'index'))(req, res, next),
  );
  app.get('/sitemap-categories.xml', (req, res, next) =>
    wrap((r, s) => handleSeoSitemap(r, s, 'categories'))(req, res, next),
  );
  app.get('/sitemap-products.xml', (req, res, next) =>
    wrap((r, s) => handleSeoSitemap(r, s, 'products'))(req, res, next),
  );
  app.get('/shop-logo.jpg', wrap(handleSeoShopLogo));
  app.get('/favicon.ico', (req, res, next) => {
    (req.query as any).favicon = '1';
    return wrap(handleSeoShopLogo)(req, res, next);
  });

  async function customizePwaHtml(rawHtml: string, req: express.Request): Promise<string> {
    const host = getRequestHost(req);
    const pathname = (req.originalUrl || req.url || '/').split('?')[0];
    const trimmed = pathname.replace(/^\/+|\/+$/g, '');
    const firstSegment = (trimmed.split('/')[0] || '').toLowerCase();
    const isSellerRoute =
      host.startsWith('adm.') || firstSegment === 'dashboard';
    const isStorefrontRoute =
      !isSellerRoute && !NON_STORE_FIRST_SEGMENTS.has(firstSegment);

    let manifestHref = '/manifest-store.webmanifest?slug=kingsley';
    let appTitle = 'KINGSLEY';

    if (isSellerRoute) {
      manifestHref = '/manifest-seller.webmanifest';
      appTitle = 'KINGSLEY Seller';
    } else if (isStorefrontRoute) {
      manifestHref = '/manifest-store.webmanifest?slug=kingsley';
      const meta = await resolveStoreMeta(host, 'kingsley');
      appTitle = meta.shortName;
    }

    let html = rawHtml;
    const safeHref = escapeHtmlAttr(manifestHref);
    const safeAppTitle = escapeHtmlAttr(appTitle);

    if (/<link[^>]+rel=["']manifest["'][^>]*>/i.test(html)) {
      html = html.replace(
        /<link[^>]+rel=["']manifest["'][^>]*>/i,
        `<link rel="manifest" href="${safeHref}" />`
      );
    } else {
      html = html.replace(
        /<\/head>/i,
        `  <link rel="manifest" href="${safeHref}" />\n  </head>`
      );
    }

    html = html.replace(
      /<meta\s+name=["']apple-mobile-web-app-title["']\s+content=["'][^"']*["']\s*\/?>/i,
      `<meta name="apple-mobile-web-app-title" content="${safeAppTitle}" />`
    );

    if (isSellerRoute) {
      html = html.replace(
        /<meta\s+name=["']application-name["']\s+content=["'][^"']*["']\s*\/?>/i,
        '<meta name="application-name" content="KINGSLEY COLLECTION Seller Dashboard" />'
      );
    } else if (isStorefrontRoute) {
      html = html.replace(
        /<meta\s+name=["']application-name["']\s+content=["'][^"']*["']\s*\/?>/i,
        `<meta name="application-name" content="${safeAppTitle}" />`
      );
    }

    return applyServerSeoToHtml(html, req);
  }

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'custom',
    });

    app.use(express.static(path.resolve(__dirname, 'public')));
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.status(200).send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll(\`link[rel="stylesheet"][data-vite-dev-id="\${CSS.escape(id)}"]\`).forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });
    app.use(vite.middlewares);

    app.use(async (req, res, next) => {
      if (req.method !== 'GET') return next();
      try {
        const templatePath = path.resolve(__dirname, 'index.html');
        const rawHtml = await fs.readFile(templatePath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const html = await customizePwaHtml(transformed, req);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    let prodTemplateCache: string | null = null;
    app.use(express.static(distDir, {
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }));
    app.use(async (req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      try {
        if (!prodTemplateCache) {
          const shellPath = existsSync(path.join(distDir, '_app_shell.html'))
            ? path.join(distDir, '_app_shell.html')
            : path.join(distDir, 'index.html');
          prodTemplateCache = await fs.readFile(shellPath, 'utf-8');
        }
        const html = await customizePwaHtml(prodTemplateCache, req);
        res.setHeader('Cache-Control', 'no-cache');
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        next(err);
      }
    });
  }

  app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled request error:', req.method, req.originalUrl, err?.message || err);
    if (res.headersSent) return;
    if (req.originalUrl.startsWith('/api/')) {
      res.status(500).json({ error: 'Internal server error' });
      return;
    }
    res.status(500).type('text/plain').send('Internal server error');
  });

  app.listen(port, '0.0.0.0', () => {
    console.log(`KINGSLEY COLLECTION server listening on http://0.0.0.0:${port}`);
  });

  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled promise rejection (kept server alive):', reason);
  });
  process.on('uncaughtException', (err) => {
    console.error('Uncaught exception (kept server alive):', err);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

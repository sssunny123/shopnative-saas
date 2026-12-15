import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  generateNonce,
  isValidShopDomain,
  normalizeShop,
  verifyOAuthHmac,
  verifyWebhookHmac,
} from './crypto.mjs';
import {
  BILLING_PLANS,
  createBillingSubscription,
  createOneTimePublishingCharge,
  createStorefrontAccessToken,
  exchangeCodeForToken,
  registerAppUninstalledWebhook,
  REQUIRED_SCOPES,
} from './shopifyApi.mjs';
import { TenantStore } from './store.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > 1_000_000) {
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function parseCookies(cookieHeader) {
  const map = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      map[part.slice(0, idx).trim()] = decodeURIComponent(
        part.slice(idx + 1).trim()
      );
    }
  }
  return map;
}

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

function sendHtml(res, status, html, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    ...extraHeaders,
  });
  res.end(html);
}

function resolveShopParam(reqUrl) {
  const raw =
    reqUrl.searchParams.get('shop') ||
    reqUrl.searchParams.get('storeDomain') ||
    '';
  const clean = normalizeShop(raw);
  if (!clean || clean === 'mock.shop') return 'demo.myshopify.com';
  return clean;
}

export function createSaasServer(options = {}) {
  const apiKey = options.apiKey ?? process.env.SHOPIFY_API_KEY ?? '';
  const apiSecret = options.apiSecret ?? process.env.SHOPIFY_API_SECRET ?? '';
  const appUrl = (
    options.appUrl ??
    process.env.APP_URL ??
    'http://localhost:4100'
  ).replace(/\/+$/, '');
  const billingTestMode =
    (options.billingTestMode ?? process.env.BILLING_TEST_MODE ?? 'true') !==
    'false';

  const store = new TenantStore(options.dbPath);
  const publicDir = path.join(__dirname, '..', 'public');

  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', appUrl);
    const pathname = reqUrl.pathname;

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      });
      res.end();
      return;
    }

    try {
      // --- Health Check ---
      if (pathname === '/api/health' && req.method === 'GET') {
        return sendJson(res, 200, {
          ok: true,
          service: 'shopnative-saas',
          oauthConfigured: Boolean(apiKey && apiSecret),
          timestamp: new Date().toISOString(),
        });
      }

      // --- Privacy & Support Compliance Pages (Required by Shopify & Google Play) ---
      if (pathname === '/privacy' && req.method === 'GET') {
        return sendHtml(
          res,
          200,
          `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Privacy Policy - ShopNative SaaS</title><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.6;color:#111827}</style></head><body><h1>Privacy Policy</h1><p>ShopNative Mobile App Builder connects directly to each merchant's Shopify store using official Storefront and Admin APIs.</p><h2>Data We Process</h2><p>We store merchant configuration (app name, brand colors, banners, notification broadcasts) and optional customer order-action requests (cancel/return) or product reviews submitted through the merchant's mobile app.</p><h2>GDPR & Account Deletion</h2><p>We comply with Shopify mandatory GDPR webhooks (<code>customers/data_request</code>, <code>customers/redact</code>, <code>shop/redact</code>) and provide an in-app account deletion flow.</p><h2>Contact</h2><p>For privacy or deletion inquiries, contact your store support email or the ShopNative support team.</p></body></html>`
        );
      }

      if (pathname === '/support' && req.method === 'GET') {
        return sendHtml(
          res,
          200,
          `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Support - ShopNative SaaS</title><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.6;color:#111827}</style></head><body><h1>ShopNative Support</h1><p>ShopNative Mobile App Builder is <strong>100% free</strong> for all Shopify merchants. Need help publishing to Google Play &amp; Apple App Store? Choose the optional <strong>$50 One-Time Publishing Setup</strong> inside the app dashboard.</p><ul><li>Read the <a href="/docs">Merchant Documentation</a></li><li>Export your ready-to-build <code>storeConfig.ts</code> anytime from the <strong>Build &amp; Publish</strong> tab.</li></ul></body></html>`
        );
      }

      if (pathname === '/docs' && req.method === 'GET') {
        return sendHtml(
          res,
          200,
          `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Merchant Documentation - ShopNative</title><style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;max-width:860px;margin:36px auto;padding:0 20px;line-height:1.65;color:#111827}h1,h2{color:#0f172a}code,pre{background:#f1f5f9;padding:2px 6px;border-radius:6px}pre{padding:14px;overflow-x:auto}.card{border:1px solid #e2e8f0;border-radius:12px;padding:18px;margin:16px 0;background:#f8fafc}.badge{display:inline-block;background:#dcfce7;color:#166534;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700}</style></head><body><span class="badge">100% FREE APP • OPTIONAL $50 STORE PUBLISHING</span><h1>ShopNative Mobile App Builder — Documentation</h1><p>Turn your Shopify store into a fast, 100% native iOS &amp; Android mobile app (no WebView) in minutes.</p><div class="card"><h2>Pricing Model</h2><ul><li><strong>Free Forever ($0):</strong> Full native app builder, automatic Storefront API token setup, OTA banners &amp; flash sale timers, Spin-to-Win, Loyalty, Coupons, BOPIS store pickup, Order Cancel/Return portal, and <code>storeConfig.ts</code> export.</li><li><strong>Done-For-You Publishing ($50 One-Time Setup Fee):</strong> Optional service if you want our team to build, sign, and submit your Android (<code>.aab</code>) and iOS (<code>.ipa</code>) apps to Google Play &amp; Apple App Store for you.</li></ul></div><h2>Quick Start for Merchants</h2><ol><li>Install <strong>ShopNative Mobile App Builder</strong> on your Shopify store.</li><li>Open <strong>Design &amp; Branding (OTA)</strong> to customize your app name, colors, announcement bar, and flash sale timer with live preview.</li><li>Manage customer <strong>Cancel / Return / Exchange</strong> requests and send <strong>Push / Inbox Broadcasts</strong> from the Shopify Admin dashboard.</li><li>Choose <strong>Self-Build (Free)</strong> from the <em>Build &amp; Publish</em> tab or request our <strong>$50 Done-For-You Publishing Setup</strong> under <em>Plans &amp; Billing</em>.</li></ol><h2>Self-Build Commands (Free)</h2><pre>npm install\nnpx eas-cli build -p android --profile production\nnpx eas-cli build -p ios --profile production</pre><p><a href="/">← Back to Merchant Dashboard</a></p></body></html>`
        );
      }

      // --- Shopify OAuth Step 1: /auth?shop=xxx.myshopify.com ---
      if (pathname === '/auth' && req.method === 'GET') {
        const shop = normalizeShop(reqUrl.searchParams.get('shop') || '');
        if (!isValidShopDomain(shop)) {
          return sendJson(res, 400, {
            error: 'Invalid shop parameter. Expected <store>.myshopify.com',
          });
        }
        if (!apiKey) {
          return sendJson(res, 500, {
            error:
              'SHOPIFY_API_KEY is not configured in environment variables.',
          });
        }

        const state = generateNonce();
        const redirectUri = `${appUrl}/auth/callback`;
        const installUrl = new URL(`https://${shop}/admin/oauth/authorize`);
        installUrl.searchParams.set('client_id', apiKey);
        installUrl.searchParams.set('scope', REQUIRED_SCOPES);
        installUrl.searchParams.set('redirect_uri', redirectUri);
        installUrl.searchParams.set('state', state);

        res.writeHead(302, {
          Location: installUrl.toString(),
          'Set-Cookie': `shopify_oauth_state=${encodeURIComponent(
            state
          )}; HttpOnly; Path=/; SameSite=Lax`,
        });
        res.end();
        return;
      }

      // --- Shopify OAuth Step 2: /auth/callback ---
      if (pathname === '/auth/callback' && req.method === 'GET') {
        const shop = normalizeShop(reqUrl.searchParams.get('shop') || '');
        const code = reqUrl.searchParams.get('code') || '';
        const state = reqUrl.searchParams.get('state') || '';
        const host = reqUrl.searchParams.get('host') || '';
        const cookies = parseCookies(req.headers.cookie);

        if (!isValidShopDomain(shop) || !code) {
          return sendJson(res, 400, { error: 'Invalid OAuth callback params' });
        }
        if (cookies.shopify_oauth_state && cookies.shopify_oauth_state !== state) {
          return sendJson(res, 403, { error: 'Invalid OAuth state nonce' });
        }
        if (!verifyOAuthHmac(reqUrl.searchParams, apiSecret)) {
          return sendJson(res, 401, { error: 'Invalid Shopify OAuth HMAC' });
        }

        const tokenData = await exchangeCodeForToken(
          shop,
          code,
          apiKey,
          apiSecret
        );
        const adminAccessToken = tokenData.access_token;
        const storefrontAccessToken =
          (await createStorefrontAccessToken(shop, adminAccessToken)) || '';

        await registerAppUninstalledWebhook(shop, adminAccessToken, appUrl);

        const existing = store.getTenant(shop);
        store.upsertTenant(shop, {
          adminAccessToken,
          storefrontAccessToken,
          installed: true,
          installedAt: new Date().toISOString(),
          uninstalledAt: null,
          remoteConfig: {
            ...existing.remoteConfig,
            storeDomain: shop,
            storefrontAccessToken,
          },
        });

        const redirectTarget = new URL(appUrl);
        redirectTarget.searchParams.set('shop', shop);
        if (host) redirectTarget.searchParams.set('host', host);

        res.writeHead(302, { Location: redirectTarget.toString() });
        res.end();
        return;
      }

      // --- Mandatory Shopify App Store Webhooks (HMAC Verified) ---
      if (pathname.startsWith('/webhooks/') && req.method === 'POST') {
        const rawBody = await readRawBody(req);
        const hmacHeader = req.headers['x-shopify-hmac-sha256'];
        if (!verifyWebhookHmac(rawBody, hmacHeader, apiSecret)) {
          return sendJson(res, 401, { error: 'Invalid webhook HMAC signature' });
        }

        let payload = {};
        try {
          payload = JSON.parse(rawBody.toString('utf8') || '{}');
        } catch {
          payload = {};
        }

        const shopHeader = req.headers['x-shopify-shop-domain'];
        const shop = normalizeShop(
          String(shopHeader || payload.shop_domain || '')
        );

        if (pathname === '/webhooks/app-uninstalled') {
          if (shop) {
            store.upsertTenant(shop, {
              installed: false,
              adminAccessToken: '',
              uninstalledAt: new Date().toISOString(),
            });
          }
          return sendJson(res, 200, { ok: true, topic: 'app/uninstalled' });
        }

        if (pathname === '/webhooks/customers-data-request') {
          return sendJson(res, 200, {
            ok: true,
            topic: 'customers/data_request',
          });
        }

        if (pathname === '/webhooks/customers-redact') {
          const email = String(payload.customer?.email || '').toLowerCase();
          if (shop && email) {
            const t = store.getTenant(shop);
            store.upsertTenant(shop, {
              backInStock: t.backInStock.filter(
                (b) => b.email.toLowerCase() !== email
              ),
              orderActions: t.orderActions.map((oa) =>
                String(oa.customerEmail || '').toLowerCase() === email
                  ? { ...oa, customerEmail: '[redacted]' }
                  : oa
              ),
            });
          }
          return sendJson(res, 200, { ok: true, topic: 'customers/redact' });
        }

        if (pathname === '/webhooks/shop-redact') {
          if (shop) {
            store.deleteTenant(shop);
          }
          return sendJson(res, 200, { ok: true, topic: 'shop/redact' });
        }
      }

      // --- Merchant Admin Dashboard APIs ---
      if (pathname === '/api/merchant/overview' && req.method === 'GET') {
        const shop = resolveShopParam(reqUrl);
        const tenant = store.getTenant(shop);
        return sendJson(res, 200, {
          shop: tenant.shop,
          installed: tenant.installed,
          hasStorefrontToken: Boolean(tenant.storefrontAccessToken),
          plan: tenant.plan,
          subscriptionStatus: tenant.subscriptionStatus,
          stats: {
            orderActions: tenant.orderActions.length,
            reviews: tenant.reviews.length,
            backInStock: tenant.backInStock.length,
            notifications: tenant.notifications.length,
          },
          oauthConfigured: Boolean(apiKey && apiSecret),
        });
      }

      if (pathname === '/api/merchant/config' && req.method === 'GET') {
        const shop = resolveShopParam(reqUrl);
        return sendJson(res, 200, store.getTenant(shop).remoteConfig);
      }

      if (pathname === '/api/merchant/config' && req.method === 'PUT') {
        const shop = resolveShopParam(reqUrl);
        const body = JSON.parse((await readRawBody(req)).toString('utf8') || '{}');
        const updated = store.updateTenantConfig(shop, body);
        return sendJson(res, 200, updated.remoteConfig);
      }

      if (pathname === '/api/merchant/order-actions' && req.method === 'GET') {
        const shop = resolveShopParam(reqUrl);
        const t = store.getTenant(shop);
        return sendJson(res, 200, {
          items: t.orderActions,
          reviews: t.reviews,
          backInStock: t.backInStock,
        });
      }

      if (
        pathname.startsWith('/api/merchant/order-actions/') &&
        req.method === 'PATCH'
      ) {
        const shop = resolveShopParam(reqUrl);
        const id = decodeURIComponent(
          pathname.replace('/api/merchant/order-actions/', '')
        );
        const body = JSON.parse((await readRawBody(req)).toString('utf8') || '{}');
        const updated = store.updateOrderAction(shop, id, body);
        if (!updated) return sendJson(res, 404, { error: 'Not found' });
        return sendJson(res, 200, updated);
      }

      if (pathname === '/api/merchant/notifications' && req.method === 'GET') {
        const shop = resolveShopParam(reqUrl);
        return sendJson(res, 200, {
          items: store.getTenant(shop).notifications,
        });
      }

      if (pathname === '/api/merchant/notifications' && req.method === 'POST') {
        const shop = resolveShopParam(reqUrl);
        const body = JSON.parse((await readRawBody(req)).toString('utf8') || '{}');
        if (!body.title || !body.body) {
          return sendJson(res, 400, { error: 'title and body are required' });
        }
        return sendJson(res, 201, store.addNotification(shop, body));
      }

      if (pathname === '/api/merchant/billing/plans' && req.method === 'GET') {
        return sendJson(res, 200, { plans: Object.values(BILLING_PLANS) });
      }

      if (
        pathname === '/api/merchant/billing/subscribe' &&
        req.method === 'POST'
      ) {
        const shop = resolveShopParam(reqUrl);
        const body = JSON.parse((await readRawBody(req)).toString('utf8') || '{}');
        const plan = BILLING_PLANS[body.planId];
        if (!plan) return sendJson(res, 400, { error: 'Invalid planId' });

        const tenant = store.getTenant(shop);

        if (plan.type === 'free') {
          store.upsertTenant(shop, {
            plan: 'free',
            subscriptionStatus: 'FREE_ACTIVE',
          });
          return sendJson(res, 200, {
            mode: 'free',
            plan: 'free',
            message: 'Free Forever plan is active — all app features unlocked!',
          });
        }

        // One-time $50 publishing setup fee
        const pubRequest = store.addPublishingRequest(shop, body);

        if (!tenant.adminAccessToken) {
          store.upsertTenant(shop, {
            plan: plan.id,
            subscriptionStatus: 'SETUP_REQUESTED_PREVIEW',
          });
          return sendJson(res, 200, {
            mode: 'preview',
            plan: plan.id,
            request: pubRequest,
            message:
              'Publishing request saved ($50 one-time setup). Install via Shopify OAuth on your live HTTPS URL to pay securely via Shopify.',
          });
        }

        const returnUrl = `${appUrl}/?shop=${encodeURIComponent(
          tenant.shop
        )}&plan=${plan.id}&requestId=${encodeURIComponent(pubRequest.id)}`;
        const result =
          plan.type === 'one_time'
            ? await createOneTimePublishingCharge(
                tenant.shop,
                tenant.adminAccessToken,
                plan,
                returnUrl,
                billingTestMode
              )
            : await createBillingSubscription(
                tenant.shop,
                tenant.adminAccessToken,
                plan,
                returnUrl,
                billingTestMode
              );

        store.upsertTenant(shop, {
          plan: plan.id,
          subscriptionStatus: 'PENDING_CONFIRMATION',
        });
        return sendJson(res, 200, {
          mode: 'shopify_billing',
          confirmationUrl: result.confirmationUrl,
          request: pubRequest,
        });
      }

      if (pathname === '/api/merchant/export-config' && req.method === 'GET') {
        const shop = resolveShopParam(reqUrl);
        const tenant = store.getTenant(shop);
        const cfg = {
          ...tenant.remoteConfig,
          adminApiUrl: appUrl,
        };
        const tsSnippet = `// Paste into src/config/storeConfig.ts for ${tenant.shop}\nexport const DEFAULT_STORE_CONFIG = ${JSON.stringify(
          cfg,
          null,
          2
        )};\n`;
        return sendJson(res, 200, {
          shop: tenant.shop,
          configJson: cfg,
          storeConfigTs: tsSnippet,
          easCommands: [
            'npx eas-cli build -p android --profile production',
            'npx eas-cli build -p ios --profile production',
          ],
        });
      }

      // --- Public Mobile App Multi-Tenant OTA Endpoints (consumed by Expo app) ---
      if (pathname === '/api/remote-config' && req.method === 'GET') {
        const shop = resolveShopParam(reqUrl);
        return sendJson(res, 200, store.getTenant(shop).remoteConfig);
      }

      if (pathname === '/api/notifications' && req.method === 'GET') {
        const shop = resolveShopParam(reqUrl);
        return sendJson(res, 200, {
          items: store.getTenant(shop).notifications,
        });
      }

      if (pathname === '/api/reviews' && req.method === 'GET') {
        const shop = resolveShopParam(reqUrl);
        const handle = reqUrl.searchParams.get('handle');
        const reviews = store.getTenant(shop).reviews;
        return sendJson(res, 200, {
          items: handle
            ? reviews.filter((r) => r.productHandle === handle)
            : reviews,
        });
      }

      if (pathname === '/api/reviews' && req.method === 'POST') {
        const shop = resolveShopParam(reqUrl);
        const body = JSON.parse((await readRawBody(req)).toString('utf8') || '{}');
        if (!body.productHandle || !body.rating) {
          return sendJson(res, 400, {
            error: 'productHandle and rating are required',
          });
        }
        return sendJson(res, 201, store.addReview(shop, body));
      }

      if (pathname === '/api/back-in-stock' && req.method === 'POST') {
        const shop = resolveShopParam(reqUrl);
        const body = JSON.parse((await readRawBody(req)).toString('utf8') || '{}');
        if (!body.email || !body.productTitle) {
          return sendJson(res, 400, {
            error: 'email and productTitle are required',
          });
        }
        return sendJson(res, 201, store.addBackInStock(shop, body));
      }

      if (pathname === '/api/order-actions' && req.method === 'POST') {
        const shop = resolveShopParam(reqUrl);
        const body = JSON.parse((await readRawBody(req)).toString('utf8') || '{}');
        return sendJson(res, 201, store.addOrderAction(shop, body));
      }

      // --- Embedded Shopify Merchant Dashboard UI ---
      if (pathname === '/' || pathname === '/index.html') {
        const shop = normalizeShop(reqUrl.searchParams.get('shop') || '');
        const headers = {};
        if (isValidShopDomain(shop)) {
          headers['Content-Security-Policy'] =
            `frame-ancestors https://${shop} https://admin.shopify.com;`;
        }
        const htmlPath = path.join(publicDir, 'index.html');
        if (fs.existsSync(htmlPath)) {
          return sendHtml(
            res,
            200,
            fs.readFileSync(htmlPath, 'utf8'),
            headers
          );
        }
      }

      return sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      return sendJson(res, 500, {
        error: err?.message || 'Internal server error',
      });
    }
  });
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  const port = Number(process.env.PORT || 4100);
  const server = createSaasServer();
  server.listen(port, () => {
    console.log(`ShopNative SaaS App running at http://localhost:${port}`);
  });
}

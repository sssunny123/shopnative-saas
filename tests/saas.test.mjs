import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  isValidShopDomain,
  verifyOAuthHmac,
  verifyWebhookHmac,
} from '../src/crypto.mjs';
import { createSaasServer } from '../src/server.mjs';

const TEST_API_KEY = 'test_client_id_123';
const TEST_API_SECRET = 'test_client_secret_xyz';

function signOAuthQuery(params, secret) {
  const entries = Object.entries(params).sort(([a], [b]) => a.localeCompare(b));
  const msg = entries.map(([k, v]) => `${k}=${v}`).join('&');
  return crypto.createHmac('sha256', secret).update(msg, 'utf8').digest('hex');
}

function signWebhookBody(bodyString, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(Buffer.from(bodyString, 'utf8'))
    .digest('base64');
}

test('isValidShopDomain validates .myshopify.com hosts only', () => {
  assert.equal(isValidShopDomain('alpha-store.myshopify.com'), true);
  assert.equal(isValidShopDomain('evil.com'), false);
  assert.equal(isValidShopDomain('alpha.myshopify.com.evil.com'), false);
});

test('verifyOAuthHmac accepts valid signatures and rejects tampered params', () => {
  const raw = {
    code: 'auth_code_123',
    shop: 'alpha-store.myshopify.com',
    state: 'nonce_abc',
    timestamp: '1700000000',
  };
  const hmac = signOAuthQuery(raw, TEST_API_SECRET);
  const validParams = new URLSearchParams({ ...raw, hmac });
  assert.equal(verifyOAuthHmac(validParams, TEST_API_SECRET), true);

  const tampered = new URLSearchParams({ ...raw, shop: 'other.myshopify.com', hmac });
  assert.equal(verifyOAuthHmac(tampered, TEST_API_SECRET), false);
});

test('SaaS server OAuth redirect, multi-tenant isolation, GDPR webhooks, CSP & billing', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shopify-saas-test-'));
  const dbPath = path.join(tempDir, 'tenants.json');
  const server = createSaasServer({
    apiKey: TEST_API_KEY,
    apiSecret: TEST_API_SECRET,
    appUrl: 'https://saas.example.com',
    dbPath,
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Health & Privacy compliance route
    const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.oauthConfigured, true);

    const privacyRes = await fetch(`${baseUrl}/privacy`);
    assert.equal(privacyRes.status, 200);
    const privacyHtml = await privacyRes.text();
    assert.ok(privacyHtml.includes('Privacy Policy'));

    const docsRes = await fetch(`${baseUrl}/docs`);
    assert.equal(docsRes.status, 200);
    const docsHtml = await docsRes.text();
    assert.ok(docsHtml.includes('$50'));

    // 2. OAuth /auth redirect
    const authRes = await fetch(
      `${baseUrl}/auth?shop=alpha-store.myshopify.com`,
      { redirect: 'manual' }
    );
    assert.equal(authRes.status, 302);
    const loc = authRes.headers.get('location') || '';
    assert.ok(loc.startsWith('https://alpha-store.myshopify.com/admin/oauth/authorize'));
    assert.ok(loc.includes(`client_id=${TEST_API_KEY}`));

    // 3. Embedded Admin CSP frame-ancestors header
    const embedRes = await fetch(`${baseUrl}/?shop=alpha-store.myshopify.com`);
    assert.equal(embedRes.status, 200);
    const csp = embedRes.headers.get('content-security-policy') || '';
    assert.ok(csp.includes('frame-ancestors https://alpha-store.myshopify.com https://admin.shopify.com;'));

    // 4. Multi-tenant isolation (alpha vs beta)
    await fetch(`${baseUrl}/api/merchant/config?shop=alpha.myshopify.com`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brand: { appName: 'Alpha Wear', accentColor: '#DC2626' } }),
    });
    await fetch(`${baseUrl}/api/merchant/config?shop=beta.myshopify.com`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brand: { appName: 'Beta Tech', accentColor: '#16A34A' } }),
    });

    const alphaCfg = await fetch(`${baseUrl}/api/remote-config?shop=alpha.myshopify.com`).then((r) => r.json());
    const betaCfg = await fetch(`${baseUrl}/api/remote-config?shop=beta.myshopify.com`).then((r) => r.json());
    assert.equal(alphaCfg.brand.appName, 'Alpha Wear');
    assert.equal(betaCfg.brand.appName, 'Beta Tech');

    // 5. Export config & billing plans (Free $0 + $50 One-Time Publishing Setup)
    const plansData = await fetch(`${baseUrl}/api/merchant/billing/plans`).then((r) => r.json());
    assert.equal(plansData.plans.length, 2);
    assert.equal(plansData.plans[0].price, 0);
    assert.equal(plansData.plans[1].price, 50);
    assert.equal(plansData.plans[1].type, 'one_time');

    const setupRes = await fetch(
      `${baseUrl}/api/merchant/billing/subscribe?shop=alpha.myshopify.com`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: 'publish_setup',
          contactEmail: 'founder@alpha.com',
          platforms: 'Android + iOS',
        }),
      }
    );
    assert.equal(setupRes.status, 200);
    const setupData = await setupRes.json();
    assert.equal(setupData.plan, 'publish_setup');
    assert.equal(setupData.request.feeUsd, 50);

    const exportData = await fetch(
      `${baseUrl}/api/merchant/export-config?shop=alpha.myshopify.com`
    ).then((r) => r.json());
    assert.ok(exportData.storeConfigTs.includes('Alpha Wear'));

    // 6. Mandatory webhooks: reject invalid HMAC (401), accept valid HMAC (200)
    const badWh = await fetch(`${baseUrl}/webhooks/customers-redact`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Hmac-Sha256': 'invalid_sig',
      },
      body: JSON.stringify({ shop_domain: 'alpha.myshopify.com' }),
    });
    assert.equal(badWh.status, 401);

    const topics = [
      '/webhooks/app-uninstalled',
      '/webhooks/customers-data-request',
      '/webhooks/customers-redact',
      '/webhooks/shop-redact',
    ];
    for (const topicPath of topics) {
      const payload = JSON.stringify({
        shop_domain: 'alpha.myshopify.com',
        customer: { email: 'buyer@example.com' },
      });
      const sig = signWebhookBody(payload, TEST_API_SECRET);
      assert.equal(verifyWebhookHmac(Buffer.from(payload), sig, TEST_API_SECRET), true);

      const okRes = await fetch(`${baseUrl}${topicPath}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Shop-Domain': 'alpha.myshopify.com',
          'X-Shopify-Hmac-Sha256': sig,
        },
        body: payload,
      });
      assert.equal(okRes.status, 200, `Expected 200 for ${topicPath}`);
    }
  } finally {
    await new Promise((resolve) => server.close(() => resolve()));
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

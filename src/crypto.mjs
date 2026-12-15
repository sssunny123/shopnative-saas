import crypto from 'node:crypto';

const SHOP_DOMAIN_RE = /^[a-zA-Z0-9][a-zA-Z0-9-]*\.myshopify\.com$/;

export function isValidShopDomain(shop) {
  if (!shop || typeof shop !== 'string') return false;
  return SHOP_DOMAIN_RE.test(shop.trim().toLowerCase());
}

export function normalizeShop(shop) {
  if (!shop || typeof shop !== 'string') return '';
  return shop
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0];
}

export function generateNonce() {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Verifies Shopify OAuth query string HMAC-SHA256 signature using timingSafeEqual.
 */
export function verifyOAuthHmac(searchParams, apiSecret) {
  if (!apiSecret) return false;
  const hmac = searchParams.get('hmac');
  if (!hmac) return false;

  const entries = [];
  for (const [key, value] of searchParams.entries()) {
    if (key === 'hmac' || key === 'signature') continue;
    entries.push([key, value]);
  }
  entries.sort(([a], [b]) => a.localeCompare(b));
  const message = entries.map(([k, v]) => `${k}=${v}`).join('&');

  const expectedHex = crypto
    .createHmac('sha256', apiSecret)
    .update(message, 'utf8')
    .digest('hex');

  const actualBuf = Buffer.from(hmac, 'utf8');
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

/**
 * Verifies Shopify Webhook X-Shopify-Hmac-Sha256 header (base64) over raw request body.
 */
export function verifyWebhookHmac(rawBodyBuffer, hmacHeader, apiSecret) {
  if (!apiSecret || !hmacHeader) return false;
  const expectedBase64 = crypto
    .createHmac('sha256', apiSecret)
    .update(rawBodyBuffer)
    .digest('base64');

  const actualBuf = Buffer.from(String(hmacHeader).trim(), 'utf8');
  const expectedBuf = Buffer.from(expectedBase64, 'utf8');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

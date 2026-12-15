import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeShop } from './crypto.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createDefaultTenant(shop) {
  const cleanShop = normalizeShop(shop);
  const storeSlug = cleanShop.replace('.myshopify.com', '');
  const titleName =
    storeSlug
      .split('-')
      .filter(Boolean)
      .map((w) => w[0].toUpperCase() + w.slice(1))
      .join(' ') || 'My Shopify App';

  return {
    shop: cleanShop,
    adminAccessToken: '',
    storefrontAccessToken: '',
    installed: false,
    installedAt: null,
    uninstalledAt: null,
    plan: 'free',
    subscriptionStatus: 'FREE_ACTIVE',
    publishingRequests: [],
    remoteConfig: {
      storeDomain: cleanShop === 'demo.myshopify.com' ? 'mock.shop' : cleanShop,
      storefrontAccessToken: '',
      apiVersion: '2025-01',
      freeShippingThreshold: 75,
      orderActionsWebhookUrl: '',
      brand: {
        appName: titleName,
        tagline: 'Native Mobile Shopping',
        primaryColor: '#FF3D71',
        accentColor: '#7C3AED',
        defaultCurrency: 'USD',
        currencySymbol: '$',
        supportEmail: `support@${storeSlug || 'store'}.com`,
        supportWhatsApp: '+1-800-555-0199',
        shippingNote: 'Free express shipping on orders over $75.',
        returnPolicyNote: '30-day hassle-free returns and exchanges.',
      },
      design: {
        preset: 'sunset',
        gradientStart: '#FF3D71',
        gradientEnd: '#FF8A00',
        cardStyle: 'elevated',
        radiusStyle: 'rounded',
        heroStyle: 'editorial',
        tabBarStyle: 'floating-pill',
        categoryStyle: 'story-rings',
        homeSections: [
          { id: 'hero', label: 'Hero Banners', enabled: true },
          { id: 'shortcuts', label: 'Quick Actions', enabled: true },
          { id: 'categories', label: 'Category Stories', enabled: true },
          { id: 'flashSale', label: 'Flash Countdown', enabled: true },
          { id: 'bestSellers', label: 'Best Sellers', enabled: true },
          { id: 'spinWheel', label: 'Spin & Win Promo', enabled: true },
          { id: 'recentlyViewed', label: 'Recently Viewed', enabled: true },
          { id: 'newArrivals', label: 'New Arrivals', enabled: true },
        ],
      },
      announcementBar: {
        enabled: true,
        text: 'Welcome to our Mobile App • Free Shipping $75+',
      },
      flashSale: {
        enabled: true,
        title: 'App-Exclusive Flash Drop',
        subtitle: 'Limited-time savings inside the mobile app',
        endsAtIso: new Date(Date.now() + 1000 * 60 * 60 * 48).toISOString(),
        targetCollectionHandle: 'all',
        badgeText: 'APP EXCLUSIVE',
      },
      homeBanners: [
        {
          id: 'hero-1',
          badge: 'NEW ARRIVALS',
          title: 'Shop the Latest Drop',
          subtitle: 'Fast native mobile shopping directly from Shopify.',
          ctaLabel: 'Shop Now',
          targetCollectionHandle: 'all',
          imageUrl:
            'https://cdn.shopify.com/s/files/1/0688/1755/1382/collections/cd_three_quarter_zip.jpg?v=1675456503',
          backgroundColor: '#0F172A',
          textColor: '#FFFFFF',
        },
      ],
      features: {
        enableWishlist: true,
        enableSearch: true,
        enableCustomerAccounts: true,
        enableDiscountCodes: true,
        enableDarkModeToggle: true,
        enableStoreSwitcher: false,
        enableSpinWheel: true,
        enableLoyalty: true,
      },
      integrations: {
        ga4MeasurementId: '',
        metaAppId: '',
        klaviyoPublicKey: '',
        whatsappNumber: '',
        liveChatUrl: '',
        shiprocketEnabled: false,
        judgeMeShopDomain: '',
      },
    },
    orderActions: [],
    reviews: [],
    backInStock: [],
    notifications: [
      {
        id: 'welcome-1',
        title: `Welcome to ${titleName}`,
        body: 'Use code APP10 for 10% off your first mobile app order.',
        promoCode: 'APP10',
        category: 'promo',
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

export class TenantStore {
  constructor(dbPath) {
    this.dbPath = dbPath || path.join(__dirname, '..', 'data', 'tenants.json');
  }

  _readAll() {
    try {
      if (!fs.existsSync(this.dbPath)) {
        fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
        const seed = {
          tenants: {
            'demo.myshopify.com': createDefaultTenant('demo.myshopify.com'),
          },
        };
        fs.writeFileSync(this.dbPath, JSON.stringify(seed, null, 2), 'utf8');
        return seed;
      }
      const parsed = JSON.parse(fs.readFileSync(this.dbPath, 'utf8'));
      return { tenants: parsed.tenants || {} };
    } catch {
      return { tenants: {} };
    }
  }

  _writeAll(data) {
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    fs.writeFileSync(this.dbPath, JSON.stringify(data, null, 2), 'utf8');
  }

  getTenant(shop) {
    const key = normalizeShop(shop) || 'demo.myshopify.com';
    const db = this._readAll();
    if (!db.tenants[key]) {
      db.tenants[key] = createDefaultTenant(key);
      this._writeAll(db);
    }
    return db.tenants[key];
  }

  upsertTenant(shop, patch) {
    const key = normalizeShop(shop);
    const db = this._readAll();
    const current = db.tenants[key] || createDefaultTenant(key);
    const next = {
      ...current,
      ...patch,
      shop: key,
    };
    db.tenants[key] = next;
    this._writeAll(db);
    return next;
  }

  deleteTenant(shop) {
    const key = normalizeShop(shop);
    const db = this._readAll();
    if (db.tenants[key]) {
      delete db.tenants[key];
      this._writeAll(db);
      return true;
    }
    return false;
  }

  listTenants() {
    const db = this._readAll();
    return Object.values(db.tenants);
  }

  updateTenantConfig(shop, patch) {
    const tenant = this.getTenant(shop);
    const currentRemote = tenant.remoteConfig;
    const merged = {
      ...currentRemote,
      ...patch,
      brand: { ...currentRemote.brand, ...(patch.brand || {}) },
      design: {
        ...(currentRemote.design || {
          preset: 'sunset',
          gradientStart: '#FF3D71',
          gradientEnd: '#FF8A00',
          cardStyle: 'elevated',
          radiusStyle: 'rounded',
          heroStyle: 'editorial',
          tabBarStyle: 'floating-pill',
          categoryStyle: 'story-rings',
          homeSections: [
            { id: 'hero', label: 'Hero Banners', enabled: true },
            { id: 'shortcuts', label: 'Quick Actions', enabled: true },
            { id: 'categories', label: 'Category Stories', enabled: true },
            { id: 'flashSale', label: 'Flash Countdown', enabled: true },
            { id: 'bestSellers', label: 'Best Sellers', enabled: true },
            { id: 'spinWheel', label: 'Spin & Win Promo', enabled: true },
            { id: 'recentlyViewed', label: 'Recently Viewed', enabled: true },
            { id: 'newArrivals', label: 'New Arrivals', enabled: true },
          ],
        }),
        ...(patch.design || {}),
      },
      announcementBar: {
        ...currentRemote.announcementBar,
        ...(patch.announcementBar || {}),
      },
      flashSale: {
        ...currentRemote.flashSale,
        ...(patch.flashSale || {}),
      },
      features: { ...currentRemote.features, ...(patch.features || {}) },
      integrations: {
        ...currentRemote.integrations,
        ...(patch.integrations || {}),
      },
    };
    return this.upsertTenant(tenant.shop, { remoteConfig: merged });
  }

  addOrderAction(shop, payload) {
    const tenant = this.getTenant(shop);
    const record = {
      id: `oa-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      status: 'pending',
      createdAt: new Date().toISOString(),
      ...payload,
    };
    tenant.orderActions.unshift(record);
    this.upsertTenant(tenant.shop, { orderActions: tenant.orderActions });
    return record;
  }

  updateOrderAction(shop, id, patch) {
    const tenant = this.getTenant(shop);
    const idx = tenant.orderActions.findIndex((x) => x.id === id);
    if (idx === -1) return null;
    tenant.orderActions[idx] = {
      ...tenant.orderActions[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.upsertTenant(tenant.shop, { orderActions: tenant.orderActions });
    return tenant.orderActions[idx];
  }

  addReview(shop, payload) {
    const tenant = this.getTenant(shop);
    const review = {
      id: `rev-${Date.now()}`,
      productHandle: String(payload.productHandle),
      author: String(payload.author || 'Verified Shopper'),
      rating: Math.min(5, Math.max(1, Number(payload.rating))),
      title: String(payload.title || ''),
      body: String(payload.body || ''),
      verified: Boolean(payload.verified ?? true),
      createdAt: new Date().toISOString(),
    };
    tenant.reviews.unshift(review);
    this.upsertTenant(tenant.shop, { reviews: tenant.reviews });
    return review;
  }

  addBackInStock(shop, payload) {
    const tenant = this.getTenant(shop);
    const entry = {
      id: `bis-${Date.now()}`,
      email: String(payload.email),
      productHandle: String(payload.productHandle || ''),
      productTitle: String(payload.productTitle),
      variantTitle: String(payload.variantTitle || 'Default'),
      createdAt: new Date().toISOString(),
    };
    tenant.backInStock.unshift(entry);
    this.upsertTenant(tenant.shop, { backInStock: tenant.backInStock });
    return entry;
  }

  addNotification(shop, payload) {
    const tenant = this.getTenant(shop);
    const notif = {
      id: `notif-${Date.now()}`,
      title: String(payload.title),
      body: String(payload.body),
      promoCode: payload.promoCode ? String(payload.promoCode) : undefined,
      targetRoute: payload.targetRoute ? String(payload.targetRoute) : undefined,
      category: payload.category || 'promo',
      createdAt: new Date().toISOString(),
    };
    tenant.notifications.unshift(notif);
    this.upsertTenant(tenant.shop, { notifications: tenant.notifications });
    return notif;
  }

  addPublishingRequest(shop, payload) {
    const tenant = this.getTenant(shop);
    const list = Array.isArray(tenant.publishingRequests)
      ? tenant.publishingRequests
      : [];
    const req = {
      id: `pub-${Date.now()}`,
      shop: tenant.shop,
      contactEmail: String(payload.contactEmail || ''),
      appName: String(payload.appName || tenant.remoteConfig.brand.appName),
      logoUrl: String(payload.logoUrl || ''),
      platforms: String(payload.platforms || 'Android + iOS'),
      notes: String(payload.notes || ''),
      feeUsd: 50,
      status: 'requested',
      createdAt: new Date().toISOString(),
    };
    list.unshift(req);
    this.upsertTenant(tenant.shop, { publishingRequests: list });
    return req;
  }
}

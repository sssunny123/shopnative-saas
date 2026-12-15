# Shopify App Store Launch Guide (Option B — Multi-Tenant SaaS)

This guide explains how to deploy **ShopNative SaaS** (`shopify-saas-app/`) to a public HTTPS URL and submit it to the **Shopify App Store** using your `mukul.20061` email.

---

## Step 1: Deploy `shopify-saas-app` to a Free HTTPS Server (Render / Railway)

Shopify **requires a live HTTPS URL** for OAuth callbacks, embedded Admin iframe loading, and mandatory GDPR webhooks.

1. Push this project folder (`shopify-native-app`) to a **GitHub** repo (sign in with `mukul.20061`).
2. Create a free account on **Render.com** (or **Railway.app**) and click **New > Web Service**.
3. Connect your GitHub repo:
   - **Start Command:** `node shopify-saas-app/src/server.mjs`
   - **Health Check Path:** `/api/health`
4. Deploy and copy your live HTTPS URL (for example: `https://shopnative-saas.onrender.com`).

---

## Step 2: Create Your App in Shopify Partners (`partners.shopify.com`)

1. Sign up / log in at **https://partners.shopify.com** using `mukul.20061`.
2. Go to **Apps > Create app > Create app manually**.
3. Name it **ShopNative Mobile App Builder**.
4. Copy your **Client ID** (`SHOPIFY_API_KEY`) and **Client Secret** (`SHOPIFY_API_SECRET`).
5. Paste them into Render's **Environment Variables**:
   - `SHOPIFY_API_KEY` = your Client ID
   - `SHOPIFY_API_SECRET` = your Client Secret
   - `APP_URL` = `https://shopnative-saas.onrender.com`
   - `BILLING_TEST_MODE` = `true` (switch to `false` when going live)

---

## Step 3: Configure App Setup URLs in Shopify Partners

In your Shopify Partner Dashboard > **App setup**:
- **App URL:** `https://shopnative-saas.onrender.com`
- **Allowed redirection URL(s):** `https://shopnative-saas.onrender.com/auth/callback`
- **Embedded app:** Enabled (`true`)
- **Mandatory GDPR Webhooks:**
  - Customer data request endpoint: `https://shopnative-saas.onrender.com/webhooks/customers-data-request`
  - Customer data erasure endpoint: `https://shopnative-saas.onrender.com/webhooks/customers-redact`
  - Shop data erasure endpoint: `https://shopnative-saas.onrender.com/webhooks/shop-redact`
- **Privacy Policy URL (for App Listing):** `https://shopnative-saas.onrender.com/privacy`
- **Support URL:** `https://shopnative-saas.onrender.com/support`

*(Or update `shopify-saas-app/shopify.app.toml` with your Client ID & URL and run `npx @shopify/cli app deploy`.)*

---

## Step 4: Test on a Free Development Store & Submit for Review

1. In Shopify Partners > **Stores > Add store > Create development store** (free).
2. In your App > **Distribution > Test on development store**, install it on your test store.
3. Verify inside Shopify Admin:
   - OAuth completes and auto-creates a Storefront Access Token.
   - Changing colors/banners in **Design & Branding** updates the live preview and `/api/remote-config?shop=your-test-store.myshopify.com`.
   - Clicking **Select Plan** triggers Shopify's Billing confirmation screen (`test: true`).
4. Prepare App Listing assets (1200×1200 icon, screenshots, demo screencast, test store credentials) and click **Submit app for review** in Shopify Partners!

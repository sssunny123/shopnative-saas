# Shopify App Store Listing — Ready-to-Paste Submission Copy

Copy and paste these exact details when submitting **ShopNative Mobile App Builder** in your **Shopify Partners Dashboard** (`partners.shopify.com`).

---

## 1. Basic App Listing Info
- **App Name:** `ShopNative: Free Mobile App`
- **App Handle:** `shopnative-mobile-app`
- **Tagline (Subtitle):** `Turn your Shopify store into a native iOS & Android app — free forever.`
- **Category:** `Store design` > `Mobile app builders`
- **Languages:** `English`

---

## 2. Pricing Details (Shopify App Store Listing)
- **Pricing Model:** `Free to install` *(External / One-Time optional setup charge)*
- **Pricing Headline:** `Free forever ($0/mo) — Optional $50 one-time store publishing setup`
- **Plan 1 (Free Forever — $0/month):**
  - Full native iOS & Android mobile app builder
  - Auto-provisioned Storefront API token & live catalog sync
  - Live OTA branding, flash sale timers, Spin-to-Win & loyalty rewards
  - Self-serve order cancel/return portal & push inbox broadcasts
  - Exportable `storeConfig.ts` for free self-service builds
- **Optional Setup Fee ($50 One-Time via Shopify Billing):**
  - Done-for-you Android (`.aab`) & iOS (`.ipa`) build + Google Play & Apple App Store submission support

---

## 3. Short Description (App Card)
> Build a 100% native iOS & Android shopping app for your Shopify store — $0/month forever. Customize live OTA branding, flash sales, loyalty, and order returns. Optional $50 setup fee for Play Store & App Store publishing.

---

## 4. Full Description (App Details)
> **Launch a Real Native Mobile App for Your Shopify Store — Free Forever ($0/month)**
>
> Stop losing mobile shoppers to slow mobile websites or basic WebView wrappers. **ShopNative** connects directly to Shopify's Storefront API to power a blazing-fast, 100% native iOS & Android shopping app.
>
> **Why Merchants Love ShopNative:**
> - **100% Free Forever ($0/month, 0% commission):** Every core mobile commerce feature is included free.
> - **Real-Time OTA Design Studio:** Update app colors, announcement bars, banners, and flash sale countdown timers right inside Shopify Admin with a live mobile preview — no app store rebuild needed.
> - **Built to Convert:** Multi-facet filters, size guides, pincode/COD checker, dynamic free-shipping progress bar, BOPIS store pickup, coupons, Spin-to-Win wheel, and loyalty points.
> - **Self-Serve Order Management:** Customers can track shipments, reorder in 1 tap, and submit Cancel, Return, or Exchange requests that appear directly in your Shopify Admin queue.
> - **Optional $50 One-Time Publishing Setup:** Build it yourself for free using our exported config, or let our team handle your Android & iOS store builds and submission for a flat $50 one-time fee.

---

## 5. Key Benefits (3 Bullet Points)
1. **Free Forever ($0/mo):** Launch a native Android & iOS mobile app without expensive $200–$500/mo SaaS subscriptions.
2. **Instant OTA Updates:** Change branding, flash sale timers, and send push inbox promos live from Shopify Admin.
3. **Optional $50 Store Launch:** Export your app config free anytime, or pay a one-time $50 setup fee for done-for-you Play Store & App Store submission.

---

## 6. URLs & Technical Compliance (Replace `YOUR_DOMAIN` with Render/Railway URL)
- **App URL:** `https://YOUR_DOMAIN`
- **Allowed Redirection URL:** `https://YOUR_DOMAIN/auth/callback`
- **Privacy Policy URL:** `https://YOUR_DOMAIN/privacy`
- **Support / Help URL:** `https://YOUR_DOMAIN/support`
- **Merchant Documentation URL:** `https://YOUR_DOMAIN/docs`
- **GDPR Webhooks:**
  - `customers/data_request`: `https://YOUR_DOMAIN/webhooks/customers-data-request`
  - `customers/redact`: `https://YOUR_DOMAIN/webhooks/customers-redact`
  - `shop/redact`: `https://YOUR_DOMAIN/webhooks/shop-redact`
  - `app/uninstalled`: `https://YOUR_DOMAIN/webhooks/app-uninstalled`

---

## 7. App Review Instructions (For Shopify Reviewer)
> 1. Install the app on a test development store via OAuth (`/auth?shop=...`).
> 2. Notice the app automatically provisions a Storefront Access Token and loads inside Shopify Admin (`Design & Branding`, `Orders & Returns`, `Push & Reviews`, `Plans & Billing`, `Build & Publish`).
> 3. Use **Design & Branding (OTA)** to change the app name/colors and click **Publish OTA Changes** — verify the live preview updates and `/api/remote-config?shop=<test-shop>` returns the updated JSON.
> 4. Open **Plans & Billing** — the **Free Forever ($0)** plan is active by default, and merchants can optionally request the **$50 One-Time Publishing Setup** (`appPurchaseOneTimeCreate` in test mode).

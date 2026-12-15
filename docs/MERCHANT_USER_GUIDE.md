# ShopNative Mobile App Builder — Merchant User Guide

Welcome to **ShopNative Mobile App Builder**! Turn your Shopify store into a fast, **100% native iOS & Android mobile shopping app** (never a slow WebView wrapper) — **completely free forever**.

---

## Pricing & Plans

| Plan | Cost | What's Included |
| :--- | :--- | :--- |
| **Free Forever** | **\$0 / month** | Full native Android & iOS app builder, automatic Storefront API token provisioning, OTA branding/colors/banners, flash sale timers, Spin-to-Win, loyalty rewards, BOPIS store pickup, self-serve order cancel/return portal, push inbox broadcasts, and self-service `storeConfig.ts` export. |
| **Done-For-You Store Publishing** | **\$50 one-time setup fee** *(Optional)* | Want us to build, sign, and submit your Android (`.aab`) and iOS (`.ipa`) apps to Google Play Store and Apple App Store for you? Order our one-time \$50 setup directly inside **Plans & Billing**. |

---

## Step-by-Step Setup

### 1. Install on Your Shopify Store (1-Click)
1. Click **Add app** from the Shopify App Store (or launch `/auth?shop=your-store.myshopify.com`).
2. Approve the requested Storefront & Order read permissions.
3. ShopNative **automatically provisions** your Storefront API access token and registers the uninstall webhook — no manual API copying required.

### 2. Customize Your App Design (Live OTA Sync)
Open **Design & Branding (OTA)** inside Shopify Admin:
- Set your **Mobile App Name**, **Primary Color**, and **Accent Color** (updates the live phone preview in real time).
- Customize the **Announcement Bar**, **Free Shipping Progress Bar Threshold**, and **Flash Sale Countdown Timer**.
- Toggle features like Spin-to-Win, Loyalty Rewards, Wishlist, and Discount Codes on or off.
- Click **Publish OTA Changes** — your mobile app updates immediately without a Play Store or App Store resubmission.

### 3. Manage Orders, Reviews & Notifications
- **Orders & Returns:** Approve or reject customer Cancel, Return, and Exchange requests from one queue.
- **Push & Reviews:** Broadcast promo codes and drop alerts directly to your mobile app's Notification Center, and view customer reviews and back-in-stock signups.

### 4. Launch on Google Play & Apple App Store
You have two options:
- **Option 1 — Self-Build (100% Free):** Open the **Build & Publish** tab, copy your auto-generated `storeConfig.ts`, paste it into the React Native Expo project, and run:
  ```bash
  npx eas-cli build -p android --profile production
  npx eas-cli build -p ios --profile production
  ```
- **Option 2 — Done-For-You Publishing (\$50 One-Time):** Open **Plans & Billing**, enter your contact email and logo URL, select your target stores (Android + iOS), and click **Order \$50 One-Time Publishing Setup**. *(Note: You will use your own Google Play Developer (\$25 one-time) and Apple Developer (\$99/year) accounts so you own 100% of your brand's apps.)*

---

## Frequently Asked Questions

**Is there any monthly fee or revenue commission?**
No. ShopNative is **\$0/month** with **0% sales commission**. You only pay Shopify's standard checkout processing fees.

**Does checkout support UPI, Apple Pay, Google Pay, Cards, and COD?**
Yes! Checkout opens your store's native Shopify checkout sheet via Chrome Custom Tab / Safari View Controller, automatically supporting every payment gateway, currency, tax rule, and discount configured in your Shopify Admin.

**How do customers delete their account (Google Play requirement)?**
Every generated mobile app includes a built-in **Account > Delete Account & Data** screen that wipes on-device tokens and submits a removal request per Google Play Data Safety guidelines.

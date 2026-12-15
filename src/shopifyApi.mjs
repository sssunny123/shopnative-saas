export const REQUIRED_SCOPES = [
  'read_products',
  'read_orders',
  'read_customers',
  'unauthenticated_read_product_listings',
  'unauthenticated_read_product_inventory',
  'unauthenticated_read_product_tags',
  'unauthenticated_read_content',
  'unauthenticated_write_checkouts',
  'unauthenticated_read_checkouts',
  'unauthenticated_read_customers',
  'unauthenticated_write_customers',
].join(',');

export const BILLING_PLANS = {
  free: {
    id: 'free',
    name: 'Free Forever Plan',
    type: 'free',
    price: 0,
    currencyCode: 'USD',
    trialDays: 0,
    badge: '100% FREE',
    features: [
      'Full Native Android & iOS Mobile App Builder',
      'Auto-Provisioned Storefront API Sync',
      'OTA Branding, Banners & Flash Sale Timers',
      'Spin-to-Win, Loyalty, Coupons & BOPIS Pickup',
      'Self-Serve Order Cancel, Return & Exchange Portal',
      'Push Inbox Broadcasts & Product Reviews',
      'Self-Service storeConfig.ts & EAS Build Export',
    ],
  },
  publish_setup: {
    id: 'publish_setup',
    name: 'App Store & Play Store Publishing Setup',
    type: 'one_time',
    price: 50,
    currencyCode: 'USD',
    trialDays: 0,
    badge: 'ONE-TIME $50 SETUP',
    features: [
      'Everything in Free Forever Plan',
      'Done-For-You Branded Android (.aab) & iOS (.ipa) Build',
      'App Icon, Adaptive Icon & Splash Screen Setup',
      'Google Play Store & Apple App Store Submission Support',
      '1-on-1 Launch Assistance until Store Approval',
    ],
  },
};

export async function exchangeCodeForToken(shop, code, apiKey, apiSecret) {
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_id: apiKey,
      client_secret: apiSecret,
      code,
    }),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Token exchange failed (${res.status}): ${txt}`);
  }
  return res.json();
}

export async function createStorefrontAccessToken(shop, adminAccessToken) {
  const res = await fetch(
    `https://${shop}/admin/api/2025-01/storefront_access_tokens.json`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Shopify-Access-Token': adminAccessToken,
      },
      body: JSON.stringify({
        storefront_access_token: {
          title: 'ShopNative Mobile App Auto Token',
        },
      }),
    }
  );
  if (!res.ok) {
    return null;
  }
  const data = await res.json();
  return data?.storefront_access_token?.access_token || null;
}

export async function registerAppUninstalledWebhook(
  shop,
  adminAccessToken,
  appUrl
) {
  if (!appUrl) return;
  const cleanUrl = appUrl.replace(/\/+$/, '');
  await fetch(`https://${shop}/admin/api/2025-01/webhooks.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': adminAccessToken,
    },
    body: JSON.stringify({
      webhook: {
        topic: 'app/uninstalled',
        address: `${cleanUrl}/webhooks/app-uninstalled`,
        format: 'json',
      },
    }),
  }).catch(() => {});
}

export async function createBillingSubscription(
  shop,
  adminAccessToken,
  plan,
  returnUrl,
  testMode = true
) {
  const mutation = `
    mutation AppSubscriptionCreate(
      $name: String!,
      $lineItems: [AppSubscriptionLineItemInput!]!,
      $returnUrl: URL!,
      $trialDays: Int,
      $test: Boolean
    ) {
      appSubscriptionCreate(
        name: $name,
        lineItems: $lineItems,
        returnUrl: $returnUrl,
        trialDays: $trialDays,
        test: $test
      ) {
        confirmationUrl
        appSubscription {
          id
          status
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const res = await fetch(
    `https://${shop}/admin/api/2025-01/graphql.json`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': adminAccessToken,
      },
      body: JSON.stringify({
        query: mutation,
        variables: {
          name: plan.name,
          returnUrl,
          trialDays: plan.trialDays,
          test: testMode,
          lineItems: [
            {
              plan: {
                appRecurringPricingDetails: {
                  price: { amount: plan.price, currencyCode: plan.currencyCode },
                  interval: 'EVERY_30_DAYS',
                },
              },
            },
          ],
        },
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Shopify Billing API HTTP ${res.status}`);
  }
  const json = await res.json();
  const payload = json?.data?.appSubscriptionCreate;
  if (payload?.userErrors?.length) {
    throw new Error(payload.userErrors.map((e) => e.message).join('; '));
  }
  return {
    confirmationUrl: payload?.confirmationUrl,
    subscription: payload?.appSubscription,
  };
}

export async function createOneTimePublishingCharge(
  shop,
  adminAccessToken,
  plan,
  returnUrl,
  testMode = true
) {
  const mutation = `
    mutation AppPurchaseOneTimeCreate(
      $name: String!,
      $price: MoneyInput!,
      $returnUrl: URL!,
      $test: Boolean
    ) {
      appPurchaseOneTimeCreate(
        name: $name,
        price: $price,
        returnUrl: $returnUrl,
        test: $test
      ) {
        confirmationUrl
        appPurchaseOneTime {
          id
          status
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const res = await fetch(
    `https://${shop}/admin/api/2025-01/graphql.json`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': adminAccessToken,
      },
      body: JSON.stringify({
        query: mutation,
        variables: {
          name: plan.name,
          returnUrl,
          test: testMode,
          price: {
            amount: plan.price,
            currencyCode: plan.currencyCode,
          },
        },
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Shopify One-Time Billing API HTTP ${res.status}`);
  }
  const json = await res.json();
  const payload = json?.data?.appPurchaseOneTimeCreate;
  if (payload?.userErrors?.length) {
    throw new Error(payload.userErrors.map((e) => e.message).join('; '));
  }
  return {
    confirmationUrl: payload?.confirmationUrl,
    purchase: payload?.appPurchaseOneTime,
  };
}

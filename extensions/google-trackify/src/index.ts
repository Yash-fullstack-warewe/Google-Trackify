// extensions/google-trackify/src/index.ts

import { register } from '@shopify/web-pixels-extension';

register(async ({ analytics, browser, settings }) => {
  const APP_URL = settings.appUrl as string;
  const ACCOUNT_ID = settings.accountID as string;

  if (!APP_URL) {
    console.error('❌ Google Trackify: Missing app URL');
    return;
  }

  console.log('🎯 Google Trackify Web Pixel - Active', { accountId: ACCOUNT_ID });

  async function getGclid(): Promise<string | null> {
    try {
      return await browser.localStorage.getItem('_gclid') || null;
    } catch (e) {
      return null;
    }
  }

  async function getSessionId(): Promise<string | null> {
    try {
      return await browser.localStorage.getItem('_ga_session_id') || null;
    } catch (e) {
      return null;
    }
  }

  function extractEventData(event: any): Record<string, any> {
    switch (event.name) {
      case 'product_viewed':
        return {
          productId: event.data?.productVariant?.product?.id,
          productTitle: event.data?.productVariant?.product?.title,
          price: parseFloat(event.data?.productVariant?.price?.amount || 0),
          currency: event.data?.productVariant?.price?.currencyCode
        };
      case 'product_added_to_cart':
        return {
          productId: event.data?.cartLine?.merchandise?.product?.id,
          productTitle: event.data?.cartLine?.merchandise?.product?.title,
          quantity: event.data?.cartLine?.quantity,
          price: parseFloat(event.data?.cartLine?.cost?.totalAmount?.amount || 0),
          currency: event.data?.cartLine?.cost?.totalAmount?.currencyCode
        };
      case 'checkout_started':
        return {
          value: parseFloat(event.data?.checkout?.totalPrice?.amount || 0),
          currency: event.data?.checkout?.totalPrice?.currencyCode,
          email: event.data?.checkout?.email
        };
      case 'checkout_completed':
        return {
          transactionId: event.data?.checkout?.order?.id,
          orderNumber: event.data?.checkout?.order?.orderNumber,
          value: parseFloat(event.data?.checkout?.totalPrice?.amount || 0),
          currency: event.data?.checkout?.totalPrice?.currencyCode,
          email: event.data?.checkout?.email,
          items: event.data?.checkout?.lineItems?.map((item: any) => ({
            productId: item.variant?.product?.id,
            productTitle: item.variant?.product?.title,
            quantity: item.quantity,
            price: parseFloat(item.variant?.price?.amount || 0)
          }))
        };
      default:
        return {};
    }
  }

  async function sendEvent(event: any) {
    const gclid = await getGclid();
    const sessionId = await getSessionId();
    const eventData = extractEventData(event);

    // For checkout_completed, require GCLID
    if (event.name === 'checkout_completed' && !gclid) {
      console.log('📢 Google Trackify: No GCLID for purchase, skipping');
      return;
    }

    const payload = {
      eventName: event.name,
      eventData,
      gclid,
      sessionId,
      timestamp: event.timestamp,
      context: {
        shop: event.context?.document?.location?.hostname,
        url: event.context?.document?.location?.href,
        referrer: event.context?.document?.referrer
      }
    };

    try {
      const response = await fetch(`${APP_URL}/api/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true
      });
      console.log(`✅ Google Trackify: ${event.name} sent`, gclid ? `with GCLID` : '');
    } catch (err) {
      console.error(`❌ Google Trackify: ${event.name} failed`, err);
    }
  }

  // Subscribe to events
  analytics.subscribe('page_viewed', sendEvent);
  analytics.subscribe('product_viewed', sendEvent);
  analytics.subscribe('product_added_to_cart', sendEvent);
  analytics.subscribe('checkout_started', sendEvent);
  analytics.subscribe('checkout_completed', sendEvent);

  console.log('✅ Google Trackify Web Pixel: Ready');
});
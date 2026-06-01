/**
 * Google Trackify - tracker.js
 * Version 1.1.0 — GTM dataLayer init + GCLID capture
 */
(function () {

  function initTracker(config) {
    if (!config?.enabled) return;

    // ── 1. Initialize dataLayer BEFORE GTM loads ──
    window.dataLayer = window.dataLayer || [];

    // ── 2. Capture GCLID from URL ──
    function captureGclid() {
      const params = new URLSearchParams(window.location.search);
      const gclid = params.get('gclid');
      const gbraid = params.get('gbraid');
      const wbraid = params.get('wbraid');

      if (gclid) {
        localStorage.setItem('_gclid', gclid);
        localStorage.setItem('_gclid_exp', String(Date.now() + 90 * 24 * 60 * 60 * 1000));
      }
      if (gbraid) localStorage.setItem('_gbraid', gbraid);
      if (wbraid) localStorage.setItem('_wbraid', wbraid);

      // Clear expired GCLIDs
      const exp = localStorage.getItem('_gclid_exp');
      if (exp && Date.now() > parseInt(exp)) {
        localStorage.removeItem('_gclid');
        localStorage.removeItem('_gclid_exp');
      }

      // Session ID
      if (!localStorage.getItem('_ga_session_id')) {
        localStorage.setItem('_ga_session_id', crypto.randomUUID());
      }
    }

    // ── 3. Save GCLID to cart attributes (survives checkout redirects) ──
    async function saveGclidToCart() {
      const gclid = localStorage.getItem('_gclid');
      if (!gclid) return;
      try {
        await fetch('/cart/update.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            attributes: {
              _gclid: gclid,
              _ga_session_id: localStorage.getItem('_ga_session_id'),
            },
          }),
        });
      } catch (e) { /* silent */ }
    }

    // ── 4. Push page_view to dataLayer for GTM ──
    function pushPageView() {
      window.dataLayer.push({
        event: 'page_view',
        page_location: window.location.href,
        page_title: document.title,
        page_referrer: document.referrer,
      });
    }

    // ── 5. Track product page view via dataLayer ──
    function pushProductView() {
      if (!window.ShopifyAnalytics?.meta?.product) return;
      const product = window.ShopifyAnalytics.meta.product;
      const variant = product.variants?.[0];

      window.dataLayer.push({
        event: 'view_item',
        ecommerce: {
          currency: window.Shopify?.currency?.active || 'USD',
          value: variant ? (variant.price / 100) : 0,
          items: [{
            item_id: String(product.id),
            item_name: product.title,
            item_variant: variant?.title,
            price: variant ? (variant.price / 100) : 0,
            quantity: 1,
          }],
        },
      });
    }

    // ── 6. Track add to cart via dataLayer ──
    document.addEventListener('cart:updated', function(e) {
      var cart = e.detail;
      if (!cart || !cart.items || !cart.items.length) return;
      var item = cart.items[cart.items.length - 1];
      window.dataLayer.push({
        event: 'add_to_cart',
        ecommerce: {
          currency: window.Shopify?.currency?.active || 'USD',
          value: item.price / 100,
          items: [{
            item_id: String(item.id),
            item_name: item.title,
            price: item.price / 100,
            quantity: item.quantity,
          }],
        },
      });
    });

    // ── Run ──
    captureGclid();
    saveGclidToCart();
    setTimeout(saveGclidToCart, 2000);
    pushPageView();
    pushProductView();

    console.log('🔵 Google Trackify: Active', {
      gtm: config.gtmContainerId || 'not set',
      ga4: config.ga4MeasurementId || 'not set',
    });
  }

  if (window.GOOGLE_TRACKIFY_CONFIG) {
    initTracker(window.GOOGLE_TRACKIFY_CONFIG);
  } else {
    window.addEventListener('google-trackify-ready', function(e) {
      initTracker(e.detail?.config || window.GOOGLE_TRACKIFY_CONFIG);
    });
  }

})();
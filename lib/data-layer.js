// GTM dataLayer event builders (Phase 23).
//
// Three independent switches in the GTM tab (WordPress GTM-plugin
// style), all default OFF:
//   gtmDataLayer            — master: page data on every shop page
//   gtmEcommerceDataLayer   — view_item / add_to_cart / begin_checkout
//   gtmOrderDataLayer       — purchase with order items/value
// The sub-switches only fire while the master switch is also on.
// No customer PII ever goes into the dataLayer.

export function dataLayerFlags(marketing) {
  const m = marketing || {};
  const master = m.gtmEnabled === true && m.gtmDataLayer === true;
  return {
    master,
    ecommerce: master && m.gtmEcommerceDataLayer === true,
    order: master && m.gtmOrderDataLayer === true,
  };
}

const itemOf = (it) => ({
  item_id: String(it?.productId || it?.id || it?.name || ''),
  item_name: String(it?.name || ''),
  price: Number(it?.price) || 0,
  quantity: Number(it?.quantity) || 1,
  ...(it?.variant ? { item_variant: String(it.variant) } : {}),
});

export function pageDataLayerEvent({ page, shopName, pageType = 'landing' } = {}) {
  return {
    event: 'page_view',
    page: {
      type: pageType,
      title: String(page?.title || ''),
      slug: String(page?.slug || ''),
    },
    shop: { name: String(shopName || '') },
  };
}

export function viewItemDataLayerEvent(products) {
  const items = (Array.isArray(products) ? products : []).filter(Boolean).map(itemOf);
  if (!items.length) return null;
  return {
    event: 'view_item',
    ecommerce: {
      currency: 'BDT',
      value: items[0].price,
      items,
    },
  };
}

export function ecommerceDataLayerEvent(event, lines, value) {
  const items = (Array.isArray(lines) ? lines : []).map((l) => itemOf({
    productId: l?.product?.id || l?.productId || l?.id,
    name: l?.product?.name || l?.name,
    price: l?.unitPrice ?? l?.price,
    quantity: l?.quantity,
    variant: l?.variants
      ? Object.entries(l.variants).map(([g, v]) => `${g}: ${v}`).join(' · ')
      : l?.variant,
  }));
  if (!items.length) return null;
  return {
    event,
    ecommerce: {
      currency: 'BDT',
      value: Number(value) || items.reduce((sum, it) => sum + it.price * it.quantity, 0),
      items,
    },
  };
}

export function purchaseDataLayerEvent(summary) {
  if (!summary) return null;
  const items = (Array.isArray(summary.items) ? summary.items : []).map(itemOf);
  return {
    event: 'purchase',
    ecommerce: {
      transaction_id: String(summary.orderId || ''),
      value: Number(summary.total) || 0,
      currency: 'BDT',
      items,
    },
    order: {
      id: String(summary.orderId || ''),
      subtotal: Number(summary.subtotal) || 0,
      delivery_charge: Number(summary.deliveryCharge) || 0,
      total: Number(summary.total) || 0,
      item_count: items.reduce((sum, it) => sum + it.quantity, 0),
    },
  };
}

// Client-side push used by the order form (add_to_cart /
// begin_checkout). The storefront tracking script publishes the
// tenant's flags on window.__funnelbdDataLayer; absent = all off.
export function pushEcommerceDataLayer(event, lines, value) {
  try {
    if (typeof window === 'undefined') return false;
    const flags = window.__funnelbdDataLayer || {};
    if (!flags.ecommerce) return false;
    const payload = ecommerceDataLayerEvent(event, lines, value);
    if (!payload) return false;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push(payload);
    return true;
  } catch {
    return false; // tracking must never break ordering
  }
}

/* ---- Browser funnel events (Phase 23 research) ----
   Professional setups fire the whole funnel, not only Purchase:
   ViewContent → AddToCart → InitiateCheckout → Purchase, so
   retargeting audiences and optimisation have signal. Facebook and
   TikTok only receive events while their pixel is actually loaded
   (tab enabled); GTM receives the GA4-style names only while the
   e-commerce data layer is on. */

export function funnelEventPayload(lines, value) {
  const items = (Array.isArray(lines) ? lines : []).map((l) => ({
    id: String(l?.product?.id || l?.productId || l?.id || ''),
    name: String(l?.product?.name || l?.name || ''),
    price: Number(l?.unitPrice ?? l?.price) || 0,
    quantity: Number(l?.quantity) || 1,
  })).filter((it) => it.id);
  if (!items.length) return null;
  const total = Number(value)
    || items.reduce((sum, it) => sum + it.price * it.quantity, 0);
  return {
    content_ids: items.map((it) => it.id),
    content_type: 'product',
    contents: items.map((it) => ({
      content_id: it.id, content_type: 'product',
      content_name: it.name, quantity: it.quantity, price: it.price,
    })),
    currency: 'BDT',
    value: total,
    num_items: items.reduce((sum, it) => sum + it.quantity, 0),
  };
}

const FUNNEL_NAMES = {
  add_to_cart: 'AddToCart',
  begin_checkout: 'InitiateCheckout',
};

export function pushFunnelEvents(event, lines, value) {
  try {
    if (typeof window === 'undefined') return false;
    const payload = funnelEventPayload(lines, value);
    const name = FUNNEL_NAMES[event];
    if (payload && name) {
      if (typeof window.fbq === 'function') window.fbq('track', name, payload);
      if (window.ttq && typeof window.ttq.track === 'function') {
        window.ttq.track(name, payload);
      }
    }
    return pushEcommerceDataLayer(event, lines, value);
  } catch {
    return false; // tracking must never break ordering
  }
}

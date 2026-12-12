// Storefront tracking tags (Phase 22, enable-first in Phase 23) —
// Facebook Pixel, Google Tag Manager and TikTok Pixel, injected from
// the tenant's marketing settings on every shop page (landing +
// thank-you). Each integration only loads while its tab toggle is ON
// (pre-Phase-23 records: configured = on). IDs are whitelist-cleaned
// at save time (lib/marketing.js) and re-sanitised here before
// interpolation. Purchase firing lives in ThankYou and respects the
// tenant's purchase mode + GTM data-layer switches.
import { getMarketingSettings } from '@/lib/marketing';
import {
  dataLayerFlags, pageDataLayerEvent, viewItemDataLayerEvent,
  funnelEventPayload,
} from '@/lib/data-layer';

// JSON for inline <script>: escape anything that could close the tag.
const scriptJson = (value) => JSON.stringify(value)
  .replace(/</g, '\\u003c')
  .replace(/>/g, '\\u003e')
  .replace(/&/g, '\\u0026');

export default function StorefrontTracking({
  owner, page = null, products = [], pageType = 'landing',
}) {
  const m = getMarketingSettings(owner);
  const pixelId = m.facebookEnabled
    ? String(owner?.pixelId || '').replace(/[^0-9]/g, '') : '';
  const gtmId = m.gtmEnabled && /^GTM-[A-Z0-9]+$/.test(m.gtmId) ? m.gtmId : '';
  const tiktokId = m.tiktokEnabled
    ? m.tiktokPixelId.replace(/[^A-Za-z0-9]/g, '') : '';
  const dl = dataLayerFlags(m);
  // Phase 23 research: ViewContent funnel event for the page's
  // products (Facebook + TikTok), only on landing pages.
  const viewContent = pageType === 'landing'
    ? funnelEventPayload((products || []).map((p) => ({
      id: p.id, name: p.name, price: p.price, quantity: 1,
    })))
    : null;

  // Data-layer pushes run BEFORE the GTM container loads so tags can
  // read page/product data on the first gtm.js event. The flags are
  // also published for the order form (add_to_cart/begin_checkout).
  const initialEvents = [];
  if (gtmId && dl.master) {
    initialEvents.push(pageDataLayerEvent({
      page, shopName: owner?.shopName || page?.title || '', pageType,
    }));
    if (dl.ecommerce) {
      const viewItem = viewItemDataLayerEvent(products);
      if (viewItem) initialEvents.push({ ecommerce: null }, viewItem);
    }
  }

  return (
    <>
      {gtmId && (
        <script
          dangerouslySetInnerHTML={{
            __html: `window.__funnelbdDataLayer=${scriptJson(dl)};window.dataLayer=window.dataLayer||[];${initialEvents.map((e) => `window.dataLayer.push(${scriptJson(e)});`).join('')}`,
          }}
        />
      )}
      {pixelId && (
        <>
          <script
            dangerouslySetInnerHTML={{
              __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixelId}');fbq('track','PageView');${viewContent ? `fbq('track','ViewContent',${scriptJson(viewContent)});` : ''}`,
            }}
          />
          <noscript>
            <img height="1" width="1" style={{ display: 'none' }} alt=""
              src={`https://www.facebook.com/tr?id=${pixelId}&ev=PageView&noscript=1`} />
          </noscript>
        </>
      )}
      {gtmId && (
        <>
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`,
            }}
          />
          <noscript>
            <iframe src={`https://www.googletagmanager.com/ns.html?id=${gtmId}`}
              height="0" width="0" style={{ display: 'none', visibility: 'hidden' }} title="gtm" />
          </noscript>
        </>
      )}
      {tiktokId && (
        <script
          dangerouslySetInnerHTML={{
            __html: `!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js",o=n&&n.partner;ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};var s=d.createElement("script");s.type="text/javascript",s.async=!0,s.src=r+"?sdkid="+e+"&lib="+t;var a=d.getElementsByTagName("script")[0];a.parentNode.insertBefore(s,a)};ttq.load('${tiktokId}');ttq.page();${viewContent ? `ttq.track('ViewContent',${scriptJson(viewContent)});` : ''}}(window,document,'ttq');`,
          }}
        />
      )}
    </>
  );
}

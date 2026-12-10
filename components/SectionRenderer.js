// Renders a page's stored sections [{type, data}] — server component.
// `product` is the page's first sellable product and `products` the
// full sellable list (Phase 9: attached products, else the legacy
// single one) — section content falls back to them when the stored
// section data is empty, so a product's richer data (gallery,
// subtitle, real regular price) shows without re-editing sections.
//
// Phase 11: `theme` is the page template's colour theme (salat /
// watch / default — lib/templates.js) and `contact` the shop's
// { phone, whatsapp } from its settings; both only affect the
// imported templates' sections. New types: problemSolution,
// ctaBanner, contact, colorOptions.
import OrderForm from './OrderForm';
import OfferCountdown from './OfferCountdown';
import ImageCarousel from './ImageCarousel';
import { parseVariants, parseImages } from '@/lib/products';
import { whatsappDigits } from '@/lib/incomplete';

const wrap = { maxWidth: 760, margin: '0 auto', padding: '26px 20px' };
const TRUST_ICONS = ['🧵', '🚚', '🛒', '💵'];

export default function SectionRenderer({ section, page, product, products, capture, delivery, theme, contact }) {
  // Hidden or malformed sections render nothing (the public page already
  // filters via visibleSections; this is defence in depth).
  if (!section || section.hidden) return null;
  const d = section.data || {};
  switch (section.type) {
    case 'hero': {
      const image = d.imageUrl || (product?.images?.[0] || product?.imageUrl || '');
      // An explicitly stored subtext wins — including an EMPTY one
      // (the Watch template puts the pitch in the headline and wants
      // no subtext line; falling back to the product subtitle there
      // would print the same text twice). The product-subtitle
      // fallback only applies to legacy data without the key.
      const sub = d.subtext !== undefined && d.subtext !== null
        ? d.subtext
        : (product?.subtitle || '');
      return (
        <section style={{ ...wrap, textAlign: 'center' }}>
          {d.badgeText && <span className="tpl-badge">{d.badgeText}</span>}
          <h1 style={{ fontSize: 32, lineHeight: 1.3 }}>{d.headline || product?.name || ''}</h1>
          {sub && <p style={{ fontSize: 18 }}>{sub}</p>}
          {image && <img src={image} alt="" style={{ maxWidth: '100%', borderRadius: 14 }} />}
          <p><a href="#order" className="btn" style={{ fontSize: 18 }}>{d.ctaText || 'অর্ডার করুন'}</a></p>
        </section>
      );
    }
    case 'offer': {
      const price = d.price || product?.price || 0;
      const oldPrice = d.oldPrice > price
        ? d.oldPrice
        : (product?.regularPrice > price ? product.regularPrice : 0);
      const hasCountdown = (Number(d.countdownHours) || 0) > 0 || !!d.endsAtMidnight;
      return (
        <section className="tpl-offer" style={{
          ...wrap, textAlign: 'center', borderRadius: 14,
          background: theme?.themed ? theme.soft : '#fef3c7',
        }}>
          <h2>{d.text}</h2>
          <p style={{ fontSize: 22 }}>
            এখন মাত্র <b style={theme?.themed ? { color: theme.price, fontSize: 30 } : undefined}>৳{price}</b>{' '}
            {oldPrice > price && <s style={{ color: '#b91c1c' }}>৳{oldPrice}</s>}
          </p>
          {delivery?.freeDelivery?.enabled && (
            <p className="tpl-free-banner">{d.freeDeliveryText || '🚚 হোম ডেলিভারি চার্জ সম্পূর্ণ ফ্রি!'}</p>
          )}
          {hasCountdown ? (
            <OfferCountdown countdownHours={Number(d.countdownHours) || 0}
              endsAtMidnight={!!d.endsAtMidnight} label={d.countdownLabel || ''} />
          ) : null}
        </section>
      );
    }
    case 'benefits': {
      const mode = d.mode || 'checklist';
      const items = d.items || [];
      return (
        <section style={wrap}>
          {d.title && <h2>{d.title}</h2>}
          {mode === 'trust' ? (
            <div className="ben-trust">
              {items.map((it, i) => (
                <div className="ben-trust-box" key={i}>
                  <span className="ben-trust-ico">{TRUST_ICONS[i % TRUST_ICONS.length]}</span>
                  <span>{it}</span>
                </div>
              ))}
            </div>
          ) : mode === 'icons' ? (
            <ul className="ben-icons">
              {items.map((it, i) => <li key={i}><span className="ben-ico">⭐</span> {it}</li>)}
            </ul>
          ) : (
            <ul>{items.map((it, i) => <li key={i} style={{ fontSize: 17, margin: '6px 0' }}>✅ {it}</li>)}</ul>
          )}
        </section>
      );
    }
    case 'gallery': {
      // Stored section images win; an empty gallery falls back to
      // the product's own gallery (Phase 9).
      const images = (d.images && d.images.length)
        ? d.images
        : (product?.images?.length ? product.images : (product?.imageUrl ? [product.imageUrl] : []));
      if ((d.mode || 'grid') === 'carousel') {
        return (
          <section style={wrap}>
            {d.title && <h2>{d.title}</h2>}
            <ImageCarousel images={images} />
          </section>
        );
      }
      return (
        <section style={wrap}>
          <h2>{d.title}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12 }}>
            {images.map((src, i) => <img key={i} src={src} alt="" style={{ width: '100%', borderRadius: 12 }} />)}
          </div>
        </section>
      );
    }
    case 'howToUse':
      return (
        <section style={wrap}>
          <h2>{d.title}</h2>
          <ol>{(d.steps || []).map((s, i) => <li key={i} style={{ fontSize: 17, margin: '6px 0' }}>{s}</li>)}</ol>
        </section>
      );
    case 'reviews':
      return (
        <section style={wrap}>
          <h2>{d.title}</h2>
          {(d.items || []).map((r, i) => (
            <div className="card" key={i}><b>⭐⭐⭐⭐⭐ {r.name}</b><p style={{ margin: '6px 0' }}>{r.text}</p></div>
          ))}
        </section>
      );
    case 'faq':
      return (
        <section style={wrap}>
          <h2>{d.title}</h2>
          {(d.items || []).map((f, i) => (
            <details key={i} style={{ margin: '8px 0' }}>
              <summary style={{ fontWeight: 700, cursor: 'pointer' }}>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </section>
      );
    case 'problemSolution': {
      const problems = Array.isArray(d.problems) ? d.problems : [];
      const solutions = Array.isArray(d.solutions) ? d.solutions : [];
      return (
        <section style={wrap} className="ps">
          <div className="ps-block ps-problem">
            <h2>{d.problemTitle || 'আপনার সমস্যা'}</h2>
            <div className="ps-grid">
              {problems.map((t, i) => (
                <div className="ps-box" key={i}><span className="ps-ico ps-x">✗</span><span>{t}</span></div>
              ))}
            </div>
          </div>
          <div className="ps-arrow" aria-hidden="true">⬇</div>
          <div className="ps-block ps-solution">
            <h2>{d.solutionTitle || 'আমাদের সমাধান'}</h2>
            <div className="ps-grid">
              {solutions.map((t, i) => (
                <div className="ps-box" key={i}><span className="ps-ico ps-ok">✓</span><span>{t}</span></div>
              ))}
            </div>
          </div>
        </section>
      );
    }
    case 'ctaBanner':
      return (
        <section style={{ ...wrap, textAlign: 'center' }} className="cta-banner">
          {d.headline && <h2 style={{ lineHeight: 1.4 }}>{d.headline}</h2>}
          <p><a href="#order" className="btn tpl-cta">{d.ctaText || 'অর্ডার করুন'}</a></p>
        </section>
      );
    case 'contact': {
      // Numbers come from the SHOP's settings (page prop), never
      // from section copy — the source page hard-coded one number
      // into both buttons by mistake.
      const phone = String(contact?.phone || '').trim();
      const waDigits = whatsappDigits(contact?.whatsapp || '');
      if (!phone && !waDigits) return null;
      return (
        <section style={{ ...wrap, textAlign: 'center' }} className="contact-sec">
          <h2>{d.title || 'যেকোনো প্রয়োজনে যোগাযোগ করুন:'}</h2>
          <div className="contact-btns">
            {waDigits && (
              <a className="btn contact-wa" href={`https://wa.me/${waDigits}`} target="_blank" rel="noreferrer">
                💬 {d.whatsappText || 'WhatsApp-এ মেসেজ করুন'}
              </a>
            )}
            {phone && (
              <a className="btn contact-call" href={`tel:${phone.replace(/[^+\d]/g, '')}`}>
                📞 {d.callText || 'সরাসরি ফোন করুন'}
              </a>
            )}
          </div>
        </section>
      );
    }
    case 'colorOptions': {
      // Options bind from the product's variation groups (a colour
      // group when there is one, else the first group); the
      // carousel shows the product's own images.
      const groups = parseVariants(product);
      const group = groups.find((g) => /রং|কালার|color|colour/i.test(g.name)) || groups[0];
      const images = parseImages(product);
      if (!group && !images.length) return null;
      return (
        <section style={wrap} className="copt">
          {d.title && <h2 style={{ textAlign: 'center' }}>{d.title}</h2>}
          {group && (
            <div className="copt-pills">
              {group.options.map((o, i) => <span className="copt-pill" key={i}>{o.label}</span>)}
            </div>
          )}
          {images.length > 0 && <ImageCarousel images={images} />}
        </section>
      );
    }
    case 'orderForm': {
      const sellable = products || (product ? [product] : []);
      return (
        <section style={wrap} id="order">
          <h2>{d.title}</h2>
          {sellable.length === 1 && (
            <p style={{ fontSize: 18 }}>
              {sellable[0].name} — <b>৳{sellable[0].price}</b>
              {sellable[0].regularPrice > sellable[0].price && (
                <> <s style={{ color: '#888' }}>৳{sellable[0].regularPrice}</s></>
              )}
            </p>
          )}
          <OrderForm slug={page.slug} buttonText={d.buttonText} capture={capture}
            products={sellable} delivery={delivery} />
        </section>
      );
    }
    default:
      return null;
  }
}

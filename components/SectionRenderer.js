// Renders a page's stored sections [{type, data}] — server component.
// `product` is the page's first sellable product and `products` the
// full sellable list (Phase 9: attached products, else the legacy
// single one) — section content falls back to them when the stored
// section data is empty, so a product's richer data (gallery,
// subtitle, real regular price) shows without re-editing sections.
import OrderForm from './OrderForm';

const wrap = { maxWidth: 760, margin: '0 auto', padding: '26px 20px' };

export default function SectionRenderer({ section, page, product, products, capture }) {
  // Hidden or malformed sections render nothing (the public page already
  // filters via visibleSections; this is defence in depth).
  if (!section || section.hidden) return null;
  const d = section.data || {};
  switch (section.type) {
    case 'hero': {
      const image = d.imageUrl || (product?.images?.[0] || product?.imageUrl || '');
      return (
        <section style={{ ...wrap, textAlign: 'center' }}>
          <h1 style={{ fontSize: 32, lineHeight: 1.3 }}>{d.headline || product?.name || ''}</h1>
          {(d.subtext || product?.subtitle) && <p style={{ fontSize: 18 }}>{d.subtext || product.subtitle}</p>}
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
      return (
        <section style={{ ...wrap, textAlign: 'center', background: '#fef3c7', borderRadius: 14 }}>
          <h2>{d.text}</h2>
          <p style={{ fontSize: 22 }}>
            এখন মাত্র <b>৳{price}</b>{' '}
            {oldPrice > price && <s style={{ color: '#b91c1c' }}>৳{oldPrice}</s>}
          </p>
          {d.endsAtMidnight && <p className="muted">অফার শেষ হওয়ার আগেই অর্ডার করুন — স্টক সীমিত!</p>}
        </section>
      );
    }
    case 'benefits':
      return (
        <section style={wrap}>
          <h2>{d.title}</h2>
          <ul>{(d.items || []).map((it, i) => <li key={i} style={{ fontSize: 17, margin: '6px 0' }}>✅ {it}</li>)}</ul>
        </section>
      );
    case 'gallery': {
      // Stored section images win; an empty gallery falls back to
      // the product's own gallery (Phase 9).
      const images = (d.images && d.images.length)
        ? d.images
        : (product?.images?.length ? product.images : (product?.imageUrl ? [product.imageUrl] : []));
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
            products={sellable} />
        </section>
      );
    }
    default:
      return null;
  }
}

// Renders a page's stored sections [{type, data}] — server component.
// `product` is the page's first sellable product and `products` the
// full sellable list (Phase 9: attached products, else the legacy
// single one) — section content falls back to them when the stored
// section data is empty, so a product's richer data (gallery,
// subtitle, real regular price) shows without re-editing sections.
//
// Phase 11: `theme` is the page template's colour theme (salat /
// watch / default — lib/templates.js) and `contact` the shop's
// { phone, whatsapp } from its settings.
// Phase 16: themed templates (salat-hijab / watch) render with
// dedicated lp-* markup styled by the Phase 16 block in globals.css
// — a faithful rebuild of the owner's two source landing pages
// (whole-page theme, pill CTAs, card lists, styled checkout).
// Unthemed (older) templates keep their exact previous rendering.
import OrderForm from './OrderForm';
import OfferCountdown from './OfferCountdown';
import ImageCarousel from './ImageCarousel';
import CodeBoxSection from './CodeBoxSection';
import DesignSection from './DesignSection';
import { getDesign } from '@/lib/design-library';
import { cleanPageDesign } from '@/lib/page-design';
import { fieldStyleObject, fieldStyleAttrs, cleanFieldLink, cleanSectionBg, cleanSectionColor } from '@/lib/section-styles';
import { getPageSettings, applyProductOptions } from '@/lib/page-settings';
import { codeBoxHasContent } from '@/lib/code-box';
import { parseVariants, parseImages } from '@/lib/products';
import { richTextToHtml, stripRichText } from '@/lib/rich-text';
import { whatsappDigits } from '@/lib/incomplete';
import {
  IconCart, IconBag, IconPhone, IconChat, IconTruck, IconShieldCheck,
  IconCash, IconFabric, IconGem, IconClock, IconGear, IconSparkle,
  IconGift, IconStar, IconCheck, IconX, IconAlert, IconLeaf, IconPalette,
} from './landingIcons';

const wrap = { maxWidth: '100%', margin: '0 auto', padding: '26px var(--ws-section-pad-x, 20px)' };
// Phase 17: professional SVG icons only — no emoji anywhere in the
// templates (owner's correction).
const TRUST_ICONS = [IconFabric, IconTruck, IconCart, IconCash];
const FEATURE_ICONS = [IconGem, IconClock, IconGear, IconSparkle, IconGift, IconStar];
// Older stored pages may carry emoji baked into template copy
// (badge/headline/titles) — strip them at render so the storefront
// never shows them again.
const stripEmoji = (t) => String(t || '')
  .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
  .replace(/\s{2,}/g, ' ')
  .trim();

function SectionBody({ section, page, product, products, capture, delivery, theme, contact, index = 0, edit = false }) {
  if (!section || section.hidden) return null;
  const d = section.data || {};
  const themed = !!theme?.themed;
  // Themed sections share the lp-sec container (max-width, rhythm);
  // unthemed keep the legacy inline wrap untouched.
  const sec = themed ? { className: 'lp-sec' } : { style: wrap };
  const secC = themed ? { className: 'lp-sec lp-center' } : { style: { ...wrap, textAlign: 'center' } };
  // Phase 28: per-field element styles + editor click-to-edit markers.
  // fp('headline', baseStyle) → props to spread on the element that
  // renders that field; storefront gets only the style, the editor
  // preview also gets data-ws-field so a click selects the field.
  const fp = (key, base) => {
    const out = { ...fieldStyleAttrs(d.styles?.[key]) };
    if (edit) out['data-ws-field'] = key;
    const merged = { ...(base || {}), ...fieldStyleObject(d.styles?.[key]) };
    if (Object.keys(merged).length) out.style = merged;
    return out;
  };
  // Phase 29: an owner-set link (General tab) makes the text
  // clickable; without one the node renders exactly as before.
  // Phase 36: a button label's field style (bg/colour) belongs on
  // the BUTTON itself, not the text span inside it — otherwise
  // changing the button background only painted behind the text.
  const btnFp = (key) => {
    const st = fieldStyleObject(d.styles?.[key]);
    // An explicit button background must beat the button-style /
    // gradient-animation background-image painting over it.
    if (st.backgroundColor) st.backgroundImage = 'none';
    return Object.keys(st).length ? { style: st } : {};
  };
  // Phase 40: per-line marker so right-click Delete removes only
  // that list line (items:2), including clicks on its icon.
  const ip = (key, i) => (edit ? { 'data-ws-field': `${key}:${i}` } : {});
  const L = (key, node) => {
    const href = cleanFieldLink(d.links?.[key]);
    return href ? <a className="ws-text-link" href={href}>{node}</a> : node;
  };
  // Phase 29: page settings (সেটিংস screen) — checkout fields,
  // selection mode, per-product variation on/off.
  const pageSettings = getPageSettings(page);

  switch (section.type) {
    case 'hero': {
      const image = d.imageUrl || (product?.images?.[0] || product?.imageUrl || '');
      const sub = d.subtext !== undefined && d.subtext !== null
        ? d.subtext
        : (product?.subtitle || '');
      if (themed) {
        return (
          <section className="lp-sec lp-hero">
            {d.badgeText && L('badgeText', <span className="lp-badge" {...fp('badgeText')}>{stripEmoji(d.badgeText)}</span>)}
            {L('headline', <h1 className="lp-h1" {...fp('headline')}>{stripEmoji(d.headline || product?.name || '')}</h1>)}
            {stripRichText(sub) ? L('subtext', <p className="lp-sub" {...fp('subtext')} dangerouslySetInnerHTML={{ __html: richTextToHtml(sub) }} />) : null}
            {image && (
              <div className="lp-hero-img" style={d.styles?.imageUrl?.imageWidth || d.styles?.imageUrl?.imageHeight || d.styles?.imageUrl?.imageScale ? { maxWidth: 'none' } : undefined}><img src={image} alt="" {...fp('imageUrl')} /></div>
            )}
            <p className="lp-cta-row">
              <a href="#order" className="lp-cta order-cta" {...btnFp('ctaText')}><IconCart size={22} /><span {...fp('ctaText')}>{d.ctaText || 'অর্ডার করুন'}</span></a>
            </p>
          </section>
        );
      }
      return (
        <section style={{ ...wrap, textAlign: 'center' }}>
          {d.badgeText && L('badgeText', <span className="tpl-badge" {...fp('badgeText')}>{stripEmoji(d.badgeText)}</span>)}
          {L('headline', <h1 {...fp('headline', { fontSize: 32, lineHeight: 1.3 })}>{stripEmoji(d.headline || product?.name || '')}</h1>)}
          {sub && L('subtext', <p {...fp('subtext', { fontSize: 18 })}>{sub}</p>)}
          {image && L('imageUrl', <img src={image} alt="" {...fp('imageUrl', { maxWidth: '100%', borderRadius: 14 })} />)}
          <p><a href="#order" className="btn order-cta" style={{ fontSize: 18, ...fieldStyleObject(d.styles?.ctaText), ...(d.styles?.ctaText?.bg ? { backgroundImage: 'none' } : {}) }}><IconCart size={20} /><span {...fp('ctaText')}>{d.ctaText || 'অর্ডার করুন'}</span></a></p>
        </section>
      );
    }
    case 'offer': {
      const price = d.price || product?.price || 0;
      const oldPrice = d.oldPrice > price
        ? d.oldPrice
        : (product?.regularPrice > price ? product.regularPrice : 0);
      const hasCountdown = (Number(d.countdownHours) || 0) > 0 || !!d.endsAtMidnight;
      if (themed) {
        return (
          <section className="lp-sec">
            <div className="lp-offer">
              {oldPrice > price && (
                <p className="lp-offer-old">রেগুলার মূল্য <s>৳{oldPrice}</s> টাকা</p>
              )}
              {L('text', <h2 className="lp-offer-title" {...fp('text')}>{d.text}</h2>)}
              <p className="lp-offer-price">মাত্র <b>৳{price}</b> টাকা</p>
              {delivery?.freeDelivery?.enabled && (
                <p className="lp-free-banner"><IconTruck size={19} /><span>{stripEmoji(d.freeDeliveryText) || 'হোম ডেলিভারি চার্জ সম্পূর্ণ ফ্রি!'}</span></p>
              )}
              {hasCountdown ? (
                <OfferCountdown countdownHours={Number(d.countdownHours) || 0}
                  endsAtMidnight={!!d.endsAtMidnight} label={d.countdownLabel || ''} />
              ) : null}
            </div>
          </section>
        );
      }
      return (
        <section className="tpl-offer" style={{
          ...wrap, textAlign: 'center', borderRadius: 14, background: '#fef3c7',
        }}>
          {L('text', <h2 {...fp('text')}>{d.text}</h2>)}
          <p style={{ fontSize: 22 }}>
            এখন মাত্র <b>৳{price}</b>{' '}
            {oldPrice > price && <s style={{ color: '#b91c1c' }}>৳{oldPrice}</s>}
          </p>
          {delivery?.freeDelivery?.enabled && (
            <p className="tpl-free-banner"><IconTruck size={18} /><span>{stripEmoji(d.freeDeliveryText) || 'হোম ডেলিভারি চার্জ সম্পূর্ণ ফ্রি!'}</span></p>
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
      if (themed) {
        return (
          <section className="lp-sec">
            {d.title && L('title', <h2 className="lp-h2" {...fp('title')}>{stripEmoji(d.title)}</h2>)}
            {mode === 'trust' ? (
              <div className="lp-trust">
                {items.map((it, i) => {
                  const TrustIcon = TRUST_ICONS[i % TRUST_ICONS.length];
                  return (
                    <div className="lp-trust-box" key={i} {...ip('items', i)}>
                      <span className="lp-trust-ico"><TrustIcon size={30} /></span>
                      {L('items', <span {...fp('items')}>{it}</span>)}
                    </div>
                  );
                })}
              </div>
            ) : mode === 'icons' ? (
              <ul className="lp-feat">
                {items.map((it, i) => {
                  const FeatureIcon = FEATURE_ICONS[i % FEATURE_ICONS.length];
                  return (
                    <li key={i} {...ip('items', i)}>
                      <span className="lp-feat-ico"><FeatureIcon size={22} /></span>
                      {L('items', <span {...fp('items')}>{it}</span>)}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <ul className="lp-check">
                {items.map((it, i) => (
                  <li key={i} {...ip('items', i)}><span className="lp-check-ico"><IconCheck size={16} /></span>{L('items', <span {...fp('items')}>{it}</span>)}</li>
                ))}
              </ul>
            )}
          </section>
        );
      }
      return (
        <section style={wrap}>
          {d.title && L('title', <h2 {...fp('title')}>{stripEmoji(d.title)}</h2>)}
          {mode === 'trust' ? (
            <div className="ben-trust">
              {items.map((it, i) => {
                const TrustIcon = TRUST_ICONS[i % TRUST_ICONS.length];
                return (
                  <div className="ben-trust-box" key={i} {...ip('items', i)}>
                    <span className="ben-trust-ico"><TrustIcon size={28} /></span>
                    {L('items', <span {...fp('items')}>{it}</span>)}
                  </div>
                );
              })}
            </div>
          ) : mode === 'icons' ? (
            <ul className="ben-icons">
              {items.map((it, i) => {
                const FeatureIcon = FEATURE_ICONS[i % FEATURE_ICONS.length];
                return <li key={i} {...fp('items')} {...ip('items', i)}><span className="ben-ico"><FeatureIcon size={19} /></span> {it}</li>;
              })}
            </ul>
          ) : (
            <ul className="ben-check">{items.map((it, i) => <li key={i} {...ip('items', i)}><span className="ben-check-ico"><IconCheck size={14} /></span>{L('items', <span {...fp('items')}>{it}</span>)}</li>)}</ul>
          )}
        </section>
      );
    }
    case 'gallery': {
      const images = (d.images && d.images.length)
        ? d.images
        : (product?.images?.length ? product.images : (product?.imageUrl ? [product.imageUrl] : []));
      if ((d.mode || 'grid') === 'carousel') {
        return (
          <section {...sec}>
            {d.title && L('title', <h2 className={themed ? 'lp-h2' : undefined} {...fp('title')}>{d.title}</h2>)}
            <ImageCarousel images={images} style={fieldStyleObject(d.styles?.images)} marker={edit ? 'images' : undefined} />
          </section>
        );
      }
      return (
        <section {...sec}>
          {L('title', <h2 className={themed ? 'lp-h2' : undefined} {...fp('title')}>{d.title}</h2>)}
          <div className={themed ? 'lp-gallery-grid' : undefined}
            style={themed ? undefined : { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12 }}>
            {images.map((src, i) => (
              <img key={i} src={src} alt=""
                {...fp('images', themed ? undefined : { width: '100%', borderRadius: 12 })} />
            ))}
          </div>
        </section>
      );
    }
    case 'howToUse':
      return (
        <section {...sec}>
          {L('title', <h2 className={themed ? 'lp-h2' : undefined} {...fp('title')}>{d.title}</h2>)}
          <ol className={themed ? 'lp-steps' : undefined}>
            {(d.steps || []).map((s, i) => (
              <li key={i} {...fp('steps', themed ? undefined : { fontSize: 17, margin: '6px 0' })} {...ip('steps', i)}>{s}</li>
            ))}
          </ol>
        </section>
      );
    case 'reviews':
      return (
        <section {...sec}>
          {L('title', <h2 className={themed ? 'lp-h2' : undefined} {...fp('title')}>{d.title}</h2>)}
          {(d.items || []).map((r, i) => (
            <div className={themed ? 'lp-review' : 'card'} key={i} {...ip('items', i)}>
              <b className="review-stars" {...fp('items')}>{[0,1,2,3,4].map((n) => <IconStar key={n} size={16} />)}<span>{r.name}</span></b><p>{r.text}</p>
            </div>
          ))}
        </section>
      );
    case 'faq':
      return (
        <section {...sec}>
          {L('title', <h2 className={themed ? 'lp-h2' : undefined} {...fp('title')}>{d.title}</h2>)}
          {(d.items || []).map((f, i) => (
            <details key={i} {...ip('items', i)} className={themed ? 'lp-faq' : undefined}
              style={themed ? undefined : { margin: '8px 0' }}>
              <summary {...fp('items', themed ? undefined : { fontWeight: 700, cursor: 'pointer' })}>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </section>
      );
    case 'problemSolution': {
      const problems = Array.isArray(d.problems) ? d.problems : [];
      const solutions = Array.isArray(d.solutions) ? d.solutions : [];
      const PS_ICONS_X = [IconAlert, IconX, IconClock];
      const PS_ICONS_OK = [IconLeaf, IconShieldCheck, IconSparkle];
      return (
        <section {...sec} >
          <div className="ps-block ps-problem">
            {L('problemTitle', <h2 {...fp('problemTitle')}>{d.problemTitle || 'আপনার সমস্যা'}</h2>)}
            <div className="ps-grid">
              {problems.map((t, i) => (
                <div className="ps-box" key={i} {...ip('problems', i)}>
                  <span className="ps-ico ps-x">{(() => { const I = PS_ICONS_X[i % 3]; return <I size={20} />; })()}</span>{L('problems', <span {...fp('problems')}>{t}</span>)}
                </div>
              ))}
            </div>
          </div>
          <div className="ps-arrow" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v15m-6-6 6 6 6-6" /></svg></div>
          <div className="ps-block ps-solution">
            {L('solutionTitle', <h2 {...fp('solutionTitle')}>{d.solutionTitle || 'আমাদের সমাধান'}</h2>)}
            <div className="ps-grid">
              {solutions.map((t, i) => (
                <div className="ps-box" key={i} {...ip('solutions', i)}>
                  <span className="ps-ico ps-ok">{(() => { const I = PS_ICONS_OK[i % 3]; return <I size={20} />; })()}</span>{L('solutions', <span {...fp('solutions')}>{t}</span>)}
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    }
    case 'ctaBanner':
      if (themed) {
        return (
          <section className="lp-sec lp-center lp-cta-sec">
            {d.headline && L('headline', <h2 className="lp-h2 lp-closing" {...fp('headline')}>{d.headline}</h2>)}
            <p className="lp-cta-row">
              <a href="#order" className="lp-cta order-cta" {...btnFp('ctaText')}><IconCart size={22} /><span {...fp('ctaText')}>{d.ctaText || 'অর্ডার করুন'}</span></a>
            </p>
          </section>
        );
      }
      return (
        <section style={{ ...wrap, textAlign: 'center' }} className="cta-banner">
          {d.headline && L('headline', <h2 {...fp('headline', { lineHeight: 1.4 })}>{d.headline}</h2>)}
          <p><a href="#order" className="btn tpl-cta order-cta" {...btnFp('ctaText')}><IconBag size={20} /><span {...fp('ctaText')}>{d.ctaText || 'অর্ডার করুন'}</span></a></p>
        </section>
      );
    case 'contact': {
      const phone = String(contact?.phone || '').trim();
      const waDigits = whatsappDigits(contact?.whatsapp || '');
      if (!phone && !waDigits) return null;
      if (themed) {
        return (
          <section className="lp-sec lp-center">
            {L('title', <h2 className="lp-h2" {...fp('title')}>{d.title || 'যেকোনো প্রয়োজনে যোগাযোগ করুন:'}</h2>)}
            <div className="lp-contact-btns">
              {waDigits && (
                <a className="lp-contact-btn lp-wa" {...btnFp('whatsappText')} href={`https://wa.me/${waDigits}`} target="_blank" rel="noreferrer">
                  <IconChat size={20} /><span {...fp('whatsappText')}>{d.whatsappText || 'WhatsApp-এ মেসেজ করুন'}</span>
                </a>
              )}
              {phone && (
                <a className="lp-contact-btn lp-call" {...btnFp('callText')} href={`tel:${phone.replace(/[^+\d]/g, '')}`}>
                  <IconPhone size={20} /><span {...fp('callText')}>{d.callText || 'সরাসরি ফোন করুন'}</span>
                </a>
              )}
            </div>
          </section>
        );
      }
      return (
        <section style={{ ...wrap, textAlign: 'center' }} className="contact-sec">
          {L('title', <h2 {...fp('title')}>{d.title || 'যেকোনো প্রয়োজনে যোগাযোগ করুন:'}</h2>)}
          <div className="contact-btns">
            {waDigits && (
              <a className="btn contact-wa" {...btnFp('whatsappText')} href={`https://wa.me/${waDigits}`} target="_blank" rel="noreferrer">
                <IconChat size={20} /><span {...fp('whatsappText')}>{d.whatsappText || 'WhatsApp-এ মেসেজ করুন'}</span>
              </a>
            )}
            {phone && (
              <a className="btn contact-call" {...btnFp('callText')} href={`tel:${phone.replace(/[^+\d]/g, '')}`}>
                <IconPhone size={20} /><span {...fp('callText')}>{d.callText || 'সরাসরি ফোন করুন'}</span>
              </a>
            )}
          </div>
        </section>
      );
    }
    case 'colorOptions': {
      const groups = parseVariants(product);
      const group = groups.find((g) => /রং|কালার|color|colour/i.test(g.name)) || groups[0];
      const images = parseImages(product);
      if (!group && !images.length) return null;
      const DOT_COLORS = ['#e8e8ec', '#17171c', '#ecc02d', '#8a5a33', '#3b82f6', '#dc2626', '#16a34a'];
      const dotFor = (label, i) => {
        const l = String(label || '').toLowerCase();
        if (/silver|সিলভার|সাদা|white/.test(l)) return '#d9dde3';
        if (/black|কালো/.test(l)) return '#17171c';
        if (/gold|সোনালি|গোল্ড/.test(l)) return '#ecc02d';
        if (/brown|বাদামি|leather/.test(l)) return '#8a5a33';
        return DOT_COLORS[i % DOT_COLORS.length];
      };
      return (
        <section {...sec}>
          {d.title && <h2 className={themed ? 'lp-h2 lp-center copt-title' : 'copt-title'}
            style={themed ? undefined : { textAlign: 'center' }}>
            <IconPalette size={24} /><span>{stripEmoji(d.title)}</span>
          </h2>}
          {group && (
            <div className="copt-pills">
              {group.options.map((o, i) => (
                <span className="copt-pill" key={i}><span className="copt-dot" style={{ background: dotFor(o.label, i) }} />{o.label}</span>
              ))}
            </div>
          )}
          {images.length > 0 && <ImageCarousel images={images} />}
        </section>
      );
    }
    case 'codeBox': {
      // Phase 18: owner's pasted HTML/CSS/JS, sandboxed iframe.
      if (!codeBoxHasContent(d)) return null;
      return (
        <section {...sec} className={themed ? 'lp-sec codebox-sec' : 'codebox-sec'}>
          <CodeBoxSection data={d} />
        </section>
      );
    }
    case 'design': {
      // Phase 25: owner design section. Checkout designs render
      // their heading design + OUR order form (COD logic ours).
      const design = getDesign(d.designId);
      if (!design) return null;
      const uid = `s${index}`;
      const themeColor = cleanPageDesign(page?.design).themeColor;
      if (design.category === 'checkout') {
        const sellable = applyProductOptions(products || (product ? [product] : []), pageSettings);
        // Phase 36 (owner): checkout colour lives ONLY in
        // Settings → চেকআউট → স্টাইল.
        const checkoutTheme = pageSettings.checkoutStyle.themeColor;
        // Phase 37 (owner): the template's OWN built-in checkout
        // design is NOT rendered any more — preview/import showed
        // two checkouts (the design's fake form + ours). Only our
        // checkout remains, with its header band inside the box.
        return (
          <section id="order" style={{ '--co-theme': checkoutTheme }}>
            <div style={{ maxWidth: '100%', margin: '0 auto', padding: '30px var(--ws-section-pad-x, 20px)' }}>
              <OrderForm slug={page.slug} buttonText="অর্ডার কনফার্ম করুন" capture={capture}
                products={sellable} delivery={delivery} pageSettings={pageSettings} preview={edit} demoTemplateId={page.demoTemplateId || null} />
            </div>
          </section>
        );
      }
      return <DesignSection data={d} uid={uid} themeColor={themeColor} annotate={edit} />;
    }
    case 'orderForm': {
      const sellable = applyProductOptions(products || (product ? [product] : []), pageSettings);
      if (themed) {
        return (
          <section className="lp-sec lp-order-sec" id="order" style={{ '--co-theme': pageSettings.checkoutStyle.themeColor }}>
            {/* Phase 37: no separate heading above the box — the
                checkout header band inside it carries the title. */}
            <div className="lp-checkout">
              <OrderForm slug={page.slug} buttonText={d.buttonText} capture={capture}
                products={sellable} delivery={delivery} pageSettings={pageSettings} preview={edit} demoTemplateId={page.demoTemplateId || null} />
            </div>
          </section>
        );
      }
      return (
        <section style={{ ...wrap, '--co-theme': pageSettings.checkoutStyle.themeColor }} id="order" className="ws-checkout-sec">
          {sellable.length === 1 && (
            <p style={{ fontSize: 18 }}>
              {sellable[0].name} — <b>৳{sellable[0].price}</b>
              {sellable[0].regularPrice > sellable[0].price && (
                <> <s style={{ color: '#888' }}>৳{sellable[0].regularPrice}</s></>
              )}
            </p>
          )}
          <OrderForm slug={page.slug} buttonText={d.buttonText} capture={capture}
            products={sellable} delivery={delivery} pageSettings={pageSettings} preview={edit} demoTemplateId={page.demoTemplateId || null} />
        </section>
      );
    }
    default:
      return null;
  }
}

// Phase 29c: whole-section background colour wraps every section
// type identically on storefront and in the editor preview.
export default function SectionRenderer(props) {
  const bg = cleanSectionBg(props.section?.bg);
  const isDesign = props.section?.type === 'design';
  const isCheckout = props.section?.type === 'orderForm'
    || (isDesign && getDesign(props.section?.data?.designId)?.category === 'checkout');
  // Phase 36: classic/code sections follow the page theme colour
  // too (whole imported page recolours), a section's own colour
  // wins, and checkout never takes section/page colour — its
  // Settings theme is the single source.
  const pageTheme = cleanPageDesign(props.page?.design).themeColor;
  const color = isDesign || isCheckout
    ? '' : (cleanSectionColor(props.section?.color) || pageTheme);
  const body = <SectionBody {...props} />;
  if ((!bg && !color) || props.section?.hidden) return body;
  return (
    <div className={`${bg ? 'ws-sec-bg' : ''}${color ? ' ws-sec-color' : ''}`.trim()}
      style={{
        ...(bg ? { backgroundColor: bg, '--ws-sec-bg': bg } : {}),
        ...(color ? { '--ws-section-color': color } : {}),
      }}>{body}</div>
  );
}

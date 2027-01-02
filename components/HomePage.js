'use client';
// Phase 57 — homepage in the neon-lime brand system with dark/light
// and Bangla/English toggles (Bangla default). Copy lives in
// lib/home-i18n.js; data (prices, packages, demo templates) still
// comes from the server page so Super Admin edits show immediately.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import HomeFx from '@/components/HomeFx';
import PricingPackages from '@/components/PricingPackages';
import { HOME_COPY } from '@/lib/home-i18n';
import { demoPreviewHref } from '@/lib/demo-templates';

const bnDigits = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

function EditorDemo({ d }) {
  return (
    <div className="demo demo-editor" aria-hidden="true">
      <div className="demo-bar"><i /><i /><i /><span>funnelbd.com/dashboard</span></div>
      <div className="ed-body">
        <div className="ed-panel">
          <b>{d.editSection}</b>
          <label>{d.headline}</label>
          <div className="ed-field ed-typing"><span>{d.product}</span></div>
          <label>{d.price}</label>
          <div className="ed-field ed-price"><span className="ed-price-a">{d.p1}</span><span className="ed-price-b">{d.p2}</span></div>
          <div className="ed-swatches"><i className="on" /><i /><i /><i /></div>
          <div className="ed-publish">Publish</div>
        </div>
        <div className="ed-canvas">
          <div className="ed-page">
            <div className="ed-hero-img" />
            <div className="ed-headline">{d.product}</div>
            <div className="ed-sub">{d.sub}</div>
            <div className="ed-buy">{d.buy} — <span className="ed-price-a">{d.p1}</span><span className="ed-price-b">{d.p2}</span></div>
          </div>
          <svg className="ed-cursor" viewBox="0 0 24 24"><path d="M4 2l16 9-7 2-3 7z" fill="#17122b" stroke="#fff" strokeWidth="1.6" /></svg>
        </div>
      </div>
    </div>
  );
}

function OrderDemo({ d }) {
  return (
    <div className="demo demo-order" aria-hidden="true">
      <div className="od-checkout">
        <div className="od-band">{d.band}</div>
        <div className="od-field"><span>{d.name}</span></div>
        <div className="od-field"><span>{d.addr}</span></div>
        <div className="od-field"><span>01XXX-XXXXXX</span></div>
        <div className="od-btn">{d.total}</div>
      </div>
      <svg className="od-arrow" viewBox="0 0 60 24"><path d="M2 12h50M42 3l10 9-10 9" fill="none" stroke="#65a30d" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <div className="od-dash">
        <b>{d.today}</b>
        <div className="od-card od-new">
          <div><strong>{d.cust1}</strong><small>{d.cust1sub}</small></div>
          <span className="od-chip new">{d.isNew}</span>
        </div>
        <div className="od-card">
          <div><strong>{d.cust2}</strong><small>{d.cust2sub}</small></div>
          <span className="od-chip ship">{d.courier}</span>
        </div>
        <div className="od-steps">{d.steps.map((s, i) => <i key={s} className={i < 2 ? 'on' : ''}>{s}</i>)}</div>
      </div>
    </div>
  );
}

function RecoverDemo({ d }) {
  return (
    <div className="demo demo-recover" aria-hidden="true">
      <div className="rc-chat">
        <div className="rc-head"><span className="rc-ava">{d.customer[0]}</span><div><strong>{d.customer}</strong><small>WhatsApp</small></div></div>
        <div className="rc-msg rc-in">{d.msgIn}</div>
        <div className="rc-msg rc-out">{d.msgOut}</div>
        <div className="rc-tag">{d.tag}</div>
      </div>
      <div className="rc-events">
        <b>{d.pixel}</b>
        <span className="rc-ev e1">ViewContent</span>
        <span className="rc-ev e2">AddToCart</span>
        <span className="rc-ev e3">InitiateCheckout</span>
        <span className="rc-ev e4 hot">Purchase ✓</span>
        <small>{d.pixelNote}</small>
      </div>
    </div>
  );
}

const DEMOS = [EditorDemo, OrderDemo, RecoverDemo];

export default function HomePage({ startPrice, packages, demoTemplates, loggedIn, supportWhatsApp = '' }) {
  const waDigits = String(supportWhatsApp || '').replace(/\D/g, '');
  const waHref = waDigits ? `https://wa.me/${waDigits.startsWith('880') ? waDigits : `880${waDigits.replace(/^0/, '')}`}?text=${encodeURIComponent('আসসালামু আলাইকুম, FunnelBD সম্পর্কে জানতে চাই।')}` : '';
  const [theme, setTheme] = useState('light');
  const [lang, setLang] = useState('bn');
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prevOverflow; };
  }, [menuOpen]);
  useEffect(() => {
    try {
      const q = new URLSearchParams(location.search);
      const th = q.get('theme') || localStorage.getItem('funnelbd-home-theme');
      const lg = q.get('lang') || localStorage.getItem('funnelbd-home-lang');
      if (th === 'dark' || th === 'light') setTheme(th);
      if (lg === 'bn' || lg === 'en') setLang(lg);
    } catch { /* private mode — defaults stand */ }
  }, []);
  const pickTheme = (th) => { setTheme(th); try { localStorage.setItem('funnelbd-home-theme', th); } catch {} };
  const pickLang = (lg) => { setLang(lg); try { localStorage.setItem('funnelbd-home-lang', lg); } catch {} };
  const t = HOME_COPY[lang];
  const price = lang === 'bn' ? `৳${bnDigits(startPrice)}` : `৳${startPrice}`;

  return (
    <div className="mkt" data-theme={theme} lang={lang === 'bn' ? 'bn' : 'en'}>
      <HomeFx />
      <header className="mkt-header">
        <div className="mkt-wrap mkt-header-in">
          <Link className="mkt-logo" href="/" aria-label="FunnelBD">
            <span className="mkt-logo-badge">F</span>
            <span><b>Funnel<span className="logo-bd">BD</span></b><small>Crafting Your Sales Funnel</small></span>
          </Link>
          <nav className="mkt-nav">
            <a className="navlink" href="#features">{t.nav.features}</a>
            <a className="navlink" href="#templates">{t.nav.templates}</a>
            <a className="navlink" href="#pricing">{t.nav.pricing}</a>
            <a className="navlink" href="#faq">{t.nav.faq}</a>
            <span className="mkt-toggles">
              <span className="mkt-lang" role="group" aria-label="Language">
                <button type="button" className={lang === 'bn' ? 'on' : ''} onClick={() => pickLang('bn')}>বাংলা</button>
                <button type="button" className={lang === 'en' ? 'on' : ''} onClick={() => pickLang('en')}>EN</button>
              </span>
              <button type="button" className="mkt-theme-btn" aria-label={theme === 'dark' ? 'Light mode' : 'Dark mode'}
                onClick={() => pickTheme(theme === 'dark' ? 'light' : 'dark')}>
                {theme === 'dark' ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
                )}
              </button>
            </span>
            <Link className="mkt-login-btn" href="/login">{t.nav.login}</Link>
            <Link className="mkt-cta" href="/register"><span className="cta-full">{t.nav.cta}</span><span className="cta-short">{lang === 'bn' ? 'শুরু করুন' : 'Start'}</span></Link>
            <button type="button" className={`mkt-menu-btn${menuOpen ? ' open' : ''}`}
              aria-label={menuOpen ? t.nav.close : t.nav.menu} aria-expanded={menuOpen} aria-controls="mkt-mobile-menu"
              onClick={() => setMenuOpen((v) => !v)}>
              <span /><span /><span />
            </button>
          </nav>
        </div>
      </header>
      {/* Phase 83: drawer lives OUTSIDE the glass header — the header's
          backdrop-filter would trap a fixed child inside the header box.
          No `hidden` toggle either: that killed the open transition and
          made the menu feel stuck/laggy; transform-only slide instead. */}
      <div className={`mkt-menu-scrim${menuOpen ? ' open' : ''}`} aria-hidden="true" onClick={() => setMenuOpen(false)} />
      <div className={`mkt-mobile-menu${menuOpen ? ' open' : ''}`} id="mkt-mobile-menu" aria-hidden={!menuOpen}>
        <div className="mkt-mobile-head">
          <span className="mkt-logo-badge" aria-hidden="true">F</span>
          <b>Funnel<span className="logo-bd">BD</span></b>
          <button type="button" className="mkt-mobile-close" aria-label={t.nav.close} onClick={() => setMenuOpen(false)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <div className="mkt-mobile-auth">
          <Link className="mkt-mobile-register" href="/register" onClick={() => setMenuOpen(false)}>{t.nav.register}</Link>
          <Link className="mkt-mobile-login" href="/login" onClick={() => setMenuOpen(false)}>{t.nav.loginMenu}</Link>
        </div>
        <nav className="mkt-mobile-links" aria-label={t.nav.menu}>
          <a href="#features" onClick={() => setMenuOpen(false)}><span className="mkt-mobile-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l1.7 4.6L18 9l-4.3 1.4L12 15l-1.7-4.6L6 9l4.3-1.4z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg></span><span className="mkt-mobile-label">{t.nav.features}</span><span className="mkt-mobile-chev" aria-hidden="true">›</span></a>
          <a href="#templates" onClick={() => setMenuOpen(false)}><span className="mkt-mobile-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 9v11"/></svg></span><span className="mkt-mobile-label">{t.nav.designs}</span><span className="mkt-mobile-chev" aria-hidden="true">›</span></a>
          <a href="#pricing" onClick={() => setMenuOpen(false)}><span className="mkt-mobile-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M20.6 13.4L13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.2"/></svg></span><span className="mkt-mobile-label">{t.nav.packages}</span><span className="mkt-mobile-chev" aria-hidden="true">›</span></a>
          <a href="#how" onClick={() => setMenuOpen(false)}><span className="mkt-mobile-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M10 8.5l6 3.5-6 3.5z"/></svg></span><span className="mkt-mobile-label">{t.nav.how}</span><span className="mkt-mobile-chev" aria-hidden="true">›</span></a>
          <a href="#faq" onClick={() => setMenuOpen(false)}><span className="mkt-mobile-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-8 8H4l-1 1V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z"/><path d="M9.5 9.5A2.5 2.5 0 1 1 12 12v1"/><circle cx="12" cy="16.5" r=".6" fill="currentColor"/></svg></span><span className="mkt-mobile-label">{t.nav.faq}</span><span className="mkt-mobile-chev" aria-hidden="true">›</span></a>
        </nav>
      </div>

      <section className="mkt-hero">
        {/* Phase 89 — hero following owner's HTML code: grid + blobs +
            rings + dashed paths behind a centered copy block. */}
        <div className="hero-bg" aria-hidden="true">
          <i className="hb1" /><i className="hb2" /><i className="hr1" /><i className="hr2" /><i className="hs1" /><i className="hs2" />
          <svg viewBox="0 0 1200 500" preserveAspectRatio="none">
            <path d="M-20 400C200 260 380 520 640 400S1000 200 1220 300" />
            <path d="M-20 440C240 320 420 540 700 430S1040 260 1220 350" />
          </svg>
        </div>
        <div className="mkt-wrap hero-in">
          <div className="hero-copy">
            <span className="mkt-pill"><i />{t.hero.pill}</span>
            {lang === 'bn' ? (
              <h1>মাত্র <span className="hero-price">{price}</span>-এ <em>Landing</em> পেজ বানান,<br />
                ডোমেইন-হোস্টিংয়ের <span className="hero-mark">খরচ ছাড়াই<svg viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden="true"><path d="M4 14C80 5 200 4 296 11" /></svg></span></h1>
            ) : (
              <h1>Build a <em>landing</em> page for just <span className="hero-price">{price}</span>,<br />
                with no <span className="hero-mark">domain or hosting cost<svg viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden="true"><path d="M4 14C80 5 200 4 296 11" /></svg></span></h1>
            )}
            <p className="sub">{t.hero.sub}</p>
            <div className="mkt-hero-btns">
              <Link className="btn mkt-btn-big hero-cta-color hero-main" href="/register">{t.hero.cta1}</Link>
              <a className="btn secondary mkt-btn-big hero-cta-plain hero-alt" href="#pricing">{t.hero.cta3}</a>
            </div>
            <ul className="mkt-trust">
              {t.hero.trust.map((x) => <li key={x}>{x}</li>)}
            </ul>
          </div>
          <div className="hero-demo">
            <EditorDemo d={t.demo} />
            <div className="float-chip fc-order"><b>{t.hero.chips[0][0]}</b><span>{t.hero.chips[0][1]}</span></div>
            <div className="float-chip fc-pixel"><b>{t.hero.chips[1][0]}</b><span>{t.hero.chips[1][1]}</span></div>
            <div className="float-chip fc-courier"><b>{t.hero.chips[2][0]}</b><span>{t.hero.chips[2][1]}</span></div>
          </div>
        </div>
      </section>

      <div className="mkt-marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((n) => (
            <span key={n}>{t.marquee.map((m) => <span key={m}>{m} <i>•</i> </span>)}</span>
          ))}
        </div>
      </div>

      <section className="mkt-section sec-features" id="features">
        <div className="mkt-wrap">
          {t.shows.map((s, i) => {
            const Demo = DEMOS[i];
            return (
              <div className={`show-row${i === 1 ? ' flip' : ''} reveal`} key={s.kicker}>
                <div className="show-copy">
                  <span className="show-kicker">{s.kicker}</span>
                  <h2>{s.h2}</h2>
                  <p>{s.p}</p>
                  <ul className="tick-list">{s.ticks.map((x) => <li key={x}>{x}</li>)}</ul>
                </div>
                <Demo d={t.demo} />
              </div>
            );
          })}
          <div className="feat-grid reveal">
            {t.smallFeatures.map(([title, text]) => (
              <div className="feat" key={title}><h3>{title}</h3><p>{text}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="mkt-section tinted sec-templates" id="templates">
        <div className="mkt-wrap">
          <h2 className="reveal tpl-h2"><span className="tpl-h2-brand">{t.templates.h2a}</span> <span className="tpl-h2-rest">{t.templates.h2b}</span></h2>
          <p className="lead reveal">{t.templates.lead}</p>
          <div className="tpl-grid">
            {demoTemplates.map((tpl, tplIdx) => (
              <div className="tpl reveal" key={tpl.key}>
                <a className="tpl-prev" href={demoPreviewHref(tpl)} target="_blank" rel="noreferrer"
                  aria-label={`${tpl.name} ${t.templates.preview}`}>
                  <img src={tpl.photoUrl} alt={`${tpl.name} ${t.templates.design}`}
                    loading={tplIdx < 2 ? 'eager' : 'lazy'} decoding="async"
                    onError={(e) => { const el = e.currentTarget; if (!el.dataset.fbk) { el.dataset.fbk = '1'; el.src = `/api/img/template-thumbs/${tpl.templateId}.jpg?v=4`; } }} />
                </a>
                <div className="tpl-body">
                  <h3>{tpl.name}</h3>
                  <span className="tpl-actions">
                    <a className="tpl-preview-btn" href={demoPreviewHref(tpl)} target="_blank" rel="noreferrer">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
                      {t.templates.preview}
                    </a>
                    <Link className="tpl-import-btn" href={loggedIn ? '/dashboard/pages/new' : '/register'}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12m0 0 4.5-4.5M12 15 7.5 10.5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>
                      {lang === 'bn' ? 'ইম্পোর্ট করুন' : 'Import'}
                    </Link>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mkt-section sec-how" id="how">
        <div className="mkt-wrap">
          <h2 className="reveal">{t.how.h2}</h2>
          <div className="steps reveal">
            {t.how.steps.map(([num, title, text]) => (
              <div className="step" key={num}><div className="num">{num}</div><h3>{title}</h3><p>{text}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="mkt-section tinted sec-pricing" id="pricing">
        <div className="mkt-wrap">
          <h2 className="reveal">{t.pricing.h2}</h2>
          <p className="lead reveal">{t.pricing.lead}</p>
          <PricingPackages packages={packages} loggedIn={loggedIn} lang={lang} />
          <p className="price-note">{t.pricing.note}</p>
        </div>
      </section>

      <section className="mkt-section sec-faq" id="faq">
        <div className="mkt-wrap">
          <h2 className="reveal">{t.faqH2}</h2>
          <div className="faq reveal">
            {t.faqs.map(([q, a], i) => (
              <details key={q}>
                <summary>
                  <span className="faq-num">{lang === 'bn' ? bnDigits(i + 1) : i + 1}</span>
                  <span className="faq-q">{q}</span>
                  <span className="faq-chev" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
                  </span>
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
          <div className="mkt-final reveal">
            <div className="cta-abstract" aria-hidden="true">
              <i className="cta-ring r1" /><i className="cta-ring r2" /><i className="cta-ring r3" />
              <i className="cta-blob b1" /><i className="cta-blob b2" />
              <i className="cta-dots d1" /><i className="cta-dots d2" />
              <i className="cta-shine" />
            </div>
            <div className="cta-floats" aria-hidden="true">
              <span className="cta-chip c1">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 7h15l-1.5 9h-12z" /><path d="M6 7L5 3H2" /><circle cx="9" cy="20" r="1.6" /><circle cx="18" cy="20" r="1.6" /></svg>
                {t.final.chips[0]}
              </span>
              <span className="cta-chip c2">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /></svg>
                {t.final.chips[1]}
              </span>
              <span className="cta-chip c3">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 8h13v9H1zM14 11h4l3 3v3h-7z" /><circle cx="6" cy="19" r="1.8" /><circle cx="17.5" cy="19" r="1.8" /></svg>
                {t.final.chips[2]}
              </span>
              <span className="cta-chip c4">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M7 6.5h.01M10 6.5h.01" /></svg>
                {t.final.chips[3]}
              </span>
            </div>
            <h2>{t.final.h2}</h2>
            <p>{t.final.p}</p>
            <Link className="btn mkt-btn-big" href="/register">{t.final.cta}</Link>
          </div>
        </div>
      </section>

      <footer className="mkt-footer">
        <div className="mkt-wrap">
          <div className="mkt-footer-grid">
            <div>
              <Link className="mkt-logo" href="/" aria-label="FunnelBD">
                <span className="mkt-logo-badge">F</span>
                <span><b>Funnel<span className="logo-bd">BD</span></b><small>Crafting Your Sales Funnel</small></span>
              </Link>
              <p className="footer-about">{t.footer.about}</p>
              <div className="footer-socials">
                <a className="footer-social fb" href="https://www.facebook.com/funnelbdofficial" target="_blank" rel="noreferrer" aria-label="Facebook">
                  <span className="social-bg" aria-hidden="true" />
                  <span className="social-glass">
                    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-7h2.4l.4-3h-2.8V9.1c0-.9.3-1.5 1.6-1.5h1.3V4.9c-.6-.1-1.4-.2-2.2-.2-2.2 0-3.7 1.3-3.7 3.8V11H8v3h2.5v7h3Z"/></svg>
                  </span>
                </a>
                {waHref && (
                  <a className="footer-social wa" href={waHref} target="_blank" rel="noreferrer" aria-label="WhatsApp">
                    <span className="social-bg" aria-hidden="true" />
                    <span className="social-glass">
                      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.3Z"/></svg>
                    </span>
                  </a>
                )}
                <a className="footer-social ig" href="#" aria-label="Instagram">
                  <span className="social-bg" aria-hidden="true" />
                  <span className="social-glass">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/></svg>
                  </span>
                </a>
              </div>
            </div>
            <div>
              <h4>{t.footer.product}</h4>
              <a href="#features">{t.nav.features}</a>
              <a href="#templates">{t.nav.templates}</a>
              <a href="#pricing">{t.nav.pricing}</a>
            </div>
            <div>
              <h4>{t.footer.account}</h4>
              <Link href="/register">{t.footer.free}</Link>
              <Link href="/login">{t.nav.login}</Link>
              <a href="#faq">{t.faqH2}</a>
              <Link href="/terms">শর্তাবলী</Link>
              <Link href="/privacy">গোপনীয়তা নীতি</Link>
              <Link href="/refund">রিফান্ড নীতি</Link>
              {waHref && <a href={waHref} target="_blank" rel="noreferrer">WhatsApp সাপোর্ট</a>}
            </div>
          </div>
          <div className="mkt-footer-bottom">
            <span>© {new Date().getFullYear()} FunnelBD · SHERA IT</span>
            <span>{t.footer.bottom}</span>
          </div>
        </div>
      </footer>
      {waHref && (
        <a className="mkt-wa-float" href={waHref} target="_blank" rel="noreferrer" aria-label="WhatsApp সাপোর্ট">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.3Z"/></svg>
          <span>সাপোর্ট</span>
        </a>
      )}
    </div>
  );
}

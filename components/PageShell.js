// Template chrome for public shop pages — resolves the page
// template's colour theme (lib/templates.js getTheme) and the
// page's own design choices (lib/page-design.js: font, order-button
// style + animation — Phase 17) and wraps the sections with:
//   • CSS variables the themed section styles read (globals.css).
//   • the chosen Bangla font (Hind Siliguri default; other fonts
//     load from Google Fonts for this page only).
//   • btn-style-*/btn-anim-* classes every order CTA, the sticky
//     button and the checkout submit read.
//   • the footer line + a sticky mobile order button (themed).
import { getTheme } from '@/lib/templates';
import { cleanPageDesign, getPageFont, googleFontsHref } from '@/lib/page-design';
import { IconCart } from './landingIcons';

export default function PageShell({ templateId, shopName, design, children }) {
  const theme = getTheme(templateId);
  const d = cleanPageDesign(design);
  const font = getPageFont(d);
  const year = new Date().getFullYear();
  const designClasses = `page-shell btn-style-${d.buttonStyle} btn-anim-${d.buttonAnimation}`;
  const fontLink = d.font !== 'hind-siliguri' ? (
    <link href={googleFontsHref([font])} rel="stylesheet" />
  ) : null;

  if (!theme.themed) {
    // Phase 25: owner's pre-built design templates carry their own
    // footer section — no extra footer line, but keep the sticky
    // mobile order button.
    const isDesignTpl = String(templateId || '').startsWith('tpl-');
    return (
      <main className={designClasses} style={{ fontFamily: font.family, '--ws-page-width': `${d.pageWidth}px`, ...(d.themeColor ? { '--ws-page-theme': d.themeColor, '--tpl-primary': d.themeColor } : {}) }}>
        {fontLink}
        {children}
        {!isDesignTpl && (
          <footer style={{ textAlign: 'center', padding: 22 }} className="muted">
            {shopName} — ক্যাশ অন ডেলিভারি সারা দেশে
          </footer>
        )}
        {isDesignTpl && (
          <a href="#order" className="tpl-sticky-order order-cta">
            <IconCart size={21} /><span>অর্ডার করুন</span>
          </a>
        )}
      </main>
    );
  }
  const vars = {
    // Phase 36: page theme colour recolours themed templates too.
    ...(d.themeColor ? { '--ws-page-theme': d.themeColor } : {}),
    '--tpl-primary': d.themeColor || theme.primary,
    '--tpl-accent': d.themeColor || theme.accent,
    '--tpl-price': d.themeColor || theme.price,
    '--tpl-soft': theme.soft,
    '--tpl-problem-bg': theme.problemBg,
    '--tpl-solution-bg': theme.solutionBg,
    '--tpl-gold': d.themeColor || theme.gold,
    // Phase 16: whole-page tokens — the theme paints the entire
    // page background/text/cards, not just buttons.
    '--tpl-bg': theme.bg,
    '--tpl-ink': theme.ink,
    '--tpl-muted': theme.muted,
    '--tpl-card': theme.card,
    '--tpl-card-border': theme.cardBorder,
    '--tpl-heading': theme.heading,
    fontFamily: font.family,
    '--ws-page-width': `${d.pageWidth}px`,
  };
  return (
    <main className={`tpl-themed tpl-${theme.id} ${designClasses}`} style={vars}>
      {fontLink}
      {children}
      <footer className="tpl-footer">
        © {year} {shopName} — All Rights Reserved
      </footer>
      {theme.stickyOrder && (
        <a href="#order" className="tpl-sticky-order order-cta">
          <IconCart size={21} /><span>অর্ডার করুন</span>
        </a>
      )}
    </main>
  );
}

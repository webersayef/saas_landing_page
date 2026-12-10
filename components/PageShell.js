// Phase 11: template chrome for public shop pages — resolves the
// page template's colour theme (lib/templates.js getTheme) and
// wraps the sections with:
//   • CSS variables the themed section styles read (globals.css
//     Phase 11 block) — only on themed templates; the older
//     templates render exactly as before.
//   • the footer line: the imported templates use a copyright line
//     bound to the shop name; older templates keep the COD line.
//   • a sticky mobile "অর্ডার করুন" button (themed templates only).
// The Hind Siliguri webfont itself is loaded once in the root
// layout; themed pages additionally pin the font stack inline so
// the template look holds even if global styles change.
import { getTheme } from '@/lib/templates';

export default function PageShell({ templateId, shopName, children }) {
  const theme = getTheme(templateId);
  const year = new Date().getFullYear();
  if (!theme.themed) {
    return (
      <main>
        {children}
        <footer style={{ textAlign: 'center', padding: 22 }} className="muted">
          {shopName} — ক্যাশ অন ডেলিভারি সারা দেশে
        </footer>
      </main>
    );
  }
  const vars = {
    '--tpl-primary': theme.primary,
    '--tpl-accent': theme.accent,
    '--tpl-price': theme.price,
    '--tpl-soft': theme.soft,
    '--tpl-problem-bg': theme.problemBg,
    '--tpl-solution-bg': theme.solutionBg,
    '--tpl-gold': theme.gold,
    fontFamily: "'Hind Siliguri', system-ui, sans-serif",
  };
  return (
    <main className="tpl-themed" style={vars}>
      {children}
      <footer style={{ textAlign: 'center', padding: 22 }} className="muted">
        © {year} {shopName} — All Rights Reserved
      </footer>
      {theme.stickyOrder && (
        <a href="#order" className="tpl-sticky-order">🛒 অর্ডার করুন</a>
      )}
    </main>
  );
}

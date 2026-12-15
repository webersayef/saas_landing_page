'use client';
// Phase 21 — extracted from the page editor so the SAME design card
// (Bangla font + order-button style/animation, Phase 17) powers both
// the editor and the Landing Pages → স্টাইল tab.
import {
  PAGE_FONTS, BUTTON_STYLES, BUTTON_ANIMATIONS,
  cleanPageDesign, googleFontsHref, DEFAULT_PAGE_WIDTH,
  MIN_PAGE_WIDTH, MAX_PAGE_WIDTH,
} from '@/lib/page-design';

// Phase 17: per-page design — Bangla font, order-button style and
// animation. Stored on the page (design jsonb) and applied to every
// order CTA + sticky button + checkout submit on the storefront.
export default function PageDesignCard({ design, onChange }) {
  const set = (patch) => onChange(cleanPageDesign({ ...design, ...patch }));
  const font = PAGE_FONTS.find((f) => f.id === design.font) || PAGE_FONTS[0];
  return (
    <div className="settings-group">
      {/* Load every offered font here so the previews render truly. */}
      <link href={googleFontsHref()} rel="stylesheet" />
      <h2 className="section-title">পেজের ডিজাইন (ফন্ট ও অর্ডার বাটন)</h2>
      <div className="field">
        <label htmlFor="page-font">পেজের ফন্ট</label>
        <select id="page-font" value={design.font}
          onChange={(e) => set({ font: e.target.value })}>
          {PAGE_FONTS.map((f) => (
            <option key={f.id} value={f.id}>{f.label}</option>
          ))}
        </select>
        <p className="settings-note" style={{ fontFamily: font.family, fontSize: 19 }}>
          নমুনা: ক্যাশ অন ডেলিভারি সারা দেশে — আজই অর্ডার করুন
        </p>
      </div>
      <div className="field">
        <label>থিম কালার (পুরো পেজের রং)</label>
        <div className="color-row">
          <input type="color" value={design.themeColor || '#7c3aed'}
            onChange={(e) => set({ themeColor: e.target.value })} />
          <span>{design.themeColor ? design.themeColor : 'ডিজাইনের আসল রং'}</span>
          {design.themeColor && (
            <button type="button" className="edit-btn"
              onClick={() => set({ themeColor: '' })}>আসল রঙে ফিরুন</button>
          )}
        </div>
      </div>
      <div className="field">
        <label htmlFor="page-width">পেজের প্রস্থ — ডেস্কটপ ({design.pageWidth}px)</label>
        <div className="style-size-row">
          <input id="page-width" type="range" min={MIN_PAGE_WIDTH} max={MAX_PAGE_WIDTH} step="10"
            value={design.pageWidth}
            onChange={(e) => set({ pageWidth: Number(e.target.value) })} />
          <input type="number" min={MIN_PAGE_WIDTH} max={MAX_PAGE_WIDTH} step="10"
            value={design.pageWidth} aria-label="পেজের প্রস্থ (px)"
            onChange={(e) => set({ pageWidth: Number(e.target.value) })} />
          {design.pageWidth !== DEFAULT_PAGE_WIDTH && (
            <button type="button" className="edit-btn"
              onClick={() => set({ pageWidth: DEFAULT_PAGE_WIDTH })}>1240px</button>
          )}
        </div>
      </div>
      <div className="field">
        <label>অর্ডার বাটনের স্টাইল</label>
        <div className="theme-toggle" role="group" aria-label="অর্ডার বাটনের স্টাইল">
          {BUTTON_STYLES.map((st) => (
            <button key={st.id} type="button"
              className={`theme-option${design.buttonStyle === st.id ? ' active' : ''}`}
              aria-pressed={design.buttonStyle === st.id}
              title={st.description}
              onClick={() => set({ buttonStyle: st.id })}>
              {st.label}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>বাটনের অ্যানিমেশন</label>
        <div className="theme-toggle" role="group" aria-label="বাটনের অ্যানিমেশন">
          {BUTTON_ANIMATIONS.map((an) => (
            <button key={an.id} type="button"
              className={`theme-option${design.buttonAnimation === an.id ? ' active' : ''}`}
              aria-pressed={design.buttonAnimation === an.id}
              title={an.description}
              onClick={() => set({ buttonAnimation: an.id })}>
              {an.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

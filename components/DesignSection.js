// Phase 25 — renders one owner design section (section library /
// pre-built landing pages). Markup/CSS/JS come from his supplied
// designs (lib/design-library.js); editable field values are
// escaped there. Colour: section override > page theme colour >
// the design's own accent (hubhu original).
import { renderDesign, cleanHexColor } from '@/lib/design-render';

export default function DesignSection({ data, uid, themeColor, children, annotate = false }) {
  const r = renderDesign(data, uid, { annotate });
  if (!r) return null;
  const color = cleanHexColor(data?.color) || cleanHexColor(themeColor) || r.design.accent;
  return (
    <div className={`ws-design-sec ws-design-${r.design.category}`} style={{ '--ws-theme': color }}>
      <style dangerouslySetInnerHTML={{ __html: r.css }} />
      <div dangerouslySetInnerHTML={{ __html: r.html }} />
      {children}
      {r.js ? <script dangerouslySetInnerHTML={{ __html: r.js }} /> : null}
    </div>
  );
}

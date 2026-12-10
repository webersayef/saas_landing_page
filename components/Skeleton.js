// Phase 17 loading treatment — branded skeleton screens + spinner
// in the purple→magenta identity, replacing every bare
// "লোড হচ্ছে…" text in the dashboard. Shimmer respects
// prefers-reduced-motion (globals.css).
export function Spinner({ size = 16 }) {
  return (
    <span
      className="brand-spinner"
      style={{ width: size, height: size }}
      role="status"
      aria-label="লোড হচ্ছে"
    />
  );
}

// Button busy label: spinner + the action text.
export function BusyText({ children }) {
  return (
    <span className="busy-text">
      <Spinner size={15} />
      <span>{children}</span>
    </span>
  );
}

const Bar = ({ w = '100%', h = 16, style }) => (
  <span className="sk-bar" style={{ width: w, height: h, ...style }} />
);

export function SkeletonCards({ count = 6 }) {
  return (
    <div className="sk-cards" aria-busy="true" aria-label="লোড হচ্ছে">
      {Array.from({ length: count }, (_, i) => (
        <div className="sk-card" key={i}>
          <Bar w="45%" h={26} style={{ margin: '0 auto 10px' }} />
          <Bar w="75%" h={14} style={{ margin: '0 auto' }} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 6 }) {
  return (
    <div className="sk-panel" aria-busy="true" aria-label="লোড হচ্ছে">
      <Bar w="34%" h={22} style={{ marginBottom: 18 }} />
      {Array.from({ length: rows }, (_, i) => (
        <div className="sk-row" key={i}>
          <Bar w="26%" />
          <Bar w="20%" />
          <Bar w="16%" />
          <Bar w="12%" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonList({ rows = 5 }) {
  return (
    <div className="sk-panel" aria-busy="true" aria-label="লোড হচ্ছে">
      {Array.from({ length: rows }, (_, i) => (
        <div className="sk-row" key={i}>
          <span className="sk-thumb" />
          <span style={{ flex: 1 }}>
            <Bar w="55%" h={17} style={{ marginBottom: 8 }} />
            <Bar w="35%" h={13} />
          </span>
          <Bar w="11%" h={30} />
        </div>
      ))}
    </div>
  );
}

// Full dashboard screen skeleton — used by app/dashboard/loading.js
// so navigation paints instantly while the server + client data
// resolve, and by form-style screens.
export function SkeletonPage() {
  return (
    <div aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="sk-head">
        <Bar w="240px" h={30} />
        <Bar w="150px" h={42} style={{ borderRadius: 999 }} />
      </div>
      <SkeletonCards count={6} />
      <SkeletonTable rows={5} />
    </div>
  );
}

export function SkeletonForm() {
  return (
    <div className="sk-panel" aria-busy="true" aria-label="লোড হচ্ছে">
      <Bar w="38%" h={22} style={{ marginBottom: 20 }} />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} style={{ marginBottom: 18 }}>
          <Bar w="22%" h={14} style={{ marginBottom: 8 }} />
          <Bar w="100%" h={44} style={{ borderRadius: 10 }} />
        </div>
      ))}
      <Bar w="170px" h={46} style={{ borderRadius: 999 }} />
    </div>
  );
}

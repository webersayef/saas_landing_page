// Professional inline SVG icons for landing pages (Phase 17).
// The owner rejected emoji-style icons on order buttons and template
// sections; these are consistent 24×24 stroke icons (1.8 width,
// round caps/joins) in the same visual language as the dashboard's
// adminIcons set. Colour always inherits via currentColor.

function base(size, children) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    focusable: false,
    children,
  };
}

function make(paths) {
  return function Icon({ size = 20, className = 'lp-ico' }) {
    const props = base(size, paths);
    return <svg {...props} className={className} />;
  };
}

export const IconCart = make(
  <>
    <circle cx="9" cy="20" r="1.5" />
    <circle cx="18" cy="20" r="1.5" />
    <path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.5L21 8H6" />
  </>
);

export const IconBag = make(
  <>
    <path d="M5 8h14l-1.2 12.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z" />
    <path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" />
  </>
);

export const IconArrowRight = make(<path d="M4 12h15m-6-6 6 6-6 6" />);

export const IconPhone = make(
  <path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
);

export const IconChat = make(
  <path d="M21 12a8 8 0 0 1-11.7 7.1L3 21l1.9-5.8A8 8 0 1 1 21 12Z" />
);

export const IconTruck = make(
  <>
    <path d="M2 6h12v10H2zM14 10h3.6L21 13.4V16h-7" />
    <circle cx="6.5" cy="18" r="1.8" />
    <circle cx="17" cy="18" r="1.8" />
  </>
);

export const IconShieldCheck = make(
  <>
    <path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10Z" />
    <path d="m9 12 2 2 4-4" />
  </>
);

export const IconCash = make(
  <>
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.8" />
    <path d="M6 9.5h.01M18 14.5h.01" />
  </>
);

export const IconFabric = make(
  <>
    <path d="M4 5c3-2 5 2 8 0s5 2 8 0v14c-3 2-5-2-8 0s-5-2-8 0V5Z" />
    <path d="M4 10c3-2 5 2 8 0s5 2 8 0M4 15c3-2 5 2 8 0s5 2 8 0" />
  </>
);

export const IconGem = make(
  <>
    <path d="M7 3h10l4 6-9 12L3 9l4-6Z" />
    <path d="M3 9h18M12 21 8.5 9 12 3l3.5 6L12 21" />
  </>
);

export const IconClock = make(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.5 2" />
  </>
);

export const IconGear = make(
  <>
    <circle cx="12" cy="12" r="3.2" />
    <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" />
  </>
);

export const IconSparkle = make(
  <path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4L12 3ZM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" />
);

export const IconGift = make(
  <>
    <rect x="3" y="8" width="18" height="4" />
    <path d="M5 12v9h14v-9M12 8v13M12 8a3 3 0 1 1 3-3c0 2-3 3-3 3Zm0 0a3 3 0 1 0-3-3c0 2 3 3 3 3Z" />
  </>
);

export const IconStar = make(
  <path d="m12 3 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.9-5.4 2.9 1-6L3.3 9.4l6-.9L12 3Z" />
);

export const IconCheck = make(<path d="M20 6 9 17l-5-5" />);

export const IconX = make(<path d="M18 6 6 18M6 6l12 12" />);

export const IconAlert = make(
  <>
    <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    <path d="M12 9v4M12 17h.01" />
  </>
);

export const IconLeaf = make(
  <>
    <path d="M5 19C5 10 11 4.5 20 4c.5 9-5 15-14 15" />
    <path d="M5 19c2-5 6-9 11-11" />
  </>
);

export const IconPalette = make(
  <>
    <path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2.2 0-1 .8-1.8 1.8-1.8H18a3 3 0 0 0 3-3c0-5-4-11-9-11Z" />
    <circle cx="7.5" cy="10.5" r="1" />
    <circle cx="12" cy="7.5" r="1" />
    <circle cx="16.5" cy="10.5" r="1" />
  </>
);

'use client';
// Phase 11: gallery carousel mode — one square (1:1) product image
// at a time with prev/next arrows and dots (the source pages'
// gallery + colour-showcase sliders). Falls back to a single static
// image when there is nothing to slide.
import { useState } from 'react';

export default function ImageCarousel({ images = [], style, marker }) {
  const list = (Array.isArray(images) ? images : []).filter(Boolean);
  const [idx, setIdx] = useState(0);
  if (!list.length) return null;
  const safe = Math.min(idx, list.length - 1);
  if (list.length === 1) {
    return (
      <div className="gal-carousel" style={style} {...(marker ? { 'data-ws-field': marker } : {})}>
        <img src={list[0]} alt="" style={style?.height ? { height: '100%' } : undefined} />
      </div>
    );
  }
  const go = (dir) => setIdx((safe + dir + list.length) % list.length);
  return (
    <div className="gal-carousel" style={style} {...(marker ? { 'data-ws-field': marker } : {})}>
      <img src={list[safe]} alt="" style={style?.height ? { height: '100%' } : undefined} />
      <button type="button" className="gal-nav gal-prev" aria-label="আগের ছবি" onClick={() => go(-1)}>‹</button>
      <button type="button" className="gal-nav gal-next" aria-label="পরের ছবি" onClick={() => go(1)}>›</button>
      <div className="gal-dots">
        {list.map((_, i) => (
          <button key={i} type="button" aria-label={`ছবি ${i + 1}`}
            className={i === safe ? 'gal-dot active' : 'gal-dot'}
            onClick={() => setIdx(i)} />
        ))}
      </div>
    </div>
  );
}

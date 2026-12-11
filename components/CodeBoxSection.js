'use client';
// Phase 18 — renders the owner's pasted HTML/CSS/JS in a sandboxed
// iframe (see lib/code-box.js for the isolation model: opaque origin,
// no allow-same-origin, no top navigation). Auto-height comes from
// the injected reporter's postMessage; we only accept messages whose
// source is this exact iframe window.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildCodeBoxDocument, sanitizeCodeBoxData, CODE_BOX_SANDBOX, CODE_BOX_HEIGHT_MESSAGE,
} from '@/lib/code-box';

export default function CodeBoxSection({ data }) {
  const d = sanitizeCodeBoxData(data);
  const doc = useMemo(() => buildCodeBoxDocument(data), [data]);
  const frameRef = useRef(null);
  const [autoHeight, setAutoHeight] = useState(240);

  useEffect(() => {
    if (d.height > 0) return undefined; // fixed height wins
    function onMessage(e) {
      if (!frameRef.current || e.source !== frameRef.current.contentWindow) return;
      if (!e.data || e.data.type !== CODE_BOX_HEIGHT_MESSAGE) return;
      const h = Number(e.data.height);
      if (Number.isFinite(h) && h > 0) {
        setAutoHeight(Math.min(10000, Math.max(40, Math.ceil(h))));
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [d.height]);

  return (
    <div className="codebox-wrap">
      {d.title && <h2 className="codebox-title">{d.title}</h2>}
      <iframe
        ref={frameRef}
        className="codebox-frame"
        title={d.title || 'কাস্টম কোড সেকশন'}
        sandbox={CODE_BOX_SANDBOX}
        srcDoc={doc}
        loading="lazy"
        style={{ height: d.height > 0 ? d.height : autoHeight }}
      />
    </div>
  );
}

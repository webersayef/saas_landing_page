'use client';
// Minimal description editor (Phase 54, owner correction): a clean
// box, nothing else. Only when text is selected does a small white
// floating pill appear above the selection with just three things —
// bold, text size −/+, and text colour. No permanent toolbar, no
// colourful swatch row. Emits HTML via onChange; the server
// sanitises it again (lib/rich-text.js). Uncontrolled (initial HTML
// set once) so the caret never jumps.
import { useCallback, useEffect, useRef, useState } from 'react';
import { richTextToHtml } from '@/lib/rich-text';

// Small, quiet palette — shown only after tapping the colour button.
const COLORS = ['#111827', '#65d600', '#dc2626', '#16a34a', '#2563eb', '#6b7280'];
const MIN_SIZE = 12;
const MAX_SIZE = 32;

export default function RichTextEditor({ value, onChange, placeholder, tall = false, ariaLabel }) {
  const ref = useRef(null); // editable body
  const wrapRef = useRef(null); // positioning context
  const [bar, setBar] = useState(null); // {top, left} | null
  const [palette, setPalette] = useState(false);

  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== richTextToHtml(value)) {
      ref.current.innerHTML = richTextToHtml(value);
    }
    // Initial mount only — afterwards the editor owns its DOM.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emit = useCallback(() => {
    if (ref.current) onChange(ref.current.innerHTML);
  }, [onChange]);

  // Show the pill only for a real (non-collapsed) selection inside
  // this editor; hide it the moment the selection goes away.
  const syncBar = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount || !ref.current || !wrapRef.current) {
      setBar(null); setPalette(false); return;
    }
    const range = sel.getRangeAt(0);
    if (!ref.current.contains(range.commonAncestorContainer)) {
      setBar(null); setPalette(false); return;
    }
    const rect = range.getBoundingClientRect();
    const wrap = wrapRef.current.getBoundingClientRect();
    if (!rect.width && !rect.height) { setBar(null); return; }
    const top = rect.top - wrap.top;
    const left = rect.left - wrap.left + rect.width / 2;
    setBar({ top, left, wrapWidth: wrap.width });
  }, []);

  useEffect(() => {
    document.addEventListener('selectionchange', syncBar);
    window.addEventListener('resize', syncBar);
    window.addEventListener('scroll', syncBar, true);
    return () => {
      document.removeEventListener('selectionchange', syncBar);
      window.removeEventListener('resize', syncBar);
      window.removeEventListener('scroll', syncBar, true);
    };
  }, [syncBar]);

  function exec(command, arg = null) {
    ref.current?.focus();
    try { document.execCommand('styleWithCSS', false, true); } catch { /* older browser */ }
    document.execCommand(command, false, arg);
    emit();
    requestAnimationFrame(syncBar);
  }

  // Size −/+ : wrap the selection in a span with an absolute px size
  // (current computed size ± 2, clamped). Sanitiser keeps 10–40px.
  function stepSize(delta) {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if (!ref.current?.contains(range.commonAncestorContainer)) return;
    const node = range.startContainer.nodeType === 1
      ? range.startContainer : range.startContainer.parentElement;
    const current = parseFloat(window.getComputedStyle(node).fontSize) || 15;
    const next = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(current) + delta));
    const span = document.createElement('span');
    span.style.fontSize = `${next}px`;
    try {
      span.appendChild(range.extractContents());
      range.insertNode(span);
      sel.removeAllRanges();
      const r = document.createRange();
      r.selectNodeContents(span);
      sel.addRange(r);
    } catch { return; }
    emit();
    requestAnimationFrame(syncBar);
  }

  // Keep the selection while pressing pill buttons.
  const keep = (fn) => (e) => { e.preventDefault(); fn(); };

  // Clamp the pill inside the box; flip below the selection when
  // there is no room above (selection near the top of the box).
  const barStyle = bar ? {
    top: bar.top > 52 ? bar.top - 46 : bar.top + 30,
    left: Math.min(Math.max(bar.left, 92), Math.max(92, bar.wrapWidth - 92)),
  } : undefined;

  return (
    <div ref={wrapRef} className={`rte${tall ? ' rte-tall' : ''}`}>
      <div
        ref={ref}
        className="rte-body"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={ariaLabel}
        data-placeholder={placeholder || ''}
        onInput={emit}
        onBlur={emit}
        onPaste={(e) => {
          // Paste as plain text — no foreign markup/styles ride in.
          e.preventDefault();
          const text = e.clipboardData?.getData('text/plain') || '';
          document.execCommand('insertText', false, text);
          emit();
        }}
      />
      {bar && (
        <div className="rte-pop" style={barStyle} role="toolbar"
          aria-label="বেছে নেওয়া লেখা সাজান">
          <button type="button" className="rte-pop-btn rte-pop-bold" title="বোল্ড"
            aria-label="বোল্ড" onMouseDown={keep(() => exec('bold'))}>B</button>
          <span className="rte-pop-sep" />
          <button type="button" className="rte-pop-btn" title="লেখা ছোট করুন"
            aria-label="লেখা ছোট করুন" onMouseDown={keep(() => stepSize(-2))}>A−</button>
          <button type="button" className="rte-pop-btn" title="লেখা বড় করুন"
            aria-label="লেখা বড় করুন" onMouseDown={keep(() => stepSize(2))}>A+</button>
          <span className="rte-pop-sep" />
          <button type="button" className="rte-pop-btn" title="লেখার রঙ"
            aria-label="লেখার রঙ" aria-expanded={palette}
            onMouseDown={keep(() => setPalette((p) => !p))}>
            <span className="rte-pop-a">A</span>
          </button>
          {palette && (
            <span className="rte-pop-colors">
              {COLORS.map((c) => (
                <button key={c} type="button" className="rte-pop-dot"
                  aria-label={`রঙ ${c}`} style={{ background: c }}
                  onMouseDown={keep(() => { exec('foreColor', c); setPalette(false); })} />
              ))}
              <input type="color" className="rte-pop-picker" aria-label="নিজের পছন্দের রঙ"
                onMouseDown={(e) => e.stopPropagation()}
                onChange={(e) => { exec('foreColor', e.target.value); setPalette(false); }} />
            </span>
          )}
        </div>
      )}
    </div>
  );
}

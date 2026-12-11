// Phase 18 — custom HTML/CSS/JS "code-box" section.
//
// The shop owner pastes ONE block containing HTML + <style> CSS +
// <script> JS together (or a whole <!DOCTYPE html> document). It is
// rendered inside an <iframe sandbox="allow-scripts allow-forms">
// with srcDoc — deliberately WITHOUT allow-same-origin, so the frame
// gets an opaque origin: the pasted code can run its own JS and
// submit its own forms, but it cannot read the parent page's DOM,
// cookies or localStorage, cannot navigate the top page, and cannot
// touch another tenant's page. Height auto-fits via postMessage from
// a tiny injected reporter script (the parent validates the message
// source is exactly this iframe's window).
//
// This module is pure (no next/*) so the renderer, the editor, the
// API sanitiser and the tests share one behaviour.

export const CODE_BOX_MAX_LENGTH = 200000; // chars, per stored field
export const CODE_BOX_SANDBOX = 'allow-scripts allow-forms';
export const CODE_BOX_HEIGHT_MESSAGE = 'funnelbd-codebox-height';

const str = (v) => (typeof v === 'string' ? v.slice(0, CODE_BOX_MAX_LENGTH) : '');

// Normalise stored code-box data: only known string fields survive,
// height is a clamped non-negative integer (0 = auto-fit).
export function sanitizeCodeBoxData(data) {
  const d = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  const height = Number(d.height);
  return {
    title: str(d.title),
    code: str(d.code),
    // Optional separate fields (kept so hand-split snippets also work;
    // the editor's single box writes `code`).
    html: str(d.html),
    css: str(d.css),
    js: str(d.js),
    height: Number.isFinite(height) ? Math.min(10000, Math.max(0, Math.trunc(height))) : 0,
  };
}

export function codeBoxHasContent(data) {
  const d = sanitizeCodeBoxData(data);
  return !!(d.code.trim() || d.html.trim() || d.css.trim() || d.js.trim());
}

// Injected into every code-box document: reports the content height
// to the parent so the iframe can auto-fit (opaque origin means the
// parent cannot measure the frame itself).
const HEIGHT_REPORTER = `<script>(function(){function send(){try{parent.postMessage({type:'${CODE_BOX_HEIGHT_MESSAGE}',height:Math.max(document.documentElement.scrollHeight,document.body?document.body.scrollHeight:0)},'*')}catch(e){}}window.addEventListener('load',send);window.addEventListener('resize',send);if(window.ResizeObserver&&document.body){new ResizeObserver(send).observe(document.body)}setTimeout(send,50);setTimeout(send,400);setTimeout(send,1200);})();</script>`;

const BASE_CSS = 'html,body{margin:0;padding:0}body{font-family:"Hind Siliguri",system-ui,sans-serif}img,video,iframe{max-width:100%}*{box-sizing:border-box}';

// Build the full document handed to the iframe's srcDoc.
// - A pasted full document (<!DOCTYPE/<html) is used verbatim, with
//   only the height reporter appended before </body>.
// - Otherwise the pasted block is wrapped: separate css/js fields
//   (if any) become <style>/<script> around the html/code block.
export function buildCodeBoxDocument(data) {
  const d = sanitizeCodeBoxData(data);
  const combined = d.code.trim() ? d.code : d.html;
  if (/^\s*(<!doctype|<html[\s>])/i.test(combined)) {
    const extra = [
      d.css.trim() ? `<style>${d.css}</style>` : '',
      d.js.trim() ? `<script>${d.js}</script>` : '',
      HEIGHT_REPORTER,
    ].join('');
    if (/<\/body\s*>/i.test(combined)) return combined.replace(/<\/body\s*>/i, `${extra}</body>`);
    return combined + extra;
  }
  return '<!DOCTYPE html><html lang="bn"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width, initial-scale=1">'
    + `<style>${BASE_CSS}</style>`
    + (d.css.trim() ? `<style>${d.css}</style>` : '')
    + `</head><body>${combined}`
    + (d.js.trim() ? `<script>${d.js}</script>` : '')
    + `${HEIGHT_REPORTER}</body></html>`;
}

// Phase 34 — fullscreen editor (Elementor model): sidebar opens
// collapsed to the icon rail on the editor route, panel + canvas
// fill the full width, panel shows ONLY the clicked section,
// sticky top bar with eye + Publish, dirty text removed, image
// overall scale % centred.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isEditorPath } from '../lib/editor-route.js';
import { isEditorDirty, canPublish } from '../lib/editor-publish.js';
import {
  cleanFieldStyle, fieldStyleCss, fieldStyleObject,
} from '../lib/section-styles.js';
import { renderDesign } from '../lib/design-render.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const editor = read('app/dashboard/pages/[id]/edit/page.js');
const nav = read('components/DashboardNav.js');
const css = read('app/dashboard/dashboard.css');

test('phase34 editor route: only /dashboard/pages/[id]/edit is fullscreen', () => {
  assert.equal(isEditorPath('/dashboard/pages/abc123/edit'), true);
  assert.equal(isEditorPath('/dashboard/pages/abc123/edit/'), true);
  assert.equal(isEditorPath('/dashboard/pages'), false);
  assert.equal(isEditorPath('/dashboard/pages/new'), false);
  assert.equal(isEditorPath('/dashboard/pages/abc123/settings'), false);
  assert.equal(isEditorPath('/dashboard'), false);
  assert.equal(isEditorPath('/dashboard/orders'), false);
  assert.equal(isEditorPath(''), false);
  assert.equal(isEditorPath(null), false);
  // Owner clarification: sidebar is NOT removed in the editor —
  // it opens collapsed to the icon rail by default (saved
  // dashboard preference untouched, expandable in the editor).
  assert.ok(nav.includes("from '@/lib/editor-route'"), 'nav uses route helper');
  assert.ok(nav.includes('const isEditor = isEditorPath(pathname)'), 'nav checks pathname');
  assert.ok(nav.includes('useState(() => isEditorPath(pathname))'),
    'editor starts collapsed (no expanded flash)');
  assert.ok(nav.includes('if (isEditor) { setCollapsedState(true); return; }'),
    'entering editor collapses without saving preference');
  assert.ok(nav.includes('dash-editor-shell'), 'fullscreen shell class');
  assert.ok(nav.includes('dash-main-editor'), 'fullscreen main class');
  assert.ok(nav.includes('<aside className="sidebar"'), 'sidebar rendered (icon rail)');
});

test('phase34 fullscreen css: shell fills screen, panes scroll inside', () => {
  assert.ok(css.includes('.dash-shell.dash-editor-shell { height: 100dvh; overflow: hidden; }'));
  assert.ok(css.includes('.dash-main-editor'), 'editor main reset');
  assert.ok(css.includes('margin-left: var(--sb-w); max-width: none; padding: 0;'),
    'main sits beside the icon rail, no width cap');
  assert.ok(css.includes('width: 100%; max-width: none;'),
    'editor layout stretches edge to edge (no wasted right side)');
  assert.ok(css.includes('.dash-shell .editor-fullscreen {'), 'fullscreen root');
  assert.ok(css.includes('.dash-shell .editor-pane {\n  overflow-y: auto;'), 'panel scrolls itself');
  assert.ok(css.includes('grid-template-columns: 400px minmax(0, 1fr); gap: 0;'),
    'panel + canvas fill width');
  // Banners hidden only inside the editor shell.
  assert.ok(css.includes('.dash-main-editor > .banner { display: none; }'));
});

test('phase34 panel: only the selected section, design card when none', () => {
  // Old stack of every section card is gone.
  assert.ok(!editor.includes('sec-card'), 'stacked section cards gone');
  assert.ok(!editor.includes('isExpanded'), 'expanded-card state gone');
  assert.ok(!editor.includes('✎ এডিট করুন ▾'), 'per-card edit toggle gone');
  // Selected section: General/Style + its remaining fields + controls.
  for (const k of ['এই সেকশনের বাকি ফিল্ড', 'এই সেকশনের সব ফিল্ড',
    'ws-section-controls', 'excludeField={fieldKey}', 'hideColor',
    "key !== 'styles'", "key !== 'links'"]) {
    assert.ok(editor.includes(k), `editor ${k}`);
  }
  // Nothing selected: page design card + jump list + clear button.
  assert.ok(editor.includes('<PageDesignCard design={design} onChange={setDesign} />'),
    'design card when nothing selected');
  assert.ok(editor.includes('ws-section-jump'), 'compact jump list');
  assert.ok(editor.includes('editor-design-btn'), 'পেজের ডিজাইন button in top bar');
  assert.ok(editor.includes('পেজের ডিজাইন'), 'design button label');
  // Navigator List still jumps between sections.
  assert.ok(editor.includes('NavigatorPanel'), 'navigator kept');
  assert.ok(editor.includes('selectFromNavigator'), 'navigator select kept');
});

test('phase34 top bar: sticky eye + Publish, dirty text removed', () => {
  assert.ok(!editor.includes('Publish হয়নি এমন বদল আছে'), 'dirty text gone');
  assert.ok(!editor.includes('সব বদল Publish আছে'), 'clean text gone');
  assert.ok(!editor.includes('dirty-note'), 'dirty note markup gone');
  assert.ok(!css.includes('.dirty-note'), 'dirty note css gone');
  // Sticky bar carries eye preview + Publish.
  assert.ok(css.includes('.dash-shell .editor-topbar {\n  position: sticky; top: 0; z-index: 70;'),
    'top bar sticky');
  assert.ok(editor.includes('editor-preview-btn'), 'eye preview kept');
  assert.ok(editor.includes('editor-publish-btn'), 'publish kept');
  assert.ok(editor.includes('disabled={!canPublish({ dirty, saving })}'),
    'publish disabled until change');
  // Publish state logic itself unchanged.
  assert.equal(isEditorDirty({ sections: [] }, JSON.stringify({ sections: [] })), false);
  assert.equal(isEditorDirty({ sections: [1] }, JSON.stringify({ sections: [] })), true);
  assert.equal(canPublish({ dirty: false, saving: false }), false);
  assert.equal(canPublish({ dirty: true, saving: false }), true);
  assert.equal(canPublish({ dirty: true, saving: true }), false);
});

test('phase34 existing editor features kept', () => {
  for (const k of [
    'onPreviewClick', 'ws-sec-toolbar', 'ws-canvas-placeholder',
    'onPreviewContextMenu', 'ctxCopy', 'ctxPasteStyle', 'ctxDuplicate',
    'ctxDelete', 'SectionLibraryModal', "setDevice('mobile')",
    "setDevice('desktop')", 'live-preview-frame', 'ws-image-box',
    'ws-gallery-box', 'সেকশনের প্রধান কালার', 'সেকশনের ব্যাকগ্রাউন্ড কালার',
    'ws-canvas-bottom-add', 'editor-mobile-toggle',
  ]) {
    assert.ok(editor.includes(k), `kept ${k}`);
  }
});

test('phase34 image scale: proportional, centred, width/height kept', () => {
  // Sanitiser: scale 10–100 only.
  assert.deepEqual(cleanFieldStyle({ imageScale: 55 }), { imageScale: 55 });
  assert.equal(cleanFieldStyle({ imageScale: 5 }), null);
  assert.equal(cleanFieldStyle({ imageScale: 150 }), null);
  // Scale alone: width %, height auto (proportional, no crop),
  // auto side margins = centred, both render paths identical.
  const cssOut = fieldStyleCss({ imageScale: 55 });
  for (const part of ['width:55%!important', 'height:auto!important',
    'aspect-ratio:auto!important', 'display:block!important',
    'margin-left:auto!important', 'margin-right:auto!important']) {
    assert.ok(cssOut.includes(part), `css ${part}`);
  }
  const obj = fieldStyleObject({ imageScale: 55 });
  assert.equal(obj.width, '55%');
  assert.equal(obj.height, 'auto');
  assert.equal(obj.aspectRatio, 'auto');
  assert.equal(obj.marginLeft, 'auto');
  assert.equal(obj.marginRight, 'auto');
  // Separate width/height still work and are centred too
  // (fixes the old left-aligned shrink).
  const wh = fieldStyleCss({ imageWidth: 60, imageHeight: 300 });
  assert.ok(wh.includes('width:60%!important'));
  assert.ok(wh.includes('height:300px!important'));
  assert.ok(wh.includes('margin-left:auto!important'));
  assert.ok(wh.includes('margin-right:auto!important'));
  // Explicit width/height win over scale; explicit margin wins
  // over centring on its own side.
  assert.ok(fieldStyleCss({ imageScale: 55, imageWidth: 70 }).includes('width:70%!important'));
  const m = fieldStyleCss({ imageScale: 55, marginLeft: 12 });
  assert.ok(m.includes('margin-left:12px'));
  assert.ok(!m.includes('margin-left:auto'));
  assert.ok(m.includes('margin-right:auto!important'));
  // Design render (preview + storefront share it) carries it on img.
  const r = renderDesign({
    designId: 'header-1', fields: { f1: '/x.jpg' },
    styles: { f1: { imageScale: 55 } },
  }, 't34', { annotate: true });
  assert.ok(r.html.includes('width:55%!important'), 'design img scaled');
  assert.ok(r.html.includes('margin-left:auto!important'), 'design img centred');
  // Editor control: overall scale first, clears width/height.
  assert.ok(editor.includes('ছবির সাইজ — সবদিকে'), 'scale control label');
  assert.ok(editor.includes("imageScale: Number(e.target.value), imageWidth: '', imageHeight: ''"),
    'scale clears separate width/height');
  assert.ok(editor.includes('ছবির প্রস্থ') && editor.includes('ছবির উচ্চতা'),
    'separate width/height kept');
});

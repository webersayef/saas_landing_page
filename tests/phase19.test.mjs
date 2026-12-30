// Phase 19 — owner corrections: dark choice darkens ONLY the left
// menu/sidebar panel (content always white), Settings wording says
// so, and a typography polish across the dashboard (font combo:
// headings Baloo Da 2 + body Noto Sans Bengali, owner option 1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

function darkBlock(css) {
  const start = css.indexOf('.dash-shell.dash-theme-dark {');
  assert.ok(start >= 0, 'dark block missing');
  const end = css.indexOf('\n}', start);
  return css.slice(start, end);
}

test('dark theme scopes to sidebar tokens only; content tokens fixed light', () => {
  const css = read('app/dashboard/dashboard.css');
  const dark = darkBlock(css);
  // Owner dark sidebar tokens still exact.
  for (const needle of ['--sb-bg: #07130a', '--sb-text: #c9d4c0',
    '--sb-text-strong: #ffffff', '--accent: #a2f602', '--dot: #3d5231']) {
    assert.ok(dark.includes(needle), `dark block missing ${needle}`);
  }
  // Nothing content-facing may swap in dark.
  for (const banned of ['--d-', '--page-bg', 'color-scheme: dark']) {
    assert.ok(!dark.includes(banned), `dark block must not touch ${banned}`);
  }
  // Content tokens are fixed light values, not derived from sidebar tokens.
  for (const needle of ['--d-accent: #3f8f00', '--d-ink: #101408',
    '--d-text: #3d4438', '--d-muted: #6d7466', '--d-line: #eef0ea',
    '--d-bg: #f7f8f5', '--d-card: #ffffff', 'color-scheme: light']) {
    assert.ok(css.includes(needle), `dashboard.css missing ${needle}`);
  }
  for (const banned of ['--d-accent: var(', '--d-ink: var(', '--d-muted: var(',
    '--d-line: var(', '--d-bg: var(', '--d-bg-soft: var(']) {
    assert.ok(!css.includes(banned), `content token still derived: ${banned}`);
  }
  // Content headings/body never read sidebar text tokens (white in dark).
  assert.ok(!/\.page-title \{[^}]*--sb-/.test(css), 'page-title uses sidebar token');
  assert.ok(!/\.section-title \{[^}]*--sb-/.test(css), 'section-title uses sidebar token');
  assert.ok(css.includes('background: var(--d-bg);\n  color: var(--d-text);'),
    'shell bg/text must be content tokens');
  // A token name ending in -*/ inside a comment closes the comment
  // early and silently kills the declarations after it (Phase 19 bug).
  assert.ok(!/--[a-z-]+-\*\//.test(css), 'comment-closing token pattern in dashboard.css');
});

test('skeleton/loading stays light in dark menu theme', () => {
  const globals = read('app/globals.css');
  assert.ok(!globals.includes('.dash-theme-dark .sk-'),
    'skeleton must not darken with the menu theme');
  assert.ok(globals.includes('.sk-card, .sk-panel'), 'skeleton styles missing');
});

test('settings toggle wording: menu theme, content stays white', () => {
  const settings = read('app/dashboard/settings/page.js');
  assert.ok(settings.includes('মেনু থিম'), 'toggle must say menu theme');
  assert.ok(settings.includes('কালো মেনুই ডিফল্ট'),
    'note must state the black menu default');
  assert.ok(settings.includes('শুধু বামপাশের মেনু প্যানেলটাই সাদা হবে'),
    'note must scope the white switch to the menu panel');
  assert.ok(settings.includes('বাকি স্ক্রিন আগের মতোই থাকবে'),
    'note must promise unchanged content');
  assert.ok(!settings.includes('পুরো ড্যাশবোর্ড কালো'), 'old whole-dashboard wording remains');
});

test('typography polish: Baloo headings + Noto body, one scale', () => {
  const css = read('app/dashboard/dashboard.css');
  const layout = read('app/layout.js');
  assert.ok(css.includes('font-family: "Noto Sans Bengali"'),
    'dashboard body font must be Noto Sans Bengali first');
  assert.ok(css.includes('font-family: "Baloo Da 2", "Noto Sans Bengali"'),
    'headings/buttons must use Baloo Da 2');
  for (const fam of ['Baloo+Da+2', 'Noto+Sans+Bengali']) {
    assert.ok(layout.includes(fam), `layout must load ${fam}`);
  }
  assert.ok(!css.includes('font-family: Inter'), 'unloaded Inter still first');
  for (const needle of [
    'font-size: 15.5px', // main column base
    '.page-title { font-size: 24px; font-weight: 700',
    '.section-title { font-size: 18px; font-weight: 700',
    'font-variant-numeric: tabular-nums',
  ]) {
    assert.ok(css.includes(needle), `dashboard.css missing ${needle}`);
  }
  // The old oversized scale is gone from content controls.
  for (const banned of ['font-size: 19.5px', 'font-size: 18.5px',
    'font-size: 17.5px']) {
    assert.ok(!css.includes(banned), `oversized type remains: ${banned}`);
  }
});

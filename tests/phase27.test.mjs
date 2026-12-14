// Phase 27 — owner corrections:
// 1. Phase 26 mass text removal reverted; ONLY the subdomain
//    advice line "— সুন্দর লিংক, কাস্টমারকে এটাই দেবেন।" is gone.
// 2. Editor insert bar = two small icon buttons (+ / folder),
//    no big text buttons; section on/off toggle small, no label.
// 3. TRUE live preview: editor renders current state client-side
//    with the storefront SectionRenderer/PageShell — edits show
//    instantly without Save; no saved-state iframe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { visibleSections, toggleSectionHidden, insertSection } from '../lib/page-sections.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const editor = read('app/dashboard/pages/[id]/edit/page.js');

test('phase 26 reverted except the one advice line', () => {
  const page = read('app/dashboard/pages/new/page.js');
  assert.ok(!page.includes('কাস্টমারকে এটাই দেবেন'), 'advice line removed');
  // Helper texts the owner said to keep are back.
  assert.ok(page.includes('লিংকের নাম — ইংরেজিতে লিখুন'), 'slug label restored');
  assert.ok(page.includes('আপনার ফ্রি সাবডোমেইন লিংক হবে'), 'subdomain banner restored');
});

test('insert bar is two small icon buttons, no big text', () => {
  assert.ok(editor.includes('insert-icon-btn'), 'icon buttons');
  assert.ok(!editor.includes('এখানে নতুন সেকশন যোগ করুন</button>'), 'no big text button');
  assert.ok(!editor.includes('সেকশন লাইব্রেরি\n      </button>'), 'no library text button');
  assert.ok(editor.includes('aria-label="নতুন সেকশন যোগ করুন"'), '+ tooltip/label');
  assert.ok(editor.includes('aria-label="সেকশন লাইব্রেরি"'), 'folder tooltip/label');
  const css = read('app/dashboard/dashboard.css');
  assert.ok(/\.insert-icon-btn\s*\{[^}]*width: 34px/.test(css), 'small round icon button');
});

test('section toggle is small with no text label', () => {
  assert.ok(!editor.includes('sec-toggle-label'), 'toggle label removed');
  const css = read('app/dashboard/dashboard.css');
  assert.ok(/\.sec-toggle-track\s*\{[^}]*width: 34px; height: 20px/.test(css), 'small track');
});

test('live preview renders editor state, not the saved iframe', () => {
  assert.ok(editor.includes('live-preview-frame'), 'preview frame');
  assert.ok(editor.includes('sections.map((section, i)'), 'renders current sections state with original indices (Phase 28)');
  assert.ok(editor.includes('<SectionRenderer'), 'same renderer as storefront');
  assert.ok(editor.includes('<PageShell'), 'same shell as storefront');
  assert.ok(editor.includes("capture={{ enabled: false"), 'no incomplete capture in preview');
  assert.ok(editor.includes('onSubmitCapture'), 'preview cannot place orders');
  assert.ok(!editor.includes('<iframe key={previewKey}'), 'saved-state iframe gone');
});

test('preview state logic: toggle/insert reflect immediately', () => {
  const secs = [
    { type: 'hero', data: { headline: 'আগের হেডলাইন' } },
    { type: 'faq', data: { title: 'জিজ্ঞাসা' } },
  ];
  assert.equal(visibleSections(secs).length, 2);
  const off = toggleSectionHidden(secs, 0);
  assert.equal(visibleSections(off).length, 1, 'toggle off hides in preview at once');
  const added = insertSection(secs, 'ctaBanner', 1, null);
  assert.equal(visibleSections(added).length, 3, 'insert shows in preview at once');
  const edited = secs.map((s, i) => (i === 0
    ? { ...s, data: { ...s.data, headline: 'নতুন হেডলাইন' } } : s));
  assert.equal(visibleSections(edited)[0].data.headline, 'নতুন হেডলাইন');
});

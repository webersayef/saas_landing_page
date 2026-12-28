// Phase 54 — minimal description editor (owner correction): clean box,
// small floating pill on selection only (bold, size −/+, colour).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sanitizeRichHtml, cleanRichText } from '../lib/rich-text.js';

const editor = readFileSync(new URL('../components/RichTextEditor.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../app/dashboard/dashboard.css', import.meta.url), 'utf8');

test('no permanent colourful toolbar; pill appears on selection only', () => {
  assert.doesNotMatch(editor, /rte-toolbar|rte-swatch|formatBlock|hiliteColor|justifyCenter|insertOrderedList|createLink|removeFormat/);
  assert.match(editor, /selectionchange/);
  assert.match(editor, /isCollapsed/); // hidden without a selection
  assert.match(editor, /rte-pop/);
  assert.doesNotMatch(css, /\.rte-toolbar|\.rte-swatch|\.rte-select/);
  assert.match(css, /\.rte-pop \{[^}]*position: absolute/);
  assert.match(css, /\.rte-pop \{[^}]*background: #fff/); // plain white pill
});

test('pill has only bold, size −/+ and colour', () => {
  for (const label of ['বোল্ড', 'লেখা ছোট করুন', 'লেখা বড় করুন', 'লেখার রঙ']) {
    assert.ok(editor.includes(label), label);
  }
  assert.match(editor, /exec\('bold'\)/);
  assert.match(editor, /stepSize\(-2\)/);
  assert.match(editor, /stepSize\(2\)/);
  assert.match(editor, /exec\('foreColor', c\)/);
  // palette hidden until colour button tapped
  assert.match(editor, /palette &&/);
});

test('font size survives sanitising only within 10–40px', () => {
  assert.equal(
    sanitizeRichHtml('<span style="font-size:19px;color:#7c3aed">অফার</span>'),
    '<span style="font-size:19px;color:#7c3aed">অফার</span>',
  );
  assert.doesNotMatch(sanitizeRichHtml('<span style="font-size:99px">বড়</span>'), /font-size/);
  assert.doesNotMatch(sanitizeRichHtml('<span style="font-size:4px">ছোট</span>'), /font-size/);
  assert.doesNotMatch(sanitizeRichHtml('<span style="font-size:2em">em</span>'), /font-size/);
  assert.equal(cleanRichText('<span style="font-size:21px"><b>খাঁটি</b></span>', 4000),
    '<span style="font-size:21px"><b>খাঁটি</b></span>');
});

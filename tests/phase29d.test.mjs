// Phase 29d — editor minimal: instruction paragraphs removed
// from the editor panel only; section toolbar white + light
// shadow instead of the colourful gradient.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const edit = read('app/dashboard/pages/[id]/edit/page.js');
const css = read('app/dashboard/dashboard.css');

test('editor panel: instruction paragraphs removed', () => {
  for (const gone of [
    'লিংক দিলে এই লেখায় ক্লিক করলে',
    'সেকশন টেনে (⠿ হ্যান্ডল ধরে)',
    'নিচের ঘরগুলো বদলান',
    'যেকোনো লেখা বা ছবিতে ক্লিক করলেই বাম প্যানেলে',
    'প্রিভিউতে যেকোনো লেখা বা ছবিতে ক্লিক করুন',
    'পছন্দের ডিজাইনে ক্লিক করলেই এই জায়গায় যোগ হয়ে যাবে',
    'আলাদা নিরাপদ ফ্রেমে (sandbox iframe)',
  ]) assert.ok(!edit.includes(gone), gone);
  // Labels / empty states stay.
  assert.ok(edit.includes('লিংক (URL) — ঐচ্ছিক'));
  assert.ok(edit.includes('কোনো সেকশন নেই।'));
});

test('section toolbar: white background, light shadow, no gradient', () => {
  const block = css.match(/\.dash-shell \.ws-sec-toolbar \{[^}]+\}/)?.[0] || '';
  assert.ok(block.includes('background: #fff'), block);
  assert.ok(!block.includes('linear-gradient'), block);
  assert.ok(block.includes('box-shadow'), block);
});

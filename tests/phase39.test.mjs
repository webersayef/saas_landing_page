import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('phase39 framed template photos + cards, no hover-scroll', () => {
  const css = read('app/globals.css');
  const dash = read('app/dashboard/dashboard.css');
  // Hover-scroll gone on both surfaces.
  for (const gone of ['translateY(calc(-100%', '125cqw', '133.333cqw', '--tpl-frame-h']) {
    assert.ok(!css.includes(gone), `globals still has ${gone}`);
    assert.ok(!dash.includes(gone), `dashboard still has ${gone}`);
  }
  // Framed photo aspect (1024x2160) + name/preview-button row.
  assert.ok(css.includes('aspect-ratio:1024 / 2160'));
  assert.ok(dash.includes('aspect-ratio: 1024 / 2160'));
  const home = read('app/page.js') + read('components/HomePage.js') + read('lib/home-i18n.js');
  assert.ok(home.includes('className="tpl-preview-btn"'));
  assert.ok(home.includes("preview: 'প্রিভিউ'"), 'template button text is just প্রিভিউ (Phase 79)');
  assert.ok(!read('lib/home-i18n.js').includes('প্রিভিউ দেখুন'), 'no প্রিভিউ দেখুন on homepage');
  assert.ok(!home.includes('মাউস রাখলেই'));
  const picker = read('app/dashboard/pages/new/page.js');
  assert.ok(picker.includes('tpl-preview-btn'));
  assert.ok(picker.includes('tpl-select-btn'), 'picker select flow kept');
  // All six framed photos exist at card size (768x1620, <120KB
  // each after the push-size recompress), packed into the split
  // template-thumbs data module (combined file hit HTTP 413).
  const data = read('lib/template-thumbs-data.js');
  for (const id of ['tpl-honey','tpl-smartwatch','tpl-attar','tpl-skincare','tpl-ebook','tpl-panjabi']) {
    const f = new URL(`../public/template-thumbs/${id}.jpg`, import.meta.url);
    assert.ok(statSync(f).size > 50 * 1024, `${id} framed photo size`);
    assert.ok(statSync(f).size < 120 * 1000, `${id} framed photo <120KB`);
    assert.ok(data.includes(`template-thumbs/${id}.jpg`), `${id} packed`);
  }
  // Each packed module stays well under the push-files limit.
  for (const f of ['lib/template-thumbs-data.js', 'lib/images-data.js']) {
    const size = statSync(new URL(`../${f}`, import.meta.url)).size;
    assert.ok(size < 3 * 1024 * 1024, `${f} ${size} bytes < 3MB`);
  }
});

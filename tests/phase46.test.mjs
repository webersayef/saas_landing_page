import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
const nav = fs.readFileSync(new URL('../components/DashboardNav.js', import.meta.url), 'utf8');
test('sidebar + button in submenu row, not beside main label', () => {
  assert.ok(nav.includes("addHref: '/dashboard/products/new'"));
  assert.ok(nav.includes("addHref: '/dashboard/pages/new'"));
  assert.ok(nav.includes('sb-sub-link sb-sub-add'));
  // + link must come after the submenu list opens, inside sb-sub
  const subIdx = nav.indexOf('sb-sub-list');
  const addIdx = nav.indexOf('sb-sub-add');
  assert.ok(subIdx > -1 && addIdx > subIdx);
  assert.ok(!nav.includes('sb-link has-add'));
});

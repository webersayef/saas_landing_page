// Phase 80 — mobile hamburger menu, footer round glass socials,
// nicer template buttons. Local preview, not pushed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css = fs.readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const home = fs.readFileSync(new URL('../components/HomePage.js', import.meta.url), 'utf8');
const i18n = fs.readFileSync(new URL('../lib/home-i18n.js', import.meta.url), 'utf8');
const p80 = css.slice(css.indexOf('Phase 80'), css.indexOf('Phase 82'));

test('mobile hamburger replaces CTA, desktop unchanged', () => {
  assert.ok(home.includes('mkt-menu-btn'));
  assert.ok(home.includes('aria-expanded={menuOpen}'));
  assert.ok(p80.includes('@media(max-width:820px)'));
  assert.ok(p80.includes('.mkt-cta{display:none}'));
  assert.ok(p80.includes('.mkt-menu-btn{display:inline-flex'));
  assert.ok(p80.includes('.mkt-menu-btn.open span:nth-child(1)'));
});

test('menu opens register/login first, then section links', () => {
  const auth = home.indexOf('mkt-mobile-auth');
  const links = home.indexOf('mkt-mobile-links');
  assert.ok(auth > 0 && links > auth);
  assert.ok(home.indexOf('t.nav.register') > auth && home.indexOf('t.nav.register') < links);
  for (const href of ['#features', '#templates', '#pricing', '#how', '#faq']) {
    assert.ok(home.includes(`href="${href}" onClick={() => setMenuOpen(false)}`), href);
  }
  assert.ok(i18n.includes("register: 'রেজিস্টার করুন'"));
  assert.ok(i18n.includes("designs: 'ডিজাইন দেখুন'"));
  assert.ok(i18n.includes("packages: 'প্যাকেজ দেখুন'"));
  assert.ok(home.includes("e.key === 'Escape'"));
});

test('footer socials round glass, gradient rotates 35deg on hover', () => {
  assert.ok(home.includes('https://www.facebook.com/funnelbdofficial'));
  assert.ok(home.includes('footer-social wa'));
  assert.ok(home.includes('footer-social ig" href="#"'));
  assert.ok(p80.includes('.footer-social .social-glass'));
  assert.ok(p80.includes('border-radius:50%'));
  assert.ok(p80.includes('backdrop-filter:blur(8px) saturate(160%)'));
  assert.ok(p80.includes('transform:rotate(35deg) scale(1.06)'));
  assert.ok(p80.includes('.footer-social.fb .social-bg'));
  assert.ok(p80.includes('.footer-social.wa .social-bg'));
  assert.ok(p80.includes('.footer-social.ig .social-bg'));
  assert.ok(!p80.includes('border-radius:12px'));
});

test('template buttons nicer with icons and shine', () => {
  assert.ok(home.includes('tpl-preview-btn'));
  assert.ok(p80.includes('.tpl-preview-btn svg,.tpl-import-btn svg{width:18px'));
  assert.ok(p80.includes('@keyframes tplImportShine'));
  assert.ok(p80.includes('.tpl-preview-btn:hover'));
  assert.ok(p80.includes('@media (prefers-reduced-motion:reduce)'));
});

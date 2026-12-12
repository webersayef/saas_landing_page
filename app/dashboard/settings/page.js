'use client';
// Settings (dashboard parity, slimmed down): tabbed — সাধারণ holds
// only the shop name plus link cards to the areas that moved to
// their own screens (Courier / Pixel & Marketing / Fake Order
// Blocker, the single source of truth for those settings now), and
// ইনকমপ্লিট অর্ডার holds the incomplete-orders module config.
// Each tab saves its own partial payload only ({ shopName } or
// { modules: { incomplete } }), so one tab's save never touches the
// other tab — or the moved areas.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getIncompleteSettings, DEFAULT_WHATSAPP_TEMPLATE } from '@/lib/incomplete';
import { getDashboardTheme } from '@/lib/dashboard-theme';
import { getDashboardLanguage } from '@/lib/i18n';
import { getSiteSettings } from '@/lib/site-settings';
import MediaPicker from '@/components/MediaPicker';
import {
  loadSettingsUser, useSettingsSave, SaveFeedback, SettingsLoadError,
  secretPlaceholder,
} from '../settings-shared';
import { SkeletonForm, BusyText } from '@/components/Skeleton';

const MOVED_AREAS = [
  {
    href: '/dashboard/courier',
    title: 'কুরিয়ার ইন্টিগ্রেশন',
    text: 'Steadfast ও Pathao-র API তথ্য এখন কুরিয়ার পেজে।',
  },
  {
    href: '/dashboard/marketing',
    title: 'পিক্সেল ও মার্কেটিং',
    text: 'ফেসবুক পিক্সেল আইডি এখন পিক্সেল ও মার্কেটিং পেজে।',
  },
  {
    href: '/dashboard/blocker',
    title: 'ফেক অর্ডার ব্লকার',
    text: 'অর্ডার প্রোটেকশনের সব সেটিংস এখন ফেক অর্ডার ব্লকার পেজে।',
  },
];

export default function SettingsPage() {
  const [tab, setTab] = useState('general');
  const [shopName, setShopName] = useState(null);
  const [siteTitle, setSiteTitle] = useState('');
  const [faviconUrl, setFaviconUrl] = useState('');
  const [faviconPickerOpen, setFaviconPickerOpen] = useState(false);
  const [theme, setTheme] = useState('light');
  const [language, setLanguage] = useState('bn');
  const [inc, setInc] = useState(null);
  const [telegramTokenSet, setTelegramTokenSet] = useState(false);
  const [loadErr, setLoadErr] = useState('');
  const { okMsg, errMsg, saving, save, clearMessages } = useSettingsSave();

  async function load() {
    setLoadErr('');
    try {
      const user = await loadSettingsUser();
      setShopName(user.shopName || '');
      const site = getSiteSettings(user);
      setSiteTitle(site.title);
      setFaviconUrl(site.faviconUrl);
      setTheme(getDashboardTheme(user));
      setLanguage(getDashboardLanguage(user));
      setInc({ ...getIncompleteSettings(user), telegramBotToken: '' });
      setTelegramTokenSet(!!user.incompleteTelegramTokenSet);
    } catch (e) {
      setLoadErr(e.message);
    }
  }
  useEffect(() => { load(); }, []);

  function switchTab(next) {
    setTab(next);
    clearMessages();
  }

  async function saveGeneral(e) {
    e.preventDefault();
    const user = await save({
      shopName,
      modules: { site: { title: siteTitle, faviconUrl } },
    });
    if (user) {
      setShopName(user.shopName || '');
      const site = getSiteSettings(user);
      setSiteTitle(site.title);
      setFaviconUrl(site.faviconUrl);
    }
  }

  async function chooseTheme(next) {
    if (next === theme) return;
    setTheme(next);
    // Repaint the shell instantly; the save below persists it on
    // the account so it follows the user to any device.
    window.dispatchEvent(new CustomEvent('funnelbd:dashboard-theme', { detail: next }));
    const user = await save({ modules: { dashboard: { theme: next } } });
    if (user) setTheme(getDashboardTheme(user));
  }

  async function chooseLanguage(next) {
    if (next === language) return;
    setLanguage(next);
    // Switch the whole dashboard instantly; the save below persists
    // it on the account (Bangla is the default).
    window.dispatchEvent(new CustomEvent('funnelbd:dashboard-language', { detail: next }));
    const user = await save({ modules: { dashboard: { language: next } } });
    if (user) setLanguage(getDashboardLanguage(user));
  }

  async function saveIncomplete(e) {
    e.preventDefault();
    const user = await save({ modules: { incomplete: inc } });
    if (user) {
      // Token input clears again (masked); the flag now reflects
      // whether a token is saved server-side.
      setInc({ ...getIncompleteSettings(user), telegramBotToken: '' });
      setTelegramTokenSet(!!user.incompleteTelegramTokenSet);
    }
  }

  const head = (
    <div className="page-head">
      <h1 className="page-title">সেটিংস</h1>
    </div>
  );
  if (loadErr) return <>{head}<SettingsLoadError message={loadErr} onRetry={load} /></>;
  if (shopName === null || !inc) return <>{head}<SkeletonForm /></>;

  const setI = (k, v) => setInc({ ...inc, [k]: v });

  return (
    <>
      {head}
      <div className="settings-tabs">
        <button
          type="button"
          className={`settings-tab${tab === 'general' ? ' active' : ''}`}
          onClick={() => switchTab('general')}
        >
          সাধারণ
        </button>
        <button
          type="button"
          className={`settings-tab${tab === 'incomplete' ? ' active' : ''}`}
          onClick={() => switchTab('incomplete')}
        >
          ইনকমপ্লিট অর্ডার
        </button>
      </div>

      {tab === 'general' ? (
        <>
          <form className="settings-group" onSubmit={saveGeneral}>
            <h2 className="section-title">সাধারণ</h2>
            <div className="field">
              <label htmlFor="shop-name">শপের নাম</label>
              <input
                id="shop-name"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
              />
            </div>

            <h2 className="section-title">সাইট সেটিংস (টাইটেল ও ফেভিকন)</h2>
            <p className="settings-note">
              WordPress-এর মতো — কাস্টমার আপনার পেজ খুললে ব্রাউজারের ট্যাবে এই
              টাইটেল আর ছোট্ট আইকন (ফেভিকন) দেখাবে। সব পেজেই প্রযোজ্য হবে।
            </p>
            <div className="field">
              <label htmlFor="site-title">সাইটের টাইটেল</label>
              <input
                id="site-title"
                value={siteTitle}
                onChange={(e) => setSiteTitle(e.target.value)}
                placeholder="যেমন: আমার শপ — সারা দেশে ক্যাশ অন ডেলিভারি"
                maxLength={120}
              />
              <p className="settings-note">
                খালি রাখলে প্রতিটি পেজের নিজের টাইটেলই ট্যাবে দেখাবে।
              </p>
            </div>
            <div className="field">
              <label>ফেভিকন (ট্যাবের ছোট্ট আইকন)</label>
              <div className="favicon-row">
                {faviconUrl ? (
                  <img className="favicon-preview" src={faviconUrl} alt="ফেভিকন প্রিভিউ" />
                ) : (
                  <span className="favicon-preview favicon-empty" aria-hidden="true">F</span>
                )}
                <button type="button" className="edit-btn"
                  onClick={() => setFaviconPickerOpen(true)}>
                  {faviconUrl ? 'ফেভিকন বদলান' : 'মিডিয়া থেকে ফেভিকন বাছুন'}
                </button>
                {faviconUrl && (
                  <button type="button" className="danger-btn"
                    onClick={() => setFaviconUrl('')}>
                    ফেভিকন সরান
                  </button>
                )}
              </div>
              <p className="settings-note">
                বর্গাকার (square) ছবি ভালো দেখাবে — যেমন আপনার লোগো। নতুন ছবি
                আপলোডও করা যাবে মিডিয়া পিকার থেকেই।
              </p>
              <MediaPicker open={faviconPickerOpen}
                onClose={() => setFaviconPickerOpen(false)}
                onPick={(urls) => { if (urls[0]) setFaviconUrl(urls[0]); }} />
            </div>
            <SaveFeedback okMsg={okMsg} errMsg={errMsg} />
            <p>
              <button type="submit" className="cta-btn add-btn" disabled={saving}>
                {saving ? <BusyText>সেভ হচ্ছে…</BusyText> : 'সেভ করুন'}
              </button>
            </p>
          </form>

          <section className="settings-group">
            <h2 className="section-title">মেনু থিম</h2>
            <p className="settings-note">
              হালকা মেনুই ডিফল্ট। ডার্ক বাছলে শুধু বামপাশের মেনু প্যানেলটাই ডার্ক হবে —
              বাকি স্ক্রিন আগের মতোই সাদা থাকবে। পছন্দটি আপনার অ্যাকাউন্টে সেভ থাকবে।
            </p>
            <div className="theme-toggle" role="group" aria-label="মেনু থিম">
              <button type="button" disabled={saving}
                className={`theme-option theme-option-light${theme === 'light' ? ' active' : ''}`}
                aria-pressed={theme === 'light'} onClick={() => chooseTheme('light')}>
                <span className="theme-swatch" aria-hidden="true" />
                হালকা
              </button>
              <button type="button" disabled={saving}
                className={`theme-option theme-option-dark${theme === 'dark' ? ' active' : ''}`}
                aria-pressed={theme === 'dark'} onClick={() => chooseTheme('dark')}>
                <span className="theme-swatch" aria-hidden="true" />
                ডার্ক
              </button>
            </div>
            <SaveFeedback okMsg={okMsg} errMsg={errMsg} />
          </section>

          <section className="settings-group">
            <h2 className="section-title">ভাষা</h2>
            <div className="theme-toggle" role="group" aria-label="ভাষা">
              <button type="button" disabled={saving} data-no-translate
                className={`theme-option${language === 'bn' ? ' active' : ''}`}
                aria-pressed={language === 'bn'} onClick={() => chooseLanguage('bn')}>
                বাংলা
              </button>
              <button type="button" disabled={saving} data-no-translate
                className={`theme-option${language === 'en' ? ' active' : ''}`}
                aria-pressed={language === 'en'} onClick={() => chooseLanguage('en')}>
                English
              </button>
            </div>
            <SaveFeedback okMsg={okMsg} errMsg={errMsg} />
          </section>

          <p className="settings-note">
            কুরিয়ার, পিক্সেল আর ফেক অর্ডার ব্লকারের সেটিংস এখন নিজ নিজ পেজে সরিয়ে নেওয়া হয়েছে —
            নিচের কার্ড থেকে সরাসরি সেই পেজে যান।
          </p>
          <div className="courier-cards">
            {MOVED_AREAS.map((area) => (
              <section key={area.href} className="settings-group courier-card">
                <h2 className="section-title">{area.title}</h2>
                <p className="muted">{area.text}</p>
                <p>
                  <Link className="edit-btn" href={area.href}>সেটিংস খুলুন</Link>
                </p>
              </section>
            ))}
          </div>
        </>
      ) : (
        <form className="settings-group" onSubmit={saveIncomplete}>
          <h2 className="section-title">ইনকমপ্লিট অর্ডার (অসম্পূর্ণ অর্ডার রিকভারি)</h2>
          <label className="check-row">
            <input
              type="checkbox"
              checked={!!inc.enabled}
              onChange={(e) => setI('enabled', e.target.checked)}
            />
            <span>
              ইনকমপ্লিট অর্ডার ধরা চালু রাখুন — কাস্টমার ফর্ম পূরণ করে অর্ডার না করলেও তার নাম/ফোন সেভ থাকবে
            </span>
          </label>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="capture-delay">ক্যাপচার দেরি (সেকেন্ড) — ফর্মে লেখা থামার কতক্ষণ পর সেভ হবে</label>
              <input
                id="capture-delay"
                type="number"
                min="5"
                max="300"
                value={inc.captureDelaySeconds}
                onChange={(e) => setI('captureDelaySeconds', e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="whatsapp-template">
                WhatsApp রিকভারি মেসেজ (খালি রাখলে ডিফল্ট মেসেজ যাবে — {'{name}'}, {'{product}'}, {'{site}'} বদলে আসল মান বসবে)
              </label>
              <textarea
                id="whatsapp-template"
                value={inc.whatsappTemplate}
                onChange={(e) => setI('whatsappTemplate', e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <p>
            <button
              type="button"
              className="dash-btn alt"
              onClick={() => setI('whatsappTemplate', DEFAULT_WHATSAPP_TEMPLATE)}
            >
              ডিফল্ট মেসেজ ফিরিয়ে আনুন
            </button>
          </p>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="business-whatsapp">আপনার WhatsApp নম্বর (শুধু নিজের রেফারেন্সের জন্য)</label>
              <input
                id="business-whatsapp"
                value={inc.businessWhatsapp}
                onChange={(e) => setI('businessWhatsapp', e.target.value)}
                placeholder="01XXXXXXXXX"
              />
            </div>
            <div className="field">
              <label htmlFor="retention-days">পুরনো লিড কতদিন রাখবেন (দিন) — এর বেশি পুরনো অপেক্ষমাণ লিড অটো মুছে যাবে</label>
              <input
                id="retention-days"
                type="number"
                min="1"
                max="365"
                value={inc.retentionDays}
                onChange={(e) => setI('retentionDays', e.target.value)}
              />
            </div>
          </div>

          <h2 className="section-title">Telegram অ্যালার্ট (নতুন লিড এলে)</h2>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="telegram-token">Bot Token</label>
              <input
                id="telegram-token"
                value={inc.telegramBotToken}
                onChange={(e) => setI('telegramBotToken', e.target.value)}
                placeholder={secretPlaceholder(telegramTokenSet, 'যেমন: 123456:ABC-DEF…')}
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label htmlFor="telegram-chat-id">Chat ID</label>
              <input
                id="telegram-chat-id"
                value={inc.telegramChatId}
                onChange={(e) => setI('telegramChatId', e.target.value)}
                placeholder="যেমন: 123456789"
              />
            </div>
          </div>
          <label className="check-row">
            <input
              type="checkbox"
              checked={!!inc.telegramAlertNewLead}
              onChange={(e) => setI('telegramAlertNewLead', e.target.checked)}
            />
            <span>নতুন ইনকমপ্লিট লিড এলেই Telegram-এ অ্যালার্ট পাঠান</span>
          </label>
          <p className="settings-note">
            নিজের Telegram বট বানিয়ে (BotFather) টোকেন ও Chat ID বসান — অ্যালার্ট আপনার নিজের বট থেকেই যাবে।
            টোকেনের ঘর খালি রেখে সেভ করলে আগের সেভ করা টোকেনই থেকে যাবে।
          </p>
          <SaveFeedback okMsg={okMsg} errMsg={errMsg} />
          <p>
            <button type="submit" className="cta-btn add-btn" disabled={saving}>
              {saving ? <BusyText>সেভ হচ্ছে…</BusyText> : 'সেভ করুন'}
            </button>
          </p>
        </form>
      )}
    </>
  );
}

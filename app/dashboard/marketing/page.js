'use client';
// Pixel & Marketing (Phase 22 system, Phase 23 tab redesign).
// One tab per integration — Facebook Pixel / Google Tag Manager /
// TikTok Pixel — so the page stays short. Each tab is enable-first:
// turn the switch on, fill the fields, Save at the bottom of the tab.
// Saves are partial per tab ({ pixelId, modules: { marketing } } with
// only that tab's keys) so one tab can never wipe another's settings.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  loadSettingsUser, useSettingsSave, SaveFeedback, SettingsLoadError,
  secretPlaceholder, EnableSwitch, IntegrationTabs,
} from '../settings-shared';
import { SkeletonForm, BusyText } from '@/components/Skeleton';

function BrandChip({ kind, small = false }) {
  const paths = {
    facebook: 'M13.5 21v-7h2.4l.4-3h-2.8V9.1c0-.9.3-1.5 1.6-1.5h1.3V4.9c-.3 0-1.1-.1-2.1-.1-2.1 0-3.6 1.3-3.6 3.7V11H8.3v3h2.4v7h2.8Z',
    gtm: 'M12 3.6 20.4 12 12 20.4 3.6 12Z M12 8.2 15.8 12 12 15.8 8.2 12Z',
    tiktok: 'M16.6 3c.4 2 1.7 3.4 3.9 3.6v3c-1.5 0-2.9-.5-3.9-1.3v6.2c0 3.4-2.4 5.5-5.4 5.5A5.3 5.3 0 0 1 5.9 14.7c0-3 2.3-5.3 5.4-5.3l1.1.1v3.1a2.3 2.3 0 1 0 1.4 2.1V3h2.8Z',
    mode: 'M5 12.5 10 17.5 19 6.5',
  };
  return (
    <span className={`mkt-chip mkt-chip-${kind}${small ? ' mkt-chip-small' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" width={small ? 15 : 20} height={small ? 15 : 20} fill="currentColor">
        <path d={paths[kind]} />
      </svg>
    </span>
  );
}

function TabHead({ kind, title, enabled }) {
  return (
    <div className="mkt-head">
      <BrandChip kind={kind} />
      <h2 className="section-title mkt-title">{title}</h2>
      <span className={`active-badge ${enabled ? 'on' : 'off'}`}>
        {enabled ? 'চালু আছে' : 'বন্ধ আছে'}
      </span>
    </div>
  );
}

const TABS = [
  { id: 'facebook', label: 'Facebook Pixel' },
  { id: 'gtm', label: 'Google Tag Manager' },
  { id: 'tiktok', label: 'TikTok Pixel' },
];

export default function MarketingPage() {
  const searchParams = useSearchParams();
  const initialTab = TABS.some((t) => t.id === searchParams?.get('tab'))
    ? searchParams.get('tab') : 'facebook';
  const [tab, setTabState] = useState(initialTab);
  const [form, setForm] = useState(null);
  const [tokenSet, setTokenSet] = useState(false);
  const [loadErr, setLoadErr] = useState('');
  const [testCode, setTestCode] = useState('');
  const [testBusy, setTestBusy] = useState(false);
  const [testMsg, setTestMsg] = useState(null);
  const [ttTokenSet, setTtTokenSet] = useState(false);
  const [ttTestCode, setTtTestCode] = useState('');
  const [ttTestBusy, setTtTestBusy] = useState(false);
  const [ttTestMsg, setTtTestMsg] = useState(null);
  const { okMsg, errMsg, saving, save, clearMessages } = useSettingsSave();

  function setTab(next) {
    setTabState(next);
    clearMessages();
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', next);
      window.history.replaceState(null, '', url);
      window.dispatchEvent(new CustomEvent('funnelbd:pages-tab', { detail: next }));
    } catch { /* deep-link is a nicety, never break the tab switch */ }
  }

  async function load() {
    setLoadErr('');
    try {
      const user = await loadSettingsUser();
      const m = (user.modules && user.modules.marketing) || {};
      // Pre-Phase-23 records have no enable flag: configured = on
      // (mirrors lib/marketing.js getMarketingSettings).
      const flag = (v, inferred) => (typeof v === 'boolean' ? v : inferred);
      setForm({
        facebookEnabled: flag(m.facebookEnabled, Boolean(user.pixelId)),
        pixelId: user.pixelId || '',
        fbAccessToken: '',
        purchaseMode: m.purchaseMode === 'confirmed' ? 'confirmed' : 'instant',
        fbDomainVerification: m.fbDomainVerification || '',
        gtmEnabled: flag(m.gtmEnabled, Boolean(m.gtmId)),
        gtmId: m.gtmId || '',
        gtmDataLayer: m.gtmDataLayer === true,
        gtmEcommerceDataLayer: m.gtmEcommerceDataLayer === true,
        gtmOrderDataLayer: m.gtmOrderDataLayer === true,
        tiktokEnabled: flag(m.tiktokEnabled, Boolean(m.tiktokPixelId)),
        tiktokPixelId: m.tiktokPixelId || '',
        tiktokAccessToken: '',
      });
      setTokenSet(!!user.marketingTokenSet);
      setTtTokenSet(!!user.tiktokTokenSet);
    } catch (e) {
      setLoadErr(e.message);
    }
  }
  useEffect(() => { load(); }, []);

  async function saveTab(e) {
    e.preventDefault();
    let payload;
    if (tab === 'facebook') {
      payload = {
        pixelId: form.pixelId,
        modules: {
          marketing: {
            facebookEnabled: form.facebookEnabled,
            fbAccessToken: form.fbAccessToken,
            purchaseMode: form.purchaseMode,
            fbDomainVerification: form.fbDomainVerification,
          },
        },
      };
    } else if (tab === 'gtm') {
      payload = {
        modules: {
          marketing: {
            gtmEnabled: form.gtmEnabled,
            gtmId: form.gtmId,
            gtmDataLayer: form.gtmDataLayer,
            gtmEcommerceDataLayer: form.gtmEcommerceDataLayer,
            gtmOrderDataLayer: form.gtmOrderDataLayer,
          },
        },
      };
    } else {
      payload = {
        modules: {
          marketing: {
            tiktokEnabled: form.tiktokEnabled,
            tiktokPixelId: form.tiktokPixelId,
            tiktokAccessToken: form.tiktokAccessToken,
          },
        },
      };
    }
    const user = await save(payload);
    if (user) {
      setTokenSet(!!user.marketingTokenSet);
      setTtTokenSet(!!user.tiktokTokenSet);
      setForm((f) => ({ ...f, fbAccessToken: '', tiktokAccessToken: '' }));
    }
  }

  async function onTest(provider = 'facebook') {
    const isTt = provider === 'tiktok';
    const setBusy = isTt ? setTtTestBusy : setTestBusy;
    const setMsg = isTt ? setTtTestMsg : setTestMsg;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/me/marketing-test', {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, testEventCode: isTt ? ttTestCode : testCode }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || d.error) throw new Error(d.error || 'টেস্ট ইভেন্ট পাঠানো যায়নি।');
      setMsg({ ok: true, text: d.message });
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  }

  const head = (
    <div className="page-head">
      <h1 className="page-title">পিক্সেল ও মার্কেটিং</h1>
    </div>
  );
  if (loadErr) return <>{head}<SettingsLoadError message={loadErr} onRetry={load} /></>;
  if (!form) return <>{head}<SkeletonForm /></>;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setFlag = (k) => (v) => setForm({ ...form, [k]: v });
  const tabs = TABS.map((t) => ({
    ...t,
    chip: <BrandChip kind={t.id} small />,
    enabled: t.id === 'facebook' ? form.facebookEnabled
      : t.id === 'gtm' ? form.gtmEnabled : form.tiktokEnabled,
  }));

  return (
    <>
      {head}
      <IntegrationTabs tabs={tabs} active={tab} onChange={setTab} ariaLabel="মার্কেটিং ট্যাব" />

      <form onSubmit={saveTab}>
        {tab === 'facebook' && (
          <section className="settings-group mkt-section" role="tabpanel">
            <TabHead kind="facebook" title="Facebook Pixel + Conversions API"
              enabled={form.facebookEnabled} />
            <EnableSwitch
              id="facebook-enabled"
              checked={form.facebookEnabled}
              onChange={setFlag('facebookEnabled')}
              label="Facebook Pixel চালু করুন"
            />
            <fieldset className="integration-fields" disabled={!form.facebookEnabled}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="pixel-id">ফেসবুক পিক্সেল আইডি</label>
                  <input id="pixel-id" value={form.pixelId} onChange={set('pixelId')}
                    placeholder="যেমন: 123456789012345" autoComplete="off" inputMode="numeric" />
                </div>
                <div className="field">
                  <label htmlFor="fb-token">Access Token (Conversions API)</label>
                  <input id="fb-token" type="password" value={form.fbAccessToken}
                    onChange={set('fbAccessToken')} autoComplete="off"
                    placeholder={secretPlaceholder(tokenSet)} />
                </div>
              </div>

              <div className="field mkt-single-field">
                <label htmlFor="fb-domain">ডোমেইন ভেরিফিকেশন (Meta)</label>
                <input id="fb-domain" value={form.fbDomainVerification}
                  onChange={set('fbDomainVerification')} autoComplete="off"
                  placeholder="meta tag / content কোড" />
              </div>

              <div className="mkt-subhead">
                <BrandChip kind="mode" small />
                <h3>Purchase ইভেন্ট কখন যাবে?</h3>
              </div>
              <div className="mkt-mode-grid" role="radiogroup" aria-label="Purchase মোড">
                <button type="button" role="radio"
                  aria-checked={form.purchaseMode === 'instant'}
                  className={`mkt-mode-card${form.purchaseMode === 'instant' ? ' selected' : ''}`}
                  onClick={() => setForm({ ...form, purchaseMode: 'instant' })}>
                  <strong>অর্ডার হলেই</strong>
                  <span>ব্রাউজার + সার্ভার</span>
                </button>
                <button type="button" role="radio"
                  aria-checked={form.purchaseMode === 'confirmed'}
                  className={`mkt-mode-card${form.purchaseMode === 'confirmed' ? ' selected' : ''}`}
                  onClick={() => setForm({ ...form, purchaseMode: 'confirmed' })}>
                  <strong>শুধু কনফার্ম হলে</strong>
                  <span>সার্ভার থেকে, কনফার্মের পর</span>
                </button>
              </div>

              <div className="mkt-test-row">
                <div className="field mkt-test-field">
                  <label htmlFor="test-code">টেস্ট ইভেন্ট কোড</label>
                  <input id="test-code" value={testCode}
                    onChange={(e) => setTestCode(e.target.value)}
                    placeholder="যেমন: TEST12345" autoComplete="off" />
                </div>
                <button type="button" className="dash-btn alt mkt-test-btn"
                  onClick={() => onTest('facebook')} disabled={testBusy}>
                  {testBusy ? <BusyText>পাঠানো হচ্ছে…</BusyText> : 'টেস্ট ইভেন্ট পাঠান'}
                </button>
              </div>
              {testMsg && (
                <p className={testMsg.ok ? 'save-ok' : 'form-error'}>{testMsg.text}</p>
              )}
            </fieldset>
          </section>
        )}

        {tab === 'gtm' && (
          <section className="settings-group mkt-section" role="tabpanel">
            <TabHead kind="gtm" title="Google Tag Manager" enabled={form.gtmEnabled} />
            <EnableSwitch
              id="gtm-enabled"
              checked={form.gtmEnabled}
              onChange={setFlag('gtmEnabled')}
              label="Google Tag Manager চালু করুন"
            />
            <fieldset className="integration-fields" disabled={!form.gtmEnabled}>
              <div className="field mkt-single-field">
                <label htmlFor="gtm-id">GTM ID</label>
                <input id="gtm-id" value={form.gtmId} onChange={set('gtmId')}
                  placeholder="যেমন: GTM-ABC1234" autoComplete="off" />
              </div>

              <div className="mkt-subhead">
                <BrandChip kind="gtm" small />
                <h3>Data Layer অপশন</h3>
              </div>
              <EnableSwitch
                id="gtm-data-layer"
                checked={form.gtmDataLayer}
                onChange={setFlag('gtmDataLayer')}
                label="Enable Data Layer"
              />
              <div className={form.gtmDataLayer ? '' : 'integration-fields-off'}>
                <EnableSwitch
                  disabled={!form.gtmDataLayer}
                  id="gtm-ecommerce-data-layer"
                  checked={form.gtmEcommerceDataLayer}
                  onChange={setFlag('gtmEcommerceDataLayer')}
                  label="E-commerce Data Layer"
                />
                <EnableSwitch
                  disabled={!form.gtmDataLayer}
                  id="gtm-order-data-layer"
                  checked={form.gtmOrderDataLayer}
                  onChange={setFlag('gtmOrderDataLayer')}
                  label="Order Data Layer"
                />
              </div>
            </fieldset>
          </section>
        )}

        {tab === 'tiktok' && (
          <section className="settings-group mkt-section" role="tabpanel">
            <TabHead kind="tiktok" title="TikTok Pixel" enabled={form.tiktokEnabled} />
            <EnableSwitch
              id="tiktok-enabled"
              checked={form.tiktokEnabled}
              onChange={setFlag('tiktokEnabled')}
              label="TikTok Pixel চালু করুন"
            />
            <fieldset className="integration-fields" disabled={!form.tiktokEnabled}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="tiktok-id">TikTok Pixel ID</label>
                  <input id="tiktok-id" value={form.tiktokPixelId} onChange={set('tiktokPixelId')}
                    placeholder="যেমন: C1234567890" autoComplete="off" />
                </div>
                <div className="field">
                  <label htmlFor="tiktok-token">Access Token (Events API)</label>
                  <input id="tiktok-token" type="password" value={form.tiktokAccessToken}
                    onChange={set('tiktokAccessToken')} autoComplete="off"
                    placeholder={secretPlaceholder(ttTokenSet, 'Events API টোকেন বসান')} />
                </div>
              </div>
              <div className="mkt-test-row">
                <div className="field mkt-test-field">
                  <label htmlFor="tt-test-code">টেস্ট ইভেন্ট কোড</label>
                  <input id="tt-test-code" value={ttTestCode}
                    onChange={(e) => setTtTestCode(e.target.value)}
                    placeholder="যেমন: TEST12345" autoComplete="off" />
                </div>
                <button type="button" className="dash-btn alt mkt-test-btn"
                  onClick={() => onTest('tiktok')} disabled={ttTestBusy}>
                  {ttTestBusy ? <BusyText>পাঠানো হচ্ছে…</BusyText> : 'টেস্ট ইভেন্ট পাঠান'}
                </button>
              </div>
              {ttTestMsg && (
                <p className={ttTestMsg.ok ? 'save-ok' : 'form-error'}>{ttTestMsg.text}</p>
              )}
            </fieldset>
          </section>
        )}

        <SaveFeedback okMsg={okMsg} errMsg={errMsg} />
        <div className="integration-save-row">
          <button type="submit" className="cta-btn add-btn" disabled={saving}>
            {saving ? <BusyText>সেভ হচ্ছে…</BusyText> : 'সেভ করুন'}
          </button>
        </div>
      </form>
    </>
  );
}

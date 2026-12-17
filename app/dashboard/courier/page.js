'use client';
// Courier Integration (Phase 23 tab redesign) — one tab per courier
// (Steadfast / Pathao / RedX; structure ready for a fourth via
// COURIER_PROVIDERS). Each tab is enable-first: "এই কুরিয়ার চালু
// করুন" switch, then credential/info fields, Save at the bottom.
// Only enabled + fully set-up couriers appear in order send options.
// Below the tabs: general options from the Phase 23 research —
// default courier choice, auto-send on confirm, shared courier note.
// Credentials are masked: empty on save keeps the saved value, and
// each tab's save payload carries ONLY that courier's keys.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  loadSettingsUser, useSettingsSave, SaveFeedback, SettingsLoadError,
  secretPlaceholder, EnableSwitch, IntegrationTabs,
} from '../settings-shared';
import { SkeletonForm, BusyText } from '@/components/Skeleton';
import {
  COURIER_PROVIDERS, courierProviderEnabled, courierCredentialsReady,
  enabledCourierProviders,
} from '@/lib/integration-settings';

const PROVIDER_FIELDS = {
  steadfast: ['steadfastApiKey', 'steadfastSecret'],
  pathao: [
    'pathaoClientId', 'pathaoSecret', 'pathaoStoreId',
    'pathaoDefaultCityId', 'pathaoDefaultZoneId', 'pathaoDefaultAreaId',
  ],
  redx: ['redxToken', 'redxPickupStoreId', 'redxDefaultAreaId', 'redxDefaultAreaName'],
  carrybee: ['carrybeeClientId', 'carrybeeClientSecret', 'carrybeeClientContext', 'carrybeeStoreId'],
  paperfly: ['paperflyUsername', 'paperflyPassword', 'paperflyKey', 'paperflyStoreName'],
};

function fillFrom(user) {
  const c = user.courier || {};
  const set = user.courierSet || {};
  const enabled = {};
  for (const p of COURIER_PROVIDERS) {
    enabled[p.id] = courierProviderEnabled(c, p.id, set);
  }
  return {
    form: {
      steadfastApiKey: '', steadfastSecret: '',
      pathaoClientId: '', pathaoSecret: '',
      pathaoStoreId: c.pathaoStoreId || '',
      pathaoDefaultCityId: c.pathaoDefaultCityId || '',
      pathaoDefaultZoneId: c.pathaoDefaultZoneId || '',
      pathaoDefaultAreaId: c.pathaoDefaultAreaId || '',
      redxToken: '',
      redxPickupStoreId: c.redxPickupStoreId || '',
      redxDefaultAreaId: c.redxDefaultAreaId || '',
      redxDefaultAreaName: c.redxDefaultAreaName || '',
      carrybeeClientId: '', carrybeeClientSecret: '', carrybeeClientContext: '',
      carrybeeStoreId: c.carrybeeStoreId || '',
      paperflyUsername: c.paperflyUsername || '',
      paperflyPassword: '', paperflyKey: '',
      paperflyStoreName: c.paperflyStoreName || '',
      note: c.note || '',
    },
    enabled,
    courier: c,
    courierSet: set,
    defaultProvider: c.defaultProvider || '',
    autoSendOnConfirm: c.autoSendOnConfirm === true,
  };
}

export default function CourierPage() {
  const searchParams = useSearchParams();
  const initialTab = COURIER_PROVIDERS.some((p) => p.id === searchParams?.get('tab'))
    ? searchParams.get('tab') : 'steadfast';
  const [tab, setTabState] = useState(initialTab);
  const [state, setState] = useState(null);
  const [loadErr, setLoadErr] = useState('');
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
      setState(fillFrom(await loadSettingsUser()));
    } catch (e) {
      setLoadErr(e.message);
    }
  }
  useEffect(() => { load(); }, []);

  const head = (
    <div className="page-head">
      <h1 className="page-title">কুরিয়ার ইন্টিগ্রেশন</h1>
    </div>
  );
  if (loadErr) return <>{head}<SettingsLoadError message={loadErr} onRetry={load} /></>;
  if (!state) return <>{head}<SkeletonForm /></>;

  const { form, enabled, courier, courierSet } = state;
  const set = (k) => (e) => setState({ ...state, form: { ...form, [k]: e.target.value } });
  const setEnabled = (id) => (v) => setState({
    ...state, enabled: { ...enabled, [id]: v },
  });

  function readyNow(id) {
    const typed = { ...courierSet };
    for (const k of PROVIDER_FIELDS[id]) {
      if (form[k]) typed[k] = true;
    }
    const merged = { ...courier, ...form };
    return courierCredentialsReady(merged, id, typed);
  }

  const tabs = COURIER_PROVIDERS.map((p) => ({
    id: p.id, label: p.label, enabled: enabled[p.id],
  }));
  const provider = COURIER_PROVIDERS.find((p) => p.id === tab);
  const ready = readyNow(tab);
  const savedEnabled = enabledCourierProviders(courier, courierSet);

  async function saveTab(e) {
    e.preventDefault();
    const payload = { enabledProviders: { [tab]: enabled[tab] } };
    for (const k of PROVIDER_FIELDS[tab]) payload[k] = form[k];
    const user = await save({ courier: payload });
    if (user) setState(fillFrom(user));
  }

  async function saveGeneral(e) {
    e.preventDefault();
    const user = await save({
      courier: {
        defaultProvider: state.defaultProvider,
        autoSendOnConfirm: state.autoSendOnConfirm,
        note: form.note,
      },
    });
    if (user) setState(fillFrom(user));
  }

  return (
    <>
      {head}
      <IntegrationTabs tabs={tabs} active={tab} onChange={setTab} ariaLabel="কুরিয়ার ট্যাব" />

      <form onSubmit={saveTab}>
        <section className="settings-group mkt-section" role="tabpanel">
          <div className="mkt-head">
            <h2 className="section-title mkt-title">{provider.label}</h2>
            <span className={`active-badge ${enabled[tab] && ready ? 'on' : 'off'}`}>
              {!enabled[tab]
                ? 'বন্ধ আছে'
                : ready ? 'চালু আছে — অর্ডার পাঠানো যাবে' : 'চালু, সেটআপ বাকি'}
            </span>
          </div>
          <EnableSwitch
            id={`courier-enabled-${tab}`}
            checked={enabled[tab]}
            onChange={setEnabled(tab)}
            label={`এই কুরিয়ার চালু করুন (${provider.label})`}
          />
          <fieldset className="integration-fields" disabled={!enabled[tab]}>
            {tab === 'steadfast' && (
              <>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="steadfast-api-key">Steadfast API Key</label>
                    <input id="steadfast-api-key" value={form.steadfastApiKey}
                      onChange={set('steadfastApiKey')} autoComplete="off"
                      placeholder={secretPlaceholder(courierSet.steadfastApiKey)} />
                  </div>
                  <div className="field">
                    <label htmlFor="steadfast-secret">Steadfast Secret Key</label>
                    <input id="steadfast-secret" value={form.steadfastSecret}
                      onChange={set('steadfastSecret')} autoComplete="off"
                      placeholder={secretPlaceholder(courierSet.steadfastSecret)} />
                  </div>
                </div>
              </>
            )}
            {tab === 'pathao' && (
              <>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="pathao-client-id">Pathao Client ID</label>
                    <input id="pathao-client-id" value={form.pathaoClientId}
                      onChange={set('pathaoClientId')} autoComplete="off"
                      placeholder={secretPlaceholder(courierSet.pathaoClientId)} />
                  </div>
                  <div className="field">
                    <label htmlFor="pathao-secret">Pathao Secret</label>
                    <input id="pathao-secret" value={form.pathaoSecret}
                      onChange={set('pathaoSecret')} autoComplete="off"
                      placeholder={secretPlaceholder(courierSet.pathaoSecret)} />
                  </div>
                  <div className="field">
                    <label htmlFor="pathao-store-id">Pathao Store ID</label>
                    <input id="pathao-store-id" value={form.pathaoStoreId}
                      onChange={set('pathaoStoreId')} placeholder="যেমন: 12345" />
                  </div>
                  <div className="field">
                    <label htmlFor="pathao-city-id">Pathao ডিফল্ট সিটি আইডি</label>
                    <input id="pathao-city-id" value={form.pathaoDefaultCityId}
                      onChange={set('pathaoDefaultCityId')} placeholder="যেমন: 1 (ঢাকা)" />
                  </div>
                  <div className="field">
                    <label htmlFor="pathao-zone-id">Pathao ডিফল্ট জোন আইডি</label>
                    <input id="pathao-zone-id" value={form.pathaoDefaultZoneId}
                      onChange={set('pathaoDefaultZoneId')} />
                  </div>
                  <div className="field">
                    <label htmlFor="pathao-area-id">Pathao ডিফল্ট এরিয়া আইডি</label>
                    <input id="pathao-area-id" value={form.pathaoDefaultAreaId}
                      onChange={set('pathaoDefaultAreaId')} />
                  </div>
                </div>
              </>
            )}
            {tab === 'carrybee' && (
              <>
                <p className="courier-api-note">CarryBee মার্চেন্ট প্যানেলের API Integration থেকে Client ID, Secret, Context ও Store ID নিন। আসল অ্যাকাউন্টে এখনো যাচাই হয়নি — প্রথম পাঠানোর পর অর্ডারে স্ট্যাটাস দেখে নিন।</p>
                <div className="form-grid">
                  <div className="field"><label htmlFor="carrybee-id">CarryBee Client ID</label>
                    <input id="carrybee-id" value={form.carrybeeClientId} onChange={set('carrybeeClientId')} autoComplete="off" placeholder={secretPlaceholder(courierSet.carrybeeClientId)} /></div>
                  <div className="field"><label htmlFor="carrybee-secret">CarryBee Client Secret</label>
                    <input id="carrybee-secret" type="password" value={form.carrybeeClientSecret} onChange={set('carrybeeClientSecret')} autoComplete="off" placeholder={secretPlaceholder(courierSet.carrybeeClientSecret)} /></div>
                  <div className="field"><label htmlFor="carrybee-context">CarryBee Client Context</label>
                    <input id="carrybee-context" type="password" value={form.carrybeeClientContext} onChange={set('carrybeeClientContext')} autoComplete="off" placeholder={secretPlaceholder(courierSet.carrybeeClientContext)} /></div>
                  <div className="field"><label htmlFor="carrybee-store">CarryBee Store ID</label>
                    <input id="carrybee-store" value={form.carrybeeStoreId} onChange={set('carrybeeStoreId')} placeholder="যেমন: 12345" autoComplete="off" /></div>
                </div>
              </>
            )}
            {tab === 'paperfly' && (
              <>
                <p className="courier-api-note">Paperfly মার্চেন্ট প্যানেলের Developer &amp; Plugins → API Docs থেকে Username, Password ও Paperfly Key নিন। আসল অ্যাকাউন্টে এখনো যাচাই হয়নি — প্রথম পাঠানোর পর অর্ডারে স্ট্যাটাস দেখে নিন।</p>
                <div className="form-grid">
                  <div className="field"><label htmlFor="paperfly-user">Paperfly Username</label>
                    <input id="paperfly-user" value={form.paperflyUsername} onChange={set('paperflyUsername')} autoComplete="off" /></div>
                  <div className="field"><label htmlFor="paperfly-pass">Paperfly Password</label>
                    <input id="paperfly-pass" type="password" value={form.paperflyPassword} onChange={set('paperflyPassword')} autoComplete="off" placeholder={secretPlaceholder(courierSet.paperflyPassword)} /></div>
                  <div className="field"><label htmlFor="paperfly-key">Paperfly Key</label>
                    <input id="paperfly-key" type="password" value={form.paperflyKey} onChange={set('paperflyKey')} autoComplete="off" placeholder={secretPlaceholder(courierSet.paperflyKey)} /></div>
                  <div className="field"><label htmlFor="paperfly-store">স্টোরের নাম (ঐচ্ছিক)</label>
                    <input id="paperfly-store" value={form.paperflyStoreName} onChange={set('paperflyStoreName')} autoComplete="off" /></div>
                </div>
              </>
            )}
            {tab === 'redx' && (
              <>
                <div className="field">
                  <label htmlFor="redx-token">RedX API Token</label>
                  <input id="redx-token" type="password" value={form.redxToken}
                    onChange={set('redxToken')} autoComplete="off"
                    placeholder={secretPlaceholder(courierSet.redxToken)} />
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="redx-store">Pickup Store ID</label>
                    <input id="redx-store" value={form.redxPickupStoreId}
                      onChange={set('redxPickupStoreId')} placeholder="যেমন: 12345"
                      autoComplete="off" inputMode="numeric" />
                  </div>
                  <div className="field">
                    <label htmlFor="redx-area-id">ডেলিভারি এরিয়া ID (ডিফল্ট)</label>
                    <input id="redx-area-id" value={form.redxDefaultAreaId}
                      onChange={set('redxDefaultAreaId')} placeholder="যেমন: 1"
                      autoComplete="off" inputMode="numeric" />
                  </div>
                  <div className="field">
                    <label htmlFor="redx-area-name">ডেলিভারি এরিয়ার নাম (ডিফল্ট)</label>
                    <input id="redx-area-name" value={form.redxDefaultAreaName}
                      onChange={set('redxDefaultAreaName')} placeholder="যেমন: Dhaka"
                      autoComplete="off" />
                  </div>
                </div>
              </>
            )}
          </fieldset>
          <SaveFeedback okMsg={okMsg} errMsg={errMsg} />
          <div className="integration-save-row">
            <button type="submit" className="cta-btn add-btn" disabled={saving}>
              {saving ? <BusyText>সেভ হচ্ছে…</BusyText> : 'সেভ করুন'}
            </button>
          </div>
        </section>
      </form>

      <form className="settings-group mkt-section" onSubmit={saveGeneral}>
        <h2 className="section-title">সাধারণ অপশন</h2>
        <div className="field mkt-single-field">
          <label htmlFor="courier-default">ডিফল্ট কুরিয়ার</label>
          <select id="courier-default" value={state.defaultProvider}
            onChange={(e) => setState({ ...state, defaultProvider: e.target.value })}>
            <option value="">অটো (প্রথম চালু কুরিয়ার)</option>
            {savedEnabled.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>
        <EnableSwitch
          id="courier-auto-send"
          checked={state.autoSendOnConfirm}
          onChange={(v) => setState({ ...state, autoSendOnConfirm: v })}
          label="কনফার্ম হলেই অটো কুরিয়ারে পাঠান"
        />
        <div className="field">
          <label htmlFor="courier-note">কুরিয়ার নোট (সব কুরিয়ারের জন্যই)</label>
          <textarea id="courier-note" value={form.note}
            onChange={set('note')} rows={2} />
        </div>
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

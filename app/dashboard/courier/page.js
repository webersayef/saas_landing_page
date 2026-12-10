'use client';
// Courier hub (dashboard parity): one card per provider showing
// whether its credentials are configured, linking to the provider's
// own settings page. The shared courier note lives here (not on a
// provider page) because courier.note applies to BOTH providers.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  loadSettingsUser, useSettingsSave, SaveFeedback, SettingsLoadError,
} from '../settings-shared';
import { SkeletonPage, BusyText } from '@/components/Skeleton';

// configured: everything needed is set · partial: some of it is ·
// none: nothing yet. Credentials are masked, so "set" comes from
// courierSet; the Pathao store id is not a secret and comes back raw.
function providerState(parts) {
  const setCount = parts.filter(Boolean).length;
  if (setCount === 0) return { badge: 'off', label: 'সেট করা নেই' };
  if (setCount === parts.length) return { badge: 'on', label: 'সেট করা আছে' };
  return { badge: 'off', label: 'আংশিক সেট করা আছে' };
}

export default function CourierPage() {
  const [data, setData] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [note, setNote] = useState('');
  const { okMsg, errMsg, saving, save } = useSettingsSave();

  async function load() {
    setLoadErr('');
    try {
      const user = await loadSettingsUser();
      setData({ courier: user.courier || {}, courierSet: user.courierSet || {} });
      setNote((user.courier || {}).note || '');
    } catch (e) {
      setLoadErr(e.message);
    }
  }
  useEffect(() => { load(); }, []);

  async function saveNote(e) {
    e.preventDefault();
    // Partial payload: only the shared note — credentials and every
    // other area stay exactly as they are.
    const user = await save({ courier: { note } });
    if (user) setNote((user.courier || {}).note || '');
  }

  if (loadErr) {
    return (
      <>
        <div className="page-head"><h1 className="page-title">কুরিয়ার ইন্টিগ্রেশন</h1></div>
        <SettingsLoadError message={loadErr} onRetry={load} />
      </>
    );
  }
  if (!data) return <SkeletonPage />;

  const { courier, courierSet } = data;
  const steadfast = providerState([courierSet.steadfastApiKey, courierSet.steadfastSecret]);
  const pathao = providerState([
    courierSet.pathaoClientId, courierSet.pathaoSecret, courier.pathaoStoreId,
  ]);

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">কুরিয়ার ইন্টিগ্রেশন</h1>
      </div>
      <p className="settings-note">
        যে কুরিয়ার ব্যবহার করবেন, তার সেটিংসে গিয়ে API তথ্য বসান — তাহলেই অর্ডার লিস্ট থেকে সরাসরি কুরিয়ারে অর্ডার পাঠাতে পারবেন।
      </p>

      <div className="courier-cards">
        <section className="settings-group courier-card">
          <h2 className="section-title">Steadfast</h2>
          <p>
            <span className={`active-badge ${steadfast.badge}`}>{steadfast.label}</span>
          </p>
          <p className="muted">
            API Key: {courierSet.steadfastApiKey ? 'সেট করা আছে' : 'সেট করা নেই'}
            {' · '}
            Secret Key: {courierSet.steadfastSecret ? 'সেট করা আছে' : 'সেট করা নেই'}
          </p>
          <p>
            <Link className="edit-btn" href="/dashboard/courier/steadfast">সেটিংস</Link>
          </p>
        </section>

        <section className="settings-group courier-card">
          <h2 className="section-title">Pathao</h2>
          <p>
            <span className={`active-badge ${pathao.badge}`}>{pathao.label}</span>
          </p>
          <p className="muted">
            Client ID: {courierSet.pathaoClientId ? 'সেট করা আছে' : 'সেট করা নেই'}
            {' · '}
            Secret: {courierSet.pathaoSecret ? 'সেট করা আছে' : 'সেট করা নেই'}
            {' · '}
            Store ID: {courier.pathaoStoreId ? courier.pathaoStoreId : 'সেট করা নেই'}
          </p>
          <p>
            <Link className="edit-btn" href="/dashboard/courier/pathao">সেটিংস</Link>
          </p>
        </section>
      </div>

      <form className="settings-group" onSubmit={saveNote}>
        <h2 className="section-title">কুরিয়ার নোট</h2>
        <div className="field">
          <label htmlFor="courier-note">নোট (Steadfast ও Pathao — দুই কুরিয়ারের জন্যই)</label>
          <textarea
            id="courier-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
          />
        </div>
        <SaveFeedback okMsg={okMsg} errMsg={errMsg} />
        <p>
          <button type="submit" className="cta-btn add-btn" disabled={saving}>
            {saving ? <BusyText>সেভ হচ্ছে…</BusyText> : 'সেভ করুন'}
          </button>
        </p>
      </form>
    </>
  );
}

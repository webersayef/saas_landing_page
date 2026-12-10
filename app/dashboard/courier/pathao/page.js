'use client';
// Pathao credential + default-location settings — transplanted from
// the old Settings page courier card. Client ID / Secret are masked
// (empty on save = keep the saved value); Store ID and the default
// city/zone/area ids are plain fields. The save payload carries ONLY
// the Pathao keys (Steadfast + the shared note and every other area
// are untouched).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  loadSettingsUser, useSettingsSave, SaveFeedback, SettingsLoadError,
  secretPlaceholder,
} from '../../settings-shared';
import { SkeletonForm, BusyText } from '@/components/Skeleton';

const EMPTY_SECRETS = { pathaoClientId: '', pathaoSecret: '' };

export default function PathaoPage() {
  const [form, setForm] = useState(null);
  const [courierSet, setCourierSet] = useState({});
  const [loadErr, setLoadErr] = useState('');
  const { okMsg, errMsg, saving, save } = useSettingsSave();

  function fillFrom(user) {
    const c = user.courier || {};
    setForm({
      ...EMPTY_SECRETS,
      pathaoStoreId: c.pathaoStoreId || '',
      pathaoDefaultCityId: c.pathaoDefaultCityId || '',
      pathaoDefaultZoneId: c.pathaoDefaultZoneId || '',
      pathaoDefaultAreaId: c.pathaoDefaultAreaId || '',
    });
    setCourierSet(user.courierSet || {});
  }

  async function load() {
    setLoadErr('');
    try {
      fillFrom(await loadSettingsUser());
    } catch (e) {
      setLoadErr(e.message);
    }
  }
  useEffect(() => { load(); }, []);

  async function onSave(e) {
    e.preventDefault();
    const user = await save({
      courier: {
        pathaoClientId: form.pathaoClientId,
        pathaoSecret: form.pathaoSecret,
        pathaoStoreId: form.pathaoStoreId,
        pathaoDefaultCityId: form.pathaoDefaultCityId,
        pathaoDefaultZoneId: form.pathaoDefaultZoneId,
        pathaoDefaultAreaId: form.pathaoDefaultAreaId,
      },
    });
    // Refresh from the response: secret inputs clear again (masked),
    // plain fields show exactly what was saved.
    if (user) fillFrom(user);
  }

  const head = (
    <div className="page-head">
      <h1 className="page-title">Pathao সেটিংস</h1>
      <Link className="dash-btn alt" href="/dashboard/courier">← কুরিয়ার</Link>
    </div>
  );
  if (loadErr) return <>{head}<SettingsLoadError message={loadErr} onRetry={load} /></>;
  if (!form) return <>{head}<SkeletonForm /></>;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      {head}
      <form className="settings-group" onSubmit={onSave}>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="pathao-client-id">Pathao Client ID</label>
            <input
              id="pathao-client-id"
              value={form.pathaoClientId}
              onChange={set('pathaoClientId')}
              placeholder={secretPlaceholder(courierSet.pathaoClientId)}
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label htmlFor="pathao-secret">Pathao Secret</label>
            <input
              id="pathao-secret"
              value={form.pathaoSecret}
              onChange={set('pathaoSecret')}
              placeholder={secretPlaceholder(courierSet.pathaoSecret)}
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label htmlFor="pathao-store-id">Pathao Store ID</label>
            <input
              id="pathao-store-id"
              value={form.pathaoStoreId}
              onChange={set('pathaoStoreId')}
              placeholder="যেমন: 12345"
            />
          </div>
          <div className="field">
            <label htmlFor="pathao-city-id">Pathao ডিফল্ট সিটি আইডি</label>
            <input
              id="pathao-city-id"
              value={form.pathaoDefaultCityId}
              onChange={set('pathaoDefaultCityId')}
              placeholder="যেমন: 1 (ঢাকা)"
            />
          </div>
          <div className="field">
            <label htmlFor="pathao-zone-id">Pathao ডিফল্ট জোন আইডি</label>
            <input
              id="pathao-zone-id"
              value={form.pathaoDefaultZoneId}
              onChange={set('pathaoDefaultZoneId')}
            />
          </div>
          <div className="field">
            <label htmlFor="pathao-area-id">Pathao ডিফল্ট এরিয়া আইডি</label>
            <input
              id="pathao-area-id"
              value={form.pathaoDefaultAreaId}
              onChange={set('pathaoDefaultAreaId')}
            />
          </div>
        </div>
        <p className="settings-note">
          সিটি/জোন/এরিয়া আইডি Pathao মার্চেন্ট প্যানেল থেকে পাবেন — প্রতিটি অর্ডার এই ডিফল্ট লোকেশনে পাঠানো হবে।
          Client ID / Secret-এর ঘর খালি রেখে সেভ করলে আগের সেভ করা মানই থেকে যাবে।
        </p>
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

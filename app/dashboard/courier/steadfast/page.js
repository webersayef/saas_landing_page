'use client';
// Steadfast credential settings — transplanted from the old Settings
// page courier card. Credentials are masked: inputs start empty, an
// empty field on save keeps the saved value, and the save payload
// carries ONLY the Steadfast keys (Pathao + the shared note and every
// other area are untouched).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  loadSettingsUser, useSettingsSave, SaveFeedback, SettingsLoadError,
  secretPlaceholder,
} from '../../settings-shared';
import { SkeletonForm, BusyText } from '@/components/Skeleton';

export default function SteadfastPage() {
  const [form, setForm] = useState(null);
  const [courierSet, setCourierSet] = useState({});
  const [loadErr, setLoadErr] = useState('');
  const { okMsg, errMsg, saving, save } = useSettingsSave();

  async function load() {
    setLoadErr('');
    try {
      const user = await loadSettingsUser();
      setForm({ steadfastApiKey: '', steadfastSecret: '' });
      setCourierSet(user.courierSet || {});
    } catch (e) {
      setLoadErr(e.message);
    }
  }
  useEffect(() => { load(); }, []);

  async function onSave(e) {
    e.preventDefault();
    const user = await save({
      courier: {
        steadfastApiKey: form.steadfastApiKey,
        steadfastSecret: form.steadfastSecret,
      },
    });
    if (user) {
      setCourierSet(user.courierSet || {});
      setForm({ steadfastApiKey: '', steadfastSecret: '' });
    }
  }

  const head = (
    <div className="page-head">
      <h1 className="page-title">Steadfast সেটিংস</h1>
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
            <label htmlFor="steadfast-api-key">Steadfast API Key</label>
            <input
              id="steadfast-api-key"
              value={form.steadfastApiKey}
              onChange={set('steadfastApiKey')}
              placeholder={secretPlaceholder(courierSet.steadfastApiKey)}
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label htmlFor="steadfast-secret">Steadfast Secret Key</label>
            <input
              id="steadfast-secret"
              value={form.steadfastSecret}
              onChange={set('steadfastSecret')}
              placeholder={secretPlaceholder(courierSet.steadfastSecret)}
              autoComplete="off"
            />
          </div>
        </div>
        <p className="settings-note">
          API Key ও Secret Key Steadfast মার্চেন্ট প্যানেল থেকে পাবেন। কোনো ঘর খালি রেখে সেভ করলে আগের সেভ করা মানই থেকে যাবে।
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

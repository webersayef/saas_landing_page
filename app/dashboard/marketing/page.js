'use client';
// Pixel & Marketing (dashboard parity). The SaaS settings schema has
// pixelId only — there is no CAPI token / GTM field to save to, so
// this page deliberately shows the Pixel ID alone rather than
// inventing fields the API would silently drop. Save sends
// { pixelId } only; nothing else is touched.
import { useEffect, useState } from 'react';
import {
  loadSettingsUser, useSettingsSave, SaveFeedback, SettingsLoadError,
} from '../settings-shared';
import { SkeletonForm, BusyText } from '@/components/Skeleton';

export default function MarketingPage() {
  const [pixelId, setPixelId] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const { okMsg, errMsg, saving, save } = useSettingsSave();

  async function load() {
    setLoadErr('');
    try {
      const user = await loadSettingsUser();
      setPixelId(user.pixelId || '');
    } catch (e) {
      setLoadErr(e.message);
    }
  }
  useEffect(() => { load(); }, []);

  async function onSave(e) {
    e.preventDefault();
    const user = await save({ pixelId });
    if (user) setPixelId(user.pixelId || '');
  }

  const head = (
    <div className="page-head">
      <h1 className="page-title">পিক্সেল ও মার্কেটিং</h1>
    </div>
  );
  if (loadErr) return <>{head}<SettingsLoadError message={loadErr} onRetry={load} /></>;
  if (pixelId === null) return <>{head}<SkeletonForm /></>;

  return (
    <>
      {head}
      <form className="settings-group" onSubmit={onSave}>
        <h2 className="section-title">ফেসবুক পিক্সেল</h2>
        <div className="field">
          <label htmlFor="pixel-id">ফেসবুক পিক্সেল আইডি</label>
          <input
            id="pixel-id"
            value={pixelId}
            onChange={(e) => setPixelId(e.target.value)}
            placeholder="যেমন: 123456789012345"
            autoComplete="off"
          />
        </div>
        <p className="settings-note">
          পিক্সেল আইডি বসালে আপনার সব পেজে অটো যুক্ত হয়ে যাবে — পেজ দেখা, অর্ডার করা ইত্যাদি ইভেন্ট ফেসবুকে যাবে,
          ফলে বিজ্ঞাপন ঠিকমতো অপটিমাইজ হবে। আইডিটি Meta Events Manager-এ আপনার পিক্সেলের নামের নিচে পাবেন।
          ঘর খালি করে সেভ করলে পিক্সেল সরিয়ে ফেলা হবে।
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

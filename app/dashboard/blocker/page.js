'use client';
// Fake Order Blocker (dashboard parity) — demo card structure: a
// master-toggle card with an on/off badge + switch, then a checks
// card with toggle rows. Backed by the existing protection settings
// (modules.protection via /api/me/settings); the save payload carries
// ONLY modules.protection, so incomplete-orders settings and every
// other area are untouched.
import { useEffect, useState } from 'react';
import { getProtectionSettings } from '@/lib/order-protection';
import {
  loadSettingsUser, useSettingsSave, SaveFeedback, SettingsLoadError,
} from '../settings-shared';
import { SkeletonForm, BusyText } from '@/components/Skeleton';

function Switch({ checked, onChange, label }) {
  return (
    <label className="p10-switch" aria-label={label}>
      <input
        type="checkbox"
        checked={!!checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span />
    </label>
  );
}

export default function BlockerPage() {
  const [pr, setPr] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const { okMsg, errMsg, saving, save } = useSettingsSave();

  async function load() {
    setLoadErr('');
    try {
      setPr(getProtectionSettings(await loadSettingsUser()));
    } catch (e) {
      setLoadErr(e.message);
    }
  }
  useEffect(() => { load(); }, []);

  async function onSave(e) {
    e.preventDefault();
    const user = await save({ modules: { protection: pr } });
    if (user) setPr(getProtectionSettings(user));
  }

  const head = (
    <div className="page-head">
      <h1 className="page-title">ফেক অর্ডার ব্লকার</h1>
    </div>
  );
  if (loadErr) return <>{head}<SettingsLoadError message={loadErr} onRetry={load} /></>;
  if (!pr) return <>{head}<SkeletonForm /></>;

  const setP = (k, v) => setPr({ ...pr, [k]: v });

  return (
    <>
      {head}
      <p className="settings-note">
        ভুল নম্বর আর একই নম্বর থেকে বারবার আসা ফেক অর্ডার আটকান — যাতে কুরিয়ার চার্জ আর সময় নষ্ট না হয়।
      </p>
      {!pr.enabled ? (
        <div className="admin-notice">
          ফেক অর্ডার ব্লকার এখন বন্ধ আছে — নিচের সুইচ চালু করে সেভ করলে চেকগুলো কাজ শুরু করবে।
        </div>
      ) : null}

      <form onSubmit={onSave}>
        <section className="blocker-card">
          <div className="blocker-toggle-row">
            <div>
              <h2 className="section-title">অর্ডার প্রোটেকশন</h2>
              <p className="muted">প্রোটেকশন চালু রাখুন</p>
            </div>
            <span className={`blocker-badge ${pr.enabled ? 'on' : 'off'}`}>
              {pr.enabled ? 'চালু' : 'বন্ধ'}
            </span>
            <Switch
              checked={pr.enabled}
              onChange={(v) => setP('enabled', v)}
              label="প্রোটেকশন চালু রাখুন"
            />
          </div>
        </section>

        <section className="blocker-card">
          <h2 className="section-title">চেকসমূহ</h2>

          <div className="blocker-toggle-row">
            <div>
              <p>ভুল মোবাইল নম্বরের অর্ডার আটকান</p>
              <p className="muted">সঠিক বাংলাদেশি মোবাইল নম্বর না হলে অর্ডার নেওয়া হবে না।</p>
            </div>
            <Switch
              checked={pr.numberValidation}
              onChange={(v) => setP('numberValidation', v)}
              label="ভুল মোবাইল নম্বরের অর্ডার আটকান"
            />
          </div>

          <div className="blocker-toggle-row">
            <div>
              <p>একই নম্বর থেকে বারবার অর্ডার আটকান (কুলডাউন)</p>
              <p className="muted">একবার অর্ডারের পর নির্দিষ্ট সময়ের মধ্যে একই নম্বর থেকে আবার অর্ডার আসবে না।</p>
            </div>
            <div className="blocker-hours">
              <label htmlFor="cooldown-hours">কুলডাউন সময়</label>
              <input
                id="cooldown-hours"
                type="number"
                min="1"
                max="72"
                value={pr.cooldownHours}
                onChange={(e) => setP('cooldownHours', e.target.value)}
              />
              <span>ঘণ্টা</span>
            </div>
            <Switch
              checked={pr.cooldownEnabled}
              onChange={(v) => setP('cooldownEnabled', v)}
              label="একই নম্বর থেকে বারবার অর্ডার আটকান (কুলডাউন)"
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="support-phone">সাপোর্ট ফোন (পপআপে কল/WhatsApp বাটনে যাবে)</label>
              <input
                id="support-phone"
                value={pr.supportPhone}
                onChange={(e) => setP('supportPhone', e.target.value)}
                placeholder="01XXXXXXXXX"
              />
            </div>
            <div className="field">
              <label htmlFor="popup-message">পপআপ বার্তা (খালি রাখলে ডিফল্ট বার্তা দেখাবে)</label>
              <textarea
                id="popup-message"
                value={pr.popupMessage}
                onChange={(e) => setP('popupMessage', e.target.value)}
                rows={2}
              />
            </div>
            <div className="field">
              <label htmlFor="blocked-ips">ব্লক করা IP (প্রতি লাইনে একটি — এই IP থেকে অর্ডার আসবে না)</label>
              <textarea
                id="blocked-ips"
                value={pr.blockedIps}
                onChange={(e) => setP('blockedIps', e.target.value)}
                rows={2}
              />
            </div>
            <div className="field">
              <label htmlFor="blocked-phones">সন্দেহজনক ফোন নম্বর (প্রতি লাইনে একটি — অর্ডার লিস্টে Verify চিহ্ন দেখাবে, অর্ডার আটকাবে না)</label>
              <textarea
                id="blocked-phones"
                value={pr.blockedPhones}
                onChange={(e) => setP('blockedPhones', e.target.value)}
                rows={2}
              />
            </div>
          </div>
        </section>

        <SaveFeedback okMsg={okMsg} errMsg={errMsg} />
        <div className="blocker-save-row">
          <button type="submit" className="cta-btn add-btn" disabled={saving}>
            {saving ? <BusyText>সেভ হচ্ছে…</BusyText> : 'সেভ করুন'}
          </button>
        </div>
      </form>
    </>
  );
}

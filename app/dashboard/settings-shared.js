'use client';
// Shared helpers for the settings-area screens (Settings, Courier hub +
// provider pages, Pixel & Marketing, Fake Order Blocker).
//
// Every screen reads/writes the SAME existing endpoint —
// GET/PATCH /api/me/settings — and each save sends a PARTIAL payload
// for its own area only ({ shopName } / { pixelId } / { courier: {...} }
// / { modules: { protection } } / { modules: { incomplete } }). The
// settings route merges courier + modules server-side, so saving one
// screen can never wipe another area's values.
//
// Secrets (courier credentials, Telegram bot token) come back masked:
// the API only reports WHETHER each is set (courierSet /
// incompleteTelegramTokenSet), and an empty submitted secret means
// "keep the existing one". The forms therefore start secret inputs
// empty with a "সেট করা আছে" placeholder and clear them after a save.
import { useState } from 'react';

export async function loadSettingsUser() {
  const res = await fetch('/api/me/settings', { cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'সেটিংস লোড হয়নি, আবার চেষ্টা করুন।');
  }
  return data.user;
}

// Returns { ok, user, error } — user is the updated publicUser from
// the PATCH response (fresh courierSet / token-set flags included).
export async function patchSettings(payload) {
  try {
    const res = await fetch('/api/me/settings', {
      method: 'PATCH',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, user: null, error: data.error || 'সেভ হয়নি, আবার চেষ্টা করুন।' };
    }
    return { ok: true, user: data.user || null, error: '' };
  } catch {
    return { ok: false, user: null, error: 'সেভ হয়নি, আবার চেষ্টা করুন।' };
  }
}

// Save state + feedback for one form. save() resolves to the updated
// user on success (so the caller can refresh masked-secret flags and
// clear secret inputs) or null on failure.
export function useSettingsSave() {
  const [okMsg, setOkMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [saving, setSaving] = useState(false);

  async function save(payload, successMsg = 'সেভ হয়েছে।') {
    setSaving(true);
    setOkMsg('');
    setErrMsg('');
    const result = await patchSettings(payload);
    setSaving(false);
    if (!result.ok) {
      setErrMsg(result.error);
      return null;
    }
    setOkMsg(successMsg);
    return result.user;
  }

  function clearMessages() {
    setOkMsg('');
    setErrMsg('');
  }

  return { okMsg, errMsg, saving, save, clearMessages };
}

export function SaveFeedback({ okMsg, errMsg }) {
  return (
    <>
      {okMsg ? <p className="save-ok">{okMsg}</p> : null}
      {errMsg ? <p className="form-error">{errMsg}</p> : null}
    </>
  );
}

export function SettingsLoadError({ message, onRetry }) {
  return (
    <div className="admin-notice">
      <p className="form-error">{message}</p>
      <button type="button" className="dash-btn alt" onClick={onRetry}>
        আবার চেষ্টা করুন
      </button>
    </div>
  );
}

// Placeholder for a masked secret input: shows that a value is already
// saved (and that leaving the field empty keeps it), without ever
// revealing the value itself.
export function secretPlaceholder(isSet, fallback = '') {
  return isSet ? '•••••• সেট করা আছে — বদলাতে নতুন মান লিখুন' : fallback;
}

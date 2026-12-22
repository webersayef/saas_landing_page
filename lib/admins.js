// Multi-admin system for the Super Admin area (Phase 8) — pure-ish
// logic over lib/store.js, with NO next/* imports so route handlers
// stay thin wrappers and this file is unit-testable (same pattern as
// lib/auth-flow.js).
//
// Model:
//  • The MASTER login (env SUPER_ADMIN_PASSWORD, unchanged) always has
//    every permission and is the default holder of the `admins`
//    permission (team management). No role preset includes `admins` —
//    it can only be granted explicitly, per admin, by the master.
//  • Named admins log in with their own email + password (scrypt hash,
//    lib/passwords.js — same scheme as tenant users). Their session
//    token carries only their admin id; permissions are re-read from
//    the admin record on every request (lib/auth-server.js), so
//    disabling an admin or trimming their permissions takes effect
//    immediately, even for an already-issued cookie.
//  • Failed admin logins throttle exactly like tenant logins
//    (lib/auth-flow.js): 5 consecutive fails → 10-minute lock, state
//    on the admin record so both store backends behave identically.
import {
  createAdmin, getAdminByEmail, getAdminById, updateAdmin,
  listAdmins, deleteAdmin, logAdminActivity,
} from './store.js';
import { hashPassword, verifyPassword } from './passwords.js';
import { checkSuperPassword } from './auth.js';
import { EMAIL_RE, MIN_PASSWORD_LEN, MAX_FAILED_LOGINS, LOCK_MS } from './auth-flow.js';

/* ---------------- permissions & roles ---------------- */

// Permission keys → Bangla labels (also the /super checkbox labels).
export const PERMISSION_LABELS = {
  overview: 'ওভারভিউ (পরিসংখ্যান দেখা)',
  usersView: 'ইউজার তালিকা দেখা',
  users: 'ইউজার ম্যানেজমেন্ট (মেয়াদ বাড়ানো / সাসপেন্ড)',
  deposits: 'ডিপোজিট অনুমোদন / বাতিল',
  pricing: 'প্রাইসিং বদলানো',
  settings: 'সিস্টেম সেটিংস (ঘোষণা, রেজিস্ট্রেশন সুইচ)',
  domains: 'কাস্টম ডোমেইন তালিকা দেখা',
  billing: 'বিলিং রান করা',
  admins: 'অ্যাডমিন টিম ম্যানেজমেন্ট',
};
export const PERMISSION_KEYS = Object.keys(PERMISSION_LABELS);
// What the master session holds — everything, always.
export const ALL_PERMISSIONS = [...PERMISSION_KEYS];

// Role presets. NOTE: no preset includes `admins` — team management
// stays master-only unless the master explicitly ticks that single
// permission for one trusted admin (documented in CHANGED-FILES.md).
export const ROLE_PRESETS = {
  full: {
    label: 'পূর্ণ অ্যাডমিন',
    permissions: ['overview', 'usersView', 'users', 'deposits', 'pricing', 'settings', 'domains', 'billing'],
  },
  support: {
    // View-only-ish, defined precisely: sees the overview stats, the
    // user list (READ-ONLY — extend/suspend need the separate `users`
    // permission, which support does NOT have) and the custom-domain
    // list. No money, pricing, settings or billing access.
    label: 'সাপোর্ট',
    permissions: ['overview', 'usersView', 'domains'],
  },
  accountant: {
    label: 'হিসাবরক্ষক',
    permissions: ['overview', 'deposits', 'billing'],
  },
  custom: { label: 'কাস্টম', permissions: [] },
};
export const ROLE_KEYS = Object.keys(ROLE_PRESETS);
export const roleLabel = (role) => ROLE_PRESETS[role]?.label || role || '';

export function sanitizePermissions(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter((p) => PERMISSION_KEYS.includes(p)))];
}
// Resolve the permission set for a create/update call: an explicit
// list wins; otherwise the role preset applies.
export function resolvePermissions(role, explicit) {
  if (Array.isArray(explicit)) return sanitizePermissions(explicit);
  return [...(ROLE_PRESETS[role]?.permissions || [])];
}
export const hasPermission = (session, perm) =>
  !!session && Array.isArray(session.permissions) && session.permissions.includes(perm);

/* ---------------- action → permission map ---------------- */
// Single source of truth for /api/super/action enforcement (the route
// uses it, the tests exercise it). Data-route section gating lives in
// app/api/super/data/route.js using the same keys.
export const ACTION_PERMISSIONS = {
  approveDeposit: 'deposits',
  rejectDeposit: 'deposits',
  extendUser: 'users',
  setSuspended: 'users',
  setPaidThrough: 'users',
  runBilling: 'billing',
  savePricing: 'pricing',
  savePackages: 'pricing',
  savePaymentNumbers: 'pricing',
  approvePlanPayment: 'deposits',
  rejectPlanPayment: 'deposits',
  saveSettings: 'settings',
  saveDemoTemplates: 'settings',
  clearDemoOrders: 'settings',
  createAdmin: 'admins',
  updateAdmin: 'admins',
  setAdminStatus: 'admins',
  resetAdminPassword: 'admins',
  deleteAdmin: 'admins',
};
export const permissionForAction = (action) => ACTION_PERMISSIONS[action] || null;

/* ---------------- public shape ---------------- */

// Never leak the password hash (or throttle internals) to the client.
export function publicAdmin(a) {
  if (!a) return null;
  const { passwordHash, failedLogins, lockUntil, ...rest } = a;
  return rest;
}

/* ---------------- login ---------------- */

const GENERIC_LOGIN_ERROR = 'ইমেইল বা পাসওয়ার্ড ভুল।';

// Super-area login. Two shapes:
//   { password }          → master login (env SUPER_ADMIN_PASSWORD)
//   { email, password }   → named-admin login
// Returns { status, body, session? } — on success `session` describes
// who logged in ({kind:'master'} | {kind:'admin', admin}) and the
// route turns it into the right cookie token.
export async function superLogin({ email, password } = {}) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) {
    if (!checkSuperPassword(password || '')) {
      return { status: 401, body: { error: 'পাসওয়ার্ড ভুল।' } };
    }
    return { status: 200, body: { ok: true }, session: { kind: 'master' } };
  }
  const admin = await getAdminByEmail(cleanEmail);
  // Unknown email and disabled accounts share the generic error (no
  // probing which admin emails exist / are disabled).
  if (!admin || admin.status === 'disabled') {
    return { status: 401, body: { error: GENERIC_LOGIN_ERROR } };
  }
  const now = Date.now();
  if (admin.lockUntil && new Date(admin.lockUntil).getTime() > now) {
    return {
      status: 403,
      body: { error: 'অনেকবার ভুল পাসওয়ার্ড দেওয়া হয়েছে — নিরাপত্তার জন্য অ্যাকাউন্টটি ১০ মিনিটের জন্য লক করা হয়েছে। পরে আবার চেষ্টা করুন।', locked: true },
    };
  }
  if (!verifyPassword(password || '', admin.passwordHash)) {
    const fails = (admin.failedLogins || 0) + 1;
    if (fails >= MAX_FAILED_LOGINS) {
      await updateAdmin(admin.id, { failedLogins: 0, lockUntil: new Date(now + LOCK_MS).toISOString() });
    } else {
      await updateAdmin(admin.id, { failedLogins: fails });
    }
    return { status: 401, body: { error: GENERIC_LOGIN_ERROR } };
  }
  await updateAdmin(admin.id, {
    failedLogins: 0, lockUntil: null, lastLoginAt: new Date(now).toISOString(),
  });
  const fresh = await getAdminById(admin.id);
  return { status: 200, body: { ok: true }, session: { kind: 'admin', admin: fresh || admin } };
}

/* ---------------- admin management (master / `admins` holders) ------ */

// Returns { status, body, admin? }.
export async function createAdminAccount({ name, email, password, role, permissions } = {}) {
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanRole = ROLE_KEYS.includes(role) ? role : 'custom';
  if (!cleanName || !cleanEmail || !password) {
    return { status: 400, body: { error: 'সব ঘর পূরণ করুন — নাম, ইমেইল ও পাসওয়ার্ড লাগবে।' } };
  }
  if (!EMAIL_RE.test(cleanEmail)) {
    return { status: 400, body: { error: 'সঠিক ইমেইল ঠিকানা দিন।' } };
  }
  if (String(password).length < MIN_PASSWORD_LEN) {
    return { status: 400, body: { error: `পাসওয়ার্ড কমপক্ষে ${MIN_PASSWORD_LEN} অক্ষরের হতে হবে।` } };
  }
  if (await getAdminByEmail(cleanEmail)) {
    return { status: 409, body: { error: 'এই ইমেইল দিয়ে আগেই একজন অ্যাডমিন আছেন।' } };
  }
  const admin = await createAdmin({
    name: cleanName, email: cleanEmail,
    passwordHash: hashPassword(password),
    role: cleanRole,
    permissions: resolvePermissions(cleanRole, permissions),
  });
  return { status: 200, body: { ok: true }, admin };
}

// Patch name / role / permissions. A role change WITHOUT an explicit
// permissions list re-applies that role's preset (the UI sends the
// checkbox state explicitly, so this is the API-only convenience).
export async function updateAdminAccount(id, { name, role, permissions } = {}) {
  const admin = await getAdminById(id);
  if (!admin) return { status: 404, body: { error: 'অ্যাডমিন পাওয়া যায়নি।' } };
  const patch = {};
  if (name !== undefined) {
    const clean = String(name || '').trim();
    if (!clean) return { status: 400, body: { error: 'নাম খালি রাখা যাবে না।' } };
    patch.name = clean;
  }
  if (role !== undefined) {
    if (!ROLE_KEYS.includes(role)) return { status: 400, body: { error: 'অজানা রোল।' } };
    patch.role = role;
    if (permissions === undefined) patch.permissions = [...(ROLE_PRESETS[role]?.permissions || [])];
  }
  if (permissions !== undefined) patch.permissions = sanitizePermissions(permissions);
  const updated = await updateAdmin(id, patch);
  return { status: 200, body: { ok: true }, admin: updated };
}

export async function setAdminStatus(id, disabled) {
  const admin = await getAdminById(id);
  if (!admin) return { status: 404, body: { error: 'অ্যাডমিন পাওয়া যায়নি।' } };
  const updated = await updateAdmin(id, { status: disabled ? 'disabled' : 'active' });
  return { status: 200, body: { ok: true }, admin: updated };
}

export async function resetAdminPassword(id, password) {
  const admin = await getAdminById(id);
  if (!admin) return { status: 404, body: { error: 'অ্যাডমিন পাওয়া যায়নি।' } };
  if (!password || String(password).length < MIN_PASSWORD_LEN) {
    return { status: 400, body: { error: `পাসওয়ার্ড কমপক্ষে ${MIN_PASSWORD_LEN} অক্ষরের হতে হবে।` } };
  }
  // A reset also clears any throttle lock — the master vouches for them.
  await updateAdmin(id, { passwordHash: hashPassword(password), failedLogins: 0, lockUntil: null });
  return { status: 200, body: { ok: true } };
}

export async function removeAdmin(id) {
  const admin = await getAdminById(id);
  if (!admin) return { status: 404, body: { error: 'অ্যাডমিন পাওয়া যায়নি।' } };
  await deleteAdmin(id);
  return { status: 200, body: { ok: true }, admin };
}

export { listAdmins };

/* ---------------- activity log ---------------- */

// Best-effort: an audit write must NEVER fail the action it records
// (e.g. the saas_admin_activity table not created yet on an old
// Supabase database). Errors are swallowed here, nowhere else.
export async function recordActivity(session, action, detail = '') {
  try {
    await logAdminActivity({
      actorKind: session?.kind === 'master' ? 'master' : 'admin',
      actorId: session?.kind === 'admin' ? session.adminId || null : null,
      actorName: session?.name || (session?.kind === 'master' ? 'মাস্টার অ্যাডমিন' : ''),
      action, detail: String(detail || '').slice(0, 500),
    });
  } catch { /* audit is best-effort by design */ }
}

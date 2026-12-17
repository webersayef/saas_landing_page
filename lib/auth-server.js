// Server-side session helpers (next/headers) — kept apart from the pure
// token functions in lib/auth.js so those stay unit-testable.
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  TENANT_COOKIE, SUPER_COOKIE, parseTenantToken, parseSuperSession,
} from './auth.js';
import { getUserById, getAdminById } from './store.js';
import { ALL_PERMISSIONS } from './admins.js';

export async function getTenantUser() {
  const jar = await cookies();
  const data = parseTenantToken(jar.get(TENANT_COOKIE)?.value);
  if (!data) return null;
  return await getUserById(data.uid);
}

export async function requireTenantUser() {
  const user = await getTenantUser();
  if (!user) redirect('/login');
  return user;
}

// Phase 8: WHO is in the super area. Master token (uid 'super') →
// { kind:'master', name, permissions: ALL }. Admin token
// (uid 'admin:<id>') → the admin record is re-read EVERY request, so
// a disabled admin (or one whose permissions were trimmed) loses
// access immediately, even with an already-issued cookie.
export async function getSuperSession() {
  const jar = await cookies();
  const data = parseSuperSession(jar.get(SUPER_COOKIE)?.value);
  if (!data) return null;
  if (data.uid === 'super') {
    return { kind: 'master', adminId: null, name: 'মাস্টার অ্যাডমিন', email: '', permissions: [...ALL_PERMISSIONS] };
  }
  const admin = await getAdminById(data.uid.slice('admin:'.length));
  if (!admin || admin.status === 'disabled') return null;
  return {
    kind: 'admin', adminId: admin.id, name: admin.name, email: admin.email,
    role: admin.role, permissions: [...(admin.permissions || [])],
  };
}

export async function isSuperAuthed() {
  return !!(await getSuperSession());
}

export async function requireSuper() {
  if (!(await isSuperAuthed())) redirect('/super/login');
}

// Courier credential keys on the user record — masked in every API
// response (Phase 6A, following the demo's "…Set" pattern): clients
// only learn WHETHER each is set (courierSet), never the value. The
// settings PATCH treats an empty submitted credential as "keep the
// existing one".
export const COURIER_CREDENTIAL_KEYS = [
  'steadfastApiKey', 'steadfastSecret', 'pathaoClientId', 'pathaoSecret',
  'redxToken', 'carrybeeClientId', 'carrybeeClientSecret',
  'carrybeeClientContext', 'paperflyPassword', 'paperflyKey',
];

// Public view of a user (never leak the password hash or verify code).
export function publicUser(u) {
  if (!u) return null;
  const { passwordHash, verifyCodeHash, ...rest } = u;
  if (rest.courier && typeof rest.courier === 'object') {
    const courier = { ...rest.courier };
    const courierSet = {};
    for (const k of COURIER_CREDENTIAL_KEYS) {
      courierSet[k] = !!courier[k];
      courier[k] = '';
    }
    rest.courier = courier;
    rest.courierSet = courierSet;
  }
  // Phase 6B: the tenant's Telegram bot token lives inside
  // modules.incomplete — mask it the same way (modules is a shared
  // reference on the user object, so clone before touching it) and
  // expose only whether it is set.
  if (rest.modules && typeof rest.modules === 'object' &&
      rest.modules.incomplete && typeof rest.modules.incomplete === 'object') {
    const incomplete = { ...rest.modules.incomplete };
    rest.incompleteTelegramTokenSet = !!incomplete.telegramBotToken;
    incomplete.telegramBotToken = '';
    rest.modules = { ...rest.modules, incomplete };
  } else {
    rest.incompleteTelegramTokenSet = false;
  }
  // Phase 22: the Facebook CAPI access token lives inside
  // modules.marketing — mask it the same way, expose only whether
  // it is set. Clone modules first (shared reference).
  if (rest.modules && typeof rest.modules === 'object' &&
      rest.modules.marketing && typeof rest.modules.marketing === 'object') {
    const marketing = { ...rest.modules.marketing };
    rest.marketingTokenSet = !!marketing.fbAccessToken;
    marketing.fbAccessToken = '';
    rest.tiktokTokenSet = !!marketing.tiktokAccessToken;
    marketing.tiktokAccessToken = '';
    rest.modules = { ...rest.modules, marketing };
  } else {
    rest.marketingTokenSet = false;
    rest.tiktokTokenSet = false;
  }
  return rest;
}

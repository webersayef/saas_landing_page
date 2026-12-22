// Super-admin actions: deposit approve/reject, user extend/suspend,
// set paidThrough (expiry simulation for tests), run billing now,
// pricing + site settings saves (Phase 5), admin team management
// (Phase 8).
//
// Phase 8 enforcement: EVERY action needs a session (master or named
// admin) AND the permission mapped in lib/admins.js
// ACTION_PERMISSIONS — checked here on the server, never just hidden
// in the UI. Successful actions are written to the activity log
// (best-effort — lib/admins.js recordActivity never throws).
import { NextResponse } from 'next/server';
import { getSuperSession } from '@/lib/auth-server';
import {
  setDepositStatus, approveDeposit, updateUser, getUserById, getAdminById,
} from '@/lib/store';
import { runBillingCycle } from '@/lib/billing';
import { savePricing, saveSiteSettings, saveDemoTemplates, clearDemoOrders, savePackages, savePaymentNumbers } from '@/lib/settings';
import { approvePlanPayment, rejectPlanPayment } from '@/lib/subscription';
import {
  permissionForAction, hasPermission, recordActivity,
  createAdminAccount, updateAdminAccount, setAdminStatus,
  resetAdminPassword, removeAdmin, roleLabel,
} from '@/lib/admins';

const err = (m, s = 400) => NextResponse.json({ error: m }, { status: s });

export async function POST(req) {
  const session = await getSuperSession();
  if (!session) return err('unauthorized', 401);
  const body = await req.json().catch(() => ({}));
  const perm = permissionForAction(body.action);
  if (!perm) return err('অজানা অ্যাকশন।');
  if (!hasPermission(session, perm)) {
    return err('আপনার এই কাজ করার অনুমতি নেই।', 403);
  }

  if (body.action === 'approveDeposit') {
    const dep = await approveDeposit(body.id);
    if (!dep) return err('ডিপোজিট পাওয়া যায়নি বা আগেই প্রসেস হয়েছে।', 404);
    const u = await getUserById(dep.userId);
    await recordActivity(session, 'approveDeposit', `ডিপোজিট অনুমোদন — ${u?.email || ''} ৳${dep.amount} (${dep.method} ${dep.trxId})`);
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'rejectDeposit') {
    const dep = await setDepositStatus(body.id, 'rejected');
    if (!dep) return err('ডিপোজিট পাওয়া যায়নি।', 404);
    const u = await getUserById(dep.userId);
    await recordActivity(session, 'rejectDeposit', `ডিপোজিট বাতিল — ${u?.email || ''} ৳${dep.amount} (${dep.method} ${dep.trxId})`);
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'extendUser') {
    const u = await getUserById(body.userId);
    if (!u) return err('ইউজার পাওয়া যায়নি।', 404);
    const base = Math.max(Date.now(), new Date(u.paidThrough).getTime());
    await updateUser(u.id, { paidThrough: new Date(base + 30 * 86400000).toISOString() });
    await recordActivity(session, 'extendUser', `ইউজারের মেয়াদ +৩০ দিন — ${u.email}`);
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'setSuspended') {
    const u = await updateUser(body.userId, { suspended: !!body.suspended });
    if (!u) return err('ইউজার পাওয়া যায়নি।', 404);
    await recordActivity(session, 'setSuspended', body.suspended ? `ইউজার সাসপেন্ড — ${u.email}` : `ইউজার আবার চালু — ${u.email}`);
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'setPaidThrough') {
    // Test helper: simulate expiry by moving paidThrough into the past.
    const when = new Date(body.paidThrough);
    if (isNaN(when)) return err('তারিখ ঠিক নেই।');
    const u = await updateUser(body.userId, { paidThrough: when.toISOString(), billingWarnFor: null, billingFailFor: null });
    if (!u) return err('ইউজার পাওয়া যায়নি।', 404);
    await recordActivity(session, 'setPaidThrough', `ইউজারের মেয়াদ বদল (টেস্ট) — ${u.email} → ${when.toISOString().slice(0, 10)}`);
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'runBilling') {
    const summary = await runBillingCycle(null, new Date());
    await recordActivity(session, 'runBilling', `বিলিং রান — কাটা হয়েছে ${summary?.deducted?.length || 0} জনের, ব্যালেন্স কম ${summary?.insufficient?.length || 0} জনের`);
    return NextResponse.json({ ok: true, summary });
  }
  if (body.action === 'savePricing') {
    // New prices apply to future billing + all price displays; charges
    // already in the ledger are never rewritten.
    try {
      const r = await savePricing(body.pricing || {});
      if (!r.ok) return err(r.error);
      await recordActivity(session, 'savePricing', `প্রাইসিং আপডেট — ১ পেজ ৳${r.pricing.tiers[1]}, ২ পেজ ৳${r.pricing.tiers[2]}, ৩ পেজ ৳${r.pricing.tiers[3]}, ৪ পেজ ৳${r.pricing.tiers[4]}, আনলিমিটেড ৳${r.pricing.unlimitedPrice}`);
      return NextResponse.json({ ok: true, pricing: r.pricing });
    } catch {
      // Write failures (e.g. saas_settings table missing) must reach the
      // /super UI as a readable JSON error, not a non-JSON 500 crash.
      return err('সেভ করা যায়নি — ডাটাবেসে সমস্যা হয়েছে। (saas_settings টেবিল তৈরি আছে কিনা যাচাই করুন।)', 500);
    }
  }
  if (body.action === 'savePackages') {
    try {
      const r = await savePackages(body.packages);
      if (!r.ok) return err(r.error);
      await recordActivity(session, 'savePackages', `প্যাকেজ আপডেট — ${r.packages.length}টি বক্স`);
      return NextResponse.json({ ok: true, packages: r.packages });
    } catch { return err('সেভ করা যায়নি — ডাটাবেসে সমস্যা হয়েছে।', 500); }
  }
  if (body.action === 'savePaymentNumbers') {
    try {
      const r = await savePaymentNumbers(body.paymentNumbers || {});
      if (!r.ok) return err(r.error);
      await recordActivity(session, 'savePaymentNumbers', 'পেমেন্ট নম্বর আপডেট');
      return NextResponse.json({ ok: true, paymentNumbers: r.paymentNumbers });
    } catch { return err('সেভ করা যায়নি — ডাটাবেসে সমস্যা হয়েছে।', 500); }
  }
  if (body.action === 'approvePlanPayment') {
    const pay = await approvePlanPayment(body.id);
    if (!pay) return err('পেমেন্ট পাওয়া যায়নি বা আগেই প্রসেস হয়েছে।', 404);
    await recordActivity(session, 'approvePlanPayment', `প্যাকেজ পেমেন্ট অনুমোদন — ${pay.userEmail} ${pay.packageName} ৳${pay.price} (${pay.method} ${pay.trxId})`);
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'rejectPlanPayment') {
    const pay = await rejectPlanPayment(body.id);
    if (!pay) return err('পেমেন্ট পাওয়া যায়নি বা আগেই প্রসেস হয়েছে।', 404);
    await recordActivity(session, 'rejectPlanPayment', `প্যাকেজ পেমেন্ট বাতিল — ${pay.userEmail} ${pay.packageName} (${pay.method} ${pay.trxId})`);
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'saveSettings') {
    try {
      await saveSiteSettings(body.settings || {});
      await recordActivity(session, 'saveSettings', 'সিস্টেম সেটিংস আপডেট');
      return NextResponse.json({ ok: true });
    } catch {
      return err('সেভ করা যায়নি — ডাটাবেসে সমস্যা হয়েছে। (saas_settings টেবিল তৈরি আছে কিনা যাচাই করুন।)', 500);
    }
  }

  if (body.action === 'saveDemoTemplates') {
    try {
      const r = await saveDemoTemplates(body.demoTemplates);
      if (!r.ok) return err(r.error);
      await recordActivity(session, 'saveDemoTemplates', `ডেমো টেমপ্লেট আপডেট — ${r.demoTemplates.length}টি কার্ড`);
      return NextResponse.json({ ok: true, demoTemplates: r.demoTemplates });
    } catch {
      return err('সেভ করা যায়নি — ডাটাবেসে সমস্যা হয়েছে।', 500);
    }
  }
  if (body.action === 'clearDemoOrders') {
    await clearDemoOrders();
    await recordActivity(session, 'clearDemoOrders', 'ডেমো অর্ডার মুছে ফেলা হয়েছে');
    return NextResponse.json({ ok: true });
  }

  /* -------- Phase 8: admin team management (`admins` permission) -- */
  if (body.action === 'createAdmin') {
    const r = await createAdminAccount(body);
    if (r.status !== 200) return err(r.body.error, r.status);
    await recordActivity(session, 'createAdmin', `নতুন অ্যাডমিন — ${r.admin.name} (${r.admin.email}), রোল: ${roleLabel(r.admin.role)}`);
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'updateAdmin') {
    const r = await updateAdminAccount(body.adminId, body);
    if (r.status !== 200) return err(r.body.error, r.status);
    await recordActivity(session, 'updateAdmin', `অ্যাডমিন আপডেট — ${r.admin.email} (রোল: ${roleLabel(r.admin.role)})`);
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'setAdminStatus') {
    const r = await setAdminStatus(body.adminId, !!body.disabled);
    if (r.status !== 200) return err(r.body.error, r.status);
    await recordActivity(session, 'setAdminStatus', body.disabled ? `অ্যাডমিন নিষ্ক্রিয় — ${r.admin.email}` : `অ্যাডমিন সক্রিয় — ${r.admin.email}`);
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'resetAdminPassword') {
    const r = await resetAdminPassword(body.adminId, body.password);
    if (r.status !== 200) return err(r.body.error, r.status);
    const u = await getAdminById(body.adminId).catch(() => null);
    await recordActivity(session, 'resetAdminPassword', `অ্যাডমিন পাসওয়ার্ড রিসেট — ${u?.email || ''}`);
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'deleteAdmin') {
    const r = await removeAdmin(body.adminId);
    if (r.status !== 200) return err(r.body.error, r.status);
    await recordActivity(session, 'deleteAdmin', `অ্যাডমিন মুছে ফেলা — ${r.admin.name} (${r.admin.email})`);
    return NextResponse.json({ ok: true });
  }
  return err('অজানা অ্যাকশন।');
}

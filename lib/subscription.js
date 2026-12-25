// Phase 42 — subscription activation + counted-order marking.
// Server-only (store/settings). Manual payment flow:
//   user picks package → sends bKash/Nagad/Rocket → submits TrxID
//   (settings.planPayments, pending) → Super Admin approves →
//   plan snapshot lands on user.modules.subscription, paidThrough
//   extends 30 days, wallet ledger records credit+debit (net zero,
//   full audit trail). Reject just marks the record.
import {
  getUserById, updateUser, creditWallet, debitWallet, newId,
  listPagesByUser, listOrdersByUser,
} from './store.js';
import {
  getSettings, addPlanPayment, transitionPlanPayment,
} from './settings.js';
import {
  findPackage, packageSnapshot, effectivePlan, orderUsage,
  PAYMENT_METHODS, statusCounts,
} from './packages.js';

const DAY = 86400000;

export async function submitPlanPayment(user, { packageId, method, trxId }) {
  const settings = await getSettings();
  const p = findPackage(settings.packages, String(packageId || ''));
  if (!p) return { ok: false, error: 'প্যাকেজ পাওয়া যায়নি।' };
  if (!PAYMENT_METHODS.includes(method)) {
    return { ok: false, error: 'পেমেন্ট মাধ্যম বেছে নিন (বিকাশ/নগদ/রকেট)।' };
  }
  if (!settings.paymentNumbers[method]) {
    return { ok: false, error: 'এই মাধ্যমে আপাতত পেমেন্ট নেওয়া হচ্ছে না — অন্য মাধ্যম বেছে নিন।' };
  }
  const trx = String(trxId || '').trim().toUpperCase().slice(0, 40);
  if (trx.length < 6) return { ok: false, error: 'সঠিক TrxID দিন।' };
  const payment = {
    id: newId(), userId: user.id, userEmail: user.email,
    packageId: p.id, packageName: p.name, pages: p.pages,
    orderLimit: p.orderLimit, price: p.price,
    method, trxId: trx, status: 'pending',
    createdAt: new Date().toISOString(),
  };
  await addPlanPayment(payment);
  return { ok: true, payment };
}

export async function approvePlanPayment(id) {
  const payment = await transitionPlanPayment(id, 'approved');
  if (!payment) return null;
  const user = await getUserById(payment.userId);
  if (!user) return payment;
  const snapshot = packageSnapshot({
    id: payment.packageId, name: payment.packageName,
    pages: payment.pages, orderLimit: payment.orderLimit,
    price: payment.price,
  }, 'manual');
  // Renewal keeps remaining paid days; a first purchase starts today
  // (an old trial paidThrough must not gift extra free days).
  const base = user.modules?.subscription
    ? Math.max(Date.now(), new Date(user.paidThrough || 0).getTime() || 0)
    : Date.now();
  await updateUser(user.id, {
    modules: { ...(user.modules || {}), subscription: snapshot },
    paidThrough: new Date(base + 30 * DAY).toISOString(),
    billingWarnFor: null, billingFailFor: null,
  });
  // Ledger audit: manual money in, subscription charge out (net 0).
  await creditWallet(user.id, payment.price, 'deposit',
    `${payment.method} প্যাকেজ পেমেন্ট (${payment.trxId})`, null).catch(() => {});
  await debitWallet(user.id, payment.price, 'subscription',
    `প্যাকেজ: ${payment.packageName}`, null).catch(() => {});
  return payment;
}

export async function rejectPlanPayment(id) {
  return transitionPlanPayment(id, 'rejected');
}

// Mark an order counted (once, irreversible). Called on first
// Shipped/Delivered/Completed and on successful courier send.
export async function markOrderCounted(userId, orderId) {
  if (!userId || !orderId) return false;
  const user = await getUserById(userId).catch(() => null);
  if (!user) return false;
  const counted = { ...(user.modules?.countedOrders || {}) };
  if (counted[orderId]) return false;
  const cutoff = Date.now() - 90 * DAY;
  for (const [k, v] of Object.entries(counted)) {
    if (new Date(v).getTime() < cutoff) delete counted[k];
  }
  counted[orderId] = new Date().toISOString();
  await updateUser(userId, {
    modules: { ...(user.modules || {}), countedOrders: counted },
  });
  return true;
}

export async function maybeMarkCountedForStatus(userId, order) {
  if (order && statusCounts(order.status)) {
    return markOrderCounted(userId, order.id).catch(() => false);
  }
  return false;
}

// Everything billing/dashboard need about a user's plan in one call.
export async function planStateFor(user, now = new Date()) {
  const [settings, pages, orders] = await Promise.all([
    getSettings(), listPagesByUser(user.id), listOrdersByUser(user.id),
  ]);
  const plan = effectivePlan(user, settings.packages, pages.length, now);
  return {
    plan,
    pageCount: pages.length,
    usage: orderUsage(user, orders, plan, now),
    packages: settings.packages,
    paymentNumbers: settings.paymentNumbers,
  };
}

/* ---- Phase 45: PipraPay auto payment (env-gated) ---- */
import {
  piprapayConfig, createPipraPayCheckout, verifyPipraPay, paymentDecision,
} from './piprapay.js';
import { patchPlanPayment, listPlanPayments } from './settings.js';

// Start an auto checkout for a package or a wallet deposit. Creates
// the pending record first (metadata carries its id), then redirects.
export async function startPipraPayPayment(user, { type, packageId, amount, origin }) {
  const cfg = piprapayConfig();
  if (!cfg.enabled) return { ok: false, error: 'অটো পেমেন্ট এখনো চালু হয়নি।' };
  let record;
  if (type === 'deposit') {
    const amt = Math.round(Number(amount) || 0);
    if (amt < 10 || amt > 100000) return { ok: false, error: 'পরিমাণ ৳১০–৳১,০০,০০০ এর মধ্যে দিন।' };
    record = {
      id: newId(), userId: user.id, userEmail: user.email, type: 'deposit',
      amount: amt, price: amt, method: 'PipraPay', trxId: '',
      status: 'pending', createdAt: new Date().toISOString(),
    };
  } else {
    const settings = await getSettings();
    const p = findPackage(settings.packages, String(packageId || ''));
    if (!p) return { ok: false, error: 'প্যাকেজ পাওয়া যায়নি।' };
    record = {
      id: newId(), userId: user.id, userEmail: user.email, type: 'package',
      packageId: p.id, packageName: p.name, pages: p.pages,
      orderLimit: p.orderLimit, price: p.price, amount: p.price,
      method: 'PipraPay', trxId: '', status: 'pending',
      createdAt: new Date().toISOString(),
    };
  }
  await addPlanPayment(record);
  const { ppId, ppUrl } = await createPipraPayCheckout(cfg, {
    user, amount: record.price, origin,
    metadata: { paymentId: record.id, type: record.type, userId: user.id },
  });
  await patchPlanPayment(record.id, { ppId });
  return { ok: true, url: ppUrl, paymentId: record.id };
}

// Webhook/return both land here: re-verify with PipraPay, then credit
// exactly once (transitionPlanPayment claims pending atomically-ish).
export async function processPipraPayPayment(ppId) {
  const cfg = piprapayConfig();
  if (!cfg.enabled || !ppId) return { ok: false, reason: 'disabled' };
  const verified = await verifyPipraPay(cfg, ppId);
  const record = (await listPlanPayments())
    .find((x) => x.ppId === String(ppId)
      || x.id === verified.metadata?.paymentId);
  if (!record) return { ok: false, reason: 'not-found' };
  const decision = paymentDecision(record, verified);
  if (decision !== 'credit') return { ok: decision === 'already', reason: decision, record };
  if (record.type === 'deposit') {
    const claimed = await transitionPlanPayment(record.id, 'approved',
      { trxId: verified.trxId || record.trxId, method: verified.method || 'PipraPay' });
    if (!claimed) return { ok: true, reason: 'already', record };
    await creditWallet(record.userId, record.amount, 'deposit',
      `PipraPay ডিপোজিট (${verified.trxId || ppId})`, record.id);
    return { ok: true, reason: 'credited', record: claimed };
  }
  const approved = await approvePlanPayment(record.id);
  if (approved) {
    await patchPlanPayment(record.id, {}).catch(() => {});
  }
  return { ok: !!approved, reason: approved ? 'credited' : 'already', record: approved || record };
}

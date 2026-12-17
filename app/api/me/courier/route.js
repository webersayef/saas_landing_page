// Tenant courier send — POST { id, provider } sends ONE of the
// signed-in tenant's own orders with the TENANT's own courier
// credentials and writes the consignment info back onto the order.
// Tenant isolation: the order is loaded scoped by the session user,
// and lib/courier only ever receives this user's credentials.
import { NextResponse } from 'next/server';
import { getTenantUser } from '@/lib/auth-server';
import { getOrderByIdForUser } from '@/lib/store';
import { sendOrderToCourier, defaultCourierProvider } from '@/lib/courier';

const J = (data, init) => NextResponse.json(data, {
  ...init,
  headers: { 'Cache-Control': 'no-store', ...((init && init.headers) || {}) },
});
const err = (msg, status = 400) => J({ error: msg }, { status });

export async function POST(req) {
  const user = await getTenantUser();
  if (!user) return err('লগইন করুন।', 401);
  const body = await req.json().catch(() => ({}));
  const order = body.id ? await getOrderByIdForUser(String(body.id), user.id) : null;
  if (!order) return err('অর্ডার পাওয়া যায়নি।', 404);
  if (order.courierStatus === 'sent') {
    return J({
      ok: false, skipped: true,
      error: `ইতিমধ্যে কুরিয়ারে পাঠানো হয়েছে (${order.courierProvider}: ${order.courierConsignmentId})।`,
      order,
    });
  }
  const provider = ['pathao', 'steadfast', 'redx', 'carrybee', 'paperfly'].includes(body.provider)
    ? body.provider
    : defaultCourierProvider(user.courier);
  const result = await sendOrderToCourier(order, provider, user.courier || {});
  const fresh = await getOrderByIdForUser(order.id, user.id);
  return J({ ok: result.ok, result, order: fresh });
}

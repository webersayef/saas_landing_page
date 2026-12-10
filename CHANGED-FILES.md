# বদলানো ফাইলের তালিকা — GitHub রিপোতে আবার আপলোডের জন্য

রিপো: `webersayef/saas_landing_page` — শুধু নিচের ফাইলগুলো আগের (Phase 1) ভার্সন
থেকে বদলেছে। GitHub ওয়েব আপলোডে ফোল্ডার ধরে আপলোড করলে পাথ নিজে থেকেই ঠিক থাকবে;
`lib` ফোল্ডারের ফাইল `lib`-এ, `app/...` ফাইল নিজ নিজ সাবফোল্ডারে আপলোড করুন,
তারপর Commit → Vercel নিজে থেকে রিডিপ্লয় করবে।

## Phase 2 — Supabase ব্যাকএন্ড সোয়াপ

### বদলেছে
- `lib/store.js` — async API + Supabase (PostgREST) ব্যাকএন্ড, JSON ফলব্যাকসহ
- `lib/billing.js` — সব store কল await; বিলিং সাইকেল async
- `lib/mailer.js` — queueEmail/markEmailSent await
- `lib/auth-server.js` — getUserById await
- `lib/templates.js` — uniqueSlug এখন async (store-এর async slug চেকের জন্য)
- `app/api/auth/login/route.js`
- `app/api/auth/register/route.js`
- `app/api/me/[resource]/route.js`
- `app/api/super/data/route.js`
- `app/api/super/action/route.js`
- `app/api/cron/billing/route.js`
- `app/api/public/order/route.js`
- `app/dashboard/page.js`
- `app/dashboard/layout.js`
- `app/s/[slug]/page.js`
- `scripts/seed-demo.mjs` — async API (দুই ব্যাকএন্ডেই চলে)
- `tests/saas.test.mjs` — async API অনুযায়ী আপডেট (৯ টেস্ট)
- `README.md`
- `.env.example` — Supabase env-এর মন্তব্য আপডেট

### নতুন
- `tests/supabase.test.mjs` — fake PostgREST সার্ভার দিয়ে Supabase মোডের ৪ টেস্ট
- `CHANGED-FILES.md` — এই ফাইল

### বদলায়নি
- `supabase-saas-setup.sql` — কোনো বদল লাগেনি; store-এর সব ফিল্ড স্কিমায় আগেই ছিল।
  (আগে রান না করে থাকলে একবার রান করুন; idempotent।)
- বাকি সব ফাইল (components, dashboard-এর ভেতরের পেজ, public, vercel.json ইত্যাদি) Phase 1-এর মতোই।

## Phase 2.1 — পাবলিক ডিজাইন রিডিজাইন

### বদলেছে
- `app/page.js` — সম্পূর্ণ নতুন SaaS মার্কেটিং হোমপেজ (হিরো, ফিচার, ধাপ, টেমপ্লেট, প্রাইসিং, FAQ, CTA, ফুটার)
- `app/globals.css` — মার্কেটিং + auth লেআউটের নতুন স্টাইল যোগ (পুরনো ড্যাশবোর্ড স্টাইল অপরিবর্তিত)
- `components/AuthForm.js` — লগইন/রেজিস্টার split-লেআউট (বামে ব্র্যান্ডিং প্যানেল, ডানে ফর্ম কার্ড); লজিক একই
- `app/super/login/page.js` — একই কার্ড স্টাইলে হালকা পলিশ; লজিক একই
- `README.md`, `CHANGED-FILES.md`

## Auth আপগ্রেড — ইমেইল ভেরিফিকেশন + লগইন সিকিউরিটি + Google লগইন

ফ্লো: রেজিস্টার (নাম + শপের নাম + সঠিক ইমেইল + কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড)
→ ইমেইলে ৬ সংখ্যার কোড → কোড ভেরিফাই হলে অ্যাকাউন্ট সক্রিয় → তারপর
ইমেইল/পাসওয়ার্ড দিয়ে লগইন। রেজিস্টারে আর সাথে সাথে লগইন হয় না।

### নতুন ফাইল
- `lib/auth-flow.js` — রেজিস্টার/ভেরিফাই/রিসেন্ড/লগইনের সব লজিক (next/* ছাড়া, টেস্টযোগ্য): কোড SHA-256 হ্যাশে থাকে, মেয়াদ ১০ মিনিট, ৫ বার ভুলে কোড বাতিল, রিসেন্ডে ৬০ সেকেন্ড কুলডাউন, ৫ বার ভুল লগইনে ১০ মিনিট লক — সব স্টেট ইউজার রেকর্ডে, দুই ব্যাকএন্ডেই চলে
- `lib/google.js` — Google OAuth-এর শেয়ার্ড হেল্পার (state কুকির নাম, redirect URI)
- `app/api/auth/verify/route.js` — POST {email, code} → অ্যাকাউন্ট সক্রিয় (অটো-লগইন নয়)
- `app/api/auth/resend/route.js` — POST {email} → নতুন কোড (শুধু pending ইউজার, ৬০ সে. কুলডাউন)
- `app/api/auth/config/route.js` — GET → {google: boolean} (GOOGLE_CLIENT_ID আছে কিনা)
- `app/api/auth/google/route.js` — Google OAuth শুরু (state কুকি + consent redirect)
- `app/api/auth/google/callback/route.js` — state যাচাই → টোকেন এক্সচেঞ্জ → userinfo (email_verified বাধ্যতামূলক) → পুরনো ইউজার লগইন / নতুন ইউজার তৈরি + লগইন
- `tests/auth.test.mjs` — পুরো অথ ফ্লোর টেস্ট (JSON ব্যাকএন্ড)

### বদলেছে
- `lib/store.js` — ইউজারে নতুন ফিল্ড: emailVerified, status, verifyCodeHash, verifyCodeExpiresAt, verifyAttempts, verifySentAt, failedLogins, lockUntil (userFromRow/userToRow ম্যাপিংসহ; পুরনো রো ডিফল্টে verified+active)
- `supabase-saas-setup.sql` — saas_users-এ উপরের কলামগুলো (create table-এ + `add column if not exists` alter — idempotent, পুরনো ডাটাবেসেও নিরাপদে রান করা যাবে)
- `lib/auth.js` — শেয়ার্ড `sessionCookieOpts()` (production-এ `secure: true`) + TENANT/SUPER_MAX_AGE
- `lib/auth-server.js` — publicUser এখন verifyCodeHash-ও লুকায়
- `app/api/auth/register/route.js` — ভ্যালিডেশন (নাম/শপ বাধ্যতামূলক, ইমেইল ফরম্যাট, পাসওয়ার্ড ≥ ৮) → pending ইউজার + কোড ইমেইল; সেশন কুকি আর সেট হয় না
- `app/api/auth/login/route.js` — unverified হলে 403 (needsVerification), ভুল পাসওয়ার্ডে জেনেরিক এরর + fail কাউন্ট/লক, সফল লগইনে কাউন্টার রিসেট, secure কুকি
- `app/api/super/login/route.js` — secure কুকি (শেয়ার্ড হেল্পার দিয়ে)
- `components/AuthForm.js` — ভেরিফিকেশন ভিউ (কোড ইনপুট, রিসেন্ড + কুলডাউন টাইমার), ভেরিফাই সফল হলে লগইন ভিউতে সবুজ সাফল্য-নোট, unverified লগইনে "ভেরিফাই কোড পাঠান" অ্যাকশন, Google বাটন (শুধু config-এ google:true হলে), ?error=google নোট
- `app/globals.css` — .auth-success, .auth-google-btn, .auth-or, .auth-code-input, .auth-link-btn স্টাইল
- `tests/supabase.test.mjs` — অথ ফিল্ডগুলোর Supabase (fake PostgREST) রাউন্ড-ট্রিপ টেস্ট যোগ
- `.env.example` — APP_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET যোগ; RESEND মন্তব্য হালনাগাদ
- `README.md` — Auth বর্ণনা হালনাগাদ

### নোট
- পেছনের সামঞ্জস্য: seed/demo (demo@example.com / demo1234) ও আগের সব ইউজার verified হিসেবেই থাকবে — শুধু register রাউট দিয়ে তৈরি নতুন ইউজার unverified হয়।
- SQL বদল লেগেছে (Supabase explicit কলাম ব্যবহার করে) — তবে পুরনো ডাটাবেসে ফাইলটা আবার রান করলেই কলাম যোগ হয়ে যাবে।

## Phase 3 — নতুন প্যাক প্রাইসিং (যাচাই) + শপ সাবডোমেইন (funnelbd.com)

### ১) প্যাক প্রাইসিং — আগের ফেজেই বসানো ছিল, এই ফেজে যাচাই করা হয়েছে
মালিকের চূড়ান্ত দাম (2026-12-06/07): ১ পেজ ৳299, ২ পেজ ৳500, ৩ পেজ ৳750,
৪ পেজ ৳1,000, ৳1,500 = আনলিমিটেড পেজ (N≥5 → 1500)। পুরনো 299/399/649 +
250/এক্সট্রা মডেলের কোনো চিহ্ন কোডে নেই (grep যাচাই)।
- `lib/plans.js` — `tiers {1:299, 2:500, 3:750, 4:1000}` + `unlimitedPrice: 1500`;
  `priceForPageCount(n)` API অপরিবর্তিত, তাই billing/dashboard/wallet আগের মতোই চলে
- `app/page.js` — হোমপেজে ৫টি প্যাক কার্ড (স্টার্টার/গ্রোথ/বিজনেস/প্রো/আনলিমিটেড),
  "জনপ্রিয়" হাইলাইট গ্রোথ (৳500) কার্ডে; লিড লাইনে আনলিমিটেডের উল্লেখ
- `tests/saas.test.mjs` — `priceForPageCount tiers` টেস্ট নতুন প্যাকগুলো কভার করে
  (0→0, 1→299, 2→500, 3→750, 4→1000, 5→1500, 10→1500)
- ড্যাশবোর্ডে সংখ্যা-আকারে কোনো পেজ-লিমিট দেখানো হয় না — বিলিং পেজ-সংখ্যা-চালিত,
  তাই আনলিমিটেড আলাদা করে দেখানোর জায়গা নেই; মাসিক দাম সব জায়গায়
  `priceForPageCount` দিয়েই আসে

### ২) শপ সাবডোমেইন — নতুন
- `middleware.js` (নতুন) — `<slug>.funnelbd.com/` → ভেতরে `/s/<slug>`-তে rewrite
  (ব্রাউজারের URL সাবডোমেইনেই থাকে)। শপ সাবডোমেইনের অন্য পেজ-পাথ (যেমন
  /login, /dashboard) 307 redirect-এ রুট ডোমেইনের একই পাথে যায়। `/api/*`,
  `/_next/*` ও ফাইল-জাতীয় পাথ (manifest, sw.js, icons) একই হোস্টে পাস-থ্রু —
  শপ পেজের অর্ডার ফর্ম (/api/public/order) যাতে সাবডোমেইন থেকেও কাজ করে।
- `lib/subdomain.js` (নতুন) — খাঁটি হোস্ট-পার্সিং হেল্পার (middleware পাতলা
  র‍্যাপার): রিজার্ভড সাবডোমেইন (www, app, api, admin, super, mail, support,
  help, blog, dashboard, login, register, static, cdn, dev, staging, test)
  কখনো শপ না; রুট/www/localhost/বিদেশি হোস্ট (*.vercel.app) → null;
  রুট ডোমেইন `NEXT_PUBLIC_ROOT_DOMAIN` env থেকে (ডিফল্ট funnelbd.com)
- `tests/subdomain.test.mjs` (নতুন) — হেল্পারের ৬টি টেস্ট
- `.env.example` — `NEXT_PUBLIC_ROOT_DOMAIN` যোগ
- `/s/[slug]` অপরিবর্তিত (backwards compatible); Vercel প্রজেক্টে
  `*.funnelbd.com` ওয়াইল্ডকার্ড ডোমেইন + Vercel nameserver আগেই সেট করা

### যাচাই (2026-12-10)
- `npm test` — 32/32 পাস (আগের 26 + নতুন 6)
- `npm run build` — সবুজ (Middleware 34.6 kB কম্পাইল হয়েছে)
- লোকাল প্রোডাকশন সার্ভারে curl স্মোক (Host হেডার):
  demo-shop.funnelbd.com/ → 200 শপ পেজ (title "ডেমো শপ", দৃশ্যমান কনটেন্ট
  /s/demo-shop-এর হুবহু এক); funnelbd.com/ ও www./admin. সাবডোমেইন → হোমপেজ;
  সাবডোমেইনের /login → 307 → funnelbd.com/login; localhost → হোমপেজ
- স্ক্রিনশট: এই এজেন্ট পরিবেশে Chromium পলিসি-লকড থাকায় pricing-new.png
  তোলা যায়নি — সার্ভড HTML থেকে ৫টি কার্ডের দাম যাচাই করা হয়েছে;
  PNG স্ক্রিনশট মূল এজেন্টের ব্রাউজার দিয়ে তুলতে হবে

## Phase 4 — ভিজ্যুয়াল পেজ এডিটর (দোকান মালিকের জন্য)

ড্যাশবোর্ডে পেজ এডিট এখন শুধু টাইটেল-বদল নয়: পুরো সেকশন তালিকা সাজানো,
কনটেন্ট বদলানো আর লাইভ প্রিভিউসহ এডিটর এসেছে। ডাটা মডেলে বদল একটাই —
সেকশন অবজেক্টে ঐচ্ছিক `hidden: true` ফ্ল্যাগ (পুরনো রেকর্ডে ফ্ল্যাগ না
থাকলেই visible; SQL স্কিমায় কোনো বদল লাগেনি, sections আগেই JSON কলাম)।

### নতুন ফাইল
- `lib/page-sections.js` — খাঁটি (pure) সেকশন-এডিটিং লজিক, next/store ছাড়া:
  `newSection`, `addSection`, `removeSection`, `moveSection` (↑/↓),
  `toggleSectionHidden`, `setSectionData`, `sanitizeSections` (অজানা টাইপ ও
  ভাঙা এন্ট্রি বাদ, data প্লেইন অবজেক্টে জোর, hidden শুধু true হলেই থাকে),
  `visibleSections` (sanitize + hidden বাদ — পাবলিক পেজ এটাই রেন্ডার করে)।
  সব হেল্পার immutable।
- `app/dashboard/pages/[id]/edit/page.js` — এডিটর UI (client component):
  টাইটেল ইনপুট; প্রতি সেকশনে বাংলা নামসহ কার্ড — ↑/↓ রিঅর্ডার, লুকান/দেখান
  টগল, মুছুন (confirm সহ); ফিল্ড-ভিত্তিক ফর্ম (টেক্সট/নম্বর/চেকবক্স;
  লাইন-ভিত্তিক textarea — benefits আইটেম, howToUse ধাপ, gallery ছবির লিংক;
  reviews-এ নাম+রিভিউ জোড়া এডিটর, faq-তে প্রশ্ন+উত্তর জোড়া এডিটর, দুটোতেই
  আইটেম যোগ/মুছে ফেলা যায়); নিচে ড্রপডাউন থেকে ৮ টাইপের যেকোনো সেকশন যোগ
  (পেজের প্রোডাক্ট দিয়ে ডিফল্ট ভরে); ডানদিকে আসল পাবলিক পেজের iframe
  লাইভ প্রিভিউ (সেভের পর অটো-রিফ্রেশ + ম্যানুয়াল রিফ্রেশ বাটন + নতুন ট্যাব
  লিংক); 900px-এর নিচে এক কলামে স্ট্যাক (মোবাইলে ব্যবহারযোগ্য)।
- `tests/page-sections.test.mjs` — নতুন ৯টি টেস্ট: add/remove/reorder
  (এজ-ক্ল্যাম্পসহ)/hide টগল/setData/sanitize/visibleSections + JSON
  রাউন্ড-ট্রিপে পুরো ফ্লো টিকে থাকা।

### বদলেছে
- `app/dashboard/pages/page.js` — প্রতি পেজে "এডিট করুন" বাটন
  (/dashboard/pages/<id>/edit); আগের টাইটেল-বদল (prompt) ও মুছুন অপরিবর্তিত।
- `app/api/me/[resource]/route.js` — PATCH /api/me/pages-এ sections এখন
  সার্ভার-সাইডে `sanitizeSections` হয়ে সেভ হয় (আগে raw pass-through ছিল);
  টেন্যান্ট-স্কোপ (updatePageForUser) আগের মতোই — অন্যের পেজে হাত দেওয়া
  যায় না (লগইন ছাড়া PATCH → 401 স্মোকে যাচাই)।
- `app/s/[slug]/page.js` — রেন্ডার তালিকা এখন `visibleSections(page.sections)`
  (hidden/অজানা সেকশন বাদ)।
- `components/SectionRenderer.js` — hidden/খালি সেকশনে null রিটার্ন
  (defence in depth; অজানা টাইপ আগেও default→null ছিল)।
- `app/globals.css` — Phase 4 ব্লক: .editor-layout (1fr + 340px প্রিভিউ
  কলাম, sticky; ≤900px এক কলাম), .editor-preview iframe, .sec-head/.sec-actions।

### যাচাই (2026-12-10)
- `npm test` — 41/41 পাস (আগের 32 + নতুন 9)
- `npm run build` — সবুজ; নতুন রুট /dashboard/pages/[id]/edit (4.43 kB)
- লোকাল প্রোডাকশন সার্ভারে curl স্মোক (ডেমো লগইন demo@example.com):
  লগইন ছাড়া PATCH → 401; এডিটরের একই API (PATCH /api/me/pages) দিয়ে
  hero হেডলাইন বদল ("স্মোক টেস্ট হেডলাইন XYZ") + reviews সেকশন hidden →
  সেভ প্রতিউত্তরে দুটোই প্রতিফলিত; GET /s/demo-shop-এ নতুন হেডলাইন আছে,
  লুকানো reviews-এর শিরোনাম ও রিভিউ-লেখা দুটোই নেই, দৃশ্যমান offer ও
  orderForm ঠিকঠাক আছে; সাবডোমেইন হোস্ট (demo-shop.funnelbd.com) দিয়েও
  একই ফল; এডিটর পেজ (লগইনসহ) → 200। স্মোক শেষে data/store.json
  ব্যাকআপ থেকে আগের অবস্থায় ফিরিয়ে দেওয়া হয়েছে।
- স্ক্রিনশট: এই এজেন্ট পরিবেশে কোনো Chromium/ব্রাউজার বাইনারিই নেই
  (আগের ফেজের পলিসি-ব্লকের ধারাবাহিকতা) — editor.png তোলা যায়নি;
  PNG স্ক্রিনশট মূল এজেন্টের ব্রাউজার দিয়ে তুলতে হবে। এডিটরের লেআউট:
  উপরে ব্যাক-লিংক + "পেজ এডিটর" শিরোনাম, টাইটেল কার্ড (লাইভ লিংকসহ),
  তার নিচে দুই কলাম — বামে সেকশন কার্ডের তালিকা (প্রতিটিতে নাম, ↑ ↓,
  লুকান/দেখান, মুছুন + ফিল্ড ফর্ম), নতুন-সেকশন কার্ড ও সেভ কার্ড;
  ডানে sticky লাইভ-প্রিভিউ কার্ড (iframe)। মোবাইলে প্রিভিউ নিচে আসে।

## Phase 5 — Super Admin সম্প্রসারণ (প্রাইসিং ম্যানেজমেন্ট + ওভারভিউ + সিস্টেম সেটিংস)

মূল চাহিদা: সব প্যাক-প্রাইস এখন Super Admin প্যানেল থেকেই বদলানো যায় —
কোড ছোঁয়ার দরকার নেই। দাম স্টোরের settings রেকর্ডে থাকে, `lib/plans.js`
শুধু ডিফল্ট/ফলব্যাক। দাম বদলালে নতুন বিলিং হিসাব ও সব দাম-দেখানো জায়গায়
সাথে সাথে প্রযোজ্য হয়; **আগে কেটে নেওয়া চার্জ (লেজার এন্ট্রি) কখনো
বদলায় না** — রেট্রোঅ্যাক্টিভ কোনো পরিবর্তন হয় না।

### ডাটা মডেল
- নতুন settings রেকর্ড (একটাই, গ্লোবাল): `{ pricing, pricingUpdatedAt,
  supportPhone, supportWhatsApp, announcement, registrationOpen, updatedAt }`
  - JSON ব্যাকএন্ড: store অবজেক্টে `settings` কী (না থাকলে null = সব ডিফল্ট)
  - Supabase: নতুন টেবিল `saas_settings (id text pk, data jsonb, updated_at)`
    — একটাই রো `id='global'`, পুরো রেকর্ড `data` jsonb-তে, তাই ভবিষ্যতে
    নতুন কী যোগ করতে মাইগ্রেশন লাগে না। `supabase-saas-setup.sql`-এ
    `create table if not exists` (idempotent) যোগ হয়েছে — Supabase
    ডাটাবেসে ফাইলটা একবার আবার রান করতে হবে।

### নতুন ফাইল
- `lib/settings.js` — settings-এর সেমান্টিকস (সার্ভার-ওনলি): `getSettings`
  (ডিফল্টসহ effective), `getEffectivePricing`, `savePricing` (validate →
  persist), `saveSiteSettings`, `isRegistrationOpen`
- `tests/settings.test.mjs` — নতুন ৭টি টেস্ট (নিচে যাচাই দেখুন)

### বদলেছে
- `lib/plans.js` — pure হেল্পার যোগ: `DEFAULT_PRICING`, `priceWithPricing(pricing, n)`,
  `validatePricing` (৫টি দামই ধনাত্মক পূর্ণ সংখ্যা না হলে বাংলা এরর),
  `mergePricing` (stored মান key-ভিত্তিতে ডিফল্টের ওপর বসে — আংশিক/ভাঙা
  stored config-ও billing ভাঙতে পারে না)। `priceForPageCount(n)` API
  অপরিবর্তিত (ডিফল্ট-ভিত্তিক), পুরনো টেস্ট হুবহু পাস।
- `lib/store.js` — `getSiteSettings` / `updateSiteSettings` (দুই ব্যাকএন্ড;
  merge সেমান্টিকস, updatedAt অটো); JSON EMPTY-তে `settings: null`
- `lib/billing.js` — `runBillingCycle` রান-প্রতি একবার effective pricing
  পড়ে `priceWithPricing` দিয়ে চার্জ করে
- `app/page.js` — হোমপেজ এখন async + `force-dynamic`: ৫টি কার্ডের দাম ও
  আনলিমিটেড লাইনের দাম effective config থেকে
- `app/dashboard/layout.js` — মাসিক খরচ effective pricing দিয়ে; announcement
  থাকলে main-এর একদম উপরে amber ব্যানার; সাইডবারের নিচে সাপোর্ট ব্লক
  (ফোন tel: লিংক, WhatsApp wa.me লিংক — সেট থাকলেই দেখায়)
- `app/dashboard/page.js`, `app/api/me/[resource]/route.js` (overview) —
  মাসিক দাম effective pricing দিয়ে
- `app/login/page.js`, `app/register/page.js` — async + force-dynamic;
  AuthForm-এ `startPrice` prop (register-এ `registrationClosed`-ও)
- `components/AuthForm.js` — ব্র্যান্ড প্যানেলের শুরুর দাম prop থেকে
  (না দিলে ডিফল্ট); registration বন্ধ থাকলে ফর্মের বদলে
  "রেজিস্ট্রেশন আপাতত বন্ধ আছে" কার্ড + লগইন লিংক
- `lib/auth-flow.js` — `registerWithVerification` সবার আগে registration
  switch চেক করে: বন্ধ থাকলে 403 + বাংলা মেসেজ + `registrationClosed: true`,
  কোনো ইউজার তৈরি হয় না (লগইন আগের মতোই চলে)
- `app/api/super/data/route.js` — stats-এ যোগ: `expiringSoon` (সাসপেন্ড
  ছাড়া, paidThrough এখন থেকে ৭ দিনের মধ্যে), `monthDepositTotal` +
  `monthDepositCount` (চলতি ক্যালেন্ডার মাসের approved ডিপোজিট); সাথে
  পুরো `settings` অবজেক্ট (effective pricing + pricingUpdatedAt + বাকি ফিল্ড)
- `app/api/super/action/route.js` — নতুন অ্যাকশন `savePricing`
  (validation ব্যর্থ হলে বাংলা এরর) ও `saveSettings`; আগের সব অ্যাকশন
  (approveDeposit/rejectDeposit/extendUser/setSuspended/setPaidThrough/
  runBilling) অপরিবর্তিত
- `app/super/page.js` — ওভারভিউতে ২টি নতুন stat কার্ড (৭ দিনে মেয়াদ শেষ
  হবে এমন ইউজার, এই মাসের অনুমোদিত ডিপোজিট); "প্রাইসিং" কার্ড — বাংলা
  লেবেলে ৫টি নম্বর ফিল্ড (১ পেজ/২ পেজ/৩ পেজ/৪ পেজ/আনলিমিটেড), সেভ বাটন,
  এরর/সাফল্য মেসেজ, "সর্বশেষ আপডেট" সময়; "সিস্টেম সেটিংস" কার্ড —
  সাপোর্ট ফোন, WhatsApp, ঘোষণা (textarea), রেজিস্ট্রেশন চালু/বন্ধ চেকবক্স
- `supabase-saas-setup.sql` — `saas_settings` টেবিল (উপরে)
- `tests/supabase.test.mjs` — fake PostgREST-এ `saas_settings` টেবিল +
  settings রাউন্ড-ট্রিপ টেস্ট (insert → patch-merge, একটাই রো থাকে)

### যাচাই (2026-12-10)
- `npm test` — **49/49 পাস** (আগের 41 + settings 7 + supabase settings 1):
  ডিফল্ট ফলব্যাক, pricing সেভ→রিড-ব্যাক + pricingUpdatedAt, validation
  রিজেক্ট (0/ঋণাত্মক/ভগ্নাংশ/জাঙ্ক/অসম্পূর্ণ — effective config অক্ষত),
  mergePricing-এর gap-fill, **বদলানো দামে (২ পেজ = ৳600) বিলিং ডিডাকশন**,
  site settings রাউন্ড-ট্রিপ, registration বন্ধে 403 রিজেক্ট + ইউজার
  তৈরি না হওয়া + আবার খুললে সাইনআপ সফল
- `npm run build` — সবুজ; `/`, `/login`, `/register` এখন ƒ (dynamic)
- লোকাল প্রোডাকশন সার্ভারে curl স্মোক (সুপার লগইন cookie দিয়ে):
  savePricing p1=321/p2=555 → হোমপেজের কার্ডে ৳321/৳555/৳750/৳1000/৳1500
  লাইভ; অবৈধ দাম (p1=0) → বাংলা এররে রিজেক্ট; ডেমো ইউজারের paidThrough
  অতীতে বসিয়ে runBilling → **৳321-ই কেটেছে** (ওয়ালেট 1000 → 679);
  announcement "স্মোক ঘোষণা XYZ" + সাপোর্ট ফোন/WhatsApp ডেমো ড্যাশবোর্ডের
  HTML-এ হাজির, মাসিক খরচও ৳321; registration বন্ধ → register API 403 +
  `/register` পেজে বন্ধ-নোটিশ। শেষে API দিয়েই ডিফল্ট দাম/খালি announcement/
  registration-open ফিরিয়ে দেওয়া হয়, তারপর সার্ভার থামিয়ে
  `data/store.json` স্মোক-পূর্ব ব্যাকআপ থেকে হুবহু রিস্টোর (diff যাচাই)।
- স্ক্রিনশট: super-pricing.png তোলা যায়নি — এই স্যান্ডবক্সে Chromium
  বাইনারি (`/opt/meta-chromium/chrome`) managed browser-এর বাইরে
  "Hatch WebGL domain policy is required" ত্রুটিতে বন্ধ হয়ে যায়
  (আগের ফেজগুলোর মতোই); মূল এজেন্টের ব্রাউজার দিয়ে তুলতে হবে।

### Addendum (2026-12-10) — settings রিড fail-safe
লাইভ Supabase-এ `saas_settings` টেবিল এখনো তৈরি হয়নি (setup SQL আবার
রান করা বাকি) — টেবিল না থাকলে settings রিড throw করে হোমপেজ/বিলিং
ভেঙে দিত। ফিক্স:
- `lib/store.js` — `getSiteSettings`-এর Supabase ব্রাঞ্চ এখন try/catch:
  রিড এরর (টেবিল missing / PostgREST এরর) হলে throw না করে `null`
  রিটার্ন → `lib/settings.js` ডিফল্ট প্রাইসিং + registrationOpen=true
  দিয়ে চালিয়ে যায়। সাইট কখনো settings টেবিলের জন্য ডাউন হবে না।
  `updateSiteSettings` (রাইট) আগের মতোই এরর throw করে।
- `app/api/super/action/route.js` — `savePricing`/`saveSettings`
  ব্রাঞ্চে try/catch: রাইট ব্যর্থ হলে non-JSON 500 crash-এর বদলে
  বাংলা JSON এরর ("সেভ করা যায়নি — ডাটাবেসে সমস্যা হয়েছে…") —
  /super UI-এর বিদ্যমান `d.error` মেসেজ জায়গাতেই দেখায়।
- `tests/supabase.test.mjs` — নতুন টেস্ট: fake PostgREST থেকে
  `saas_settings` টেবিল সরিয়ে আসল missing-table অবস্থায়
  `getSettings()` ডিফল্ট প্রাইসিং + registrationOpen=true রিটার্ন
  করে, throw করে না (টেবিল ফিরিয়ে আনলে stored রেকর্ড আবার পড়ে)।
- যাচাই: `npm test` — **50/50 পাস** (আগের 49 + নতুন 1); `npm run build` — সবুজ।

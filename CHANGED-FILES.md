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

## Phase 6A — Order Management + Order Protection + Courier Send (demo থেকে পোর্ট)

সোর্স: `~/workspace/nextjs-landing-demo` (PORT-MAP §1, §3, §4a/4b অনুযায়ী)।
সবকিছু **per-tenant**: প্রতিটা চেক/ক্রেডেনশিয়াল/লুকআপ শুধু ওই দোকান
মালিকের ডেটায় চলে — অন্য দোকানের অর্ডার কখনো এই দোকানে ব্লক/দেখা যায় না।

### Status model — সিদ্ধান্ত
Demo-র rich status flow নেওয়া হয়েছে (`lib/order-status.js` পোর্ট):
pending / on_hold / processing / shipped / delivered / completed /
cancelled, বাংলা লেবেলসহ। **কারণ:** billing অর্ডার-status ছোঁয় না, পুরনো
SaaS অর্ডারের একমাত্র legacy মান 'confirmed' — demo-র read-map
('confirmed' → 'processing') দিয়ে মাইগ্রেশন ছাড়াই নিরাপদ; কোনো বিদ্যমান
টেস্ট/ফ্লো 'confirmed'-এর ওপর নির্ভরশীল ছিল না (grep যাচাই)। Store-এর সব
order read এখন normalize করে, write-ও canonical মানেই হয়।

### নতুন ফাইল
- `lib/order-status.js` — demo-র orderStatus.js পোর্ট (i18n ছাড়া, শুধু
  বাংলা লেবেল): ORDER_STATUSES, STATUS_VALUES, normalizeStatus, statusLabel
- `lib/order-protection.js` — pure: isValidBdPhone (demo-র হুবহু regex),
  normalizeBdPhone (+880/880/স্পেস-ড্যাশ → 01… ফর্ম, validation-এর আগে),
  getProtectionSettings (user.modules.protection ওপর defaults),
  evaluateProtection (IP blocklist → 403 BLOCKED_IP, নম্বর validation →
  400, cooldown → 429 COOLDOWN; demo-র popup payload shape হুবহু),
  fraudWarnPhones (Verify-chip সেট: ব্লক-লিস্টের ফোন অথবা 24h-তে একই
  ফোনে ≥2 অর্ডার — শুধু warning, checkout gate নয়, demo-র মতোই)
- `lib/order-export.js` — pure: ordersToCsv (csvEscape পোর্ট),
  invoiceLines/invoiceTotals (items snapshot; legacy অর্ডারে quantity/total
  থেকে এক লাইনের fallback যাতে হিসাব মেলে)
- `lib/courier.js` — demo-র courier.js প্রায় হুবহু: courierConfigured,
  defaultCourierProvider, buildSteadfastPayload/buildPathaoPayload (pure),
  sendToSteadfast/sendToPathao (env override STEADFAST_BASE_URL /
  PATHAO_BASE_URL আগের মতোই), sendOrderToCourier (API call + write-back)।
  বদল: credentials = tenant-এর user.courier, order shape = SaaS
  (customerName/items), write-back = tenant-scoped updateOrderForUser
- `app/api/me/courier/route.js` — POST {id, provider}: session-tenant-এর
  নিজের অর্ডার নিজের credentials-এ পাঠায়; ইতিমধ্যে sent হলে skipped;
  অন্যের অর্ডার → 404
- `app/dashboard/orders/[id]/invoice/page.js` — printable invoice
  (দোকানের নাম, কাস্টমার, items টেবিল, subtotal/delivery/total, প্রিন্ট বাটন)
- `tests/phase6a.test.mjs` — ১৩টি নতুন টেস্ট (নিচে)

### বদলেছে
- `lib/store.js`
  - order রেকর্ড সম্প্রসারণ: items (snapshot), subtotal, deliveryCharge,
    ip, courierProvider/ConsignmentId/Status/Error — orderFromRow/
    orderToRow ম্যাপিংসহ। createOrder নতুন ফিল্ড নেয় (ডিফল্ট: subtotal =
    total − deliveryCharge; SaaS-এ delivery-charge মডেল এখনো নেই বলে
    deliveryCharge = 0 — §4-এর পূর্ণ checkout এলে বসবে)
  - নতুন: getOrderByIdForUser, updateOrderForUser (generic tenant-scoped
    patch — status + courier write-back দুটোই এতে), findRecentOrderByPhone
    ForUser (user_id + phone দিয়ে এনে JS-এ time-filter — দুই backend-এ
    হুবহু একই semantics, PostgREST operator-নির্ভরতা নেই)
  - updateOrderStatusForUser এখন updateOrderForUser-এর wrapper; সব read
    status normalize করে (JSON মোডে stored row mutate না করে কপিতে)
  - user courier ডিফল্টে Pathao-র নতুন ফিল্ড (pathaoStoreId,
    pathaoDefaultCityId/ZoneId/AreaId); user record-এ নতুন `modules`
    JSON (এখন protection; 6B-তে incomplete-ও এখানেই আসবে)
- `lib/auth-server.js` — publicUser এখন courier credentials মাস্ক করে:
  steadfastApiKey/Secret, pathaoClientId/Secret response-এ '' + আলাদা
  `courierSet` ফ্ল্যাগে কোনটা সেট আছে (demo-র "…Set" pattern)। settings
  PATCH-এ খালি credential = "আগেরটাই রাখো" (মাস্ক করা '' দিয়ে সেভ করা
  secret মুছে যাবে না)
- `app/api/public/order/route.js` — protection gate (tenant resolve-এর
  পর, order সেভের আগে): IP x-forwarded-for প্রথম অংশ; cooldown লুকআপ
  শুধু এই tenant-এর অর্ডারে; অর্ডারে normalized ফোন, items snapshot,
  subtotal, ip সেভ হয়। Response shape আগের মতোই + COOLDOWN/BLOCKED_IP-তে
  errorCode/supportPhone
- `components/OrderForm.js` — টাইপ করার সময় লাইভ ফোন ফিডব্যাক (✓/✗),
  COOLDOWN/BLOCKED_IP-তে popup (বার্তা + Call tel: + WhatsApp wa.me বাটন)
- `app/api/me/[resource]/route.js` — settings PATCH: courier merge-এ
  credential keep-on-empty + modules.protection হোয়াইটলিস্ট প্যাচ
  (toggle boolean, cooldownHours 1–72 clamp, টেক্সট length-cap)
- `app/dashboard/orders/page.js` — পূর্ণ আপগ্রেড: ফোন/নাম সার্চ, status
  ট্যাব (প্রতি status-এর count, canonical 7 status + বাংলা লেবেল),
  CSV এক্সপোর্ট (বর্তমান ফিল্টার করা সেট, UTF-8 BOM সহ), Verify
  fraud-chip, items লাইন, courier চিপ (sent → provider: consignment;
  failed → error tooltip) + provider select ও "কুরিয়ারে পাঠান" বাটন,
  ইনভয়েস লিংক
- `app/dashboard/settings/page.js` — Pathao Store ID + ডিফল্ট সিটি/জোন/
  এরিয়া ফিল্ড; secret ফিল্ডে "সেট করা আছে" placeholder (courierSet
  থেকে); নতুন "অর্ডার প্রোটেকশন" কার্ড (master toggle, নম্বর validation,
  cooldown toggle + ঘণ্টা, সাপোর্ট ফোন, popup বার্তা, blocked IPs,
  সন্দেহজনক ফোন তালিকা)
- `app/globals.css` — .chip ভ্যারিয়েন্ট, .protection-popup, .invoice-*
  স্টাইল + @media print (aside/main chrome লুকিয়ে শুধু invoice sheet)
- `supabase-saas-setup.sql` — saas_users-এ `modules` jsonb (create +
  alter if not exists); saas_orders-এ items jsonb, subtotal integer,
  delivery_charge integer, ip text, courier_provider/consignment_id/
  status/error text (create + প্রতিটার alter if not exists — idempotent,
  পুরনো ডাটাবেসে ফাইলটা আবার রান করলেই হবে)
- `tests/supabase.test.mjs` — নতুন টেস্ট: fake PostgREST-এ 6A order
  ফিল্ড + courier write-back + per-tenant cooldown + modules round-trip

### Demo থেকে ইচ্ছাকৃত পার্থক্য
- **Protection ডিফল্ট ON:** demo-তে master switch ডিফল্ট OFF (single
  store নিজে চালু করে); SaaS-এর tenant-রা non-technical — ফেক অর্ডারই
  এই ফিচারের কারণ — তাই master + দুই sub-toggle ডিফল্ট ON, cooldown
  3h (demo-র sub-default হুবহু)। Settings থেকে যেকোনো tenant বন্ধ
  করতে পারে।
- **IP blocklist রাখা হয়েছে** — demo-তে per-store ছিল, per-tenant
  modules JSON + x-forwarded-for pattern পরিষ্কারভাবে পোর্ট হয়েছে।
- OrdersTable (1227 লাইন) হুবহু তোলা হয়নি — PORT-MAP-এর পরামর্শমতো
  SaaS-এর ছোট dashboard স্টাইলে feature গুলো বসানো হয়েছে। Bulk
  select/bulk courier, quick-view modal, manual add-order, pagination
  এই ফেজে নেই (tenant-প্রতি অর্ডার সংখ্যা এখন কম; লাগলে পরে)।

### যাচাই (2026-12-10)
- `npm test` — **64/64 পাস** (আগের 50 + phase6a 13 + supabase 6A 1):
  status normalize, phone validation/normalize, protection defaults ও
  verdicts (IP 403 / নম্বর 400 / cooldown 429 / disabled pass),
  **per-tenant cooldown (একই ফোন অন্য দোকানে block হয় না)**,
  duplicate-chip লজিক (24h ≥2 / blocked-list / পুরনো অর্ডার বাদ),
  courier configured-matrix + দুই provider-এর payload, stubbed-fetch-এ
  Steadfast/Pathao send + write-back, unconfigured → বাংলা error +
  failed write-back, API failure write-back, CSV content/escaping,
  invoice totals + legacy fallback
- `npm run build` — সবুজ; নতুন রুট /api/me/courier ও
  /dashboard/orders/[id]/invoice কম্পাইল হয়েছে
- লোকাল প্রোডাকশন স্মোক (curl; demo-shop + দ্বিতীয় tenant shop-two;
  Steadfast fake server STEADFAST_BASE_URL দিয়ে — demo-র fake-server
  পদ্ধতিই): ① প্রথম অর্ডার 200 (items snapshot সহ সেভ) ② একই ফোনে
  দ্বিতীয় অর্ডার → **429 COOLDOWN** + বাংলা popup বার্তা + supportPhone
  ③ একই ফোন দ্বিতীয় tenant-এর পেজে → **200** (cross-shop block নেই)
  ④ ভুল নম্বর → 400 বাংলা এরর ⑤ +880 ফরম্যাট → normalize হয়ে 429
  ⑥ ড্যাশবোর্ড API: orders-এ items/courier ফিল্ড হাজির ⑦ courier send
  → consignment SF-SMOKE-1, order-এ write-back; fake server টেন্যান্টের
  নিজের Api-Key সহ সঠিক payload পেয়েছে ⑧ পুনরায় send → skipped
  ⑨ tenant2 demo-র অর্ডার পাঠাতে গেলে 404, নিজের orders মাত্র 1টা
  ⑩ settings GET-এ secret মাস্ক করা ('' + courierSet ফ্ল্যাগ)
  ⑪ status PATCH 'confirmed' → read-back 'processing'; orders/invoice/
  settings পেজ 200। স্মোক শেষে data/store.json ব্যাকআপ থেকে রিস্টোর।
- যাচাই হয়নি: আসল Steadfast/Pathao API (fake server দিয়েই টেস্ট —
  demo-তেও Pathao কখনো live-verify হয়নি); ব্রাউজারে orders UI-এর
  ক্লিক-ফ্লো ও invoice প্রিন্টের ভিজ্যুয়াল চেক (এই স্যান্ডবক্সে
  Chromium নেই — আগের ফেজগুলোর মতোই মূল এজেন্টের ব্রাউজার লাগবে)।
  নোট: JSON মোডে পুরনো user রেকর্ডে নতুন courier কীগুলো settings
  প্রথম সেভের পরেই আসে (Supabase মোডে userFromRow ডিফল্ট merge করে;
  settings UI সব জায়গায় `|| ''` guard ব্যবহার করে)।

## Phase 6B — Incomplete Orders (demo থেকে পোর্ট)

সোর্স: `~/workspace/nextjs-landing-demo` (PORT-MAP §2 অনুযায়ী)।
সবকিছু **per-tenant**: capture শুধু ওই পেজের মালিকের তালিকাতেই যায়,
conversion/config/Telegram — সবই tenant-scoped।

### মডেল / সিদ্ধান্ত
- Lead status: `pending` (ক্যাপচার হওয়া, actionable) → `converted`
  (আসল অর্ডার এসেছে) / `discarded` (tenant বাদ দিয়েছে)। Demo-র
  contacted/fake/no_response স্ট্যাটাসগুলো এই ফেজে নেওয়া হয়নি —
  SaaS ড্যাশবোর্ডে তিন-ট্যাব (অপেক্ষমাণ/কনভার্টেড/বাদ দেওয়া) মডেলই
  যথেষ্ট; লাগলে পরে যোগ করা যাবে।
- **Converted + discarded দুটোই capture-এর জন্য terminal:** demo-তে
  শুধু converted immutable ছিল; discarded-কেও একই নিয়ম দেওয়া হয়েছে
  যাতে খোলা থাকা checkout ট্যাব tenant-এর বাদ দেওয়া লিড ফিরিয়ে
  আনতে না পারে।
- **Module ডিফল্ট ON** (6A protection-এর মতোই যুক্তি: demo-তে
  opt-in, SaaS tenant non-technical বলে ডিফল্ট চালু; Settings থেকে
  বন্ধ করা যায়)।
- **Phone:** demo raw phone validate করে; SaaS অর্ডার ফ্লোর মতোই
  capture-এও আগে normalize (+880/স্পেস/ড্যাশ → 01… ফর্ম), তারপর
  validate — যাতে capture ও order একই phone সংরক্ষণ করে এবং
  phone-fallback conversion মিলতে পারে।
- **Items/subtotal:** demo client items পাঠায় ও server recompute
  করে; SaaS পেজে একটাই product বলে client শুধু quantity পাঠায়,
  items + subtotal server-ই page-এর product থেকে বানায় (client-এর
  পাঠানো দাম পড়াই হয় না)।
- **{site} placeholder:** demo-তে window.location.host; SaaS-এ
  tenant-এর shopName (multi-tenant হোস্ট অর্থহীন বলে)।
- **Abuse posture (demo parity):** আলাদা rate-limiter নেই — demo-র
  মতোই bound হলো (tenant, session) upsert: একটা ব্রাউজার সেশন যত
  বারই পোস্ট করুক, একটাই lead row দখল করতে পারে; সাথে কঠোর
  validation + field length-cap + subscription-locked হলে 410।
- **Telegram all-orders alert** (demo-র দ্বিতীয় toggle) এই ফেজে
  নেওয়া হয়নি — শুধু new-lead alert; settings-এ জায়গা রাখা আছে।

### নতুন ফাইল
- `lib/incomplete.js` — pure: `getIncompleteSettings` (user.modules
  .incomplete ওপর defaults + clamp), `DEFAULT_WHATSAPP_TEMPLATE`
  (demo থেকে হুবহু), `effectiveWhatsappTemplate`,
  `whatsappDigits` (01… → 8801…), `buildWhatsappLink`
  ({name}/{product}/{site}/{phone}/{total} placeholder)
- `lib/telegram.js` — demo-র sendTelegramMessage পোর্ট: per-tenant
  {token, chatId} প্যারামিটার, কখনো throw করে না, config না থাকলে
  silently skip, `TELEGRAM_API_BASE` env override (tests)
- `app/api/public/incomplete/route.js` — capture endpoint: body
  text-first parse (beacon-compatible), slug → tenant resolve,
  locked/suspended → 410, module gate → 403, retention fire-and-
  forget, sessionId 8–80 / নাম ≥2 / phone validate, server-side
  items+subtotal, upsert, created হলে + toggle থাকলে Telegram
- `app/dashboard/incomplete/page.js` — tenant ড্যাশবোর্ড: তিন ট্যাব
  (count সহ), সম্ভাব্য মূল্য (pending subtotal-এর যোগ), প্রতি লিডে
  নাম/ফোন (tel:)/ঠিকানা/items/মোট/পেজ/সময় + status chip,
  WhatsApp রিকভারি লিংক, বাদ দিন / পুনরুদ্ধার / মুছুন
- `tests/phase6b.test.mjs` — নতুন ৮টি টেস্ট (নিচে)

### বদলেছে
- `lib/store.js` — নতুন resource `incompleteLeads` (JSON EMPTY-তে
  যোগ): leadFromRow/leadToRow; `upsertIncompleteLeadForUser`
  (session-keyed, terminal-status skip), `getIncompleteLeadBy
  SessionForUser`, `findIncompleteLeadByPhoneForUser` (newest
  pending; same-ms tie-তে later-insert জেতে — deterministic),
  `listIncompleteLeadsByUser`, `updateIncompleteLeadForUser`,
  `deleteIncompleteLeadForUser`, `deleteStaleIncompleteLeads
  ForUser` (retention) — সব userId-scoped, দুই backend-এই
- `lib/auth-server.js` — publicUser এখন modules.incomplete-এর
  telegramBotToken মাস্ক করে (clone করে) + `incompleteTelegram
  TokenSet` ফ্ল্যাগ (courier "…Set" pattern)
- `components/OrderForm.js` — silent capture (demo-র হুবহু
  mechanism): localStorage `ioc_session_id` mint/restore,
  name ≥2 + valid phone হলেই payload, configured delay-তে
  debounce POST (signature dedupe), pagehide-এ sendBeacon,
  অর্ডার সফল হলে `ioc_completed_session` ফ্ল্যাগ + order POST-এ
  sessionId পাঠানো; capture সবসময় fire-and-forget
- `components/SectionRenderer.js`, `app/s/[slug]/page.js` —
  owner-এর capture config ({enabled, delaySeconds}) prop দিয়ে
  OrderForm পর্যন্ত; locked পেজে আগের মতোই ফর্ম আসে না
- `app/api/public/order/route.js` — অর্ডার সেভের পর auto-convert:
  sessionId মিললে সেই lead, না মিললে একই phone-এর newest pending
  lead → converted + convertedOrderId; best-effort try/catch —
  অর্ডার কখনো আটকায় না
- `app/api/me/[resource]/route.js` — নতুন resource `incomplete`:
  GET (leads + counts + effective WhatsApp template + shopName),
  PATCH (discard/restore; converted terminal), DELETE; settings
  PATCH-এ modules.incomplete whitelist (toggles, delay 5–300
  clamp, retention 1–365, template ≤1000, bot token keep-on-empty
  / null-এ clear)
- `app/dashboard/settings/page.js` — "ইনকমপ্লিট অর্ডার" কার্ড:
  on/off, capture delay, WhatsApp template + ডিফল্ট ফিরিয়ে আনার
  বাটন, business WhatsApp (reference), retention days, Telegram
  bot token (masked placeholder) / chat ID / new-lead alert toggle
- `app/dashboard/layout.js` — নেভে "ইনকমপ্লিট অর্ডার" আইটেম
- `supabase-saas-setup.sql` — নতুন টেবিল `saas_incomplete_leads`
  (id, user_id FK cascade, page_id FK set null, page_slug,
  session_id, customer_name, phone, address, items jsonb,
  subtotal, status, converted_order_id FK set null, created_at,
  updated_at) + user index + **unique (user_id, session_id)**
  index — idempotent, পুরনো ডাটাবেসে ফাইলটা আবার রান করলেই হবে
- `tests/supabase.test.mjs` — fake PostgREST-এ `saas_incomplete
  _leads` টেবিল + 6B round-trip টেস্ট (upsert/refresh/convert/
  isolation/row mapping)

### যাচাই (2026-12-10)
- `npm test` — **73/73 পাস** (আগের 64 + phase6b 8 + supabase 6B 1):
  config defaults/clamps, WhatsApp link (default template fallback,
  placeholder, 880 conversion, invalid phone → ''), upsert
  create→refresh (একটাই row), converted/discarded terminal,
  **per-tenant isolation (একই session অন্য দোকানে আলাদা lead,
  cross-tenant patch/delete অসম্ভব)**, session→phone দুই স্তরের
  conversion lookup, retention (stale pending মুছে যায়, converted
  থাকে), Telegram payload (stubbed fetch — URL/body হুবহু,
  unconfigured-তে skip, failure-তে no-throw), Supabase round-trip
- `npm run build` — সবুজ; নতুন রুট /dashboard/incomplete ও
  /api/public/incomplete কম্পাইল হয়েছে
- লোকাল প্রোডাকশন স্মোক (curl; demo-shop + দ্বিতীয় tenant
  shop-two): ① capture POST → demo tenant-এর লিস্টে lead
  (subtotal server-recomputed ৳2500 = 1250×2) ② একই phone+session
  shop-two-তে capture → আলাদা lead (৳800), demo-র তালিকায় আসেনি
  ③ ভুল phone → 400, অজানা slug → 404 ④ sessionId সহ আসল অর্ডার
  → lead **converted** (convertedOrderId সেট) ⑤ sessionId ছাড়া
  অন্য phone-এ অর্ডার → phone-fallback-এ **converted** ⑥ tenant2-র
  lead অপরিবর্তিত pending ⑦ /dashboard/incomplete ও settings পেজ
  200; public পেজের flight payload-এ capture config
  (delaySeconds: 30) OrderForm পর্যন্ত পৌঁছেছে। স্মোক শেষে
  data/store.json ব্যাকআপ থেকে হুবহু রিস্টোর (diff যাচাই)।
- যাচাই হয়নি: আসল Telegram delivery (token/chat ছাড়া পাঠানো
  যায় না — payload stubbed fetch দিয়েই টেস্ট, demo-তেও একই
  অবস্থা); ব্রাউজারে capture-এর আসল debounce/beacon আচরণ ও
  incomplete পেজের ভিজ্যুয়াল চেক (এই স্যান্ডবক্সে Chromium নেই —
  আগের ফেজগুলোর মতোই মূল এজেন্টের ব্রাউজার লাগবে)। Client-side
  capture কোড demo-র যাচাইকৃত implementation থেকে হুবহু পোর্ট
  করা, শুধু payload-এর shape SaaS endpoint অনুযায়ী।

## Phase 7 — কাস্টম ডোমেইন কানেক্ট (দোকান মালিকের নিজের ডোমেইন)

প্রতি পেজে **একটি** কাস্টম ডোমেইন (যেমন yourshop.com বা
www.yourshop.com) — পেজ রেকর্ডেই থাকে:
`customDomain = { hostname, status: 'pending'|'active', addedAt,
lastCheckedAt }` (না থাকলে null)। একই ডোমেইন পুরো প্ল্যাটফর্মে
**একটিমাত্র** পেজেই থাকতে পারে (attach-এর সময় অ্যাপ চেক +
ডাটাবেসে partial unique index ব্যাকস্টপ)। Phase 3-র ফ্রি
সাবডোমেইন (নাম.funnelbd.com) ও /s/[slug] হুবহু আগের মতোই।

### হোস্টনেম নিয়ম (normalizeHostname)
- lowercase, আশেপাশের স্পেস ও শেষের একটা ডট বাদ; **যেভাবে লেখা
  হয়েছে সেভাবেই সেভ** — yourshop.com আর www.yourshop.com দুটি
  আলাদা কানেক্টযোগ্য হোস্টনেম, পেজে যেকোনো একটা
- বাতিল: http://-সহ URL, পাথ, পোর্ট, স্পেস, আন্ডারস্কোর, IP,
  localhost, এক-লেবেলের নাম, ভাঙা TLD; আর **funnelbd.com ও তার
  যেকোনো সাবডোমেইন** (ওটা ফ্রি সাবডোমেইন সিস্টেমের — কাস্টম
  ডোমেইন হিসেবে নয়)

### DNS নির্দেশনা (মালিককে যা দেখানো হয়)
- apex (yourshop.com): **A @ → 216.198.79.1** (+ চাইলে www-র জন্য
  CNAME www → cname.vercel-dns.com)
- www / অন্য সাবডোমেইন (shop.example.com): **CNAME <নাম> →
  cname.vercel-dns.com**

### যাচাই (verify) ও Vercel attach
- "যাচাই করুন" → সার্ভার-সাইড DNS চেক (node:dns): A রেকর্ডে
  216.198.79.1 থাকলে, অথবা CNAME টার্গেট Vercel DNS-এর দিকে হলে
  (cname.vercel-dns.com বা <hash>.vercel-dns-<nnn>.com) → status
  **active**; নইলে pending-ই থাকে, lastCheckedAt আপডেট হয়
- Vercel API attach: **শুধু `VERCEL_API_TOKEN` env সেট থাকলেই**
  (সাথে `VERCEL_PROJECT_ID`, টিম হলে `VERCEL_TEAM_ID`) — attach ও
  সফল verify-তে POST /v10/projects/{id}/domains। **টোকেন না থাকলে
  gracefully skip** — তখন ডোমেইনটি Vercel ড্যাশবোর্ডে (Project →
  Settings → Domains) **একবার হাতে যোগ করা মালিকের (সুপার
  অ্যাডমিনের) ম্যানুয়াল কাজ**; সেই কাজের জন্যই /super-এ সব
  কাস্টম ডোমেইনের তালিকা (pending আগে) থাকে। টোকেন ছাড়া DNS
  ফ্লো পুরোপুরি চলে — শুধু Vercel-এর দিকের রেজিস্ট্রেশনটা হাতে
  করতে হয়।

### নতুন ফাইল
- `lib/custom-domain.js` — pure: `normalizeHostname` (উপরের
  নিয়ম + বাংলা এরর), `dnsInstructionsFor`, `pointsToVercel`
  (A/CNAME verdict; trailing-dot ও vercel-dns-<nnn> ফর্মসহ),
  `isCustomDomainCandidate` (middleware কোন হোস্টে lookup করবে),
  VERCEL_A_IP / VERCEL_CNAME_TARGET ধ্রুবক
- `lib/domain-check.js` — server-only: `checkDomainDns`
  (injectable resolver — টেস্টে stub), `attachDomainToVercel`
  (injectable fetch; টোকেন না থাকলে {skipped:true}, কখনো throw
  করে না), `vercelAttachConfigured`
- `app/api/me/domains/route.js` — tenant API: POST attach
  (validate → uniqueness 409 → pending সেভ → Vercel attach
  চেষ্টা, instructions + vercel ফলাফলসহ রেসপন্স), PATCH verify
  (DNS চেক → status/lastCheckedAt + বাংলা বার্তা), DELETE detach।
  সব হ্যান্ডলার `getPageByIdForUser` দিয়ে — অন্যের পেজ = 404
- `app/api/domains/lookup/route.js` — middleware-এর internal
  lookup: `?host=` → ACTIVE ডোমেইন হলে `{ slug }`, নইলে 404;
  শুধু slug-ই ফেরত যায়; Cache-Control s-maxage=60 (404-তে 30)
- `tests/phase7.test.mjs` — নতুন ৯টি টেস্ট (নিচে)

### বদলেছে
- `lib/store.js` — page রেকর্ডে customDomain (pageFromRow/
  pageToRow-তে `custom_domain` jsonb; createPage-তে ডিফল্ট
  null); নতুন `getPageByCustomDomain(hostname)` — platform-wide
  লুকআপ (Supabase-তে `custom_domain->>hostname` eq ফিল্টার,
  JSON-তে find); status নির্বিশেষে পেজ ফেরত দেয়, routing-এর
  active-শর্ত lookup রাউটে
- `middleware.js` — slug রেজোলিউশন দুই ধাপে: Phase 3 সাবডোমেইন
  (pure), নইলে কাস্টম-ডোমেইন ক্যান্ডিডেট হোস্টে lookup। এরপরের
  আচরণ দুই ক্ষেত্রেই এক: `/` → /s/<slug> rewrite, /api/* ও
  ফাইল-জাতীয় পাথ পাস-থ্রু, বাকি পাথ 307 → রুট ডোমেইন।
  **ট্রেডঅফ (নথিভুক্ত):** middleware store পড়তে পারে না বলে
  internal /api/domains/lookup-এ fetch; fetch যায় অ্যাপের নিজের
  বেস URL-এ (APP_URL → VERCEL_URL → request origin — কাস্টম
  হোস্টে নয়, তাই DNS ছড়ানোর আগেও রেজোলিউশন কাজ করে);
  per-instance মেমরি ক্যাশ (active 60s / unknown 30s) — নতুন
  active বা সদ্য-সরানো ডোমেইন কোনো instance-এ ~60s পর্যন্ত
  দেরি/অতিরিক্ত চলতে পারে
- `app/dashboard/pages/[id]/edit/page.js` — টাইটেল কার্ডের নিচে
  "কাস্টম ডোমেইন" কার্ড: ডোমেইন ইনপুট → যোগ হলে status chip
  (অপেক্ষমাণ/সক্রিয়), DNS রেকর্ডের টেবিল, শেষ যাচাইয়ের সময়,
  "যাচাই করুন" ও "ডোমেইন সরান" বাটন; Vercel অটো-attach না থাকলে
  সাপোর্টে জানানোর নোট
- `app/api/super/data/route.js` — `customDomains` তালিকা
  (hostname, status, পেজ, মালিকের ইমেইল, তারিখ; pending আগে)
- `app/super/page.js` — "কাস্টম ডোমেইন" কার্ড: তালিকা + টোকেন
  না থাকলে Vercel ড্যাশবোর্ডে হাতে যোগ করার নির্দেশনা
- `supabase-saas-setup.sql` — `saas_pages`-এ `custom_domain
  jsonb` (create table-এ + `add column if not exists` alter) ও
  partial unique index `saas_pages_custom_domain_idx`
  ((custom_domain->>'hostname'), custom_domain not null হলে) —
  idempotent, পুরনো ডাটাবেসে ফাইলটা আবার রান করতে হবে
- `tests/supabase.test.mjs` — fake PostgREST-এ `->>` json
  ফিল্টার সাপোর্ট + custom domain round-trip টেস্ট (attach →
  lookup → status flip → detach + cross-tenant overwrite আটকানো)
- `.env.example` — VERCEL_API_TOKEN / VERCEL_PROJECT_ID /
  VERCEL_TEAM_ID-এর ব্যাখ্যা

### যাচাই (2026-12-10)
- `npm test` — **83/83 পাস** (আগের 73 + phase7 9 + supabase
  round-trip 1): hostname validation/normalize (URL/পাথ/IP/
  platform-হোস্ট বাতিলসহ), DNS instructions-এর আকার, verdict
  (A-IP, cname.vercel-dns.com, <hash>.vercel-dns-017.com,
  trailing dot), stubbed resolver-এ checkDomainDns (NXDOMAIN-এ
  throw নয়), stubbed fetch-এ Vercel attach (skip/ok/error),
  middleware candidate gate, store-এ attach → uniqueness
  (cross-tenant ও একই tenant-এর দ্বিতীয় পেজেও conflict) →
  isolation → flip → detach, Supabase (fake) round-trip
- `npm run build` — সবুজ; নতুন রুট /api/me/domains ও
  /api/domains/lookup কম্পাইল হয়েছে
- লোকাল প্রোডাকশন স্মোক (curl; demo + দ্বিতীয় tenant;
  APP_URL=localhost:3100): ① owner attach → pending + www-তে
  CNAME নির্দেশনা + vercel {skipped} (টোকেন নেই) ② অন্য tenant
  demo-র পেজে attach/detach → **404** ③ একই ডোমেইন দ্বিতীয়
  পেজে → **409** ④ URL-ফর্মের ডোমেইন → 400 ⑤ verify (আসল DNS
  Vercel-এ নয়) → pending-ই থাকে, lastCheckedAt সেট, বাংলা
  বার্তা ⑥ pending অবস্থায় Host: testshop.example.com →
  হোমপেজ (শপ নয়) ⑦ store-এ status active করে রিস্টার্টের পর
  একই Host → **ডেমো শপ** (title + প্রোডাক্ট), /login → 307 →
  funnelbd.com/login, lookup রাউট {slug} / অজানা হোস্টে 404
  ⑧ অচেনা হোস্ট → হোমপেজ fall-through; demo-shop.funnelbd.com
  (Phase 3) ও funnelbd.com আগের মতোই ⑨ /super data-তে pending
  ডোমেইনের তালিকা (পেজ + মালিকের ইমেইলসহ) ⑩ owner detach →
  customDomain null। স্মোক শেষে data/store.json ব্যাকআপ থেকে
  হুবহু রিস্টোর (diff যাচাই)।
- যাচাই হয়নি / প্রোডাকশনে ম্যানুয়াল: আসল Vercel API attach
  (টোকেন নেই — stubbed fetch-এই টেস্ট; টোকেন না বসালে প্রতিটি
  ডোমেইন Vercel ড্যাশবোর্ডে একবার হাতে যোগ করা বাকি থাকে,
  /super তালিকা সেজন্যই); আসল রেজিস্ট্রারের DNS দিয়ে end-to-end
  (স্মোকে status হাতে active করা — DNS চেকের সত্যিকারের সফল
  পথ stubbed resolver টেস্টে কভার); ব্রাউজারে DomainCard-এর
  ক্লিক-ফ্লো (আগের ফেজগুলোর মতোই এই স্যান্ডবক্সে Chromium নেই —
  UI ঠিক যে API কল করে, সেই API-ই স্মোকে পুরো যাচাই হয়েছে)।

## Phase 8 — মাল্টি-অ্যাডমিন সিস্টেম (Super Admin টিম লগইন + পারমিশন + অ্যাক্টিভিটি লগ)

আগে /super-এ ঢোকার একটাই পথ ছিল — সবার জন্য একই মাস্টার পাসওয়ার্ড
(env SUPER_ADMIN_PASSWORD)। এখন মালিক ৩–৪ জনকে (বন্ধু, ডেভেলপার)
**আলাদা ইমেইল+পাসওয়ার্ড লগইন** দিতে পারেন, প্রত্যেকের ক্ষমতা
আলাদাভাবে সীমিত — মাস্টার পাসওয়ার্ড কারো সাথে শেয়ার করতে হয় না।

### ডাটা মডেল
- নতুন store resource `admins` (JSON: store-এ `admins` array;
  Supabase: নতুন টেবিল `saas_admins`): `{ id, name, email,
  passwordHash (scrypt — lib/passwords.js, tenant-দের একই স্কিম),
  role, permissions[], status: 'active'|'disabled', failedLogins,
  lockUntil, lastLoginAt, createdAt }`
- নতুন store resource `adminActivity` (Supabase: `saas_admin_activity`):
  `{ id, actorKind: 'master'|'admin', actorId (master হলে null),
  actorName, action, detail, createdAt }` — কে কখন কী করল।
- `supabase-saas-setup.sql`-এ দুই টেবিলই `create table if not
  exists` (idempotent) — Supabase ডাটাবেসে ফাইলটা একবার আবার রান
  করতে হবে। টেবিল না থাকলেও সাইট ভাঙে না: অ্যাক্টিভিটি লেখা
  best-effort (এরর চাপা দেওয়া), অ্যাডমিন লগইন শুধু তখনই কাজ করবে
  না (মাস্টার লগইন env-ভিত্তিক, অপ্রভাবিত)।

### পারমিশন কী ও রোল প্রিসেট
পারমিশন কী (বাংলা লেবেল lib/admins.js-এ): `overview` (পরিসংখ্যান),
`usersView` (ইউজার তালিকা দেখা), `users` (মেয়াদ বাড়ানো/সাসপেন্ড),
`deposits` (ডিপোজিট অনুমোদন/বাতিল), `pricing`, `settings`
(ঘোষণা/রেজিস্ট্রেশন সুইচ), `domains` (কাস্টম ডোমেইন তালিকা),
`billing` (বিলিং রান), `admins` (অ্যাডমিন টিম ম্যানেজমেন্ট)।

| রোল | পারমিশন |
|---|---|
| পূর্ণ অ্যাডমিন (full) | overview, usersView, users, deposits, pricing, settings, domains, billing |
| সাপোর্ট (support) | overview, usersView, domains — **শুধু দেখা**: ইউজার তালিকা পড়তে পারে, কিন্তু মেয়াদ বাড়ানো/সাসপেন্ড (`users`) নেই; টাকা/প্রাইসিং/সেটিংস/বিলিং কিছুই নেই |
| হিসাবরক্ষক (accountant) | overview, deposits, billing |
| কাস্টম (custom) | ফর্মে হাতে টিক দেওয়া অনুমতি |

**সিদ্ধান্ত (নথিভুক্ত):** `admins` পারমিশন **কোনো রোল প্রিসেটেই
নেই** — ডিফল্টে শুধু মাস্টারই টিম ম্যানেজ করতে পারে। মাস্টার চাইলে
কোনো একজন বিশ্বস্ত অ্যাডমিনকে তৈরি/সম্পাদনার সময় ওই একটি অনুমতি
আলাদাভাবে টিক দিয়ে দিতে পারেন, তখন তিনিও টিম ম্যানেজ করতে পারবেন।

### সেশন ও এনফোর্সমেন্ট
- লগইন: একই `/api/super/login` — `{password}` = মাস্টার (আগের
  হুবহু আচরণ), `{email, password}` = নামধারী অ্যাডমিন। ভুল/অজানা/
  নিষ্ক্রিয় — সবক্ষেত্রে একই জেনেরিক এরর; অ্যাডমিন লগইনেও tenant-
  দের মতো থ্রটলিং (৫ বার ভুলে ১০ মিনিট লক, অ্যাডমিন রেকর্ডেই স্টেট)।
- টোকেন: মাস্টার টোকেন আগের মতোই (uid 'super' — পুরনো কুকি চলবে);
  অ্যাডমিন টোকেনে শুধু `admin:<id>` থাকে। **প্রতিটা রিকোয়েস্টে
  সার্ভার অ্যাডমিন রেকর্ড নতুন করে পড়ে** (getSuperSession) —
  নিষ্ক্রিয় করা বা অনুমতি কমিয়ে দেওয়া সাথে সাথে কার্যকর, পুরনো
  কুকি থাকলেও। /super হেডারে লগইনকারীর নাম দেখায় + লগআউট বাটন
  (নতুন `/api/super/logout`)।
- এনফোর্সমেন্ট সম্পূর্ণ সার্ভার-সাইডে: `/api/super/action`-এর
  প্রতিটা অ্যাকশনের পারমিশন `lib/admins.js`-এর ACTION_PERMISSIONS
  ম্যাপ থেকে যাচাই হয় — অনুমতি না থাকলে **403 + বাংলা এরর**
  ("আপনার এই কাজ করার অনুমতি নেই।")। `/api/super/data`-ও
  সেকশনভিত্তিক গেটেড — যার অনুমতি নেই তার ডেটা রেসপন্সেই যায় না
  (শুধু UI-তে লুকানো নয়)। UI নিজেও অনুমতি অনুযায়ী কার্ড লুকায়।

### অ্যাক্টিভিটি লগ
সফল অ্যাকশনগুলো (ডিপোজিট অনুমোদন/বাতিল, মেয়াদ বাড়ানো, সাসপেন্ড,
বিলিং রান, প্রাইসিং/সেটিংস সেভ, অ্যাডমিন তৈরি/আপডেট/নিষ্ক্রিয়/
পাসওয়ার্ড রিসেট/মুছে ফেলা) কে করেছে (মাস্টার না কোন অ্যাডমিন) +
বাংলা বিবরণসহ লগ হয়; /super-এ "অ্যাক্টিভিটি লগ" কার্ডে সর্বশেষ
৩০টি দেখায় (`admins` অনুমতিওয়ালাদের)। লেখা best-effort —
লগ ব্যর্থ হলে আসল অ্যাকশন কখনো আটকায় না।

### নতুন ফাইল
- `lib/admins.js` — পারমিশন/রোল সেমান্টিকস, ACTION_PERMISSIONS,
  superLogin (মাস্টার+অ্যাডমিন, থ্রটলিংসহ), অ্যাডমিন CRUD লজিক,
  recordActivity (next/* ছাড়া, টেস্টযোগ্য)
- `app/api/super/logout/route.js` — সুপার কুকি মোছা
- `tests/phase8.test.mjs` — নতুন ১০টি টেস্ট

### বদলেছে
- `lib/auth.js` — `createAdminSuperToken` + `parseSuperSession`
  (মাস্টার/অ্যাডমিন দুই টোকেনই পড়ে; পুরনো `parseSuperToken`
  অপরিবর্তিত)
- `lib/store.js` — admins + adminActivity রিসোর্স (দুই ব্যাকএন্ড;
  adminFromRow/adminToRow/activityFromRow; EMPTY-তে দুটি কী)
- `lib/auth-server.js` — `getSuperSession()` (কে লগইন করেছে +
  তার বর্তমান অনুমতি); `isSuperAuthed` এখন এটির ওপর ভিত্তি করে
- `app/api/super/login/route.js` — superLogin দিয়ে দুই পথ;
  সেশনের ধরন অনুযায়ী টোকেন
- `app/api/super/action/route.js` — সেশন + অ্যাকশনভিত্তিক পারমিশন
  চেক; নতুন অ্যাকশন createAdmin/updateAdmin/setAdminStatus/
  resetAdminPassword/deleteAdmin; সব সফল অ্যাকশনে অ্যাক্টিভিটি লগ
- `app/api/super/data/route.js` — `me` (কে + অনুমতি) + সেকশন
  গেটিং; `admins`/`activity`/`adminMeta` (লেবেল/প্রিসেট — client
  পেজ lib/admins.js import করতে পারে না বলে সার্ভার পাঠায়)
- `app/super/login/page.js` — ঐচ্ছিক ইমেইল ঘর (খালি = মাস্টার লগইন)
- `app/super/page.js` — হেডারে লগইনকারীর নাম + লগআউট; অনুমতি
  অনুযায়ী কার্ড গেটিং (ইউজার অ্যাকশন বাটন শুধু `users` থাকলে);
  "অ্যাডমিন টিম" কার্ড (তালিকা, রোল বদল, নিষ্ক্রিয়/সক্রিয়,
  পাসওয়ার্ড রিসেট, মুছুন; তৈরি ফর্মে রোল প্রিসেট + অনুমতির
  চেকবক্স); "অ্যাক্টিভিটি লগ" কার্ড
- `supabase-saas-setup.sql` — `saas_admins` + `saas_admin_activity`
  টেবিল (উপরে)
- `tests/supabase.test.mjs` — fake PostgREST-এ দুটি টেবিল +
  admins/activity রাউন্ড-ট্রিপ টেস্ট

### যাচাই (2026-12-10)
- `npm test` — **94/94 পাস** (আগের 83 + phase8 10 + supabase 1):
  প্রিসেটে `admins` নেই, তৈরি/ভ্যালিডেশন/ডুপ্লিকেট 409, লগইন +
  lastLoginAt, মাস্টার লগইন অপরিবর্তিত, পারমিশন ম্যাপ (deposits-
  only → pricing denied; support → usersView আছে, extend denied),
  টোকেন (অ্যাডমিন টোকেন master-parser-এ রিজেক্ট), ৫ বার ভুলে লক +
  রিসেটে আনলক, নিষ্ক্রিয় → লগইন বন্ধ, রোল/স্পষ্ট অনুমতি আপডেট,
  অ্যাক্টিভিটি লগ (নতুন আগে), মুছে ফেললে লগইন বন্ধ; Supabase
  (fake) রাউন্ড-ট্রিপ
- `npm run build` — সবুজ; নতুন রুট /api/super/logout কম্পাইল হয়েছে
- লোকাল প্রোডাকশন সার্ভারে curl স্মোক (ডেমো tenant + পেন্ডিং
  ডিপোজিট ৳700): ① মাস্টার লগইন (শুধু পাসওয়ার্ড) → ok/master
  ② মাস্টার deposits-only অ্যাডমিন তৈরি → ok ③ অ্যাডমিন লগইন
  (ইমেইল+পাসওয়ার্ড) → ok/admin ④ অ্যাডমিনের data: me ঠিকঠাক,
  stats null, users [], admins null (ডেটাই আসেনি), ডিপোজিট তালিকা
  আছে ⑤ ডিপোজিট অনুমোদন → ok, ডেমো ওয়ালেট 1000 → **1700**
  ⑥ savePricing → **403** বাংলা এরর ⑦ createAdmin → **403**
  ⑧ মাস্টারের data-তে অ্যাক্টিভিটি লগে দুটো ঘটনাই (master-এর
  createAdmin + admin-এর approveDeposit, সঠিক actor-সহ)
  ⑨ মাস্টার অ্যাডমিনকে নিষ্ক্রিয় করে → ⑩ ওই অ্যাডমিনের নতুন
  লগইন **401** (জেনেরিক) ⑪ পুরনো কুকি দিয়েও data **401**
  (সেশন রেকর্ড থেকে কাটা পড়েছে) ⑫ কুকি ছাড়া অ্যাকশন 401
  ⑬ অ্যাক্টিভিটিতে নিষ্ক্রিয়-করার ঘটনাও লগ হয়েছে। স্মোক শেষে
  data/store.json ব্যাকআপ থেকে হুবহু রিস্টোর (diff যাচাই)।
- যাচাই হয়নি: ব্রাউজারে /super-এর অ্যাডমিন-টিম UI-এর ক্লিক-ফ্লো
  ও ভিজ্যুয়াল চেক (আগের ফেজগুলোর মতোই এই স্যান্ডবক্সে Chromium
  নেই — UI ঠিক যে API কল করে, সেই API-ই স্মোকে পুরো যাচাই হয়েছে);
  আসল Supabase-এ নতুন দুই টেবিল (fake PostgREST-এ রাউন্ড-ট্রিপ
  হয়েছে; লাইভে setup SQL একবার রান করতে হবে)।

## Phase 9 — পূর্ণ প্রোডাক্ট সিস্টেম + মিডিয়া লাইব্রেরি + পেজে প্রোডাক্ট সংযুক্তি

মালিকের অভিযোগ: SaaS-এ প্রোডাক্ট ছিল শুধু নাম/দাম/একটা ছবি —
মিডিয়া লাইব্রেরি বা ছবি আপলোড ছিল না, পেজে প্রোডাক্ট ঠিকমতো
সংযুক্ত করার উপায় ছিল না, এডিট ছিল দুর্বল। এই ফেজে ডেমো
সিস্টেমের (nextjs-landing-demo) প্রোডাক্ট অভিজ্ঞতাই মাপকাঠি —
একই ফিল্ড, একই ভ্যালিডেশন ক্যাপ, একই ভ্যারিয়েশন-দামের নিয়ম,
প্রতি-tenant আকারে।

### ডাটা মডেল
- **প্রোডাক্ট** (store resource `products`; Supabase `saas_products`):
  নতুন ফিল্ড — `subtitle`, `description`, `regularPrice`
  (স্ট্রাইক-থ্রু দাম; `price` = অফার দাম), `images[]` (গ্যালারি;
  প্রথমটাই মূল ছবি, `imageUrl` তার মিরর — দুটো সবসময় সিঙ্ক),
  `variants` (ডেমোর মডেল: `[{name, options:[{label, price_delta,
  sku}]}]`), `stock` (null = হিসাব নেই/অসীম), `status`
  ('active'|'hidden'), `sort`। পুরনো রেকর্ড পড়ার সময় ডিফল্টে
  ভরে যায় (images ← imageUrl, status ← 'active', stock ← null) —
  পুরনো প্রোডাক্ট আগের মতোই বিক্রি হয়।
- **পেজ** (Supabase `saas_pages.product_ids` jsonb): নতুন
  `productIds` — সংযুক্ত প্রোডাক্টের ক্রমানুসারী তালিকা (ডেমোর
  page_products জয়েন-টেবিলের বদলে SaaS-এর JSON-কলাম প্যাটার্নে
  পেজ রেকর্ডেই; sections/custom_domain-এর মতোই)।
- **মিডিয়া** (নতুন store resource `media`; Supabase `saas_media`):
  `{ id, userId, name, url, path (storage-রিলেটিভ পাথ), size,
  contentType, createdAt }` — প্রতি-tenant রেকর্ড; পিকারে কেউ
  অন্যের ছবি দেখে না।

### মাইগ্রেশন নিয়ম (পেজ → প্রোডাক্ট) — lib/products.js resolvePageProducts
- `page.productIds` অখালি থাকলে → **সংযুক্ত মোড**: ওই ক্রমেই
  শুধু সংযুক্ত প্রোডাক্টগুলো পেজে বিক্রি হয়; মুছে-যাওয়া id
  স্কিপ হয়; একটাও resolve না হলে নিচের লিগ্যাসিতে ফলব্যাক।
- নাহলে → **লিগ্যাসি মোড**: আগের `page.productId`-র একক
  প্রোডাক্ট (সব বিদ্যমান পেজ অপরিবর্তিত আচরণে চলবে)।
- দুই মোডেই `status: 'hidden'` প্রোডাক্ট স্টোরফ্রন্ট/অর্ডারে
  আসে না (orderableProducts)।

### স্টোরেজ ও SQL (supabase-saas-setup.sql, সব idempotent)
- `saas_products`-এ নতুন কলামগুলো create-এ + `add column if not
  exists`; `saas_pages.product_ids`; নতুন টেবিল `saas_media`।
- **Storage বাকেট**: `insert into storage.buckets ('saas-media',
  public) on conflict do nothing` — ছবির বাইট Supabase মোডে এই
  বাকেটে `<userId>/<file>` পাথে যায় (service_role REST)।
  **SQL রান হওয়ার আগেও সাইট ভাঙে না**: বাকেট না থাকলে আপলোড
  শুধু পরিষ্কার বাংলা এররে ("মিডিয়া স্টোরেজ এখনো চালু হয়নি")
  থামে, কোনো রেকর্ড তৈরি হয় না।
- JSON/লোকাল মোডে বাইট যায় store ফাইলের পাশে
  `uploads/<userId>/`-তে, সার্ভ হয় `/api/media/file/[userId]/
  [name]` রুটে (নাম/আইডির কঠোর শেপ-যাচাই — path traversal অসম্ভব)।
- আপলোড যাচাই: শুধু JPG/PNG/WebP/GIF, সর্বোচ্চ **5 MB**
  (lib/media.js validateUpload)।

### দাম গণনা (সার্ভার-সাইড, lib/products.js)
- `priceOrderLine`: পেজের sellable তালিকা থেকে প্রোডাক্ট বাছাই
  (productId না পাঠালে প্রথমটি — লিগ্যাসি ফর্মের আচরণ),
  `resolveVariant` — ডেমোর নিয়ম: **প্রতিটা ভ্যারিয়েশন গ্রুপের
  বৈধ অপশন বাধ্যতামূলক**, unit = অফার দাম + Σ price_delta,
  qty 1–99 ক্ল্যাম্প, আইটেম স্ন্যাপশটে `variant` টেক্সট
  ("ওজন: ১ কেজি")। ক্লায়েন্টের পাঠানো দাম কখনো পড়া হয় না।
- অর্ডার রুট ও ইনকমপ্লিট-ক্যাপচার রুট — দুটোই এখন এই একই
  recompute ব্যবহার করে (আগে দুটোই শুধু একক productId পড়ত)।
  প্রোটেকশন/কুলডাউন/Telegram/কনভার্সন লজিক অপরিবর্তিত।
  ক্যাপচারে প্রোডাক্ট/ভ্যারিয়েশন মিললে না — লিড তবু সেভ হয়
  (আইটেম ছাড়া), ফোন নম্বরই রিকভারির মূল্য।
- স্টক: ডেমোর মতোই **শুধু প্রদর্শন** — অর্ডারে ব্লক হয় না।

### নতুন ফাইল
- `lib/products.js` — প্রোডাক্ট সেমান্টিকস (pure): cleanProductInput
  (ডেমোর ক্যাপ: গ্যালারি ≤12, গ্রুপ ≤5, অপশন ≤12, পূর্ণ-সংখ্যা
  টাকা), parseImages/parseVariants, publicProduct,
  discountPercent, resolveVariant, priceOrderLine,
  resolvePageProducts, orderableProducts
- `lib/media.js` — আপলোড যাচাই + স্টোরেজ লেয়ার (Supabase
  Storage REST / লোকাল ফাইল, graceful degradation)
- `components/MediaPicker.js` — ডেমোর পিকার পোর্ট (নিজের
  লাইব্রেরি, মাল্টি-সিলেক্ট, ভেতর থেকেই আপলোড)
- `app/api/me/upload/route.js` — এক ফাইল/রিকোয়েস্ট আপলোড →
  স্টোরেজ + মিডিয়া রেকর্ড
- `app/api/me/media/route.js` — নিজের মিডিয়া তালিকা/মুছুন
  (রেকর্ড + বাইট)
- `app/api/media/file/[userId]/[name]/route.js` — লোকাল মোডের
  আপলোড সার্ভিং
- `app/dashboard/media/page.js` — মিডিয়া লাইব্রেরি পেজ
  (গ্রিড, আপলোড, লিংক কপি, মুছুন)
- `app/dashboard/products/ProductForm.js` — পূর্ণ প্রোডাক্ট ফর্ম
  (ডেমোর কাঠামো: বেসিক + গ্যালারি ম্যানেজার + ভ্যারিয়েশন
  এডিটর; লাইভ ছাড়ের %)
- `app/dashboard/products/new/page.js`,
  `app/dashboard/products/[id]/edit/page.js` — যোগ/এডিট পেজ
- `tests/phase9.test.mjs` — নতুন ৮টি টেস্ট

### বদলেছে
- `lib/store.js` — productFromRow/productToRow (নতুন ফিল্ড +
  লিগ্যাসি ডিফল্ট), createProduct (পূর্ণ শেপ; পুরনো কলারও চলে),
  updateProductForUser (জেনেরিক প্যাচ; গ্যালারি বদলালে imageUrl
  পুনঃderive), page productIds (fromRow/toRow/createPage),
  media রিসোর্স (createMedia/listMediaByUser/getMediaByIdForUser/
  deleteMediaForUser, EMPTY.media)
- `lib/templates.js` — offer ডিফল্টে আসল regularPrice (না থাকলে
  আগের ×1.4), gallery ডিফল্টে প্রোডাক্টের পুরো গ্যালারি
- `lib/order-export.js` — invoice লাইনে variant টেক্সট
- `app/api/me/[resource]/route.js` — products POST/PATCH
  cleanProductInput দিয়ে যাচাই; pages POST-এ productIds
  (মালিকানা যাচাইসহ), PATCH-এ productIds (অন্যের প্রোডাক্ট
  সংযুক্ত করা রিজেক্ট)
- `app/api/public/order/route.js` — priceOrderLine দিয়ে
  sellable-সেট থেকে মূল্য; ভুল প্রোডাক্ট/ভ্যারিয়েশন → 400 বাংলা
- `app/api/public/incomplete/route.js` — একই recompute; payload-এ
  productId/variants গ্রহণ
- `app/s/[slug]/page.js` — orderableProducts দিয়ে sellable সেট;
  OrderForm-এ publicProduct তালিকা
- `components/SectionRenderer.js` — hero/offer/gallery-তে
  প্রোডাক্ট ফলব্যাক (সাবটাইটেল, গ্যালারি, আসল regularPrice);
  orderForm সেকশনে প্রোডাক্ট তালিকা পাস
- `components/OrderForm.js` — একাধিক প্রোডাক্টে রেডিও চুজার,
  ভ্যারিয়েশন সিলেক্ট (ডেল্টাসহ দাম), লাইভ মোট; ক্যাপচার
  payload-এ productId/variants; একক প্রোডাক্ট + ভ্যারিয়েশনহীন
  ক্ষেত্রে আগের হুবহু ফর্ম
- `app/dashboard/products/page.js` — তালিকা পুনর্লিখন
  (থাম্বনেইল, অফার + স্ট্রাইক রেগুলার + ছাড়ের % ব্যাজ, স্টক,
  স্ট্যাটাস; prompt-এডিট বাদ — এখন পূর্ণ ফর্ম পেজ)
- `app/dashboard/pages/[id]/edit/page.js` — AttachCard (সংযুক্ত
  তালিকা: যোগ/সরান/ক্রম বদল; সেভে productIds); imageUrl/images
  ফিল্ডে মিডিয়া পিকার বাটন
- `app/dashboard/layout.js` — ন্যাভে "মিডিয়া"
- `app/dashboard/orders/page.js` + `orders/[id]/invoice/page.js`
  — আইটেমের নিচে variant টেক্সট
- `app/globals.css` — Phase 9 স্টাইল (মিডিয়া মোডাল/গ্রিড,
  গ্যালারি লিস্ট, ভ্যারিয়েশন গ্রুপ, form-grid)
- `scripts/seed-demo.mjs` — ডেমো প্রোডাক্ট এখন পূর্ণ শেপে
  (সাবটাইটেল, 1250/1800, সাইজ ভ্যারিয়েশন +150)
- `supabase-saas-setup.sql` — উপরের কলাম/টেবিল/বাকেট
- `tests/supabase.test.mjs` — fake-এ saas_media + Phase 9
  রাউন্ড-ট্রিপ ২টি টেস্ট

### যাচাই (2026-12-10)
- `npm test` — **104/104 পাস** (আগের 94 + phase9 8 + supabase 2):
  ফর্ম যাচাই + ছাড়ের %, রিচ/লিগ্যাসি store রাউন্ড-ট্রিপ,
  অফার+ডেল্টা×qty মূল্য গণনা ও ভ্যারিয়েশন এরর, সংযুক্তি
  resolution + লিগ্যাসি ফলব্যাক + hidden ফিল্টার, আপলোড যাচাই
  (টাইপ/5MB) + tenant স্কোপিং + লোকাল স্টোরেজ রাউন্ড-ট্রিপ
  (traversal রিজেক্ট), অর্ডার স্ন্যাপশটে recompute; Supabase
  (fake) রিচ প্রোডাক্ট/সংযুক্তি/মিডিয়া রাউন্ড-ট্রিপ
- `npm run build` — সবুজ; নতুন রুট /api/me/upload, /api/me/media,
  /api/media/file/[userId]/[name], /dashboard/media,
  /dashboard/products/new, /dashboard/products/[id]/edit কম্পাইল
- লোকাল প্রোডাকশন সার্ভারে curl স্মোক (ডেমো tenant): ① লগইন ok
  ② ছোট PNG আপলোড → ok, tenant-প্রিফিক্স URL; ফাইল GET → 200
  image/png ③ টেক্সট ফাইল আপলোড → বাংলা এররে রিজেক্ট ④ গ্যালারি
  (আপলোড-করা ছবি + URL) + ওজন ভ্যারিয়েশন (+200) সহ প্রোডাক্ট
  তৈরি → পূর্ণ শেপ ফিরেছে ⑤ পেজে সংযুক্ত (PATCH productIds) ok
  ⑥ পাবলিক পেজে প্রোডাক্টের নাম + **৳900** অফার + স্ট্রাইক
  **৳1500**; OrderForm-এর payload-এ পুরো গ্যালারি/ভ্যারিয়েশন
  ⑦ ভ্যারিয়েশন "১ কেজি" × 2 অর্ডার → মোট **৳2200** =
  (900+200)×2, স্ন্যাপশটে variant "ওজন: ১ কেজি" ⑧ ভুয়া
  ভ্যারিয়েশন অর্ডার → 400 বাংলা এরর। স্মোক শেষে
  data/store.json ব্যাকআপ থেকে রিস্টোর + data/uploads মোছা।
- যাচাই হয়নি: আসল Supabase Storage-এ আপলোড (লাইভে setup SQL
  আবার রান করে বাকেট তৈরি হলে তবেই পরীক্ষা সম্ভব — তার আগে
  আপলোড graceful বাংলা এরর দেবে, পরিকল্পনা অনুযায়ী); ব্রাউজারে
  ড্যাশবোর্ড UI-এর ক্লিক-ফ্লো/ভিজ্যুয়াল (এই স্যান্ডবক্সে
  Chromium নেই — UI ঠিক যে API কল করে, সেই API-ই স্মোকে যাচাই
  হয়েছে)।

## Phase 10 — পূর্ণ চেকআউট (প্রোডাক্ট কার্ড + ডেলিভারি এরিয়া + ফ্রি ডেলিভারি) + থ্যাংক-ইউ পেজ

ডেমো সিস্টেমের (nextjs-landing-demo) CheckoutForm-ই মাপকাঠি —
একই চেকআউট আচরণ, প্রতি-tenant আকারে। আগের orderForm সেকশন/
পাবলিক অর্ডার ফ্লো-ই আপগ্রেড হয়েছে; কোনো সমান্তরাল সিস্টেম নয়।

### ডাটা মডেল
- **পেজ** (`pages`; Supabase `saas_pages`): নতুন jsonb কলাম
  `delivery` — `{ inside, outside, freeDelivery: { enabled,
  type: 'qty'|'amount'|'product', threshold, productIds } }`।
  `null` = ডিফল্ট (ঢাকার ভিতরে ৳60 / ঢাকার বাইরে ৳120, ফ্রি
  ডেলিভারি বন্ধ)। SQL: `supabase-saas-setup.sql`-এ create table-এ
  কলাম + `alter table … add column if not exists delivery jsonb`
  (idempotent)।
- অর্ডার রেকর্ডের shape অপরিবর্তিত: `items[]` স্ন্যাপশটে সব
  লাইন, `productId` = প্রথম লাইন, `quantity` = সব লাইনের যোগফল,
  `total` = সাবটোটাল + ডেলিভারি চার্জ।

### নতুন ফাইল
- `lib/checkout.js` (pure, server+client দুই জায়গাতেই চলে):
  `DELIVERY_AREAS` (ডেমোর হুবহু লেবেল), `getPageDelivery(page)`
  (ডিফল্ট-ভরা কার্যকর কনফিগ; অকেজো stored মান কখনো চেকআউট
  ভাঙে না), `cleanDeliveryInput(input, ownProductIds)`
  (এডিটর/API ভ্যালিডেশন; product-টাইপ রুলে অন্যের প্রোডাক্ট
  আইডি বাদ), `priceOrderLines(products, rawLines)` (multi-line
  পুনঃহিসাব — Phase 9-এর `priceOrderLine`-এর উপর; variation
  delta + অফার দাম; client-পাঠানো price/total উপেক্ষিত —
  লাইন shape-এই দামের ফিল্ড নেই; সাশ্রয় = Σ max(0,
  regularPrice−unitPrice)×qty), `isFreeDelivery(rule, lines,
  subtotal)` (qty = মোট পরিমাণ ≥ threshold; amount = সাবটোটাল
  ≥ threshold; product = কার্টে rule-এর প্রোডাক্ট; ডেমোর
  `freeDeliveryFromPage`/`isFreeDelivery`-র হুবহু নিয়ম —
  threshold>0 ছাড়া রুল কার্যকর হয় না), `computeDelivery`
  (এরিয়া চার্জ / ফ্রি হলে 0; areaId না থাকলে legacy 0 —
  Phase 10-পূর্ব ফর্ম/টেস্টের আচরণ অটুট), `thankYouSummaryFor
  (raw, slug)` (sessionStorage summary-র slug-মিল + shape
  যাচাই)।
- `app/s/[slug]/thank-you/page.js` + `components/ThankYou.js`:
  ডেমোর /thank-you মডেল — অর্ডার ফর্ম server-তৈরি `summary`
  sessionStorage-এ (`saas_last_order`) রেখে নেভিগেট করে;
  থ্যাংক-ইউ শুধু slug-মেলা summary-ই দেখায় (order id দিয়ে
  কোনো fetch নেই → অন্য কাস্টমারের অর্ডার enumeration
  অসম্ভব)। কনফার্ম মেসেজ, আইটেম/সাবটোটাল/এরিয়া/ডেলিভারি/
  সাশ্রয়/মোট, fbq Purchase (pixel থাকলে, eventID = orderId),
  "আরো কিনুন" ব্যাক লিংক (shop host-এ `/`, root-এ
  `/s/<slug>`); summary না থাকলে fallback ভিউ।

### বদলানো ফাইল
- `components/OrderForm.js` (পূর্ণ পুনর্লিখন): প্রতি attached
  প্রোডাক্টের কার্ড (ছবি/নাম/অফার দাম + স্ট্রাইক regular),
  variation chips কার্ডের ভিতরে, প্রতি-কার্ড quantity stepper
  (1–10, ডেমোর ক্যাপ)। **সিলেকশন মোড প্রোডাক্ট-সংখ্যা থেকে
  নির্ধারিত** (ডেমোর per-page `selection_mode`-এর বদলে ইচ্ছাকৃত
  সরলীকরণ): 1টি প্রোডাক্ট = single মোড (একটাই সিলেক্টেড কার্ড
  + stepper); >1 = multi মোড (checkbox + প্রতি-কার্ড stepper,
  এক অর্ডারে একাধিক প্রোডাক্ট)। ডেলিভারি এরিয়া বাটন (পেজের
  চার্জসহ), ফ্রি-ডেলিভারি হিন্ট/প্রযোজ্য নোট, লাইভ সামারি
  (লাইনসমূহ, সাবটোটাল, ডেলিভারি চার্জ/ফ্রি, মোট সাশ্রয় >0
  হলে, সর্বমোট), সাবমিট বাটনে লাইভ টোটাল; ফোন লাইভ ফিডব্যাক
  + প্রোটেকশন পপআপ + 6B ক্যাপচার (এখন items[] পাঠায়) আগের
  মতোই। সফল অর্ডারে summary sessionStorage-এ রেখে
  `/thank-you` (shop host) বা `/s/<slug>/thank-you`-তে যায়।
- `app/api/public/order/route.js`: `items[]` (বা legacy একক
  লাইন) → `priceOrderLines` পুনঃহিসাব → `computeDelivery`
  (পেজের রুলসহ) → total = সাবটোটাল + চার্জ; response-এ
  server-তৈরি `summary` যোগ। Phase 6A প্রোটেকশন/কুলডাউন
  অপরিবর্তিত।
- `app/api/public/incomplete/route.js`: ক্যাপচার এখন `items[]`
  নেয় (legacy একক লাইন fallback); subtotal একই
  `priceOrderLines` দিয়ে পুনঃহিসাব; অমীমাংসিত লাইন হলে লিড
  আগের মতোই আইটেম ছাড়া সেভ হয়।
- `lib/products.js`: `priceOrderLine` এখন `parseVariants`-এর
  helper দিয়ে variation মেলায় (আচরণ একই) যাতে
  `lib/checkout.js` একই নিয়ম শেয়ার করে; `parseVariants`
  export হয়েছে।
- `lib/store.js`: page ম্যাপিংয়ে `delivery` (দুই backend);
  `createPage` `delivery` নেয়।
- `app/api/me/[resource]/route.js`: pages POST/PATCH-এ
  `delivery` — মালিকের প্রোডাক্ট আইডি দিয়ে
  `cleanDeliveryInput` ভ্যালিডেশন; PATCH-এ `null` = ডিফল্টে
  ফেরত।
- `app/s/[slug]/page.js` + `components/SectionRenderer.js`:
  `getPageDelivery(page)` orderForm-এ prop হিসেবে যায়।
- `middleware.js`: shop host-এ `/thank-you` →
  `/s/<slug>/thank-you` rewrite (root-ডোমেইন redirect-এর আগে)।
- `app/dashboard/pages/[id]/edit/page.js`: DeliveryCard —
  inside/outside চার্জ, ফ্রি-ডেলিভারি টগল + ধরন (qty/amount/
  product) + threshold + প্রোডাক্ট চেকবক্স; মূল সেভ বাটনেই
  PATCH হয়।
- `app/globals.css`: Phase 10 ব্লক — `co-*` চেকআউট কার্ড/
  stepper/chips/এরিয়া/সামারি + `thanks-*` স্টাইল।
- `supabase-saas-setup.sql`: `saas_pages.delivery jsonb`।

### যাচাই
- টেস্ট: **114/114** (আগের 104 + নতুন 10) — `tests/
  phase10.test.mjs` (9): delivery ডিফল্ট/ওভাররাইড, ইনপুট
  ভ্যালিডেশন + ownership ফিল্টার, multi-line variation হিসাব
  + সাশ্রয়, tampered price/total উপেক্ষা, free-delivery
  তিন মোড, computeDelivery (এরিয়া/ফ্রি/legacy), store
  round-trip + tenant isolation, thank-you slug-scoping;
  `tests/supabase.test.mjs`-এ delivery round-trip (1)।
- `npm run build` সবুজ (`/s/[slug]/thank-you` রুটসহ)।
- লোকাল production smoke (port 3100, curl; store backup
  restore করা হয়েছে): ডেমো tenant-এ 2 প্রোডাক্ট (মধু
  ৳900/1500, ওজন variation +200; ঘি ৳500) attach + delivery
  (60/120, free ≥ ৳5000 amount) সেট → (1) 2×মধু(১ কেজি) +
  1×ঘি, ঢাকার বাইরে, **tampered client total=1** → server
  summary সাবটোটাল 2700, ডেলিভারি 120, **মোট 2820**, সাশ্রয়
  800 — হাতে-হিসাব হুবহু; stored order-ও total 2820, items 2।
  (2) 5×মধু(১ কেজি) = 5500 ≥ threshold → ডেলিভারি **0**, মোট
  5500। (3) legacy একক-লাইন (areaId ছাড়া) → মোট 1000,
  ডেলিভারি 0 (পূর্বের আচরণ)। (4) incomplete capture items[]
  দিয়ে: client subtotal 1 পাঠালেও stored subtotal **2200**
  (variationসহ পুনঃহিসাব)। (5) `/s/demo-shop` 200 — নতুন
  কার্ড/এরিয়া UI SSR-এ আছে; `/s/demo-shop/thank-you` 200।
- **Browser-এ অযাচাইকৃত:** থ্যাংক-ইউর আসল কনটেন্ট
  client-side sessionStorage থেকে রেন্ডার হয় (SSR-এ খালি
  shell) — এই প্রজেক্টের প্রতিষ্ঠিত প্যাটার্ন অনুযায়ী
  curl দিয়ে শুধু route 200 যাচাই হয়েছে; Summary-র
  slug-scoping লজিক unit test-এ আচ্ছাদিত। Subdomain/
  custom-domain host-এ `/thank-you` rewrite একই middleware
  পথ — লাইভ host-এ পরীক্ষা হয়নি।

## Phase 11 — ইম্পোর্টযোগ্য টেমপ্লেট: Salat Hijab + Watch (ডিজাইন স্পেক অনুযায়ী) + টেমপ্লেট পিকার

সোর্স: মালিকের লাইভ পেজ দুটি — lp.webersayaf.com/salat-hijab ও
/watch; কর্তৃত্বপূর্ণ স্পেক `~/workspace/research_notes/
saas-templates/DESIGN-SPEC.md`। দুটোই এখন ড্যাশবোর্ডের "নতুন পেজ"
ফ্লো থেকে **প্রিভিউ দেখে ইম্পোর্ট** করা যায়; ইম্পোর্টের পর প্রতিটি
সেকশন বিদ্যমান Phase 4 এডিটরেই বদলানো/লুকানো/সরানো/মোছা যায়।

### মূল নীতি (স্পেকের সতর্কতা অনুযায়ী)
- **সব দাম/ছবি প্রোডাক্ট থেকে বাইন্ড হয়** — টেমপ্লেট কপিতে কোনো
  দাম হার্ডকোড নয়। সোর্স পেজে হিরোতে ২,০৫০ আর চেকআউটে ১,২৫০-র
  যে গরমিল ছিল, এই বাইন্ডিংয়ে তা অসম্ভব।
- **ফ্রি-ডেলিভারি ব্যানার শুধু তখনই দেখায় যখন পেজের আসল
  free-delivery রুল (Phase 10) চালু** — সোর্স Watch পেজের "ফ্রি
  ডেলিভারি" ব্যানারটি তার চেকআউটে ছিল না; এখানে কপি নয়, নিয়ম।
- **যোগাযোগের নম্বর শপের সেটিংস থেকে** (protection-এর support
  phone + incomplete-এর business WhatsApp) — সোর্সের মতো একই
  নম্বর দুই বাটনে হার্ডকোড নয়। নম্বর সেট না থাকলে সেকশনটি
  দেখায়ই না।

### নতুন সেকশন type (৪টি — স্পেক §৩)
- `problemSolution` — সমস্যা (টিন্টেড ব্লক, ✗ বক্স) → সমাধান
  (আলাদা টিন্ট, ✓ বক্স); ফিল্ড: problemTitle/problems/
  solutionTitle/solutions (লাইন-লিস্ট)
- `ctaBanner` — ঐচ্ছিক headline + বড় CTA বাটন (#order-এ স্ক্রল);
  Watch টেমপ্লেটে ৩ বার — ওই টেমপ্লেটের স্বাক্ষর প্যাটার্ন
- `contact` — শিরোনাম + WhatsApp (wa.me) ও কল (tel:) বাটন;
  নম্বর উপরের নিয়মে শপ সেটিংস থেকে
- `colorOptions` — প্রোডাক্টের ভ্যারিয়েশন গ্রুপ (কালার গ্রুপ
  থাকলে সেটি, নইলে প্রথমটি) থেকে পিল + প্রোডাক্ট ছবির ক্যারোসেল;
  এডিটরে শুধু শিরোনাম বদলানো যায়, অপশন বাইন্ড হয়

### বিদ্যমান সেকশনের আপগ্রেড
- `hero` — ঐচ্ছিক `badgeText` পিল ব্যাজ (খালি = আগের মতোই)।
  সাবটেক্সট: stored মান (খালি হলেও) অগ্রাধিকার পায় — Watch-এর
  পিচ হেডলাইনে থাকায় সাবটেক্সট লাইন বাদ দেওয়া যায় (আগের
  product-subtitle ফলব্যাক শুধু key-বিহীন legacy ডেটায়)
- `benefits` — `mode`: checklist (আগের ✅ লিস্ট, ডিফল্ট) /
  icons (⭐ সারি) / trust (৪টি আইকন বক্সের গ্রিড)
- `gallery` — `mode`: grid (ডিফল্ট) / carousel (নতুন client
  কম্পোনেন্ট `ImageCarousel` — 1:1 স্কয়ার ছবি, তীর + ডট)
- `offer` — **আসল টিকিং কাউন্টডাউন** (নতুন client কম্পোনেন্ট
  `OfferCountdown`): `countdownHours > 0` = রোলিং HH:MM:SS
  টাইমার, `endsAtMidnight` = মধ্যরাত পর্যন্ত; `countdownLabel`;
  ফ্রি-ডেলিভারি ব্যানার (উপরের নিয়মে); থিমযুক্ত পেজে বড়
  দাম-টাইপোগ্রাফি ও থিম-রঙ

### থিম ও ক্রোম
- `lib/templates.js`-এ `THEMES` + `getTheme(templateId)`: salat
  (primary #f17909, accent #ff2020, সমস্যা/সমাধান টিন্ট) ও
  watch (primary #ec592d, accent #201410, gold #ecc02d)। পুরনো
  টেমপ্লেট = default থিম — রেন্ডারিং হুবহু আগের মতো।
- নতুন `components/PageShell.js` — থিম CSS ভ্যারিয়েবল
  (.tpl-themed), কপিরাইট ফুটার লাইন (শপের নামে বাইন্ড; পুরনো
  টেমপ্লেটে আগের COD লাইনই), মোবাইলে sticky "অর্ডার করুন"
  বাটন। Hind Siliguri ফন্ট রুট লেআউটে আগেই গ্লোবালি লোড হয়;
  থিমযুক্ত পেজে ফন্ট-স্ট্যাক ইনলাইনেও পিন করা।
- টেমপ্লেট স্ট্যাক (স্পেকের ক্রম হুবহু):
  salat-hijab = hero(badge) → gallery(carousel) →
  benefits(trust) → problemSolution → ctaBanner → offer →
  benefits(checklist) → contact → orderForm;
  watch = hero(pill) → benefits(icons) → ctaBanner →
  benefits(checklist) → ctaBanner → colorOptions →
  offer(countdown 2.5h) → ctaBanner(closing) → orderForm →
  contact। `buildSections` এখন `{type, data}` এন্ট্রি সাপোর্ট
  করে (data অবজেক্ট বা product-ফাংশন; সেকশন ডিফল্টের ওপর
  merge — দাম/ছবি সবসময় ডিফল্ট অর্থাৎ প্রোডাক্ট থেকেই)।

### টেমপ্লেট পিকার + প্রিভিউ রুট
- `app/dashboard/pages/page.js` — টেমপ্লেটের select বদলে
  **কার্ড গ্রিড**: প্রতিটি কার্ডে আসল টেমপ্লেটের **লাইভ স্কেলড
  প্রিভিউ (iframe, scale 0.25)**, নাম, বাংলা বর্ণনা, দুটি নতুন
  টেমপ্লেটে "নতুন" চিপ; কার্ডে ক্লিক = সিলেক্ট, তারপর আগের
  মতোই "পেজ তৈরি করুন" (ইম্পোর্ট)।
- নতুন রুট `app/preview/[templateId]` — একই রেন্ডারার/থিম দিয়ে
  **আসল ডিজাইনের প্রিভিউ**, স্ট্যাটিক ডেমো ডেটায়
  (`lib/preview-data.js` — SVG data-URI ছবি, তাই অফলাইনেও পূর্ণ
  রেন্ডার; Watch প্রিভিউতে ডেমো free-delivery রুল চালু রেখে
  ব্যানারটি সৎভাবে দেখানো হয়েছে)। পেছনে কোনো শপ নেই — ফর্মের
  slug অস্তিত্বহীন, অর্ডার করা যায় না, কোনো tenant ডেটা পড়া
  হয় না; পেজে প্রিভিউ ব্যানার + noindex।

### নতুন ফাইল
- `components/OfferCountdown.js`, `components/ImageCarousel.js`,
  `components/PageShell.js`
- `lib/preview-data.js`
- `app/preview/[templateId]/page.js`
- `tests/phase11.test.mjs` — নতুন ১০টি টেস্ট
- `screenshots/preview-salat-hijab.png`,
  `screenshots/preview-watch.png` — প্রিভিউ রুটের আসল স্ক্রিনশট
  (মোবাইল 420px, headless Chrome)

### বদলেছে
- `lib/templates.js` — ৪টি নতুন সেকশন + hero/offer/benefits/
  gallery ডিফল্টে নতুন ফিল্ড (badgeText, mode, countdown*,
  freeDeliveryText — সব ডিফল্টে পূর্বাবস্থা), THEMES/getTheme,
  ২টি নতুন টেমপ্লেট, buildSections-এ {type, data} সাপোর্ট
- `components/SectionRenderer.js` — theme/contact prop; hero
  ব্যাজ + সাবটেক্সট নিয়ম; benefits ৩ মোড; gallery carousel;
  offer কাউন্টডাউন + ফ্রি-ডেলিভারি ব্যানার + থিম-রঙ; ৪টি নতুন
  case
- `app/s/[slug]/page.js` — PageShell দিয়ে র‍্যাপ (ফুটার সেখানে
  সরে গেছে), theme + contact (শপ সেটিংস) prop
- `app/dashboard/pages/page.js` — পিকার কার্ড গ্রিড (উপরে)
- `app/dashboard/pages/[id]/edit/page.js` — নতুন ফিল্ডগুলোর
  বাংলা লেবেল (badgeText/mode/countdown*/problem*/solution*/
  whatsappText/callText…) + cleanSections-এ countdownHours
  সংখ্যা-রূপান্তর। নতুন সেকশনগুলো বিদ্যমান এডিটরেই পুরোপুরি
  এডিটযোগ্য (লাইন-লিস্ট/টেক্সট/নম্বর ফিল্ড, লুকান/সরান/মুছুন)
- `app/globals.css` — Phase 11 ব্লক: .tpl-badge, থিমযুক্ত
  .btn/.big-order-btn ওভাররাইড, কাউন্টডাউন বক্স, benefits
  মোড, carousel, problem/solution, contact, colour pills,
  sticky order বাটন, পিকার কার্ড, প্রিভিউ ব্যানার

### যাচাই (2026-12-10)
- `npm test` — **124/124 পাস** (আগের 114 + phase11 10): নতুন
  type ক্যাটালগে, ডিফল্ট ফিল্ড, দুই টেমপ্লেটের স্ট্যাক স্পেকের
  ক্রমে হুবহু, দাম/ছবি/ব্যাজ বাইন্ডিং, sanitize রাউন্ড-ট্রিপে
  নতুন সেকশন অক্ষত, theme resolution (salat/watch/default/
  অজানা), পুরনো ৩ টেমপ্লেট অপরিবর্তিত
- `npm run build` — সবুজ; নতুন রুট /preview/[templateId]
  কম্পাইল হয়েছে
- লোকাল প্রোডাকশন স্মোক (curl; demo tenant): ① API দিয়ে
  salat প্রোডাক্ট (৳2050/2400) + salat-hijab পেজ → পাবলিক
  পেজে badge, carousel, trust-row, **"আপনার সমস্যা" →
  "আমাদের সমাধান" ক্রম**, দাম ৳2050/৳2400 বাইন্ড, থিম ভ্যার
  #f17909, sticky বাটন, কপিরাইট ফুটার ② watch প্রোডাক্ট
  (৳999/1200, কালার ভ্যারিয়েশন) + watch পেজ → badge, icons
  মোড, **"উপলব্ধ কালার" + Silver/Brown Leather পিল কাউন্টডাউনের
  আগে**, লেবেল "অফারটি শেষ হতে বাকি:", দাম বাইন্ড, **রুল বন্ধ
  থাকায় ফ্রি-ডেলিভারি ব্যানার নেই** ③ settings PATCH-এ শপের
  নম্বর বসানোর পর contact সেকশনে wa.me/880… + tel: লিংক
  (তার আগে সেকশন অদৃশ্য) ④ ড্যাশবোর্ড পেজ-তালিকায় পিকার
  কার্ড (৫ টেমপ্লেট + প্রিভিউ iframe) ⑤ /preview/salat-hijab,
  /preview/watch, /preview/classic-sales — 200 + সিগনেচার
  ব্লক + প্রিভিউ ব্যানার; Watch প্রিভিউতে (ডেমো রুল চালু)
  ফ্রি-ডেলিভারি ব্যানার দৃশ্যমান ⑥ এডিটর পেজ 200। স্মোক শেষে
  data/store.json ব্যাকআপ থেকে হুবহু রিস্টোর (diff যাচাই)।
- স্ক্রিনশট: headless Chrome (puppeteer cache-এর
  chrome-headless-shell) দিয়ে দুটি প্রিভিউর পূর্ণ স্ক্রিনশট
  নেওয়া ও চোখে যাচাই করা হয়েছে — থিমের রঙ, টিন্টেড
  সমস্যা/সমাধান ব্লক, ক্যারোসেল, কালার পিল, **লাইভ টিকিং
  কাউন্টডাউন (02:29:53)**, sticky বাটন সব ঠিকঠাক। Watch হিরোতে
  পিচ-লেখা দ্বিগুণ ছাপার একটি ত্রুটি স্ক্রিনশটেই ধরা পড়ে ও
  ঠিক করা হয়েছে (উপরের সাবটেক্সট নিয়ম)।

### আবিষ্কৃত পূর্ববর্তী সমস্যা (এই ফেজের নয় — সিদ্ধান্ত বাকি)
- **বাংলা স্লাগের পাবলিক পেজ 404:** অটো-স্লাগ বাংলা টাইটেল
  থেকে বাংলা হয় (যেমন "স্মোক-হিজাব-শপ"), কিন্তু `/s/<বাংলা
  স্লাগ>` production ও dev — দুই মোডেই 404 দেয় (ASCII স্লাগ
  ঠিকঠাক 200; store লুকআপ সরাসরি Node-এ সফল — অর্থাৎ Next-এর
  params ডিকোডিংয়ে বাংলা অক্ষর store-এর স্ট্রিংয়ের সঙ্গে
  মেলে না)। Phase 1 থেকেই আছে; আগের সব স্মোক ASCII স্লাগ
  (demo-shop) ব্যবহার করায় ধরা পড়েনি। এই ফেজের স্মোকেও
  তাই স্পষ্ট ASCII স্লাগ দেওয়া হয়েছে। সম্ভাব্য ফিক্সের দিক:
  পেজে slug-এর Latin-1→UTF-8 মেরামত বা স্লাগ তৈরিতে ASCII
  ট্রান্সলিটারেশন — আলাদা ফেজে সিদ্ধান্ত নিয়ে করা উচিত।
  (Vercel প্রোডাকশনে আচরণ আলাদা কিনা যাচাই হয়নি।)
- নোট: `next dev` চালালে `.next` প্রোডাকশন বিল্ড নষ্ট হয়
  (static asset 400) — স্মোকের মাঝখানে একবার ঘটেছিল, পুনরায়
  `npm run build` করে ঠিক করা হয়েছে।

## Phase 12 — বাংলা স্লাগ 404 ফিক্স (Phase 11-তে আবিষ্কৃত পূর্ববর্তী বাগ)

### মূল কারণ (যাচাইকৃত)
Next.js 15.5 ডায়নামিক রুট প্যারাম পেজের হাতে **percent-encoded
অবস্থায়ই** দেয় — `/s/<বাংলা>`-তে `params.slug` আসে আক্ষরিক
স্ট্রিং `"%E0%A6%B8%E0%A7%8D…"` হয়ে (প্রোডাকশন সার্ভারে লগ করে
নিশ্চিত করা হয়েছে)। স্টোরে স্লাগ থাকে ডিকোডেড ইউনিকোডে, তাই
`getPageBySlug`-এর strict তুলনা কখনোই মিলত না → 404। ASCII
স্লাগে এনকোডিং নেই বলে সমস্যা ধরা পড়েনি।

### বেছে নেওয়া সমাধান: outcome 1 (বাংলা স্লাগই কাজ করবে)
স্লাগ ASCII-তে বদলানোর দরকার হয়নি — ডিকোডিং অমিলটাই একমাত্র
কারণ ছিল, আর সেটি এক জায়গায় ঠিক করলেই সব রুট সেরে যায়।

### পরিবর্তন
- `lib/store.js` — নতুন এক্সপোর্ট `normalizeSlug(slug)`:
  percent-decode (সর্বোচ্চ ৩ বার লুপ — double-encoded URL-ও
  মেলে; malformed `%` থাকলে আসল স্ট্রিংই থাকে, throw করে না)
  + trim + lowercase। স্টোরেজের স্লাগে কখনো `%` থাকে না, তাই
  ডিকোড করা সবসময় নিরাপদ। `getPageBySlug` ও `createPage` —
  দুটোই এখন এটি ব্যবহার করে, ফলে স্টোরেজ ও লুকআপের canonical
  রূপ কখনো আলাদা হতে পারে না। এই এক ফিক্সেই সেরে যায়:
  `/s/[slug]` (মেটাডেটাসহ), `/s/[slug]/thank-you`, কাস্টম-ডোমেইন
  rewrite (lookup থেকে আসা স্লাগ), অর্ডার/ইনকমপ্লিট API
  (body.slug — JSON থেকে ডিকোডেড আসে, normalize-এ অপরিবর্তিত)।
- `lib/subdomain.js` — বাংলা দোকানের সাবডোমেইন ব্রাউজারে IDNA
  A-label (`xn--…`) হয়ে Host-এ আসে; middleware রানটাইমে
  `domainToUnicode` নেই, তাই ছোট খাঁটি RFC 3492 punycode
  ডিকোডার (`punycodeDecode`) যোগ হয়েছে। `shopSlugFromHost`
  এখন `xn--` লেবেল ডিকোড করে আসল বাংলা স্লাগ ফেরত দেয়
  (malformed লেবেল = null, আগের মতোই)। ASCII/রিজার্ভড আচরণ
  অপরিবর্তিত।
- `tests/phase12.test.mjs` — নতুন ৭টি টেস্ট।

### যাচাই (2026-12-10)
- `npm test` — **131/131 পাস** (আগের 124 + phase12 7):
  normalizeSlug (encoded/decoded/double-encoded/malformed),
  slugify বাংলা রাখে, encoded প্যারাম দিয়ে পেজ লুকআপ,
  createPage-এ encoded স্লাগ canonical হয়ে জমা হয়,
  punycodeDecode Node-এর `domainToUnicode`-এর সঙ্গে ৬টি বাংলা
  নামে হুবহু মেলে, punycode Host → বাংলা স্লাগ।
- `npm run build` — সবুজ।
- লোকাল প্রোডাকশন স্মোক (curl; demo tenant): ড্যাশবোর্ড API
  দিয়ে বাংলা টাইটেল "আমার বাংলা দোকান" → অটো-স্লাগ
  `আমার-বাংলা-দোকান` → ① ব্রাউজারের মতো percent-encoded
  `/s/<...>` — **200 + পেজের কনটেন্ট** ② `/thank-you` — 200
  ③ punycode সাবডোমেইন Host (`xn--….funnelbd.com`) — rewrite
  হয়ে **200 + কনটেন্ট** ④ ফিক্সের আগে বানানো বাংলা পেজটিও
  (স্মোক-হিজাব-শপ) এখন 200 — **আলাদা মাইগ্রেশন লাগেনি**
  ⑤ ASCII demo-shop 200, অস্তিত্বহীন স্লাগ 404 — রিগ্রেশন নেই।
  স্মোক শেষে `data/store.json` ব্যাকআপ থেকে রিস্টোর করা হয়েছে।

### নোট
- Vercel প্রোডাকশনে params এনকোডেড আসে কিনা সরাসরি যাচাই হয়নি;
  normalizeSlug দুই রূপেই (encoded/decoded) কাজ করে, তাই
  আচরণ আলাদা হলেও ফিক্সটি নিরাপদ।
- কোনো SQL পরিবর্তন নেই (স্লাগ আগের মতোই `slug` কলামে)।

## Phase 13 — লাইভ সাইটের তিনটি ব্যর্থতার ফিক্স (টেমপ্লেট ইম্পোর্ট / ডিলিট-স্টেল / মিডিয়া আপলোড)

মালিক লাইভ সাইটে (funnelbd.com, Supabase ব্যাকএন্ড) পরীক্ষা করে
তিনটি ব্যর্থতা জানান। লোকাল JSON মোডে UI-এর হুবহু API কল দিয়ে
তিনটি ফ্লোই নিখুঁত চলে (স্মোক যাচাই) — অর্থাৎ বাগগুলো
Supabase-মোড/লাইভ পরিবেশেই ছিল। প্রতিটির মূল কারণ আলাদা:

### উপসর্গ ১ — টেমপ্লেট ইম্পোর্ট হয় না (কিছুই ঘটে না)
- **মূল কারণ (দুই স্তর):** (ক) লাইভ Supabase DB-তে **Phase 9-এর
  SQL ব্লক কখনো রান হয়নি** — `saas_pages.product_ids` কলাম নেই,
  অথচ `createPage` প্রতিবার ওই কলামসহ insert পাঠায় → আসল
  PostgREST 400 PGRST204 ("Could not find the 'product_ids'
  column") দেয় → store throw করে। (খ) POST /api/me/pages-এ
  কোনো try/catch ছিল না → throwটি unhandled HTML 500 হয়ে বেরোয়
  → ড্যাশবোর্ডের `res.json()` HTML-এ throw করে → create()
  নিঃশব্দে মরে — মালিক পর্দায় **কিছুই** দেখেন না। সব টেমপ্লেটই
  এভাবে ব্যর্থ (শুধু নতুন দুটি নয়)।
- **প্রমাণ:** strict fake PostgREST (স্কিমা setup SQL থেকে
  পার্স করা; অজানা কলামে PGRST204, অজানা টেবিলে 404) দিয়ে
  Phase 9-পূর্ববর্তী লাইভ-DB অনুকরণে হুবহু একই এরর
  রিপ্রোডিউস হয়েছে; পূর্ণ স্কিমায় একই কল সফল। পুরনো
  tests/supabase.test.mjs-এর fake যেকোনো কলাম মেনে নিত বলেই
  এই drift টেস্টে ধরা পড়েনি।
- **কোড ফিক্স:** [resource] রুটের সব হ্যান্ডলার `guard()`-এ
  মোড়া — যেকোনো store throw এখন বাংলা JSON 500; pages পেজের
  create() এখন `data.error` পর্দায় দেখায়। **লাইভে আসল
  আনলক:** setup SQL-এর Phase 9 ব্লকটি লাইভ DB-তে রান করতে হবে
  (idempotent ফাইল পুরোটা আবার রান করলেই হবে) — কোড দিয়ে
  অনুপস্থিত কলাম পূরণ করা যায় না; ফিক্সের কাজ হলো ব্যর্থতা
  আর কখনো নিঃশব্দ না থাকা।

### উপসর্গ ২ — ডিলিটের পর নাম পর্দায় থেকে যায়, reload লাগে
- **মূল কারণ:** GET /api/me/* রেসপন্সে **কোনো Cache-Control
  হেডারই ছিল না** (প্রোডাকশন সার্ভারে curl -I দিয়ে যাচাই)।
  ডিলিটের ঠিক পরের `load()` fetchটি ব্রাউজার তার HTTP ক্যাশ
  থেকে ডিলিট-পূর্বের তালিকাই ফেরত দেয়; manual reload ক্যাশ
  বাইপাস করে বলে তখন ঠিক দেখায়। pages/products/media/
  incomplete — সব তালিকাতেই একই অবস্থা ছিল।
- **ফিক্স:** সব tenant-API রেসপন্সে `Cache-Control: no-store`
  ([resource], media, upload, courier, domains রুটে J হেল্পার /
  NO_STORE_HEADERS); ড্যাশবোর্ডের সব fetch হেল্পারে
  `cache: 'no-store'`; ডিলিট হ্যান্ডলারগুলো এখন optimistic
  local removal + এরর চেক করে (ব্যর্থ ডিলিট আর সফল সেজে
  থাকে না)।

### উপসর্গ ৩ — মিডিয়া আপলোড হয় না
- **মূল কারণ:** Storage-এ বাইট আপলোড **সফল** হয় (বাকেট আছে,
  storeUpload-এর Storage REST কল — POST
  /storage/v1/object/saas-media/<userId>/<file>, service_role
  হেডার — আসল API কন্ট্র্যাক্টের সঙ্গে হুবহু মেলে; strict
  fake-এ যাচাই)। ব্যর্থতা তার পরের ধাপে: `saas_media` টেবিলটাই
  লাইভ DB-তে নেই (একই অরান-হওয়া Phase 9 ব্লক) → createMedia
  throw → upload রুটে try/catch না থাকায় HTML 500 → UI শুধু
  জেনেরিক "আপলোড করা যায়নি" দেখায়; বাইটগুলো বাকেটে অরফান
  হয়ে পড়ে থাকত।
- **ফিক্স:** upload রুটে createMedia guard — ব্যর্থ হলে
  `deleteStoredFile` দিয়ে অরফান বাইট মুছে পরিষ্কার বাংলা
  JSON 500; media রুটেও guard + no-store। লাইভ আনলক উপসর্গ
  ১-এর একই SQL রান।

### নতুন ফাইল
- `lib/http.js` — NO_STORE_HEADERS + noStore() হেল্পার
- `tests/phase13.test.mjs` — নতুন ৪টি টেস্ট (নিচে)

### বদলেছে
- `app/api/me/[resource]/route.js` — J (no-store) + guard()
  সব হ্যান্ডলারে
- `app/api/me/media/route.js` — J + guard
- `app/api/me/upload/route.js` — createMedia guard + অরফান
  বাইট cleanup + no-store
- `app/api/me/courier/route.js`, `app/api/me/domains/route.js`
  — no-store (+ domains-এ guard)
- `app/dashboard/pages/page.js` — create/remove/load-এ এরর
  প্রদর্শন, optimistic removal, cache:'no-store'
- `app/dashboard/products/page.js`, `app/dashboard/media/page.js`
  — একই প্যাটার্ন (media load-এ এররে তালিকা অক্ষত)
- `app/dashboard/incomplete/page.js`,
  `app/dashboard/pages/[id]/edit/page.js`,
  `app/dashboard/products/ProductForm.js`,
  `app/dashboard/orders/page.js`, `app/dashboard/wallet/page.js`,
  `app/dashboard/settings/page.js`, `components/MediaPicker.js`
  — fetch-এ cache:'no-store'

### যাচাই (2026-12-10)
- `npm test` — **135/135 পাস** (আগের 131 + phase13 নতুন 4):
  strict fake (স্কিমা SQL থেকে পার্স; PGRST204/42P01 এরর
  শেপসহ) — ① পূর্ণ স্কিমায় UI-আকৃতির পুরো ফ্লো: rich
  প্রোডাক্ট → salat-hijab পেজ (৯ সেকশন, productIds, delivery
  রাউন্ড-ট্রিপ) → ডিলিট → পরের লিস্ট কলেই অনুপস্থিত →
  Storage কন্ট্র্যাক্ট (পাথ/হেডার/public URL হুবহু) +
  মিডিয়া রেকর্ড → লিস্ট → ডিলিট ② Phase 9-পূর্ববর্তী
  স্কিমা অনুকরণে তিনটি লাইভ ব্যর্থতাই হুবহু রিপ্রোডিউস
  (product_ids/subtitle PGRST204, saas_media 404) — এবং
  সেগুলো throw হয়ে surface হয়, নিঃশব্দ সাফল্য নয়
  ③ বাকেট না থাকলে storageMissing graceful এরর
  ④ noStore হেল্পার Cache-Control পিন করে
- `npm run build` — সবুজ
- লোকাল প্রোডাকশন স্মোক (JSON মোড, UI-এর হুবহু কল): salat-
  hijab ইম্পোর্ট → ৯ সেকশনসহ পেজ; GET pages/products/media —
  তিনটিতেই `cache-control: no-store` হেডার এখন আছে (আগে
  ছিলই না); প্রোডাক্ট ডিলিট → সাথে সাথে লিস্ট খালি; PNG
  আপলোড → মিডিয়া লিস্টে হাজির। স্মোক শেষে data/store.json
  ব্যাকআপ থেকে হুবহু রিস্টোর (diff যাচাই) + data/uploads মোছা।
- **অযাচাইকৃত / প্যারেন্টের জন্য বাকি:** আসল লাইভ DB-তে
  Phase 9 SQL ব্লক রান করা (Supabase SQL Editor-এ
  supabase-saas-setup.sql পুরোটা আবার রান — idempotent) —
  এটা ছাড়া লাইভে উপসর্গ ১ ও ৩ থাকবেই, তবে এখন থেকে
  ব্যর্থতা পর্দায় বাংলা এরর হিসেবে দেখা যাবে, নিঃশব্দে নয়।
  ব্রাউজারে আসল ক্লিক-ফ্লো এই স্যান্ডবক্সে যাচাই হয়নি।

## Phase 15 — ইমেইল OTP সাময়িক বন্ধ (সুইচ) + রেজিস্টারে অটো-লগইন + ব্রাউজার credential সেভ

মালিকের নির্দেশ (2026-12-10): OTP সিস্টেম পরিপূর্ণ (আসল ইমেইল
পাঠানো) না হওয়া পর্যন্ত OTP বন্ধ থাকবে — নাম/শপের নাম/ইমেইল/
পাসওয়ার্ড দিলেই অ্যাকাউন্ট তৈরি + সাথে সাথে লগইন হয়ে ড্যাশবোর্ড;
আবার লগইন করতে হলে ব্রাউজার যেন সেভ করা ইমেইল/পাসওয়ার্ড
অটো-ফিল করে। OTP একদম শেষে (লঞ্চে) চালু হবে।

### সুইচ
- `REQUIRE_EMAIL_VERIFICATION` env — শুধু হুবহু `'true'` হলেই
  OTP চালু; unset/অন্য যেকোনো মান = বন্ধ (বর্তমান অবস্থা, তাই
  Vercel-এ এখন কিছুই সেট করতে হবে না)।
- **আবার চালু করতে:** Vercel-এ `REQUIRE_EMAIL_VERIFICATION=true`
  সেট করে redeploy — কোড বদল লাগবে না। কোড তৈরি/হ্যাশ/মেয়াদ/
  outbox/verify/resend — সব আগের মতোই অক্ষত আছে সুইচের পেছনে।

### আচরণ
- বন্ধ থাকলে: রেজিস্টার → `emailVerified: true, status: 'active'`
  অ্যাকাউন্ট, কোনো কোড/ইমেইল নয়, রেসপন্সে সেশন কুকি
  (`saas_session`) — UI সরাসরি `/dashboard`-এ যায়, OTP স্ক্রিন
  নেই, দ্বিতীয়বার লগইনও নেই।
- বন্ধ থাকলে আগের pending/unverified অ্যাকাউন্টও লগইন করতে পারে
  (মালিকের আগের টেস্ট অ্যাকাউন্ট আটকে থাকবে না) — সফল লগইনে
  রেকর্ড active+verified হয়ে যায়, পরে OTP চালু হলেও থাকে।
  তবে pending ইমেইল দিয়ে আবার রেজিস্টার করা যায় না (409) —
  ইনবক্স-প্রমাণ ছাড়া পাসওয়ার্ড রিসেটের পথ বন্ধ রাখতে।
- চালু থাকলে (`'true'`): হুবহু আগের আচরণ — pending অ্যাকাউন্ট,
  ৬ সংখ্যার কোড, verify-এর পর লগইন, লগইনে 403
  needsVerification গেট।
- রেজিস্টার পেজের কপি সুইচ অনুযায়ী বদলায় (বন্ধ থাকলে "অ্যাকাউন্ট
  খুললেই সরাসরি ড্যাশবোর্ডে"); `/api/auth/config`-এ
  `emailVerification` ফ্ল্যাগ যোগ হয়েছে।

### ব্রাউজার credential সেভ/অটো-ফিল
- লগইন+রেজিস্টার ফর্ম: `method="post"` + `action="/api/auth/<mode>"`
  (submit আগের মতোই JS-এ), প্রতিটি ইনপুটে `name` + `autoComplete`
  — নাম `name`, শপের নাম `organization`, ইমেইল `email`, পাসওয়ার্ড
  রেজিস্টারে `new-password` / লগইনে `current-password`; কোড
  ইনপুটে `name="code"` (আগের `one-time-code` অটুট)।

### বদলেছে
- `lib/auth-flow.js` — `emailVerificationRequired()` সুইচ,
  register-এর অফ-পাথ (active + user রিটার্ন), login গেট শুধু
  সুইচ চালু থাকলে + pending অ্যাক্টিভেশন
- `app/api/auth/register/route.js` — user থাকলে সেশন কুকি সেট
  (login রুটের একই প্যাটার্ন)
- `app/api/auth/config/route.js` — `emailVerification` ফ্ল্যাগ
- `app/register/page.js` — `verificationRequired` prop
- `components/AuthForm.js` — ফর্ম/ইনপুট attribute + কপি
- `tests/auth.test.mjs` — স্যুট ডিফল্টে সুইচ ON পিন করে আগের
  আচরণ যাচাই; নতুন ৪টি Phase 15 টেস্ট (সুইচ পার্সিং, অফে
  active+session user+কোড-ইমেইল নেই, অফে pending লগইন+
  অ্যাক্টিভেশন, আবার ON-এ পুরনো আচরণ)
- `tests/settings.test.mjs` — ডিফল্ট-অফ পিন + রেজিস্ট্রেশন-সুইচ
  টেস্টের প্রত্যাশা নতুন ডিফল্ট অনুযায়ী

### যাচাই (2026-12-10)
- `npm test` — **139/139 পাস** (আগের 135 + Phase 15 নতুন 4)
- `npm run build` — সবুজ (মাঝখানে একবার Phase 14-এর অর্ধেক-লেখা
  `app/dashboard/layout.js`-এর জন্য ফেল করেছিল — এই ফেজের
  সারফেস নয়; ওদের `dashboard.css` আসার পর সবুজ)
- প্রোডাকশন স্মোক (JSON মোড, throwaway store কপি, পোর্ট 3215):
  রেজিস্টার → 200 `{"ok":true}` + `set-cookie: saas_session=…`;
  সেই কুকি দিয়ে `GET /api/me/overview` → 200, user
  `emailVerified: true, status: 'active'` (অটো-লগইনের প্রমাণ);
  `/api/auth/config` → `emailVerification: false`; লগইন পেজের
  HTML-এ `method="post"`, `name=email/password`,
  `autoComplete=email/current-password`; রেজিস্টার পেজে
  `autoComplete=name/organization/email/new-password` + নতুন
  কপি (পুরনো OTP কপি নেই); একই ক্রেডেনশিয়ালে লগইন → 200 +
  কুকি। আসল `data/store.json` md5 দিয়ে অক্ষত যাচাই, সার্ভার
  বন্ধ, অস্থায়ী ফাইল মোছা।
- **অযাচাইকৃত:** আসল ব্রাউজারে পাসওয়ার্ড-সেভ প্রম্পট/অটো-ফিল
  (attribute-গুলো স্ট্যান্ডার্ড; HTML-এ উপস্থিতি যাচাই হয়েছে)।
  লাইভে যেতে push/deploy বাকি (parent-এর হাতে) — env কিছু
  সেট না করলেই OTP বন্ধ অবস্থায় যাবে।

## Phase 14 — Tenant dashboard parity port (2026-12-10)

মালিকের নির্দেশ: Next.js landing সিস্টেমের (nextjs-landing-demo) অ্যাডমিন
ড্যাশবোর্ড হুবহু SaaS-এ — একই ফিচার, একই স্টাইল; SaaS-এর বাড়তি জিনিস
(ওয়ালেট/সাবস্ক্রিপশন) একই স্টাইলে থাকবে। ব্লুপ্রিন্ট:
`~/workspace/research_notes/saas-dashboard-parity/PARITY-MAP.md`।
API/data-shape বদল নেই; Super Admin, storefront, checkout অক্ষত।

### শেল + ডিজাইন সিস্টেম
- `app/dashboard/dashboard.css` (নতুন) — ডেমোর পুরো ডিজাইন সিস্টেম
  `.dash-shell`-এর ভেতরে scoped, `--d-*` টোকেন (accent #1E7B34,
  sidebar #141a26, bg #F6FAF3)। শেয়ার্ড globals অক্ষত — marketing/
  auth/storefront/checkout/Super Admin-এ কোনো লিক নেই (টেস্টে পিন করা)।
- `components/adminIcons.js` (নতুন) — ডেমো থেকে কপি + SaaS ওয়ালেটের
  জন্য একই stroke স্টাইলে `IconWallet`।
- `components/DashboardNav.js` (নতুন) — ডেমোর SidebarNav ক্লোন:
  hover flyout submenu, chevron (touch), inline children (›),
  active state, badge (pending অর্ডার / pending লিড — আসল actionable
  count, fake seen-stamp নয়)। মেনু ক্রম ডেমোর মতোই + ওয়ালেট।
- `app/dashboard/layout.js` — ডেমো শেল: 248px sticky sidebar,
  shop name + email, ওয়ালেট ব্যালেন্স/মাসিক খরচ, সাপোর্ট ব্লক,
  logout; announcement + SubscriptionBanner অক্ষত; locked tenant
  ওয়ালেটে যেতে পারে (কোনো gating যোগ হয়নি)। মোবাইলে (≤840px)
  sidebar horizontal-scroll topbar — ডেমোর মতোই, hamburger নেই।
- `components/LogoutButton.js` — `admin-logout-btn` ক্লাস।

### স্ক্রিন ধরে ধরে
- **ওভারভিউ** — ৬ stat কার্ড (আজকের অর্ডার/বিক্রি/pending/processing/
  আজ cancelled/মোট), গত ৭ দিনের bar chart, পেজ অনুযায়ী অর্ডার,
  সাম্প্রতিক অর্ডার (detail লিংক), সাবস্ক্রিপশন ও ওয়ালেট প্যানেল।
- **অর্ডার** — status tab pill + count, search/page/date ফিল্টার
  (nav-এর `?page=<slug>` সাপোর্ট; অর্ডারের pageId থেকে slug resolve),
  CSV (filtered), zebra টেবিল, checkbox + bulk status/courier,
  quick-view modal, pagination, in-place আপডেট + save-ok/form-error।
  নতুন **অর্ডার detail** রুট (`orders/[id]`) + invoice restyle/print।
- **প্রোডাক্ট** — stat strip, search, zebra টেবিল, WP row action
  (এডিট/কুইক এডিট/ডুপ্লিকেট/মুছুন), inline Quick Edit (partial PATCH),
  duplicate in-place insert, optimistic delete + rollback। ফর্ম
  (gallery/variants) ডেমো স্টাইলে, Phase 9 logic অক্ষত।
- **মিডিয়া** — grid, bulk select/delete, upload in-place prepend,
  optimistic delete; MediaPicker একই cell স্টাইলে। Folder/move বাদ
  (data-shape বদল লাগত — পরে)।
- **পেজ** — ডেমো স্টাইল তালিকা (duplicate/delete inline message,
  prompt() rename বাদ); **নতুন `/dashboard/pages/new`** — screenshot
  template picker (iframe বাদ): কার্ডে স্ক্রিনশট + নাম + বিবরণ +
  "প্রিভিউ দেখুন" + "ইম্পোর্ট করুন" (ক্লিকে পেজ তৈরি হয়ে এডিটর খোলে)।
  এডিটরে tab (সাধারণ/প্রোডাক্ট/ডেলিভারি/ডোমেইন/সেকশন) + sticky
  live preview; Phase 7/9/10 logic অক্ষত।
- **ইনকমপ্লিট** — stat, status pill, zebra টেবিল, WhatsApp recovery,
  discard/restore/delete in-place + no-store refetch reconcile।
- **ওয়ালেট** (SaaS-only) — ডেমো স্টাইলে balance stat, deposit ফর্ম,
  deposits/ledger zebra টেবিল; locked tenant-এর জন্য কোনো gating নেই।
- **নতুন রুট** (existing API-র উপর thin wrapper): `/dashboard/courier`
  hub + `/courier/steadfast` + `/courier/pathao`, `/dashboard/marketing`
  (শুধু Pixel ID — SaaS schema-তে CAPI/GTM নেই, বানানো হয়নি),
  `/dashboard/blocker` (fake-order blocker)। Settings স্লিম: সাধারণ +
  ইনকমপ্লিট tab; courier/pixel/protection ফর্ম সেখান থেকে সরানো
  (single source of truth)। সব save partial PATCH; masked secret
  খালি রাখলে আগের মান থাকে (অক্ষত)।

### Template thumbnail
- `public/template-thumbs/{classic-sales,story-style,quick-order,
  salat-hijab,watch}.png` — `/preview/[id]` রেন্ডারের headless-Chrome
  স্ক্রিনশট, 360px wide, প্রতিটি ~29–42KB।

### যাচাই (2026-12-10)
- `npm test` — **145/145 পাস** (Phase 15-এর 139 + Phase 14-এর নতুন 6:
  CSS scoping, শেল, nav ক্রম/flyout, নতুন রুট, screenshot picker
  no-iframe, প্রতি template-এর thumbnail)।
- `npm run build` — সবুজ (সব নতুন রুটসহ)।
- প্রোডাকশন স্মোক (JSON মোড, demo tenant): dashboard-এর ১৫টি রুট +
  order detail/invoice 200 ও shell উপস্থিত; template import
  (salat-hijab) → পেজ তৈরি (৯ সেকশন, Bangla slug) → এডিটর 200 →
  delete → তালিকায় নেই; product create/delete, media upload/delete
  তাৎক্ষণিক; pixel partial PATCH-এ shopName/courier অক্ষত;
  `/s/demo-shop` + thank-you + preview 200 (storefront অক্ষত)।
  স্মোকের পর `data/store.json` backup থেকে restore।
- স্ক্রিনশট (headless Chrome, চোখে যাচাই): `screenshots/phase14-
  dashboard-overview.png`, `phase14-dashboard-products.png`,
  `phase14-dashboard-orders.png`, `phase14-template-picker.png`,
  `phase14-dashboard-mobile.png`।
- **ইচ্ছাকৃতভাবে বাদ:** media folder/move (API বদল লাগবে), CAPI/GTM
  ফিল্ড (schema নেই), অর্ডারের add-order/gear-tools/internal-note
  (SaaS-এ field/API নেই), seen-badge stamp (actionable count ব্যবহার)।
- লাইভে যেতে push/deploy বাকি (parent-এর হাতে); Phase 13-ও এখনো
  push হয়নি — একসাথে যাবে।

## Phase 16 — দুটি টেমপ্লেটের faithful rebuild (শুধু Part A)

মালিক লাইভ Watch প্রিভিউ প্রত্যাখ্যান করেন (হালকা ব্যাকগ্রাউন্ড, বেগুনি
বাটন, আনস্টাইলড লিস্ট/চেকআউট, দৈত্যাকার প্লেসহোল্ডার)। তার নির্দেশে
স্কোপ শুধু দুটি ল্যান্ডিং টেমপ্লেটে সীমাবদ্ধ — এডিটর drag-drop/code
সেকশন (B), ড্যাশবোর্ড মোবাইল drawer/glossy sidebar (C) ও পেজ-তৈরির
ফ্লো (D) স্থগিত; ড্যাশবোর্ড ডিজাইন কোড তিনি পরে দেবেন। B-তে ছোঁয়া
প্রাথমিক পরিবর্তন রিভার্ট করা হয়েছে — ট্রিতে শুধু টেমপ্লেটের কাজ।

সোর্স: `~/workspace/research_notes/saas-templates/` (live DOM/CSS +
DESIGN-SPEC.md) — মান সেখান থেকেই: Watch CTA `#EC592D`, padding
15px 50px, radius 60px, gold `#ECC02D`; Salat orange `#F17909`,
red `#FF2020`, টিন্ট `#FFE4E4`/`#CAFFD1`।

- `lib/templates.js` — থিমে whole-page টোকেন (bg/ink/muted/card/
  cardBorder/heading); Watch = black-premium (`#0d0906` bg, gold
  price), Salat = উষ্ণ হালকা পেজ।
- `components/PageShell.js` — `tpl-{theme}` ক্লাস + নতুন CSS
  ভ্যারিয়েবল, থিমড ফুটার।
- `components/SectionRenderer.js` — থিমড টেমপ্লেটে lp-* মার্কআপ
  (hero/badge, feature/checklist/trust কার্ড, offer price-block,
  colour pills, contact, checkout wrapper); আনথিমড পুরনো টেমপ্লেট
  হুবহু আগের রেন্ডারিং।
- `app/globals.css` — Phase 16 ব্লক: পুরো পেজের থিম, pill CTA,
  কার্ড লিস্ট, ক্যারোসেল, problem→solution, offer+countdown,
  থিমড চেকআউট (প্রোডাক্ট কার্ড/chips/stepper/area/summary/বড়
  অর্ডার বাটন), ≤640px মোবাইল রুল।
- `lib/preview-data.js` — টেক্সট-ব্লকের বদলে প্রোডাক্ট-আকৃতির SVG
  আর্ট (ঘড়ি/হিজাব সিলুয়েট, 1:1)।
- `tests/phase16.test.mjs` — ৫টি টেস্ট (থিম টোকেন, স্ট্যাক অপরিবর্তিত,
  প্রিভিউ আর্ট, CSS স্কোপ)।

যাচাই: টেস্ট 150/150, build সবুজ, production smoke (JSON মোড):
`/preview/watch` ও `/preview/salat-hijab` 200 + থিম মার্কার,
`/s/demo-shop` 200; store md5 অপরিবর্তিত। স্ক্রিনশট (headless
Chrome, চোখে যাচাই): `screenshots/phase16-watch-desktop.png`,
`phase16-watch-mobile.png`, `phase16-salat-hijab-desktop.png`,
`phase16-salat-hijab-mobile.png` (1280 ও 390 প্রস্থ)।
push/deploy হয়নি — parent এক ব্যাচে পাঠাবে।
- সংশোধন (2026-12-10 রাত): Phase 16-এর পর template picker-এর
  screenshot thumbnail (`public/template-thumbs/watch.png`,
  `salat-hijab.png`) পুরনো (প্রত্যাখ্যাত) ডিজাইনেরই রয়ে গেছিল —
  Phase 16 মোবাইল স্ক্রিনশট থেকে (প্রিভিউ ব্যানার বাদ দিয়ে) নতুন করে
  বানানো হয়েছে, 360×1118, picker-এ এখন নতুন ডিজাইনই দেখাবে।
  টেস্ট আবার 150/150 পাস।

## Phase 17 — মালিকের সাইডবার (হালকা ডিফল্ট + ডার্ক থিম), প্রফেশনাল আইকন, পেজ ফন্ট/বাটন ডিজাইন, লোডিং ও পারফরম্যান্স (2026-12-10)

মালিকের নির্দেশে তিন ভাগে কাজ; Phase 16-এর ওপর লোকালে বিল্ড, এখনো push হয়নি
(parent এক combined push করবে)।

**Part 1 — ড্যাশবোর্ড সাইডবার মালিকের নিজের কোড থেকে:**
- `reference/owner-sidebar-light.html` হুবহু বসানো হয়েছে tenant ড্যাশবোর্ডে:
  সাদা সাইডবার (#ffffff, border #eeeef6, text #3f3f5a), বেগুনি→ম্যাজেন্টা
  গ্রেডিয়েন্ট (#7c3aed→#c026d3), 264px ↔ 76px icon-rail, গোল edge collapse
  বাটন, section label, tree-line + dot + staggered অ্যানিমেশনসহ accordion
  সাবমেনু, gradient active indicator, soft+solid badge, collapsed অবস্থায়
  tooltip ও badge-as-dot, মোবাইলে (≤900px) overlay + blur backdrop /
  icon-rail, বাইরে ট্যাপে collapse, সিলেক্ট করলে collapse,
  localStorage-এ collapse state (`sb-collapsed`), 1.8 stroke SVG আইকন,
  reduced-motion। মেনু আইটেম SaaS-এর আসলগুলোই (ওয়েবসাইট/ড্যাশবোর্ড/
  টুলস/অ্যাকাউন্ট গ্রুপে): ল্যান্ডিং পেজ, সাইট দেখুন, ড্যাশবোর্ড, অর্ডার
  (solid badge + পেজ অনুযায়ী সাবমেনু), অসম্পূর্ণ অর্ডার (soft badge),
  প্রোডাক্ট, মিডিয়া, ফেক অর্ডার ব্লকার, কুরিয়ার (Steadfast/Pathao),
  পিক্সেল ও মার্কেটিং, ওয়ালেট, সেটিংস; footer-এ শপের নাম/ইমেইল/ওয়ালেট
  ব্যালান্স/মাসিক খরচ/সাপোর্ট/লগআউট। Phase 14-এর সব স্ক্রিন অক্ষত,
  শুধু নতুন প্যালেটে টোকেনাইজ করা; পেজ ব্যাকগ্রাউন্ড মালিকের #f7f7fc।
  পুরনো কালো+সবুজ শেল সম্পূর্ণ বাদ।
- **থিম পছন্দ:** হালকা ডিফল্ট; সেটিংস থেকে ডার্ক (কালো) থিমে সুইচ।
  ডার্ক টোকেন মালিকের পাঠানো `reference/owner-sidebar-dark-tokens.css`
  থেকে হুবহু (sidebar #0e1120, page #080a16, accent #a78bfa ইত্যাদি) —
  একই structure, শুধু variable swap; ড্যাশবোর্ডের সব স্ক্রিন (কার্ড/টেবিল/
  ফর্ম/মোডাল) টোকেনে বাঁধা বলে দুই থিমেই ঠিক দেখায়। পছন্দ per-user
  server-side (`modules.dashboard.theme`, আলাদা SQL লাগে না), layout
  থেকে initial theme আসে বলে flash নেই; সেটিংসে হালকা/ডার্ক টগল,
  ক্লিকেই সাথে সাথে repaint + সেভ।

**Part 2 — টেমপ্লেট সংশোধন:**
- সব ইমোজি-আইকন বাদ: টেমপ্লেট কপি (badge/headline/title/free-delivery),
  trust/feature/checklist/review-star/problem-solution/contact/
  color-dot, sticky বাটন, checkout submit, ফোন-ফিডব্যাক, প্রিভিউ ব্যানার —
  সব জায়গায় প্রফেশনাল inline SVG (`components/landingIcons.js`, 1.8
  stroke)। পুরনো সেভ করা পেজের কপিতে ইমোজি থাকলেও render-এ strip হয়।
- **ফন্ট:** Hind Siliguri ডিফল্ট; পেজ এডিটরে per-page ফন্ট পিকার
  (Hind Siliguri, Noto Sans Bengali, Baloo Da 2, Galada, Tiro Bangla),
  পেজে সেভ হয় (`design` jsonb), storefront-এ শুধু ওই পেজের ফন্ট লোড হয়।
- **অর্ডার বাটন:** ৩টি স্টাইল (ক্লাসিক পিল / সলিড প্রিমিয়াম / আউটলাইন
  গ্লাস) × অ্যানিমেশন (শাইন সুইপ / সফট পালস / গ্রেডিয়েন্ট ফ্লো / নেই),
  এডিটরে বাছাই, পেজের সব অর্ডার CTA + sticky + checkout submit-এ প্রযোজ্য,
  reduced-motion সম্মান করে। Whitelist sanitize (`lib/page-design.js`) —
  অজানা মান ডিফল্টে ফিরে যায়।
- **লাইভ SQL লাগবে:** `alter table saas_pages add column if not exists
  design jsonb;` (setup SQL-এ যোগ করা আছে, idempotent)।

**Part 3 — পারফরম্যান্স + লোডিং UX:**
- স্লোনেসের আসল কারণ: প্রতিটি ড্যাশবোর্ড স্ক্রিন client component —
  মাউন্টের পর `/api/me/*` ফেচ (HTML→JS→fetch→render waterfall), প্রতিটি
  API Supabase (Seoul) round-trip; `loading.js` না থাকায় ন্যাভিগেশনে
  আগের স্ক্রিন আটকে থাকত, তারপর সাদামাটা "লোড হচ্ছে…" টেক্সট; layout-এ
  user→settings সিরিয়াল await, এডিটরে pages→products সিরিয়াল ফেচ।
- ফিক্স: `app/dashboard/loading.js` স্কেলেটন (ন্যাভিগেশনে তাৎক্ষণিক
  paint + prefetch boundary), layout ও এডিটর ফেচ প্যারালাল
  (`Promise.all`), সব স্ক্রিনে branded skeleton (shimmer কার্ড/টেবিল/
  লিস্ট/ফর্ম, ডার্ক-সচেতন, reduced-motion), অ্যাকশন বাটনে বেগুনি→ম্যাজেন্টা
  স্পিনার (`BusyText`)। ড্যাশবোর্ডে কোথাও খালি "লোড হচ্ছে…" টেক্সট নেই
  (টেস্টে pinned)।

**যাচাই:** টেস্ট 157/157 (নতুন `tests/phase17.test.mjs` 7টি; Phase 14-এর
পুরনো শেল-অ্যাসারশন নতুন ডিজাইনে হালনাগাদ), `npm run build` সবুজ,
production smoke (JSON): ১২টি ড্যাশবোর্ড রুট 200 + সাইডবার, ডার্ক থিম
সেভ/মার্কার, Galada+solid+pulse পেজের storefront মার্কার, invalid design
sanitize, টেমপ্লেট 200। স্ক্রিনশট eye-checked:
`screenshots/phase17-dashboard-{desktop,collapsed,mobile-overlay,
mobile-rail,dark-desktop,dark-mobile}.png`, `phase17-watch-mobile.png`,
`phase17-salat-mobile.png`, `phase17-loading-skeleton.png` (থ্রটল করা
নেটওয়ার্কে আসল ন্যাভিগেশন)। Picker thumbnail দুটি নতুন আইকনসহ
regenerate (360×1118, quantized)। Smoke শেষে store backup restore
(md5 মিলেছে)।

## Phase 18 — এডিটর সম্পূর্ণ: drag-drop, on/off টগল, যেকোনো জায়গায় সেকশন, কাস্টম কোড বক্স, স্পষ্ট Save ফ্লো (2026-12-11)

মালিকের আগের নির্দেশের বাকি অংশ (Phase 16-তে স্থগিত B + D)। শুধু
লোকালে বিল্ড/প্রিভিউ — **push/deploy হয়নি, লাইভে যায়নি।**
**কোনো SQL লাগবে না** — codeBox সেকশন বিদ্যমান `sections` JSON
কলামের ভেতরেই থাকে (`sections jsonb`)।

### কী এসেছে
- **Drag-drop রিঅর্ডার:** প্রতিটা সেকশন কার্ডে ⠿ হ্যান্ডল ধরে টেনে
  যেকোনো জায়গায় ছাড়া যায় (drop-ইন্ডিকেটরসহ); মোবাইলের জন্য
  ↑/↓ বাটন আগের মতোই আছে (বড় টাচ টার্গেট)। দ্রুত drag-এও যাতে
  drop হারিয়ে না যায়, drag অবস্থা ref-এও থাকে।
- **On/off টগল সুইচ:** আগের "লুকান/দেখান" বাটনের বদলে সুইচ +
  চালু/বন্ধ লেবেল; বন্ধ সেকশন কার্ড ফিকে + "বন্ধ আছে" ব্যাজ,
  পাবলিক পেজে দেখা যায় না (বিদ্যমান `hidden` ফ্ল্যাগই)।
- **প্রতিটা সেকশন এডিট:** কার্ড collapse/expand ("এডিট করুন") —
  প্রথমটি খোলা থাকে; সব বিদ্যমান ফিল্ড এডিটর অক্ষত।
- **যেকোনো জায়গায় নতুন সেকশন:** প্রথম সেকশনের উপরে, প্রতিটা
  জোড়ার মাঝে ও শেষের নিচে "＋ এখানে সেকশন যোগ করুন" বার —
  ট্যাপে ১৩ ধরনের পিকার গ্রিড, বাছলেই ওই জায়গায় বসে ও এডিটর
  খুলে যায়। (আগে শুধু নিচে ড্রপডাউন ছিল।)
- **কাস্টম কোড বক্স (নতুন `codeBox` সেকশন):** একটাই বড় বক্সে
  HTML + `<style>` CSS + `<script>` JS তিনটাই একসাথে পেস্ট করা
  যায়; পুরো `<!DOCTYPE html>` ডকুমেন্ট পেস্ট করলেও চলে; আলাদা
  html/css/js ফিল্ড থাকলেও রেন্ডার হয়। ঐচ্ছিক শিরোনাম ও উচ্চতা
  (০ = অটো-ফিট)।
  - **নিরাপত্তা সিদ্ধান্ত:** `<iframe sandbox="allow-scripts
    allow-forms" srcDoc>` — ইচ্ছাকৃতভাবে `allow-same-origin` নেই,
    তাই ফ্রেমের origin opaque: পেস্ট করা কোড নিজের JS/ফর্ম চালাতে
    পারে, কিন্তু মূল পেজের DOM/কুকি/localStorage পড়তে পারে না,
    টপ পেজ নেভিগেট করতে পারে না, অন্য টেন্যান্টের ক্ষতি করতে
    পারে না। অটো-উচ্চতা postMessage দিয়ে (parent শুধু ওই
    iframe-এর নিজের মেসেজই মানে)। সার্ভারে sanitize: শুধু জানা
    স্ট্রিং ফিল্ড, প্রতি ফিল্ডে ২০০,০০০ অক্ষরের ক্যাপ, উচ্চতা
    clamp।
- **পেজ তৈরির স্পষ্ট Save ফ্লো:** `/dashboard/pages/new` এখন
  ধাপে ধাপে — ১ টাইটেল → ২ প্রোডাক্ট অ্যাটাচ (ঐচ্ছিক) →
  ৩ টেমপ্লেট সিলেক্ট (কার্ডে ক্লিক = শুধু সিলেক্ট, "✓ সিলেক্ট
  হয়েছে"; আগের তাৎক্ষণিক-তৈরি "ইম্পোর্ট করুন" বাটন বাদ) →
  ৪ নিচে sticky বড় **"✓ Save করুন — পেজ তৈরি করুন"** বাটন
  (সারাংশসহ: টাইটেল · প্রোডাক্ট · টেমপ্লেট)। টাইটেল খালি থাকলে
  বাংলা এরর + টাইটেল ফিল্ডে ফোকাস। Save-এর পর সরাসরি এডিটরের
  সেকশন ট্যাবে (`?tab=sections`) নিয়ে যায়।
- **এডিটরেও sticky Save বার:** সব ট্যাবেই নিচে আটকে থাকে
  "✓ Save করুন" — মোবাইলে পুরো প্রস্থ। (মালিক Save খুঁজে পাননি।)
- **মোবাইল রেস্পন্সিভ:** ≤640px-এ Save বার পুরো প্রস্থ, পিকার
  ২ কলাম, সেকশন অ্যাকশন পুরো সারি, টেমপ্লেট গ্রিড ২ কলাম
  (≤400px-এ ১ কলাম); 390px-এ horizontal overflow নেই (যাচাই)।

### নতুন ফাইল
- `lib/code-box.js` — খাঁটি লজিক: `sanitizeCodeBoxData`,
  `buildCodeBoxDocument` (পেস্ট করা ব্লক হুবহু / পুরো ডকুমেন্ট /
  আলাদা ফিল্ড), `CODE_BOX_SANDBOX`, উচ্চতা-রিপোর্টার
- `components/CodeBoxSection.js` — sandbox iframe + অটো-উচ্চতা
- `tests/phase18.test.mjs` — নতুন ১০টি টেস্ট

### বদলেছে
- `lib/templates.js` — `codeBox` সেকশন টাইপ (১৩তম; কোনো
  টেমপ্লেটে নেই, পিকার থেকে যোগ হয়)
- `lib/page-sections.js` — `insertSection` (যেকোনো অবস্থানে),
  `reorderSection` (drag-drop), sanitize-এ codeBox নরমালাইজ
- `components/SectionRenderer.js` — `codeBox` case
- `app/dashboard/pages/[id]/edit/page.js` — drag হ্যান্ডল, টগল
  সুইচ, collapse/edit, InsertBar পিকার, code textarea, sticky
  Save বার, `?tab=` ডিপ-লিংক
- `app/dashboard/pages/new/page.js` — ৪-ধাপ Save ফ্লো (উপরে)
- `app/dashboard/dashboard.css` — Phase 18 ব্লক (drag/টগল/
  insert পিকার/code ইনপুট/Save বার/ধাপ-স্ট্রিপ/মোবাইল)
- `app/globals.css` — `.codebox-*` স্টাইল
- `tests/phase11.test.mjs` — সেকশন সংখ্যা ১২→১৩
- `tests/phase14.test.mjs` — পিকার অ্যাসারশন: ইম্পোর্টের বদলে
  select + Save (মালিকের নির্দেশে আচরণ বদলেছে)

### যাচাই (2026-12-11, লোকাল)
- `npm test` — **167/167 পাস** (আগের 157 + phase18 নতুন 10)
- `npm run build` — সবুজ
- লোকাল প্রোডাকশন সার্ভার (JSON মোড, demo tenant) + headless
  Chrome (CDP) আসল ক্লিক-ফ্লো: এডিটরে codeBox সেকশনসহ তালিকা,
  insert পিকার খুলে code-box অপশন, code এডিটর, **drag-drop-এ
  ক্রম বদল** (হিরো ১→৩), টগল অফ → "বন্ধ আছে", পিকার থেকে সবার
  উপরে FAQ insert, sticky Save ক্লিক → API-তে
  `faq,codeBox(hidden),offer,hero,…` সেভ যাচাই; পাবলিক পেজে
  code-box গ্রেডিয়েন্ট বক্স রেন্ডার + iframe
  `sandbox="allow-scripts allow-forms"` (allow-same-origin নেই),
  অটো-উচ্চতা 299px; মোবাইল 390px overflow নেই। স্মোক শেষে
  `data/store.json` ব্যাকআপ থেকে হুবহু রিস্টোর (md5 মিলেছে),
  সার্ভার বন্ধ।
- স্ক্রিনশট (চোখে যাচাই, `~/workspace/proactivity/`):
  `phase18-editor-desktop.png`, `phase18-editor-mobile.png`,
  `phase18-codebox-add.png`, `phase18-codebox-editor.png`,
  `phase18-new-page-save-flow.png`, `phase18-public-codebox.png`

### লাইভে পাঠাতে হলে
- শুধু কোড push/deploy (parent-এর হাতে) — **SQL কিছু লাগবে না।**
- অযাচাইকৃত: আসল ফোনে touch drag (মোবাইলে ↑/↓-ই প্রধান পথ,
  সেটি যাচাই হয়েছে); লাইভ Supabase-এ codeBox সেভ (JSON কলামে
  যাওয়ার কথা, লোকাল JSON মোডে যাচাই হয়েছে)।

## Phase 19 — ডার্ক = শুধু মেনু প্যানেল, টাইপোগ্রাফি + UI/UX রিফাইনমেন্ট, ফন্ট তুলনা (2026-12-11)

মালিকের কারেকশন: Settings থেকে ডার্ক বাছলে আগে পুরো স্ক্রিন ডার্ক
হয়ে যেত — এখন **শুধু বামপাশের মেনু/সাইডবার প্যানেল ডার্ক** হবে
(তাঁর ডার্ক টোকেন হুবহু), বাকি স্ক্রিন (কার্ড/টেবিল/ফর্ম/স্কেলেটন)
সবসময় সাদা/হালকা। সাথে মেনুর বাইরের লেখার টাইপোগ্রাফি পলিশ ও
গ্রেডিয়েন্ট হাইলাইটসহ UI/UX রিফাইনমেন্ট। শুধু লোকালে বিল্ড/প্রিভিউ —
**push/deploy হয়নি, SQL লাগবে না।**

### যা বদলেছে
- `app/dashboard/dashboard.css` — content টোকেন (`--d-*`) এখন ফিক্সড
  হালকা মান, সাইডবার টোকেন থেকে derived নয়; ডার্ক ব্লকে শুধু
  সাইডবার টোকেন (কোনো `--d-*`/`--page-bg`/`color-scheme: dark`
  নেই, shell-এ `color-scheme: light`)। Hind Siliguri সর্বত্র
  (আগে লোড-না-হওয়া Inter প্রথমে ছিল), একটানা টাইপ স্কেল:
  পেজ টাইটেল 24/700, সেকশন 18/700, কার্ড হেডিং 17/700, বডি
  15.5, টেবিল 15, লেবেল 14.5/600, মিউটেড 13.5–14.5, চিপ 12.5;
  tabular-nums সংখ্যায়; কার্ড radius 16 + নরম শ্যাডো, hover লিফট,
  ফোকাস রিং, টেবিল হেডারে হালকা ব্র্যান্ড টিন্ট, খালি অবস্থায়
  dashed বক্স। বড় টাইটেল ও স্ট্যাট সংখ্যায় বেগুনি→ম্যাজেন্টা
  গ্রেডিয়েন্ট টেক্সট, সেকশন হেডিংয়ে গ্রেডিয়েন্ট মার্কার বার
  (প্রিন্টে সাধারণ কালো)। বাংলা সেকশন লেবেলে wide letter-spacing
  বাদ (মাত্রা ভাঙত)। ব্লকার সুইচের কনট্রাস্ট ঠিক।
- `app/globals.css` — স্কেলেটন সবসময় হালকা (ডার্ক মেনুতেও);
  `.dash-theme-dark .sk-*` ওভাররাইড বাদ।
- `app/dashboard/settings/page.js` — টগলের নাম "মেনু থিম", নোটে
  স্পষ্ট: শুধু মেনু প্যানেল ডার্ক, বাকি স্ক্রিন সাদা; swatch-এ
  মেনু-স্ট্রিপ + সাদা কনটেন্ট প্রিভিউ।
- `lib/dashboard-theme.js` — কমেন্ট হালনাগাদ (আচরণ একই: per-user
  সার্ভার-সেভ, no-flash)।
- `tests/phase19.test.mjs` (নতুন, ৪টি) + `tests/phase17.test.mjs`
  হালনাগাদ (মালিকের কারেকশনে বাতিল প্রত্যাশা)। ডার্ক ব্লকে content
  টোকেন ঢুকলেই টেস্ট ফেল করবে; কমেন্টের ভিতরে টোকেন-নামে `*/`
  এসে কমেন্ট আগেভাগে বন্ধ হওয়ার বাগের গার্ডও আছে (এই phase-এই
  ধরা পড়েছিল — সুইচের ট্র্যাক অদৃশ্য হয়ে গিয়েছিল)।

### ফন্ট তুলনা (মালিক বাছবেন, এখনো বদলানো হয়নি)
- `screenshots/phase19-font-compare.png` — একই বাংলা নমুনা
  (হেডিং/মেনু/বডি/দাম) পাঁচ ফন্টে: ১ Hind Siliguri (বর্তমান),
  ২ Noto Sans Bengali, ৩ Anek Bangla, ৪ Baloo Da 2, ৫ Tiro Bangla।
  পলিশ ফন্ট-নিরপেক্ষ — পছন্দের ফন্ট সরাসরি বসবে।

### যাচাই
- টেস্ট **171/171** (167 + নতুন 4), production build সবুজ।
- Production smoke (JSON মোড): ড্যাশবোর্ডের সব প্রধান রুট 200;
  ডার্ক সেভ করে computed style প্রমাণ — সাইডবার `rgb(14,17,32)`
  (#0e1120), কনটেন্ট ব্যাকগ্রাউন্ড `rgb(247,247,252)`, কার্ড সাদা।
- স্ক্রিনশট eye-checked (screenshots/phase19-*.png, মোট ২১টি):
  overview হালকা/ডার্ক-মেনু/মোবাইল, orders (+মোবাইল), products,
  product form, pages, new page, editor (+মোবাইল), media,
  incomplete, wallet, courier, marketing, blocker, settings,
  order detail, invoice, font compare।
- `data/store.json` ব্যাকআপ থেকে restore, md5 মিলেছে।

### লাইভে পাঠাতে হলে
- শুধু কোড push/deploy (parent-এর হাতে) — **SQL কিছু লাগবে না।**
- ফন্ট বদল মালিকের পছন্দের পর আলাদা ছোট্ট পরিবর্তন।

## Phase 20 — টেমপ্লেট ছবি ফিক্স, নতুন পেজ ফ্লো + এডিটর সহজীকরণ, অর্ডার টেবিল (হরিজন্টাল স্ক্রল বাদ), সাইডবার প্যারেন্ট ন্যাভিগেশন (2026-12-11)

মালিকের লাইভ স্ক্রিনশটের অভিযোগ: টেমপ্লেট প্রিভিউ ছবি দেখা যাচ্ছিল না
(খালি ল্যাভেন্ডার বক্স + alt টেক্সট), সেকশনটা সুন্দরভাবে অর্গানাইজ ও
এডিটিং প্যানেল সহজ করতে হবে। পরে যোগ: অর্ডার টেবিলে হরিজন্টাল স্ক্রল
চলবে না (WooCommerce-এর মতো শুধু দরকারি কলাম), অর্ডার স্ক্রিন সুন্দর,
আর সাইডবারে প্যারেন্ট মেনুতে ক্লিক করলেই সরাসরি সব অর্ডারে যাবে।
শুধু লোকালে বিল্ড/প্রিভিউ — **push/deploy হয়নি, SQL লাগবে না।**
Phase 19 (ডার্ক = শুধু মেনু, Baloo হেডিং + Noto বডি) অক্ষত।

### যা বদলেছে
- `app/dashboard/pages/new/page.js` — টেমপ্লেট থাম্বনেইল এখন
  **eager load** (lazy-ই ছিল সমস্যা; ফাইলগুলো লাইভে 200 ছিল),
  fixed aspect-ratio (4/5, মোবাইলে 3/4) ফ্রেমে `object-fit:cover`
  + `object-position:top`, fade-in, আর `onError` ফলব্যাক
  (ব্র্যান্ড-গ্রেডিয়েন্ট প্যানেলে টেমপ্লেটের নাম) — কার্ড কখনো ভাঙা
  দেখাবে না। পুরো ফ্লো নম্বর-দেওয়া স্টেপ কার্ডে সাজানো: গ্রেডিয়েন্ট
  নম্বর সার্কেল (হয়ে গেলে সবুজ ✓), সহজ বাংলায় হিন্ট, টাইটেল থেকে
  লাইভ লিংক প্রিভিউ (`নাম.funnelbd.com`), প্রোডাক্ট বাছলে সবুজ
  নিশ্চিতকরণ চিপ, প্রোডাক্ট না থাকলে dashed খালি-অবস্থা। টেমপ্লেট
  কার্ড: বড় ছবি, ছবির উপর "প্রিভিউ দেখুন" পিল, "নতুন" ব্যাজ,
  সিলেক্ট হলে গ্রেডিয়েন্ট রিং + ✓ ব্যাজ + গ্রেডিয়েন্ট বাটন
  "✓ সিলেক্ট হয়েছে", hover লিফট + ছবি জুম। Sticky Save বার আগের মতোই।
- `app/dashboard/pages/[id]/edit/page.js` — সেকশন কার্ডে গ্রিপ-ডট
  ড্র্যাগ হ্যান্ডল (বড়, বক্সসহ), গ্রেডিয়েন্ট নম্বর ব্যাজ, Baloo
  সেকশন নাম, "✎ এডিট করুন ▾" স্পষ্ট বাটন; খোলা এডিটর এখন নরম
  গ্রুপড প্যানেলে (হিন্টসহ, ফিল্ড ২-কলাম গ্রিড, বড় ফিল্ড পুরো প্রস্থ)।
  Insert বারে গ্রেডিয়েন্ট ＋ সার্কেল। মোবাইলে উপরে sticky
  "✎ এডিট করুন / লাইভ প্রিভিউ" সেগমেন্টেড টগল (ডেস্কটপে দুটোই
  পাশাপাশি)। **Unsaved-changes ইন্ডিকেটর:** Save বারে হলুদ ডটসহ
  "সেভ হয়নি এমন বদল আছে" + পেজ ছাড়ার আগে ব্রাউজার সতর্কতা।
  Phase 18-এর সব ফাংশন (drag-drop/on-off/insert/code box) অক্ষত।
- `app/dashboard/orders/page.js` — WooCommerce-স্টাইল শুধু দরকারি
  কলাম: ☑ · অর্ডার (#ID ক্লিকেবল + তারিখ + কুরিয়ার চিপ) · কাস্টমার
  (নাম ক্লিকেবল → বিস্তারিত, ফোন, Verify চিপ) · প্রোডাক্ট (প্রথমটি
  + "+ আরো Nটি") · মোট · স্ট্যাটাস (পিল সিলেক্ট) · অ্যাকশন (কুইক
  ভিউ/বিস্তারিত/ইনভয়েস)। ঠিকানা/পেজ/যাচাই/কুরিয়ার কলাম বাদ —
  কুইক ভিউতে এখন ঠিকানা/পেজের পাশাপাশি স্ট্যাটাস সিলেক্ট, Verify
  সতর্কতা ও **কুরিয়ার পাঠানোর কন্ট্রোল** (প্রোভাইডার + বাটন) আছে;
  বিস্তারিত পেজেও কুরিয়ার আগের মতোই। মোবাইলে (≤760px) লেবেলসহ
  পরিষ্কার কার্ড রো।
- `components/DashboardNav.js` — প্যারেন্ট মেনুর লেবেল এখন আসল
  লিংক: অর্ডারসমূহ → সব অর্ডার, প্রোডাক্ট → সব প্রোডাক্ট,
  ল্যান্ডিং পেজসমূহ → সব পেজ, কুরিয়ার → কুরিয়ার হাব। শুধু শেভরন
  বাটনে সাবমেনু অ্যাকর্ডিয়ন খোলে/বন্ধ হয় (অ্যানিমেশন অক্ষত);
  collapsed রেলে আইকন ক্লিকেও সরাসরি ডিফল্ট পেজে যায়।
- `app/dashboard/dashboard.css` — Phase 20 ব্লক। অর্ডার টেবিলের
  আসল হরিজন্টাল-স্ক্রল কারণ ছিল দুটো min-width (`.orders-table`
  1020px ও `.table-wrap table` 880px — দ্বিতীয়টা specificity-তে
  জিতছিল); দুটোই অর্ডার টেবিলের জন্য বাতিল, টেবিল এখন কনটেন্ট
  প্রস্থে ফিট করে।
- `tests/phase20.test.mjs` (নতুন, ৫টি) — eager থাম্ব+ফলব্যাক,
  স্টেপ কার্ড, এডিটর টগল/ডার্টি, অর্ডার কলাম/no-h-scroll,
  সাইডবার প্যারেন্ট ন্যাভিগেশন পিন করা।

### যাচাই
- টেস্ট **176/176** (171 + নতুন 5), production build সবুজ।
- লোকাল প্রোডাকশন সার্ভার (JSON মোড, demo tenant + ৫টি সিড অর্ডার,
  পরে store ব্যাকআপ থেকে restore, md5 মিলেছে) + headless Chrome
  (puppeteer chrome-headless-shell, CDP): ৫টি টেমপ্লেট ছবিই
  naturalWidth 360 + fade-in class; নতুন পেজ/এডিটর/অর্ডার —
  ডেস্কটপ (1440) ও মোবাইল (390) দুটোতেই **h-overflow 0**
  (অর্ডার টেবিল 1110px ≤ 1112px কনটেন্ট); কুইক ভিউতে কুরিয়ার
  কন্ট্রোল উপস্থিত; সাইডবারে "অর্ডারসমূহ" লেবেল ক্লিকে URL
  `/dashboard/orders`; মোবাইল এডিটর টগল দৃশ্যমান (grid)।
- স্ক্রিনশট eye-checked (screenshots/phase20-*.png, ৯টি):
  new-page desktop/selected/mobile, editor desktop/mobile,
  orders desktop/mobile/quickview, sidebar-orders। ছবি সব কার্ডে
  স্পষ্ট দেখা যাচ্ছে, সিলেক্টেড কার্ডে গ্রেডিয়েন্ট রিং + ✓।

### লাইভে পাঠাতে হলে
- শুধু কোড push/deploy (parent-এর হাতে) — **SQL কিছু লাগবে না।**
- অযাচাইকৃত: আসল ফোনে touch drag (আগের মতোই ↑/↓ প্রধান পথ)।

## Phase 21 — ল্যান্ডিং পেজ ট্যাব (পেজসমূহ/স্টাইল/ডোমেইন কানেক্ট), সাইট টাইটেল + ফেভিকন, সাবডোমেইন স্পষ্টতা (2026-12-11)

মালিকের অর্গানাইজেশন নির্দেশ: ল্যান্ডিং পেজে ক্লিক করলে ট্যাব থাকবে
(পেজ বানানো / স্টাইল / ডোমেইন কানেক্ট), সাইটের মূল সেটিংসে
WordPress-এর মতো সাইট টাইটেল + ফেভিকন অপশন। সাথে আগের আলোচনার
সাবডোমেইন স্পষ্টতা: কাস্টমারের লিংক = ফ্রি সাবডোমেইন + কাস্টম
ডোমেইন, `/s/` ব্যাকআপ হিসেবে চুপচাপ কাজ করবে। শুধু লোকালে
বিল্ড/প্রিভিউ — **push/deploy হয়নি, SQL লাগবে না** (সাইট পরিচয়
বিদ্যমান `saas_users.modules` jsonb-র `modules.site`-এ)। Phase 19/20
(Baloo হেডিং + Noto বডি, ডার্ক শুধু মেনু, গ্রেডিয়েন্ট) অক্ষত।

### যা বদলেছে
- `app/dashboard/pages/page.js` — ট্যাবযুক্ত শেল (গ্রেডিয়েন্ট পিল
  ট্যাব, `?tab=style|domain` ডিপ-লিংক): **পেজসমূহ** (আগের তালিকা +
  নতুন পেজ; প্রতিটি রোতে সাবডোমেইন লিংক চিপ + "কপি করুন" বাটন,
  লাইভ দেখুন → কাস্টম ডোমেইন/সাবডোমেইন, বাংলা স্লাগে সতর্কতা),
  **স্টাইল** (পেজ বাছাই → ফন্ট + অর্ডার বাটন স্টাইল/অ্যানিমেশন,
  "এই পেজে সেভ করুন" + "সব পেজে প্রয়োগ করুন"), **ডোমেইন কানেক্ট**
  (পেজ বাছাই → ফ্রি সাবডোমেইন কার্ড কপি বাটনসহ + কাস্টম ডোমেইন
  কানেক্ট/DNS/যাচাই — সব এক জায়গায়)।
- `components/DomainCard.js` + `components/PageDesignCard.js` —
  এডিটর থেকে তোলা শেয়ার্ড কার্ড; এডিটরের ডোমেইন/ডিজাইন আগের মতোই
  কাজ করে, ট্যাবেও হুবহু একই কার্ড (একটাই সোর্স অফ ট্রুথ)।
- `components/CopyLink.js` — লিংক চিপ + এক-ট্যাপ কপি (ক্লিপবোর্ড
  ফলব্যাকসহ, "✓ কপি হয়েছে" ফিডব্যাক)।
- `components/DashboardNav.js` — সাবমেনুতে স্টাইল + ডোমেইন কানেক্ট
  (`?tab=` ডিপ-লিংক), ট্যাব অনুযায়ী হাইলাইট; পেজের ভিতরে ট্যাব
  বদলালে ইভেন্টে সাইডবার হাইলাইটও সাথে বদলায়।
- `lib/site-settings.js` (নতুন) — `modules.site = {title,
  faviconUrl}`; whitelist clean (টাইটেল ≤১২০ অক্ষর, ফেভিকন শুধু
  http(s)/মিডিয়া পাথ — `javascript:`/`data:` কখনো storefront
  head-এ যাবে না), `storefrontMetadata()`।
- `app/dashboard/settings/page.js` — সাধারণ ট্যাবে "সাইট সেটিংস
  (টাইটেল ও ফেভিকন)": সাইটের টাইটেল ইনপুট + ফেভিকন প্রিভিউ/
  মিডিয়া পিকার থেকে বাছাই/সরানো; শপের নামের সাথেই এক সেভে যায়।
- `app/api/me/[resource]/route.js` — settings PATCH-এ
  `modules.site` whitelist মার্জ (থিম/অন্য সেভে মুছবে না)।
- `app/s/[slug]/page.js` + `thank-you/page.js` — `generateMetadata`
  এখন মালিকের সাইট টাইটেল (না থাকলে পেজের টাইটেল) + ফেভিকন
  `<link rel="icon">` সব storefront পেজে।
- `lib/page-links.js` (নতুন) — সাবডোমেইন/কাস্টমার লিংক হেল্পার,
  `previewSlug` (সার্ভারের slugify হুবহু মিরর), ইংরেজি স্লাগ
  সাজেশন (`Salat Hijab কালেকশন` → `salat-hijab`)।
- `app/dashboard/pages/new/page.js` — লিংকের নামের ঘরে ইংরেজি
  নির্দেশনা + এক-ট্যাপ সাজেশন বাটন, লাইভ সাবডোমেইন প্রিভিউ
  (সবুজ ✓ সুন্দর / হলুদ সতর্কতা: বাংলা নামে `xn--…` কুৎসিত
  দেখাবে, উদাহরণসহ), Save মেসেজে সাবডোমেইন লিংক।
- `app/dashboard/dashboard.css` — Phase 21 ব্লক (পিল ট্যাব, কপি
  লিংক চিপ, স্লাগ সতর্কতা/সাজেশন, ফেভিকন রো, মোবাইল ট্যাব)।
- `tests/phase21.test.mjs` (নতুন, ৬টি) + phase17/20 পিন হালনাগাদ
  (শেয়ার্ড কার্ড / `previewSlug`)।

### যাচাই
- টেস্ট **182/182** (176 + নতুন 6), production build সবুজ।
- লোকাল প্রোডাকশন smoke (JSON মোড): লগইন, পেজ তালিকা, সেটিংসে
  সাইট টাইটেল+ফেভিকন সেভ, অনিরাপদ ফেভিকন বাতিল, থিম সেভে সাইট
  অক্ষত, storefront + thank-you HTML-এ `<title>` ও
  `rel="icon"` প্রমাণ, স্টাইল PATCH, ডোমেইন attach/remove — সব পাস।
  `data/store.json` ব্যাকআপ থেকে restore (md5 মিলেছে), আপলোড
  পরিষ্কার।
- স্ক্রিনশট eye-checked (screenshots/phase21-*.png, ৯টি): পেজসমূহ
  ট্যাব ডেস্কটপ/মোবাইল, স্টাইল ট্যাব, ডোমেইন কানেক্ট ডেস্কটপ/মোবাইল,
  সেটিংসে টাইটেল+ফেভিকন, নতুন পেজে স্লাগ সাজেশন ও বাংলা সতর্কতা,
  storefront। সব স্ক্রিনে h-overflow 0; storefront
  `document.title` = সেট করা সাইট টাইটেল, favicon href প্রমাণিত।

### লাইভে পাঠাতে হলে
- শুধু কোড push/deploy (parent-এর হাতে) — **SQL কিছু লাগবে না।**

## Phase 22 — প্রফেশনাল পিক্সেল সিস্টেম (CAPI/GTM/TikTok/কনফার্ম-Purchase) + RedX কুরিয়ার (2026-12-12)

মালিকের নির্দেশে ফ্রড চেক স্থগিত; বাকি দুটো (অ্যানালাইসিস:
~/workspace/research_notes/funnelbd-pixel-fraud-courier/ANALYSIS.md)।
শুধু লোকালে বিল্ড/প্রিভিউ — **push/deploy হয়নি।** মার্কেটিং সেটিংস
`modules.marketing` jsonb-তে (SQL লাগে না); অর্ডারে fbp/fbc সেভের
জন্য **ছোট SQL লাগবে** (নিচে)।

### যা বদলেছে
- `lib/marketing.js` (নতুন) — সেটিংস get/clean (টোকেন: খালি=আগেরটা,
  null=মুছবে; GTM/TikTok whitelist), CAPI Purchase ইভেন্ট বিল্ডার
  (হ্যাশ করা ফোন 88-প্রিফিক্সসহ/নাম, fbp/fbc/IP/user-agent, contents),
  `sendCapiPurchase` (একবারই পাঠানোর পতাকা `purchaseSentAt`, ব্যর্থতায়
  `purchaseError` নোট, কখনো throw করে না), instant মোডে অর্ডারের
  সাথেই CAPI (event_id = অর্ডার ID — ব্রাউজার ইভেন্টের সাথে ডিডুপ),
  confirmed মোডে প্রথম processing-এ CAPI (`fc_purchase_<id>` —
  মালিকের WordPress লজিক হুবহু), টেস্ট ইভেন্ট (test_event_code)।
- `app/dashboard/marketing/page.js` — নতুন করে সেকশনভিত্তিক সুন্দর
  ডিজাইন: Facebook Pixel + Access Token (মাস্ক করা) + টেস্ট ইভেন্ট
  বাটন, Purchase মোড রেডিও কার্ড (অর্ডার হলেই / শুধু কনফার্ম হলে,
  গ্রেডিয়েন্ট সিলেক্টেড রিং), GTM ID, TikTok Pixel ID; ব্র্যান্ড চিপ
  আইকন, চালু/বন্ধ ব্যাজ, বাংলায় গাইড নোট।
- `components/StorefrontTracking.js` (নতুন) — সব শপ পেজে (ল্যান্ডিং +
  thank-you) Facebook/GTM/TikTok ট্যাগ ইনজেকশন; `components/ThankYou.js`
  Purchase/CompletePayment/dataLayer purchase শুধু instant মোডে।
- `app/api/public/order/route.js` — অর্ডারের সাথে `_fbp`/`_fbc` কুকি +
  user-agent সেভ; instant মোডে সার্ভার CAPI টুইন।
- `app/api/me/[resource]/route.js` — settings PATCH-এ
  `modules.marketing` মার্জ; `POST /api/me/marketing-test` টেস্ট
  ইভেন্ট; অর্ডার স্ট্যাটাস PATCH-এ কনফার্ম হুক (বাল্কও একই পথে)।
- `lib/auth-server.js` — CAPI টোকেন + RedX টোকেন মাস্ক
  (`marketingTokenSet`, courierSet-এ redxToken)।
- `lib/store.js` + `supabase-saas-setup.sql` — অর্ডারে fbp/fbc/
  userAgent/purchaseSentAt/purchaseError (দুই ব্যাকএন্ডেই)।
- **RedX কুরিয়ার** — `lib/courier.js`-এ payload builder + send
  (`POST openapi.redx.com.bd/v1.0.0-beta/parcel`,
  `API-ACCESS-TOKEN: Bearer <jwt>`, tracking_id write-back),
  `app/dashboard/courier/redx/page.js` সেটিংস (টোকেন মাস্ক, Pickup
  Store ID, ডিফল্ট ডেলিভারি এরিয়া ID+নাম), কুরিয়ার হাবে RedX কার্ড,
  সাইডবার সাবমেনু, অর্ডার লিস্ট/ডিটেইলে RedX অপশন + ডিফল্ট প্রোভাইডার।
- `app/dashboard/dashboard.css` — Phase 22 ব্লক (মার্কেটিং সেকশন,
  ব্র্যান্ড চিপ, মোড কার্ড, টেস্ট রো, মোবাইল)।
- `tests/phase22.test.mjs` (নতুন, ৭টি)।

### যাচাই
- টেস্ট **189/189** (182 + নতুন 7), production build সবুজ।
- লোকাল প্রোডাকশন smoke (JSON মোড + fake Meta Graph + fake RedX,
  ২৫টি চেক সব পাস): সেটিংস সেভ/মাস্ক/খালি টোকেনে সংরক্ষণ,
  storefront-এ FB+GTM+TikTok মার্কার, টেস্ট ইভেন্টে test_event_code,
  instant অর্ডারে CAPI (event_id=অর্ডার ID, fbp/fbc/UAসহ),
  confirmed মোডে অর্ডারের সময় CAPI নেই → processing-এ একবারই ফায়ার
  (পুনরায় processing-এ দ্বিতীয়বার নয়), RedX send + write-back +
  auth হেডার, অন্য টেন্যান্টের অর্ডারে 404 (আইসোলেশন)।
  `data/store.json` ব্যাকআপ থেকে restore (md5 মিলেছে)।
- স্ক্রিনশট eye-checked (screenshots/phase22-*.png, ৫টি): marketing
  desktop/mobile, courier RedX desktop/mobile, courier hub desktop;
  সব স্ক্রিনে h-overflow 0।

### লাইভে পাঠাতে হলে
- আগে এই SQL লাইভে চালাতে হবে (idempotent, setup SQL-এও আছে):
  `alter table saas_orders add column if not exists fbp text;`
  `alter table saas_orders add column if not exists fbc text;`
  `alter table saas_orders add column if not exists user_agent text;`
  `alter table saas_orders add column if not exists purchase_sent_at timestamptz;`
  `alter table saas_orders add column if not exists purchase_error text;`
- অযাচাইকৃত: আসল Meta CAPI/RedX API (শুধু fake সার্ভার; RedX
  ডিফল্ট এরিয়া মডেল — প্রতি-অর্ডার এরিয়া পিকার নেই), TikTok
  সার্ভার-সাইড Events API নেই (শুধু ব্রাউজার; confirmed মোডে TikTok
  CompletePayment যায় না), ViewContent/InitiateCheckout ইভেন্ট নেই।

## Phase 23 — ট্যাব + Enable-First (মার্কেটিং ও কুরিয়ার) + রিসার্চ extras (2026-12-12)

মালিকের রিডিজাইন: মার্কেটিংয়ের স্তূপ করা বাক্স ও কুরিয়ার "হাব" বাদ —
দুটোই এখন ট্যাব; প্রতিটি ট্যাবে আগে Enable সুইচ, তারপর ফিল্ড, নিচে
Save। **মালিকের নতুন standing process (2026-12-12): আগে রিসার্চ —
কোথায় কী লাগবে, কী কী থাকবে জানিয়ে তারপর বিল্ড; শুধু বলা কথাই
বাস্তবায়ন নয়।** এই ফেজে প্রফেশনাল প্ল্যাটফর্ম (Shopify/WooCommerce
পিক্সেল প্লাগিন, BD প্রতিযোগী) রিসার্চ করে বাড়তি জিনিস যোগ হয়েছে —
নোট: ~/workspace/research_notes/funnelbd-pixel-fraud-courier/TAB-RESEARCH.md
শুধু লোকালে বিল্ড/প্রিভিউ — **push/deploy হয়নি।**

### রিসার্চ থেকে এখনই যোগ (included now)
- Facebook: টেস্ট ইভেন্ট (আগের), **ডোমেইন ভেরিফিকেশন meta-tag ফিল্ড**
  (পুরো tag পেস্ট করলেই storefront head-এ যাবে), **funnel events**
  ViewContent/AddToCart/InitiateCheckout, advanced matching (CAPI হ্যাশ)।
- GTM: **Enable Data Layer / E-commerce Data Layer / Order Data Layer**
  সুইচ (ডিফল্ট বন্ধ; page_view, view_item, add_to_cart, begin_checkout,
  purchase — items/value/currency/order, PII নেই, Purchase মোড মেনে)।
- TikTok: **Events API Access Token + টেস্ট ইভেন্ট**, সার্ভার
  CompletePayment (Purchase মোড + event_id ডিডুপ, একবারই), funnel events।
- কুরিয়ার: **ডিফল্ট কুরিয়ার** বাছাই, **কনফার্ম হলেই অটো-সেন্ড** সুইচ,
  অর্ডারে **ট্র্যাকিং লিংক** (Steadfast/Pathao; RedX-এর পাবলিক লিংক নেই),
  COD = সর্বমোট (ডেলিভারি চার্জসহ) আগের মতোই।

### পরে প্রস্তাব (proposed later)
- Server-side GTM (নিজের সাবডোমেইন/hosting লাগে), GA4/Google Ads
  সরাসরি ট্যাব (GTM দিয়েই হয়), Consent Mode, ইভেন্ট লগ/ডায়াগনস্টিকস,
  প্রোডাক্ট ক্যাটালগ ফিড, কুরিয়ার webhook/status sync, connection
  test/balance/store loading, লেবেল প্রিন্ট, COD reconciliation, SMS,
  fraud history (মালিকের নির্দেশে স্থগিত), CarryBee/Paperfly।

### যা বদলেছে
- `lib/integration-settings.js` (নতুন, client-safe) — COURIER_PROVIDERS
  (৪র্থ কুরিয়ারের কাঠামো প্রস্তুত), enable অনুমান (explicit জেতে;
  পুরনো সেটআপ করা = চালু), enabled+ready ফিল্টার, ডিফল্ট কুরিয়ার,
  অটো-সেন্ড ফ্ল্যাগ, ট্র্যাকিং URL।
- `lib/marketing.js` — enable ফ্ল্যাগ (facebook/gtm/tiktok), data-layer
  সুইচ, fbDomainVerification, tiktokAccessToken (মাস্কড, খালি=আগেরটা),
  TikTok Events API সেন্ড/টেস্ট, instant/confirmed দুই মোডেই FB+TikTok।
- `lib/data-layer.js` (নতুন) — dataLayer ইভেন্ট বিল্ডার + funnel
  payload/push (FB/TikTok/GTM)।
- `components/StorefrontTracking.js` — শুধু চালু ইন্টিগ্রেশন লোড হয়;
  dataLayer পুশ GTM-এর আগে; ViewContent। `components/ThankYou.js` —
  GTM purchase শুধু order data layer চালু থাকলে। `components/OrderForm.js`
  — AddToCart/InitiateCheckout + dataLayer।
- `app/dashboard/marketing/page.js` — ট্যাব (Facebook/GTM/TikTok),
  enable-first, প্রতি ট্যাবে আলাদা partial save, `?tab=` ডিপ-লিংক।
- `app/dashboard/courier/page.js` — ট্যাব (Steadfast/Pathao/RedX),
  "এই কুরিয়ার চালু করুন", সাধারণ অপশন (ডিফল্ট/অটো-সেন্ড/নোট);
  পুরনো `/dashboard/courier/<provider>` URL ট্যাবে redirect।
- `components/DashboardNav.js` — "কুরিয়ার হাব" বাদ; কুরিয়ার ও
  মার্কেটিং সাবমেনু ট্যাব ডিপ-লিংক, ট্যাব অনুযায়ী হাইলাইট।
- অর্ডার লিস্ট/quick-view/ডিটেইল — শুধু চালু+সেটআপ-সম্পূর্ণ কুরিয়ার
  অপশনে; একটাও না থাকলে সেটআপের লিংক; ট্র্যাকিং লিংক।
- `lib/courier.js` — enabled+ready ছাড়া সেন্ড নয় (বাংলা গাইড),
  ডিফল্ট কুরিয়ার, `maybeAutoSendCourier`; কোনো কুরিয়ার না থাকলে
  ভুল provider লিখে failed করে না।
- `app/api/me/[resource]/route.js` — courier whitelist + enabledProviders
  প্রতি-provider মার্জ, defaultProvider/autoSendOnConfirm, কনফার্মে
  অটো-সেন্ড হুক, marketing-test provider (facebook/tiktok)।
- `lib/auth-server.js` — TikTok টোকেন মাস্ক। `lib/site-settings.js` —
  ডোমেইন ভেরিফিকেশন meta। `lib/store.js` — TikTok অর্ডার ফ্ল্যাগ ম্যাপিং।
- `app/dashboard/settings-shared.js` — EnableSwitch + IntegrationTabs।
  `app/dashboard/dashboard.css` — ট্যাব/সুইচ/ব্যাজ স্টাইল, মোবাইল।
- Enable অবস্থা per-tenant: marketing `modules.marketing` jsonb,
  courier `user.courier.enabledProviders` — **নতুন SQL শুধু TikTok
  ফ্ল্যাগের জন্য** (নিচে; Phase 22 SQL-এর সাথেই চালাতে হবে)।

### যাচাই
- টেস্ট **198/198** (আগের 189 + Phase 23-এর 9; পুরনো pin আপডেট:
  marketing defaults, ThankYou dataLayer, sidebar ট্যাব লিংক, courier
  disabled বার্তা)। Production build green।
- JSON smoke **36/36** (fake Meta/TikTok/Steadfast সার্ভার): enable/
  disable persistence, টোকেন মাস্ক, ডোমেইন meta, storefront মার্কার
  প্রতি সুইচ, টেস্ট ইভেন্ট দুটোই, confirmed মোডে অর্ডারে ইভেন্ট নেই →
  কনফার্মে CAPI+TikTok+অটো-কুরিয়ার, write-back, বন্ধ কুরিয়ার সেন্ড
  ব্লক, পুরনো URL redirect। `data/store.json` restore (md5 মিলেছে)।
- স্ক্রিনশট eye-checked (screenshots/phase23-*.png, ১০টি): marketing
  ৩ ট্যাব desktop + facebook/gtm mobile, courier ৩ ট্যাব desktop +
  steadfast/redx mobile; সব স্ক্রিনে h-overflow 0।

### লাইভে পাঠাতে হলে
- Phase 22 SQL-এর সাথে এই দুটোও (idempotent, setup SQL-এ আছে):
  `alter table saas_orders add column if not exists tiktok_purchase_sent_at timestamptz;`
  `alter table saas_orders add column if not exists tiktok_purchase_error text;`
- অযাচাইকৃত: আসল Meta CAPI/TikTok Events API/RedX/Steadfast API
  (শুধু fake সার্ভার), RedX ডিফল্ট এরিয়া মডেল, ttclid/_ttp ক্যাপচার
  নেই (হ্যাশ ফোন/IP/UA দিয়ে ম্যাচ), আসল ফোনে ট্যাব টাচ আচরণ।

## Phase 23b/24 — Neat-clean ট্যাব + ড্যাশবোর্ড ভাষা সিলেক্ট (2026-12-12)

মালিকের ফিডব্যাক: ট্যাবগুলো আরো neat/clean/simple, instruction লেখা
("Pixel ID অমুক জায়গায় পাবেন") বাদ। সাথে Settings-এ ভাষা সিলেক্ট —
থিমের মতো, ডিফল্ট বাংলা, এক ক্লিকে English, per-user সেভ।
শুধু লোকালে — **push/deploy হয়নি, মালিকের প্রিভিউ + OK বাকি।**

### রিসার্চ (standing process)
প্রফেশনাল প্ল্যাটফর্ম অ্যাডমিন chrome (মেনু/টাইটেল/বাটন/লেবেল/টেবিল/
সেটিংস) localize করে, সেলারের নিজের কনটেন্ট (প্রোডাক্ট/পেজের লেখা,
কাস্টমার ডাটা) কখনো অনুবাদ করে না — এই স্কোপই নেওয়া হয়েছে।
- Included now: পুরো ড্যাশবোর্ড UI (সাইডবার, overview, orders,
  products, pages/editor chrome, media, incomplete, wallet, blocker,
  settings, marketing/courier ট্যাব), বাংলা সংখ্যা→English digit,
  placeholder/title/aria-label।
- Proposed later: সার্ভার error message-এর ইংরেজি, মার্কেটিং হোমপেজ ও
  Super Admin-এর ভাষা, তারিখ ফরম্যাট per-language, storefront ভাষা
  (সেলারের নিজের পছন্দ অনুযায়ী আলাদা ফিচার হিসেবে)।

### যা বদলেছে
- `app/dashboard/marketing/page.js` + `app/dashboard/courier/page.js`
  — সব instruction note/hint বাদ, placeholder ছোট, Purchase মোডের
  বর্ণনা এক লাইন। কোনো ফাংশনালিটি বাদ যায়নি।
- `lib/i18n.js` (নতুন) — ভাষা preference (modules.dashboard.language,
  jsonb — **SQL লাগবে না**) + বাংলা→English phrase dictionary +
  translateDashboardText (বাংলা মোডে byte-identical)।
- `components/DashboardLanguage.js` (নতুন) — English বাছলে ড্যাশবোর্ড
  UI টেক্সট জায়গায় অনুবাদ (MutationObserver, form value ছোঁয় না,
  বাংলায় ফিরলে হুবহু আগের লেখা restore)।
- `app/dashboard/settings/page.js` — "ভাষা" সেকশন (বাংলা/English),
  ক্লিকেই পুরো ড্যাশবোর্ড বদলায় + অ্যাকাউন্টে সেভ।
- `app/dashboard/layout.js` — সার্ভার থেকে ভাষা (no-flash)।
- `app/api/me/[resource]/route.js` — dashboard partial merge:
  theme/language একটা সেভ করলে অন্যটা মোছে না, whitelist-clean।
- `app/dashboard/dashboard.css` — Phase 23b/24 ব্লক: ট্যাব সেকশনে
  বেশি whitespace, পরিষ্কার hierarchy।
- `tests/phase24.test.mjs` (নতুন, ৫টি)।

### যাচাই
- টেস্ট **203/203** (198 + নতুন 5), production build সবুজ।
- JSON smoke 12/12: ডিফল্ট বাংলা, English সেভ/persist, theme অক্ষত,
  ভুল ভাষা→বাংলা, প্রধান রুট 200। `data/store.json` restore (md5 মিলেছে)।
- স্ক্রিনশট eye-checked (screenshots/phase24-*.png, ৭টি): marketing
  clean desktop/mobile, courier clean desktop, English overview/
  orders/settings desktop, English mobile। Desktop h-overflow 0;
  mobile overview-তে off-canvas মেনুর জন্য scrollWidth বেশি দেখায়
  (আগের আচরণ, চোখে ঠিক আছে)।
- অযাচাইকৃত: আসল ফোনে ভাষা বদলের অভিজ্ঞতা; কিছু লম্বা বাংলা
  বাক্য (error message) English মোডেও বাংলায় থাকতে পারে।

## Phase 25 — মালিকের ৬ ল্যান্ডিং পেজ + সেকশন লাইব্রেরি (2026-12-14)
মালিকের দেওয়া zip (landing-pages.zip ৬ পেজ + section-library.zip
৮ ক্যাটাগরি × ৬ স্টাইল = ৪৮ ডিজাইন) হুবহু বসানো। শুধু লোকালে —
push/deploy হয়নি, প্রিভিউ + OK বাকি। SQL লাগবে না।
- রিসার্চ: ~/workspace/research_notes/funnelbd-templates-library/RESEARCH.md
  (Elementor/Brizy/Divi মডেল: structured data, category+thumbnail
  library, global colour token, dynamic price/image binding)।
- Extraction: প্রতিটা ডিজাইনের টেক্সট/ছবি editable field
  ({{fN}} placeholder + schema), CSS রং var(--ws-theme) token-এ
  (hue-offset, ডিফল্টে হুবহু আসল রং), JS uid-scoped।
  lib/design-library-data.js (সার্ভার) + design-library-meta.js
  (ড্যাশবোর্ড বান্ডল), lib/design-library.js, lib/design-render.js,
  components/DesignSection.js। টেমপ্লেট ছবি public/template-assets/।
- পিকার: শুধু "ল্যান্ডিং পেজ ১–৬" বড় স্ক্রিনশটসহ; পুরনো ৫
  টেমপ্লেট hiddenFromPicker (আগের পেজ ভাঙবে না, renderer অক্ষত)।
  হোমপেজেও আসল স্ক্রিনশট।
- ইম্পোর্ট: ৮ design সেকশন, প্রোডাক্ট থেকে ছবি/দাম বাইন্ড,
  এডিট/ডিলিট/drag-drop/on-off/যেকোনো জায়গায় যোগ — সব আগের এডিটরে।
- সেকশন লাইব্রেরি: insert bar-এ ফোল্ডার বাটন → modal, ৮ ক্যাটাগরি
  ট্যাব, ৪৮ thumbnail প্রিভিউ, ক্লিকে ওই জায়গায় ইম্পোর্ট।
- থিম কালার: PageDesignCard-এ পেজ থিম কালার (design.themeColor)
  পুরো পেজ recolor; সেকশন-ভিত্তিক কালার override + reset।
- Checkout ডিজাইন: হেডিং ডিজাইন + আমাদের OrderForm (COD লজিক আমাদের)।
- Thumbnail: public/template-thumbs/tpl-*.png (৬) +
  public/section-thumbs/*.png (৪৮) + template-assets (১৮) —
  push-এ binary ফাইল আলাদা করে যেতে হবে।
- যাচাই: টেস্ট 210/210, build সবুজ, JSON smoke (৬ preview 200,
  ইম্পোর্ট→storefront, থিম recolor, সেকশন কালার, লাইব্রেরি insert,
  field edit, delete; store.json md5 restore মিলেছে)।
- সৎ গ্যাপ: checkout ফর্মের ভিতরের ডিজাইন আমাদের ফর্ম (হেডিং ডিজাইন
  হুবহু); আইকন/সাজসজ্জা এডিটেবল নয় (টেক্সট/ছবি/দাম/কালার এডিটেবল);
  আসল ফোনে touch-drag আগের মতোই অযাচাইকৃত।

## Phase 25b — টেমপ্লেট ছবি মিলিয়ে বদল (2026-12-14)
মালিকের ফিডব্যাক: মধুর পেজে তরমুজের ছবি, পাঞ্জাবিতে স্যুটের ছবি —
মিলছে না এমন ছবি প্রফেশনাল মিলিয়ে-যাওয়া ছবি দিয়ে বদল। শুধু
লোকালে, push হয়নি।
- বদলানো ছবি (একই ফাইলনাম/অনুপাত, Pexels ফ্রি লাইসেন্স, লোকালে
  public/template-assets/-এ সংরক্ষিত): tpl-honey-1 (তরমুজ → মধুর
  জার+ডিপার), tpl-honey-3 (অলিভ অয়েল → মৌচাক), tpl-panjabi-1/2/3
  (স্যুট/শার্ট → পাঞ্জাবি পরা মডেল), tpl-attar-1/2/3 (ব্র্যান্ডেড
  Chanel → আনব্র্যান্ডেড আতর/পারফিউম বোতল)। স্মার্টওয়াচ/স্কিনকেয়ার/
  ইবুকের ছবি আগেই মিলছিল, অপরিবর্তিত।
- lib/preview-data.js: ৬ টেমপ্লেটের প্রিভিউতে generic DEMO
  প্লেসহোল্ডারের বদলে টেমপ্লেটের নিজের ছবি (tplBundle) — পিকার ও
  প্রিভিউতে আসল ডিজাইন দেখা যায়।
- থাম্বনেইল regenerate: public/template-thumbs/tpl-*.png (৬)।
  সেকশন লাইব্রেরির ছবি মালিকের নিজের প্রোডাক্ট ছবি — অপরিবর্তিত।
- বাকি (মালিক পাঠাবেন): হেডার সেকশনের ৬ স্টাইলের নতুন কোড —
  বর্তমানগুলো প্রায় একই রকম, নতুন কোড এলে বসবে; এখন ছোঁয়া হয়নি।
- যাচাই: টেস্ট 210/210, build সবুজ, স্ক্রিনশট phase25b-*
  (পিকার ডেস্কটপ + ৬ টেমপ্লেট মোবাইল) চোখে যাচাই, store.json md5
  অপরিবর্তিত।

## Phase 25c — নতুন হেডার স্টাইল ১/৩/৫ অতিরিক্ত যোগ (2026-12-14)
মালিকের header-section.zip থেকে শুধু স্টাইল ১, ৩, ৫ — আগের ৬ হেডার
অক্ষত রেখে অতিরিক্ত যোগ (মোট ৯ হেডার)। শুধু লোকালে, push হয়নি।
- lib/design-library-data.js + design-library-meta.js: header-7
  (White Image First, নতুন ১), header-8 (Purple Gradient Gadget,
  নতুন ৩), header-9 (Rose Pink Arch, নতুন ৫) — Phase 25-এর একই
  extraction: editable {{fN}} field, CSS রং var(--ws-theme) token
  (ডিফল্টে হুবহু আসল রং, থিম কালারে recolor), uid-scoped class।
  ছাড়ের লাল badge/live dot semantic রং হিসেবে অপরিবর্তিত।
- ছবি লোকালে public/template-assets/header-new-{1,3,5}.jpg
  (Unsplash থেকে নামানো; ১ নম্বরের তরমুজের ছবি মধুর ছবি দিয়ে বদল,
  Phase 25b-র মতো মিলিয়ে)। Thumbnail public/section-thumbs/
  header-{7,8,9}.png (430×560)।
- এডিটর লাইব্রেরি কার্ডে স্টাইল ৭/৮/৯ লেবেল; tests/phase25.test.mjs
  হেডার সংখ্যা ৯ ধরে আপডেট।
- যাচাই: টেস্ট 210/210, production build সবুজ, স্ক্রিনশট
  phase25c-* (লাইব্রেরি হেডার ট্যাব desktop+mobile ৯ কার্ড, নতুন
  হেডার ইম্পোর্ট করে এডিটর মোবাইল) চোখে যাচাই, store.json md5
  অপরিবর্তিত। SQL লাগবে না। Push-এ binary: section-thumbs ৩ +
  template-assets ৩ আলাদা করে যেতে হবে।

## Phase 25 push fix — ছবি কোডে প্যাক, এক push-এ সব (2026-12-14)
সমস্যা: ৮৩টা binary ছবি push-files নেয় না, আলাদা আপলোডে প্রতিটায়
মালিকের Allow কার্ড। সমাধান: সব ছবি base64 হিসেবে কোডে প্যাক।
- scripts/pack-images.mjs: public/{template-thumbs,section-thumbs,
  template-assets}/*.jpg (১১+৫১+২১=৮৩) → lib/images-data.js (3.1MB,
  server-only, client bundle-এ যায় না)।
- app/api/img/[...path]/route.js: /api/img/<dir>/<file> থেকে JPEG
  সার্ভ, Cache-Control immutable (ব্রাউজার একবারই নামাবে); সাবডোমেইনেও
  চলে (middleware /api/* পাস করে)।
- রেফারেন্স বদল: app/page.js, dashboard/pages/new (পিকার),
  dashboard/pages/[id]/edit (লাইব্রেরি + ছবি-ফিল্ড প্রিভিউ),
  lib/preview-data.js → /api/img/...; lib/design-render.js রেন্ডারের
  সময় /template-assets/ → /api/img/template-assets/ (DB-তে ছোট পাথই
  থাকে, data URI ঢোকে না)।
- public/ ফাইলগুলো লোকালে অক্ষত, কিন্তু সাইট আর ওগুলোর ওপর নির্ভর
  করে না। ছবি বদলালে pack-images আবার চালাতে হবে।
- যাচাই: টেস্ট 211/211 (নতুন packed-image টেস্টসহ), build সবুজ
  (dashboard bundle অপরিবর্তিত), লোকাল সার্ভারে img রুট 200 +
  immutable হেডার, সার্ভ করা বাইট মূল ফাইলের md5-হুবহু, হোমপেজ ও
  /preview/tpl-honey HTML-এ শুধু /api/img রেফারেন্স। store.json
  md5 অপরিবর্তিত। SQL লাগবে না।

## Phase 26 — instruction/helper text cleanup (2026-12-14, local only)
মালিকের অভিযোগ: পরামর্শ-ধাঁচের লেখা ("— সুন্দর লিংক, কাস্টমারকে এটাই
দেবেন।") অপেশাদার/AI-লেখা মনে হয়। পুরো UI অডিট করে ১৪২টি
instruction/helper/advice টেক্সট সরানো (ড্যাশবোর্ড ১০৬ + auth/super/
homepage/components/i18n ৩৬)। লেবেল/বাটন/error/empty-state থাকে।
Kept-essential (TrxID নির্দেশনা, DNS রেকর্ড, মিডিয়া সীমা, WhatsApp
ভ্যারিয়েবল ইত্যাদি) তালিকায় কারণসহ flag। সাবডোমেইন ব্যানার এখন শুধু
লিংক+copy; slug লেবেল শুধু "লিংকের নাম"। পূর্ণ তালিকা:
~/workspace/research_notes/funnelbd-instruction-texts/LIST.md
টেস্ট 211/211 (3টি string-assert আপডেট), build সবুজ, লোকাল সার্ভারে
HTML যাচাই (advice টেক্সট ০), store.json md5 অপরিবর্তিত। স্ক্রিনশট
নেওয়া যায়নি (headless Chrome WebGL policy ব্লক)। Push হয়নি।

## Phase 26 REVERTED + Phase 27 — এডিটর প্যানেল ফিক্স (2026-12-14, local only)
মালিক Phase 26-এর ১৪২ লেখা সরানো প্রত্যাখ্যান করেছেন ("এত সরানোর
দরকার নাই, যেমন আছে থাকুক")। Phase 26-এ বদলানো ২৫ ফাইল GitHub
main (লাইভ অবস্থা) থেকে হুবহু রিস্টোর — শুধু সাবডোমেইন ব্যানারের
পরামর্শ লাইন "— সুন্দর লিংক, কাস্টমারকে এটাই দেবেন।" সরানো আছে
(app/dashboard/pages/new/page.js)।
Phase 27 এডিটর (মালিকের অভিযোগ অনুযায়ী):
- Insert bar: বড় টেক্সট বাটন বাদ — Elementor-স্টাইলে শুধু দুটো
  ছোট গোল আইকন বাটন (＋ নতুন সেকশন / ফোল্ডার সেকশন লাইব্রেরি),
  hairline-এর ওপর, hover tooltip।
- সেকশন on/off টগল ছোট (34×20), "চালু/বন্ধ" লেবেল বাদ।
- TRUE লাইভ প্রিভিউ: সেভ-করা iframe বাদ; এডিটরের বর্তমান state
  ক্লায়েন্ট-সাইডে স্টোরফ্রন্টের একই SectionRenderer/PageShell দিয়ে
  রেন্ডার — টেক্সট/ছবি/কালার এডিট, সেকশন যোগ/মোছা/reorder/on-off
  সাথে সাথে প্রিভিউতে, Save ছাড়াই। প্রিভিউতে incomplete capture
  বন্ধ + form submit/link click ব্লক (অর্ডার/নেভিগেশন হবে না)।
  সৎ সীমা: ডিজাইন সেকশনের নিজের JS (স্লাইডার অ্যানিমেশন) প্রিভিউতে
  চলবে না, কনটেন্ট/কালার সাথে সাথে বদলাবে।
- যাচাই: টেস্ট 216/216 (নতুন tests/phase27.test.mjs ৫টি), build
  সবুজ, headless Chrome-এ ডেমো এডিটরে হেডলাইন টাইপ করে সেভ ছাড়াই
  প্রিভিউ বদলাতে দেখা গেছে (স্ক্রিনশট phase27-editor-desktop/
  mobile/livepreview), store.json md5 অপরিবর্তিত। Push হয়নি।

## Phase 28 — Elementor-style এডিটর (2026-12-14, local only)
মালিকের চাওয়া: বড় এডিটিং স্ক্রিন, Desktop/Mobile প্রিভিউ টগল,
প্রিভিউতে লেখা/ছবিতে ক্লিক করলেই বাম প্যানেলে সেই ফিল্ড এডিট,
Style ট্যাবে কালার/ফন্ট সাইজ। রিসার্চ:
~/workspace/research_notes/funnelbd-editor-click-edit/RESEARCH.md
- লেআউট: বাম প্যানেল 400px ফিক্সড, প্রিভিউ বাকি পুরো জায়গা
  (আগে প্রিভিউ ছিল মাত্র 340px), প্রিভিউ হাইট 80vh পর্যন্ত।
- ডিভাইস টগল (ডেস্কটপ/মোবাইল): মোবাইলে 390px ফোন ফ্রেমে প্রিভিউ।
- Click-to-edit: ডিজাইন সেকশনের টেক্সট ফিল্ড render-এ
  data-ws-field span (শুধু এডিটর প্রিভিউতে; ছবিতে img ট্যাগে),
  ক্লাসিক সেকশনে SectionRenderer edit prop দিয়ে একই মার্কার।
  ক্লিক → সেকশন+ফিল্ড সিলেক্ট, এলিমেন্ট হাইলাইট (ম্যাজেন্টা
  আউটলাইন), বাম প্যানেলের ওপরে ElementPanel খোলে, ইনপুট ফোকাস।
  মোবাইলে প্রিভিউতে ক্লিক করলে এডিট প্যানেলে নিয়ে যায়।
- ElementPanel: কনটেন্ট ট্যাব (সেই ফিল্ডের এডিটর) + স্টাইল ট্যাব
  (লেখার কালার, ব্যাকগ্রাউন্ড কালার, ফন্ট সাইজ স্লাইডার+px,
  ফন্ট ওজন, অ্যালাইনমেন্ট; প্রতিটায় রিসেট)। স্টাইল থাকে
  section.data.styles[fieldKey]-তে (jsonb, SQL লাগে না),
  lib/section-styles.js দিয়ে সার্ভার-সাইড whitelist sanitize,
  স্টোরফ্রন্ট ও লাইভ প্রিভিউতে হুবহু একই প্রয়োগ। স্টাইল ছাড়া
  পেজ আগের মতোই byte-identical রেন্ডার।
- সৎ সীমা: অর্ডার ফর্মের ভেতরের ফিল্ড/বাটন, কোড-বক্স আর
  কালার-অপশন সেকশনে ফিল্ড-ক্লিক নেই (সেকশন সিলেক্ট হয়);
  ডিজাইন সেকশনের JS অ্যানিমেশন প্রিভিউতে চলে না (Phase 27-এর মতো)।
- যাচাই: টেস্ট 220/220 (নতুন tests/phase28.test.mjs ৪টি, phase27-এর
  ১ assert নতুন ম্যাপিংয়ে আপডেট), build সবুজ, headless Chrome-এ
  ডেমো এডিটরে হেডলাইনে আসল মাউস ক্লিক → প্যানেল+ফোকাস+হাইলাইট,
  টাইপে প্রিভিউ সাথে সাথে বদল, স্টাইল কালার #dc2626 + 44px
  প্রিভিউতে প্রমাণিত, মোবাইল টগলে ক্যানভাস 390px, মোবাইল
  ভিউপোর্টে প্রিভিউ-ক্লিক → প্যানেল। স্ক্রিনশট phase28-*।
  store.json md5 অপরিবর্তিত (70e58a91…)। Push হয়নি।
- Push ফাইল: lib/section-styles.js (নতুন), lib/design-render.js,
  lib/design-library.js, lib/page-sections.js,
  components/DesignSection.js, components/SectionRenderer.js,
  app/dashboard/pages/[id]/edit/page.js, app/dashboard/dashboard.css,
  tests/phase27.test.mjs, tests/phase28.test.mjs, CHANGED-FILES.md
  (Phase 27-এর ফাইলগুলোও এখনো push বাকি — একসাথে যাবে।)

## Phase 29 — এডিটর/সেটিংস পুনর্গঠন (2026-12-14, local only)
মালিকের স্পেক: এডিটর শুধু ডিজাইন (Elementor মডেল), বাকি সব পেজ
সেটিংসে। রিসার্চ: ~/workspace/research_notes/funnelbd-editor-restructure/RESEARCH.md
- পেজ লিস্ট: প্রতি পেজে এডিট করুন (নতুন ট্যাব) | ডুপ্লিকেট | মুছুন |
  সেটিংস (মুছুনের পাশে)। পুরনো স্টাইল/ডোমেইন কানেক্ট ট্যাব বাদ —
  স্টাইল এডিটরে, ডোমেইন সেটিংসে। সাইডবার সাবমেনুও সেই অনুযায়ী।
- নতুন সেটিংস স্ক্রিন /dashboard/pages/[id]/settings — ট্যাব:
  প্রোডাক্ট (একাধিক সংযুক্ত, প্রতি প্রোডাক্টে ভ্যারিয়েশন on/off,
  কাস্টমার একটা/একাধিক বাছতে পারবে) | ডোমেইন কানেক্ট (সাবডোমেইন +
  কাস্টম ডোমেইন, সরানো) | ডেলিভারি চার্জ (সরানো) | URL (টাইটেল +
  slug; reserved/অন্য পেজের slug রিজেক্ট) | চেকআউট ফর্ম (ডিফল্ট
  নাম/ফোন/ঠিকানা + কাস্টম ফিল্ড; টাইটেল/placeholder এডিট, on/off,
  আবশ্যক, ↑/↓ রিঅর্ডার, কাস্টম মুছুন)। একটাই Save বাটন।
- সেটিংস থাকে বিদ্যমান design jsonb-তে design.pageSettings হিসেবে
  (lib/page-settings.js; cleanPageDesign preserve করে) — পেজের
  জন্য SQL লাগে না। পুরনো পেজে সেটিংস না থাকলে ডিফল্ট
  নাম/ফোন/ঠিকানা + একাধিক প্রোডাক্ট মোড হুবহু আগের মতো।
- চেকআউট কাস্টম ফিল্ড: সার্ভার-সাইড required যাচাই (লেবেলসহ বাংলা
  এরর), মান অর্ডারের সঙ্গে customFields [{id,label,value}] সেভ,
  অর্ডার ডিটেইলে প্রদর্শন। single মোডে সার্ভারও একাধিক প্রোডাক্ট
  রিজেক্ট করে; ভ্যারিয়েশন-অফ প্রোডাক্টে ভ্যারিয়েশন চাওয়া হয় না
  (স্টোরফ্রন্ট/অর্ডার/incomplete তিন জায়গাতেই)। incomplete capture
  আগের মতোই; thank-you অপরিবর্তিত।
- ⚠️ SQL লাগবে (একটাই): saas_orders.custom_fields jsonb —
  supabase-saas-setup.sql-এ create + add column if not exists
  (idempotent)। লাইভে কাস্টম ফিল্ড ব্যবহারের আগে ফাইলটা রান করতে
  হবে। সুরক্ষা: কাস্টম মান না থাকলে কলামটা insert-এ পাঠানোই হয়
  না, তাই SQL রানের আগেও ডিফল্ট চেকআউটের অর্ডার ভাঙবে না।
- এডিটর (নতুন ট্যাব): প্রোডাক্ট/ডোমেইন/ডেলিভারি/টাইটেল ট্যাব বাদ,
  শুধু ডিজাইন। উপরে Publish (বদল না হলে disabled, বদলেই enabled,
  Publish-এর পর আবার disabled) + পাশে ছোট প্রিভিউ (চোখ) আইকন →
  ফুল পেজ নতুন ট্যাবে। নিচের দ্বিতীয় Save বার বাদ। ডেস্কটপ/মোবাইল
  টগল, click-to-edit, +/ফোল্ডার আগের মতোই।
- এলিমেন্ট প্যানেল: জেনারেল ট্যাব (লেখা + ঐচ্ছিক লিংক URL — লেখা
  ক্লিকযোগ্য হয়; javascript: জাতীয় লিংক সার্ভারে বাদ) + স্টাইল
  ট্যাব (ফন্ট সাইজ ডেস্কটপ ও মোবাইলে আলাদা, মার্জিন/প্যাডিং চারদিক,
  আগের কালার/ওজন/অ্যালাইনমেন্ট)। section.data.styles/links-এ
  থাকে (jsonb, SQL লাগে না); মোবাইল সাইজ data-ws-fs + CSS variable
  দিয়ে আসল মোবাইলে ও এডিটরের 390px ফ্রেমে দুটোতেই কাজ করে।
- যাচাই: টেস্ট 230/230 (নতুন tests/phase29.test.mjs ১০টি;
  phase18/21/28-এর ৪টি assert নতুন কাঠামোয় আপডেট), production
  build সবুজ (নতুন রুট /dashboard/pages/[id]/settings), লোকাল
  প্রোডাকশন smoke (সেটিংস সেভ, reserved slug রিজেক্ট, স্টোরফ্রন্টে
  কাস্টম ফিল্ড+নতুন লেবেল, required কাস্টম ফিল্ড ছাড়া অর্ডার 400,
  single মোডে দুই প্রোডাক্ট 400, ভ্যারিয়েশন-অফ অর্ডার সফল +
  কাস্টম মান অর্ডারে সেভ, incomplete capture ঠিক আছে), headless
  Chrome স্ক্রিনশট phase29-* (লিস্ট, সেটিংস ৪ ট্যাব, এডিটর
  জেনারেল/স্টাইল, Publish disabled→enabled, স্টোরফ্রন্ট চেকআউট)
  চোখে যাচাই। store.json md5 restore মিলেছে (70e58a91…)।
  Push হয়নি।
- সৎ গ্যাপ: কাস্টম ফিল্ড শুধু টেক্সট টাইপ (select/date পরে);
  slug বদলালে পুরনো লিংক ভাঙবে (redirect পরে); ডিজাইন সেকশনের
  ছবি-ফিল্ডে লিংক নেই (টেক্সট ফিল্ডে আছে); কাস্টম মান CSV/
  ইনভয়েস/incomplete লিডে যায় না; আসল ফোনে touch-drag আগের
  মতোই অযাচাইকৃত।
- Push ফাইল: lib/page-settings.js (নতুন), lib/editor-publish.js
  (নতুন), lib/section-styles.js, lib/page-design.js,
  lib/design-library.js, lib/page-sections.js, lib/design-render.js,
  lib/store.js, lib/i18n.js, components/PageSettingsCards.js
  (নতুন), components/SectionRenderer.js, components/OrderForm.js,
  components/DashboardNav.js, app/dashboard/pages/page.js,
  app/dashboard/pages/[id]/edit/page.js,
  app/dashboard/pages/[id]/settings/page.js (নতুন),
  app/dashboard/pages/new/page.js,
  app/dashboard/orders/[id]/page.js, app/dashboard/dashboard.css,
  app/globals.css, app/api/me/[resource]/route.js,
  app/api/public/order/route.js, app/api/public/incomplete/route.js,
  supabase-saas-setup.sql, tests/phase18.test.mjs,
  tests/phase21.test.mjs, tests/phase28.test.mjs,
  tests/phase29.test.mjs (নতুন), CHANGED-FILES.md
  (Phase 27/28-এর ফাইলগুলোও এখনো push বাকি — একসাথে যাবে।
  লাইভে push-এর আগে/সাথে supabase-saas-setup.sql রান করুন।)

## Phase 29b — মালিকের সংশোধন (2026-12-14, local only)
- এডিটর প্রিভিউ হেডারের অপ্রয়োজনীয় "নতুন ট্যাবে ↗" লিংক বাদ
  (Publish-এর পাশের চোখ-আইকনই প্রিভিউ করে)।
- লাইভ ক্যানভাসের ভিতরে প্রতি সেকশনের আগে/পরে +/ফোল্ডার
  add-section বার (Elementor-স্টাইল, সবসময় হালকা দৃশ্যমান,
  hover/focus-এ স্পষ্ট) — আগে শুধু বাম প্যানেলে ছিল, মালিক
  প্রিভিউতে দেখতে পাননি। ক্যানভাস থেকে সেকশন যোগ/লাইব্রেরি
  ইম্পোর্ট দুটোই চলে; ক্লিক সেকশন-সিলেকশনে হস্তক্ষেপ করে না।
- পেজ লিস্টে "সেটিংস" টেক্সট বাটনের বদলে গিয়ার আইকন
  (tooltip/aria-label "সেটিংস")।
- টেস্ট 233/233 (নতুন phase29b ৩টি; phase21-এর সেটিংস assert
  গিয়ার আইকনে আপডেট), production build সবুজ, স্ক্রিনশট
  phase29b-* (পেজ লিস্ট, এডিটর ডেস্কটপ/ক্যানভাস/মোবাইল),
  store.json md5 অপরিবর্তিত। Push হয়নি — Phase 29-এর সঙ্গে
  একসাথে যাবে (SQL saas_orders.custom_fields আগের মতোই লাগবে)।

## Phase 29c — Elementor টুলবার + Navigator (2026-12-15, local only)
- ক্যানভাসে সেকশনের মাঝে সবসময়-দেখা +/ফোল্ডার বার বাদ
  (Phase 29b-র ওই অংশ বাতিল)। সেকশনে ক্লিক করলে তার উপরে
  Elementor-স্টাইল ছোট ফ্লোটিং টুলবার: + (নিচে নতুন সেকশন —
  লাইব্রেরি বা সেকশন টাইপ), ::: ড্র্যাগ হ্যান্ডল (টেনে reorder),
  × মুছুন (confirm সহ)। একদম শেষ সেকশনের নিচে আলাদা
  standalone +/ফোল্ডার add জায়গা থাকে।
- সেকশনের ব্যাকগ্রাউন্ড কালার: Style ট্যাবে (সেকশন সিলেক্ট
  থাকলেও) — section.bg-তে সেভ, cleanSectionBg দিয়ে যাচাই,
  SectionRenderer wrapper-এ প্রিভিউ+স্টোরফ্রন্ট হুবহু একই।
  SQL লাগে না (sections jsonb)।
- Navigator: প্রিভিউ হেডারের কোণায় List বাটন → সব সেকশনের
  লিস্ট প্যানেল; ক্লিকে সিলেক্ট+স্ক্রল, ড্র্যাগে reorder,
  চোখ আইকনে show/hide।
- টেস্ট 237/237 (নতুন phase29c ৪টি; phase29b-র canvas-bar
  assert নতুন নিয়মে আপডেট), production build সবুজ,
  স্ক্রিনশট phase29c-* (বার-ছাড়া ক্যানভাস, টুলবার, Navigator,
  নিচের add জায়গা, ব্যাকগ্রাউন্ড কালার), store.json md5
  অপরিবর্তিত। Push হয়নি — Phase 29/29b-র সঙ্গে একসাথে যাবে
  (SQL saas_orders.custom_fields আগের মতোই লাগবে)।

## Phase 29d — এডিটর মিনিমাল সংশোধন (2026-12-15, local only)
- মালিকের স্ক্রিনশট ফিডব্যাক: এডিটিং প্যানেলের ভিতরের instruction
  প্যারাগ্রাফ সরানো — লিংক ফিল্ডের নোট, সেকশন টেনে সরানোর
  প্যারাগ্রাফ, "নিচের ঘরগুলো বদলান…", প্রিভিউ-ক্লিকের দুই নোট,
  লাইব্রেরি মোডালের নোট, কোড-বক্সের নোট, PageDesignCard-এর
  থিম-কালার/বাটন নোট (saveNote prop বাদ)। শুধু এডিটর প্যানেলেই;
  অন্য জায়গায় mass-remove নয় (Phase 26-এর শিক্ষা)। লেবেল,
  ফন্ট নমুনা, empty-state থাকে।
- সেকশন টুলবার (+ ::: ×): বেগুনি গ্রেডিয়েন্ট বাদ — সাদা
  ব্যাকগ্রাউন্ড, হালকা বর্ডার+শ্যাডো, ধূসর আইকন, hover-এ হালকা
  ধূসর। মিনিমাল।
- টেস্ট 239/239 (নতুন phase29d ২টি), production build সবুজ,
  স্ক্রিনশট phase29d-editor-desktop + phase29d-toolbar-closeup
  (চোখে যাচাই; টুলবার bg rgb(255,255,255) ব্রাউজারে মাপা),
  store.json md5 অপরিবর্তিত। Push হয়নি — Phase 29/29b/29c-র
  সঙ্গে একসাথে যাবে (SQL saas_orders.custom_fields আগের মতোই)।

## Phase 30 — অর্ডার বাটন আইকন + টুলবার placeholder (2026-12-15, local only)
- মালিকের স্ক্রিনশট: ডিজাইন সেকশনের অর্ডার/CTA বাটনের আইকন
  ডট হয়ে দেখাত। কারণ: সরবরাহকৃত ডিজাইনের inline SVG-তে
  shape ট্যাগ বন্ধ ছিল না (<circle><circle><path>) — SVG-তে
  এগুলো sibling না হয়ে nested হয়ে যায়, shape তার child
  আঁকে না, তাই শুধু প্রথম circle-এর ডট দেখাত। মোট ৯৯
  ডিজাইনে ৬৯৬টি unclosed shape ট্যাগ। lib/design-render.js-এ
  normalizeSvgMarkup: সব shape ট্যাগ self-closing + viewBox/
  preserveAspectRatio camelCase — স্টোরফ্রন্ট ও এডিটর প্রিভিউ
  দুটোতেই আইকন এখন ঠিকমতো আঁকা হয়। ক্লাসিক সেকশন/
  OrderForm-এর আইকন আগেই inline SVG কম্পোনেন্ট ছিল, ঠিক আছে।
- টুলবার + আচরণ (মালিক): + চাপলে আর লিস্ট খোলে না — সেকশনের
  নিচে খালি dashed placeholder বক্স আসে, ভিতরে নিচের add
  জায়গার মতোই + / ফোল্ডার আইকন; + = সেকশন টাইপ picker,
  ফোল্ডার = সেকশন লাইব্রেরি, হুবহু ফুটারের আচরণ। পুরনো
  ws-sec-add-menu বাদ।
- টেস্ট 242/242 (নতুন phase30 ৩টি; phase29c-র ২টি assert নতুন
  আচরণে আপডেট), production build সবুজ, store.json md5
  অপরিবর্তিত। Push হয়নি।

## Phase 31 — placeholder উপরে + List বাটন ফিক্স + right-click মেনু (2026-12-15, local only)
- টুলবার + placeholder এখন ক্লিক করা সেকশনের **উপরে** আসে
  (আগে নিচে); placeholder থেকে যোগ করলে নতুন সেকশন ওই
  সেকশনের উপরেই বসে (insert index = সেকশনের index)।
  একদম নিচের standalone add জায়গা আগের মতোই।
- **List বাটন কাজ না করার কারণ:** Navigator প্যানেল ছিল
  স্ক্রলযোগ্য ক্যানভাসের (.live-preview-canvas, পুরো পেজের
  উচ্চতা) ভিতরে absolute, top:12px — প্রিভিউ স্ক্রল করা
  থাকলে প্যানেল খুলত দৃশ্যমান ফ্রেমের অনেক উপরে (মাপা:
  scrollTop 1200-তে প্যানেলের top −1022, ফ্রেম 165–965),
  তাই চাপলে কিছুই হচ্ছে না মনে হতো। ফিক্স: প্যানেল এখন
  প্রিভিউ কার্ডে (.editor-preview-card) anchored, স্ক্রল
  ফ্রেমের বাইরে — ডেস্কটপ ও মোবাইল দুটোতেই স্ক্রল অবস্থায়
  List চাপলেই ফ্রেমের ভিতরে দৃশ্যমান (মোবাইলে হেডারের
  দুই-সারি wrap-এর নিচে বসে)।
- Right-click context menu (Elementor-স্টাইল): ক্যানভাসের
  যেকোনো টেক্সট/এলিমেন্টে right-click → সাদা মিনিমাল মেনু
  **Copy** (এলিমেন্টের স্টাইল কপি — section.data.styles মডেল;
  সেকশনে right-click করলে সেকশনের ব্যাকগ্রাউন্ড), **Paste
  Style** (কপি না থাকলে disabled; পেস্টে প্রিভিউ সাথে সাথে
  বদলায় + Publish চালু হয়), **Delete** (ফিল্ড এলিমেন্টের
  লেখা/মান মুছে যায় স্টাইল+লিংকসহ; সেকশন-লেভেলে আগের
  confirm সহ সেকশন মুছে)। বাইরে ক্লিক / Esc / স্ক্রলে মেনু
  বন্ধ; ক্যানভাসে ব্রাউজারের মেনু আসে না। Pure হেল্পার
  lib/section-styles.js-এ: copiedStyleFor / applyCopiedStyle /
  clearElementField।
- টেস্ট 248/248 (নতুন phase31 ৬টি; phase30/29c-র placeholder
  assert নতুন আচরণে আপডেট), production build সবুজ,
  স্ক্রিনশট phase31-placeholder-above / phase31-navigator-open
  (স্ক্রল অবস্থায়) / phase31-navigator-mobile /
  phase31-context-menu / phase31-paste-style (রঙ #e11d48 +
  44px হুবহু কপি, Publish চালু — ব্রাউজারে মাপা), store.json
  md5 অপরিবর্তিত। Push হয়নি।

## Phase 31b — right-click মেনুতে Duplicate (2026-12-15, local only)
- মালিকের চাওয়া: Copy / Paste Style-এর পাশাপাশি **Duplicate** —
  যেকোনো লেখা বা সেকশনে right-click করে Duplicate চাপলে ওই
  সেকশনের হুবহু deep copy (কনটেন্ট, স্টাইল, লিংক, ব্যাকগ্রাউন্ড,
  hidden অবস্থা সবসহ) ঠিক নিচে বসে, কপিটা সিলেক্ট থাকে,
  প্রিভিউ সাথে সাথে আপডেট + Publish চালু হয়। Pure হেল্পার
  lib/page-sections.js-এ duplicateSection (deep copy, তাই কপি
  এডিট করলে আসলটা বদলায় না)। ফিল্ড-লেভেল duplicate সম্ভব নয়
  (লেখার আলাদা রেন্ডার-জায়গা নেই) — Duplicate সবসময় ক্লিক করা
  এলিমেন্টের পুরো সেকশনটাই কপি করে, Elementor-এর মতো।
- মেনু ক্রম: Copy | Paste Style | Duplicate | Delete।
- টেস্ট 253/253 (নতুন phase31b ৫টি), production build সবুজ,
  স্ক্রিনশট phase31b-duplicate (ব্রাউজারে প্রমাণিত: সেকশন
  ৬ → ৭, কপি সিলেক্ট, Publish enabled), store.json md5
  অপরিবর্তিত। Push হয়নি — Phase 31-এর সঙ্গে একসাথে যাবে।

## Phase 32 — চেকআউট রিডিজাইন (CO প্লাগইন মডেল) (2026-12-16, local only)
- মালিকের প্লাগইন (co-landing-pages v2.4.1) অ্যানালিসিস + প্রিভিউ
  অনুমোদনের পর বিল্ড। Settings-এ আলাদা **চেকআউট** ট্যাব, ভিতরে
  ধাপে ধাপে ৬ সাব-ট্যাব: ১ সাধারণ (ডেলিভারি চার্জ + single/multiple)
  ২ প্রোডাক্ট (সংযুক্ত + ব্যাজ/ব্যাজের রঙ/ডিফল্ট পরিমাণ/ভ্যারিয়েশন
  স্টাইল অটো-সোয়াচ-পিল) ৩ ফর্ম ফিল্ড (Phase 29 বিল্ডার) ৪ স্টাইল
  (এক-ক্লিক থিম কালার প্রিসেট + নিজের রঙ, সাথে সাথে প্রিভিউ, মোবাইল
  sticky টগল) ৫ থ্যাংক ইউ (শিরোনাম/বার্তা) ৬ লেবেল (বাংলা/English
  প্রিসেট + ১২ লেবেল)। ডোমেইন/URL টপ-লেভেলেই; পুরনো ?tab=
  (products/delivery) সাব-ট্যাবে ম্যাপ হয়। একটাই Save বাটন।
- স্টোরফ্রন্ট চেকআউট (OrderForm রিরাইট, একই API/সার্ভার হিসাব):
  বড় কার্ডে পণ্য বেছে নিন (কার্ড ক্লিকেই সিলেক্ট, badge, 68px ছবি,
  radio dot, রঙের সোয়াচ/সাইজ পিল, qty stepper) → বামে তথ্য +
  ডেলিভারি radio + ফ্রি-ডেলিভারি প্রগ্রেস বার → ডানে অর্ডার সারাংশ
  (ছবিসহ লাইন, সাবটোটাল/ডেলিভারি/সাশ্রয়/সর্বমোট) + COD বক্স +
  বড় বাটন (ভিতরে সর্বমোট, shine/light-sweep অ্যানিমেশন,
  reduced-motion-এ বন্ধ) + ট্রাস্ট রো। মোবাইলে sticky বাটন
  (মূল বাটন দেখা গেলে লুকায়; এডিটর প্রিভিউতে sticky নেই)।
- স্পিড: প্রোডাক্ট সার্ভার-রেন্ডার্ড (skeleton/AJAX লোড নেই),
  সিলেক্ট সাথে সাথে; অর্ডার = একটাই হালকা API কল, double-submit
  গার্ড, pixel/incomplete ব্যাকগ্রাউন্ডে অপরিবর্তিত। Phase 29
  কাস্টম ফিল্ড/single-multiple/ভ্যারিয়েশন on-off/অর্ডার
  প্রোটেকশন/সার্ভার টোটাল সব অক্ষত। সব সেটিং design.pageSettings
  jsonb-তে — **SQL লাগবে না**।
- টেস্ট 257/257 (নতুন phase32 ৪টি; phase29-এর radio assert নতুন
  কার্ড-পিক UI-তে আপডেট), production build সবুজ, লোকাল অর্ডার
  smoke (ভ্যারিয়েশন দাম + কাস্টম ফিল্ডসহ সফল), স্ক্রিনশট
  phase32-* (settings চেকআউট/প্রোডাক্ট/স্টাইল-রোজ, checkout
  ডেস্কটপ/মোবাইল/sticky — চোখে যাচাই), store.json md5 restore
  মিলেছে। Push হয়নি।

## Phase 33 — পেজ প্রস্থ 1240 + মোবাইল প্যাডিং + ছবি/স্লাইডার/সেকশন কালার (2026-12-16, local only)
- চেকআউট চিপাচাপার মূল কারণ: একটাই পেজ-প্রস্থের নিয়ম ছিল না;
  classic সেকশন 760px, themed .lp-sec 760px, চেকআউট 1080px,
  design চেকআউট wrapper 1080px — স্তরে স্তরে cap। এখন PageShell-ই
  একমাত্র প্রস্থ: এডিটরে **পেজের প্রস্থ — ডেস্কটপ** slider+number
  (720–1600px), **ডিফল্ট 1240px** (পুরনো পেজও 1240), পুরো পেজ
  চেকআউটসহ ওই প্রস্থে। মোবাইলে full width কিন্তু স্ক্রিনের গায়ে
  লাগে না: container-এ দুই পাশে **14px padding** (চেকআউট কার্ডও
  ঠিক 14px ভিতরে — ব্রাউজারে মাপা 390px স্ক্রিনে কার্ড 362px)।
  ডেস্কটপ 1440px স্ক্রিনে shell 1240px, চেকআউট কার্ড 1200px মাপা।
- ছবি এডিট Elementor-স্টাইল: প্যানেলে URL লেখা নেই — ছবির preview
  box + **ছবি পরিবর্তন করুন** (media library/upload, single-select),
  ছবি সরানোও যায়। Style ট্যাবে ছবির প্রস্থ % + উচ্চতা px (অটো
  reset) + Cover/Contain/Fill; প্রিভিউ ও স্টোরফ্রন্ট একই renderer,
  design ছবিতে style সরাসরি img-এ বসে, খালি ছবিতে broken img নেই।
- স্লাইডার/গ্যালারি: thumbnail gallery box, media থেকে একসাথে
  একাধিক ছবি বাছাই (multi-select + upload), ←/→ reorder, ✕ remove।
  Design slider-এর সব image slot (৪/৮) এক gallery box-এ; classic
  gallery-তেও একই box (URL textarea বাদ)।
- সেকশন কালার: যেকোনো সেকশনে (classic/code/design/library)
  Style ট্যাবে **প্রধান কালার + ব্যাকগ্রাউন্ড কালার** দুটোই; পুরো
  সেকশন সিলেক্ট করলেই Style ট্যাব খোলে। Design-এ প্রধান কালার =
  data.color (থিমে ফেরা যায়), classic/code-এ section.color
  (heading/বাটনে লাগে)। Copy/Paste Style-এ দুই কালারই যায়।
  Code-box-এর iframe ভিতরের রঙ বাইরে থেকে বদলায় না (সীমা)।
- SQL লাগবে না (design jsonb + section jsonb-তেই সব)।
- টেস্ট 261/261 (নতুন phase33 ৪টি; phase17-এর design assert-এ
  pageWidth 1240 যোগ), production build সবুজ, স্ক্রিনশট phase33-*
  (checkout ডেস্কটপ/মোবাইল, editor width, image box, image size
  style, slider gallery, slider multi-select, section colour —
  চোখে যাচাই), store.json md5 restore মিলেছে
  (70e58a911cb90bc2e197d1d9fee701da)। Push হয়নি।

## Phase 34 — এডিটর ফুলস্ক্রিন (icon-rail) + এক-সেকশন প্যানেল + sticky Publish + ছবির সাইজ (2026-12-16, local only)
- এডিটর Elementor-স্টাইল ফুলস্ক্রিন: ড্যাশবোর্ড সাইডবার এডিটরে
  খুললেই **collapsed icon-rail** (76px, শুধু আইকন — মালিকের
  সংশোধন: পুরো সরানো নয়; saved dashboard preference বদলায় না,
  এডিটরের ভিতরে চাইলে expand করা যায়, বাইরে গেলে আগের অবস্থা
  ফিরে)। বাম প্যানেল (400px) + ডান canvas পুরো স্ক্রিন প্রস্থ
  edge-to-edge — editor layout-এ কোনো max-width cap নেই
  (1600px স্ক্রিনে মাপা: rail 76 + layout 76→1600)। প্যানেল ও
  canvas নিজে নিজে scroll হয়; announcement/subscription banner
  এডিটরে দেখায় না (অন্য সব রুটে আগের মতোই)। অন্য ড্যাশবোর্ড
  রুটে সাইডবার হুবহু আগের মতো (264px expanded)।
- বাম প্যানেলে **শুধু ক্লিক করা সেকশনের এডিটিং** — সব সেকশন কার্ডের
  স্তূপ বাদ। General ট্যাব: ক্লিক করা ফিল্ড (+লিংক) ও তার নিচে ওই
  সেকশনেরই বাকি ফিল্ড (reviews/FAQ/code-box-এর মতো click-এ
  পৌঁছানো যায় না এমন ফিল্ডও এডিট করা যায়); Style ট্যাব আগের মতোই।
  সেকশনের নিজের কন্ট্রোল (drag/↑/↓/on-off/মুছুন) প্যানেলের উপরেই।
  কিছু সিলেক্ট না থাকলে পেজের ডিজাইন কার্ড (থিম কালার/পেজ প্রস্থ/
  ফন্ট/বাটন) + কমপ্যাক্ট সেকশন jump-list; topbar-এ স্পষ্ট
  **পেজের ডিজাইন** বাটনও আছে। Navigator List দিয়ে সেকশনে লাফ
  আগের মতোই; নতুন সেকশন যোগ হলে সেটাই প্যানেলে খোলে।
- "Publish হয়নি এমন বদল আছে" লেখা বাদ (সাথে "সব বদল Publish
  আছে"-ও)। Topbar **sticky** — চোখ (eye) প্রিভিউ + Publish সবসময়
  উপরে দেখা যায় প্যানেল/canvas scroll হলেও; বদল না হলে Publish
  disabled, বদল হলেই enabled (আগের লজিকই)। Topbar-এ পেজের
  তালিকায় ফেরার ← বাটন যোগ।
- ছবির সাইজ (মালিকের সংযোজন): Style ট্যাবে সবার উপরে **ছবির সাইজ —
  সবদিকে (%)** — এক scale-এ প্রস্থ+উচ্চতা একসাথে আনুপাতিক
  (height auto, crop নেই), ছবি সবসময় **মাঝখানে** (দুই পাশ থেকে
  সমান কমে; আগের left-align ঠিক)। আলাদা প্রস্থ/উচ্চতা কন্ট্রোলও
  আছে, সেগুলোতেও centre alignment; scale নাড়ালে আলাদা
  প্রস্থ/উচ্চতা মুছে আনুপাতিক হয়, explicit প্রস্থ/উচ্চতা scale-কে
  override করে, explicit margin নিজের পাশে centre-কে override
  করে। প্রিভিউ ও স্টোরফ্রন্ট একই renderer — হুবহু এক।
  `imageScale` section jsonb-তেই — **SQL লাগবে না**।
- বদলানো ফাইল: `lib/editor-route.js` (নতুন), `components/
  DashboardNav.js`, `app/dashboard/pages/[id]/edit/page.js`,
  `app/dashboard/dashboard.css`, `lib/section-styles.js`,
  `components/SectionRenderer.js` (hero wrapper-এ imageScale),
  `tests/phase34.test.mjs` (নতুন), `tests/phase20.test.mjs` +
  `tests/phase29c.test.mjs` (পুরনো dirty-note/প্যানেল-insert
  assert নতুন আচরণে আপডেট), `CHANGED-FILES.md`।
- টেস্ট 267/267 (আগের 261 + নতুন phase34 ৬টি), production build
  সবুজ, স্ক্রিনশট phase34-* (1600px fullscreen icon-rail +
  edge-to-edge, section panel, sticky publish scrolled, image
  scale 55% centred — দুই পাশের gap মাপা 205/205px, mobile,
  dashboard sidebar অপরিবর্তিত — চোখে যাচাই), store.json md5
  অপরিবর্তিত (70e58a911cb90bc2e197d1d9fee701da)। Push হয়নি।

## Phase 35 — থ্যাংক ইউ পেজ রিডিজাইন (2026-12-16, local only)
- মালিকের স্ক্রিনশটের রঙ/কাঠামো: হালকা ধূসর হিরো, সবুজ
  **🎉 ধন্যবাদ 🎉**, কালো “আপনার অর্ডারটি গ্রহণ করা হয়েছে।”,
  ভাসমান party-popper + তিন ধাপের confetti burst। CDN/ভারী
  লাইব্রেরি নেই — ছোট inline canvas অ্যানিমেশন, নিজে বন্ধ হয়,
  `prefers-reduced-motion`-এ চলে না।
- “ইনশাআল্লাহ, খুব শীঘ্রই আমরা আপনার সাথে যোগাযোগ করবো।” লাইন
  **ডিফল্ট OFF**। Settings → চেকআউট → থ্যাংক ইউ সাব-ট্যাবে টগল +
  লেখা এডিট করা যায়। একই সাব-ট্যাবে ঐচ্ছিক **কাস্টম HTML কোড**
  (50k cap) — বিদ্যমান code-box স্যান্ডবক্স iframe-এ চলে
  (allow-same-origin/top-navigation নেই), অর্ডার বিবরণের নিচে দেখায়।
- অর্ডার বিবরণ স্ক্রিনশটের চেয়ে সাজানো: উপরে অর্ডার নম্বর/তারিখ/
  সর্বমোট/পেমেন্ট মাধ্যম, প্রোডাক্ট লাইন (ভ্যারিয়েশনসহ), সাবটোটাল/
  ডেলিভারি/সাশ্রয়/সর্বমোট, কাস্টমারের নাম-ঠিকানা-ফোন ও কাস্টম
  ফিল্ড, ডেলিভারি ও পেমেন্ট বক্স। নিচে সবুজ **হোম পেজে ফিরুন**
  বাটন (একই host-এর ল্যান্ডিং পেজে ফেরে)। অর্ডার API-র
  sessionStorage summary-তে তারিখ/কাস্টমার/পেমেন্ট/কাস্টম ফিল্ড
  যোগ; পুরনো summary-ও render হয়। Pixel/GTM/TikTok Purchase
  আগের নিয়মেই। Phase 32-এর পুরনো ডিফল্ট শিরোনাম/বার্তা নতুন
  ডিফল্টে migrate হয়, কাস্টম লেখা অক্ষত। SQL লাগবে না
  (design.pageSettings jsonb)।
- বদলানো ফাইল: `components/ThankYou.js`, `lib/page-settings.js`,
  `lib/checkout.js`, `app/api/public/order/route.js`,
  `app/dashboard/pages/[id]/settings/page.js`,
  `app/dashboard/dashboard.css`, `app/globals.css`,
  `tests/phase35.test.mjs` (নতুন), `CHANGED-FILES.md`।
- টেস্ট 270/270 (আগের 267 + নতুন phase35 ৩টি), production build
  সবুজ, স্ক্রিনশট phase35-thankyou-desktop/mobile +
  phase35-settings-thankyou (confetti চোখে যাচাই, যোগাযোগের লাইন
  ডিফল্ট বন্ধ), store.json md5 অপরিবর্তিত
  (70e58a911cb90bc2e197d1d9fee701da)। Push হয়নি।

## Phase 36 — কালার সিস্টেম ফিক্স + থ্যাংক ইউ মোবাইল (2026-12-16, local only)
- থ্যাংক ইউ মোবাইল: অর্ডার বিবরণের লেখা ছোট/কমপ্যাক্ট প্রফেশনাল
  (meta 14.5px, বিবরণ শিরোনাম 17px, আইটেম 14.5px, সর্বমোট 19px;
  ব্রাউজারে মাপা) — আগে প্রতিটি লেখা বড় ও আনপ্রফেশনাল দেখাত।
- কালার বাগের মূল কারণ: (১) বাটন-স্টাইল/গ্রেডিয়েন্ট-অ্যানিমেশন
  নিয়ম সেকশন-কালার নিয়মকে specificity-তে হারাত, WhatsApp সবুজ
  ছিল !important; (২) বাটনের লেখার ফিল্ড ব্যাকগ্রাউন্ড শুধু ভিতরের
  text span-এ লাগত, পুরো বাটনে নয়; (৩) ডিজাইন সেকশনের নিজের
  অস্বচ্ছ ব্যাকগ্রাউন্ড wrapper-এর ব্যাকগ্রাউন্ড কালার ঢেকে রাখত
  (হেডার কালার বদলায় না মনে হতো)। ফিক্স: শক্তিশালী
  .ws-sec-color নিয়ম (সব বাটন/ব্যাজ/আইকন/কাউন্টডাউন), ফিল্ড
  ব্যাকগ্রাউন্ড সরাসরি বাটন anchor-এ (ক্লাসিক + ডিজাইন দুটোতেই),
  সেকশন ব্যাকগ্রাউন্ড ডিজাইন রুটেও বসে। সব সেকশন টাইপ
  (classic/code/design/library) প্রধান+ব্যাকগ্রাউন্ড কালার
  প্রিভিউ ও স্টোরফ্রন্টে একই renderer-এ লাগে; code-box iframe-এর
  ভিতরের রঙ আগের মতোই বাইরে থেকে বদলায় না (সীমা), ডিসকাউন্টের
  লাল/নিউট্রাল ধূসর ইচ্ছাকৃতভাবে থাকে।
- পুরো পেজ থিম: পেজ থিম কালার বদলালে সব ডিজাইন সেকশন
  (--ws-theme টোকেন), ক্লাসিক সেকশন (সেকশন কালার fallback),
  themed টেমপ্লেট (--tpl-primary/accent/price/gold) ও স্টিকি
  বাটন একসাথে বদলায়; এডিটরে থিম বদলালে আগের per-section
  কালার override মুছে যায় যাতে কিছু পুরনো রঙে আটকে না থাকে।
  ডেস্কটপে স্টিকি বাটন লিকও ঠিক (মোবাইল-অনলি আবার)।
- চেকআউট কালার একটাই জায়গা: Settings → চেকআউট → স্টাইল থিম
  কালার (প্রিসেট + নিজের রঙ) — বাটন, সব টাইটেল, দাম, সিলেকশন,
  প্রগ্রেস, সাশ্রয়, COD, ট্রাস্ট আইকন, ডিজাইন-চেকআউট শিরোনাম ও
  ক্লাসিক অর্ডার টাইটেল সব ওই রঙে; এডিটর প্যানেলে চেকআউট
  সেকশনের কোনো কালার কন্ট্রোল নেই (সেকশন কালারও না, ফিল্ড
  কালারও না)। SQL লাগবে না।
- টেস্ট 273/273 (আগের 270 + নতুন phase36 ৩টি; phase34-এর একটি
  assert নতুন থিম-আচরণে আপডেট), production build সবুজ,
  স্ক্রিনশট phase36-* (থ্যাংক ইউ মোবাইল, বাটন কালার, হেডার
  কালার+ব্যাকগ্রাউন্ড, থিম আগে/পরে, চেকআউট থিম — চোখে যাচাই +
  computed colour মাপা), store.json md5 restore মিলেছে
  (70e58a911cb90bc2e197d1d9fee701da)। Push হয়নি — Phase 35-এর
  সঙ্গে একসাথে যাবে।

## Phase 37 — চেকআউট হেডার ব্যান্ড + একটাই চেকআউট + প্রিভিউ ছবি ফিক্স + hover-scroll কার্ড + compact sidebar (2026-12-16, local only)
- চেকআউট হেডার ব্যান্ড: সব চেকআউটের (classic/design/library) বক্সের
  ভিতরে উপরে গাঢ় থিম-রঙের ব্যান্ড — সাদা বোল্ড "অর্ডার করতে নিচের
  ফর্মটি পূরণ করুন" + ছোট লাইন "ক্যাশ অন ডেলিভারি — পণ্য হাতে পেয়ে
  মূল্য পরিশোধ করুন" (মালিকের স্ক্রিনশট)। ডিফল্ট ON; Settings →
  চেকআউট → স্টাইল (লাইভ ব্যান্ড প্রিভিউসহ) ও এডিটরের চেকআউট
  প্যানেল — দুই জায়গাতেই on/off + দুই লেখা এডিট। ব্যান্ডের রঙ
  চেকআউট থিম থেকেই (গাঢ় শেড)। Classic চেকআউটের বক্সের বাইরের
  পুরনো শিরোনাম বাদ (duplicate হতো); এডিটরে মৃত title/ডিজাইন-
  চেকআউট ফিল্ড আর দেখায় না। design.pageSettings jsonb — SQL লাগবে না।
- টেমপ্লেটের নিজের checkout বাদ: ডিজাইন checkout সেকশন আর তার
  ভুয়া ফর্ম রেন্ডার করে না — প্রিভিউ/ইম্পোর্টে শুধু আমাদের
  চেকআউট (আগে দুটো দেখাত)। প্রিভিউতে চেকআউট থিম = ওই ল্যান্ডিং
  পেজের accent; ইম্পোর্ট করা নতুন পেজও পেজ+চেকআউট থিম ওই
  accent-এই শুরু হয় (templateDesignDefaults)।
- প্রিভিউ ছবি না-দেখার কারণ: renderDesign অন্ধভাবে
  /template-assets/ → /api/img/template-assets/ বদলাত, কিন্তু
  প্রোডাক্ট-বাঁধা ছবির পথ আগে থেকেই /api/img/... ছিল — ফলে
  /api/img/api/img/... 404। এখন doubled prefix collapse + শুধু
  bare পথ rewrite। প্রিভিউতে সব ছবি লোড যাচাই (scroll-এ ৯/৯,
  ১৫/১৫ ইত্যাদি)।
- Hover-scroll টেমপ্লেট কার্ড (webersayaf.com পোর্টফোলিও স্টাইল):
  ৬ টেমপ্লেটের thumbnail এখন পুরো পেজের full-page screenshot
  (320px চওড়া, ~৫১০০-৬১০০px লম্বা, public/template-thumbs +
  lib/images-data.js-এ pack)। টেমপ্লেট picker ও funnelbd.com
  হোমপেজ — hover-এ পুরো পেজ ধীরে নিচে scroll (9s ease-in-out,
  ঠিক নিচের কিনারায় থামে: picker-এ container-unit হিসাব,
  হোমপেজে frame-height হিসাব), ছাড়লে ফিরে আসে; touch-এ
  hover নেই বলে tap নিরাপদ, reduced-motion-এ বন্ধ। হোমপেজ
  কার্ডে ক্লিক → প্রিভিউ নতুন ট্যাবে।
- Sidebar footer compact (মালিকের সংযোজন): বড় stacked user
  ব্লক বাদ — এক সারিতে ছোট avatar + নাম/ইমেইল (tiny) + logout
  আইকন, নিচে এক লাইনে tiny ওয়ালেট ব্যালেন্স · মাসিক খরচ
  (ওয়ালেটে লিংক) + সাপোর্ট আইকন-লিংক। Footer উচ্চতা মাপা
  ৭৩px (আগে ~২৩০px)। Collapsed rail-এ avatar+logout আইকনই।
- টেস্ট 279/279 (আগের 273 + নতুন phase37 ৬টি), production build
  সবুজ, স্ক্রিনশট phase37-* (checkout ডেস্কটপ/মোবাইল, একটাই
  চেকআউট থিম-ম্যাচ, প্রিভিউ ছবি, hover হোমপেজ/picker — headed
  Chrome-এ transform মাপা, sidebar compact — চোখে যাচাই),
  store.json md5 অপরিবর্তিত। Push হয়নি।
- Quantity stepper প্রিমিয়াম ডিজাইন (মালিকের কারেকশন, Phase 37-এর
  সঙ্গেই): ফ্যাকাশে ফ্ল্যাট +/- বাদ — থিম-টিন্ট pill ট্র্যাকের ভিতরে
  সলিড থিম-গ্রেডিয়েন্ট গোল বাটন (সাদা চিহ্ন, নরম glow ছায়া),
  44px tap target, hover-এ হালকা lift, চাপে scale-down press feel,
  qty সংখ্যা বদলালে ছোট pop অ্যানিমেশন, disabled (qty=1-এ −)
  ধূসর ফ্ল্যাট। চেকআউট থিম কালার বদলালে stepper-ও বদলায়
  (--co-theme); legacy .co-stepper ও tpl-themed ভ্যারিয়েন্টেও
  একই ডিজাইন। Logic অপরিবর্তিত। স্ক্রিনশট phase37-qty-*
  (desktop/mobile close-up + full checkout — চোখে যাচাই)।
- Quantity stepper কারেকশন ২ (মালিকের কথা): কালারফুল থিম-গ্রেডিয়েন্ট
  বাদ — ছোট +/- বাটন সাদা ব্যাকগ্রাউন্ড, কালো চিহ্ন, নিচে হালকা
  নরম শ্যাডো, হালকা ধূসর pill ট্র্যাক। থিম কালারের সঙ্গে বদলায় না;
  সব চেকআউটে (co2/legacy/tpl-themed) হুবহু একই সাদা-কালো ডিজাইন।
  44px tap target, press feel, qty pop অ্যানিমেশন আগের মতোই;
  disabled − হালকা ধূসর চিহ্ন। Logic অপরিবর্তিত। স্ক্রিনশট
  phase37-qty2-desktop/mobile close-up (চোখে যাচাই)।
- মালিকের ছোট কারেকশন (Phase 37-এর সঙ্গেই, local only):
  ল্যান্ডিং পেজ ১-৬ কার্ডের নিচের সাবটাইটেল লাইন ("সম্পূর্ণ তৈরি
  ডিজাইন — ইম্পোর্ট করে প্রতিটা সেকশন এডিট করুন।") বাদ — ডিজাইন
  টেমপ্লেটে description আর নেই, picker ও হোমপেজ কার্ডে description
  থাকলেই শুধু রেন্ডার হয় (খালি ফাঁক নেই)। টেমপ্লেট প্রিভিউর উপরের
  ডেমো ব্যানার ("টেমপ্লেট প্রিভিউ … অর্ডার করা যাবে না") বাদ, সঙ্গে
  মৃত .preview-banner CSS-ও। প্রিভিউ চেকআউটে নতুন সাদা-কালো qty
  stepper যাচাই (computed: সাদা bg, কালো চিহ্ন, হালকা শ্যাডো;
  স্ক্রিনশট phase37-qty-preview.png + phase37-cards-nosubtitle.png
  চোখে যাচাই)। টেস্ট 280/280, build সবুজ, store.json md5 অপরিবর্তিত।

## Phase 38 — funnelbd.com হোমপেজ রিডিজাইন (local only, push হয়নি)
- মালিকের কথা: হোমপেজ AI-করা/আনপ্রফেশনাল লাগত। appbyte.net থেকে
  শুধু ধারণা (অ্যানিমেটেড ফিচার ডেমো, হেডারে অ্যাবস্ট্রাক্ট ব্যাকগ্রাউন্ড)
  নিয়ে আমাদের মতো করে নতুন ডিজাইন — হুবহু কপি নয়।
- `app/page.js` সম্পূর্ণ নতুন: FunnelBD ব্র্যান্ড হেডার (SHERA IT-এর
  তৈরি), অ্যাবস্ট্রাক্ট হিরো (soft blob + dot grid), লাইভ এডিটর ডেমো
  (কার্সর ক্লিক, হেডলাইন সিলেক্ট, টাইপিং, দাম বদল, Publish glow) +
  ভাসমান অর্ডার/Pixel/কুরিয়ার চিপ, ফিচার মার্কি, ৩টি অ্যানিমেটেড
  শোকেস (এডিটর / চেকআউট→অর্ডার ফ্লো / WhatsApp রিকভারি + Pixel
  ইভেন্ট), ছোট ফিচার কার্ড (ইমোজি আইকন বাদ), hover-scroll টেমপ্লেট
  কার্ড আগের মতোই, ৩ ধাপ, প্রাইসিং ২৯৯/৫০০/৭৫০/১০০০/১৫০০ (ডায়নামিক
  প্রাইসিং অপরিবর্তিত), FAQ, CTA, কলাম ফুটার। বাংলা কপি স্বাভাবিক
  মানুষের ভাষায়, ভুয়া সংখ্যা/দাবি নেই (ডেমো ডেটা ডেমো হিসেবেই)।
- `components/HomeFx.js` (নতুন): IntersectionObserver scroll-reveal,
  কোনো লাইব্রেরি নয়; JS ছাড়া/ reduced-motion-এ সব কনটেন্ট দেখা যায়।
- `app/globals.css`: পুরনো .mkt ব্লক বদলে নতুন Phase 38 স্টাইল
  (auth স্টাইল অপরিবর্তিত, .tpl hover-scroll হুবহু রাখা)। সব ডেমো
  অ্যানিমেশন হালকা CSS, reduced-motion-এ স্থির চূড়ান্ত অবস্থা।
- টেস্ট 281/281 (280 + নতুন phase38 ১টি), production build সবুজ,
  লগইন/রেজিস্টার 200 যাচাই, স্ক্রিনশট phase38-* (hero ডেস্কটপ/মোবাইল,
  features, templates, pricing, faq-footer, mobile sections — চোখে
  যাচাই), store.json md5 অপরিবর্তিত। SQL লাগবে না। Push হয়নি।
- হিরো কারেকশন (মালিকের কথা, Phase 38-এর সঙ্গেই, local only):
  হেডলাইন "মাত্র ৳২৯৯ টাকাতেই ল্যান্ডিং পেজ বানান — ডোমেইন-হোস্টিংয়ের
  খরচ ছাড়াই" (শুরুর দাম ডায়নামিক pricing থেকে, বাংলা সংখ্যায়;
  Super Admin দাম বদলালে হেডলাইনও বদলাবে), সাবকপি থেকে দামের
  পুনরাবৃত্তি বাদ। মোবাইল হেডার স্ক্রিনে লেগে যাওয়ার কারণ ছিল
  `.mkt-header-in`-এর `padding:13px 0` র‍্যাপের পাশের প্যাডিং মুছে
  দিত — এখন শুধু উপর-নিচ প্যাডিং, মোবাইলে (≤640px) পুরো হোমপেজে
  দুই পাশে 16px প্যাডিং একরকম। মোবাইলে CTA/লগইন বাটন এক লাইনে
  (nowrap)। স্ক্রিনশট phase38-hero2-desktop/mobile চোখে যাচাই,
  টেস্ট 281/281, build সবুজ, store.json md5 অপরিবর্তিত।
- কার্ড থাম্বনেইল ব্যানার + hover গতি (মালিকের কারেকশন, Phase 38-এর
  সঙ্গেই, local only): মালিকের স্ক্রিনশটে কার্ডের উপরে ডেমো ব্যানার
  লেখা দেখা যাচ্ছিল — লোকাল full-page থাম্বনেইল (tpl-*.jpg) আসলে
  পরিষ্কার, কারণ ছিল /api/img-এর immutable ক্যাশ: পুরনো ব্যানার-সহ
  থাম্বনেইল একই URL-এ ব্রাউজারে আটকে ছিল। picker ও হোমপেজ দুই
  জায়গাতেই থাম্বনেইল URL-এ ?v=2 cache-bust যোগ, pack-images.mjs
  আবার চালানো (83 images)। Hover-scroll 9s → 4.5s ease-in-out
  (হোমপেজ globals.css + picker dashboard.css, নিচের কিনারায় থামে
  আগের মতোই)। স্ক্রিনশট phase38-cards-clean.png (হোমপেজ) +
  phase38-picker-cards-clean.png (picker) — দুটোতেই ব্যানার নেই,
  চোখে যাচাই; ব্রাউজার CSSOM-এ hover নিয়মে transition 4.5s মাপা।
  টেস্ট 282/282, build সবুজ, store.json md5 অপরিবর্তিত।

## Phase 39 — ফ্রেম করা টেমপ্লেট ফটো কার্ড (local only, push হয়নি)
- মালিকের কথা: হোমপেজ/পিকার প্রিভিউ ঘোলাটে (320px থাম্বনেইল);
  webersayaf.com পোর্টফোলিওর মতো ফ্রেম করা হাই-রেজ ফটো চাই,
  hover-scroll বাদ। স্যাম্পল (phase39-framed-photo5) পছন্দের পর
  বর্ডার আরেকটু মোটা + কালার কন্ট্রাস্ট কমিয়ে সবগুলোতে প্রয়োগ।
- ৬ টেমপ্লেটেরই নতুন ফ্রেম ফটো `public/template-thumbs/tpl-*.jpg`
  (1024×2160, ~205–338 KB): রেটিনা 2x স্ক্রিনশট (1240 CSS প্রস্থ),
  ৬–৭ সেকশন (হিরো+ট্রাস্ট, কাউন্টডাউন, Why, Features, FAQ অংশ),
  রিপিট স্লাইডার সেকশন শুধু ফটোর ভিতরে বাদ, চেকআউট+ফুটার ক্রপ,
  প্রোডাক্ট ছবি হালকা ব্লার থিমড ব্যাকগ্রাউন্ড, স্ক্রিনশট প্রস্থের
  ৮৪% জুড়ে, চারিদিকে 9px গ্লসি বর্ডার — নরম অ্যাকসেন্ট-ক্রিম,
  কালোর উপর সাদা স্টার্ক কন্ট্রাস্ট নয়। pack-images.mjs আবার
  চালানো (83 images), URL cache-bust ?v=3।
- কার্ড (হোমপেজ `app/page.js` + পিকার
  `app/dashboard/pages/new/page.js`): hover-scroll সম্পূর্ণ বাদ
  (globals.css + dashboard.css), ফ্রেম ফটো aspect 1024/2160,
  নিচে বামে "ল্যান্ডিং পেজ ১/২…" ডানে গ্রেডিয়েন্ট "প্রিভিউ দেখুন"
  বাটন; পিকারে সিলেক্ট বাটন/ফ্লো অপরিবর্তিত, মোবাইলে সরু কার্ডে
  নামের নিচে প্রিভিউ বাটন (কাটা পড়ে না)। হোমপেজ লিড লেখা থেকে
  hover-scroll-এর কথা বাদ।
- টেস্ট 283/283 (282 + নতুন phase39 ১টি; phase37/38-এর hover
  assert নতুন আচরণে আপডেট), production build সবুজ, স্ক্রিনশট
  phase39-framed-tpl-*.jpg (৬ ফটো) + phase39-cards-homepage/
  picker ডেস্কটপ+মোবাইল — সব চোখে যাচাই, store.json md5
  অপরিবর্তিত। SQL লাগবে না। Push হয়নি।
- Push-size fix (Phase 39-এর সঙ্গেই, local only): push-files HTTP 413
  (lib/images-data.js 4.99MB)। ৬ ফ্রেম ফটো 1024×2160 → 768×1620
  রিকমপ্রেস (q72, আতর q64; প্রতিটা <120KB, কার্ডে শার্প যাচাই —
  phase39-cards-homepage-v4.png)। pack-images.mjs এখন দুই মডিউল
  বানায়: lib/template-thumbs-data.js (11 ছবি, 1.09MB) +
  lib/images-data.js (72 ছবি, 2.64MB, থাম্ব মডিউল merge করে —
  পুরনো import অপরিবর্তিত)। থাম্বনেইল URL ?v=3 → ?v=4 (হোমপেজ +
  পিকার)। Push batch আলাদা: কোড / template-thumbs-data /
  images-data — প্রতিটা <3MB। টেস্ট 283/283, build সবুজ,
  store.json md5 অপরিবর্তিত। Push হয়নি।

## Phase 40 — ডেমো টেমপ্লেট ম্যানেজার + প্রিভিউ অর্ডার + লাইন ডিলিট (local only, push হয়নি)
- মালিকের কথা: (১) Super Admin থেকে হোমপেজের ডেমো কার্ড নিজে
  আপলোড/ম্যানেজ করা, (২) প্রিভিউ দেখুন বাটন ডিফল্ট neutral,
  hover/click-এ কালারফুল, (৩) ফুটার সোশ্যাল আইকনে লিংক দেওয়ার
  অপশন, (৪) right-click Delete-এ শুধু ওই লাইন মুছবে, পুরো
  সেকশন নয়, (৫) প্রিভিউতে অর্ডার করলে থ্যাংক-ইউ পর্যন্ত যাবে,
  ডেমো অর্ডার প্রতিদিন auto-delete।
- ডেমো টেমপ্লেট: `lib/demo-templates.js` + settings jsonb
  `demoTemplates` (SQL লাগবে না; fallback বর্তমান ৬টা)। Super
  Admin কার্ড: ফ্রেম ছবি আপলোড (`/api/super/upload`, saas-media
  bucket-এ super-admin prefix), নাম, টেমপ্লেট, প্রিভিউ লিংক,
  ক্রম ↑/↓, দেখান/লুকান, মুছুন, নতুন কার্ড। হোমপেজ সার্ভার থেকে,
  পিকার `/api/public/demo-templates` থেকে পড়ে; ইম্পোর্ট আগের
  templateId দিয়েই হয়।
- প্রিভিউ বাটন: সাদা ব্যাকগ্রাউন্ড, কালো লেখা, হালকা বর্ডার/শ্যাডো;
  hover/active/focus-এ গ্রেডিয়েন্ট (হোমপেজ globals.css + পিকার
  dashboard.css)।
- সোশ্যাল আইকন: design footer-এর aria-label আইকন
  (Facebook/Messenger/YouTube/Instagram/TikTok/WhatsApp/Telegram/
  LinkedIn/Twitter/Email) এডিটরে ক্লিক করলেই লিংক ঘর আসে;
  `data.socialLinks` (sanitize-সহ), স্টোরফ্রন্টে ওই লিংকেই যায়।
- লাইন ডিলিট: classic লিস্ট লাইনে per-item marker (items:2) —
  আইকনে right-click করলেও ওই লাইনই সিলেক্ট হয়; design ফিল্ড
  মুছলে `data.deleted` মার্কারে পুরো row/box লুকায় (CSS :has);
  সোশ্যাল আইকন মুছলে শুধু আইকন যায়। সেকশন ডিলিট শুধু খালি
  সেকশন জায়গায় right-click / টুলবার ×।
- প্রিভিউ অর্ডার: `/api/public/demo-order` — ডেমো প্রোডাক্টের দামে
  হিসাব, BD ফোন যাচাই, একই ফোনে ঘণ্টায় ৫টার বেশি নয়; অর্ডার
  `demo:true` ফ্ল্যাগে settings `demoOrders`-এ (saas_orders-এ
  কখনো নয়, টেন্যান্ট অর্ডারের সাথে মেশে না), Super Admin-এ
  তালিকা + সব মুছুন বাটন; ২৪ ঘণ্টা পর auto-delete (read/write-এ
  prune + daily billing cron)। থ্যাংক-ইউ:
  `/preview/<id>/thank-you` (পিক্সেল নেই)।
- টেস্ট 289/289 (283 + phase40 ৬টি; phase37/38-এর কার্ড assert
  নতুন আচরণে আপডেট), production build সবুজ, লোকাল সার্ভারে
  (আলাদা temp store) ডেমো অর্ডার→থ্যাংক-ইউ ও এডিটর লাইন ডিলিট
  (৬→৫ লাইন, সেকশন অক্ষত) যাচাই, স্ক্রিনশট phase40-* চোখে
  যাচাই, store.json md5 অপরিবর্তিত। SQL লাগবে না। Push হয়নি।

## Phase 41 — স্লাগ লাইভ চেক + ওয়ালেট atomic + CarryBee/Paperfly + My Templates + Undo (local only, push হয়নি)
- সাবডোমেইন লাইভ চেক: `lib/slug-check.js` + `GET /api/me/slug-check`
  + `components/SlugCheck.js` (debounce 350ms) — নতুন পেজ ও সেটিংস
  URL ট্যাবে টাইপ করার সময়ই ফাঁকা/ব্যবহৃত/সংরক্ষিত + সাজেশন চিপ;
  পেজ তৈরিতে silent -2 বাদ (taken হলে 409 + সাজেশন; শুধু
  ডুপ্লিকেট ফ্লো autoSlug দিয়ে suffix নিতে পারে)।
- ওয়ালেট atomic: `saas_wallet_apply` RPC (এক transaction-এ
  row-lock + balance + ledger) — SQL `supabase-phase41-wallet.sql`
  (idempotent, লাইভে চালানো হয়নি)। SQL চালানোর আগে fallback:
  optimistic-concurrency conditional PATCH + retry, ledger ব্যর্থ
  হলে balance rollback — balance/ledger কখনো আলাদা হয় না।
- CarryBee + Paperfly কুরিয়ার ট্যাব (Enable-first, আগের ৩টার মতো):
  CarryBee Client ID/Secret/Context/Store ID, Paperfly
  Username/Password/Key/Store name; credential masking, default
  courier, auto-send, অর্ডার থেকে পাঠানো — সব পথে যুক্ত। দুটোই
  মার্চেন্ট-অ্যাকাউন্ট API (CarryBee-র public docs নেই, Paperfly
  docs প্যানেলের ভিতরে) — আসল অ্যাকাউন্টে যাচাই বাকি, ট্যাবে
  স্পষ্ট লেখা আছে।
- My Templates: পেজের তালিকা থেকে "টেমপ্লেট হিসেবে সেভ"
  (সর্বোচ্চ ২০, user.modules.myTemplates jsonb — SQL লাগবে না);
  নতুন পেজ তৈরিতে "আমার টেমপ্লেট" থেকে সিলেক্ট/মুছুন, সেকশন+ডিজাইন
  হুবহু ইম্পোর্ট হয়।
- এডিটর Undo/Redo: টপবারে বাটন + Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y
  (ফিল্ডে টাইপের সময় ব্রাউজারের নিজের undo), snapshot coalesce
  600ms, cap 50 (`lib/editor-history.js`)।
- টেস্ট 294/294 (289 + phase41 ৫টি; phase23 provider count ৩→৫
  আপডেট), production build সবুজ, লোকাল সার্ভারে (temp store)
  slug-check/my-templates/conflict-409 API যাচাই, store.json md5
  অপরিবর্তিত। Push হয়নি; SQL লাইভে চালাতে হবে (wallet RPC) —
  না চালালেও fallback-এ নিরাপদ।

## Phase 42 — প্যাকেজ (পেজ+অর্ডার লিমিট) + ম্যানুয়াল পেমেন্ট (local only, push হয়নি)
- হোমপেজ প্রাইসিং: অনুমোদিত v2 ডিজাইন — ১/২/৩ পেজ ট্যাব, প্রতি ট্যাবে
  ৪ বক্স (আনলিমিটেডসহ), ফেক অর্ডার সমাধান হাইলাইট, হিরো eyebrow
  "সুপার ফাস্ট ল্যান্ডিং পেজ"। দাম: ১পেজ ৫০০/২৯৯, ৭০০/৩৯৯, ১০০০/৪৯৯,
  আনলিমিটেড/৯৯৯; ২পেজ ১০০০/৪৯৯, ১৫০০/৬৪৯, ২০০০/৭৯৯, আনলি/১৪৯৯;
  ৩পেজ ১৫০০/৭৪৯, ২০০০/৮৯৯, ৩০০০/১১৯৯, আনলি/১৯৯৯।
- Super Admin: একই ৩ ট্যাবে প্যাকেজ এডিটর (নাম/লিমিট/দাম/ফিচার/
  জনপ্রিয়) + বিকাশ/নগদ/রকেট পেমেন্ট নম্বর (ডিফল্ট 01741783703) —
  settings.packages/paymentNumbers (SQL লাগবে না)।
- ফ্লো: "এই প্যাকেজটা নিতে চাই" → লগইন থাকলে সরাসরি পেমেন্ট,
  না থাকলে register/login (browser autofill: username email +
  current/new-password) → ?next দিয়ে সিলেক্ট করা প্যাকেজের
  পেমেন্টে ফেরত (Google লগইনেও)। ম্যানুয়াল পেমেন্ট: নম্বরে Send
  Money + TrxID → Super Admin পেন্ডিং তালিকা → অনুমোদনে প্ল্যান
  snapshot (modules.subscription) + মেয়াদ +৩০ দিন + ওয়ালেট
  লেজারে credit/debit; বাতিল অপশন, double-approve আটকায়।
- Enforcement: পেজ লিমিট create + duplicate দুটোতেই 403 +
  আপগ্রেড প্রম্পট; অর্ডার লিমিট অ্যাকাউন্ট-মোট (সব পেজ মিলিয়ে);
  কাউন্ট একবারই — প্রথম Shipped/Delivered/Completed অথবা কুরিয়ার
  send-এ (modules.countedOrders ফ্ল্যাগ, পরে cancel-এ কমে না);
  ড্যাশবোর্ডে X/Y usage + ৮০% সতর্কবার্তা; লিমিট পার হলে নোটিস+
  আপগ্রেড, পেজ বন্ধ হয় না। পুরনো ইউজার grandfathered (পেজ সংখ্যা
  অনুযায়ী), ট্রায়ালে starter লিমিট। ড্যাশবোর্ড ওয়ালেট থেকে একই
  প্যাকেজে upgrade/downgrade। বিলিং সাবস্ক্রাইব করা প্যাকেজের দামে।
- ইমেইল ভেরিফিকেশন এখন নয় (মালিকের কথা — একদম শেষে)।
- টেস্ট 300/300 (294 + phase42 ৬টি), build সবুজ, লোকাল সার্ভারে
  (temp store) পুরো ফ্লো যাচাই: লগইন→usage ৩/৭০০→duplicate 403
  PAGE_LIMIT→TrxID জমা→Super অনুমোদন→প্ল্যান ২ পেজ→২য় পেজ তৈরি
  সফল; লগইন/লগআউট দুই অবস্থায় CTA href যাচাই। store.json md5
  অপরিবর্তিত। স্ক্রিনশট: অনুমোদিত প্রিভিউ phase42-pricing-v2-*
  চোখে যাচাই; নতুন পেজের স্ক্রিনশট এই স্যান্ডবক্সে Chromium
  policy-তে আটকায় (আগের ফেজের মতোই) — মূল এজেন্টের ব্রাউজারে
  তুলতে হবে। SQL লাগবে না। Push হয়নি।

## Phase 43 — ফেভিকন/অ্যাপ আইকন (2026-12-25, local only, push হয়নি)
- মালিকের সিদ্ধান্ত: শুধু ফেভিকন + অ্যাপ আইকন বসবে, লোগো ছবি নয় —
  হেডার/ফুটার/ড্যাশবোর্ড/লগইনে আগের টেক্সট লোগোই থাকবে।
- আইকন ছবি থেকে favicon/apple/icon-192/icon PNG: public/brand/,
  scripts/pack-logo.mjs → lib/logo-data.js (91KB base64, শুধু ৪ আইকন),
  /api/img/brand/<file>.png immutable সার্ভ হয়। layout icons +
  manifest (নাম FunnelBD) আপডেট।
- টেস্ট 301/301 (300 + phase43 ১টি), build সবুজ, store.json md5
  অপরিবর্তিত। SQL লাগবে না। Push হয়নি।

## Phase 44 — রেজিস্টার ফর্ম + ডিভাইস OTP + অর্ডার গ্রেস (2026-12-25, local only, push হয়নি)
- রেজিস্টার: সম্পূর্ণ নাম, ইমেইল, নতুন পাসওয়ার্ড, পাসওয়ার্ড আবার,
  WhatsApp নম্বর (BD যাচাই, modules.whatsapp-এ সেভ) — শপের নাম নেই।
  লগইন: ইমেইল+পাসওয়ার্ড, ব্রাউজার autofill আগের মতোই।
- ইমেইল OTP: রেজিস্টার ভেরিফাই + অচেনা ডিভাইস/IP থেকে লগইনে কোড;
  সফল OTP-তে ৩০ দিনের trusted-device cookie (user+IP বাঁধা, httpOnly)
  — একই ডিভাইসে ওই সময়ে কোড লাগে না, ভিন্ন ডিভাইস/IP-তে লাগে।
  কোড hashed, মেয়াদ ১০ মিনিট, ৫ বার ভুলে বাতিল, resend ৬০সে.
  cooldown (modules.loginOtp, SQL লাগবে না)।
- Env-gate: OTP শুধু REQUIRE_EMAIL_VERIFICATION=true AND
  RESEND_API_KEY থাকলেই চালু — Resend ছাড়া কেউ আটকাবে না;
  Super Admin-এ বাংলায় অবস্থা-নোটিশ (বন্ধ/চালু)।
- অর্ডার লিমিট: লিমিটের পর +৫০ গ্রেস; (লিমিট−৫০) থেকে
  (লিমিট+৫০) পর্যন্ত ড্যাশবোর্ডের নিচের কোণে লাল সতর্ক ব্যাজ
  (আপগ্রেড লিংকসহ); গ্রেস শেষ হলে নতুন অর্ডার 403 + নোটিশ,
  পেজ চালুই থাকে।
- টেস্ট 305/305 (301 + phase44 ৪টি; auth/settings/phase42 হালনাগাদ),
  build সবুজ, লোকাল সার্ভারে (temp store) রেজিস্টার API + ৪৭০/৫০০
  অবস্থায় লাল ব্যাজ HTML যাচাই, store.json md5 অপরিবর্তিত।
  স্ক্রিনশট কম্পোজিট প্রিভিউ (Chromium policy) phase44-*।
  SQL লাগবে না। Push হয়নি।

## Page-limit fix (2026-12-25, local, not pushed)
- Root cause: effectivePlan grandfathering applied to ANY account
  with pages, so a new/trial account's plan auto-grew with page
  count (1 page -> 1-page plan, 2 -> 2-page...) and limits/order
  limits never bit; expired new accounts also kept a plan.
- Fix lib/packages.js: grandfather only accounts created before
  2026-12-22 (Phase 42 launch). New accounts: trial starter
  (1 page) while paidThrough future, else no plan.
- tests/phase42.test.mjs updated + new-account assertions.
- Tests 305/305, store.json md5 unchanged. No SQL.
- Push batch: lib/packages.js tests/phase42.test.mjs CHANGED-FILES.md

## TEMP test order limit (2026-12-25, local, not pushed)
- Owner testing: first package (p1-500) BACKEND order limit = 5
  via TEMP_FIRST_PACKAGE_ORDER_LIMIT in lib/packages.js.
  Homepage/pricing display unchanged (still 500). Dashboard usage
  shows the temp limit so owner can verify.
- Grace scales with limit: 500->50, temp 5->1. Warning from 4,
  over at 5, blocked at 6 (hardLimit), page stays up.
- REVERT after owner test: set TEMP_FIRST_PACKAGE_ORDER_LIMIT=null
  in lib/packages.js, update/remove temp test, push.
- Tests 306/306. No SQL.
- Push batch: lib/packages.js tests/phase44.test.mjs CHANGED-FILES.md

## Phase 45 — PipraPay অটো পেমেন্ট + MFS লোগো কার্ড (লোকাল, push হয়নি)
- `lib/piprapay.js` — env-gated ক্লায়েন্ট (PIPRAPAY_ENABLED/BASE_URL/API_KEY), create/verify, amount-match decision
- `lib/subscription.js` — startPipraPayPayment (package/deposit), processPipraPayPayment (re-verify, idempotent, auto-approve 30d / deposit credit)
- `lib/settings.js` — patchPlanPayment (pp_id)
- `app/api/payments/piprapay/{create,webhook,return}/route.js`
- `components/MfsPay.js` — বিকাশ/নগদ/রকেট লোগো কার্ড, ক্লিকে নির্দেশনা + নম্বর কপি
- `app/dashboard/wallet/page.js`, `app/dashboard/dashboard.css`, `app/api/me/[resource]/route.js` (piprapayEnabled)
- `tests/phase45.test.mjs` — টেস্ট ৩১১/৩১১ সবুজ, build green, SQL লাগবে না
- চালু করতে: Vercel env PIPRAPAY_ENABLED=true, PIPRAPAY_BASE_URL=https://pay.funnelbd.com, PIPRAPAY_API_KEY=<panel key> + redeploy; ম্যানুয়াল TrxID ফলব্যাক থাকবে

## Phase 45b — আসল MFS লোগো (2026-12-25, লোকাল)
- মালিকের দেওয়া ছবি থেকে বিকাশ/নগদ/রকেট লোগো crop করে `lib/mfs-logos-data.js`-এ pack (~21KB); Visa/Mastercard/Amex নেওয়া হয়নি (গ্রহণ করা হয় না)
- `components/MfsPay.js` SVG-র বদলে আসল লোগো img; `dashboard.css` .mfs-logo

## Phase 45c — শুধু অটো পেমেন্ট UI (2026-12-25, লোকাল, push হয়নি)
- মালিকের স্ক্রিনশট অনুযায়ী: form-grid এক সারিতে সব ঠেসে দিচ্ছিল — সরানো; pay-box stacked max-720, আসল লোগো বড় করে কার্ডে
- ম্যানুয়াল TrxID ডিপোজিট/প্যাকেজ জমা UI সম্পূর্ণ সরানো (ব্যাকএন্ড ফলব্যাক hidden আছে); শুধু পরিমাণ + লোগো কার্ড + পেমেন্ট বাটন → অটো যাচাই
- টেস্ট ৩১২/৩১২ সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- Push batch: components/MfsPay.js app/dashboard/wallet/page.js app/dashboard/dashboard.css tests/phase45.test.mjs CHANGED-FILES.md

## FAQ পেমেন্ট উত্তর (2026-12-25, লোকাল, push হয়নি)
- `app/page.js` — শুধু "পেমেন্ট কীভাবে করব?" উত্তরে অটো বিকাশ/নগদ/রকেট, প্যাকেজ অটো চালু, TrxID জমা লাগবে না

## Phase 46 — Sidebar + বাটন (2026-12-25, লোকাল, push হয়নি)
- প্রোডাক্ট/ল্যান্ডিং পেজসমূহ সাবমেনু সরানো; ক্লিকে সরাসরি তালিকা, পাশে ছোট সাদা + বাটন → নতুন প্রোডাক্ট/পেজ
- টেস্ট ৩১৩/৩১৩ সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- Push batch: components/DashboardNav.js app/dashboard/dashboard.css tests/phase46.test.mjs CHANGED-FILES.md

## Phase 46b — Sidebar + সাবমেনুতে (2026-12-25, লোকাল, push হয়নি)
- মালিকের সংশোধন: + আইকন মূল আইটেমের পাশে নয়, সাবমেনুর সারিতে (আগে "নতুন প্রোডাক্ট যোগ করুন" লেখা যেখানে ছিল); প্রোডাক্ট/ল্যান্ডিং পেজ ক্লিকে সরাসরি তালিকা, chevron-এ সাবমেনু (তালিকা + শুধু + বাটন)
- Push batch: components/DashboardNav.js app/dashboard/dashboard.css tests/phase46.test.mjs CHANGED-FILES.md

## Phase 46c — Sidebar + প্রিমিয়াম ডিজাইন (2026-12-25, লোকাল, push হয়নি)
- সাবমেনুর + বাটন: ব্র্যান্ড গ্রেডিয়েন্ট (#7c3aed→#c026d3) গোল বাটন, সাদা + চিহ্ন, গ্লো শ্যাডো; সারিতে হালকা ড্যাশড বর্ডার + গ্রেডিয়েন্ট টিন্ট পিল; hover-এ বাটন বড় হয় + চিহ্ন ৯০° ঘোরে, reduced-motion সম্মানিত
- Push batch: app/dashboard/dashboard.css CHANGED-FILES.md

## Phase 45d — PipraPay create ডিবাগ (2026-12-25, লোকাল, push হয়নি)
- কারণ: PipraPay v3 return/webhook ডোমেইন whitelist বাধ্যতামূলক — প্যানেল Domains-এ www.funnelbd.com + funnelbd.com active করতে হবে (ব্রাউজার কাজ, কোডে হয় না)। API key-তে create_payment + verify_payment scope-ও লাগবে।
- কোড ফিক্স: nested error {error:{message}} এখন ইউজারকে দেখায় (আগে generic); পুরনো অ্যাকাউন্টে WhatsApp না থাকলে mobile fallback (PipraPay empty mobile reject করে)
- Push batch: lib/piprapay.js app/api/payments/piprapay/create/route.js tests/phase45.test.mjs CHANGED-FILES.md

## Phase 45e — PipraPay whitelist apex fix (2026-12-25, লোকাল, push হয়নি)
- লাইভ এরর: Return URL ("www.funnelbd.com") not whitelisted — প্যানেল domain যোগে www ছেঁটে শুধু funnelbd.com রাখে, whitelist exact-host মেলায়; ড্যাশবোর্ড www-তে চলায় origin www যাচ্ছিল
- `lib/piprapay.js` — `piprapayOrigin()`: www ছেঁটে apex origin; return_url/webhook_url এখন https://funnelbd.com/... (origin যাই হোক); ভাঙা/খালি origin-এ apex fallback, localhost অপরিবর্তিত
- Return route apex-এ কাজ করবে: Vercel apex→www 308 redirect path+query (pp_id) হুবহু রাখে, route www-তে চলে wallet-এ পাঠায়; session লাগে না। Webhook POST-ও 308-এ method/body থাকে, তবে PipraPay client redirect follow না করলে webhook মিস হতে পারে — return route-ই credit করে (idempotent), তাই টাকা আটকাবে না
- `tests/phase45.test.mjs` — www→apex return/webhook assertion + mocked create body যাচাই
- Push batch: lib/piprapay.js tests/phase45.test.mjs CHANGED-FILES.md

## Phase 47 — পেমেন্ট পপআপ (2026-12-25, লোকাল, push হয়নি)
- রিচার্জ/প্যাকেজ ক্লিকে পপআপ (পেজ সেকশন নয়): পরিমাণ আগে থেকে বসানো (বর্তমান/বেছে নেওয়া প্যাকেজের দাম), কাস্টম পরিমাণ বদলানো যায়, চাইলে প্যাকেজ বদলানো যায়
- বিকাশ/নগদ/রকেট লোগো কার্ডে ক্লিক করলে নিচে নির্দেশনা খোলে: ধাপে ধাপে Send Money, নম্বর + কপি বাটন, পরিমাণ; TrxID লাগবে না
- কনফার্ম চাপলেই অটো PipraPay পেমেন্ট পেজ; প্যাকেজের দাম মিললে প্যাকেজ পেমেন্ট, কাস্টম পরিমাণ হলে ওয়ালেট ডিপোজিট
- টেস্ট ৩১৭/৩১৭ সবুজ, build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- Push batch: components/MfsPay.js components/PricingPackages.js app/dashboard/wallet/page.js app/dashboard/dashboard.css tests/phase45.test.mjs tests/phase47.test.mjs CHANGED-FILES.md

## Phase 48 — OTP email, package menu, product-always-shows (2026-12-25, local)
- Professional HTML OTP email (brand gradient, big code box, 10-min note); mailer sends html+text. Register/login OTP both.
- Dashboard menu 'আপনার প্যাকেজ' → wallet#packages (all packages, select → payment popup); trial users get gradient prompt banner on overview.
- Product bug root cause: page with attached product but no visible checkout section rendered nothing. Storefront now appends checkout section when sellable products exist (ensureCheckoutSection).
- Removed popup line 'টাকা পাঠালেই অটো যাচাই হয়ে যাবে — TrxID দেওয়ার দরকার নেই।'
- Tests 320/320, store.json md5 unchanged, no SQL.

## Product attach dropdown fix (2026-12-25, local)
- Root cause: Settings product dropdown select did NOT attach; required separate '＋ সংযুক্ত করুন' click. Owner selected then Saved -> empty productIds saved -> nothing on landing page. Verified API flow works when attached (local dev: product created, PATCH productIds, /s/demo-shop contained product).
- Fix: components/PageSettingsCards.js select onChange attaches immediately; button removed.
- tests/product-attach.test.mjs regression (exact flow). store.json md5 unchanged. NO push.

## Phase 49 — প্যাকেজ ফ্লো: একই কম্পোনেন্ট, ট্রায়াল বন্ধ (2026-12-25, লোকাল, push হয়নি)
- হোমপেজ + ড্যাশবোর্ড 'আপনার প্যাকেজ' — একই PricingPackages কম্পোনেন্ট + একই settings.packages (Super Admin-এ আপডেট করলেই দুই জায়গায়); ড্যাশবোর্ডের compact ভিন্নতা সরানো, হুবহু একই ইন্টারফেস
- হোমপেজে প্যাকেজ সিলেক্ট → রেজিস্টার+OTP (?next=) → বেছে নেওয়া প্যাকেজের পেমেন্ট পপআপ → সফল হলে সরাসরি /dashboard
- ফ্রি ট্রায়াল বন্ধ: effectivePlan-এ trial নেই, নতুন অ্যাকাউন্ট paidThrough=এখন; প্যাকেজ ছাড়া নতুন পেজ তৈরি API (NO_PLAN 403) + UI দুই জায়গাতেই বন্ধ, 'আপনার প্লান বেছে নিন' প্রম্পট (ওভারভিউ + নতুন পেজ স্ক্রিন)
- বিদ্যমান: paid subscription ও grandfather (2026-12-22-এর আগের, পেজসহ) অপরিবর্তিত; আগের ট্রায়াল ইউজারদের তৈরি পেজ বন্ধ করা হয়নি, তবে নতুন পেজ বানাতে প্যাকেজ লাগবে; প্রথম পেমেন্টে পুরনো trial paidThrough-এর উপর অতিরিক্ত দিন যোগ হয় না
- টেস্ট 323/323, build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- Push batch: lib/packages.js lib/store.js lib/subscription.js app/page.js app/dashboard/page.js app/dashboard/wallet/page.js app/dashboard/pages/new/page.js app/api/me/[resource]/route.js app/api/payments/piprapay/return/route.js tests/phase42.test.mjs tests/phase44.test.mjs tests/phase49.test.mjs CHANGED-FILES.md

## Phase 49b
- Removed instruction texts from plan prompt/banner and wallet package section; heading+button only.

## Phase 50 — sidebar create row (2026-12-26, local, NO push)
- Submenu + buttons restyled like PipraPay '+ Create New': plain white row, + icon left, visible label 'নতুন পেজ' / 'নতুন প্রোডাক্ট', divider above, light hover. Gradient pill/dashed box removed.
- Tests 327/327, store.json md5 unchanged, no SQL.
- Push batch (when owner says): components/DashboardNav.js app/dashboard/dashboard.css tests/phase46.test.mjs CHANGED-FILES.md

## Phase 51 — sidebar/pages redesign (2026-12-27, local, NO push — noted batch)
- ল্যান্ডিং পেজসমূহ + প্রোডাক্ট: ক্লিকে সরাসরি তালিকা, সাবমেনু সম্পূর্ণ নেই (সব/plus কোনোটাই নয়; Phase 50 create-row বাতিল)
- মূল স্ক্রিনে প্রফেশনাল সাদা '+ নতুন পেজ' / '+ নতুন প্রোডাক্ট' বাটন (গ্রেডিয়েন্ট নয়)
- সাবস্ক্রিপশন ছাড়া খালি পেজ তালিকা: 'আপনার এই মুহূর্তে কোনো ল্যান্ডিং পেজ নেই' + 'সাবস্ক্রিপশন কিনুন' বাটন → /dashboard/wallet#packages; plan থাকলে খালি অবস্থায় নতুন পেজ বাটন
- /api/me/pages এখন plan-ও দেয়
- টেস্ট 328/328 সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ: screenshots/phase51-pages-desktop.png, phase51-pages-mobile.png (composite)
- Push batch (মালিক বললে, noted batch-এর সাথে): components/DashboardNav.js app/dashboard/pages/page.js app/dashboard/products/page.js app/dashboard/dashboard.css 'app/api/me/[resource]/route.js' tests/phase46.test.mjs tests/phase21.test.mjs CHANGED-FILES.md

## Phase 52 — product form two-column (2026-12-28, local, NO push — noted batch)
- WooCommerce-style: বামে টাইটেল, সংক্ষিপ্ত বিবরণ (subtitle), বিস্তারিত বিবরণ, রেগুলার দাম, অফার/সেল দাম, স্টক/ক্রম/অবস্থা, ভ্যারিয়েশন; ডানে ছোট কলামে প্রোডাক্টের ছবি (images[0], বদলান/সরান), গ্যালারি ছবি (thumb, ★ মূল করুন, ←/→/✕, আপলোড/মিডিয়া/URL), ক্যাটাগরি, ব্র্যান্ড
- ক্যাটাগরি/ব্র্যান্ড নতুন ফিল্ড সংরক্ষিত (ভবিষ্যৎ ই-কমার্সের জন্য): lib/products.js clean + publicProduct, lib/store.js row mapping
- উপরে '+ Add New Product' বাটন (new + edit দুই পেজেই); মোবাইলে এক কলামে stack
- টেস্ট 333/333 সবুজ, build সবুজ, store.json md5 অপরিবর্তিত
- ⚠️ SQL লাগবে push-এর আগে: supabase-phase52-product-category-brand.sql (category/brand কলাম); setup SQL-এও যোগ করা
- প্রিভিউ: screenshots/phase52-product-form-desktop.png, phase52-product-form-mobile.png (composite)
- Push batch (মালিক বললে, noted batch-এর সাথে): app/dashboard/products/ProductForm.js app/dashboard/products/new/page.js 'app/dashboard/products/[id]/edit/page.js' app/dashboard/dashboard.css lib/products.js lib/store.js supabase-saas-setup.sql supabase-phase52-product-category-brand.sql tests/phase52.test.mjs CHANGED-FILES.md

## Phase 53 — product slug + rich text descriptions (2026-12-28, local, NO push — noted batch)
- টাইটেলের নিচে WP-স্টাইল লিংক সারি: `লিংক: /product/[slug]` — ইংরেজি টাইটেল থেকে অটো, হাতে বদলানো যায় (বদলালে টাইটেল আর ওভাররাইট করে না); বাংলা টাইটেলে হাবিজাবি লিংক হয় না, ইংরেজিতে লিখতে বলে। লাইভ ইউনিক চেক (`/api/me/product-slug-check`, নিজের দোকানের মধ্যে) — খালি হলে ✓, নেওয়া থাকলে সাজেশন চিপ। সার্ভারেও ক্ল্যাশ রিজেক্ট; ফাঁকা স্লাগে টাইটেলের ইংরেজি অংশ থেকে অটো (শুধু বাংলা হলে `product`, দরকারে `-2`)। ডুপ্লিকেট কপি নিজের অটো স্লাগ পায়।
- সংক্ষিপ্ত + বিস্তারিত বিবরণে রিচ টেক্সট এডিটর (components/RichTextEditor.js, কোনো নতুন ডিপেন্ডেন্সি নয়): হেডিং/সাধারণ, বোল্ড, ইটালিক, আন্ডারলাইন, কাটা দাগ, লেখার রঙ (সোয়াচ + কালার পিকার), হাইলাইট, অ্যালাইন, বুলেট/সংখ্যা তালিকা, লিংক, ফরম্যাট মোছা, Undo/Redo; পেস্ট প্লেইন টেক্সট। বক্স বড়: সংক্ষিপ্ত min-height 120px, বিস্তারিত 300px।
- সার্ভারে স্যানিটাইজ (lib/rich-text.js): শুধু ফরম্যাটিং whitelist থাকে — script/onclick/javascript: লিংক কখনো সেভ হয় না। পুরনো প্লেইন বিবরণ আগের মতোই দেখায়। চেকআউট কার্ড + হিরো সাবটেক্সটে ফরম্যাটসহ, প্রোডাক্ট তালিকা/টেমপ্লেট হেডলাইনে প্লেইন টেক্সট।
- টেস্ট 340/340 সবুজ, build সবুজ, store.json md5 অপরিবর্তিত; লোকাল E2E: slug-check খালি/নেওয়া+সাজেশন, ক্ল্যাশ রিজেক্ট, বাংলা টাইটেলে `product`, ইংরেজিতে অটো স্লাগ, script ছেঁটে সেভ — সব যাচাই।
- ⚠️ SQL লাগবে push-এর আগে: supabase-phase53-product-slug.sql (slug কলাম; Phase 52-এর SQL-এর সাথে একসাথে চালানো যাবে); setup SQL-এও যোগ করা।
- প্রিভিউ: screenshots/phase53-product-slug-editor-desktop.png, phase53-product-slug-editor-mobile.png (composite)
- Push batch (মালিক বললে, noted batch-এর সাথে): app/dashboard/products/ProductForm.js app/dashboard/products/page.js app/dashboard/dashboard.css components/RichTextEditor.js components/OrderForm.js components/SectionRenderer.js lib/products.js lib/rich-text.js lib/store.js lib/templates.js 'app/api/me/[resource]/route.js' supabase-saas-setup.sql supabase-phase53-product-slug.sql tests/phase53.test.mjs CHANGED-FILES.md

## Phase 54 — মিনিমাল ডেসক্রিপশন এডিটর (2026-12-28, লোকাল, push হয়নি — noted batch)
- মালিকের সংশোধন: রঙিন স্থায়ী টুলবার সম্পূর্ণ বাদ। সংক্ষিপ্ত + বিস্তারিত বিবরণ এখন শুধু পরিষ্কার বড় বক্স; লেখা সিলেক্ট করলেই সিলেকশনের উপরে ছোট সাদা ফ্লোটিং পিল আসে — শুধু **B** (বোল্ড), **A− / A+** (সাইজ কম/বেশি, 12–32px), **A** (রঙ; চাপলে ৬টা ছোট রঙের ডট + নিজের পছন্দের পিকার খোলে)। সিলেকশন ছাড়লেই পিল লুকিয়ে যায়।
- হেডিং/ইটালিক/আন্ডারলাইন/হাইলাইট/অ্যালাইন/তালিকা/লিংক টুলবার সরানো; আগের সেভ করা ফরম্যাট আগের মতোই দেখায় (স্যানিটাইজার whitelist অপরিবর্তিত, শুধু font-size 10–40px এখন থাকে যাতে সাইজ সেভ হয়)।
- টেস্ট ৩৪৩/৩৪৩ সবুজ, build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না (Phase 52/53-এর SQL আগের মতোই বাকি)।
- প্রিভিউ: screenshots/phase54-minimal-editor-desktop.png, phase54-minimal-editor-mobile.png (composite — উপরে পরিষ্কার বক্স, নিচে সিলেক্ট অবস্থায় পিল)
- Push batch (মালিক বললে, noted batch-এর সাথে): components/RichTextEditor.js app/dashboard/dashboard.css lib/rich-text.js tests/phase53.test.mjs tests/phase54.test.mjs CHANGED-FILES.md

## Phase 55 — প্রোডাক্ট Publish বাটন + পুরো ফর্ম প্রিভিউ (2026-12-28, লোকাল, push হয়নি — noted batch)
- মালিকের সংশোধন: Phase 54 প্রিভিউতে ডান কলাম দেখা যায়নি (প্রিভিউ কাটা ছিল; কোডে ছবি/গ্যালারি/ক্যাটাগরি/ব্র্যান্ড আগের মতোই আছে) আর Publish বাটন কোথায় বোঝা যাচ্ছিল না
- ফর্মের উপরে sticky Publish বার (সাদা, হালকা blur/shadow): বামে ছোট নির্দেশনা, ডানে মাঝারি গ্রেডিয়েন্ট **Publish করুন** বাটন (44px, padding 10×30 — খুব বড়ও নয়, ছোটও নয়); স্ক্রল করলেও উপরে আটকে থাকে। এডিটে **Update করুন**
- ফর্মের শেষেও একই মাঝারি বাটন ডানদিকে; আগের পুরো-চওড়া সেভ বার বাদ। এরর এখন sticky বারেই দেখায়
- চিপ (লিংক খালি/ছাড় %) আর পুরো চওড়া হয় না — ছোট পিল আকারে থাকে
- টেস্ট ৩৪৫/৩৪৫ সবুজ, build সবুজ, store.json md5 অপরিবর্তিত, নতুন SQL লাগবে না (Phase 52/53-এর SQL আগের মতোই বাকি)
- প্রিভিউ (পুরো ফর্ম, আসল dashboard.css দিয়ে): screenshots/phase55-product-publish-desktop.png, phase55-product-publish-mobile.png
- Push batch (মালিক বললে, noted batch-এর সাথে): app/dashboard/products/ProductForm.js app/dashboard/dashboard.css tests/phase55.test.mjs CHANGED-FILES.md

## Phase 56 — SQL ছাড়াই লাইভ নিরাপদ (2026-12-28)
- Supabase লগইন আটকে থাকায় category/brand/slug কলাম লাইভ DB-তে এখনো নেই; তবু noted batch লাইভ যাচ্ছে
- `lib/store.js`: প্রোডাক্ট সেভে ওই কলাম না থাকলে (PGRST204/42703) অটো রিট্রাই কলাম ছাড়া, slug/category/brand variants JSON-এর reserved `__fb_meta` এন্ট্রিতে সংরক্ষিত; পড়ার সময় বের করে আনা হয়, variants-এ দেখায় না। কলাম পরে যোগ হলে কলামই প্রাধান্য পাবে, SQL তখনও চালানো যাবে (supabase-phase52/53)
- টেস্ট 347/347 সবুজ (tests/phase56.test.mjs — কলাম-ছাড়া fake PostgREST), store.json অপরিবর্তিত

## Phase 57 — হোমপেজ নিয়ন-লাইম + ডার্ক/লাইট + বাংলা/EN (2026-12-28, লাইভ — ডিফল্ট লাইট)
- মালিকের নির্দেশ: মেইন কালার লোগোর নিয়ন লাইম (#A2F602) থাকবে, neoncode.co-এর কম্বিনেশন — কালো-সবুজ ব্যাকগ্রাউন্ডে সাদা লেখা + লাইম বক্সে কালো হাইলাইট, লাইম→সবুজ গ্রেডিয়েন্ট বাটন/কার্ড, মাঝে সাদা সেকশন। বেগুনি গ্রেডিয়েন্ট হোমপেজ থেকে বাদ
- হোমপেজের উপরে ডার্ক/লাইট টগল + বাংলা/EN টগল (ডিফল্ট বাংলা, ডিফল্ট থিম লাইট — মালিক 2026-12-28 ঠিক করেছেন, লাইভ); পছন্দ localStorage-এ থাকে, ?theme=&lang= দিয়েও খোলা যায়
- পুরো হোমপেজ ইংরেজি অনুবাদ (হিরো, ফিচার, ডেমো মক, টেমপ্লেট, ধাপ, প্যাকেজ, FAQ, ফুটার) — lib/home-i18n.js; প্যাকেজ কার্ডও ভাষা অনুযায়ী (PricingPackages lang prop, ড্যাশবোর্ডে ডিফল্ট বাংলা অপরিবর্তিত)
- হোমপেজ মার্কআপ components/HomePage.js-এ, app/page.js শুধু লাইভ ডাটা (দাম/প্যাকেজ/ডেমো) দেয় — Super Admin থেকে বদল আগের মতোই সাথে সাথে দেখাবে
- সেকশন ভ্যারাইটি: লাইটে সাদা→পেল লাইম→ডার্ক ধাপ→সাদা প্যাকেজ; ডার্কে কালো-সবুজ→সাদা ডিজাইন/FAQ→গ্রেডিয়েন্ট প্যাকেজ; শেষ CTA লাইম গ্রেডিয়েন্ট কার্ডে কালো লেখা
- টেস্ট 350/350 সবুজ, build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ: screenshots/phase57-home-desktop.png, phase57-home-mobile.png (ডার্ক+লাইট composite)
- Push batch (মালিকের OK-র পর): app/page.js app/globals.css components/HomePage.js components/PricingPackages.js lib/home-i18n.js tests/phase37.test.mjs tests/phase38.test.mjs tests/phase39.test.mjs tests/phase42.test.mjs tests/phase43.test.mjs tests/phase49.test.mjs tests/phase57.test.mjs CHANGED-FILES.md

## Phase 58 — হোমপেজ ফাঁকা গ্যাপ ফিক্স (2026-12-28, লাইভ)
- মালিকের স্ক্রিনশট: মার্কির পর তিনটা বড় ফিচার সারি (show-row) অদৃশ্য, বিশাল ফাঁকা — scroll-reveal (opacity:0) observer না জ্বলায় আটকে ছিল
- HomeFx: threshold 0.12→0, rootMargin নিচে +12%, scroll/resize sweep + 600/1800ms timed sweep (ভিউপোর্টে/উপরে যা আছে সব দেখাবে)
- CSS failsafe: revealFailsafe animation 2.8s পর নিজে থেকে opacity:1 — observer ব্যর্থ হলেও কনটেন্ট কখনো ফাঁকা থাকবে না
- টেস্ট 351/351 সবুজ, store.json অপরিবর্তিত, SQL লাগবে না
- Push batch: components/HomeFx.js app/globals.css tests/phase58.test.mjs CHANGED-FILES.md

## Phase 59 — CTA অ্যানিমেশন + অ্যাবস্ট্রাক্ট ব্যাকগ্রাউন্ড (2026-12-28, লাইভ)
- শেষ CTA কার্ড: হালকা অ্যাবস্ট্রাক্ট ব্যাকগ্রাউন্ড (রিং, ডট প্যাটার্ন, ভাসমান ব্লব, শাইন সুইপ) লাইম গ্রেডিয়েন্টের উপর
- চার কোণায় ভাসমান আইকন-চিপ (SVG): নতুন অর্ডার, Pixel·Purchase, কুরিয়ার, পেজ লাইভ — আলাদা ছন্দে float অ্যানিমেশন, বাংলা/EN দুটোতেই; মোবাইলে ২টা চিপ
- reduced-motion-এ অ্যানিমেশন বন্ধ (আগের গ্লোবাল নিয়ম)
- টেস্ট 351/351, build সবুজ; প্রিভিউ screenshots/phase59-cta-preview.png
- Push batch (মালিকের OK-র পর): components/HomePage.js lib/home-i18n.js app/globals.css CHANGED-FILES.md

## Phase 60 — হোমপেজ গ্লাস ইফেক্ট (2026-12-28, লোকাল প্রিভিউ, push হয়নি)
- মালিকের রেফারেন্স glass gradient (গোলাপি/নীল) — কালার নেওয়া হয়নি, মেইন নিয়ন লাইমই আছে; শুধু কাচের মতো স্বচ্ছ কার্ডের ধারণাটা নেওয়া
- গ্লাস বসানো ৩ সেকশনে: (১) ফিচার কার্ড (৬টা), (২) তিন ধাপের কার্ড (ডার্ক সেকশন, দুই মোডেই ডার্ক গ্লাস), (৩) প্যাকেজ কার্ড + ট্যাব বার (জনপ্রিয় কার্ডের লাইম গ্রেডিয়েন্ট বর্ডার আগের মতোই)
- লাইট মোড: লাইম গ্রেডিয়েন্ট ওয়াশের উপর সাদা গ্লাস (backdrop blur 16px + saturate, সাদা বর্ডার, ভিতরে হালকা হাইলাইট); ডার্ক মোড: কালো-সবুজ গ্লোর উপর ডার্ক গ্লাস (স্বচ্ছ সাদা/লাইম আভা, লাইম বর্ডার)
- backdrop-filter না থাকলে প্রায়-সলিড কার্ড ফলব্যাক (@supports) — লেখা কখনো পড়া যাবে না এমন হবে না
- টেস্ট 352/352 সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite, লাইট+ডার্ক): screenshots/phase60-glass-desktop.png, phase60-glass-mobile.png
- Push batch (মালিকের OK-র পর): app/globals.css tests/phase60.test.mjs CHANGED-FILES.md

## Phase 61 — গ্লাস শুধু ডার্ক তিন-ধাপ সেকশনে (2026-12-28, লোকাল প্রিভিউ, push হয়নি)
- মালিকের সংশোধন: Phase 60-এর ফিচার/প্যাকেজ কার্ডের গ্লাস বাতিল — ওগুলো আগের মতোই; গ্লাস শুধু "শুরু করতে তিনটা ধাপই যথেষ্ট" ডার্ক সেকশনে (দুই মোডেই ডার্ক)
- স্পষ্ট কাচের লুক: স্বচ্ছ সাদা গ্রেডিয়েন্ট কার্ড, backdrop blur 22px + saturate 180%, উজ্জ্বল সাদা বর্ডার, উপরে হাইলাইট, তির্যক শিন, পেছনে লাইম গ্রেডিয়েন্ট গ্লো-অর্ব যাতে ব্লারটা পরিষ্কার বোঝা যায়
- backdrop-filter না থাকলে প্রায়-সলিড ডার্ক কার্ড ফলব্যাক
- টেস্ট 352/352 সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite): screenshots/phase61-glass-steps-desktop.png, phase61-glass-steps-mobile.png
- Push batch (মালিকের OK-র পর): app/globals.css tests/phase61.test.mjs CHANGED-FILES.md (tests/phase60.test.mjs মুছে phase61 হয়েছে)

## Phase 62 — ধাপের সংখ্যা গ্লাস, হোভারে রঙিন (2026-12-28, লোকাল প্রিভিউ, push হয়নি)
- মালিকের নির্দেশ: ১/২/৩ সংখ্যাগুলো শুরুতে কাচের মতো (হালকা শ্যাডোসহ), হোভার করলে বর্তমানের মতো কালারফুল লাইম গ্রেডিয়েন্ট
- স্বাভাবিক: স্বচ্ছ সাদা গ্রেডিয়েন্ট বৃত্ত, backdrop blur 14px, উজ্জ্বল বর্ডার + উপরে হাইলাইট, সাদা সংখ্যা হালকা টেক্সট-শ্যাডোসহ, নরম ড্রপ শ্যাডো
- হোভার (কার্ড বা সংখ্যার উপর): লাইম গ্রেডিয়েন্ট (var(--grad)), কালো সংখ্যা, সবুজ গ্লো শ্যাডো, হালকা উঠে বড় হয়; 0.35s smooth transition, reduced-motion-এ অ্যানিমেশন বন্ধ
- টেস্ট 353/353 সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite, উপরে স্বাভাবিক নিচে হোভার): screenshots/phase62-glass-num-desktop.png, phase62-glass-num-mobile.png
- Push batch (মালিকের OK-র পর, Phase 61-এর সাথে একসাথে): app/globals.css tests/phase61.test.mjs tests/phase62.test.mjs CHANGED-FILES.md

## Phase 63 — গ্লাস সংখ্যার বর্ডার বাদ, কার্ড বর্ডার হালকা (2026-12-28, লোকাল প্রিভিউ, push হয়নি)
- মালিকের নির্দেশ: কাচের অবস্থায় ১/২/৩ সংখ্যার দুই পাশে বর্ডার নয় (border:none, হোভারেও বর্ডার আসে না); হোভারে রঙিন লাইম গ্রেডিয়েন্ট আগের মতোই
- কার্ডের বর্ডার সামান্য হালকা: rgba(255,255,255,.55)→.28, হোভারে .8→.45; ভিতরের হাইলাইটও হালকা
- টেস্ট 354/354 সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite, উপরে স্বাভাবিক নিচে হোভার): screenshots/phase63-glass-border-desktop.png, phase63-glass-border-mobile.png
- Push batch (মালিকের OK-র পর, Phase 61+62-এর সাথে একসাথে): app/globals.css tests/phase61.test.mjs tests/phase62.test.mjs tests/phase63.test.mjs CHANGED-FILES.md

## Phase 64 — Phase 62 গ্রেডিয়েন্ট ফেরত, শুধু বর্ডার ফিক্স + হোভার অ্যানিমেশন (2026-12-28, লোকাল প্রিভিউ, push হয়নি)
- মালিকের সংশোধন: Phase 62 প্রিভিউর কালার গ্রেডিয়েন্টই সুন্দর ছিল, Phase 63 প্রিভিউতে সেটা ফ্ল্যাট হয়ে গিয়েছিল — হুবহু ওই ডার্ক কালো-সবুজ + লাইম গ্লো গ্রেডিয়েন্ট আর গ্লাস কার্ড ফিল ফিরিয়ে আনা
- শুধু ফিক্স: কাচের সংখ্যায় বর্ডার নেই, কার্ড বর্ডার সামান্য হালকা (.55→.40)
- হোভারে বক্সের সুন্দর অ্যানিমেশন: কার্ড হালকা উঠবে (translateY -8px), লাইম গ্লো শ্যাডো, তির্যক শিন সুইপ; সংখ্যা রঙিন লাইম আগের মতো; reduced-motion-এ বন্ধ
- টেস্ট 355/355 সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite, উপরে স্বাভাবিক নিচে হোভার): screenshots/phase64-glass-restore-desktop.png, phase64-glass-restore-mobile.png
- Push batch (মালিকের OK-র পর, Phase 61+62+63-এর সাথে একসাথে): app/globals.css tests/phase61.test.mjs tests/phase62.test.mjs tests/phase63.test.mjs tests/phase64.test.mjs CHANGED-FILES.md

## Phase 65 — Phase 62 ডিজাইন হুবহু, শুধু দুটো বর্ডার ফিক্স (2026-12-28, লোকাল প্রিভিউ, push হয়নি)
- মালিক স্ক্রিনশটের (Phase 62) ডিজাইন/গ্রেডিয়েন্ট হুবহু অনুমোদন করেছেন; Phase 63/64-এর বাড়তি বদল (হালকা কার্ড বর্ডার, হোভার লিফট/শিন) সরিয়ে Phase 61/62 অবস্থায় ফেরত
- শুধু ফিক্স ১: কাচের অবস্থায় ১/২/৩ সংখ্যার বর্ডার নেই (border:none, হোভারেও বর্ডার আসে না; রঙিন লাইম হোভার আগের মতোই)
- শুধু ফিক্স ২: কার্ডে হোভার করলে বর্ডার সামান্য হালকা (rgba(255,255,255,.8)→.65); স্বাভাবিক বর্ডার .55 ও গ্রেডিয়েন্ট অপরিবর্তিত
- প্রিভিউ (Phase 62 ছবি থেকে শুধু ওই দুটো বদল): screenshots/phase65-glass-exact-desktop.png, phase65-glass-exact-mobile.png
- Push batch (মালিকের OK-র পর, Phase 61+62-এর সাথে একসাথে): app/globals.css tests/phase61.test.mjs tests/phase62.test.mjs tests/phase65.test.mjs CHANGED-FILES.md (phase63/64 টেস্ট বাতিল)

## Phase 66 — সংখ্যার বর্ডার শুধু হোভারে + প্যাকেজ কার্ড ক্লিক-সিলেক্ট (2026-12-28, লোকাল প্রিভিউ, push হয়নি)
- মালিকের সংশোধন: ১/২/৩ সংখ্যা স্বাভাবিক গ্লাস অবস্থায় বর্ডার ছাড়া (inset হাইলাইট আর্কটাও বাদ, শুধু নরম শ্যাডো); বর্ডার আসবে শুধু হোভারে, রঙিন লাইম গ্রেডিয়েন্টের সাথে (1px সাদা বর্ডার)
- প্যাকেজ কার্ড: যেকোনো বক্সে ক্লিক করলেই সিলেক্ট হবে — হাইলাইট (লাইম গ্রেডিয়েন্ট বর্ডার+গ্লো+স্কেল) আর রঙিন লাইম বাটন ওই বক্সে সরে যাবে (২ নম্বর/জনপ্রিয় বক্সের মতো); ডিফল্ট সিলেকশন জনপ্রিয় বক্স; "সবচেয়ে জনপ্রিয়" ট্যাগ জনপ্রিয় বক্সেই থাকে; কীবোর্ড (Enter/Space) + aria-pressed; হোমপেজ ও ড্যাশবোর্ড দুই জায়গাতেই
- টেস্ট 356/356 সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ: screenshots/phase66-num-border-desktop.png, phase66-num-border-mobile.png, phase66-pkg-select-desktop.png, phase66-pkg-select-mobile.png
- Push batch (মালিকের OK-র পর, Phase 61+62+65-এর সাথে একসাথে): app/globals.css components/PricingPackages.js tests/phase61.test.mjs tests/phase62.test.mjs tests/phase65.test.mjs tests/phase66.test.mjs CHANGED-FILES.md

## Phase 67 — ধাপের সংখ্যা ১/২/৩ একটু ছোট (2026-12-28, লোকাল প্রিভিউ, push হয়নি)
- মালিকের নির্দেশ: সংখ্যাগুলো একটু বড় হয়ে গেছে — বৃত্ত 44px→36px, সংখ্যা 19px→16px, margin-bottom 14px→12px; গ্লাস/হোভার/বর্ডার আগের মতোই (স্বাভাবিকে বর্ডার নেই, হোভারে রঙিন+বর্ডার)
- টেস্ট 357/357 সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ: screenshots/phase67-num-small-desktop.png, phase67-num-small-mobile.png
- Push batch (মালিকের OK-র পর, Phase 61+62+65+66-এর সাথে একসাথে): app/globals.css components/PricingPackages.js tests/phase61.test.mjs tests/phase62.test.mjs tests/phase65.test.mjs tests/phase66.test.mjs tests/phase67.test.mjs CHANGED-FILES.md

## Phase 68 — ধাপ সেকশনের গ্রেডিয়েন্ট ব্যালান্স স্ক্রিনশটের মতো (2026-12-28, লোকাল প্রিভিউ, push হয়নি)
- মালিকের সংশোধন: সেকশনটা পুরো সবুজ হয়ে গেছে — অনুমোদিত স্ক্রিনশটের ব্যালান্স হুবহু: মাঝখান ও উপরে-বামে কালো/ডার্ক, নিয়ন লাইম #A2F602 গ্লো শুধু কোণায় (নিচে-বামে সবচেয়ে বেশি .38, উপরে-ডানে .30, নিচে-ডানে .26), বেস #000a01→#06240f→#02140a; গ্লাস কার্ড/ছোট সংখ্যা/হোভার অপরিবর্তিত
- টেস্ট 358/358 সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ: screenshots/phase68-dark-glow-desktop.png, phase68-dark-glow-mobile.png
- Push batch (মালিকের OK-র পর, Phase 61+62+65+66+67-এর সাথে একসাথে): app/globals.css components/PricingPackages.js tests/phase61.test.mjs tests/phase62.test.mjs tests/phase65.test.mjs tests/phase66.test.mjs tests/phase67.test.mjs tests/phase68.test.mjs CHANGED-FILES.md

## Phase 61-68 লাইভ (2026-12-28)
- মালিকের OK: গ্লাস তিন-ধাপ + প্যাকেজ ক্লিক-সিলেক্ট একসাথে লাইভ

## Phase 69 — ড্যাশবোর্ড কালার শিফট PART 1: সাইডবার + ওভারভিউ (2026-12-29, লোকাল প্রিভিউ, push হয়নি)
- মালিকের নির্দেশ: হোমপেজ শেষ, এবার ড্যাশবোর্ডসহ বাকি জায়গায় থিম কালার (নিয়ন লাইম #A2F602); সব জায়গায় বেশি কালারফুল নয় — Call বাটনের মতো হোয়াইটের ভিতরে হোয়াইট বাটন + হালকা শ্যাডো, রঙ শুধু একান্ত প্রয়োজনে; আগে প্রিভিউ, তারপর কাজ
- টোকেন: brand লাইম গ্রেডিয়েন্ট (#c6ff4d→#a2f602→#4caf00), পেজ ব্যাকগ্রাউন্ড হালকা নিউট্রাল #f7f8f5, লেখা কালো-সবুজ ink; ডার্ক সাইডবার কালো-সবুজ #07130a, অ্যাক্টিভ মেনু লাইম পিল কালো লেখা; dashboard.css-এ পার্পল সম্পূর্ণ বাদ
- সংযত সিস্টেম: সাইডবার সাদা, অ্যাক্টিভ মেনু সাদা পিল + নরম শ্যাডো + লাইম মার্কার; সেকেন্ডারি বাটন (সব দেখুন/এডিট/ট্যাব/লগআউট) হোয়াইট-অন-হোয়াইট শ্যাডো, কালো লেখা, রঙিন বর্ডার নেই; টাইটেল/সংখ্যা কালো ink (গ্রেডিয়েন্ট লেখা বাদ); লাইম শুধু লোগো, প্রাইমারি CTA (কালো লেখা), চার্ট বার, সেকশন মার্কার, ব্যাজে
- টেস্ট 360/360 সবুজ (phase14/17/19 টোকেন হালনাগাদ + phase69 নতুন), store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite, উপরে লাইট সাইডবার নিচে ডার্ক সাইডবার): screenshots/phase69-dash-desktop.png, phase69-dash-mobile.png
- Push batch (মালিকের OK-র পর, বাকি অংশসহ): app/dashboard/dashboard.css components/DashboardNav.js app/dashboard/layout.js tests/phase14.test.mjs tests/phase17.test.mjs tests/phase19.test.mjs tests/phase69.test.mjs CHANGED-FILES.md

## Phase 70 — ড্যাশবোর্ড কালার শিফট PART 2: অর্ডার/প্রোডাক্ট/পেজ তালিকা (2026-12-29, লোকাল প্রিভিউ, push হয়নি)
- মালিক Part 1 স্টাইল অনুমোদন করেছেন ("স্টাইল ঠিক আছে, পরের অংশ করো"); একই সংযত সিস্টেম তালিকাগুলোতে: সাদা কার্ড/টেবিল নরম শ্যাডো, টাইটেল/সংখ্যা/মোট কালো ink, লাইম শুধু অ্যাক্টিভ ট্যাব, + চিপ, সাবস্ক্রিপশন বাটন, সক্রিয় ব্যাজে
- সরানো হয়েছে: status select-এর রেইনবো বর্ডার (পার্পল on_hold-সহ) → সাদা সফট-শ্যাডো পিল, বামে শুধু হালকা স্ট্যাটাস অ্যাকসেন্ট; chip/badge-এর স্যাচুরেটেড বর্ডার → বর্ডারহীন হালকা টিন্ট; WP নীল রো-অ্যাকশন লিংক → ink; main-add/subscription/pages-empty-এর পার্পল-টিন্ট (#241f3d ইত্যাদি) → সাদা পিল + লাইম + চিপ, সাবস্ক্রিপশন লাইম গ্রেডিয়েন্টে কালো লেখা; danger বাটন লাল বর্ডার → সাদা শ্যাডো, শুধু লাল লেখা; টেবিল হেডার/zebra/hover-এর নীলচে টিন্ট → নিউট্রাল সবুজ-ধূসর; ফিল্টার/সার্চ সাদা-শ্যাডো, ফোকাসে লাইম রিং
- টেস্ট 363/363 সবুজ (phase70 নতুন ৩টা), build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite, অর্ডার+প্রোডাক্ট+পেজ একসাথে): screenshots/phase70-lists-desktop.png, phase70-lists-mobile.png
- Push batch (মালিকের OK-র পর, Part 1+বাকি অংশসহ একসাথে): app/dashboard/dashboard.css tests/phase70.test.mjs CHANGED-FILES.md

## Phase 71+72 — ড্যাশবোর্ড দুই ডিজাইন: নতুন সাদা শেষ + পুরনো ডিজাইন লাইম রঙে (2026-12-29, লোকাল প্রিভিউ, push হয়নি)
- মালিকের নির্দেশ: নতুন সাদা-ভিতর-সাদা ডিজাইন আগে শেষ করে নোট/সেভ রাখতে হবে; তারপর আগের ডিজাইন হুবহু রেখে শুধু থিম কালার বসাতে হবে (গ্রেডিয়েন্টের জায়গায় লাইম গ্রেডিয়েন্ট, হালকা জায়গায় হালকা লাইম); দুটোই লাইভে দেখবেন — প্রথমে পুরনো-রঙ, পরে নতুন; যেটা final বলবেন সেটাই থাকবে, অন্যটার কোড মুছে minimize হবে। সাদা সিস্টেম সব জায়গায় নয় — দরকারি জায়গায় কালারফুল, নিজের UI সেন্স অনুযায়ী
- Phase 71 (নতুন PART 3 সেটিংস/এডিটর/ওয়ালেট): ট্যাব সাদা, অ্যাক্টিভে লাইম আন্ডারলাইন+টিন্ট; checkout subtab সাদা-শ্যাডো, অ্যাক্টিভ কালারফুল লাইম; টগল OFF ধূসর-সাদা, ON লাইম গ্রেডিয়েন্ট; এডিটর টপবার/প্যানেল সাদা, Publish/Save কালারফুল লাইম কালো লেখা, টুল সাদা-শ্যাডো; ওয়ালেট রিচার্জ লাইম, পেমেন্ট পপআপের হেড ডার্ক-সবুজ, MFS কার্ড সাদা-শ্যাডো সিলেক্টে নিজের ব্র্যান্ড রঙ (bKash/Nagad/Rocket অপরিবর্তিত)
- Phase 72 (পুরনো-রঙ variant): `.dash-shell.design-old` override — অ্যাক্টিভ মেনু লাইম গ্রেডিয়েন্ট টিন্ট, টাইটেল/সংখ্যা লাইম গ্রেডিয়েন্ট লেখা, সেকেন্ডারি বাটন হালকা লাইম টিন্ট+বর্ডার, স্ট্যাটাস সিলেক্টে আগের মতো রঙিন বর্ডার (on_hold পার্পলের বদলে লাইম), chip স্যাচুরেটেড বর্ডার, সাবস্ক্রিপশন ডার্ক বাটন, পেমেন্ট হেড লাইম গ্রেডিয়েন্ট। লেআউট/জায়গা হুবহু আগের
- Switch: DashboardNav-এ design state, default `old` (প্রথম লাইভ পুরনো-রঙ); `?design=new` দিলে নতুন সাদা, `?design=old` দিলে ফেরত — localStorage `dash-design`-এ সেভ থাকে, তাই দ্বিতীয়বার push ছাড়াই নতুনটা লাইভে দেখা যাবে। Final পছন্দের পর হারানো variant-এর CSS + switch মুছে minimize
- সেভ/নোট: backups/dashboard-designs-2026-12-29/ (README-BANGLA.txt, dashboard-both-variants.css, dashboard-old-purple-live.css, DashboardNav.js)
- টেস্ট 366/366 সবুজ (phase71 নতুন ৩টা), build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite, একই স্ক্রিন দুই ডিজাইন পাশাপাশি): screenshots/phase71-both-desktop.png, phase71-both-mobile.png
- Push batch (মালিকের OK-র পর, Part 1+2সহ একসাথে): app/dashboard/dashboard.css components/DashboardNav.js tests/phase71.test.mjs CHANGED-FILES.md (+ phase69/70 ব্যাচের ফাইল)

## Phase 69-72 লাইভ (2026-12-29)
- মালিকের OK: আগের ডিজাইন থিম রঙে প্রথমে লাইভ (default old), নতুন সাদা ?design=new দিয়ে দেখা যাবে, ?design=old ফেরত; final পছন্দের পর অন্যটা মুছে minimize
- টেস্ট 366/366 সবুজ, store.json md5 অপরিবর্তিত

## Phase 73 — ড্যাশবোর্ড প্যাকেজ সেকশনের বাকি পার্পল ফিক্স (2026-12-29, লাইভ)
- মালিকের স্ক্রিনশট: ড্যাশবোর্ডের প্যাকেজে আগের পার্পল রয়ে গেছে (ট্যাব, সবচেয়ে জনপ্রিয় ট্যাগ, দাম, আইকন, ফেক অর্ডার সারি, CTA)। কারণ: PricingPackages-এর বেস স্টাইল globals.css-এ পার্পল, হোমপেজের লাইম override `.mkt` স্কোপে — ড্যাশবোর্ডে .mkt নেই বলে পার্পল দেখাচ্ছিল
- ফিক্স dashboard.css-এ `.dash-shell` স্কোপে override, হোমপেজ অপরিবর্তিত: নতুন ডিজাইনে সাদা কার্ড/ট্যাব নরম শ্যাডো, কালো দাম, লাইম শুধু সিলেক্ট/জনপ্রিয়/ট্যাগ/হট সারিতে (কালো লেখা); design-old-এ দাম লাইম গ্রেডিয়েন্ট, হালকা লাইম বর্ডার/টিন্ট CTA — পুরনো জায়গায় কালারফুল
- টেস্ট 368/368 সবুজ, build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- Push batch: app/dashboard/dashboard.css tests/phase73.test.mjs CHANGED-FILES.md

## Phase 74 — নতুন সাদা ড্যাশবোর্ড ডিজাইন ডিফল্ট (2026-12-30, লাইভ)
- মালিকের নির্দেশ: ড্যাশবোর্ডের অন্য (নতুন সাদা) version-টা এবার activate করে দেখবেন
- DashboardNav-এ design default `old` → `new`; আগের ডিজাইন (লাইম রঙে পুরনো লেআউট) দেখতে `?design=old`, ফিরতে `?design=new`
- localStorage key `dash-design` → `dash-design-v2`, যাতে পুরনো ডিফল্টের সময় সেভ হয়ে থাকা `old` পছন্দ নতুন ডিফল্টকে আটকে না রাখে; `?design=old/new` পছন্দ নতুন key-তে সেভ থাকে
- বাম সাইডবার দুই ডিজাইনেই ডিফল্ট কালো (dark token #07130a, কনটেন্ট সাদাই থাকে); সেটিংস → মেনু থিম থেকে সাদা বাছা যাবে, পছন্দ অ্যাকাউন্টে সেভ থাকে (modules.dashboard.theme)
- themeVersion 2: সাদা-ডিফল্ট আমলে সেভ হয়ে থাকা পুরনো পছন্দ একবার উপেক্ষা করা হয় যাতে সবার কাছেই কালো ডিফল্ট সত্যিই চালু হয়; এরপর সেটিংসে সাদা/কালো যেটাই বাছা হবে themeVersion 2-সহ সেভ হয়ে সেটাই থাকবে
- CSS/লেআউট অপরিবর্তিত, SQL লাগবে না; final পছন্দের পর হারানো variant মুছে minimize আগের পরিকল্পনামতোই
- Push batch: components/DashboardNav.js lib/dashboard-theme.js app/api/me/[resource]/route.js app/dashboard/settings/page.js lib/i18n.js tests/phase17.test.mjs tests/phase19.test.mjs tests/phase71.test.mjs CHANGED-FILES.md

## Phase 75 — বাকি কাজ সম্পূর্ণ + টেস্ট প্যাকেজ ৳২০ (2026-12-30, লাইভ)
- মালিকের নির্দেশ: পেমেন্ট প্রুফ ছাড়া অডিটের বাকি সব সম্পূর্ণ; একটা প্যাকেজের দাম অল্প (৳২০) করে দিতে হবে যাতে তিনি কিনে পেমেন্ট টেস্ট করতে পারেন
- পাসওয়ার্ড ভুলে গেছেন: লগইনে লিংক → ইমেইলে ৬ সংখ্যার রিসেট কোড (hash, ১০ মিনিট, ৫ চেষ্টা, ৬০ সে. কুলডাউন, modules.passwordReset, SQL নেই) → নতুন পাসওয়ার্ড; অজানা ইমেইলেও একই ok (প্রোবিং বন্ধ)
- Terms/Privacy/Refund পেজ (/terms /privacy /refund) বাংলা ডিফল্ট লেখাসহ; Super Admin → "Terms / Privacy / Refund পেজ" কার্ডে প্রতিটা পেজের শিরোনাম+লেখা এডিট (settings.legalPages, SQL নেই); হোমপেজ ফুটারে লিংক
- WhatsApp সাপোর্ট: হোমপেজে ভাসমান সাপোর্ট বাটন + ফুটার লিংক; নম্বর Super Admin সিস্টেম সেটিংসের supportWhatsApp (ডিফল্ট 01741783703)
- হোমপেজ টাইটেল FunnelBD, themeColor লাইম
- TEMP TEST PRICE: p1-500 প্যাকেজ ৳২০ (lib/packages.js TEMP_TEST_PACKAGE_PRICE=20, হোমপেজ/ড্যাশবোর্ড/পেমেন্ট সব জায়গায়)। টেস্ট শেষে null করলেই ৳২৯৯ ফিরবে। সতর্কতা: ৳২০-তে কেনা প্যাকেজের snapshot-এ ৳২০ থেকে যাবে
- টেস্ট 372/372 সবুজ, build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ: screenshots/phase75-preview.png

## Phase 76 — মালিকের ফোন-চেক ফিক্স + FAQ অ্যাকর্ডিয়ন (2026-12-30, লোকাল প্রিভিউ, push হয়নি)
- হিরো হেডলাইন: দাম কালো পিলে লাইম লেখা + শাইন, "ল্যান্ডিং পেজ বানান" লাইম বক্স, শেষ লাইনে লাইম আন্ডারলাইন — বেশি eye-catching
- মোবাইল হেডার: লোগো/ভাষা/থিম/CTA সব ফিট, CTA মোবাইলে ছোট "শুরু করুন" — আর কাটবে না
- হিরো বাটন ৩টা এক লাইনে: ফ্রি অ্যাকাউন্ট খুলুন + ডিজাইনগুলো দেখুন + নতুন প্যাকেজগুলো দেখুন (কালো বাটন, #pricing)
- "রেডি ডিজাইন" থিম গ্রেডিয়েন্ট রঙে, বাকি লেখা কালো; টেমপ্লেট কার্ডে প্রিভিউ + ইম্পোর্ট দুই বাটন সুন্দর করে
- টেমপ্লেট ছবি: স্ক্রিনশটে নেট ছিল না (লাইভে 200 যাচাই), তবু ছবি এখন স্ট্যাটিক /template-thumbs/*.jpg?v=5 (CDN), পুরনো stored /api/img URL অটো-rewrite, onError fallback, প্রথম ২টা eager
- প্যাকেজ কার্ড hover/touch (:active)-এই কালারফুল (হাইলাইট+লাইম বাটন), শুধু ক্লিকে নয় — হোমপেজ + ড্যাশবোর্ড দুই জায়গাতেই
- FAQ নতুন ডিজাইন: নম্বর-বৃত্ত অ্যাকর্ডিয়ন, খুললে নম্বর লাইম গ্রেডিয়েন্ট + কালো chevron বৃত্ত, নিয়ন লাইম (গোলাপি নয়)
- লগইন/রেজিস্টার ফর্ম থিম রঙে (কালো-সবুজ ব্র্যান্ড প্যানেল, লাইম বাটন কালো লেখা); OTP ইমেইলও লাইম/কালো
- SEO: metadataBase, canonical, keywords, OG ছবি (public/brand/og.png কালো+লাইম), Twitter card, JSON-LD, /sitemap.xml, /robots.txt; নতুন কালো+নিয়ন লাইম ফেভিকন/আইকন (public/brand + icons, logo-data repack, ?v=2 cache-bust), manifest theme কালো
- ওয়ালেট আলাদা: শুধু ব্যালেন্স + রিচার্জ + ডিপোজিট/লেনদেন ইতিহাস, প্যাকেজ নেই। নতুন /dashboard/package: বর্তমান সাবস্ক্রিপশন + সব প্যাকেজ; সব পুরনো wallet#packages লিংক ও প্যাকেজ CTA এখানে যায়
- পুরনো পার্পল sweep: globals বেস + auth + ইমেইল + ড্যাশবোর্ড on_hold + এডিটর ডিফল্ট রঙ — ব্র্যান্ড সারফেসে #7c3aed/#c026d3/#6d28d9 নেই (কাস্টমার টেমপ্লেটের নিজের accent ও কালার-প্যালেটের বেগুনি অপশন অপরিবর্তিত)
- টেস্ট 378/378 সবুজ, build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite, আসল টেমপ্লেট ছবিসহ): screenshots/phase76-desktop.png, phase76-mobile.png
- Push batch (মালিকের OK-র পর): app/globals.css app/dashboard/dashboard.css app/layout.js app/sitemap.js app/robots.js app/dashboard/wallet/page.js app/dashboard/package/page.js app/dashboard/page.js app/dashboard/layout.js app/dashboard/pages/page.js app/dashboard/pages/new/page.js app/super/page.js app/api/me/[resource]/route.js app/dashboard/pages/[id]/edit/page.js components/HomePage.js components/PricingPackages.js components/WalletPackage.js components/DashboardNav.js components/PageDesignCard.js components/RichTextEditor.js lib/home-i18n.js lib/demo-templates.js lib/email-templates.js lib/logo-data.js public/brand/favicon.png public/brand/apple-icon.png public/brand/icon-192.png public/brand/icon.png public/brand/og.png public/icons/icon-192.png public/icons/icon-512.png public/manifest.webmanifest scripts/pack-logo.mjs tests/phase38.test.mjs tests/phase40.test.mjs tests/phase42.test.mjs tests/phase43.test.mjs tests/phase45.test.mjs tests/phase46.test.mjs tests/phase47.test.mjs tests/phase49.test.mjs tests/phase76.test.mjs CHANGED-FILES.md

## Phase 77 — হিরো সংশোধন (2026-12-30, লোকাল প্রিভিউ, push হয়নি)
- মালিকের সংশোধন Phase 76 প্রিভিউতে: ৳২৯৯-এর পেছনে কোনো ব্যাকগ্রাউন্ড নয় (কালো পিল/শাইন/রোটেশন বাদ, দুই মোডেই সাধারণ লেখা); "ল্যান্ডিং পেজ বানান"-এর ব্যাকগ্রাউন্ড অনেক হালকা লাইম টিন্ট (#efffC6→#dcf7a8, ডিপ গ্রেডিয়েন্ট নয়, ডার্কে হালকা স্বচ্ছ লাইম)
- হিরোর ৩ বাটন একই মিনিমাল স্টাইল: সাদা, হালকা বর্ডার, নরম শ্যাডো, কালো লেখা (ডার্কে স্বচ্ছ সাদা-বর্ডার); শুধু hover/touch(:active)/focus-এ ওই বাটনটাই লাইম গ্রেডিয়েন্ট কালারফুল
- টেস্ট 381/381 সবুজ, build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite, স্বাভাবিক + হোভার দুই অবস্থা): screenshots/phase77-hero-desktop.png, phase77-hero-mobile.png
- Push batch (Phase 76-এর সাথে, মালিকের OK-র পর): app/globals.css tests/phase77.test.mjs CHANGED-FILES.md (+ Phase 76 batch)

## Phase 78 — হিরো বাটন প্রিমিয়াম ইফেক্ট (2026-12-30, লোকাল প্রিভিউ, push হয়নি)
- মালিক: বাটন খুবই নরমাল, সাধারণ অথচ gorgeous ইফেক্ট চাই
- ৩ বাটনই মিনিমাল সাদা বেস (সাদা→হালকা লাইম টিন্ট), তার উপর animated নিয়ন-লাইম গ্রেডিয়েন্ট বর্ডার (7s ধীরে রঙ সরে), নরম লেয়ারড শ্যাডো + উপরে হাইলাইট, নিচে হালকা লাইম গ্লো লাইন
- শাইন সুইপ: প্রতি বাটনে পর্যায়ক্রমে আলোর ঝলক সরে যায় (4.8s, ১.৬s করে stagger — একসাথে তিনটায় নয়)
- hover/touch/focus: শুধু ওই বাটনটাই লাইম গ্রেডিয়েন্ট কালারফুল, হালকা উপরে ওঠে (translateY -3px + scale 1.02, spring easing), গ্লো শ্যাডো বাড়ে; press-এ সামান্য চাপে
- ডার্ক মোড: কাচের মতো স্বচ্ছ বেস + লাইম গ্রেডিয়েন্ট বর্ডার, hover একই কালারফুল; reduced-motion-এ সব অ্যানিমেশন বন্ধ
- টেস্ট 384/384 সবুজ (phase68 টেস্টের slice Phase 75 পর্যন্ত সীমাবদ্ধ করা হয়েছে — আগের EOF পর্যন্ত slice পরের ফেজের রঙে ভাঙছিল), build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite, স্বাভাবিক + হোভার): screenshots/phase78-hero-btn-desktop.png, phase78-hero-btn-mobile.png
- Push batch (Phase 76+77-এর সাথে, মালিকের OK-র পর): app/globals.css tests/phase68.test.mjs tests/phase78.test.mjs CHANGED-FILES.md (+ Phase 76 batch)
- Phase 78 লাইভ ফিক্স: হিরো বাটনের লেখার দুই পাশে স্পষ্ট gap — ডেস্কটপ padding 14px 28px, মোবাইল 13px 8px + font 12.5px (আগে মোবাইলে মাত্র 4px ছিল; প্রিভিউ composite-এও কাটা দেখাচ্ছিল)

## Phase 79 — টেমপ্লেট বাটন/FAQ অ্যারো/গ্লসি ফিচার কার্ড + গ্লাস হেডার (2026-12-30, লোকাল প্রিভিউ, push হয়নি)
- মালিকের ফোন-স্ক্রিনশট: টেমপ্লেট কার্ডে শুধু "প্রিভিউ" লেখা থাকবে ("প্রিভিউ দেখুন" নয়), "ইম্পোর্ট করুন" যেমন আছে; দুই বাটনের দুই পাশে মোটেও padding/gap ছিল না (মোবাইলে মাত্র 4px) — সুন্দর করে করতে হবে
- বাটন: ডেস্কটপ padding 10px 24px দুই বাটনেই; মোবাইলে অর্ধেক-প্রস্থ কার্ডে পাশাপাশি দুই বাটনে আসল side padding ধরে না বলে বাটন দুটো full-width উপর-নিচে (padding 11px 24px) — লেখার দুই পাশে স্পষ্ট gap
- FAQ খোলা অবস্থায় দুটো আইকন আসছিল (মাইনাস + অ্যারো, মালিকের mark করা): কারণ পুরনো `.faq details[open] summary::after{content:'−'}` Phase 76-এর `content:none`-এর চেয়ে বেশি specific ছিল। ফিক্স: দুই অবস্থাতেই `content:none;display:none` — শুধু অ্যারো বৃত্ত থাকবে
- ফিচার কার্ড (কুরিয়ার/ফেক অর্ডার/নিজের ডোমেইন ইত্যাদি) গ্লসি প্রিভিউ: ভিতরে সাদা→হালকা লাইম গ্রেডিয়েন্ট, চারপাশে 2px লাইম গ্রেডিয়েন্ট বর্ডার, তির্যক gloss sheen + উপরে হাইলাইট লাইন, নরম layered shadow, hover-এ হালকা lift; ডার্ক মোডে স্বচ্ছ গ্লাস সংস্করণ; reduced-motion-এ অ্যানিমেশন বন্ধ। মালিক প্রিভিউ দেখে বলবেন, তারপর লাইভ
- স্টিকি হেডার গ্লাস (webersayaf.com-এর মতো): উপরে-নিচে padding বাড়ানো (ডেস্কটপ 13→18px, মোবাইল 10→14px), ব্যাকগ্রাউন্ড rgba(255,255,255,.62) + backdrop blur(18px) saturate(160%) — স্ক্রল করা কনটেন্ট হেডারের ভিতর দিয়ে হালকা দেখা যাবে; ডার্কে rgba(0,10,1,.55); blur সাপোর্ট না থাকলে প্রায়-সলিড fallback
- টেস্ট 389/389 সবুজ (phase79 নতুন ৫টা, phase39 আপডেট), build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite, আসল টেমপ্লেট ছবি+কালার): screenshots/phase79-desktop.png, phase79-mobile.png
- Push batch (মালিকের OK-র পর): app/globals.css lib/home-i18n.js tests/phase39.test.mjs tests/phase79.test.mjs CHANGED-FILES.md

## Phase 80 — মোবাইল হ্যামবার্গার মেনু + ফুটার গোল গ্লাস সোশ্যাল + টেমপ্লেট বাটন (2026-12-31, লোকাল প্রিভিউ, push হয়নি)
- মালিক: মোবাইলে "শুরু করুন" বাটনের বদলে মেনু (তিন দাগ) আইকন; মেনু খুললে সবার আগে অ্যাকাউন্ট রেজিস্টার করুন + লগইন, তারপর প্রতিটা সেকশন আলাদা (ফিচার/ডিজাইন দেখুন/প্যাকেজ দেখুন/কীভাবে শুরু করবেন/জিজ্ঞাসা); আগে প্রিভিউ
- হ্যামবার্গার: ≤820px-এ CTA লুকানো, গোল গ্লাস বাটন (44px), খুললে লাইম হয়ে X অ্যানিমেশন; প্যানেল গ্লাস হেডারের নিচে স্লাইড-ডাউন, রেজিস্টার লাইম গ্রেডিয়েন্ট + লগইন সাদা-গ্লাস পাশাপাশি, সেকশন লিংক গ্লাস কার্ডে › সহ; ক্লিকে বন্ধ, Escape-এ বন্ধ, aria-expanded; ডেস্কটপ হেডার অপরিবর্তিত; ডার্ক মোড সংস্করণ আছে
- ফুটার সোশ্যাল: মালিকের দেওয়া কোডের ইফেক্ট — গ্লাস svgContainer (blur + সাদা বর্ডার), পেছনে গ্রেডিয়েন্ট hover-এ 35° ঘোরে — তবে চারকোণা নয়, গোল (border-radius:50%); Facebook নীল গ্রেডিয়েন্ট → facebook.com/funnelbdofficial, WhatsApp সবুজ → সাপোর্ট নম্বর (Super Admin), Instagram গ্রেডিয়েন্ট → আপাতত # (লিংক পেলে বসবে)
- টেমপ্লেট বাটন আরেকটু সুন্দর: প্রিভিউ সাদা গ্লসি + লাইম গ্রেডিয়েন্ট বর্ডার + চোখের আইকন, ইম্পোর্ট লাইম গ্রেডিয়েন্ট + ডাউনলোড আইকন + শাইন সুইপ; hover/touch-এ lift (Phase 79-এর padding/stacked মোবাইল অপরিবর্তিত)
- টেস্ট 393/393 সবুজ, build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite): screenshots/phase80-mobile.png, phase80-desktop.png
- Push batch (মালিকের OK-র পর, Phase 79সহ একসাথে): components/HomePage.js app/globals.css lib/home-i18n.js tests/phase39.test.mjs tests/phase79.test.mjs tests/phase80.test.mjs CHANGED-FILES.md

## Phase 81 — ফিচার কার্ড ধূসর-কাচ গ্লসি (2026-12-31, লোকাল প্রিভিউ, push হয়নি)
- মালিকের দেওয়া HTML/CSS ধারণা (হুবহু নয়, নিজের মতো): কার্ড rgba(217,217,217,.58) ধূসর কাচ + backdrop blur(6px) saturate, 1px সাদা বর্ডার, 17px radius, 12/17/51 নরম গভীর শ্যাডো, padding 28/30
- কাচ বোঝা যাওয়ার জন্য শুধু কার্ড-গ্রিডের পেছনে হালকা লাইম radial আভা (#f8fbf3 ভিত্তি) — পুরো সেকশন/উপরের শো-রো অপরিবর্তিত
- হোভার: scale(1.05) + থিম লাইম বর্ডার (var(--lime), কালো বর্ডার নয় — মালিকের স্পষ্ট সংশোধন) + লাইম গ্লো; চাপে scale(.95) rotate(1.7deg); মোবাইলে হালকা scale(1.02)/(.97) যাতে স্ক্রিনের বাইরে না যায়
- ডার্ক মোডে হালকা ধূসর কাচ + সাদা-স্বচ্ছ বর্ডার, হোভারে একই লাইম; blur সাপোর্ট না থাকলে প্রায়-সলিড fallback; reduced-motion-এ transform বন্ধ
- Phase 79-এর সাদা-গ্লসি 2px গ্রেডিয়েন্ট বর্ডার সংস্করণ এই ধূসর-কাচ দিয়ে supersede (আগের CSS ফাইলে আছে, Phase 81 override শেষে)
- টেস্ট 397/397 সবুজ, build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite, স্বাভাবিক + হোভার): screenshots/phase81-desktop.png, phase81-mobile.png
- Push batch (মালিকের OK-র পর, Phase 79+80সহ একসাথে): app/globals.css tests/phase81.test.mjs CHANGED-FILES.md (+ Phase 79/80 batch)

## Phase 79+80 লাইভ, গ্লসি ফিচার কার্ড বাদ (2026-12-31)
- মালিক: গ্লসি ইফেক্ট বেশি/কালো-কালো লাগছে, আপাতত বাদ — Phase 81 ধূসর-কাচ ও Phase 79 সাদা-গ্লসি ফিচার কার্ড দুটোই সরানো, আগের সাধারণ ফিচার কার্ডই থাকলো; বাকি সব লাইভ
- লাইভ: টেমপ্লেট "প্রিভিউ"/"ইম্পোর্ট করুন" বাটন padding+সুন্দর ডিজাইন, FAQ শুধু অ্যারো, গ্লাস স্টিকি হেডার, মোবাইল হ্যামবার্গার মেনু, ফুটার গোল গ্লাস সোশ্যাল (Facebook/WhatsApp/Instagram)
- টেস্ট 393/393 সবুজ, build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- Push batch: components/HomePage.js app/globals.css lib/home-i18n.js tests/phase39.test.mjs tests/phase79.test.mjs tests/phase80.test.mjs CHANGED-FILES.md

## Phase 82 — ফুটার মোবাইল কলাম + সোশ্যাল হোভার কপি (2026-12-31, লোকাল প্রিভিউ, push হয়নি)
- মালিকের ফোন-স্ক্রিনশট: মোবাইলে প্রোডাক্ট কলাম ব্র্যান্ডের পাশে ছিল, অ্যাকাউন্ট নিচে পুরো জায়গা — এখন ব্র্যান্ড সেকশন উপরে পুরো জায়গা (grid-column:1/-1), তার নিচে প্রোডাক্ট ও অ্যাকাউন্ট পাশাপাশি দুই কলামে
- সোশ্যাল হোভার: মালিকের কোড আবার পড়ে আসল কারণ — আগের rotate(35deg) কেন্দ্র থেকে ঘুরছিল বলে গোল আইকনে কিছুই দেখা যাচ্ছিল না; কোডে transform-origin:bottom, তাই এখন origin 50% 100% — হোভার/টাচে পেছনের গ্রেডিয়েন্ট কপি ঘুরে পাশে বেরিয়ে আসে (overflow:visible), গ্লাসে rgba(156,156,156,.466) + blur(4px) কোডের মতোই; গোলই থাকলো
- গ্লাস এখন পুরো 52px (কোডের svgContainer-এর মতো), আগের lift বাদ
- টেস্ট 395/395 সবুজ, build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ: screenshots/phase82-footer.png (composite) + ইন্টার‌্যাক্টিভ ~/workspace/your_files/funnelbd-footer-social-preview.html (খুলে হোভার/টাচ)
- Push batch (মালিকের OK-র পর): app/globals.css tests/phase82.test.mjs CHANGED-FILES.md

## Phase 83 — সোশ্যাল reflect উপরে + ৮০% গ্লাস মেনু ড্রয়ার (2026-12-31, লোকাল প্রিভিউ, push হয়নি)
- মালিক: আগের (Phase 80) উপরের দিকে reflect-টাই সুন্দর, সামান্য আরেকটু বেশি — Phase 82-এর ডানদিকে swing বাতিল; এখন hover/touch-এ গ্রেডিয়েন্ট কপি translateY(-8px) rotate(16deg) scale(1.05), গ্লাস translateY(-4px) scale(1.04)। ফুটার কলাম (ব্র্যান্ড পুরো জায়গা, প্রোডাক্ট|অ্যাকাউন্ট পাশাপাশি) Phase 82 অনুযায়ীই থাকলো
- মোবাইল মেনু এখন ড্রয়ার: প্রস্থ 80vw (সর্বোচ্চ 340px), উচ্চতা পুরো 100dvh, ব্যাকগ্রাউন্ড হেডারের মতো কাচ (rgba(255,255,255,.66) + blur 20px saturate 165%, ডার্কে কালো-সবুজ কাচ), ডানদিক থেকে স্লাইড; বাইরে টাচ করলে বন্ধ (scrim), ভিতরে লোগো + × বন্ধ বাটন, রেজিস্টার+লগইন পাশাপাশি (মালিকের সংশোধন: লেখা "রেজিস্টার করুন"/"লগইন করুন", উপর-নিচ নয়)
- আটকে-আটকে খোলা (lag) ফিক্স: `hidden` toggle সরানো (ওটাই transition মেরে দিচ্ছিল), ড্রয়ার হেডারের বাইরে (হেডারের backdrop-filter fixed child-কে আটকে রাখতো), প্রতি-কার্ড backdrop blur বাদ (শুধু ড্রয়ারে blur), transform-only অ্যানিমেশন + will-change; খোলা অবস্থায় পেছনের স্ক্রল বন্ধ
- হ্যামবার্গার আইকন সামান্য ছোট: 44px→38px, দাগ 20px→17px, উপরে-নিচে হালকা margin
- মেনু আইটেম সুন্দর: প্রতিটায় লাইম আইকন চিপ (SVG) + লেবেল + ›, গ্লাস কার্ড
- টেস্ট 400/400 সবুজ (phase83 নতুন ৫টা; phase80/82 টেস্ট slice সীমাবদ্ধ), build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ: screenshots/phase83-menu.png (composite) + ইন্টার‌্যাক্টিভ ~/workspace/your_files/funnelbd-menu-preview.html (খুলে মেনু/আইকনে টাচ)
- Push batch (মালিকের OK-র পর, Phase 82সহ একসাথে): components/HomePage.js app/globals.css lib/home-i18n.js tests/phase80.test.mjs tests/phase82.test.mjs tests/phase83.test.mjs CHANGED-FILES.md

## Phase 84 — ফুটার ট্যাগলাইন এক লাইনে (2026-12-31, লাইভ)
- মালিক: "Crafting Your Sales Funnel" লেখাটা দুই লাইনে চলে এসেছে, এক লাইনে আনতে হবে, তারপর লাইভ
- `.mkt-logo small{white-space:nowrap}` — ট্যাগলাইন আর দুই লাইনে ভাঙবে না
- ≤430px-এ হেডারের ট্যাগলাইন জায়গার জন্য লুকানোই থাকলো, কিন্তু ফুটারে পুরো জায়গা আছে বলে ফুটারের ট্যাগলাইন মোবাইলেও দেখা যাবে এক লাইনে (11px, nowrap)
- Push batch (Phase 82+83সহ একসাথে): components/HomePage.js app/globals.css lib/home-i18n.js tests/phase80.test.mjs tests/phase82.test.mjs tests/phase83.test.mjs tests/phase84.test.mjs CHANGED-FILES.md

## Phase 85 — পেমেন্ট পপআপ সরল + Transaction Not Found নোট (2027-01-02, লোকাল, push হয়নি)
- মালিকের আসল ৳২০ টেস্ট পেমেন্টে PipraPay "Transaction Not Found" — কারণ SMS সিঙ্কে আটকে থাকার সম্ভাবনা (2026-12-25 প্যানেলে Last Sync ফাঁকা ছিল); প্যানেল/ফোন যাচাই বাকি, কোডে বদল নয়
- পপআপ: ম্যানুয়াল বিকাশ/নগদ/রকেট কার্ড+নির্দেশনা+নম্বর কপি সরানো (গেটওয়ে পেজে আবার বাছতে হতো); এখন প্যাকেজ + পরিমাণ + "পেমেন্ট পেজে যান — ৳X" বাটন
- নোট ব্যাচ: CORRECTIONS-NOTES.md 2027-01-02; লাইভ শুধু মালিক সব বললে একসাথে
- Push batch (মালিকের OK-র পর): components/MfsPay.js tests/phase47.test.mjs tests/phase85.test.mjs CHANGED-FILES.md CORRECTIONS-NOTES.md

## Phase 87 — প্যাকেজ সেকশন মালিকের কোড অনুযায়ী (2027-01-02, লোকাল প্রিভিউ, push হয়নি)
- মালিকের HTML কোড ফলো করে, থিম লাইম (পার্পল নয়): নাম/অর্ডার মাঝখানে, হালকা লাইম (#edfdc9) দামের বক্সে দাম+অর্ডারপ্রতি, লিস্টে ডিভাইডার + নরম টিক বৃত্ত, জনপ্রিয় কার্ডে 2px লাইম বর্ডার + গ্রেডিয়েন্ট ব্যাজ (কালো লেখা), বাটন আউটলাইন → hover/touch-এ লাইম গ্রেডিয়েন্ট; হোমপেজ (light/dark) + ড্যাশবোর্ড দুই ডিজাইনেই
- মালিকের সংশোধন: কার্ডে কোনো shadow নয়, শুধু হালকা বর্ডার (#e6e9e3)
- অর্ডার হেডিং থেকে "/ মাসে" বাদ (কোডের মতো শুধু "৫০০ অর্ডার"), শেষ লাইন "মাসে ৫০০ অর্ডার"; ট্যাব/ডেটা/ক্লিক-সিলেক্ট আগের মতোই dynamic
- পেমেন্ট গেটওয়ে পরে (মালিক: একদম লাস্টে), এই ফেজে ছোঁয়া হয়নি
- টেস্ট 409/409 সবুজ, build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite): screenshots/phase87-desktop.png, phase87-mobile.png
- Push batch (মালিকের OK-র পর): components/PricingPackages.js app/globals.css app/dashboard/dashboard.css tests/phase87.test.mjs CHANGED-FILES.md

## Phase 88 — package tick icons colorful (2027-01-02, local, NOT live)
- টিক আইকন: থিম লাইম গ্রেডিয়েন্ট (#c6ff3d→#62c400) গোল ব্যাকগ্রাউন্ড, সাদা টিক — হোমপেজ light/dark + ড্যাশবোর্ড
- টেস্ট 410/410 সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite): screenshots/phase88-desktop.png, phase88-mobile.png

## Phase 89 — হিরো মালিকের কোড অনুযায়ী (2027-01-02, লোকাল প্রিভিউ, push হয়নি)
- মালিকের HTML কোড ফলো করে: গ্রিড ব্যাকগ্রাউন্ড (56px), লাইম blob (blur, drift), রিং + ড্যাশড বৃত্ত (spin), ভাসমান আকৃতি, ড্যাশড পাথ অ্যানিমেশন
- ট্যাগ পিল pulse ডটসহ; টাইটেল "মাত্র ৳২৯৯-এ Landing পেজ বানান, ডোমেইন-হোস্টিংয়ের খরচ ছাড়াই" — Landing italic Instrument Serif সবুজ, "খরচ ছাড়াই" লাইম mark + হাতে-আঁকা আন্ডারলাইন draw অ্যানিমেশন; দাম dynamic (Super Admin)
- ২ বাটন: ফ্রি রেজিস্ট্রেশন করুন (লাইম গ্রেডিয়েন্ট + শাইন সুইপ) / প্যাকেজগুলো দেখুন (সাদা, লাইম বর্ডার); hover-এ lift; টিক লিস্ট লাইম বৃত্তে ✓
- অ্যানিমেটেড ড্যাশবোর্ড মক ডেস্কটপে পাশে, মোবাইলে নিচে (মালিকের ফলো-আপ); ডেস্কটপে কপি বামে, মোবাইলে মাঝখানে, বাটন মোবাইলে full-width উপর-নিচে, স্ক্রিনের বাইরে যাবে না
- লাইট + ডার্ক (ডার্কে mark লাইম লেখা, ব্যাকগ্রাউন্ড ছাড়া); reduced-motion-এ অ্যানিমেশন বন্ধ
- টেস্ট 411/411 সবুজ, build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ (composite, ডেস্কটপে নিচে ডার্ক ব্যান্ড): screenshots/phase89-desktop.png, phase89-mobile.png
- Push batch (মালিকের OK-র পর): components/HomePage.js app/globals.css app/layout.js lib/home-i18n.js tests/phase86.test.mjs tests/phase89.test.mjs CHANGED-FILES.md

## Phase 85–89 লাইভ (2027-01-02)
- মালিক: পেমেন্ট গেটওয়ে বাদে সব কারেকশন লাইভ। পপআপে MFS বাছাই hide (ডিজাইন), গেটওয়ে ব্যাকএন্ড/SMS ছোঁয়া হয়নি
- লাইভ: হিরো নতুন ডিজাইন+২ বাটন, প্যাকেজ নতুন ডিজাইন+রঙিন টিক, ড্যাশবোর্ড মোবাইল overflow guard, মেয়াদ বক্স শুধু কেনার পর, পপআপ সরল
- টেস্ট 411/411, build সবুজ, store.json অপরিবর্তিত

## Phase 90 — মেনু ড্রয়ার ফুল হাইট + মসৃণ আইটেম (2027-01-02, লোকাল প্রিভিউ, push হয়নি)
- মালিকের স্ক্রিনশট: ড্রয়ার অর্ধেকের মতো উচ্চতায় থামছিল; width ঠিক আছে, height full চাই, ভিতরের পয়েন্টগুলো আরেকটু সুন্দর/smooth + প্রিভিউ
- কারণ: Phase 80-র dropdown নিয়ম `.mkt-mobile-menu.open{max-height:520px}` Phase 83 ড্রয়ারের `max-height:none`-কে specificity-তে হারিয়ে open ড্রয়ার 520px-এ আটকে রাখছিল
- ফিক্স: `.mkt-mobile-menu{top:0;bottom:0;height:100dvh;max-height:none}` + `.open{max-height:none;height:100dvh}`; width আগের মতোই 80vw (max 340px)
- আইটেম: নরম গ্রেডিয়েন্ট কার্ড (radius 18px), লেবেল কালচে সবুজ-কালো (আগে সব সবুজ), হালকা বর্ডার/শ্যাডো, hover-এ lift + আইকন বড়, চাপে scale, chevron হালকা রঙে সরে; ড্রয়ার খুললে আইটেমগুলো stagger হয়ে ঢোকে; ডার্ক মোড + reduced-motion
- টেস্ট 413/413 সবুজ, build সবুজ, store.json md5 অপরিবর্তিত, SQL লাগবে না
- প্রিভিউ: ইন্টার‌্যাক্টিভ ~/workspace/your_files/funnelbd-menu-preview.html (আপডেট), screenshots/phase90-menu.png (composite)
- Push batch (মালিকের OK-র পর): app/globals.css tests/phase90.test.mjs CHANGED-FILES.md

## Phase 90+91 লাইভ (2027-01-02)
- মেনু ড্রয়ার ফুল হাইট + মসৃণ আইটেম লাইভ
- প্যাকেজ বাটন এক ক্লিকেই কাজ (কার্ড সিলেক্ট আলাদা, CTA stopPropagation)
- হোমপেজ প্যাকেজ → নতুন /checkout পেজ: অ্যাকাউন্ট তথ্য ডিফল্ট, প্যাকেজ ড্রপডাউন (⌄) বদলানো যায়, অর্ডার সারাংশ+সর্বমোট, অর্ডার করুন → পেমেন্ট পেজ → ড্যাশবোর্ড; লগইন না থাকলে রেজিস্টার → চেকআউটে ফেরত
- ড্যাশবোর্ড "আপনার প্যাকেজ" → /packages ফুল-স্ক্রিন পেজ, বাম সাইডবার নেই
- টেস্ট 416/416, build সবুজ, store.json অপরিবর্তিত
- প্রিভিউ: screenshots/phase91-checkout-desktop.png, phase91-checkout-mobile.png, phase91-packages-full.png

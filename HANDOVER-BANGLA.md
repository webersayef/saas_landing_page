# FunnelBD SaaS — অন্য কম্পিউটার/অ্যাকাউন্টে বসানোর গাইড

আগের Next.js ল্যান্ডিং পেজের মতোই এখানেও মূলত **দুইটা জিনিস**:
১. এই কোডের zip (সব কোড একসাথে)
২. `supabase-saas-setup.sql` — একটাই SQL ফাইল

এর বাইরে শুধু সেটিংস (কোড নয়): কিছু গোপন চাবি বসানো + ডোমেইন যুক্ত করা।

## ধাপে ধাপে

### ধাপ ১ — Supabase (ডাটাবেস)
1. supabase.com-এ নতুন প্রজেক্ট বানাও
2. SQL Editor-এ গিয়ে `supabase-saas-setup.sql` ফাইলের পুরো লেখা পেস্ট করে Run দাও (একবারেই সব টেবিল তৈরি)
3. Storage-এ `saas-media` নামে একটা public bucket বানাও (ছবি আপলোডের জন্য)
4. Project Settings → API থেকে দুটো জিনিস নোট করো: Project URL আর service_role key

### ধাপ ২ — GitHub (কোড রাখা)
1. নতুন GitHub অ্যাকাউন্টে একটা repo বানাও
2. এই zip-এর সব ফাইল সেখানে upload করো

### ধাপ ৩ — Vercel (সাইট চালানো)
1. vercel.com-এ GitHub repo-টা Import করো
2. Environment Variables-এ এগুলো বসাও:
   - `SESSION_SECRET` — যেকোনো লম্বা গোপন লেখা (নিজে বানাও)
   - `SUPER_ADMIN_PASSWORD` — সুপার অ্যাডমিনের পাসওয়ার্ড (নিজে ঠিক করো)
   - `CRON_SECRET` — যেকোনো গোপন লেখা
   - `SUPABASE_URL` — ধাপ ১ থেকে পাওয়া URL
   - `SUPABASE_SERVICE_ROLE_KEY` — ধাপ ১ থেকে পাওয়া key
   - `NEXT_PUBLIC_ROOT_DOMAIN` — তোমার ডোমেইন (যেমন funnelbd.com)
3. Deploy দাও

### ধাপ ৪ — ডোমেইন
Vercel প্রজেক্টে ডোমেইন যোগ করো: মূল ডোমেইন, www, আর `*.তোমার-ডোমেইন` (সাবডোমেইনের জন্য)। তারপর ডোমেইনের nameserver Vercel-এর দিকে ঘুরিয়ে দাও।

### ঐচ্ছিক (পরে)
- Google লগইন: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_URL`
- ইমেইল OTP: `RESEND_API_KEY`, `RESEND_FROM`, তারপর `REQUIRE_EMAIL_VERIFICATION=true`
- কাস্টম ডোমেইন অটো-যুক্ত: `VERCEL_API_TOKEN`

## মনে রাখো
- কোড বদলাতে চাইলে GitHub-এ বদলালেই Vercel নিজে থেকে নতুন করে deploy করে দেবে
- ডাটা (ইউজার/অর্ডার) থাকে Supabase-এ — কোড সরালেও ডাটা সেখানেই থাকে; নতুন Supabase নিলে ডাটা নতুন করে শুরু হবে
- সুপার অ্যাডমিন: `তোমার-ডোমেইন/super`

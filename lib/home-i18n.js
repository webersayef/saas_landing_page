// Phase 57 — homepage copy, Bangla (default) + full English.
// Pure data module (no React) so tests can verify both languages
// carry exactly the same keys.
export const HOME_COPY = {
  bn: {
    nav: { features: 'ফিচার', templates: 'ডিজাইন', pricing: 'প্যাকেজ', faq: 'জিজ্ঞাসা', login: 'লগইন', cta: 'ফ্রি শুরু করুন', menu: 'মেনু', close: 'মেনু বন্ধ করুন', register: 'রেজিস্টার করুন', loginMenu: 'লগইন করুন', designs: 'ডিজাইন দেখুন', packages: 'প্যাকেজ দেখুন', how: 'কীভাবে শুরু করবেন' },
    hero: {
      pill: 'সুপার ফাস্ট ল্যান্ডিং পেজ',
      h1a: 'মাত্র', h1b: 'টাকাতেই', h1grad: 'ল্যান্ডিং পেজ বানান', h1c: '— ডোমেইন-হোস্টিংয়ের খরচ ছাড়াই',
      sub: 'রেডি ডিজাইন বেছে প্রোডাক্ট বসালেই পেজ লাইভ। অর্ডার, পিক্সেল, কুরিয়ার — সব এক ড্যাশবোর্ড থেকে, আলাদা আলাদা জায়গায় দৌড়াতে হবে না।',
      cta1: 'ফ্রি অ্যাকাউন্ট খুলুন', cta2: 'ডিজাইনগুলো দেখুন', cta3: 'প্যাকেজগুলো দেখুন',
      trust: ['হোস্টিং লাগবে না', 'কোডিং জানতে হবে না', 'ফোন থেকেই চালানো যায়'],
      chips: [['নতুন অর্ডার', '৳১,২৫০ · ঢাকা'], ['Purchase ইভেন্ট', 'Pixel + CAPI ✓'], ['কুরিয়ারে পাঠানো হয়েছে', 'Steadfast']],
    },
    marquee: ['রেডি ল্যান্ডিং পেজ ডিজাইন', 'ক্লিক করে এডিট', 'অর্ডার ম্যানেজমেন্ট', 'Facebook Pixel + CAPI', 'TikTok Pixel', 'কুরিয়ার ইন্টিগ্রেশন', 'Incomplete অর্ডার রিকভারি', 'ফেক অর্ডার ব্লক', 'কাস্টম ডোমেইন', 'সুপার ফাস্ট লোডিং'],
    shows: [
      { kicker: 'পেজ এডিটর', h2: 'যেটা বদলাতে চান, সেটার উপর ক্লিক করুন', p: 'লেখা, ছবি, দাম, কালার — পেজের উপর ক্লিক করলেই পাশে এডিটের অপশন আসবে। Elementor-এর মতো সহজ, কিন্তু ঝামেলা অনেক কম। পুরো পেজের কালার থিম এক ক্লিকে বদলে ফেলা যায়।', ticks: ['রেডি ডিজাইন ইম্পোর্ট করে নিজের মতো সাজান', 'সেকশন যোগ, মুছা, উপরে-নিচে সরানো — সব ড্র্যাগ করে', 'মোবাইলে কেমন দেখাবে, এডিটরেই দেখে নিন'] },
      { kicker: 'চেকআউট + অর্ডার', h2: 'কাস্টমার অর্ডার করলেই সরাসরি আপনার ড্যাশবোর্ডে', p: 'ক্যাশ অন ডেলিভারির জন্য সাজানো চেকআউট — পণ্য বেছে নেওয়া, ডেলিভারি চার্জ, সব পরিষ্কার। অর্ডার এলেই ড্যাশবোর্ডে দেখবেন, কনফার্ম করে এক ক্লিকে কুরিয়ারে পাঠিয়ে দেবেন।', ticks: ['ঢাকার ভিতরে/বাইরে আলাদা ডেলিভারি চার্জ', 'ভ্যারিয়েশন (সাইজ, কালার) সিলেক্ট করার সুবিধা', 'অর্ডারের স্ট্যাটাস ধাপে ধাপে ট্র্যাক করা যায়'] },
      { kicker: 'রিকভারি + ট্র্যাকিং', h2: 'অর্ধেক অর্ডার রেখে চলে গেলেও কাস্টমার হারাবেন না', p: 'কেউ নাম-নম্বর লিখে অর্ডার শেষ না করলে সেই তথ্য ধরা থাকে। WhatsApp-এ মেসেজ করে সেলটা ফিরিয়ে আনুন। আর পিক্সেল ইভেন্ট ব্রাউজার + সার্ভার দুই দিক থেকেই যায়, তাই অ্যাডের হিসাব মেলে।', ticks: ['Incomplete অর্ডারের নাম, নম্বর, ঠিকানা সেভ থাকে', 'Facebook Pixel + CAPI, TikTok Pixel সেটআপ সহজ', 'কনফার্ম হলেই Purchase ইভেন্ট পাঠানোর অপশন'] },
    ],
    smallFeatures: [
      ['কুরিয়ার এক ক্লিকে', 'Steadfast, Pathao, RedX — অর্ডার কনফার্ম হলেই কুরিয়ারে পাঠিয়ে দিন ড্যাশবোর্ড থেকেই।'],
      ['ফেক অর্ডার আটকানো', 'ভুল নম্বর, বারবার অর্ডার — সিস্টেম আগেই ধরে ফেলে, আপনার ডেলিভারি চার্জ বাঁচে।'],
      ['নিজের ডোমেইন', 'নিজের ডোমেইন কানেক্ট করুন, না থাকলে ফ্রি সাবডোমেইন তো আছেই।'],
      ['সুপার ফাস্ট পেজ', 'পেজ খুলতে দেরি হলে কাস্টমার চলে যায়। আমাদের পেজ সার্ভার থেকেই রেডি হয়ে আসে — লোডিং ঘোরে না।'],
      ['ওয়ালেট সাবস্ক্রিপশন', 'আগাম টাকা জমা রাখুন, প্রতি মাসে নিজে থেকে কেটে মেয়াদ বাড়বে। বারবার পেমেন্টের ঝামেলা নেই।'],
      ['ফোন থেকেই সব', 'অর্ডার দেখা, কনফার্ম করা, কুরিয়ারে পাঠানো — মোবাইল থেকেই পুরো ব্যবসা চালান।'],
    ],
    templates: { h2a: 'রেডি ডিজাইন', h2b: '— পছন্দ করে ইম্পোর্ট করুন', h2: 'রেডি ডিজাইন — পছন্দ করে ইম্পোর্ট করুন', lead: 'প্রতিটা ডিজাইনের পুরো পেজটা প্রিভিউতে দেখে পছন্দ করুন, তারপর নিজের প্রোডাক্ট বসিয়ে ইম্পোর্ট করুন।', preview: 'প্রিভিউ', design: 'ডিজাইন' },
    how: { h2: 'শুরু করতে তিনটা ধাপই যথেষ্ট', steps: [['১', 'অ্যাকাউন্ট খুলুন', 'নাম আর ইমেইল দিলেই ড্যাশবোর্ড তৈরি। কার্ড বা হোস্টিং কিছুই লাগবে না।'], ['২', 'ডিজাইন বেছে পেজ সাজান', 'প্রোডাক্টের ছবি, দাম আর লেখা বসান। পিক্সেল আর কুরিয়ার সেট করে Publish করুন।'], ['৩', 'অর্ডার নেওয়া শুরু', 'পেজের লিংকে অ্যাড চালান বা শেয়ার করুন — অর্ডার আসবে সরাসরি ড্যাশবোর্ডে।']] },
    pricing: { h2: 'আপনার ব্যবসার মাপে প্যাকেজ বেছে নিন', lead: 'কয়টা পেজ লাগবে সেটা বেছে নিন, তারপর মাসে কত অর্ডার — লিমিট সব পেজ মিলিয়ে একসাথে হিসাব হবে। লুকানো চার্জ নেই, অ্যাডের খরচের উপরও কোনো কাটতি নেই।', note: 'প্যাকেজ বেছে অ্যাকাউন্ট খুলে বিকাশ/নগদ/রকেটে পেমেন্ট করুন — অটো যাচাই হয়ে প্যাকেজ চালু হয়ে যাবে। মেয়াদ শেষে ৫ দিন গ্রেস পিরিয়ডও আছে, অ্যাড চলা পেজ হুট করে বন্ধ হবে না।' },
    faqH2: 'সাধারণ জিজ্ঞাসা',
    faqs: [
      ['আমার কি আলাদা হোস্টিং কিনতে হবে?', 'না। পেজ আমাদের সার্ভারেই চলে — হোস্টিং, সার্ভার বা টেকনিক্যাল সেটআপের ঝামেলা আপনার নেই। আপনি পেজ বানাবেন, অর্ডার নেবেন, বাকিটা আমাদের দায়িত্ব।'],
      ['নিজের ডোমেইন ব্যবহার করা যাবে?', 'যাবে। নিজের কাস্টম ডোমেইন কানেক্ট করতে পারবেন। ডোমেইন না থাকলে ফ্রি সাবডোমেইন দিয়েই শুরু করা যায় — যেমন apnarshop.funnelbd.com।'],
      ['পেমেন্ট কীভাবে করব?', 'বিকাশ, নগদ বা রকেটে অটো পেমেন্টে। পছন্দের প্যাকেজ বেছে পেমেন্ট বাটনে ক্লিক করে টাকা পাঠালেই সিস্টেম নিজে থেকে যাচাই করে প্যাকেজ চালু করে দেবে — TrxID জমা দেওয়া বা অনুমোদনের অপেক্ষা করতে হবে না। চাইলে ওয়ালেটে আগাম টাকা জমা রেখেও প্রতি মাসে নিজে থেকে মেয়াদ বাড়াতে পারবেন।'],
      ['টাকা না দিলে কি পেজ বন্ধ হয়ে যাবে?', 'মেয়াদ শেষ হলে আগে সতর্কবার্তা পাবেন, তারপর ৫ দিন গ্রেস পিরিয়ডে পেজ চালুই থাকবে। এরপরও রিচার্জ না হলে পেজ সাময়িক বন্ধ হবে — কিন্তু ডেটা মুছবে না, রিচার্জ করলেই সব আগের মতো চালু হয়ে যাবে। অ্যাড চলা অবস্থায় হুট করে পেজ বন্ধ হওয়ার ভয় নেই।'],
      ['আমি টেকনিক্যাল কিছু বুঝি না, পারব তো?', 'পারবেন। টেমপ্লেট বেছে ছবি আর দাম বসালেই পেজ তৈরি। লেখা বদলাতে চাইলে পেজের উপর ক্লিক করলেই এডিট করা যায় — কোডিং জানার দরকার নেই। আটকে গেলে সাপোর্ট তো আছেই।'],
      ['সাপোর্ট পাব কীভাবে?', 'যেকোনো সমস্যায় SHERA IT-এর সাপোর্টে মেসেজ করুন — সেটআপ থেকে পেজ চালানো পর্যন্ত পাশে আছি।'],
    ],
    final: { h2: 'আজই প্রথম পেজটা বানিয়ে ফেলুন', p: 'অ্যাকাউন্ট খুলতে এক মিনিট, পেজ সাজাতে আরেকটু। হোস্টিংয়ের ঝামেলা আমাদের, সেলস আপনার।', cta: 'ফ্রি অ্যাকাউন্ট খুলুন', chips: ['নতুন অর্ডার এসেছে', 'Pixel · Purchase', 'কুরিয়ারে পাঠানো হয়েছে', 'পেজ লাইভ'] },
    footer: { about: 'বাংলাদেশের অনলাইন বিক্রেতাদের জন্য ল্যান্ডিং পেজ, অর্ডার আর কুরিয়ার — এক ড্যাশবোর্ডে।', product: 'প্রোডাক্ট', account: 'অ্যাকাউন্ট', free: 'ফ্রি অ্যাকাউন্ট', bottom: 'ল্যান্ডিং পেজ • অর্ডার ম্যানেজমেন্ট • পিক্সেল ও কুরিয়ার' },
    demo: {
      editSection: 'সেকশন এডিট', headline: 'হেডলাইন', price: 'দাম', product: 'খাঁটি মধু — সরাসরি খামার থেকে', sub: 'কোনো চিনি মেশানো নেই, ল্যাব টেস্ট করা', buy: 'অর্ডার করুন', p1: '৳৮৫০', p2: '৳৬৯০',
      band: 'অর্ডার করতে নিচের ফর্মটি পূরণ করুন', name: 'রহিম উদ্দিন', addr: 'মিরপুর ১০, ঢাকা', total: 'অর্ডার করুন — ৳৭৫০', today: 'আজকের অর্ডার',
      cust1: 'রহিম উদ্দিন', cust1sub: 'মিরপুর, ঢাকা · ৳৭৫০', isNew: 'নতুন', cust2: 'ফাতেমা বেগম', cust2sub: 'চট্টগ্রাম · ৳১,২৫০', courier: 'কুরিয়ারে',
      steps: ['কনফার্ম', 'কুরিয়ার', 'ডেলিভারি'], customer: 'কাস্টমার', msgIn: 'আপু, অর্ডারটা কি কনফার্ম হয়েছে?',
      msgOut: 'জি, আপনার অর্ডারটি কনফার্ম হয়েছে। ২-৩ দিনে পেয়ে যাবেন ইনশাআল্লাহ।', tag: 'Incomplete অর্ডার থেকে ফিরে এসেছে ✓',
      pixel: 'Pixel ইভেন্ট', pixelNote: 'সার্ভার থেকেও যায় (CAPI) — অ্যাডের রেজাল্ট ঠিকমতো মাপা যায়',
    },
  },
  en: {
    nav: { features: 'Features', templates: 'Designs', pricing: 'Packages', faq: 'FAQ', login: 'Log in', cta: 'Start free', menu: 'Menu', close: 'Close menu', register: 'Register', loginMenu: 'Log in', designs: 'See designs', packages: 'See packages', how: 'How to start' },
    hero: {
      pill: 'Super fast landing pages',
      h1a: 'Build a', h1b: 'for just', h1grad: 'landing page', h1c: '— with no domain or hosting cost',
      sub: 'Pick a ready design, add your product, and your page is live. Orders, pixels and couriers — all from one dashboard, no running around.',
      cta1: 'Create a free account', cta2: 'See the designs', cta3: 'See packages',
      trust: ['No hosting needed', 'No coding needed', 'Run it from your phone'],
      chips: [['New order', '৳1,250 · Dhaka'], ['Purchase event', 'Pixel + CAPI ✓'], ['Sent to courier', 'Steadfast']],
    },
    marquee: ['Ready landing page designs', 'Click to edit', 'Order management', 'Facebook Pixel + CAPI', 'TikTok Pixel', 'Courier integration', 'Incomplete order recovery', 'Fake order blocking', 'Custom domain', 'Super fast loading'],
    shows: [
      { kicker: 'Page editor', h2: 'Click the thing you want to change', p: 'Text, photos, prices, colours — click anything on the page and its edit options appear beside it. As easy as Elementor, with far less hassle. Recolour the whole page theme in one click.', ticks: ['Import a ready design and make it yours', 'Add, delete and reorder sections by dragging', 'Preview the mobile view right in the editor'] },
      { kicker: 'Checkout + orders', h2: 'Orders land straight in your dashboard', p: 'A checkout built for cash on delivery — product choice and delivery charge, all clear. The moment an order arrives you see it in the dashboard; confirm it and send it to the courier in one click.', ticks: ['Separate delivery charges inside/outside Dhaka', 'Variation picker (size, colour)', 'Track every order step by step'] },
      { kicker: 'Recovery + tracking', h2: 'Half-finished orders do not mean lost customers', p: 'If someone types their name and number but does not finish, that lead is saved. Message them on WhatsApp and win the sale back. Pixel events fire from both browser and server, so your ad numbers add up.', ticks: ['Incomplete order name, number and address saved', 'Easy Facebook Pixel + CAPI and TikTok Pixel setup', 'Option to fire Purchase only after confirmation'] },
    ],
    smallFeatures: [
      ['Courier in one click', 'Steadfast, Pathao, RedX — send a confirmed order to the courier right from the dashboard.'],
      ['Fake orders blocked', 'Wrong numbers and repeat orders are caught early, saving your delivery charges.'],
      ['Your own domain', 'Connect your own domain, or start with the free subdomain.'],
      ['Super fast pages', 'Slow pages lose customers. Our pages arrive ready from the server — no loading spinner.'],
      ['Wallet subscription', 'Keep money in your wallet and your plan renews itself every month. No repeated payments.'],
      ['Everything from your phone', 'See orders, confirm them, send to courier — run the whole business from mobile.'],
    ],
    templates: { h2a: 'Ready designs', h2b: '— pick and import', h2: 'Ready designs — pick and import', lead: 'Preview each full page design, choose your favourite, then import it with your own product.', preview: 'Preview', design: 'design' },
    how: { h2: 'Three steps is all it takes', steps: [['1', 'Create an account', 'Your name and email are enough — dashboard ready. No card, no hosting.'], ['2', 'Pick a design, build the page', 'Add product photos, price and text. Set pixel and courier, then Publish.'], ['3', 'Start taking orders', 'Run ads to your page link or share it — orders arrive in your dashboard.']] },
    pricing: { h2: 'Pick the package that fits your business', lead: 'Choose how many pages you need, then monthly orders — the limit is shared across all pages. No hidden charges, no cut from your ad spend.', note: 'Pick a package, create an account and pay with bKash, Nagad or Rocket — verification is automatic and your package activates itself. There is a 5-day grace period too, so a page running ads never stops suddenly.' },
    faqH2: 'Frequently asked questions',
    faqs: [
      ['Do I need to buy separate hosting?', 'No. Your page runs on our server — hosting, servers and technical setup are not your headache. You build the page and take orders; the rest is on us.'],
      ['Can I use my own domain?', 'Yes. Connect your own custom domain. No domain yet? Start with a free subdomain — like apnarshop.funnelbd.com.'],
      ['How do I pay?', 'With automatic bKash, Nagad or Rocket payment. Pick a package, tap pay and send the money — the system verifies it and activates your package by itself. No TrxID submission, no waiting for approval. You can also keep money in your wallet to auto-renew every month.'],
      ['Will my page close if I do not pay?', 'You get a warning first, then a 5-day grace period with the page still live. After that the page pauses temporarily — but your data is never deleted, and recharging brings everything back. No fear of a page closing mid-ads.'],
      ['I am not technical. Can I do this?', 'You can. Pick a template, add photos and price, and the page is ready. To change text, click it on the page — no coding needed. And support is there if you get stuck.'],
      ['How do I get support?', 'Message SHERA IT support for any problem — we are beside you from setup to running your page.'],
    ],
    final: { h2: 'Build your first page today', p: 'One minute to open an account, a little more to set up the page. Hosting is our headache, sales are yours.', cta: 'Create a free account', chips: ['New order received', 'Pixel · Purchase', 'Sent to courier', 'Page is live'] },
    footer: { about: 'Landing pages, orders and couriers for online sellers in Bangladesh — in one dashboard.', product: 'Product', account: 'Account', free: 'Free account', bottom: 'Landing pages • Order management • Pixel & courier' },
    demo: {
      editSection: 'Edit section', headline: 'Headline', price: 'Price', product: 'Pure honey — straight from the farm', sub: 'No added sugar, lab tested', buy: 'Order now', p1: '৳850', p2: '৳690',
      band: 'Fill in the form below to order', name: 'Rahim Uddin', addr: 'Mirpur 10, Dhaka', total: 'Order now — ৳750', today: "Today's orders",
      cust1: 'Rahim Uddin', cust1sub: 'Mirpur, Dhaka · ৳750', isNew: 'New', cust2: 'Fatema Begum', cust2sub: 'Chattogram · ৳1,250', courier: 'With courier',
      steps: ['Confirm', 'Courier', 'Delivery'], customer: 'Customer', msgIn: 'Has my order been confirmed?',
      msgOut: 'Yes, your order is confirmed. You will receive it in 2-3 days, InshaAllah.', tag: 'Recovered from an incomplete order ✓',
      pixel: 'Pixel events', pixelNote: 'Also sent from the server (CAPI) — ad results measure correctly',
    },
  },
};

// Known Bangla package-feature strings → English (Super Admin may add
// custom features; unknown strings pass through unchanged).
export const FEATURE_EN = {
  'ফেক অর্ডার সমাধান': 'Fake order solution',
  'ফ্রি সাবডোমেইন + নিজের ডোমেইন': 'Free subdomain + your own domain',
  'কুরিয়ার ইন্টিগ্রেশন (Steadfast, Pathao, RedX)': 'Courier integration (Steadfast, Pathao, RedX)',
  'ইনকমপ্লিট অর্ডার রিকভারি': 'Incomplete order recovery',
  'বাংলা সাপোর্ট': 'Bangla support',
};

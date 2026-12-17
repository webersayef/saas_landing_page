import Link from 'next/link';
import { priceWithPricing } from '@/lib/plans';
import { getEffectivePricing, getSettings } from '@/lib/settings';
import { demoPreviewHref } from '@/lib/demo-templates';
import HomeFx from '@/components/HomeFx';

// Prices come from the Super-Admin-editable config — render per request
// so a price change shows on the homepage immediately.
export const dynamic = 'force-dynamic';

const FAQS = [
  ['আমার কি আলাদা হোস্টিং কিনতে হবে?', 'না। পেজ আমাদের সার্ভারেই চলে — হোস্টিং, সার্ভার বা টেকনিক্যাল সেটআপের ঝামেলা আপনার নেই। আপনি পেজ বানাবেন, অর্ডার নেবেন, বাকিটা আমাদের দায়িত্ব।'],
  ['নিজের ডোমেইন ব্যবহার করা যাবে?', 'যাবে। নিজের কাস্টম ডোমেইন কানেক্ট করতে পারবেন। ডোমেইন না থাকলে ফ্রি সাবডোমেইন দিয়েই শুরু করা যায় — যেমন apnarshop.funnelbd.com।'],
  ['পেমেন্ট কীভাবে করব?', 'ওয়ালেট মডেলে। বিকাশ/নগদে টাকা পাঠিয়ে TrxID জমা দিলে ওয়ালেটে ব্যালেন্স যোগ হয়, প্রতি মাসে সিস্টেম নিজে থেকে সাবস্ক্রিপশন ফি কেটে মেয়াদ বাড়িয়ে দেয়। চাইলে ২-৩ মাসের টাকা একবারে আগাম জমা রাখতে পারবেন।'],
  ['টাকা না দিলে কি পেজ বন্ধ হয়ে যাবে?', 'মেয়াদ শেষ হলে আগে সতর্কবার্তা পাবেন, তারপর ৫ দিন গ্রেস পিরিয়ডে পেজ চালুই থাকবে। এরপরও রিচার্জ না হলে পেজ সাময়িক বন্ধ হবে — কিন্তু ডেটা মুছবে না, রিচার্জ করলেই সব আগের মতো চালু হয়ে যাবে। অ্যাড চলা অবস্থায় হুট করে পেজ বন্ধ হওয়ার ভয় নেই।'],
  ['আমি টেকনিক্যাল কিছু বুঝি না, পারব তো?', 'পারবেন। টেমপ্লেট বেছে ছবি আর দাম বসালেই পেজ তৈরি। লেখা বদলাতে চাইলে পেজের উপর ক্লিক করলেই এডিট করা যায় — কোডিং জানার দরকার নেই। আটকে গেলে সাপোর্ট তো আছেই।'],
  ['সাপোর্ট পাব কীভাবে?', 'যেকোনো সমস্যায় SHERA IT-এর সাপোর্টে মেসেজ করুন — সেটআপ থেকে পেজ চালানো পর্যন্ত পাশে আছি।'],
];

const PRICE_FEATURES = [
  ['১টি ল্যান্ডিং পেজ', 'অর্ডার ম্যানেজমেন্ট', 'Pixel + CAPI সেটআপ', 'ফ্রি সাবডোমেইন'],
  ['২টি ল্যান্ডিং পেজ', 'অর্ডার ম্যানেজমেন্ট', 'Pixel + CAPI + কুরিয়ার', 'কাস্টম ডোমেইন'],
  ['৩টি ল্যান্ডিং পেজ', 'অর্ডার ম্যানেজমেন্ট', 'Pixel + CAPI + কুরিয়ার', 'কাস্টম ডোমেইন'],
  ['৪টি ল্যান্ডিং পেজ', 'অর্ডার ম্যানেজমেন্ট', 'Pixel + CAPI + কুরিয়ার', 'কাস্টম ডোমেইন'],
  ['আনলিমিটেড ল্যান্ডিং পেজ', 'অর্ডার ম্যানেজমেন্ট', 'Pixel + CAPI + কুরিয়ার', 'কাস্টম ডোমেইন'],
];

/* ---------- animated demo mocks (pure CSS, demo data) ---------- */

function EditorDemo() {
  return (
    <div className="demo demo-editor" aria-hidden="true">
      <div className="demo-bar"><i /><i /><i /><span>funnelbd.com/dashboard</span></div>
      <div className="ed-body">
        <div className="ed-panel">
          <b>সেকশন এডিট</b>
          <label>হেডলাইন</label>
          <div className="ed-field ed-typing"><span>খাঁটি মধু — সরাসরি খামার থেকে</span></div>
          <label>দাম</label>
          <div className="ed-field ed-price"><span className="ed-price-a">৳৮৫০</span><span className="ed-price-b">৳৬৯০</span></div>
          <div className="ed-swatches"><i className="on" /><i /><i /><i /></div>
          <div className="ed-publish">Publish</div>
        </div>
        <div className="ed-canvas">
          <div className="ed-page">
            <div className="ed-hero-img" />
            <div className="ed-headline">খাঁটি মধু — সরাসরি খামার থেকে</div>
            <div className="ed-sub">কোনো চিনি মেশানো নেই, ল্যাব টেস্ট করা</div>
            <div className="ed-buy">অর্ডার করুন — <span className="ed-price-a">৳৮৫০</span><span className="ed-price-b">৳৬৯০</span></div>
          </div>
          <svg className="ed-cursor" viewBox="0 0 24 24"><path d="M4 2l16 9-7 2-3 7z" fill="#17122b" stroke="#fff" strokeWidth="1.6" /></svg>
        </div>
      </div>
    </div>
  );
}

function OrderDemo() {
  return (
    <div className="demo demo-order" aria-hidden="true">
      <div className="od-checkout">
        <div className="od-band">অর্ডার করতে নিচের ফর্মটি পূরণ করুন</div>
        <div className="od-field"><span>রহিম উদ্দিন</span></div>
        <div className="od-field"><span>মিরপুর ১০, ঢাকা</span></div>
        <div className="od-field"><span>01XXX-XXXXXX</span></div>
        <div className="od-btn">অর্ডার করুন — ৳৭৫০</div>
      </div>
      <svg className="od-arrow" viewBox="0 0 60 24"><path d="M2 12h50M42 3l10 9-10 9" fill="none" stroke="#7c3aed" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <div className="od-dash">
        <b>আজকের অর্ডার</b>
        <div className="od-card od-new">
          <div><strong>রহিম উদ্দিন</strong><small>মিরপুর, ঢাকা · ৳৭৫০</small></div>
          <span className="od-chip new">নতুন</span>
        </div>
        <div className="od-card">
          <div><strong>ফাতেমা বেগম</strong><small>চট্টগ্রাম · ৳১,২৫০</small></div>
          <span className="od-chip ship">কুরিয়ারে</span>
        </div>
        <div className="od-steps"><i className="on">কনফার্ম</i><i className="on">কুরিয়ার</i><i>ডেলিভারি</i></div>
      </div>
    </div>
  );
}

function RecoverDemo() {
  return (
    <div className="demo demo-recover" aria-hidden="true">
      <div className="rc-chat">
        <div className="rc-head"><span className="rc-ava">ক</span><div><strong>কাস্টমার</strong><small>WhatsApp</small></div></div>
        <div className="rc-msg rc-in">আপু, অর্ডারটা কি কনফার্ম হয়েছে?</div>
        <div className="rc-msg rc-out">জি, আপনার অর্ডারটি কনফার্ম হয়েছে। ২-৩ দিনে পেয়ে যাবেন ইনশাআল্লাহ।</div>
        <div className="rc-tag">Incomplete অর্ডার থেকে ফিরে এসেছে ✓</div>
      </div>
      <div className="rc-events">
        <b>Pixel ইভেন্ট</b>
        <span className="rc-ev e1">ViewContent</span>
        <span className="rc-ev e2">AddToCart</span>
        <span className="rc-ev e3">InitiateCheckout</span>
        <span className="rc-ev e4 hot">Purchase ✓</span>
        <small>সার্ভার থেকেও যায় (CAPI) — অ্যাডের রেজাল্ট ঠিকমতো মাপা যায়</small>
      </div>
    </div>
  );
}

const SMALL_FEATURES = [
  ['কুরিয়ার এক ক্লিকে', 'Steadfast, Pathao, RedX — অর্ডার কনফার্ম হলেই কুরিয়ারে পাঠিয়ে দিন ড্যাশবোর্ড থেকেই।'],
  ['ফেক অর্ডার আটকানো', 'ভুল নম্বর, বারবার অর্ডার — সিস্টেম আগেই ধরে ফেলে, আপনার ডেলিভারি চার্জ বাঁচে।'],
  ['নিজের ডোমেইন', 'নিজের ডোমেইন কানেক্ট করুন, না থাকলে ফ্রি সাবডোমেইন তো আছেই।'],
  ['সুপার ফাস্ট পেজ', 'পেজ খুলতে দেরি হলে কাস্টমার চলে যায়। আমাদের পেজ সার্ভার থেকেই রেডি হয়ে আসে — লোডিং ঘোরে না।'],
  ['ওয়ালেট সাবস্ক্রিপশন', 'আগাম টাকা জমা রাখুন, প্রতি মাসে নিজে থেকে কেটে মেয়াদ বাড়বে। বারবার পেমেন্টের ঝামেলা নেই।'],
  ['ফোন থেকেই সব', 'অর্ডার দেখা, কনফার্ম করা, কুরিয়ারে পাঠানো — মোবাইল থেকেই পুরো ব্যবসা চালান।'],
];

const bnDigits = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

export default async function Home() {
  const pricing = await getEffectivePricing();
  // Phase 40: demo cards are owner-managed in Super Admin.
  const demoTemplates = (await getSettings()).demoTemplates.filter((t) => t.visible);
  const prices = [1, 2, 3, 4, 5].map((n) => priceWithPricing(pricing, n));
  return (
    <div className="mkt">
      <HomeFx />
      <header className="mkt-header">
        <div className="mkt-wrap mkt-header-in">
          <Link className="mkt-logo" href="/">
            <span className="mkt-logo-badge">F</span>
            <span><b>FunnelBD</b><small>SHERA IT-এর তৈরি</small></span>
          </Link>
          <nav className="mkt-nav">
            <a className="navlink" href="#features">ফিচার</a>
            <a className="navlink" href="#templates">ডিজাইন</a>
            <a className="navlink" href="#pricing">প্যাকেজ</a>
            <a className="navlink" href="#faq">জিজ্ঞাসা</a>
            <Link className="mkt-login-btn" href="/login">লগইন</Link>
            <Link className="mkt-cta" href="/register">ফ্রি শুরু করুন</Link>
          </nav>
        </div>
      </header>

      <section className="mkt-hero">
        <div className="hero-blob b1" /><div className="hero-blob b2" /><div className="hero-dots" />
        <div className="mkt-wrap mkt-hero-grid">
          <div className="hero-copy">
            <span className="mkt-pill">ল্যান্ডিং পেজ + অর্ডার সিস্টেম, এক ড্যাশবোর্ডে</span>
            <h1>মাত্র ৳{bnDigits(prices[0])} টাকাতেই <span className="grad">ল্যান্ডিং পেজ বানান</span> — ডোমেইন-হোস্টিংয়ের খরচ ছাড়াই</h1>
            <p className="sub">
              রেডি ডিজাইন বেছে প্রোডাক্ট বসালেই পেজ লাইভ। অর্ডার, পিক্সেল, কুরিয়ার —
              সব এক ড্যাশবোর্ড থেকে, আলাদা আলাদা জায়গায় দৌড়াতে হবে না।
            </p>
            <div className="mkt-hero-btns">
              <Link className="btn mkt-btn-big" href="/register">ফ্রি অ্যাকাউন্ট খুলুন</Link>
              <a className="btn secondary mkt-btn-big" href="#templates">ডিজাইনগুলো দেখুন</a>
            </div>
            <div className="mkt-trust">
              <span>হোস্টিং লাগবে না</span>
              <span>কোডিং জানতে হবে না</span>
              <span>ফোন থেকেই চালানো যায়</span>
            </div>
          </div>
          <div className="hero-demo">
            <EditorDemo />
            <div className="float-chip fc-order"><b>নতুন অর্ডার</b><span>৳১,২৫০ · ঢাকা</span></div>
            <div className="float-chip fc-pixel"><b>Purchase ইভেন্ট</b><span>Pixel + CAPI ✓</span></div>
            <div className="float-chip fc-courier"><b>কুরিয়ারে পাঠানো হয়েছে</b><span>Steadfast</span></div>
          </div>
        </div>
      </section>

      <div className="mkt-marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((n) => (
            <span key={n}>
              রেডি ল্যান্ডিং পেজ ডিজাইন <i>•</i> ক্লিক করে এডিট <i>•</i> অর্ডার ম্যানেজমেন্ট <i>•</i>
              Facebook Pixel + CAPI <i>•</i> TikTok Pixel <i>•</i> কুরিয়ার ইন্টিগ্রেশন <i>•</i>
              Incomplete অর্ডার রিকভারি <i>•</i> ফেক অর্ডার ব্লক <i>•</i> কাস্টম ডোমেইন <i>•</i> সুপার ফাস্ট লোডিং <i>•</i>&nbsp;
            </span>
          ))}
        </div>
      </div>

      <section className="mkt-section" id="features">
        <div className="mkt-wrap">
          <div className="show-row reveal">
            <div className="show-copy">
              <span className="show-kicker">পেজ এডিটর</span>
              <h2>যেটা বদলাতে চান, সেটার উপর ক্লিক করুন</h2>
              <p>লেখা, ছবি, দাম, কালার — পেজের উপর ক্লিক করলেই পাশে এডিটের অপশন আসবে। Elementor-এর মতো সহজ, কিন্তু ঝামেলা অনেক কম। পুরো পেজের কালার থিম এক ক্লিকে বদলে ফেলা যায়।</p>
              <ul className="tick-list">
                <li>রেডি ডিজাইন ইম্পোর্ট করে নিজের মতো সাজান</li>
                <li>সেকশন যোগ, মুছা, উপরে-নিচে সরানো — সব ড্র্যাগ করে</li>
                <li>মোবাইলে কেমন দেখাবে, এডিটরেই দেখে নিন</li>
              </ul>
            </div>
            <EditorDemo />
          </div>

          <div className="show-row flip reveal">
            <div className="show-copy">
              <span className="show-kicker">চেকআউট + অর্ডার</span>
              <h2>কাস্টমার অর্ডার করলেই সরাসরি আপনার ড্যাশবোর্ডে</h2>
              <p>ক্যাশ অন ডেলিভারির জন্য সাজানো চেকআউট — পণ্য বেছে নেওয়া, ডেলিভারি চার্জ, সব পরিষ্কার। অর্ডার এলেই ড্যাশবোর্ডে দেখবেন, কনফার্ম করে এক ক্লিকে কুরিয়ারে পাঠিয়ে দেবেন।</p>
              <ul className="tick-list">
                <li>ঢাকার ভিতরে/বাইরে আলাদা ডেলিভারি চার্জ</li>
                <li>ভ্যারিয়েশন (সাইজ, কালার) সিলেক্ট করার সুবিধা</li>
                <li>অর্ডারের স্ট্যাটাস ধাপে ধাপে ট্র্যাক করা যায়</li>
              </ul>
            </div>
            <OrderDemo />
          </div>

          <div className="show-row reveal">
            <div className="show-copy">
              <span className="show-kicker">রিকভারি + ট্র্যাকিং</span>
              <h2>অর্ধেক অর্ডার রেখে চলে গেলেও কাস্টমার হারাবেন না</h2>
              <p>কেউ নাম-নম্বর লিখে অর্ডার শেষ না করলে সেই তথ্য ধরা থাকে। WhatsApp-এ মেসেজ করে সেলটা ফিরিয়ে আনুন। আর পিক্সেল ইভেন্ট ব্রাউজার + সার্ভার দুই দিক থেকেই যায়, তাই অ্যাডের হিসাব মেলে।</p>
              <ul className="tick-list">
                <li>Incomplete অর্ডারের নাম, নম্বর, ঠিকানা সেভ থাকে</li>
                <li>Facebook Pixel + CAPI, TikTok Pixel সেটআপ সহজ</li>
                <li>কনফার্ম হলেই Purchase ইভেন্ট পাঠানোর অপশন</li>
              </ul>
            </div>
            <RecoverDemo />
          </div>

          <div className="feat-grid reveal">
            {SMALL_FEATURES.map(([title, text]) => (
              <div className="feat" key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mkt-section tinted" id="templates">
        <div className="mkt-wrap">
          <h2 className="reveal">রেডি ডিজাইন — পছন্দ করে ইম্পোর্ট করুন</h2>
          <p className="lead reveal">প্রতিটা ডিজাইনের পুরো পেজটা প্রিভিউতে দেখে পছন্দ করুন, তারপর নিজের প্রোডাক্ট বসিয়ে ইম্পোর্ট করুন।</p>
          <div className="tpl-grid">
            {demoTemplates.map((t) => (
              <div className="tpl reveal" key={t.key}>
                <a className="tpl-prev" href={demoPreviewHref(t)} target="_blank" rel="noreferrer"
                  aria-label={`${t.name} প্রিভিউ দেখুন`}>
                  <img src={t.photoUrl} alt={`${t.name} ডিজাইন`}
                    loading="lazy" />
                </a>
                <div className="tpl-body">
                  <h3>{t.name}</h3>
                  <a className="tpl-preview-btn" href={demoPreviewHref(t)} target="_blank" rel="noreferrer">প্রিভিউ দেখুন</a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mkt-section" id="how">
        <div className="mkt-wrap">
          <h2 className="reveal">শুরু করতে তিনটা ধাপই যথেষ্ট</h2>
          <div className="steps reveal">
            <div className="step"><div className="num">১</div><h3>অ্যাকাউন্ট খুলুন</h3><p>নাম আর ইমেইল দিলেই ড্যাশবোর্ড তৈরি। কার্ড বা হোস্টিং কিছুই লাগবে না।</p></div>
            <div className="step"><div className="num">২</div><h3>ডিজাইন বেছে পেজ সাজান</h3><p>প্রোডাক্টের ছবি, দাম আর লেখা বসান। পিক্সেল আর কুরিয়ার সেট করে Publish করুন।</p></div>
            <div className="step"><div className="num">৩</div><h3>অর্ডার নেওয়া শুরু</h3><p>পেজের লিংকে অ্যাড চালান বা শেয়ার করুন — অর্ডার আসবে সরাসরি ড্যাশবোর্ডে।</p></div>
          </div>
        </div>
      </section>

      <section className="mkt-section tinted" id="pricing">
        <div className="mkt-wrap">
          <h2 className="reveal">প্যাকেজ — যতটা পেজ, ততটাই দাম</h2>
          <p className="lead reveal">লুকানো চার্জ নেই, অ্যাডের খরচের উপরও কোনো কাটতি নেই। সব প্যাকেজেই অর্ডার, পিক্সেল আর কুরিয়ার সুবিধা থাকছে।</p>
          <div className="price-grid reveal">
            {prices.map((price, i) => (
              <div className={`price-card${i === 1 ? ' pop' : ''}`} key={i}>
                {i === 1 && <span className="price-tag">বেশিরভাগের পছন্দ</span>}
                <h3>{['স্টার্টার', 'গ্রোথ', 'বিজনেস', 'প্রো', 'আনলিমিটেড'][i]}</h3>
                <div className="price-pages">{['১টি পেজ', '২টি পেজ', '৩টি পেজ', '৪টি পেজ', 'যত খুশি পেজ'][i]}</div>
                <div className="price-amt">৳{price}<small>/মাস</small></div>
                <ul>
                  {PRICE_FEATURES[i].map((f) => <li key={f}>{f}</li>)}
                </ul>
                <Link className="btn" href="/register">শুরু করুন</Link>
              </div>
            ))}
          </div>
          <p className="price-note">ওয়ালেটে আগাম টাকা জমা রাখলে প্রতি মাসে নিজে থেকে কেটে মেয়াদ বাড়বে — মেয়াদ শেষে ৫ দিন গ্রেস পিরিয়ডও আছে, অ্যাড চলা পেজ হুট করে বন্ধ হবে না।</p>
        </div>
      </section>

      <section className="mkt-section" id="faq">
        <div className="mkt-wrap">
          <h2 className="reveal">সাধারণ জিজ্ঞাসা</h2>
          <div className="faq reveal">
            {FAQS.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>

          <div className="mkt-final reveal">
            <div className="hero-blob b1" /><div className="hero-dots" />
            <h2>আজই প্রথম পেজটা বানিয়ে ফেলুন</h2>
            <p>অ্যাকাউন্ট খুলতে এক মিনিট, পেজ সাজাতে আরেকটু। হোস্টিংয়ের ঝামেলা আমাদের, সেলস আপনার।</p>
            <Link className="btn mkt-btn-big" href="/register">ফ্রি অ্যাকাউন্ট খুলুন</Link>
          </div>
        </div>
      </section>

      <footer className="mkt-footer">
        <div className="mkt-wrap">
          <div className="mkt-footer-grid">
            <div>
              <Link className="mkt-logo" href="/">
                <span className="mkt-logo-badge">F</span>
                <span><b>FunnelBD</b><small>SHERA IT-এর তৈরি</small></span>
              </Link>
              <p className="footer-about">বাংলাদেশের অনলাইন বিক্রেতাদের জন্য ল্যান্ডিং পেজ, অর্ডার আর কুরিয়ার — এক ড্যাশবোর্ডে।</p>
            </div>
            <div>
              <h4>প্রোডাক্ট</h4>
              <a href="#features">ফিচার</a>
              <a href="#templates">ডিজাইন</a>
              <a href="#pricing">প্যাকেজ</a>
            </div>
            <div>
              <h4>অ্যাকাউন্ট</h4>
              <Link href="/register">ফ্রি অ্যাকাউন্ট</Link>
              <Link href="/login">লগইন</Link>
              <a href="#faq">সাধারণ জিজ্ঞাসা</a>
            </div>
          </div>
          <div className="mkt-footer-bottom">
            <span>© {new Date().getFullYear()} FunnelBD · SHERA IT</span>
            <span>ল্যান্ডিং পেজ • অর্ডার ম্যানেজমেন্ট • পিক্সেল ও কুরিয়ার</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

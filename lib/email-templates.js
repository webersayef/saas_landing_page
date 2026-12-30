// Phase 48 — professional HTML email (OTP). Table layout + inline
// styles only, so Gmail/Outlook render it identically. Big copy-
// friendly code box; plain-text body still sent alongside.
const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

export function otpEmailHtml({ name = '', code = '', purpose = 'verify' }) {
  const title = purpose === 'login' ? 'লগইন কোড' : purpose === 'reset' ? 'পাসওয়ার্ড রিসেট কোড' : 'ইমেইল ভেরিফিকেশন কোড';
  const intro = purpose === 'login'
    ? 'নতুন ডিভাইস থেকে FunnelBD-তে লগইনের জন্য নিচের কোডটি ব্যবহার করুন।'
    : purpose === 'reset'
      ? 'আপনার FunnelBD অ্যাকাউন্টের পাসওয়ার্ড রিসেট করতে নিচের কোডটি ব্যবহার করুন।'
      : 'FunnelBD-তে অ্যাকাউন্ট খোলার জন্য ধন্যবাদ। অ্যাকাউন্ট চালু করতে নিচের কোডটি ব্যবহার করুন।';
  return `<!doctype html><html lang="bn"><body style="margin:0;padding:0;background:#f4f1fb;font-family:'Noto Sans Bengali',Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1fb;padding:32px 16px;"><tr><td align="center">
<table role="presentation" width="520" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 12px 40px rgba(124,58,237,.16);">
<tr><td style="background:linear-gradient(120deg,#7c3aed,#c026d3);padding:28px 32px;text-align:center;">
<span style="display:inline-block;background:rgba(255,255,255,.18);color:#fff;font-weight:800;font-size:22px;border-radius:12px;padding:6px 14px;">F</span>
<span style="color:#fff;font-weight:800;font-size:24px;vertical-align:middle;"> FunnelBD</span>
<div style="color:rgba(255,255,255,.9);font-size:14px;margin-top:6px;">সুপার ফাস্ট ল্যান্ডিং পেজ</div>
</td></tr>
<tr><td style="padding:32px;">
<h1 style="margin:0 0 10px;font-size:22px;color:#1e1b2e;">${title}</h1>
<p style="margin:0 0 6px;font-size:15px;color:#444;line-height:1.7;">আসসালামু আলাইকুম ${esc(name)},</p>
<p style="margin:0 0 22px;font-size:15px;color:#444;line-height:1.7;">${intro}</p>
<div style="background:#f7f3ff;border:2px dashed #c4b5fd;border-radius:16px;padding:22px;text-align:center;">
<div style="font-size:13px;color:#7c3aed;font-weight:700;margin-bottom:8px;">আপনার কোড</div>
<div style="font-size:44px;font-weight:800;letter-spacing:12px;color:#1e1b2e;font-family:Arial,sans-serif;">${esc(code)}</div>
<div style="font-size:13px;color:#888;margin-top:8px;">কোডটিতে চাপ দিয়ে ধরে কপি করুন</div>
</div>
<p style="margin:22px 0 0;font-size:14px;color:#666;line-height:1.7;">⏰ কোডটি <b>১০ মিনিট</b> পর্যন্ত কাজ করবে। কোডটি কারো সাথে শেয়ার করবেন না — FunnelBD টিম কখনো কোড চাইবে না।</p>
<p style="margin:10px 0 0;font-size:14px;color:#999;line-height:1.7;">আপনি এই অনুরোধ না করে থাকলে ইমেইলটি উপেক্ষা করুন।</p>
</td></tr>
<tr><td style="padding:18px 32px;background:#faf8ff;text-align:center;font-size:13px;color:#999;">— FunnelBD টিম · <a href="https://funnelbd.com" style="color:#7c3aed;text-decoration:none;font-weight:700;">funnelbd.com</a></td></tr>
</table></td></tr></table></body></html>`;
}

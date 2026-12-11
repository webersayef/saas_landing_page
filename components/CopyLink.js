'use client';
// Phase 21 — customer link chip with one-tap copy. Used for the
// free subdomain link (pages list + ডোমেইন কানেক্ট tab) so the owner
// can paste it straight into an ad / WhatsApp message.
import { useState } from 'react';

export default function CopyLink({ url, label }) {
  const [copied, setCopied] = useState(false);
  const text = label || url.replace(/^https?:\/\//, '');

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard API unavailable (old browser / permissions) —
      // fall back to a temporary textarea selection copy.
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch { /* user can copy manually */ }
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <span className="copy-link">
      <a href={url} target="_blank" rel="noreferrer" title="নতুন ট্যাবে খুলুন">{text}</a>
      <button type="button" className="copy-link-btn" onClick={copy}
        aria-label={`${text} লিংক কপি করুন`}>
        {copied ? '✓ কপি হয়েছে' : 'কপি করুন'}
      </button>
    </span>
  );
}

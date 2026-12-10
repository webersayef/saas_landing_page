// Custom-domain helpers (pure, unit-testable — no node:dns, no fetch).
// A shop owner connects ONE custom domain per page; the domain is stored
// on the page record as:
//   customDomain = { hostname, status: 'pending' | 'active',
//                    addedAt, lastCheckedAt }
// Server-side DNS checking + the Vercel API attach live in
// lib/domain-check.js; routing lives in middleware.js (via the internal
// /api/domains/lookup route).
import { hostnameOf, isLocalHost, rootDomainFromEnv } from './subdomain.js';

// The Vercel anycast IP an apex domain must point at, and the CNAME
// target for www / subdomains (values Vercel gives for external DNS).
export const VERCEL_A_IP = '216.198.79.1';
export const VERCEL_CNAME_TARGET = 'cname.vercel-dns.com';

const LABEL_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;
const TLD_RE = /^[a-z]{2,}$/;
const IPV4_RE = /^\d{1,3}(\.\d{1,3}){3}$/;

// Normalise + validate an owner-typed domain. Rules (documented in
// CHANGED-FILES.md Phase 7):
//   • lowercase, surrounding whitespace and ONE trailing dot stripped
//   • the hostname is stored AS ENTERED — yourshop.com and
//     www.yourshop.com are two different connectable hostnames; each
//     page connects exactly one of them (the owner can pick either)
//   • rejected: anything with a scheme (http://…), path, port, spaces
//     or underscores; IP addresses; localhost; single-label names;
//     the platform root domain itself and ANY *.funnelbd.com host
//     (those are the free subdomain system, not custom domains)
// Returns { ok: true, hostname } or { ok: false, error } (Bangla).
export function normalizeHostname(input, rootDomain = rootDomainFromEnv()) {
  const raw = String(input || '').trim().toLowerCase();
  const fail = (error) => ({ ok: false, error });
  if (!raw) return fail('ডোমেইনটি লিখুন।');
  if (raw.includes('://') || raw.includes('/')) {
    return fail('শুধু ডোমেইনটি লিখুন — http:// বা পেজের পাথ ছাড়া। যেমন: yourshop.com');
  }
  if (/\s/.test(raw) || raw.includes(':')) {
    return fail('ডোমেইনটি সঠিকভাবে লিখুন। যেমন: yourshop.com');
  }
  const host = raw.endsWith('.') ? raw.slice(0, -1) : raw;
  if (!host || host.includes('..')) return fail('ডোমেইনটি সঠিকভাবে লিখুন। যেমন: yourshop.com');
  if (IPV4_RE.test(host)) return fail('IP ঠিকানা নয়, আসল ডোমেইন নাম লিখুন।');
  if (isLocalHost(host)) return fail('এই ডোমেইনটি ব্যবহার করা যাবে না।');
  const labels = host.split('.');
  if (labels.length < 2) return fail('সম্পূর্ণ ডোমেইন লিখুন। যেমন: yourshop.com');
  if (labels.some((l) => l.length < 1 || l.length > 63 || !LABEL_RE.test(l))) {
    return fail('ডোমেইনের নামে শুধু ইংরেজি অক্ষর, সংখ্যা ও হাইফেন (-) থাকতে পারে।');
  }
  if (!TLD_RE.test(labels[labels.length - 1])) {
    return fail('ডোমেইনের শেষ অংশটি (যেমন .com) সঠিক নয়।');
  }
  const root = String(rootDomain || '').toLowerCase();
  if (host === root || host.endsWith(`.${root}`)) {
    return fail(`funnelbd.com-এর ঠিকানা কাস্টম ডোমেইন হিসেবে যোগ করা যায় না — সেটি আপনার পেজের ফ্রি সাবডোমেইন হিসেবে ইতিমধ্যে আছেই।`);
  }
  return { ok: true, hostname: host };
}

// The exact DNS records the owner must set at their registrar, shaped
// for display: [{ type, name, value, note }]. Apex (2 labels) → A
// record; www / any other subdomain → CNAME to Vercel.
export function dnsInstructionsFor(hostname) {
  const host = hostnameOf(hostname);
  const labels = host.split('.');
  if (labels.length === 2) {
    return {
      kind: 'apex',
      records: [
        { type: 'A', name: '@', value: VERCEL_A_IP, note: 'মূল ডোমেইনের জন্য' },
        { type: 'CNAME', name: 'www', value: VERCEL_CNAME_TARGET, note: `www.${host}-এর জন্যও পেজ খুলতে চাইলে` },
      ],
    };
  }
  const sub = labels[0];
  return {
    kind: sub === 'www' ? 'www' : 'subdomain',
    records: [
      { type: 'CNAME', name: sub, value: VERCEL_CNAME_TARGET, note: `${host}-এর জন্য` },
    ],
  };
}

// Pure verdict over already-resolved DNS answers: does this domain
// point at Vercel? True when the A records include Vercel's anycast
// IP, or a CNAME target resolves toward Vercel DNS (cname.vercel-dns.com
// itself or the per-domain *.vercel-dns-NNN.com targets Vercel issues).
export function pointsToVercel({ aRecords = [], cnameRecords = [] } = {}) {
  if (aRecords.includes(VERCEL_A_IP)) return true;
  return cnameRecords.some((t) => {
    // DNS answers commonly carry a trailing dot — strip it first.
    // Vercel targets: cname.vercel-dns.com, or a per-domain
    // <hash>.vercel-dns-<nnn>.com — in both, the label right before
    // ".com" is vercel-dns / vercel-dns-<nnn>.
    const labels = hostnameOf(t).replace(/\.$/, '').split('.');
    return labels.length >= 2
      && labels[labels.length - 1] === 'com'
      && /^vercel-dns(-\d+)?$/.test(labels[labels.length - 2]);
  });
}

// Should middleware bother with a lookup for this host? Only for
// plausible custom domains: a real multi-label hostname that is NOT
// the root domain, not a *.funnelbd.com shop subdomain (Phase 3 owns
// those), not localhost and not a *.vercel.app deployment host.
export function isCustomDomainCandidate(host, rootDomain = rootDomainFromEnv()) {
  const h = hostnameOf(host);
  if (!h || isLocalHost(h)) return false;
  const root = String(rootDomain || '').toLowerCase();
  if (h === root || h.endsWith(`.${root}`)) return false;
  if (h === 'vercel.app' || h.endsWith('.vercel.app')) return false;
  const labels = h.split('.');
  if (labels.length < 2) return false;
  return labels.every((l) => LABEL_RE.test(l)) && TLD_RE.test(labels[labels.length - 1]);
}

import Link from 'next/link';
import { getSettings } from '@/lib/settings';

// Phase 75 — shared Terms/Privacy/Refund renderer. Text comes from
// Super Admin (settings.legalPages) with lib/legal-pages defaults.
export default async function LegalPage({ pageKey }) {
  const settings = await getSettings();
  const page = settings.legalPages[pageKey];
  const wa = String(settings.supportWhatsApp || '').replace(/\D/g, '');
  const waHref = wa ? `https://wa.me/${wa.startsWith('880') ? wa : `880${wa.replace(/^0/, '')}`}` : '';
  return (
    <main style={{ maxWidth: 820, margin: '0 auto', padding: '36px 20px 64px', lineHeight: 1.85 }}>
      <Link href="/" style={{ fontWeight: 800, textDecoration: 'none', color: 'inherit' }}>
        <span style={{ background: 'linear-gradient(135deg,#c6ff4d,#a2f602)', borderRadius: 10, padding: '4px 11px', marginRight: 8 }}>F</span>
        FunnelBD
      </Link>
      <h1 style={{ margin: '28px 0 18px', fontSize: 32 }}>{page.title}</h1>
      {page.body.split(/\n{2,}/).map((para, i) => (
        <p key={i} style={{ whiteSpace: 'pre-line', margin: '0 0 16px' }}>{para}</p>
      ))}
      <nav style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 36, fontWeight: 700 }}>
        <Link href="/terms">শর্তাবলী</Link>
        <Link href="/privacy">গোপনীয়তা নীতি</Link>
        <Link href="/refund">রিফান্ড নীতি</Link>
        {waHref && <a href={waHref} target="_blank" rel="noreferrer">WhatsApp সাপোর্ট</a>}
      </nav>
    </main>
  );
}

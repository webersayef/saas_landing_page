import './globals.css';

export const metadata = {
  metadataBase: new URL('https://www.funnelbd.com'),
  title: { default: 'FunnelBD — সুপার ফাস্ট ল্যান্ডিং পেজ মাত্র ৳২৯৯ থেকে', template: '%s | FunnelBD' },
  description: 'ডোমেইন-হোস্টিং ছাড়াই মাত্র ৳২৯৯ থেকে ল্যান্ডিং পেজ বানান। রেডি ডিজাইন, COD চেকআউট, ফেক অর্ডার সমাধান, Facebook Pixel + CAPI, কুরিয়ার ইন্টিগ্রেশন আর ইনকমপ্লিট অর্ডার রিকভারি — সব এক ড্যাশবোর্ডে।',
  keywords: ['ল্যান্ডিং পেজ', 'landing page Bangladesh', 'FunnelBD', 'COD landing page', 'ই-কমার্স ল্যান্ডিং পেজ', 'ফেক অর্ডার সমাধান', 'Facebook Pixel CAPI', 'কুরিয়ার ইন্টিগ্রেশন'],
  alternates: { canonical: '/' },
  robots: { index: true, follow: true },
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [{ url: '/api/img/brand/favicon.png?v=2', type: 'image/png', sizes: '64x64' }],
    apple: '/api/img/brand/apple-icon.png?v=2',
    shortcut: '/api/img/brand/favicon.png?v=2',
  },
  openGraph: {
    type: 'website', locale: 'bn_BD', siteName: 'FunnelBD', url: 'https://www.funnelbd.com',
    title: 'FunnelBD — সুপার ফাস্ট ল্যান্ডিং পেজ মাত্র ৳২৯৯ থেকে',
    description: 'ডোমেইন-হোস্টিং ছাড়াই ল্যান্ডিং পেজ, অর্ডার, পিক্সেল ও কুরিয়ার — সব এক ড্যাশবোর্ডে।',
    images: [{ url: '/api/img/brand/og.png', width: 1200, height: 630, alt: 'FunnelBD' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'FunnelBD — সুপার ফাস্ট ল্যান্ডিং পেজ',
    description: 'মাত্র ৳২৯৯ থেকে ল্যান্ডিং পেজ — ডোমেইন-হোস্টিং ছাড়াই।',
    images: ['/api/img/brand/og.png'],
  },
};

export const viewport = { themeColor: '#a2f602' };

export default function RootLayout({ children }) {
  return (
    <html lang="bn">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Baloo+Da+2:wght@400;500;600;700;800&family=Hind+Siliguri:wght@400;500;600;700&family=Noto+Sans+Bengali:wght@400;500;600;700;800&family=Instrument+Serif:ital@1&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
          '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'FunnelBD',
          applicationCategory: 'BusinessApplication', operatingSystem: 'Web',
          url: 'https://www.funnelbd.com', inLanguage: 'bn',
          description: 'বাংলাদেশের অনলাইন বিক্রেতাদের জন্য ল্যান্ডিং পেজ, অর্ডার ম্যানেজমেন্ট, পিক্সেল ও কুরিয়ার — এক ড্যাশবোর্ডে।',
          offers: { '@type': 'Offer', price: '299', priceCurrency: 'BDT' },
          publisher: { '@type': 'Organization', name: 'SHERA IT', url: 'https://www.funnelbd.com' },
        }) }} />
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html: `if('serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('/sw.js').catch(()=>{})})}`,
          }}
        />
      </body>
    </html>
  );
}

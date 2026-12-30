import './globals.css';

export const metadata = {
  title: 'FunnelBD — সুপার ফাস্ট ল্যান্ডিং পেজ',
  description: 'এক ক্লিকে ল্যান্ডিং পেজ, অর্ডার ম্যানেজমেন্ট, পিক্সেল ও কুরিয়ার — মাসিক সাবস্ক্রিপশনে।',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/api/img/brand/favicon.png',
    apple: '/api/img/brand/apple-icon.png',
  },
  openGraph: {
    title: 'FunnelBD — Crafting Your Sales Funnel',
    description: 'এক ক্লিকে ল্যান্ডিং পেজ, অর্ডার ম্যানেজমেন্ট, পিক্সেল ও কুরিয়ার — মাসিক সাবস্ক্রিপশনে।',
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
          href="https://fonts.googleapis.com/css2?family=Baloo+Da+2:wght@400;500;600;700;800&family=Hind+Siliguri:wght@400;500;600;700&family=Noto+Sans+Bengali:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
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

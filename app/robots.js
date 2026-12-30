// Phase 76 — SEO: crawl the marketing site, keep app/preview out.
export default function robots() {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/dashboard', '/super', '/preview', '/api', '/s/'] }],
    sitemap: 'https://www.funnelbd.com/sitemap.xml',
  };
}

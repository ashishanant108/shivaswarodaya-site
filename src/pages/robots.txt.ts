// robots.txt, pointing to the sitemap. While the review site is not to be indexed
// (PUBLIC_NOINDEX=true), every page also carries a noindex tag.
import type { APIRoute } from 'astro';
export const GET: APIRoute = ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const map = new URL(`${base}sitemap-index.xml`, site).href;
  return new Response(`User-agent: *\nAllow: /\nDisallow: ${base}learn/\n\nSitemap: ${map}\n`, { headers: { 'Content-Type': 'text/plain' } });
};

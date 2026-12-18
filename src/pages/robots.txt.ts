import type { APIRoute } from 'astro';

// Chạy theo yêu cầu để luôn ghi đúng tên miền đang dùng.
export const prerender = false;

export const GET: APIRoute = ({ url }) =>
  new Response(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${url.origin}/sitemap.xml\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });

import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';

// Địa chỉ trang, ví dụ https://studio-huong.ten-tai-khoan.workers.dev
// Đặt biến SITE_URL trong phần cài đặt build của Cloudflare, hoặc điền vào đây.
const SITE_URL = process.env.SITE_URL || undefined;

export default defineConfig({
  site: SITE_URL,
  session: false,
  adapter: cloudflare({ imageService: 'passthrough' }),
  build: { inlineStylesheets: 'always' },
  // Không nhúng script vào HTML để CSP chặn được mọi script lạ.
  vite: { plugins: [tailwindcss()], build: { assetsInlineLimit: 0 } },
});

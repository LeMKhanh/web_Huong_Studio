import { bindings, defineConfig } from 'cf/config';

// ADMIN_PASSWORD, SESSION_SECRET, GITHUB_TOKEN... là secret, không khai giá trị ở đây.
export default defineConfig({
  worker: {
    name: 'web-huong-studio',
    compatibilityDate: '2026-09-23',
    env: {
      ADMIN_USERNAME: bindings.secret(),
      ADMIN_PASSWORD: bindings.secret(),
      SESSION_SECRET: bindings.secret(),
      GITHUB_TOKEN: bindings.secret(),
      GITHUB_REPO: bindings.secret(),
      GITHUB_BRANCH: bindings.secret(),
      // Chỉ có giá trị khi chạy `npm run demo` với GitHub giả lập.
      GITHUB_API_URL: bindings.text(process.env.GITHUB_API_URL ?? ''),
      LOGIN_LIMITER: bindings.rateLimit({ namespace: '1997', simple: { limit: 8, period: 60 } }),
    },
  },
});

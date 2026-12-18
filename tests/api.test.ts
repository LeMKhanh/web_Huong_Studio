import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Env, handleAdmin } from '../src/lib/api.ts';
import { sessionCookies } from '../src/lib/auth.ts';
import type { Site } from '../src/lib/content.ts';
import { FakeGitHub } from './fake-github.ts';

const ORIGIN = 'https://studio.test';
const WEBP = Buffer.from('RIFF\x24\0\0\0WEBPVP8 nội dung ảnh giả').toString('base64');
const SITE = readFileSync('content/site.json', 'utf8');
const env: Env = {
  ADMIN_USERNAME: 'admin',
  ADMIN_PASSWORD: 'mat-khau-test',
  SESSION_SECRET: 'x'.repeat(32),
  GITHUB_TOKEN: 'token-bi-mat',
  GITHUB_REPO: 'a/b',
  GITHUB_BRANCH: 'main',
};

let github: FakeGitHub;
let cookie: string;

function call(action: string, body?: unknown, options: { cookie?: string; origin?: string | null; env?: Env; method?: string } = {}) {
  const headers = new Headers();
  if (options.cookie !== '') headers.set('cookie', options.cookie ?? cookie);
  if (options.origin !== null) headers.set('origin', options.origin ?? ORIGIN);
  const request = new Request(`${ORIGIN}/api/admin/${action}`, {
    method: options.method ?? (body === undefined ? 'GET' : 'POST'),
    headers,
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  return handleAdmin(action, request, options.env ?? env);
}
const load = async () => (await (await call('content')).json()) as { content: Site; commit: string };
const cookieFrom = (cookies: string[]) => cookies.map((c) => c.split(';')[0]).join('; ');

beforeEach(async () => {
  github = new FakeGitHub({ 'content/site.json': SITE, 'src/a.ts': 'giữ nguyên' });
  vi.stubGlobal('fetch', (input: RequestInfo, init?: RequestInit) => github.handle(new Request(input, init)));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  cookie = cookieFrom(await sessionCookies({ username: 'admin', password: 'mat-khau-test', secret: 'x'.repeat(32) }));
});

describe('đăng nhập', () => {
  it('đúng thì nhận cookie an toàn và dùng được', async () => {
    const response = await call('login', { username: 'admin', password: 'mat-khau-test' }, { cookie: '' });
    expect(response.status).toBe(200);
    const cookies = response.headers.getSetCookie();
    expect(cookies[0]).toMatch(/HttpOnly; Secure; SameSite=Strict/);
    expect((await call('session', undefined, { cookie: cookieFrom(cookies) })).status).toBe(200);
  });

  it('sai tên hoặc mật khẩu thì 401', async () => {
    for (const body of [{ username: 'admin', password: 'sai' }, { username: 'x', password: 'mat-khau-test' }, {}])
      expect((await call('login', body, { cookie: '' })).status).toBe(401);
  });

  it('thử quá nhiều lần thì 429', async () => {
    const limited = { ...env, LOGIN_LIMITER: { limit: async () => ({ success: false }) } };
    expect((await call('login', { username: 'admin', password: 'mat-khau-test' }, { env: limited })).status).toBe(429);
  });

  it('chưa cài đặt đủ biến thì từ chối, không cho vào', async () => {
    for (const missing of [{ ADMIN_PASSWORD: '' }, { SESSION_SECRET: 'ngan' }])
      expect((await call('login', { username: 'admin', password: '' }, { env: { ...env, ...missing } })).status).toBe(503);
  });

  it('mọi API khác đều cần phiên', async () => {
    for (const [action, body] of [['session'], ['content'], ['logout', {}], ['image', WEBP], ['save', {}]] as const)
      expect((await call(action, body, { cookie: '' })).status, action).toBe(401);
  });

  it('từ chối phiên giả, phiên hết hạn và phiên cũ sau khi đổi mật khẩu', async () => {
    const tampered = cookie.replace(/sh_session=\d+/, 'sh_session=9999999999999');
    expect((await call('session', undefined, { cookie: tampered })).status).toBe(401);
    const eightDaysAgo = Date.now() - 8 * 86400_000;
    const old = await sessionCookies({ username: 'admin', password: 'mat-khau-test', secret: 'x'.repeat(32) }, eightDaysAgo);
    expect((await call('session', undefined, { cookie: cookieFrom(old) })).status).toBe(401);
    expect((await call('session', undefined, { env: { ...env, ADMIN_PASSWORD: 'moi' } })).status).toBe(401);
  });

  it('chặn yêu cầu POST từ trang khác', async () => {
    for (const origin of ['https://xau.test', null])
      expect((await call('save', {}, { origin })).status).toBe(403);
  });
});

describe('lưu', () => {
  const upload = async () => (await (await call('image', WEBP)).json()) as { path: string; sha: string; signature: string };

  it('một dòng chữ và hai ảnh tạo đúng một commit, không đụng file khác', async () => {
    const { content, commit } = await load();
    const images = [await upload(), await upload()];
    content.hero.title = 'Tiêu đề mới';
    content.hero.image = { ...content.hero.image, src: images[0]!.path, small: images[1]!.path, sample: false };
    expect((await call('save', { content, commit, images })).status).toBe(200);

    expect(github.history()).toHaveLength(2);
    expect(github.history()[0]!.message).toBe('content: cập nhật từ trang quản trị');
    expect(JSON.parse(github.read('content/site.json')!).hero.title).toBe('Tiêu đề mới');
    expect([...github.files().keys()].sort()).toEqual(
      ['content/site.json', 'src/a.ts', ...images.map((i) => `public${i.path}`)].sort(),
    );
  });

  it('xóa file ảnh không còn dùng, kể cả khi file đã mất sẵn', async () => {
    const site = JSON.parse(SITE) as Site;
    site.hero.image.src = '/uploads/cu.webp';
    site.hero.image.small = '/uploads/da-mat.webp';
    github.push({ 'content/site.json': JSON.stringify(site), 'public/uploads/cu.webp': 'x', 'public/uploads/khac.webp': 'y' }, 'có ảnh');
    const { content, commit } = await load();
    content.hero.image.src = content.hero.image.small = '';
    expect((await call('save', { content, commit, images: [] })).status).toBe(200);
    expect(github.files().has('public/uploads/cu.webp')).toBe(false);
    expect(github.files().has('public/uploads/khac.webp')).toBe(true);
  });

  it('người lưu sau nhận 409, không ghi đè', async () => {
    const [a, b] = [await load(), await load()];
    a.content.hero.title = 'Của A';
    b.content.hero.title = 'Của B';
    expect((await call('save', { ...a, images: [] })).status).toBe(200);
    expect((await call('save', { ...b, images: [] })).status).toBe(409);
    expect(JSON.parse(github.read('content/site.json')!).hero.title).toBe('Của A');
  });

  it('có người commit chen vào đúng lúc lưu cũng là 409', async () => {
    const { content, commit } = await load();
    github.beforeUpdate = () => github.push({ 'src/a.ts': 'mới' }, 'chen vào');
    expect((await call('save', { content, commit, images: [] })).status).toBe(409);
    expect(github.read('src/a.ts')).toBe('mới');
  });

  it('không cho tự chọn đường dẫn ghi file', async () => {
    const { content, commit } = await load();
    const good = await upload();
    for (const path of ['/uploads/../../src/a.ts', '/uploads/khac.webp', '/../.github/workflows/x.yml'])
      expect((await call('save', { content, commit, images: [{ ...good, path }] })).status, path).toBe(400);
    expect(github.history()).toHaveLength(1);
  });

  it('từ chối nội dung sai schema', async () => {
    const bad: ((s: Site) => void)[] = [
      (s) => (s.hero.image.src = 'https://xau.test/a.webp'),
      (s) => (s.hero.image.src = '/uploads/../a.webp'),
      (s) => (s.contact.facebook = 'javascript:alert(1)'),
      (s) => (s.contact.maps = 'http://maps.test'),
      (s) => (s.people[0]!.phone = '123'),
      (s) => (s.hero.title = ''),
      (s) => s.services.push(s.services[0]!),
    ];
    for (const change of bad) {
      const { content, commit } = await load();
      change(content);
      expect((await call('save', { content, commit, images: [] })).status, String(change)).toBe(422);
    }
  });
});

describe('ảnh', () => {
  const base64 = (text: string) => Buffer.from(text, 'latin1').toString('base64');

  it('nhận JPEG, PNG, WebP theo chữ ký file và tự đặt tên', async () => {
    for (const [data, ext] of [[WEBP, 'webp'], [base64('\xff\xd8\xff\xe0aaaaaaaaaaaa'), 'jpg'], [base64('\x89PNG\r\n\x1a\naaaaaaaa'), 'png']]) {
      const body = (await (await call('image', data)).json()) as { path: string };
      expect(body.path).toMatch(new RegExp(`^/uploads/\\d{8}-[a-f0-9-]{13}\\.${ext}$`));
    }
  });

  it('từ chối SVG, HTML và dữ liệu rác', async () => {
    for (const data of [base64('<svg xmlns="http://www.w3.org/2000/svg">'), base64('<!doctype html><script>'), '%%%'])
      expect((await call('image', data)).status).toBe(415);
  });

  it('từ chối ảnh quá 5 MB', async () => {
    expect((await call('image', WEBP + 'A'.repeat(7 * 1024 * 1024))).status).toBe(413);
  });
});

it('lỗi GitHub trả lời dễ hiểu và không lộ token', async () => {
  for (const status of [401, 500]) {
    github.failWith = status;
    const response = await call('content');
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain('token-bi-mat');
  }
});

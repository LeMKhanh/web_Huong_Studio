export interface AuthConfig {
  username: string;
  password: string;
  secret: string;
}

export const SESSION_COOKIE = 'sh_session';
/** Cookie không bí mật, chỉ để trang biết có nên tải trình chỉnh sửa hay không. */
export const HINT_COOKIE = 'sh_admin';
const MAX_AGE = 7 * 24 * 60 * 60;

const encoder = new TextEncoder();

async function hmac(key: string, message: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(message)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Khóa ký gồm cả mật khẩu: đổi mật khẩu thì mọi phiên cũ mất hiệu lực.
const signingKey = (c: AuthConfig) => JSON.stringify([c.secret, c.username, c.password]);

export async function checkCredentials(c: AuthConfig, username: string, password: string) {
  const [expected, actual] = await Promise.all([
    hmac(c.secret, JSON.stringify([c.username, c.password])),
    hmac(c.secret, JSON.stringify([username, password])),
  ]);
  return safeEqual(expected, actual);
}

export async function sign(c: AuthConfig, purpose: string, value: string) {
  return hmac(signingKey(c), `${purpose}:${value}`);
}

export async function verify(c: AuthConfig, purpose: string, value: string, signature: string) {
  return safeEqual(await sign(c, purpose, value), signature);
}

export async function sessionCookies(c: AuthConfig, now = Date.now()): Promise<string[]> {
  const expires = String(now + MAX_AGE * 1000);
  const token = `${expires}.${await sign(c, 'session', expires)}`;
  return [
    `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Strict`,
    `${HINT_COOKIE}=1; Path=/; Max-Age=${MAX_AGE}; Secure; SameSite=Strict`,
  ];
}

export const clearedCookies = () => [
  `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`,
  `${HINT_COOKIE}=; Path=/; Max-Age=0; Secure; SameSite=Strict`,
];

export async function hasSession(c: AuthConfig, request: Request, now = Date.now()) {
  const cookie = request.headers.get('cookie') ?? '';
  const token = cookie.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`))?.[1];
  const [expires, signature] = token?.split('.') ?? [];
  if (!expires || !signature || !/^\d+$/.test(expires)) return false;
  return Number(expires) > now && (await verify(c, 'session', expires, signature));
}

import {
  type AuthConfig,
  checkCredentials,
  clearedCookies,
  hasSession,
  sessionCookies,
  sign,
  verify,
} from './auth.ts';
import { parseSite, uploadsIn } from './content.ts';
import { ConflictError, GitHub, GitHubError } from './github.ts';

export interface Env {
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
  GITHUB_BRANCH?: string;
  /** Chỉ dùng khi chạy thử với GitHub giả lập. */
  GITHUB_API_URL?: string;
  LOGIN_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_JSON_BYTES = 1024 * 1024;
const COMMIT_MESSAGE = 'content: cập nhật từ trang quản trị';

class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function reply(status: number, data: object, cookies: string[] = []): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(JSON.stringify(data), { status, headers });
}

function authConfig(env: Env): AuthConfig {
  const { ADMIN_USERNAME, ADMIN_PASSWORD, SESSION_SECRET } = env;
  if (!ADMIN_USERNAME || !ADMIN_PASSWORD || !SESSION_SECRET || SESSION_SECRET.length < 32)
    throw new ApiError(503, 'Trang quản trị chưa được cài đặt xong. Xem phần "Đăng trang" trong README.');
  return { username: ADMIN_USERNAME, password: ADMIN_PASSWORD, secret: SESSION_SECRET };
}

function github(env: Env): GitHub {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO)
    throw new ApiError(503, 'Trang chưa được kết nối với GitHub nên chưa sửa được.');
  return new GitHub({
    token: env.GITHUB_TOKEN,
    repo: env.GITHUB_REPO,
    branch: env.GITHUB_BRANCH || 'main',
    api: env.GITHUB_API_URL,
  });
}

async function readBody(request: Request, maxBytes: number): Promise<string> {
  const tooLarge = new ApiError(413, 'Dữ liệu gửi lên lớn quá.');
  if (Number(request.headers.get('content-length') ?? 0) > maxBytes) throw tooLarge;
  const body = await request.text();
  if (body.length > maxBytes) throw tooLarge;
  return body;
}

async function readJson(request: Request, maxBytes: number): Promise<Record<string, unknown>> {
  try {
    const data: unknown = JSON.parse(await readBody(request, maxBytes));
    if (data && typeof data === 'object') return data as Record<string, unknown>;
  } catch (error) {
    if (error instanceof ApiError) throw error;
  }
  throw new ApiError(400, 'Dữ liệu gửi lên không đọc được.');
}

/** Nhận dạng ảnh bằng chữ ký file, không tin phần mở rộng hay Content-Type. */
export function imageExtension(base64: string): 'jpg' | 'png' | 'webp' | null {
  let head: string;
  try {
    head = atob(base64.slice(0, 24));
  } catch {
    return null;
  }
  if (head.startsWith('\xff\xd8\xff')) return 'jpg';
  if (head.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') return 'webp';
  return null;
}

async function login(request: Request, env: Env): Promise<Response> {
  const config = authConfig(env);
  if (env.LOGIN_LIMITER) {
    const key = request.headers.get('cf-connecting-ip') ?? 'local';
    if (!(await env.LOGIN_LIMITER.limit({ key })).success)
      throw new ApiError(429, 'Bạn thử nhiều lần quá. Chờ một phút rồi thử lại.');
  }
  const { username, password } = await readJson(request, 4096);
  const ok =
    typeof username === 'string' &&
    typeof password === 'string' &&
    (await checkCredentials(config, username.trim(), password));
  if (!ok) throw new ApiError(401, 'Tên đăng nhập hoặc mật khẩu chưa đúng.');
  return reply(200, { ok: true }, await sessionCookies(config));
}

async function readSite(env: Env): Promise<Response> {
  const repo = github(env);
  const commit = await repo.head();
  return reply(200, { commit, content: parseSite(await repo.readContent(commit)) });
}

async function uploadImage(request: Request, env: Env): Promise<Response> {
  const tooLarge = Math.ceil(MAX_IMAGE_BYTES / 3) * 4;
  const base64 = await readBody(request, tooLarge);
  const extension = imageExtension(base64);
  if (!extension) throw new ApiError(415, 'File này không phải ảnh JPEG, PNG hoặc WebP.');
  const sha = await github(env).createBlob(base64);
  const day = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const path = `/uploads/${day}-${crypto.randomUUID().slice(0, 13)}.${extension}`;
  return reply(200, { path, sha, signature: await sign(authConfig(env), 'image', `${path} ${sha}`) });
}

async function save(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request, MAX_JSON_BYTES);
  if (typeof body.commit !== 'string' || !/^[0-9a-f]{40}$/.test(body.commit))
    throw new ApiError(400, 'Dữ liệu gửi lên không hợp lệ.');

  let content;
  try {
    content = parseSite(body.content);
  } catch {
    throw new ApiError(422, 'Có nội dung chưa hợp lệ nên chưa lưu. Kiểm tra lại chỗ vừa sửa.');
  }
  const wanted = uploadsIn(content);

  // Chỉ nhận ảnh do chính server này đặt tên và ký.
  const config = authConfig(env);
  const images: { path: string; sha: string }[] = [];
  for (const item of Array.isArray(body.images) ? body.images : []) {
    const { path, sha, signature } = (item ?? {}) as Record<string, unknown>;
    if (
      typeof path !== 'string' ||
      typeof sha !== 'string' ||
      typeof signature !== 'string' ||
      !(await verify(config, 'image', `${path} ${sha}`, signature))
    )
      throw new ApiError(400, 'Ảnh gửi lên không hợp lệ.');
    if (wanted.has(path)) images.push({ path, sha });
  }

  const repo = github(env);
  if ((await repo.head()) !== body.commit) throw new ConflictError();
  const before = uploadsIn(parseSite(await repo.readContent(body.commit)));
  const commit = await repo.commit({
    base: body.commit,
    content: JSON.stringify(content, null, 2) + '\n',
    images,
    removed: [...before].filter((path) => !wanted.has(path)),
    message: COMMIT_MESSAGE,
  });
  return reply(200, { commit, content });
}

const ROUTES: Record<string, { method: string; open?: boolean; run: (r: Request, e: Env) => Promise<Response> }> = {
  login: { method: 'POST', open: true, run: login },
  logout: { method: 'POST', run: async () => reply(200, { ok: true }, clearedCookies()) },
  session: { method: 'GET', run: async () => reply(200, { ok: true }) },
  content: { method: 'GET', run: (_, env) => readSite(env) },
  image: { method: 'POST', run: uploadImage },
  save: { method: 'POST', run: save },
};

export async function handleAdmin(action: string, request: Request, env: Env): Promise<Response> {
  try {
    const route = Object.hasOwn(ROUTES, action) ? ROUTES[action] : undefined;
    if (!route) throw new ApiError(404, 'Không có chức năng này.');
    if (!route.open && !(await hasSession(authConfig(env), request)))
      throw new ApiError(401, 'Bạn cần đăng nhập lại.');
    if (request.method !== route.method) throw new ApiError(405, 'Yêu cầu không hợp lệ.');
    if (request.method === 'POST' && request.headers.get('origin') !== new URL(request.url).origin)
      throw new ApiError(403, 'Yêu cầu không đến từ trang này.');
    return await route.run(request, env);
  } catch (error) {
    if (error instanceof ApiError) return reply(error.status, { error: error.message });
    if (error instanceof ConflictError)
      return reply(409, { error: 'Nội dung trên trang vừa được thay đổi ở nơi khác.' });
    if (error instanceof GitHubError) {
      console.error('GitHub API lỗi, mã', error.status);
      return reply(502, {
        error: [401, 403, 404].includes(error.status)
          ? 'GitHub từ chối kết nối. Có thể mã kết nối (token) đã hết hạn, xem phần "Tạo token" trong README.'
          : 'Chưa kết nối được với GitHub. Chờ một chút rồi thử lại.',
      });
    }
    console.error('Lỗi không mong đợi:', error instanceof Error ? error.name : 'unknown');
    return reply(500, { error: 'Có lỗi ngoài ý muốn. Thử lại sau ít phút.' });
  }
}

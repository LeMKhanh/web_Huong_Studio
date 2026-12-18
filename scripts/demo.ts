// Chạy thử trang cùng GitHub giả lập: sửa và lưu thoải mái, không đụng tới GitHub thật.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { FakeGitHub } from '../tests/fake-github.ts';

const port = Number(process.env.FAKE_GITHUB_PORT ?? 4999);
const github = new FakeGitHub({ 'content/site.json': readFileSync('content/site.json', 'utf8') });

createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  // Địa chỉ phụ để xem lịch sử commit khi kiểm thử.
  if (req.url === '/_state') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(
      JSON.stringify({
        head: github.head,
        commits: github.history().map((c) => c.message),
        files: [...github.files().keys()],
        site: JSON.parse(github.read('content/site.json')!),
      }),
    );
  }
  if (req.url === '/_push') {
    github.push({ 'content/site.json': Buffer.concat(chunks).toString() }, 'người khác sửa');
    return res.end('ok');
  }
  const response = await github.handle(
    new Request(`http://localhost${req.url}`, {
      method: req.method,
      headers: req.headers as Record<string, string>,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    }),
  );
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
  if (req.method === 'PATCH') console.log(`[GitHub giả lập] đã có ${github.history().length - 1} lần lưu`);
}).listen(port, '127.0.0.1');

const command = process.argv[2] === 'preview' ? 'preview' : 'dev';
const site = spawn('npx', ['astro', command, ...process.argv.slice(3)], {
  stdio: 'inherit',
  env: {
    ...process.env,
    GITHUB_API_URL: `http://127.0.0.1:${port}`,
    ADMIN_USERNAME: process.env.ADMIN_USERNAME ?? 'admin',
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ?? '1',
    SESSION_SECRET: randomBytes(32).toString('hex'),
    GITHUB_TOKEN: 'gia-lap',
    GITHUB_REPO: 'gia/lap',
    GITHUB_BRANCH: 'main',
  },
});
site.on('exit', (code) => process.exit(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => site.kill(signal));

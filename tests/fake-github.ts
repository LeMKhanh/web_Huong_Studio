import { createHash, randomBytes } from 'node:crypto';

type Tree = Map<string, string>; // đường dẫn file sang SHA của blob
interface Commit {
  tree: string;
  parents: string[];
  message: string;
}

const sha = () => randomBytes(20).toString('hex');

/** Mô phỏng phần GitHub API mà trang dùng, lưu trong bộ nhớ. */
export class FakeGitHub {
  blobs = new Map<string, Buffer>();
  trees = new Map<string, Tree>();
  commits = new Map<string, Commit>();
  head: string;
  /** Gọi ngay trước khi cập nhật nhánh, để thử trường hợp có người chen vào. */
  beforeUpdate?: () => void;
  failWith?: number;

  constructor(files: Record<string, string>) {
    this.head = this.push(files, 'khởi tạo');
  }

  private addBlob(data: Buffer) {
    const id = createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex');
    this.blobs.set(id, data);
    return id;
  }

  /** Commit trực tiếp, giống như người khác vừa push. */
  push(files: Record<string, string>, message: string): string {
    const tree: Tree = new Map(this.head ? this.files() : []);
    for (const [path, text] of Object.entries(files)) tree.set(path, this.addBlob(Buffer.from(text)));
    const [treeId, commitId] = [sha(), sha()];
    this.trees.set(treeId, tree);
    this.commits.set(commitId, { tree: treeId, parents: this.head ? [this.head] : [], message });
    return (this.head = commitId);
  }

  files = (commit = this.head): Tree => this.trees.get(this.commits.get(commit)!.tree)!;
  read = (path: string) => this.blobs.get(this.files().get(path) ?? '')?.toString('utf8');
  history(): Commit[] {
    const out: Commit[] = [];
    for (let id: string | undefined = this.head; id; id = this.commits.get(id)!.parents[0]) out.push(this.commits.get(id)!);
    return out;
  }

  async handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/repos\/[^/]+\/[^/]+/, '');
    const route = `${request.method} ${path}`;
    const json = (data: unknown, status = 200) => Response.json(data, { status });
    const missing = () => json({ message: 'Not Found' }, 404);
    if (this.failWith) return json({ message: 'lỗi giả lập' }, this.failWith);
    if (!request.headers.get('authorization')?.startsWith('Bearer ')) return json({ message: 'Bad credentials' }, 401);

    if (route === 'GET /git/ref/heads/main') return json({ object: { sha: this.head } });
    if (route.startsWith('GET /git/commits/')) {
      const commit = this.commits.get(path.split('/').at(-1)!);
      return commit ? json({ tree: { sha: commit.tree } }) : missing();
    }
    if (route.startsWith('GET /contents/')) {
      const target = decodeURIComponent(path.slice('/contents/'.length));
      const files = this.files(url.searchParams.get('ref') ?? this.head);
      const blob = files.get(target);
      if (blob) return new Response(new Uint8Array(this.blobs.get(blob)!));
      const inside = [...files.keys()].filter((f) => f.startsWith(`${target}/`));
      return inside.length ? json(inside.map((f) => ({ name: f.slice(target.length + 1) }))) : missing();
    }

    const body = (await request.json()) as any;
    if (route === 'POST /git/blobs') return json({ sha: this.addBlob(Buffer.from(body.content, 'base64')) }, 201);
    if (route === 'POST /git/trees') {
      const tree: Tree = new Map(this.trees.get(body.base_tree));
      for (const entry of body.tree) {
        if (entry.sha === null) {
          if (!tree.delete(entry.path)) return json({ message: 'GitRPC::BadObjectState' }, 422);
        } else if (entry.content !== undefined) tree.set(entry.path, this.addBlob(Buffer.from(entry.content)));
        else if (this.blobs.has(entry.sha)) tree.set(entry.path, entry.sha);
        else return json({ message: 'tree.sha không tồn tại' }, 422);
      }
      const id = sha();
      this.trees.set(id, tree);
      return json({ sha: id }, 201);
    }
    if (route === 'POST /git/commits') {
      const id = sha();
      this.commits.set(id, { tree: body.tree, parents: body.parents, message: body.message });
      return json({ sha: id }, 201);
    }
    if (route === 'PATCH /git/refs/heads/main') {
      this.beforeUpdate?.();
      if (body.force) return json({ message: 'không bao giờ được force' }, 400);
      if (this.commits.get(body.sha)?.parents[0] !== this.head) return json({ message: 'Update is not a fast forward' }, 422);
      this.head = body.sha;
      return json({ object: { sha: this.head } });
    }
    return missing();
  }
}

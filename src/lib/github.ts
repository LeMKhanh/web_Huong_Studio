export interface GitHubConfig {
  token: string;
  repo: string;
  branch: string;
  /** Chỉ đổi khi chạy thử với GitHub giả lập. */
  api?: string;
  fetch?: typeof fetch;
}

export class GitHubError extends Error {
  constructor(readonly status: number) {
    super(`GitHub ${status}`);
  }
}
export class ConflictError extends Error {}

export const CONTENT_PATH = 'content/site.json';
const UPLOAD_DIR = 'public/uploads';

export class GitHub {
  private base: string;
  private doFetch: typeof fetch;

  constructor(private config: GitHubConfig) {
    this.base = `${config.api || 'https://api.github.com'}/repos/${config.repo}`;
    this.doFetch = config.fetch ?? ((input, init) => fetch(input, init));
  }

  private async call(path: string, init: { method?: string; body?: unknown; raw?: boolean } = {}) {
    let response: Response;
    try {
      response = await this.doFetch(this.base + path, {
        method: init.method ?? 'GET',
        headers: {
          Authorization: `Bearer ${this.config.token}`,
          Accept: init.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'website-editor',
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: init.body ? JSON.stringify(init.body) : undefined,
      });
    } catch {
      throw new GitHubError(0);
    }
    if (!response.ok) throw new GitHubError(response.status);
    return response;
  }

  private async json<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
    return (await this.call(path, init)).json() as Promise<T>;
  }

  async head(): Promise<string> {
    const ref = await this.json<{ object: { sha: string } }>(`/git/ref/heads/${this.config.branch}`);
    return ref.object.sha;
  }

  async readContent(commit: string): Promise<unknown> {
    return (await this.call(`/contents/${CONTENT_PATH}?ref=${commit}`, { raw: true })).json();
  }

  async createBlob(base64: string): Promise<string> {
    const body = { content: base64, encoding: 'base64' };
    return (await this.json<{ sha: string }>('/git/blobs', { method: 'POST', body })).sha;
  }

  private async listUploads(commit: string): Promise<Set<string>> {
    try {
      const files = await this.json<{ name: string }[]>(`/contents/${UPLOAD_DIR}?ref=${commit}`);
      return new Set(files.map((f) => `/uploads/${f.name}`));
    } catch (error) {
      if (error instanceof GitHubError && error.status === 404) return new Set();
      throw error;
    }
  }

  /** Gộp nội dung, ảnh mới và ảnh cần xóa vào đúng một commit. */
  async commit(input: {
    base: string;
    content: string;
    images: { path: string; sha: string }[];
    removed: string[];
    message: string;
  }): Promise<string> {
    if ((await this.head()) !== input.base) throw new ConflictError();

    const file = { mode: '100644', type: 'blob' };
    const tree: object[] = [
      { path: CONTENT_PATH, ...file, content: input.content },
      ...input.images.map((i) => ({ path: `public${i.path}`, ...file, sha: i.sha })),
    ];
    if (input.removed.length) {
      // GitHub báo lỗi nếu xóa file không tồn tại, nên chỉ xóa file đang có.
      const existing = await this.listUploads(input.base);
      for (const path of input.removed)
        if (existing.has(path)) tree.push({ path: `public${path}`, ...file, sha: null });
    }

    const parent = await this.json<{ tree: { sha: string } }>(`/git/commits/${input.base}`);
    const newTree = await this.json<{ sha: string }>('/git/trees', {
      method: 'POST',
      body: { base_tree: parent.tree.sha, tree },
    });
    const commit = await this.json<{ sha: string }>('/git/commits', {
      method: 'POST',
      body: { message: input.message, tree: newTree.sha, parents: [input.base] },
    });
    try {
      await this.json(`/git/refs/heads/${this.config.branch}`, {
        method: 'PATCH',
        body: { sha: commit.sha, force: false },
      });
    } catch (error) {
      // Có người commit chen vào giữa: GitHub từ chối vì không phải fast-forward.
      if (error instanceof GitHubError && (error.status === 422 || error.status === 409))
        throw new ConflictError();
      throw error;
    }
    return commit.sha;
  }
}

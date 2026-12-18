import './editor.css';
import { html, raw } from '../components/html.ts';
import { renderPage } from '../components/page.ts';
import type { Service, Site, SiteImage } from '../lib/content.ts';
import { type FieldKind, cleanField } from '../lib/fields.ts';
import { RequestError, request } from './api.ts';
import { type PreparedImage, prepareImage, toBase64 } from './images.ts';
import { countChanges, getAt, merge, setAt } from './tree.ts';

interface Uploaded {
  path: string;
  sha: string;
  signature: string;
}
interface PendingFile {
  blob: Blob;
  uploaded?: Uploaded;
}
interface Loaded {
  content: Site;
  commit: string;
}

const root = document.getElementById('trang')!;
const bar = document.createElement('div');
/** Ảnh mới chọn, khóa là đường dẫn tạm dạng /uploads/pending-... */
const pending = new Map<string, PendingFile>();
/** Đường dẫn ảnh sang ảnh đang có trong trình duyệt (chưa đăng hoặc vừa đăng). */
const localUrls = new Map<string, string>();

let base: Site;
let draft: Site;
let commit: string;
let busy = false;
let openField: { path: string; commit: () => boolean; cancel: () => void } | null = null;

const newId = () => crypto.randomUUID().slice(0, 8);
const changes = () => countChanges(base, draft);

// ---------- Vẽ trang ----------

function render(focus?: string) {
  openField = null;
  const filter = root.querySelector<HTMLElement>('[data-filter][aria-pressed="true"]')?.dataset.filter;
  const scroll = window.scrollY;
  root.innerHTML = renderPage(draft, { edit: true, url: (src) => localUrls.get(src) ?? src });
  if (filter) root.querySelector<HTMLElement>(`[data-filter="${filter}"]`)?.click();
  window.scrollTo({ top: scroll, behavior: 'instant' });
  if (focus) root.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
  renderBar();
}

type Notice = { text: string; action?: 'save' | 'merge' | 'login' | 'load'; tone?: 'error' | 'ok' };
let notice: Notice | null = null;

function renderBar() {
  const n = draft ? changes() : 0;
  const status = busy ? 'Đang lưu, đừng đóng trang...' : n ? `Có ${n} thay đổi chưa lưu` : 'Bấm bút chì để sửa';
  const disabled = busy ? raw('disabled') : '';
  const ACTIONS = {
    save: html`<button type="button" data-bar="save">Thử lại</button>`,
    merge: html`<button type="button" data-bar="merge">Tải bản mới, giữ phần tôi đang sửa</button>`,
    login: html`<a href="/admin/" target="_blank">Đăng nhập ở tab mới</a><button type="button" data-bar="${n ? 'save' : 'load'}">Thử lại</button>`,
    load: html`<button type="button" data-bar="load">Thử lại</button>`,
  };
  bar.innerHTML = html`
    ${notice ? html`<div class="ed-notice" data-tone="${notice.tone ?? ''}" role="status"><span>${notice.text}</span>${notice.action && !busy ? ACTIONS[notice.action] : ''}</div>` : ''}
    <div class="ed-row">
      <p role="status">${status}</p>
      ${n ? html`<button type="button" class="ed-primary" data-bar="save" ${disabled}>Lưu tất cả</button><button type="button" data-bar="discard" ${disabled}>Bỏ thay đổi</button>` : ''}
      <button type="button" data-bar="logout" ${disabled}>Đăng xuất</button>
    </div>`.text;
}

function say(next: Notice | null) {
  notice = next;
  renderBar();
}

function changed(focus?: string) {
  if (notice?.tone === 'ok') notice = null;
  render(focus);
}

// ---------- Hộp thoại ----------

function openDialog(content: string) {
  const box = document.createElement('dialog');
  box.className = 'ed-dialog';
  box.innerHTML = content;
  document.body.append(box);
  box.addEventListener('close', () => box.remove());
  box.showModal();
  return box;
}

function ask(question: string, yes: string): Promise<boolean> {
  const box = openDialog(
    html`<p>${question}</p>
      <form method="dialog" class="ed-row"><button value="no">Không</button><button value="yes" class="ed-danger">${yes}</button></form>`.text,
  );
  return new Promise((resolve) => box.addEventListener('close', () => resolve(box.returnValue === 'yes')));
}

// ---------- Sửa chữ tại chỗ ----------

function editText(path: string) {
  if (openField && !openField.commit()) return;
  // commit() có thể vừa vẽ lại trang, nên tìm phần tử sau đó.
  const target = root.querySelector<HTMLElement>(`[data-edit="${path}"]`);
  if (!target) return;
  const kind = target.dataset.kind as FieldKind;
  const required = 'required' in target.dataset;
  const pencil = root.querySelector<HTMLElement>(`[data-pencil="${path}"]`)!;
  const before = String(getAt(draft, path) ?? '');
  const back = `[data-pencil="${path}"]`;

  const form = document.createElement('form');
  form.className = 'ed-form';
  form.noValidate = true;
  const input = document.createElement(kind === 'phone' || kind === 'url' ? 'input' : 'textarea');
  input.value = before;
  input.setAttribute('aria-label', target.dataset.label ?? '');
  if (input instanceof HTMLInputElement) input.inputMode = kind === 'phone' ? 'tel' : 'url';
  const grow = () => {
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight + 4}px`;
  };
  const error = document.createElement('p');
  error.className = 'ed-error';
  error.setAttribute('role', 'alert');
  const buttons = document.createElement('span');
  buttons.className = 'ed-row';
  buttons.innerHTML = '<button class="ed-primary">Xong</button><button type="button" data-cancel>Hủy</button>';
  form.append(input, error, buttons);

  const finish = () => {
    const result = cleanField(kind, input.value, required);
    if ('error' in result) {
      error.textContent = result.error;
      input.focus();
      return false;
    }
    setAt(draft, path, result.value);
    changed(back);
    return true;
  };
  const cancel = () => render(back);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    finish();
  });
  form.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') cancel();
    // Ô một dòng: Enter là xong. event.isComposing: đang gõ dấu tiếng Việt thì bỏ qua.
    if (event.key === 'Enter' && kind !== 'text' && !event.isComposing) {
      event.preventDefault();
      finish();
    }
  });
  buttons.querySelector('[data-cancel]')!.addEventListener('click', cancel);
  input.addEventListener('input', grow);

  target.replaceWith(form);
  pencil.remove();
  openField = { path, commit: () => (input.value === before ? (render(), true) : finish()), cancel };
  grow();
  input.focus();
}

// ---------- Ảnh ----------

function addPending(image: PreparedImage): Omit<SiteImage, 'alt' | 'sample'> {
  const id = newId();
  const store = (blob: Blob, suffix: string) => {
    const path = `/uploads/pending-${id}${suffix}.${blob.type === 'image/jpeg' ? 'jpg' : 'webp'}`;
    pending.set(path, { blob });
    localUrls.set(path, URL.createObjectURL(blob));
    return path;
  };
  return { src: store(image.large, ''), small: store(image.small, '-nho'), width: image.width, height: image.height };
}

/** Đổi một ảnh, hoặc thêm ảnh vào thư viện khi path rỗng. */
function editImage(path: string) {
  if (openField && !openField.commit()) return;
  const adding = path === '';
  const image = adding ? null : (getAt(draft, path) as SiteImage);
  const itemPath = path.startsWith('gallery.') ? path.replace(/\.image$/, '') : '';
  const category = itemPath ? (getAt(draft, `${itemPath}.category`) as string) : draft.gallery.categories[0]?.id;
  const url = image?.src ? (localUrls.get(image.src) ?? image.src) : '';

  const box = openDialog(
    html`<form class="ed-fields">
      <h2>${adding ? 'Thêm ảnh' : 'Đổi ảnh'}</h2>
      <div class="ed-preview">${url ? html`<img src="${url}" alt="" />` : ''}</div>
      <label>Chọn ảnh từ máy<input type="file" name="file" accept="image/jpeg,image/png,image/webp" ${adding ? raw('multiple') : ''} /></label>
      ${adding ? '' : html`<label>Mô tả ảnh<input name="alt" maxlength="200" value="${image!.alt}" placeholder="Ví dụ: Cô dâu chú rể chụp ở Đà Lạt" /></label>`}
      ${
        adding || itemPath
          ? html`<label>Loại ảnh<select name="category">${draft.gallery.categories.map((c) => html`<option value="${c.id}" ${c.id === category ? raw('selected') : ''}>${c.name}</option>`)}</select></label>`
          : ''
      }
      <p class="ed-error" role="alert"></p>
      <div class="ed-row">
        <button class="ed-primary">Xong</button><button type="button" data-cancel>Hủy</button>
        ${!adding && !itemPath && image!.src ? html`<button type="button" class="ed-danger" data-clear>Bỏ ảnh này</button>` : ''}
      </div>
    </form>`.text,
  );
  const form = box.querySelector('form')!;
  const error = box.querySelector('.ed-error')!;
  const preview = box.querySelector('.ed-preview')!;
  const submit = box.querySelector<HTMLButtonElement>('.ed-primary')!;
  const fileInput = form.elements.namedItem('file') as HTMLInputElement;
  let prepared: PreparedImage[] = [];

  fileInput.addEventListener('change', async () => {
    prepared = [];
    error.textContent = '';
    preview.replaceChildren();
    submit.disabled = true;
    submit.textContent = 'Đang xử lý ảnh...';
    for (const file of fileInput.files ?? []) {
      try {
        const result = await prepareImage(file);
        prepared.push(result);
        const thumb = new Image();
        thumb.alt = '';
        thumb.src = URL.createObjectURL(result.small);
        preview.append(thumb);
      } catch {
        error.textContent = `Không đọc được ảnh "${file.name}". Hãy chọn ảnh JPG, PNG hoặc WebP.`;
      }
    }
    submit.disabled = false;
    submit.textContent = 'Xong';
  });

  box.querySelector('[data-cancel]')!.addEventListener('click', () => box.close());
  box.querySelector('[data-clear]')?.addEventListener('click', () => {
    setAt(draft, path, { src: '', small: '', width: 0, height: 0, alt: '', sample: false });
    box.close();
    changed(`[data-image="${path}"]`);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const chosen = String(data.get('category') ?? '');
    if (adding) {
      if (!prepared.length) {
        error.textContent = 'Bạn chưa chọn ảnh nào.';
        return;
      }
      const items = prepared.map((p) => ({ id: newId(), category: chosen, image: { ...addPending(p), alt: '', sample: false } }));
      draft.gallery.items.unshift(...items);
    } else {
      const alt = String(data.get('alt') ?? '').trim();
      const next = prepared[0] ? { ...addPending(prepared[0]), sample: false } : image!;
      setAt(draft, path, { ...next, alt });
      if (itemPath) setAt(draft, `${itemPath}.category`, chosen);
    }
    box.close();
    changed(adding ? '[data-add="gallery.items"]' : `[data-image="${path}"]`);
  });
}

// ---------- Danh sách và giá ----------

function addItem(list: string) {
  if (list === 'gallery.items') return editImage('');
  if (openField && !openField.commit()) return;
  const service: Service = {
    id: newId(),
    name: 'Dịch vụ mới',
    text: '',
    priceMode: 'contact',
    price: '',
    image: { src: '', small: '', width: 0, height: 0, alt: '', sample: false },
  };
  (getAt(draft, list) as Service[]).push(service);
  changed();
  editText(`${list}.@${service.id}.name`);
}

function moveItem(list: string, id: string, by: number) {
  if (openField && !openField.commit()) return;
  const items = getAt(draft, list) as { id: string }[];
  const from = items.findIndex((i) => i.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= items.length) return;
  items.splice(to, 0, ...items.splice(from, 1));
  changed(`[data-move="${by}"][data-id="${id}"]`);
}

async function removeItem(list: string, id: string, name: string) {
  if (openField && !openField.commit()) return;
  if (!(await ask(`Xóa "${name}"?`, 'Xóa'))) return;
  const items = getAt(draft, list) as { id: string }[];
  const at = items.findIndex((i) => i.id === id);
  if (at >= 0) items.splice(at, 1);
  changed();
}

function togglePrice(path: string) {
  if (openField && !openField.commit()) return;
  const show = getAt(draft, `${path}.priceMode`) !== 'show';
  setAt(draft, `${path}.priceMode`, show ? 'show' : 'contact');
  changed(`[data-price="${path}"]`);
  if (show && !getAt(draft, `${path}.price`)) editText(`${path}.price`);
}

// ---------- Tải và lưu ----------

function explain(error: unknown): Notice {
  const status = error instanceof RequestError ? error.status : -1;
  const message = error instanceof RequestError ? error.message : 'Có lỗi ngoài ý muốn.';
  const kept = changes() ? ' Phần bạn đang sửa vẫn còn nguyên.' : '';
  if (status === 401) return { tone: 'error', text: `Phiên đăng nhập đã hết hạn.${kept}`, action: 'login' };
  if (status === 409) return { tone: 'error', text: `${message}${kept}`, action: 'merge' };
  return { tone: 'error', text: `${message}${kept}`, action: 'save' };
}

async function save() {
  if (busy || (openField && !openField.commit()) || !changes()) return;
  busy = true;
  notice = null;
  renderBar();
  root.inert = true;
  try {
    let text = JSON.stringify(draft);
    const images: Uploaded[] = [];
    for (const [path, file] of pending) {
      if (!text.includes(path)) continue;
      // Ảnh đã gửi ở lần lưu bị lỗi trước thì không gửi lại.
      file.uploaded ??= await request<Uploaded>('image', await toBase64(file.blob));
      images.push(file.uploaded);
      localUrls.set(file.uploaded.path, localUrls.get(path)!);
      text = text.replaceAll(path, file.uploaded.path);
    }
    const saved = await request<Loaded>(
      'save',
      JSON.stringify({ commit, content: JSON.parse(text), images }),
    );
    base = saved.content;
    draft = structuredClone(saved.content);
    commit = saved.commit;
    pending.clear();
    notice = { tone: 'ok', text: 'Đã lưu. Khách sẽ thấy thay đổi sau khoảng vài phút.' };
  } catch (error) {
    notice = explain(error);
  } finally {
    busy = false;
    root.inert = false;
    render();
  }
}

/** Có người lưu trước: lấy bản mới rồi đặt phần đang sửa lên trên, chưa lưu ngay. */
async function mergeLatest() {
  if (openField && !openField.commit()) return;
  try {
    const latest = await request<Loaded>('content');
    const { value, conflicts } = merge(base, withUploadedPaths(draft), latest.content);
    base = latest.content;
    draft = value;
    commit = latest.commit;
    notice = !changes()
      ? { tone: 'ok', text: 'Nội dung của bạn đã được lưu rồi.' }
      : conflicts
        ? { text: `Đã tải bản mới. Có ${conflicts} chỗ cả hai bên cùng sửa, đang giữ bản của bạn. Xem lại rồi bấm Lưu tất cả.` }
        : { text: 'Đã tải bản mới và giữ phần bạn đang sửa. Bấm Lưu tất cả để lưu.' };
  } catch (error) {
    const reason = explain(error);
    notice = { ...reason, action: reason.action === 'login' ? 'login' : 'merge' };
  }
  render();
}

/**
 * Nếu lần lưu trước thật ra đã thành công nhưng mất phản hồi, bản trên GitHub đã dùng
 * đường dẫn ảnh thật. Đổi sang đường dẫn đó để không hiểu nhầm là còn thay đổi.
 */
function withUploadedPaths(site: Site): Site {
  let text = JSON.stringify(site);
  // Duyệt trên bản sao, vì vòng lặp có thêm khóa mới vào chính `pending`.
  for (const [path, file] of [...pending]) {
    if (!file.uploaded || file.uploaded.path === path || !text.includes(path)) continue;
    text = text.replaceAll(path, file.uploaded.path);
    pending.delete(path);
    pending.set(file.uploaded.path, file);
  }
  return JSON.parse(text) as Site;
}

async function load() {
  try {
    const loaded = await request<Loaded>('content');
    base = loaded.content;
    draft = structuredClone(loaded.content);
    commit = loaded.commit;
    notice = null;
    render();
  } catch (error) {
    if (error instanceof RequestError && error.status === 401) {
      document.cookie = 'sh_admin=; Path=/; Max-Age=0; Secure; SameSite=Strict';
      bar.remove();
      document.body.classList.remove('ed-on');
      return;
    }
    say({ tone: 'error', text: error instanceof Error ? error.message : 'Chưa tải được nội dung.', action: 'load' });
  }
}

async function logout() {
  if (changes() && !(await ask('Bạn còn thay đổi chưa lưu. Đăng xuất và bỏ các thay đổi đó?', 'Đăng xuất'))) return;
  try {
    await request('logout', '');
  } catch (error) {
    // Phiên đã hết hạn thì coi như đã đăng xuất.
    if (!(error instanceof RequestError && error.status === 401)) return say({ tone: 'error', text: 'Chưa đăng xuất được, kiểm tra mạng rồi thử lại.' });
    document.cookie = 'sh_admin=; Path=/; Max-Age=0; Secure; SameSite=Strict';
  }
  window.removeEventListener('beforeunload', warnBeforeLeaving);
  location.reload();
}

async function discard() {
  if (!(await ask('Bỏ tất cả thay đổi chưa lưu?', 'Bỏ thay đổi'))) return;
  draft = structuredClone(base);
  notice = null;
  render();
}

function warnBeforeLeaving(event: BeforeUnloadEvent) {
  if (draft && (changes() || openField)) event.preventDefault();
}

export function start() {
  bar.className = 'ed-bar';
  bar.innerHTML = '<p role="status">Đang mở chế độ chỉnh sửa...</p>';
  document.body.append(bar);
  document.body.classList.add('ed-on');

  root.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest('button');
    if (!button) return;
    const { pencil, image, add, move, remove, price, list, id, name } = button.dataset;
    if (pencil) editText(pencil);
    else if (image) editImage(image);
    else if (add) addItem(add);
    else if (price) togglePrice(price);
    else if (move && list && id) moveItem(list, id, Number(move));
    else if (remove !== undefined && list && id) void removeItem(list, id, name ?? '');
  });
  bar.addEventListener('click', (event) => {
    const action = (event.target as HTMLElement).closest<HTMLElement>('[data-bar]')?.dataset.bar;
    if (action === 'save') void save();
    if (action === 'discard') void discard();
    if (action === 'logout') void logout();
    if (action === 'merge') void mergeLatest();
    if (action === 'load') void load();
  });
  // Ảnh vừa lưu cần vài phút mới có trên trang; nói rõ thay vì hiện ảnh vỡ.
  root.addEventListener(
    'error',
    (event) => {
      const image = event.target;
      if (!(image instanceof HTMLImageElement) || !image.src.includes('/uploads/')) return;
      const note = document.createElement('span');
      note.className = 'ed-waiting';
      note.textContent = 'Ảnh đã lưu, đang chờ đăng lên';
      image.replaceWith(note);
    },
    true,
  );
  window.addEventListener('beforeunload', warnBeforeLeaving);
  void load();
}

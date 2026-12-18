import type { FieldKind } from '../lib/fields.ts';
import type { SiteImage } from '../lib/content.ts';

/** Chuỗi HTML đã an toàn. Mọi giá trị khác đưa vào html`` đều bị escape. */
export class Html {
  constructor(readonly text: string) {}
  toString() {
    return this.text;
  }
}

type Value = Html | string | number | false | null | undefined | Value[];

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ENTITIES[c]!);

function toText(value: Value): string {
  if (value instanceof Html) return value.text;
  if (Array.isArray(value)) return value.map(toText).join('');
  if (value === false || value == null) return '';
  return escapeHtml(String(value));
}

export const raw = (text: string) => new Html(text);
export const html = (parts: TemplateStringsArray, ...values: Value[]) =>
  new Html(parts.reduce((out, part, i) => out + toText(values[i - 1]) + part));

export interface View {
  /** Chế độ quản trị: hiện bút chì và các ô còn trống. */
  edit: boolean;
  labels: { sample: string; noImage: string };
  /** Đổi đường dẫn ảnh chưa đăng sang ảnh đang có trong trình duyệt. */
  url: (src: string) => string;
}

const icon = (path: string, size = 20) =>
  raw(
    `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0">${path}</svg>`,
  );

export const ICONS = {
  phone: icon('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.5 2.8.6a2 2 0 0 1 1.7 2.1z"/>'),
  chat: icon('<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.7A8.4 8.4 0 1 1 21 11.5z"/>'),
  map: icon('<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>'),
  pencil: icon('<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>', 18),
  close: icon('<path d="M18 6 6 18M6 6l12 12"/>', 24),
  left: icon('<path d="m15 18-6-6 6-6"/>', 28),
  right: icon('<path d="m9 18 6-6-6-6"/>', 28),
};

interface FieldOptions {
  label: string;
  kind?: FieldKind;
  required?: boolean;
  /** Cách hiện giá trị cho người xem, ví dụ số điện thoại có dấu cách. */
  shown?: string;
}

/** Chữ sửa được. Với khách chỉ là chữ thường; với admin có bút chì ở cuối. */
export function field(view: View, path: string, value: string, options: FieldOptions): Html {
  if (!view.edit) return html`${options.shown ?? value}`;
  return html`<span
      data-edit="${path}"
      data-kind="${options.kind ?? 'line'}"
      data-label="${options.label}"
      ${options.required ? raw('data-required') : ''}
      class="${value ? '' : 'ed-empty'}"
      >${value ? (options.shown ?? value) : 'Chưa có, bấm để thêm'}</span
    ><button type="button" class="ed-pencil" data-pencil="${path}" aria-label="Sửa ${options.label}" title="Sửa ${options.label}">${ICONS.pencil}</button>`;
}

interface PictureOptions {
  label: string;
  frame?: string;
  sizes: string;
  eager?: boolean;
  /** Giữ tỉ lệ gốc thay vì cắt theo khung. */
  natural?: boolean;
}

/** Riêng phần ảnh và nhãn, không có nút sửa. */
export function pictureFrame(view: View, image: SiteImage, options: PictureOptions): Html {
  const longest = Math.max(image.width, image.height);
  const smallWidth = longest > 800 ? Math.round((image.width * 800) / longest) : image.width;
  const srcset =
    image.small && smallWidth
      ? `${view.url(image.small)} ${smallWidth}w, ${view.url(image.src)} ${image.width}w`
      : '';
  return html`<span class="relative block overflow-hidden bg-blush-deep ${options.frame ?? ''}">
    ${
      image.src
        ? html`<img
            src="${view.url(image.small || image.src)}"
            ${srcset ? html`srcset="${srcset}" sizes="${options.sizes}"` : ''}
            ${image.width ? html`width="${image.width}" height="${image.height}"` : ''}
            alt="${image.alt}"
            ${options.eager ? raw('fetchpriority="high"') : raw('loading="lazy" decoding="async"')}
            class="block w-full ${options.natural ? 'h-auto' : 'h-full object-cover'}"
          />`
        : html`<span class="grid h-full min-h-20 w-full place-items-center p-2 text-center text-sm text-ink-soft">${view.labels.noImage}</span>`
    }
    ${image.src && image.sample ? html`<span class="absolute bottom-0 left-0 bg-ink/80 px-1.5 py-0.5 text-xs text-white">${view.labels.sample}</span>` : ''}
  </span>`;
}

export const imageButton = (view: View, path: string, label: string) =>
  view.edit
    ? html`<button type="button" class="ed-image" data-image="${path}" aria-label="Đổi ảnh ${label}">${ICONS.pencil} Đổi ảnh</button>`
    : '';

/** Ảnh sửa được: với admin có nút bút chì ngay bên dưới. */
export const picture = (view: View, path: string, image: SiteImage, options: PictureOptions) =>
  html`${pictureFrame(view, image, options)}${imageButton(view, path, options.label)}`;

/** Nút đổi thứ tự và xóa của một mục trong danh sách. */
export const itemTools = (view: View, list: string, id: string, index: number, count: number, label: string) =>
  view.edit
    ? html`<span class="ed-tools">
        <button type="button" data-move="-1" data-list="${list}" data-id="${id}" ${index === 0 ? raw('disabled') : ''} aria-label="Đưa ${label} lên trước">↑</button>
        <button type="button" data-move="1" data-list="${list}" data-id="${id}" ${index === count - 1 ? raw('disabled') : ''} aria-label="Đưa ${label} ra sau">↓</button>
        <button type="button" data-remove data-list="${list}" data-id="${id}" data-name="${label}">Xóa</button>
      </span>`
    : '';

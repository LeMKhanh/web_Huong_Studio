import type { Service, Site } from '../lib/content.ts';
import { formatPhone } from '../lib/fields.ts';
import {
  type Html,
  ICONS,
  type View,
  field,
  html,
  imageButton,
  itemTools,
  picture,
  pictureFrame,
  raw,
} from './html.ts';
import { LOGO_SVG } from './logo.ts';

type Person = Site['people'][number];
type Group = Site['services'][number];

const BUTTON =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 font-semibold transition-colors';
const SOLID = `${BUTTON} bg-lacquer text-white hover:bg-lacquer-deep`;
const OUTLINE = `${BUTTON} border border-lacquer text-lacquer hover:bg-lacquer hover:text-white`;
const ON_DARK = `${BUTTON} bg-white text-lacquer-deep hover:bg-blush`;
const ON_DARK_OUTLINE = `${BUTTON} border border-white/70 text-white hover:bg-white hover:text-lacquer-deep`;
const HEADING = 'font-display text-[1.75rem] leading-tight text-balance sm:text-4xl';
const WRAP = 'mx-auto w-full max-w-6xl px-4 sm:px-6';

const tel = (phone: string) => `tel:${phone}`;
const zalo = (phone: string) => `https://zalo.me/${phone}`;
const givenName = (person: Person) => person.name.split(' ').at(-1) ?? person.name;

export const mapsUrl = (site: Site) =>
  site.contact.maps ||
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.contact.address)}`;

function personButtons(site: Site, person: Person, dark = false): Html {
  return html`<span class="flex flex-wrap gap-2">
    <a class="${dark ? ON_DARK : SOLID}" href="${tel(person.phone)}">${ICONS.phone} Gọi ${formatPhone(person.phone)}</a>
    <a class="${dark ? ON_DARK_OUTLINE : OUTLINE}" href="${zalo(person.phone)}" target="_blank" rel="noopener" aria-label="${site.labels.zalo} ${person.name}">${ICONS.chat} Zalo</a>
  </span>`;
}

/** Nút chung: mở hộp chọn người phụ trách. Không có JavaScript thì cuộn tới phần liên hệ. */
const chooseButton = (site: Site, kind: 'call' | 'zalo', style: string) =>
  html`<a class="${style}" href="#lien-he" data-choose="${kind}">${kind === 'call' ? ICONS.phone : ICONS.chat} ${kind === 'call' ? site.labels.call : site.labels.zalo}</a>`;

function header(site: Site, view: View): Html {
  const links = [
    ['#dich-vu', site.labels.services],
    ['#thu-vien', site.gallery.title],
    ['#gioi-thieu', site.labels.about],
    ['#lien-he', site.labels.contact],
  ] as const;
  const logo = site.brand.logo;
  return html`<header class="sticky top-0 z-30 border-b border-line bg-paper">
    <div class="${WRAP} flex min-h-16 items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2">
        <a href="#dau-trang" class="flex min-h-11 items-center" aria-label="${site.brand.name}">
          ${logo.src ? html`<img src="${view.url(logo.small || logo.src)}" alt="${site.brand.name}" class="h-11 w-auto" />` : raw(LOGO_SVG)}
        </a>
        ${imageButton(view, 'brand.logo', 'logo')}
      </div>
      <nav class="hidden items-center gap-6 lg:flex" aria-label="${site.labels.menu}">
        ${links.map(([href, label]) => html`<a class="inline-flex min-h-11 items-center hover:text-lacquer" href="${href}">${label}</a>`)}
        ${chooseButton(site, 'call', SOLID)}
      </nav>
      <details class="relative lg:hidden" data-menu>
        <summary class="flex min-h-11 cursor-pointer list-none items-center px-3 font-semibold text-lacquer [&::-webkit-details-marker]:hidden">${site.labels.menu}</summary>
        <nav class="absolute top-full right-0 w-56 border border-line bg-paper py-2 shadow-lg" aria-label="${site.labels.menu}">
          ${links.map(([href, label]) => html`<a class="flex min-h-12 items-center px-5" href="${href}">${label}</a>`)}
        </nav>
      </details>
    </div>
  </header>`;
}

function hero(site: Site, view: View): Html {
  return html`<section id="dau-trang" class="lg:grid lg:grid-cols-2">
    <div class="lg:order-2">
      ${picture(view, 'hero.image', site.hero.image, {
        label: 'đầu trang',
        frame: 'h-[50svh] min-h-72 lg:h-[calc(100svh-4rem)] lg:max-h-[52rem] lg:min-h-[34rem] [&>img]:object-[50%_22%]',
        sizes: '(min-width: 1024px) 50vw, 100vw',
        eager: true,
      })}
    </div>
    <div class="flex flex-col justify-center gap-5 px-4 py-8 sm:px-6 lg:py-12 lg:pr-12 lg:pl-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))]">
      <h1 class="font-display text-[2.1rem] leading-[1.15] text-balance text-lacquer sm:text-5xl xl:text-[3.5rem]">
        ${field(view, 'hero.title', site.hero.title, { label: 'tiêu đề đầu trang', required: true })}
      </h1>
      <p class="max-w-[34rem] text-lg whitespace-pre-line">${field(view, 'hero.text', site.hero.text, { label: 'lời giới thiệu đầu trang', kind: 'text' })}</p>
      <div class="flex flex-wrap gap-3">${chooseButton(site, 'call', SOLID)} ${chooseButton(site, 'zalo', OUTLINE)}</div>
      <p class="max-w-[34rem] border-t border-line pt-5 text-ink-soft">${[site.about.founded, site.contact.address].filter(Boolean).join('. ')}.</p>
    </div>
  </section>`;
}

function price(site: Site, view: View, path: string, service: Service): Html {
  const shows = service.priceMode === 'show';
  const label = shows && service.price ? service.price : site.labels.contactPrice;
  if (!view.edit) return html`<p class="font-semibold text-lacquer">${label}</p>`;
  return html`<div class="font-semibold text-lacquer">
    ${shows ? field(view, `${path}.price`, service.price, { label: `giá ${service.name}` }) : label}
    <button type="button" class="ed-button" data-price="${path}">${shows ? 'Đổi thành “Liên hệ báo giá”' : 'Hiện giá'}</button>
  </div>`;
}

const addButton = (view: View, list: string, label: string) =>
  view.edit ? html`<button type="button" class="ed-add" data-add="${list}">＋ ${label}</button>` : '';

function featuredGroup(site: Site, view: View, group: Group): Html {
  const path = `services.@${group.id}`;
  const person = site.people.find((p) => p.id === group.person)!;
  return html`<section class="bg-blush py-14 lg:py-20">
    <div class="${WRAP}">
      <h2 class="${HEADING}">${field(view, `${path}.title`, group.title, { label: 'tên nhóm dịch vụ', required: true })}</h2>
      ${group.text || view.edit ? html`<p class="mt-3 max-w-[36rem]">${field(view, `${path}.text`, group.text, { label: 'mô tả nhóm dịch vụ', kind: 'text' })}</p>` : ''}
      <div class="mt-8 grid gap-10 md:grid-cols-2 md:gap-8 lg:gap-12">
        ${group.items.map((service, i) => {
          const at = `${path}.items.@${service.id}`;
          return html`<article class="flex flex-col gap-3" id="${service.id}">
            <div>${picture(view, `${at}.image`, service.image, { label: service.name, frame: 'aspect-[4/5]', sizes: '(min-width: 1152px) 528px, (min-width: 768px) 46vw, 92vw' })}</div>
            ${itemTools(view, `${path}.items`, service.id, i, group.items.length, service.name)}
            <h3 class="mt-1 font-display text-2xl leading-snug text-balance">${field(view, `${at}.name`, service.name, { label: 'tên dịch vụ', required: true })}</h3>
            ${service.text || view.edit ? html`<p class="whitespace-pre-line">${field(view, `${at}.text`, service.text, { label: `mô tả ${service.name}`, kind: 'text' })}</p>` : ''}
            ${price(site, view, at, service)}
            <div class="mt-auto pt-2">${personButtons(site, person)}</div>
          </article>`;
        })}
      </div>
      ${addButton(view, `${path}.items`, 'Thêm dịch vụ')}
    </div>
  </section>`;
}

function serviceGroup(site: Site, view: View, group: Group): Html {
  const path = `services.@${group.id}`;
  const person = site.people.find((p) => p.id === group.person)!;
  return html`<section class="${WRAP} grid gap-6 border-t border-line py-12 first:border-t-0 lg:grid-cols-[22rem_1fr] lg:gap-14 lg:py-16" id="${group.id}">
    <div class="flex flex-col gap-4 self-start lg:sticky lg:top-24">
      <h2 class="${HEADING}">${field(view, `${path}.title`, group.title, { label: 'tên nhóm dịch vụ', required: true })}</h2>
      ${group.text || view.edit ? html`<p class="whitespace-pre-line">${field(view, `${path}.text`, group.text, { label: 'mô tả nhóm dịch vụ', kind: 'text' })}</p>` : ''}
      <p class="text-ink-soft">${site.labels.person}: <strong class="text-ink">${person.name}</strong></p>
      ${personButtons(site, person)}
    </div>
    <div>
      <ul class="divide-y divide-line">
        ${group.items.map((service, i) => {
          const at = `${path}.items.@${service.id}`;
          return html`<li class="grid grid-cols-[6rem_1fr] gap-4 py-5 first:pt-0 sm:grid-cols-[9rem_1fr] sm:gap-6" id="${service.id}">
            <div>${picture(view, `${at}.image`, service.image, { label: service.name, frame: 'aspect-square', sizes: '(min-width: 640px) 144px, 96px' })}</div>
            <div class="flex min-w-0 flex-col justify-center gap-1">
              <h3 class="text-lg leading-snug font-semibold">${field(view, `${at}.name`, service.name, { label: 'tên dịch vụ', required: true })}</h3>
              ${service.text || view.edit ? html`<p class="whitespace-pre-line">${field(view, `${at}.text`, service.text, { label: `mô tả ${service.name}`, kind: 'text' })}</p>` : ''}
              ${price(site, view, at, service)}
              ${itemTools(view, `${path}.items`, service.id, i, group.items.length, service.name)}
            </div>
          </li>`;
        })}
      </ul>
      ${addButton(view, `${path}.items`, 'Thêm dịch vụ')}
    </div>
  </section>`;
}

function gallery(site: Site, view: View): Html {
  const { categories, items } = site.gallery;
  if (!items.length && !view.edit) return html``;
  const used = categories.filter((c) => items.some((i) => i.category === c.id));
  const chip =
    'min-h-11 rounded-full border border-lacquer/40 px-4 text-lacquer aria-pressed:border-lacquer aria-pressed:bg-lacquer aria-pressed:text-white';
  return html`<section id="thu-vien" class="bg-blush py-14 lg:py-20">
    <div class="${WRAP}">
      <h2 class="${HEADING}">${field(view, 'gallery.title', site.gallery.title, { label: 'tên thư viện ảnh', required: true })}</h2>
      ${site.gallery.text || view.edit ? html`<p class="mt-3">${field(view, 'gallery.text', site.gallery.text, { label: 'mô tả thư viện ảnh', kind: 'text' })}</p>` : ''}
      ${view.edit ? html`<p class="ed-note">Tên các loại ảnh: ${categories.map((c) => html`<span class="ed-chip">${field(view, `gallery.categories.@${c.id}.name`, c.name, { label: 'tên loại ảnh', required: true })}</span> `)}</p>` : ''}
      <div class="mt-6 flex flex-wrap gap-2" role="group" aria-label="Lọc ảnh theo loại">
        <button type="button" class="${chip}" data-filter="" aria-pressed="true">${site.labels.all}</button>
        ${used.map((c) => html`<button type="button" class="${chip}" data-filter="${c.id}" aria-pressed="false">${c.name}</button>`)}
      </div>
      ${addButton(view, 'gallery.items', 'Thêm ảnh')}
      <ul class="mt-6 columns-2 gap-3 md:columns-3 lg:columns-4 lg:gap-4">
        ${items.map(
          (item, i) => html`<li class="mb-3 break-inside-avoid lg:mb-4" data-category="${item.category}">
            <button type="button" class="block w-full cursor-zoom-in" data-zoom="${view.url(item.image.src)}" aria-label="Xem lớn: ${item.image.alt || categories.find((c) => c.id === item.category)?.name}">
              ${pictureFrame(view, item.image, { label: item.image.alt, sizes: '(min-width: 1152px) 264px, (min-width: 768px) 31vw, 46vw', natural: true })}
            </button>
            ${imageButton(view, `gallery.items.@${item.id}.image`, item.image.alt)}
            ${itemTools(view, 'gallery.items', item.id, i, items.length, item.image.alt || 'ảnh này')}
          </li>`,
        )}
      </ul>
    </div>
  </section>`;
}

function about(site: Site, view: View): Html {
  return html`<section id="gioi-thieu" class="${WRAP} py-14 lg:py-20">
    <div class="grid gap-4 lg:grid-cols-[1fr_1.2fr] lg:gap-14">
      <div>
        <h2 class="${HEADING}">${field(view, 'about.title', site.about.title, { label: 'tiêu đề giới thiệu', required: true })}</h2>
        ${site.about.founded || view.edit ? html`<p class="mt-3 font-semibold text-lacquer">${field(view, 'about.founded', site.about.founded, { label: 'năm mở tiệm' })}</p>` : ''}
      </div>
      <p class="max-w-[38rem] text-lg whitespace-pre-line">${field(view, 'about.text', site.about.text, { label: 'bài giới thiệu', kind: 'text' })}</p>
    </div>
    <div class="mt-10 grid gap-10 md:grid-cols-2 lg:gap-14">
      ${site.people.map((person) => {
        const at = `people.@${person.id}`;
        return html`<article class="grid grid-cols-[7rem_1fr] items-start gap-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
          <div>${picture(view, `${at}.photo`, person.photo, { label: person.name, frame: 'aspect-square', sizes: '160px' })}</div>
          <div class="min-w-0">
            <h3 class="font-display text-2xl leading-snug">${field(view, `${at}.name`, person.name, { label: 'tên người phụ trách', required: true })}</h3>
            <p class="font-semibold text-lacquer">${field(view, `${at}.area`, person.area, { label: 'mảng phụ trách', required: true })}</p>
            <p class="mt-2 whitespace-pre-line">${field(view, `${at}.duties`, person.duties, { label: 'việc phụ trách', kind: 'text' })}</p>
            ${view.edit ? html`<p class="mt-2">Điện thoại, Zalo: ${field(view, `${at}.phone`, person.phone, { label: `số điện thoại của ${person.name}`, kind: 'phone', required: true, shown: formatPhone(person.phone) })}</p>` : ''}
          </div>
          <div class="col-span-2">${personButtons(site, person)}</div>
        </article>`;
      })}
    </div>
  </section>`;
}

function contact(site: Site, view: View): Html {
  const c = site.contact;
  const row = (label: string, body: Html) =>
    html`<div><dt class="text-white/80">${label}</dt><dd class="text-lg">${body}</dd></div>`;
  const social = [
    ['facebook', 'Facebook', c.facebook],
    ['tiktok', 'TikTok', c.tiktok],
  ] as const;
  return html`<section id="lien-he" class="bg-lacquer-deep py-14 text-white lg:py-20">
    <div class="${WRAP} grid gap-10 lg:grid-cols-2 lg:gap-14">
      <div class="flex flex-col gap-6">
        <div>
          <h2 class="${HEADING}">${field(view, 'contact.title', c.title, { label: 'tiêu đề liên hệ', required: true })}</h2>
          ${c.text || view.edit ? html`<p class="mt-3 max-w-[34rem]">${field(view, 'contact.text', c.text, { label: 'lời nhắn liên hệ', kind: 'text' })}</p>` : ''}
        </div>
        <dl class="flex flex-col gap-4">
          ${row(site.labels.address, field(view, 'contact.address', c.address, { label: 'địa chỉ', required: true }))}
          ${c.oldAddress || view.edit ? html`<div><dt class="text-white/80">${site.labels.oldAddress}</dt><dd>${field(view, 'contact.oldAddress', c.oldAddress, { label: 'địa chỉ cũ' })}</dd></div>` : ''}
          ${c.hours || view.edit ? row(site.labels.hours, field(view, 'contact.hours', c.hours, { label: 'giờ mở cửa' })) : ''}
        </dl>
        <div class="flex flex-wrap gap-2">
          <a class="${ON_DARK}" href="${mapsUrl(site)}" target="_blank" rel="noopener">${ICONS.map} ${site.labels.directions}</a>
          ${social.map(([, label, url]) => (url ? html`<a class="${ON_DARK_OUTLINE}" href="${url}" target="_blank" rel="noopener">${label}</a>` : ''))}
        </div>
        ${
          view.edit
            ? html`<div class="ed-note">
                ${[...social, ['maps', 'Google Maps', c.maps] as const].map(([key, label, url]) => html`<p>Link ${label}: ${field(view, `contact.${key}`, url, { label: `link ${label}`, kind: 'url' })}</p>`)}
              </div>`
            : ''
        }
      </div>
      <ul class="flex flex-col divide-y divide-white/25">
        ${site.people.map(
          (person) => html`<li class="flex flex-col gap-3 py-6 first:pt-0">
            <p><span class="text-white/80">${person.area}</span><br /><strong class="font-display text-2xl font-normal">${person.name}</strong></p>
            ${personButtons(site, person, true)}
          </li>`,
        )}
      </ul>
    </div>
  </section>`;
}

function footer(site: Site, view: View): Html {
  const hasSamples = JSON.stringify(site).includes('/placeholder/');
  return html`<footer class="bg-ink py-8 text-white max-md:pb-28">
    <div class="${WRAP} flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
      <p><strong>${field(view, 'brand.name', site.brand.name, { label: 'tên tiệm', required: true })}</strong><br />${field(view, 'brand.tagline', site.brand.tagline, { label: 'câu giới thiệu ngắn' })}</p>
      <p class="flex gap-6">
        ${hasSamples ? html`<a class="inline-flex min-h-11 items-center underline underline-offset-4" href="/nguon-anh/">${site.labels.credits}</a>` : ''}
        <a class="inline-flex min-h-11 items-center underline underline-offset-4" href="/admin/">${site.labels.admin}</a>
      </p>
      ${
        view.edit
          ? html`<div class="ed-note w-full">
              <p>Tiêu đề khi tìm trên Google: ${field(view, 'seo.title', site.seo.title, { label: 'tiêu đề trên Google', required: true })}</p>
              <p>Mô tả khi tìm trên Google: ${field(view, 'seo.description', site.seo.description, { label: 'mô tả trên Google', kind: 'text' })}</p>
            </div>`
          : ''
      }
    </div>
  </footer>`;
}

function dialogs(site: Site): Html {
  const choices = (kind: 'call' | 'zalo') =>
    html`<div data-choices="${kind}" class="flex flex-col gap-3" hidden>
      ${site.people.map((p) =>
        kind === 'call'
          ? html`<a class="${SOLID} py-3 text-left" href="${tel(p.phone)}">${ICONS.phone} <span>${p.area}: ${givenName(p)}<br />${formatPhone(p.phone)}</span></a>`
          : html`<a class="${SOLID} py-3 text-left" href="${zalo(p.phone)}" target="_blank" rel="noopener">${ICONS.chat} <span>${p.area}: ${givenName(p)}</span></a>`,
      )}
    </div>`;
  const round = 'grid size-12 place-items-center rounded-full bg-ink/80 text-white';
  return html`<dialog id="chon-nguoi" aria-labelledby="chon-nguoi-tieu-de" class="m-auto w-[min(26rem,calc(100vw-2rem))] bg-paper p-5 text-ink backdrop:bg-ink/60">
      <div class="mb-4 flex items-start justify-between gap-3">
        <h2 id="chon-nguoi-tieu-de" class="pt-2 text-lg font-semibold">${site.labels.choosePerson}</h2>
        <button type="button" data-close class="grid size-11 shrink-0 place-items-center" aria-label="Đóng">${ICONS.close}</button>
      </div>
      ${choices('call')} ${choices('zalo')}
    </dialog>
    <dialog id="xem-anh" aria-label="Xem ảnh lớn" class="m-0 h-full max-h-none w-full max-w-none bg-ink text-white">
      <div class="grid h-full grid-rows-[1fr_auto] gap-2 p-2">
        <img alt="" class="m-auto max-h-full max-w-full object-contain" />
        <p class="min-h-6 px-2 pb-2 text-center"></p>
      </div>
      <button type="button" data-close class="${round} fixed top-3 right-3" aria-label="Đóng">${ICONS.close}</button>
      <button type="button" data-step="-1" class="${round} fixed top-1/2 left-3 -translate-y-1/2" aria-label="Ảnh trước">${ICONS.left}</button>
      <button type="button" data-step="1" class="${round} fixed top-1/2 right-3 -translate-y-1/2" aria-label="Ảnh sau">${ICONS.right}</button>
    </dialog>`;
}

/** Toàn bộ trang. Dùng cho cả trang tĩnh lẫn chế độ chỉnh sửa nên hai bên luôn giống nhau. */
export function renderPage(site: Site, options: { edit: boolean; url?: View['url'] }): string {
  const view: View = { edit: options.edit, labels: site.labels, url: options.url ?? ((src) => src) };
  return html`${header(site, view)}
    <main>
      ${hero(site, view)}
      <div id="dich-vu">
        ${site.services.filter((g) => g.featured).map((g) => featuredGroup(site, view, g))}
        <div>${site.services.filter((g) => !g.featured).map((g) => serviceGroup(site, view, g))}</div>
      </div>
      ${gallery(site, view)} ${about(site, view)} ${contact(site, view)}
    </main>
    ${footer(site, view)}
    ${
      view.edit
        ? ''
        : html`<div class="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-2 border-t border-line bg-paper p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden">
            ${chooseButton(site, 'call', SOLID)} ${chooseButton(site, 'zalo', OUTLINE)}
          </div>`
    }
    ${dialogs(site)}`.text;
}

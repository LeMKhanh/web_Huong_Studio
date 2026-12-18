// Mã chạy cho khách: chọn người phụ trách, lọc và xem ảnh lớn.
// Dùng bắt sự kiện chung trên document nên vẫn chạy khi trình chỉnh sửa vẽ lại trang.

const dialog = (id: string) => document.getElementById(id) as HTMLDialogElement;
const visibleZooms = () =>
  [...document.querySelectorAll<HTMLElement>('[data-zoom]')].filter((b) => !b.closest('[hidden]') && b.dataset.zoom);
let current = 0;

function showPhoto(index: number) {
  const buttons = visibleZooms();
  if (!buttons.length) return;
  current = (index + buttons.length) % buttons.length;
  const button = buttons[current]!;
  const box = dialog('xem-anh');
  const image = box.querySelector('img')!;
  image.src = button.dataset.zoom!;
  image.alt = button.querySelector('img')?.alt ?? '';
  box.querySelector('p')!.textContent = image.alt;
  if (!box.open) box.showModal();
}

document.addEventListener('click', (event) => {
  const target = event.target as HTMLElement;

  const choose = target.closest<HTMLElement>('[data-choose]');
  if (choose) {
    event.preventDefault();
    const box = dialog('chon-nguoi');
    for (const list of box.querySelectorAll<HTMLElement>('[data-choices]'))
      list.hidden = list.dataset.choices !== choose.dataset.choose;
    box.showModal();
    return;
  }

  const zoom = target.closest<HTMLElement>('[data-zoom]');
  if (zoom) return showPhoto(visibleZooms().indexOf(zoom));

  const step = target.closest<HTMLElement>('[data-step]');
  if (step) return showPhoto(current + Number(step.dataset.step));

  // Bấm nút đóng, bấm một lựa chọn hoặc bấm ra ngoài đều đóng hộp.
  const box = target.closest('dialog');
  if (box && (target === box || target.closest('[data-close], [data-choices] a'))) box.close();

  const filter = target.closest<HTMLElement>('[data-filter]');
  if (filter) {
    for (const b of document.querySelectorAll('[data-filter]')) b.setAttribute('aria-pressed', String(b === filter));
    for (const item of document.querySelectorAll<HTMLElement>('[data-category]'))
      item.hidden = !!filter.dataset.filter && item.dataset.category !== filter.dataset.filter;
  }

  const menu = document.querySelector<HTMLDetailsElement>('[data-menu][open]');
  if (menu && (!menu.contains(target) || target.closest('a'))) menu.open = false;
});

document.addEventListener('keydown', (event) => {
  if (!dialog('xem-anh')?.open) return;
  if (event.key === 'ArrowLeft') showPhoto(current - 1);
  if (event.key === 'ArrowRight') showPhoto(current + 1);
});

// Chỉ tải trình chỉnh sửa khi trình duyệt này từng đăng nhập; server vẫn kiểm tra phiên thật.
if (/(?:^|;\s*)sh_admin=1/.test(document.cookie)) void import('../editor/editor.ts').then((m) => m.start());

export {};

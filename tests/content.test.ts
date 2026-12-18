import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderPage } from '../src/components/page.ts';
import { countChanges, getAt, merge, setAt } from '../src/editor/tree.ts';
import { type Site, parseSite } from '../src/lib/content.ts';
import { cleanField } from '../src/lib/fields.ts';

const load = (): Site => parseSite(JSON.parse(readFileSync('content/site.json', 'utf8')));
const NAME = 'services.@trang-tri.items.@mam-qua.name';

describe('nội dung', () => {
  it('đủ dịch vụ, đúng người phụ trách và đúng số', () => {
    const site = load();
    expect(site.services.map((g) => [g.person, g.items.length])).toEqual([['long', 2], ['long', 6], ['huong', 5], ['huong', 2]]);
    expect(site.people.map((p) => [p.name, p.phone])).toEqual([['Lê Thành Long', '0919243259'], ['Nguyễn Thị Hường', '0376152799']]);
  });

  it('đọc được nội dung cũ thiếu trường mới', () => {
    const old = JSON.parse(readFileSync('content/site.json', 'utf8'));
    delete old.contact.tiktok;
    delete old.services[0].items[0].priceMode;
    const site = parseSite(old);
    expect(site.contact.tiktok).toBe('');
    expect(site.services[0]!.items[0]!.priceMode).toBe('contact');
  });

  it('mọi ảnh tạm đều có file, có nguồn và có nhãn', () => {
    const credits = readFileSync('public/placeholder/CREDITS.md', 'utf8');
    const paths = JSON.stringify(load()).match(/\/placeholder\/[a-z0-9-]+\.\w+/g)!;
    for (const path of new Set(paths)) {
      expect(() => readFileSync(`public${path}`)).not.toThrow();
      const name = path.split('/').at(-1)!.replace('-nho.webp', '.webp');
      if (!name.endsWith('.svg')) expect(credits).toContain(`\`${name}\``);
    }
    const images = JSON.stringify(load(), (_, v) => (v?.src?.startsWith?.('/placeholder/') && !v.sample ? 'THIẾU NHÃN' : v));
    expect(images).not.toContain('THIẾU NHÃN');
  });
});

describe('hiển thị', () => {
  it('khách không thấy bút chì, admin thì có', () => {
    expect(renderPage(load(), { edit: false })).not.toMatch(/["\s]ed-|data-edit|data-pencil|bấm để thêm/);
    const admin = renderPage(load(), { edit: true });
    for (const path of ['hero.title', 'contact.facebook', 'contact.maps', 'people.@long.phone', NAME])
      expect(admin).toContain(`data-pencil="${path}"`);
  });

  it('escape chữ người dùng nhập', () => {
    const site = load();
    site.hero.title = '<img src=x onerror=alert(1)>';
    site.hero.image.alt = '" onload="alert(1)';
    for (const edit of [true, false]) {
      const page = renderPage(site, { edit });
      expect(page).not.toContain('<img src=x');
      expect(page).not.toContain('" onload="');
    }
  });

  it('hiện giá hoặc "Liên hệ báo giá" theo lựa chọn', () => {
    const site = load();
    const card = site.services[0]!.items[1]!;
    Object.assign(card, { priceMode: 'show', price: 'Giá thử 123' });
    expect(renderPage(site, { edit: false })).toContain('Giá thử 123');
    card.priceMode = 'contact';
    expect(renderPage(site, { edit: false })).not.toContain('Giá thử 123');
  });
});

it('kiểm tra ô nhập', () => {
  expect(cleanField('phone', '0919 243.259', true)).toEqual({ value: '0919243259' });
  expect(cleanField('phone', '+84 919 243 259', true)).toEqual({ value: '0919243259' });
  expect(cleanField('phone', '123', true)).toHaveProperty('error');
  expect(cleanField('url', 'facebook.com/studiohuong', false)).toEqual({ value: 'https://facebook.com/studiohuong' });
  expect(cleanField('url', 'javascript:alert(1)', false)).toHaveProperty('error');
  expect(cleanField('line', '  ', true)).toHaveProperty('error');
  expect(cleanField('line', '', false)).toEqual({ value: '' });
});

describe('đếm và trộn thay đổi', () => {
  it('đếm theo cách người dùng hiểu', () => {
    const [a, b] = [load(), load()];
    expect(countChanges(a, b)).toBe(0);
    setAt(b, NAME, 'Tên mới');
    setAt(b, 'hero.image', { ...b.hero.image, src: '', alt: '' });
    b.gallery.items.pop();
    b.services[1]!.items.reverse();
    expect(countChanges(a, b)).toBe(4);
  });

  it('giữ thay đổi của cả hai bên', () => {
    const [base, mine, theirs] = [load(), load(), load()];
    setAt(mine, NAME, 'Của tôi');
    mine.gallery.items.shift();
    setAt(theirs, 'contact.hours', '8:00');
    theirs.services[3]!.items.push({ ...theirs.services[3]!.items[0]!, id: 'moi' });
    const { value, conflicts } = merge(base, mine, theirs);
    expect(conflicts).toBe(0);
    expect(getAt(value, NAME)).toBe('Của tôi');
    expect(value.contact.hours).toBe('8:00');
    expect(value.gallery.items).toHaveLength(base.gallery.items.length - 1);
    expect(value.services[3]!.items.map((i) => i.id)).toContain('moi');
    expect(() => parseSite(value)).not.toThrow();
  });

  it('cùng sửa một chỗ thì giữ bản của tôi và báo', () => {
    const [base, mine, theirs] = [load(), load(), load()];
    mine.hero.title = 'A';
    theirs.hero.title = 'B';
    expect(merge(base, mine, theirs)).toMatchObject({ conflicts: 1, value: { hero: { title: 'A' } } });
  });

  it('bên kia xóa mục tôi không đụng tới thì mục đó mất', () => {
    const [base, mine, theirs] = [load(), load(), load()];
    mine.hero.title = 'A';
    theirs.gallery.items.pop();
    expect(merge(base, mine, theirs).value.gallery.items).toEqual(theirs.gallery.items);
  });
});

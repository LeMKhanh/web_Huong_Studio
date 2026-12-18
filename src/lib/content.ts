import { z } from 'zod';
import { IMAGE_SRC, PHONE, isHttpsUrl } from './fields.ts';

// Thêm trường mới thì luôn kèm .default(...) để vẫn đọc được site.json cũ.

const line = z.string().trim().max(200);
const required = line.min(1);
const text = z.string().trim().max(2000);
const id = z.string().regex(/^[a-z0-9-]{1,40}$/);
const link = z.string().trim().max(500).refine((v) => v === '' || isHttpsUrl(v), 'Link phải là https');

const image = z.object({
  /** Rỗng nghĩa là chưa có ảnh. */
  src: z.string().refine((v) => v === '' || IMAGE_SRC.test(v), 'Đường dẫn ảnh không hợp lệ'),
  /** Bản nhỏ cho điện thoại. */
  small: z
    .string()
    .refine((v) => v === '' || IMAGE_SRC.test(v), 'Đường dẫn ảnh không hợp lệ')
    .default(''),
  width: z.number().int().min(0).max(10000).default(0),
  height: z.number().int().min(0).max(10000).default(0),
  alt: line.default(''),
  /** Ảnh minh họa tạm, không phải ảnh của tiệm. */
  sample: z.boolean().default(false),
});

const service = z.object({
  id,
  name: required,
  text: text.default(''),
  priceMode: z.enum(['show', 'contact']).default('contact'),
  price: line.default(''),
  image,
});

const uniqueIds = (items: { id: string }[]) => new Set(items.map((i) => i.id)).size === items.length;
const list = <T extends z.ZodType<{ id: string }>>(item: T, max: number) =>
  z.array(item).max(max).refine(uniqueIds, 'Trùng mã mục');

export const siteSchema = z
  .object({
    seo: z.object({ title: required, description: line.max(300) }),
    brand: z.object({ name: required, tagline: line.default(''), logo: image }),
    labels: z.object({
      call: required,
      zalo: required,
      directions: required,
      contactPrice: required,
      sample: required,
      noImage: required,
      choosePerson: required,
      all: required,
      credits: required,
      menu: required,
      services: required,
      about: required,
      contact: required,
      person: required,
      address: required,
      oldAddress: required,
      hours: required,
      admin: required,
    }),
    contact: z.object({
      title: required,
      text: text.default(''),
      address: required,
      oldAddress: line.default(''),
      hours: line.default(''),
      facebook: link.default(''),
      tiktok: link.default(''),
      maps: link.default(''),
    }),
    people: list(
      z.object({
        id,
        name: required,
        area: required,
        duties: text.default(''),
        phone: z.string().regex(PHONE),
        photo: image,
      }),
      10,
    ).min(1),
    hero: z.object({ title: required, text: text.default(''), image }),
    services: list(
      z.object({
        id,
        title: required,
        text: text.default(''),
        person: id,
        featured: z.boolean().default(false),
        items: list(service, 60),
      }),
      12,
    ),
    gallery: z.object({
      title: required,
      text: text.default(''),
      categories: list(z.object({ id, name: required }), 12),
      items: list(z.object({ id, category: id, image }), 300),
    }),
    about: z.object({ title: required, text: text.default(''), founded: line.default('') }),
  })
  .superRefine((site, ctx) => {
    const people = new Set(site.people.map((p) => p.id));
    if (site.services.some((g) => !people.has(g.person)))
      ctx.addIssue({ code: 'custom', message: 'Nhóm dịch vụ thiếu người phụ trách' });
    const categories = new Set(site.gallery.categories.map((c) => c.id));
    if (site.gallery.items.some((i) => !categories.has(i.category)))
      ctx.addIssue({ code: 'custom', message: 'Ảnh thuộc loại không tồn tại' });
  });

export type Site = z.infer<typeof siteSchema>;
export type SiteImage = z.infer<typeof image>;
export type Service = z.infer<typeof service>;

export const parseSite = (data: unknown): Site => siteSchema.parse(data);

/** Mọi ảnh trong /uploads/ mà nội dung đang dùng. */
export function uploadsIn(site: Site): Set<string> {
  return new Set(JSON.stringify(site).match(/\/uploads\/[a-z0-9-]+\.(?:webp|jpg|png)/g) ?? []);
}

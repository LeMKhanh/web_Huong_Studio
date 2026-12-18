// Quy tắc nhập liệu dùng chung cho trình duyệt và server.

export const PHONE = /^0\d{9}$/;
export const IMAGE_SRC =
  /^(\/uploads\/[a-z0-9-]+\.(webp|jpg|png)|\/placeholder\/[a-z0-9-]+\.(webp|jpg|png|svg))$/;

export type FieldKind = 'line' | 'text' | 'phone' | 'url';

export const normalizePhone = (value: string) =>
  value.replace(/[\s.\-()]/g, '').replace(/^\+?84(?=\d{9}$)/, '0');

export function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

/** Chuẩn hóa giá trị người dùng nhập; trả về lỗi tiếng Việt nếu không hợp lệ. */
export function cleanField(
  kind: FieldKind,
  raw: string,
  required: boolean,
): { value: string } | { error: string } {
  let value = raw.replace(/\r\n?/g, '\n').trim();
  if (kind !== 'text') value = value.replace(/\s+/g, ' ');
  if (!value) return required ? { error: 'Ô này không được để trống.' } : { value };
  if (kind === 'phone') {
    value = normalizePhone(value);
    if (!PHONE.test(value)) return { error: 'Số điện thoại cần đủ 10 số, bắt đầu bằng số 0.' };
  }
  if (kind === 'url') {
    if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = `https://${value}`;
    if (!isHttpsUrl(value)) return { error: 'Link cần bắt đầu bằng https://' };
  }
  const max = kind === 'text' ? 2000 : kind === 'url' ? 500 : 200;
  if (value.length > max) return { error: `Nội dung dài quá, tối đa ${max} ký tự.` };
  return { value };
}

export const formatPhone = (phone: string) => phone.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3');

// Thao tác trên nội dung: đọc/ghi theo đường dẫn, đếm thay đổi, trộn hai bản sửa.
// Đường dẫn dạng "services.@trang-tri.items.@mam-qua.name"; "@x" là phần tử có id "x".

type Item = { id: string };
type Dict = Record<string, unknown>;

const isDict = (v: unknown): v is Dict => typeof v === 'object' && v !== null && !Array.isArray(v);
const isList = (v: unknown): v is Item[] => Array.isArray(v);
const isImage = (v: unknown) => isDict(v) && 'src' in v && 'alt' in v;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function step(node: unknown, key: string): unknown {
  if (key.startsWith('@')) return isList(node) ? node.find((i) => i.id === key.slice(1)) : undefined;
  return isDict(node) && Object.hasOwn(node, key) ? node[key] : undefined;
}

export const getAt = (root: unknown, path: string): unknown => path.split('.').reduce(step, root);

export function setAt(root: unknown, path: string, value: unknown): void {
  const keys = path.split('.');
  const last = keys.pop()!;
  const parent = keys.reduce(step, root);
  if (!isDict(parent)) throw new Error(`Không tìm thấy ${path}`);
  parent[last] = value;
}

/** Số chỗ khác nhau giữa hai bản, theo cách người dùng đếm. */
export function countChanges(a: unknown, b: unknown): number {
  if (same(a, b)) return 0;
  if (isList(a) && isList(b)) {
    const inB = new Map(b.map((i) => [i.id, i]));
    const inA = new Set(a.map((i) => i.id));
    let total = b.filter((i) => !inA.has(i.id)).length;
    for (const item of a) total += inB.has(item.id) ? countChanges(item, inB.get(item.id)) : 1;
    const orderA = a.filter((i) => inB.has(i.id)).map((i) => i.id);
    const orderB = b.filter((i) => inA.has(i.id)).map((i) => i.id);
    return total + (same(orderA, orderB) ? 0 : 1);
  }
  if (isDict(a) && isDict(b) && !isImage(a))
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].reduce((n, k) => n + countChanges(a[k], b[k]), 0);
  return 1;
}

/**
 * Trộn bản đang sửa (mine) với bản mới trên GitHub (theirs), cùng xuất phát từ base.
 * Chỗ cả hai cùng sửa thì giữ bản đang sửa và đếm vào conflicts để báo cho người dùng.
 */
export function merge<T>(base: T, mine: T, theirs: T): { value: T; conflicts: number } {
  let conflicts = 0;

  const visit = (b: unknown, m: unknown, t: unknown): unknown => {
    if (same(m, b) || same(m, t)) return t;
    if (same(t, b)) return m;
    if (isList(m) && isList(t)) return visitList(isList(b) ? b : [], m, t);
    if (isDict(m) && isDict(t) && !isImage(m)) {
      const before = isDict(b) ? b : {};
      return Object.fromEntries(
        [...new Set([...Object.keys(t), ...Object.keys(m)])].map((k) => [k, visit(before[k], m[k], t[k])]),
      );
    }
    conflicts++;
    return m;
  };

  const visitList = (b: Item[], m: Item[], t: Item[]): Item[] => {
    const find = (list: Item[], id: string) => list.find((i) => i.id === id);
    const common = (list: Item[], other: Item[]) => list.filter((i) => find(other, i.id)).map((i) => i.id);
    const iReordered = !same(common(b, m), common(m, b));
    const [first, second] = iReordered ? [m, t] : [t, m];
    const ids = [...new Set([...first, ...second].map((i) => i.id))];
    return ids.flatMap((id) => {
      const [was, my, their] = [find(b, id), find(m, id), find(t, id)];
      if (my && their) return [visit(was, my, their) as Item];
      const kept = (my ?? their)!;
      if (!was) return [kept];
      if (same(kept, was)) return []; // Một bên đã xóa, bên kia không đụng tới.
      conflicts++;
      return [kept];
    });
  };

  return { value: structuredClone(visit(base, mine, theirs)) as T, conflicts };
}

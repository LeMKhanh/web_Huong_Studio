export interface PreparedImage {
  large: Blob;
  small: Blob;
  width: number;
  height: number;
}

const LARGE = 2000;
const SMALL = 800;
const MAX_BYTES = 5 * 1024 * 1024;

async function encode(bitmap: ImageBitmap, longest: number) {
  const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const toBlob = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  for (const quality of [0.82, 0.65, 0.5]) {
    let blob = await toBlob('image/webp', quality);
    if (blob?.type !== 'image/webp') {
      // Trình duyệt không xuất được WebP: dùng JPEG, lót nền trắng cho ảnh trong suốt.
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      blob = await toBlob('image/jpeg', quality);
    }
    if (blob && blob.size <= MAX_BYTES) return { blob, width: canvas.width, height: canvas.height };
  }
  throw new Error('too large');
}

/** Vẽ lại ảnh qua canvas: thu nhỏ, và bỏ luôn metadata như vị trí GPS. */
export async function prepareImage(file: File): Promise<PreparedImage> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const large = await encode(bitmap, LARGE);
    const small = await encode(bitmap, SMALL);
    return { large: large.blob, small: small.blob, width: large.width, height: large.height };
  } finally {
    bitmap.close();
  }
}

export const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1]!);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

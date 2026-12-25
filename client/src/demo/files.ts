import { ApiError } from '../lib/api';

const MAX_SIDE = 1000;
const MAX_ASSETS = 700 * 1024;

const readAsUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new ApiError(`The file could not be read`, 400));
    reader.readAsDataURL(blob);
  });

/** Makes a picture small enough to keep in the browser, and refuses what is not a picture. */
export async function storePicture(file: File): Promise<string> {
  const image = await createImageBitmap(file).catch(() => {
    throw new ApiError(`${file.name} is not a valid image`, 400);
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(image.width * scale)),
    Math.max(1, Math.round(image.height * scale)),
  );
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return readAsUrl(await canvas.convertToBlob({ type: 'image/webp', quality: 0.8 }));
}

export async function storeAssets(file: File): Promise<{ name: string; url: string }> {
  if (!/\.(zip|rar|7z)$/i.test(file.name)) throw new ApiError('Assets must be a ZIP, RAR or 7z file', 400);
  if (file.size > MAX_ASSETS) throw new ApiError('In the demo, assets can be up to 700 KB', 400);
  return { name: file.name, url: await readAsUrl(file) };
}

const hex = (bytes: ArrayBuffer | Uint8Array<ArrayBuffer>) =>
  [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** People reuse passwords, so even the demo never keeps one as text. */
export async function hashPassword(password: string, salt = hex(crypto.getRandomValues(new Uint8Array(16)))) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const params = {
    name: 'PBKDF2',
    hash: 'SHA-256',
    salt: new TextEncoder().encode(salt),
    iterations: 200_000,
  };
  return { salt, hash: hex(await crypto.subtle.deriveBits(params, key, 256)) };
}

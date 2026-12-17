import 'server-only';
import { randomUUID } from 'node:crypto';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getServerEnv } from '@/lib/env';

export const MAX_MENU_IMAGE_BYTES = 5 * 1024 * 1024;

export class ImageStorageNotConfiguredError extends Error {
  constructor() {
    super('Image uploads are not configured. Add the S3-compatible storage settings or use an image URL.');
    this.name = 'ImageStorageNotConfiguredError';
  }
}

export class InvalidMenuImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidMenuImageError';
  }
}

export function detectMenuImageType(bytes: Uint8Array) {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { extension: 'png', contentType: 'image/png' } as const;
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { extension: 'jpg', contentType: 'image/jpeg' } as const;
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  ) {
    return { extension: 'webp', contentType: 'image/webp' } as const;
  }
  return null;
}

export async function uploadMenuImage(businessId: string, file: File) {
  if (file.size < 1 || file.size > MAX_MENU_IMAGE_BYTES) {
    throw new InvalidMenuImageError('Choose an image smaller than 5 MB.');
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const imageType = detectMenuImageType(bytes);
  if (!imageType || imageType.contentType !== file.type) {
    throw new InvalidMenuImageError('Use a valid JPEG, PNG, or WebP image file.');
  }

  const env = getServerEnv();
  const { MENU_IMAGE_S3_BUCKET, MENU_IMAGE_S3_REGION, MENU_IMAGE_S3_ACCESS_KEY_ID,
    MENU_IMAGE_S3_SECRET_ACCESS_KEY, MENU_IMAGE_S3_PUBLIC_BASE_URL, MENU_IMAGE_S3_ENDPOINT } = env;
  if (
    !MENU_IMAGE_S3_BUCKET ||
    !MENU_IMAGE_S3_REGION ||
    !MENU_IMAGE_S3_ACCESS_KEY_ID ||
    !MENU_IMAGE_S3_SECRET_ACCESS_KEY ||
    !MENU_IMAGE_S3_PUBLIC_BASE_URL
  ) {
    throw new ImageStorageNotConfiguredError();
  }

  const objectKey = `${businessId}/${randomUUID()}.${imageType.extension}`;
  const client = new S3Client({
    region: MENU_IMAGE_S3_REGION,
    ...(MENU_IMAGE_S3_ENDPOINT ? { endpoint: MENU_IMAGE_S3_ENDPOINT, forcePathStyle: true } : {}),
    credentials: {
      accessKeyId: MENU_IMAGE_S3_ACCESS_KEY_ID,
      secretAccessKey: MENU_IMAGE_S3_SECRET_ACCESS_KEY,
    },
  });

  try {
    await client.send(new PutObjectCommand({
      Bucket: MENU_IMAGE_S3_BUCKET,
      Key: objectKey,
      Body: bytes,
      ContentLength: bytes.byteLength,
      ContentType: imageType.contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    }));
  } finally {
    client.destroy();
  }

  const publicBase = `${MENU_IMAGE_S3_PUBLIC_BASE_URL.replace(/\/+$/, '')}/`;
  return new URL(objectKey.split('/').map(encodeURIComponent).join('/'), publicBase).toString();
}

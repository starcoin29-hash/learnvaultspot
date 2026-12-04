import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

function cleanEnvVar(val: string | undefined): string {
  if (!val) return '';
  return val.replace(/^['"]|['"]$/g, '').trim();
}

function getR2Config() {
  const accountId = cleanEnvVar(process.env.R2_ACCOUNT_ID || process.env.CLOUDFLARE_ACCOUNT_ID);
  const explicitEndpoint = cleanEnvVar(process.env.R2_ENDPOINT);
  const endpoint = explicitEndpoint || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');

  const accessKeyId = cleanEnvVar(process.env.R2_ACCESS_KEY_ID || process.env.CLOUDFLARE_R2_ACCESS_KEY_ID);
  const secretAccessKey = cleanEnvVar(process.env.R2_SECRET_ACCESS_KEY || process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY);

  const defaultBucket = cleanEnvVar(process.env.R2_BUCKET_NAME);
  const publicBucket = cleanEnvVar(process.env.R2_PUBLIC_BUCKET_NAME) || defaultBucket;
  const privateBucket = cleanEnvVar(process.env.R2_PRIVATE_BUCKET_NAME) || defaultBucket;
  const rawPublicUrl = cleanEnvVar(process.env.R2_PUBLIC_URL || process.env.NEXT_PUBLIC_R2_PUBLIC_URL).replace(/\/+$/, '');
  const publicUrl = rawPublicUrl.includes('.r2.cloudflarestorage.com') ? '' : rawPublicUrl;

  if (rawPublicUrl.includes('.r2.cloudflarestorage.com')) {
    console.warn(
      'R2_PUBLIC_URL points to the private S3 API endpoint (.r2.cloudflarestorage.com); falling back to /api/media proxy for images.'
    );
  }

  return {
    endpoint,
    accessKeyId,
    secretAccessKey,
    publicBucket,
    privateBucket,
    publicUrl,
  };
}

let cachedClient: S3Client | null = null;
let cachedKey = '';

export function isR2Configured(): boolean {
  const cfg = getR2Config();
  return Boolean(
    cfg.endpoint &&
      cfg.accessKeyId &&
      cfg.secretAccessKey &&
      (cfg.publicBucket || cfg.privateBucket)
  );
}

export function getPublicBucketName(): string {
  const { publicBucket } = getR2Config();
  if (!publicBucket) {
    throw new Error('Missing R2_BUCKET_NAME or R2_PUBLIC_BUCKET_NAME environment variable.');
  }
  return publicBucket;
}

export function getPrivateBucketName(): string {
  const { privateBucket } = getR2Config();
  if (!privateBucket) {
    throw new Error('Missing R2_BUCKET_NAME or R2_PRIVATE_BUCKET_NAME environment variable.');
  }
  return privateBucket;
}

function getR2Client(): S3Client {
  const cfg = getR2Config();
  if (!cfg.endpoint || !cfg.accessKeyId || !cfg.secretAccessKey) {
    throw new Error(
      'Cloudflare R2 is not configured. Please set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME.'
    );
  }

  const cacheSignature = `${cfg.endpoint}:${cfg.accessKeyId}`;
  if (!cachedClient || cachedKey !== cacheSignature) {
    cachedClient = new S3Client({
      region: 'auto',
      endpoint: cfg.endpoint,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
      // Avoid automatic CRC32 headers that break Cloudflare R2 presigned PUT URLs
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
    cachedKey = cacheSignature;
  }

  return cachedClient;
}

/**
 * Uploads an object buffer to Cloudflare R2.
 */
export async function uploadToR2(params: {
  bucket: string;
  key: string;
  body: Buffer | Uint8Array;
  contentType: string;
  cacheControl?: string;
}): Promise<string> {
  const client = getR2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: params.bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
      ...(params.cacheControl ? { CacheControl: params.cacheControl } : {}),
    })
  );
  return params.key;
}

/**
 * Downloads an object from Cloudflare R2 as a Node Buffer.
 */
export async function getFromR2(params: { bucket: string; key: string }): Promise<{
  buffer: Buffer;
  contentType?: string;
}> {
  const client = getR2Client();
  const response = await client.send(
    new GetObjectCommand({
      Bucket: params.bucket,
      Key: params.key,
    })
  );

  if (!response.Body) {
    throw new Error(`Empty response body for R2 object: ${params.key}`);
  }

  const bytes = await response.Body.transformToByteArray();
  return {
    buffer: Buffer.from(bytes),
    contentType: response.ContentType,
  };
}

/**
 * Generates a short-lived presigned PUT URL for direct browser-to-R2 uploads.
 */
export async function getR2PresignedPutUrl(params: {
  bucket: string;
  key: string;
  contentType: string;
  expiresIn?: number;
}): Promise<string> {
  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: params.bucket,
    Key: params.key,
    ContentType: params.contentType,
  });
  return getSignedUrl(client, command, { expiresIn: params.expiresIn ?? 300 });
}

/**
 * Returns the public URL for an uploaded R2 media object.
 * Uses R2_PUBLIC_URL (r2.dev or custom domain) when configured,
 * or falls back to the built-in /api/media proxy route for images.
 */
export function getPublicMediaUrl(key: string): string {
  const { publicUrl } = getR2Config();
  const normalizedKey = key.replace(/^\/+/, '');
  if (publicUrl) {
    return `${publicUrl}/${normalizedKey}`;
  }
  return `/api/media/${normalizedKey}`;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
};

function detectImageType(
  buffer: Buffer,
  fallbackMimeType?: string
): { mimeType: string; extension: string } {
  if (buffer.length >= 12) {
    // RIFF....WEBP
    if (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return { mimeType: 'image/webp', extension: 'webp' };
    }
    // ISO BMFF AVIF (ftypavif / ftypavis)
    if (
      buffer.subarray(4, 8).toString('ascii') === 'ftyp' &&
      ['avif', 'avis'].includes(buffer.subarray(8, 12).toString('ascii'))
    ) {
      return { mimeType: 'image/avif', extension: 'avif' };
    }
  }

  // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mimeType: 'image/png', extension: 'png' };
  }

  // JPEG magic bytes: FF D8 FF
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', extension: 'jpg' };
  }

  // GIF87a / GIF89a
  if (buffer.length >= 6) {
    const header = buffer.subarray(0, 6).toString('ascii');
    if (header === 'GIF87a' || header === 'GIF89a') {
      return { mimeType: 'image/gif', extension: 'gif' };
    }
  }

  const normalizedMime = fallbackMimeType?.split(';')[0].trim().toLowerCase();
  if (normalizedMime && normalizedMime in MIME_TO_EXT) {
    return {
      mimeType: normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime,
      extension: MIME_TO_EXT[normalizedMime],
    };
  }

  return { mimeType: 'image/jpeg', extension: 'jpg' };
}

/**
 * Inspects an uploaded image buffer in pure JS (Cloudflare Workers compatible,
 * avoiding native C++ `sharp` binaries) and returns its buffer, MIME type, and file extension.
 */
export async function optimizeImage(
  buffer: Buffer,
  _maxWidth = 1200,
  _quality = 80,
  fallbackMimeType?: string
): Promise<{ buffer: Buffer; mimeType: string; extension: string }> {
  const { mimeType, extension } = detectImageType(buffer, fallbackMimeType);
  return {
    buffer,
    mimeType,
    extension,
  };
}

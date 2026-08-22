const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const EXT_BY_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export class ImageValidationError extends Error {}

// Uploads one listing photo to R2 under a per-listing prefix (listings/<id>/<uuid>.<ext>)
// and returns the R2 key to store in listing_images.r2_key. Serving them back
// out happens via the /media/* resource route (app/routes/media.tsx) — R2
// buckets aren't publicly readable by default, and routing reads through our
// own Worker keeps cache headers and future access-control in one place.
export async function uploadListingImage(
  bucket: R2Bucket,
  listingId: string,
  file: File
): Promise<string> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new ImageValidationError('Photos must be JPEG, PNG, or WebP');
  }
  if (file.size > MAX_BYTES) {
    throw new ImageValidationError('Each photo must be under 5MB');
  }

  const key = `listings/${listingId}/${crypto.randomUUID()}.${EXT_BY_TYPE[file.type]}`;
  await bucket.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type },
  });
  return key;
}

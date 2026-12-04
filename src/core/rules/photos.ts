import type { PhotoKind } from '../../types/database';

export const MAX_PHOTOS_PER_WORK_ORDER = 3;
export const MAX_PHOTO_SIDE = 1600;

export const photoKindLabels: Record<PhotoKind, string> = {
  before: 'Problema',
  after: 'Depois do serviço',
};

/** Reduz para caber em MAX_PHOTO_SIDE, mantendo a proporção. Nunca amplia. */
export function fitWithin(width: number, height: number, maxSide = MAX_PHOTO_SIDE) {
  const scale = Math.min(1, maxSide / Math.max(width, height));

  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function buildPhotoPath(tenantId: string, workOrderId: string, photoId: string): string {
  return `${tenantId}/${workOrderId}/${photoId}.jpg`;
}

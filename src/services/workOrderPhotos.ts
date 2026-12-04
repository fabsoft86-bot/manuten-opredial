/* Fotos da OS: somente online, sem cache local nem fila de envio (piloto). */
import { buildPhotoPath } from '../core/rules/photos';
import { compressImage } from '../lib/images/compressImage';
import { supabase } from '../lib/supabase/client';
import type { PhotoKind, WorkOrderMedia } from '../types/database';

const BUCKET = 'work-order-media';
const SIGNED_URL_SECONDS = 60 * 60;

export type WorkOrderPhoto = WorkOrderMedia & { url: string };

export async function listPhotos(workOrderId: string): Promise<WorkOrderPhoto[]> {
  const { data, error } = await supabase
    .from('work_order_media')
    .select('*')
    .eq('work_order_id', workOrderId)
    .order('created_at');

  if (error) {
    throw new Error(`Não foi possível carregar as fotos: ${error.message}`);
  }
  if (data.length === 0) return [];

  const signed = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(data.map((row) => row.storage_path), SIGNED_URL_SECONDS);

  if (signed.error) {
    throw new Error(`Não foi possível abrir as fotos: ${signed.error.message}`);
  }

  return data.map((row, index) => ({
    ...(row as WorkOrderMedia),
    url: signed.data[index]?.signedUrl ?? '',
  }));
}

/** A OS precisa já existir no servidor (sincronizada). */
export async function uploadPhoto(
  tenantId: string,
  workOrderId: string,
  kind: PhotoKind,
  file: Blob,
): Promise<void> {
  const image = await compressImage(file);
  const id = crypto.randomUUID();
  const path = buildPhotoPath(tenantId, workOrderId, id);

  const upload = await supabase.storage
    .from(BUCKET)
    .upload(path, image, { contentType: 'image/jpeg' });

  if (upload.error) {
    throw new Error(`Não foi possível enviar a foto: ${upload.error.message}`);
  }

  const { error } = await supabase
    .from('work_order_media')
    .insert({ id, tenant_id: tenantId, work_order_id: workOrderId, kind, storage_path: path });

  if (error) {
    // Sem a linha no banco o arquivo ficaria órfão.
    await supabase.storage.from(BUCKET).remove([path]);
    throw new Error(`Não foi possível registrar a foto: ${error.message}`);
  }
}

export async function deletePhoto(photo: WorkOrderMedia): Promise<void> {
  const { error } = await supabase.from('work_order_media').delete().eq('id', photo.id);

  if (error) {
    throw new Error(`Não foi possível excluir a foto: ${error.message}`);
  }

  await supabase.storage.from(BUCKET).remove([photo.storage_path]);
}

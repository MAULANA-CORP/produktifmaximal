import { supabase } from './supabase';

const BUCKET = 'receipts';
const MAX_BYTES = 5 * 1024 * 1024;
const COMPRESSIBLE = ['image/jpeg', 'image/png', 'image/webp'];
export const RECEIPT_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,application/pdf';

async function shrink(file: File): Promise<Blob> {
  if (!COMPRESSIBLE.includes(file.type)) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.8));
  return blob && blob.size < file.size ? blob : file;
}

export async function uploadReceipt(file: File): Promise<string | null> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const blob = await shrink(file).catch(() => file);
  if (blob.size > MAX_BYTES) {
    alert('File bukti maksimal 5 MB, bro. Coba foto ulang atau kompres dulu.');
    return null;
  }
  const ext = blob.type === 'application/pdf' ? 'pdf' : blob.type === 'image/heic' ? 'heic' : blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${auth.user.id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type });
  if (error) {
    alert('Gagal mengunggah bukti. Cek koneksi lalu coba lagi.');
    return null;
  }
  return path;
}

export async function openReceipt(path: string) {
  const win = window.open('', '_blank');
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 300);
  if (error || !data) {
    win?.close();
    alert('Bukti tidak bisa dibuka. Mungkin file sudah terhapus.');
    return;
  }
  if (win) win.location.href = data.signedUrl;
  else window.location.href = data.signedUrl;
}

export async function removeReceipts(paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => !!p);
  if (list.length) await supabase.storage.from(BUCKET).remove(list);
}

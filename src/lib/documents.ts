import { supabase } from './supabase';
import { openReceipt, removeReceipts, uploadReceipt } from './receipts';

export type DocRef = 'business_trx' | 'murabahah_payment' | 'debt' | 'transaction';

export type Doc = {
  id: string;
  ref_type: DocRef;
  ref_id: string;
  storage_path: string;
  file_name: string;
  mime: string;
  size_bytes: number;
  created_at: string;
};

export async function listDocs(refType: DocRef, refId: string): Promise<Doc[]> {
  const { data } = await supabase
    .from('documents')
    .select('*')
    .eq('ref_type', refType)
    .eq('ref_id', refId)
    .order('created_at');
  return (data ?? []) as Doc[];
}

export async function addDoc(file: File, refType: DocRef, refId: string): Promise<boolean> {
  const path = await uploadReceipt(file);
  if (!path) return false;
  const { error } = await supabase.from('documents').insert({
    ref_type: refType,
    ref_id: refId,
    storage_path: path,
    file_name: file.name,
    mime: file.type || 'application/octet-stream',
    size_bytes: file.size,
  });
  if (error) {
    await removeReceipts([path]);
    return false;
  }
  return true;
}

export async function deleteDoc(doc: Doc): Promise<boolean> {
  const { error } = await supabase.from('documents').delete().eq('id', doc.id);
  if (error) return false;
  await removeReceipts([doc.storage_path]);
  return true;
}

export { openReceipt };

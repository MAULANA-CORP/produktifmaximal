import { useEffect, useRef, useState } from 'react';
import { FileText, Paperclip, Trash2, Upload } from 'lucide-react';
import { addDoc, deleteDoc, listDocs, openReceipt, type Doc, type DocRef } from '../lib/documents';
import { RECEIPT_ACCEPT } from '../lib/receipts';

export function DocList({ refType, refId }: { refType: DocRef; refId: string }) {
  const [items, setItems] = useState<Doc[]>([]);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function load() {
    setItems(await listDocs(refType, refId));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refType, refId]);

  async function onPick(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    for (const file of Array.from(files)) await addDoc(file, refType, refId);
    await load();
    setBusy(false);
    if (input.current) input.current.value = '';
  }

  async function remove(doc: Doc) {
    if (!confirm(`Hapus dokumen "${doc.file_name || 'tanpa nama'}"?`)) return;
    setBusy(true);
    await deleteDoc(doc);
    await load();
    setBusy(false);
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">Dokumen & bukti</p>
        <button
          type="button"
          className="btn-ghost"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <Upload size={15} /> {busy ? 'Mengunggah...' : 'Lampirkan'}
        </button>
      </div>
      <input ref={input} type="file" accept={RECEIPT_ACCEPT} multiple className="hidden" onChange={(e) => onPick(e.target.files)} />
      {items.length ? (
        <ul className="mt-2 divide-y divide-line">
          {items.map((d) => (
            <li key={d.id} className="flex items-center gap-2 py-2 text-sm">
              <FileText size={15} className="shrink-0 text-gold-300" />
              <button type="button" onClick={() => openReceipt(d.storage_path)} className="min-w-0 flex-1 truncate text-left hover:text-gold-300">
                {d.file_name || 'Dokumen'}
              </button>
              <span className="num shrink-0 text-xs text-muted">{Math.max(1, Math.round(d.size_bytes / 1024))} KB</span>
              <button type="button" aria-label="Hapus dokumen" onClick={() => remove(d)} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:text-block-300">
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-muted">Belum ada lampiran. Bisa foto/PDF maksimal 5 MB.</p>
      )}
    </div>
  );
}

export function DocBadge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-gold-300">
      <Paperclip size={12} /> {count}
    </span>
  );
}

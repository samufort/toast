import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  deleteAttachment,
  downloadAttachment,
  listAttachments,
  openAttachment,
  uploadAttachment,
} from '@/shared/api/api';
import { formatBytes, formatDateTime } from '@/shared/labels';
import type { AssetAttachment } from '@abritek/toast-shared';
import { useToast } from '@/shared/ui/toast-context';
import { useConfirm } from '@/shared/ui/confirm-context';

type Props = {
  /** `/assets/:id/attachments` or `/software-assets/:id/attachments` (see attachmentsPath). */
  basePath: string;
  canManage: boolean;
  onHistoryShouldRefresh?: () => void;
};

const PREVIEWABLE = /^(application\/pdf|image\/)/;

function fileKind(mime: string): string {
  if (mime === 'application/pdf') return 'PDF';
  if (mime.startsWith('image/')) return 'Image';
  if (mime.includes('spreadsheet') || mime.includes('excel')) return 'Excel';
  if (mime.includes('word')) return 'Word';
  if (mime.startsWith('text/')) return 'Texte';
  return 'Fichier';
}

export function AssetAttachmentsCard({ basePath, canManage, onHistoryShouldRefresh }: Props) {
  const toast = useToast();
  const confirm = useConfirm();
  const [items, setItems] = useState<AssetAttachment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      setItems(await listAttachments(basePath));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [basePath]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const uploadMany = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setError(null);
    setUploading(list.length);
    const failures: string[] = [];
    for (const f of list) {
      try {
        const row = await uploadAttachment(basePath, f);
        setItems((cur) => [row, ...(cur ?? [])]);
      } catch (e) {
        failures.push(`${f.name} : ${(e as Error).message}`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (failures.length) setError(failures.join(' · '));
    const okCount = list.length - failures.length;
    if (okCount > 0) toast.success(okCount === 1 ? 'Fichier ajouté.' : `${okCount} fichiers ajoutés.`);
    onHistoryShouldRefresh?.();
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) void uploadMany(e.target.files);
    e.target.value = '';
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (!canManage) return;
    void uploadMany(e.dataTransfer.files);
  };

  const onRemove = async (att: AssetAttachment) => {
    const ok = await confirm({
      title: `Retirer « ${att.fileName} » ?`,
      message: 'Le fichier sera supprimé définitivement.',
      confirmLabel: 'Retirer',
    });
    if (!ok) return;
    setBusyId(att.id);
    setError(null);
    try {
      await deleteAttachment(basePath, att.id);
      setItems((cur) => (cur ?? []).filter((a) => a.id !== att.id));
      toast.success('Pièce jointe retirée.');
      onHistoryShouldRefresh?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const act = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="form-section">
      <div className="form-section__title">Pièces jointes</div>
      {error && <div className="banner banner--error">{error}</div>}

      {canManage && (
        <div
          className={`dropzone ${dragging ? 'is-dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            hidden
            onChange={onPick}
            accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.heic,.txt,.csv,.doc,.docx,.xls,.xlsx,.msg,.eml"
          />
          <p>
            Glissez des fichiers ici ou{' '}
            <button
              type="button"
              className="link-button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading > 0}
            >
              choisissez-les
            </button>
            .
          </p>
          <p className="muted">PDF, images, Word, Excel, texte — 20 Mo max par fichier.</p>
          {uploading > 0 && (
            <p className="muted">
              <span className="spinner" /> Téléversement de {uploading}{' '}
              {uploading === 1 ? 'fichier' : 'fichiers'}…
            </p>
          )}
        </div>
      )}

      {!items && !error && (
        <div className="empty">
          <span className="spinner" />
        </div>
      )}

      {items && items.length === 0 && (
        <p className="muted">Aucune pièce jointe sur cet actif.</p>
      )}

      {items && items.length > 0 && (
        <ul className="attachments">
          {items.map((att) => (
            <li key={att.id} className="attachment">
              <div className="attachment__kind">{fileKind(att.mimeType)}</div>
              <div className="attachment__body">
                <div className="attachment__name" title={att.fileName}>
                  {att.fileName}
                </div>
                <div className="task-meta">
                  {formatBytes(att.sizeBytes)} · {formatDateTime(att.createdAt)}
                  {att.uploadedBy && ` · ${att.uploadedBy.displayName ?? att.uploadedBy.email}`}
                </div>
              </div>
              <div className="attachment__actions">
                {PREVIEWABLE.test(att.mimeType) && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    disabled={busyId === att.id}
                    onClick={() => void act(att.id, () => openAttachment(basePath, att))}
                  >
                    Ouvrir
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  disabled={busyId === att.id}
                  onClick={() => void act(att.id, () => downloadAttachment(basePath, att))}
                >
                  Télécharger
                </button>
                {canManage && (
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    disabled={busyId === att.id}
                    onClick={() => void onRemove(att)}
                  >
                    Retirer
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

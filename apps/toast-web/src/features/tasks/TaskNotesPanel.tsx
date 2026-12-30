import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';

import type { TaskNote, TaskNoteAttachment } from '@abritek/toast-shared';

import {
  createTaskNote,
  deleteTaskNote,
  downloadFile,
  listTaskNotes,
  openFile,
  taskNoteFilePath,
} from '@/shared/api/api';
import { formatBytes, formatDateTime } from '@/shared/labels';
import { AuthAudio, AuthImage, AuthVideo } from '@/shared/ui/AuthMedia';
import { useConfirm } from '@/shared/ui/confirm-context';
import { useToast } from '@/shared/ui/toast-context';

type Props = {
  taskId: string;
  /** May add notes (TASK_ASSIGN or assignee of this task). */
  canAct: boolean;
  /** TASK_MANAGE — may delete anyone's note. */
  canManage: boolean;
  currentUserId: string | null;
  /** Called after a note is added or removed (note count, history). */
  onChanged?: () => void;
};

/** Pending file in the composer, with a preview URL we own. */
type Pending = { id: string; file: File; url: string | null; kind: Kind };
type Kind = 'photo' | 'audio' | 'video' | 'file';

function kindOf(mime: string): Kind {
  if (mime.startsWith('image/')) return 'photo';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('video/')) return 'video';
  return 'file';
}

const KIND_LABEL: Record<Kind, string> = {
  photo: 'Photo',
  audio: 'Mémo vocal',
  video: 'Vidéo',
  file: 'Fichier',
};

/** Pick the first container the browser's MediaRecorder can produce. */
function pickAudioMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c));
}

function extFor(mime: string): string {
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('mp4')) return 'm4a';
  if (mime.includes('ogg')) return 'ogg';
  return 'audio';
}

function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

export function TaskNotesPanel({ taskId, canAct, canManage, currentUserId, onChanged }: Props) {
  const toast = useToast();
  const confirm = useConfirm();
  const [notes, setNotes] = useState<TaskNote[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      setNotes(await listTaskNotes(taskId));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [taskId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const onCreated = (note: TaskNote) => {
    setNotes((cur) => [note, ...(cur ?? [])]);
    toast.success(note.attachments.length ? 'Note et fichiers ajoutés.' : 'Note ajoutée.');
    onChanged?.();
  };

  const onRemove = async (note: TaskNote) => {
    const ok = await confirm({
      title: 'Retirer cette note ?',
      message: note.attachments.length
        ? 'Le texte et ses fichiers (photos, mémos) seront supprimés.'
        : 'Le texte de la note sera supprimé.',
      confirmLabel: 'Retirer',
    });
    if (!ok) return;
    setBusyId(note.id);
    setError(null);
    try {
      await deleteTaskNote(taskId, note.id);
      setNotes((cur) => (cur ?? []).filter((n) => n.id !== note.id));
      toast.success('Note retirée.');
      onChanged?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="task-notes">
      {error && <div className="banner banner--error">{error}</div>}

      {canAct && <NoteComposer taskId={taskId} onCreated={onCreated} onError={setError} />}

      {!notes && !error && (
        <div className="empty">
          <span className="spinner" />
        </div>
      )}

      {notes && notes.length === 0 && (
        <p className="muted">Aucune note d’exécution pour l’instant.</p>
      )}

      {notes && notes.length > 0 && (
        <ul className="note-list">
          {notes.map((n) => (
            <li key={n.id} className="note">
              <div className="note__head">
                <span className="note__author">
                  {n.author ? (n.author.displayName ?? n.author.email) : 'Utilisateur retiré'}
                </span>
                <span className="timeline__meta">{formatDateTime(n.createdAt)}</span>
                {(canManage || (currentUserId && n.authorId === currentUserId)) && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm note__remove"
                    disabled={busyId === n.id}
                    onClick={() => void onRemove(n)}
                  >
                    Retirer
                  </button>
                )}
              </div>
              {n.body && <p className="note__body">{n.body}</p>}
              {n.attachments.length > 0 && (
                <div className="note__media">
                  {n.attachments.map((a) => (
                    <NoteAttachment key={a.id} taskId={taskId} note={n} att={a} />
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NoteAttachment({
  taskId,
  note,
  att,
}: {
  taskId: string;
  note: TaskNote;
  att: TaskNoteAttachment;
}) {
  const kind = kindOf(att.mimeType);
  const inlinePath = taskNoteFilePath(taskId, note.id, att.id, true);
  const dlPath = taskNoteFilePath(taskId, note.id, att.id, false);

  if (kind === 'photo') {
    return (
      <figure className="note-photo">
        <AuthImage
          path={inlinePath}
          alt={att.fileName}
          className="note-photo__img"
          onClick={() => void openFile(inlinePath)}
        />
        <figcaption className="task-meta">{formatBytes(att.sizeBytes)}</figcaption>
      </figure>
    );
  }
  if (kind === 'audio') {
    return (
      <div className="note-file note-file--audio">
        <AuthAudio path={inlinePath} />
        <span className="task-meta">
          {KIND_LABEL.audio} · {formatBytes(att.sizeBytes)}
        </span>
      </div>
    );
  }
  if (kind === 'video') {
    return (
      <div className="note-file note-file--video">
        <AuthVideo path={inlinePath} />
        <span className="task-meta">{formatBytes(att.sizeBytes)}</span>
      </div>
    );
  }
  return (
    <button
      type="button"
      className="note-file note-file--generic"
      onClick={() => void downloadFile(dlPath, att.fileName)}
      title="Télécharger"
    >
      <span className="attachment__kind">{KIND_LABEL.file}</span>
      <span className="note-file__name">{att.fileName}</span>
      <span className="task-meta">{formatBytes(att.sizeBytes)}</span>
    </button>
  );
}

function NoteComposer({
  taskId,
  onCreated,
  onError,
}: {
  taskId: string;
  onCreated: (note: TaskNote) => void;
  onError: (msg: string | null) => void;
}) {
  const [body, setBody] = useState('');
  const [pending, setPending] = useState<Pending[]>([]);
  const [busy, setBusy] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // --- voice memo ---
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const timerRef = useRef<number | null>(null);
  const canRecord =
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof MediaRecorder !== 'undefined';

  const addFiles = (files: File[]) => {
    setPending((cur) => [
      ...cur,
      ...files.map((file) => {
        const kind = kindOf(file.type);
        return {
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          file,
          kind,
          url:
            kind === 'photo' || kind === 'audio' || kind === 'video'
              ? URL.createObjectURL(file)
              : null,
        };
      }),
    ]);
  };

  const removePending = (id: string) => {
    setPending((cur) => {
      const gone = cur.find((p) => p.id === id);
      if (gone?.url) URL.revokeObjectURL(gone.url);
      return cur.filter((p) => p.id !== id);
    });
  };

  // Revoke any leftover preview URLs on unmount.
  useEffect(() => {
    return () => {
      pending.forEach((p) => p.url && URL.revokeObjectURL(p.url));
      if (timerRef.current) window.clearInterval(timerRef.current);
      recorderRef.current?.stream.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) addFiles(Array.from(e.target.files));
    e.target.value = '';
  };

  const startRecording = async () => {
    onError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickAudioMime();
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const type = rec.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type });
        if (blob.size > 0) {
          const file = new File([blob], `memo-${stamp()}.${extFor(type)}`, { type });
          addFiles([file]);
        }
        setRecording(false);
        if (timerRef.current) window.clearInterval(timerRef.current);
        timerRef.current = null;
        setSeconds(0);
      };
      recorderRef.current = rec;
      rec.start(1000);
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch (e) {
      const name = (e as DOMException).name;
      onError(
        name === 'NotAllowedError'
          ? 'Accès au microphone refusé. Autorisez-le dans le navigateur pour enregistrer un mémo.'
          : `Impossible de démarrer l’enregistrement : ${(e as Error).message}`,
      );
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    recorderRef.current = null;
  };

  const submit = async () => {
    if (!body.trim() && pending.length === 0) return;
    setBusy(true);
    onError(null);
    try {
      const note = await createTaskNote(
        taskId,
        body,
        pending.map((p) => p.file),
      );
      pending.forEach((p) => p.url && URL.revokeObjectURL(p.url));
      setPending([]);
      setBody('');
      onCreated(note);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const mmss = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <div className="note-composer">
      <textarea
        className="textarea"
        rows={3}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Qu’avez-vous constaté ou fait ? (optionnel si vous joignez une photo ou un mémo)"
        maxLength={4000}
        disabled={busy}
      />

      {pending.length > 0 && (
        <ul className="pending-list">
          {pending.map((p) => (
            <li key={p.id} className={`pending pending--${p.kind}`}>
              {p.kind === 'photo' && p.url && <img src={p.url} alt="" className="pending__thumb" />}
              {p.kind === 'audio' && p.url && (
                // eslint-disable-next-line jsx-a11y/media-has-caption
                <audio src={p.url} controls preload="metadata" className="note-audio" />
              )}
              {p.kind === 'video' && p.url && (
                // eslint-disable-next-line jsx-a11y/media-has-caption
                <video src={p.url} controls preload="metadata" className="note-video" />
              )}
              <div className="pending__meta">
                <span className="pending__name" title={p.file.name}>
                  {KIND_LABEL[p.kind]} · {p.file.name}
                </span>
                <span className="task-meta">{formatBytes(p.file.size)}</span>
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => removePending(p.id)}
                disabled={busy}
                aria-label="Retirer ce fichier"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="note-composer__bar">
        <div className="note-composer__tools">
          <input
            ref={photoRef}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            hidden
            onChange={onPick}
          />
          <input ref={fileRef} type="file" multiple hidden onChange={onPick} />
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => photoRef.current?.click()}
            disabled={busy || recording}
          >
            📷 Photo
          </button>
          {canRecord &&
            (recording ? (
              <button
                type="button"
                className="btn btn--danger btn--sm is-recording"
                onClick={stopRecording}
                disabled={busy}
              >
                ■ Arrêter · {mmss}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => void startRecording()}
                disabled={busy}
              >
                🎙 Mémo vocal
              </button>
            ))}
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => fileRef.current?.click()}
            disabled={busy || recording}
          >
            Fichier…
          </button>
        </div>
        <button
          type="button"
          className="btn btn--primary btn--sm"
          onClick={() => void submit()}
          disabled={busy || recording || (!body.trim() && pending.length === 0)}
        >
          {busy ? 'Enregistrement…' : 'Ajouter la note'}
        </button>
      </div>
    </div>
  );
}

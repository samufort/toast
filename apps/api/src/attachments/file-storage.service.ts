import {
  BadRequestException,
  Injectable,
  PayloadTooLargeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createReadStream, type ReadStream } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, isAbsolute, join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

/**
 * Allow-list of what can be stored. Anything executable or archive-like is
 * rejected up front; the list is deliberately conservative and easy to extend.
 * Audio types cover what browsers' MediaRecorder produces (webm/ogg on
 * Chromium + Firefox, mp4/m4a on Safari) plus common phone recordings.
 */
const ALLOWED_MIME = new Set<string>([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/heic',
  'image/heif',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
  'video/webm',
  'video/mp4',
  'video/quicktime',
  'text/plain',
  'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-outlook',
  'message/rfc822',
]);

export type UploadedFile = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

export type StoredFile = {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
};

/**
 * Local-disk blob store under UPLOADS_DIR. Owns validation (size, MIME,
 * file-name hygiene) and path safety; callers own the DB rows and audit.
 * Swapping to Azure Blob later means reimplementing save/open/remove here.
 */
@Injectable()
export class FileStorageService {
  private readonly root: string;
  readonly maxBytes: number;

  constructor(config: ConfigService) {
    const dir = config.get<string>('UPLOADS_DIR', './uploads');
    this.root = isAbsolute(dir) ? dir : resolve(process.cwd(), dir);
    this.maxBytes = Number(config.get('MAX_UPLOAD_MB', 20)) * 1024 * 1024;
  }

  /** Throws the French 400/413 the UI expects; returns the normalized MIME. */
  validate(file: UploadedFile | undefined): { mimeType: string } {
    if (!file) throw new BadRequestException('Aucun fichier reçu.');
    if (file.size > this.maxBytes) {
      throw new PayloadTooLargeException(
        `Le fichier dépasse la taille maximale de ${Math.round(this.maxBytes / 1024 / 1024)} Mo.`,
      );
    }
    // MediaRecorder reports e.g. "audio/webm;codecs=opus" — compare on the bare type.
    const mimeType = file.mimetype.split(';')[0].trim().toLowerCase();
    if (!ALLOWED_MIME.has(mimeType)) {
      throw new BadRequestException(
        `Type de fichier non autorisé (${mimeType}). Formats acceptés : PDF, images, audio, vidéo, Word, Excel, texte.`,
      );
    }
    return { mimeType };
  }

  /** Validate + write under `<subdir>/<uuid>.<ext>`. */
  async save(file: UploadedFile, subdir: string): Promise<StoredFile> {
    const { mimeType } = this.validate(file);
    const fileName = sanitizeFileName(file.originalname);
    const storageKey = join(subdir, `${randomUUID()}${extname(fileName).toLowerCase()}`);
    const abs = this.absolutePath(storageKey);
    await mkdir(dirname(abs), { recursive: true });
    await writeFile(abs, file.buffer);
    return { fileName, mimeType, sizeBytes: file.size, storageKey };
  }

  open(storageKey: string): ReadStream {
    return createReadStream(this.absolutePath(storageKey));
  }

  async remove(storageKey: string): Promise<void> {
    await rm(this.absolutePath(storageKey), { force: true });
  }

  /** Resolve a storage key under the root and refuse anything that escapes it. */
  private absolutePath(storageKey: string): string {
    const abs = resolve(this.root, storageKey);
    if (!abs.startsWith(this.root + '/') && abs !== this.root) {
      throw new BadRequestException('Chemin de fichier invalide.');
    }
    return abs;
  }
}

/** Keep the user's name readable but drop path separators and control chars. */
export function sanitizeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'fichier';
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return (cleaned || 'fichier').slice(0, 200);
}

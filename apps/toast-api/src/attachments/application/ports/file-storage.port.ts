import type { Readable } from 'node:stream';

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

/** Blob store. It owns validation and path safety; callers own the DB rows and the audit. */
export interface FileStorage {
  /** Throws the French 400/413 the UI expects; returns the normalized MIME type. */
  validate(file: UploadedFile | undefined): { mimeType: string };
  /** Validates, then writes under `<subdir>/<uuid>.<ext>`. */
  save(file: UploadedFile, subdir: string): Promise<StoredFile>;
  open(storageKey: string): Readable;
  remove(storageKey: string): Promise<void>;
}

export const FileStorage = Symbol('FileStorage');

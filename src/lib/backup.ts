import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { parseBackup, type Backup } from './backupFormat';

/** Largest backup file that restore will read. */
const MAX_BYTES = 50 * 1024 * 1024;

/** The file could not be read at all (as opposed to a file that is not a valid backup). */
export class ReadFailedError extends Error {}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** "2026-12-21" for file names. */
export function fileDate(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const TYPES = {
  csv: { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' },
  json: { mimeType: 'application/json', UTI: 'public.json' },
  pdf: { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' },
} as const;

/** Opens the share sheet for a file, so the user picks where it goes. The app keeps no copy it uses again. */
export async function shareFile(uri: string, kind: keyof typeof TYPES, dialogTitle: string): Promise<void> {
  await Sharing.shareAsync(uri, { ...TYPES[kind], dialogTitle });
}

/** Writes text to a dated file in the cache folder and opens the share sheet. Throws if either step fails. */
export async function shareTextFile(
  prefix: string,
  extension: 'csv' | 'json',
  content: string,
  dialogTitle: string,
): Promise<void> {
  const file = new File(Paths.cache, `${prefix}-${fileDate()}.${extension}`);
  if (file.exists) file.delete();
  file.create();
  await file.write(content);
  await shareFile(file.uri, extension, dialogTitle);
}

/**
 * Lets the user choose a backup file and reads it. Returns null when they cancel.
 * Throws `ReadFailedError` when the file can't be read, and `BackupError` when it is not a valid backup.
 */
export async function pickBackup(): Promise<Backup | null> {
  const result = await DocumentPicker.getDocumentAsync({
    // Some file providers report backups as plain text or a generic binary type.
    type: ['application/json', 'text/plain', 'application/octet-stream'],
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (asset.size != null && asset.size > MAX_BYTES) throw new ReadFailedError('file too large');
  let content: string;
  try {
    content = await new File(asset.uri).text();
  } catch (error) {
    throw new ReadFailedError(String(error));
  }
  return parseBackup(content);
}

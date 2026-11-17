import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { parseBackup, type Backup } from './backupFormat';

/** Largest backup file that restore will read. */
const MAX_BYTES = 50 * 1024 * 1024;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Writes text to a dated file in the cache folder and opens the share sheet. Throws if either step fails. */
export async function shareTextFile(
  prefix: string,
  extension: 'csv' | 'json',
  content: string,
  dialogTitle: string,
): Promise<void> {
  const now = new Date();
  const name = `${prefix}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.${extension}`;
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(content);
  const csv = extension === 'csv';
  await Sharing.shareAsync(file.uri, {
    mimeType: csv ? 'text/csv' : 'application/json',
    UTI: csv ? 'public.comma-separated-values-text' : 'public.json',
    dialogTitle,
  });
}

/**
 * Lets the user choose a backup file and reads it. Returns null when they cancel.
 * Throws when the chosen file is not a valid backup.
 */
export async function pickBackup(): Promise<Backup | null> {
  const result = await DocumentPicker.getDocumentAsync({
    // Some file providers report backups as plain text or a generic binary type.
    type: ['application/json', 'text/plain', 'application/octet-stream'],
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (asset.size != null && asset.size > MAX_BYTES) throw new Error('Invalid backup: file too large');
  return parseBackup(await new File(asset.uri).text());
}

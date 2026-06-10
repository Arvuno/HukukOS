import { z } from 'zod';

const DEFAULT_ALLOWED_MIME = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/heic',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/zip',
  'message/rfc822',
].join(',');

export const StorageConfigSchema = z.object({
  STORAGE_BACKEND: z.enum(['local', 's3']).default('local'),
  STORAGE_BUCKET: z.string().min(1).default('hukukos-evidence-local'),
  STORAGE_LOCAL_ROOT: z.string().default('.hukukos-storage'),
  STORAGE_MAX_BYTES: z.coerce.number().int().positive().default(50 * 1024 * 1024),
  STORAGE_ALLOWED_MIME: z.string().default(DEFAULT_ALLOWED_MIME),
  MALWARE_SCANNER: z.enum(['passthrough', 'clamav']).default('passthrough'),
});

export type StorageConfig = z.infer<typeof StorageConfigSchema>;

export function parseStorageConfig(env: NodeJS.ProcessEnv = process.env): StorageConfig {
  return StorageConfigSchema.parse({
    STORAGE_BACKEND: env.STORAGE_BACKEND,
    STORAGE_BUCKET: env.STORAGE_BUCKET,
    STORAGE_LOCAL_ROOT: env.STORAGE_LOCAL_ROOT,
    STORAGE_MAX_BYTES: env.STORAGE_MAX_BYTES,
    STORAGE_ALLOWED_MIME: env.STORAGE_ALLOWED_MIME,
    MALWARE_SCANNER: env.MALWARE_SCANNER,
  });
}

export function parseAllowedMime(csv: string): ReadonlySet<string> {
  return new Set(csv.split(',').map((s) => s.trim()).filter((s) => s.length > 0));
}

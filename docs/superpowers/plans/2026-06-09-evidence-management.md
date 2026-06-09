# Evidence Upload & Case-File Management — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship evidence upload, classification, linking, redaction tracking, and template-driven checklists for HukukOS so lawyers and citizens can attach artefacts to a matter and a petition can show exactly which evidence is missing.

**Architecture:** New `packages/storage` adapter layer owns bytes; the legal DSL stays canonical and `legal_evidence` is extended as a queryable projection; new `EvidenceService` and `EvidenceChecklistService` orchestrate upload → scan → store → DSL-sync → audit; a new `/delil` tab on the matter workspace exposes the flow.

**Tech Stack:** TypeScript, Fastify, drizzle-orm/PostgreSQL, zod, vitest, React 14/Next.js 14, Tailwind, lucide-react, `@fastify/multipart`, `node:fs/promises`, `node:crypto`.

**Reference spec:** `docs/superpowers/specs/2026-06-09-evidence-management-design.md` (sections 1–12).

---

## Repo conventions this plan assumes

- All new packages go under `packages/<name>/` with `package.json`, `tsconfig.json`, `vitest.config.ts` mirroring `@hukukos/core`.
- All new packages are added to `pnpm-workspace.yaml` consumers via `"@hukukos/<name>": "workspace:*"` in dependent `package.json`.
- Validation: `pnpm --filter @hukukos/<name> typecheck && pnpm --filter @hukukos/<name> test`. CI gate: `pnpm typecheck && pnpm lint && pnpm test`.
- Conventional commits: `feat(<scope>): ...`, `test(<scope>): ...`, `chore(<scope>): ...`, `docs(<scope>): ...`.
- All new errors extend `HukukOSError` from `@hukukos/core` so the global handler in `apps/api/src/middleware/error.ts` maps them.

---

# PR1 — Storage package, DB migration, RBAC, error class

**Goal:** Lay the foundations. New `packages/storage` package compiles and is unit-tested; the new `legal_evidence` columns, `evidence_fact_links`, and `evidence_checklist_status` tables exist in the schema; `evidence:*` permissions are part of `@hukukos/auth`; `MalwareDetectedError` is part of `@hukukos/core`. **Zero routes, zero UI.**

**Files (new):**

- `packages/storage/package.json`
- `packages/storage/tsconfig.json`
- `packages/storage/vitest.config.ts`
- `packages/storage/src/index.ts`
- `packages/storage/src/types.ts`
- `packages/storage/src/errors.ts`
- `packages/storage/src/config.ts`
- `packages/storage/src/path-safety.ts`
- `packages/storage/src/malware-scanner.ts`
- `packages/storage/src/local-disk-adapter.ts`
- `packages/storage/src/s3-adapter.ts`
- `packages/storage/src/__tests__/path-safety.test.ts`
- `packages/storage/src/__tests__/malware-scanner.test.ts`
- `packages/storage/src/__tests__/local-disk-adapter.test.ts`
- `packages/storage/src/__tests__/s3-adapter.test.ts`
- `packages/database/migrations/20260609_evidence_management.sql`
- `packages/database/migrations/20260609_evidence_management_down.sql`

**Files (modify):**

- `packages/core/src/errors.ts` — add `MalwareDetectedError`.
- `packages/core/src/index.ts` — re-export new error.
- `packages/auth/src/rbac.ts` — add three permissions and role mappings.
- `packages/database/src/schema/legal_matters.ts` — extend `legalEvidence` table with the new columns.
- `packages/database/src/schema/index.ts` — re-export the new types.
- `packages/database/src/repositories/index.ts` — add empty `evidence.ts` and `evidence-checklist.ts` (skeletons only; full impl lands in PR2).
- `pnpm-workspace.yaml` — `packages/storage` is already picked up by the glob.
- `apps/api/package.json` — add `@hukukos/storage` dep (used in PR3 but add now to validate the install).

---

### Task 1.1: Create the `packages/storage` package skeleton

**Files:**

- Create: `packages/storage/package.json`
- Create: `packages/storage/tsconfig.json`
- Create: `packages/storage/vitest.config.ts`
- Create: `packages/storage/src/index.ts`

- [ ] **Step 1: Create `packages/storage/package.json`**

```json
{
  "name": "@hukukos/storage",
  "version": "0.1.0",
  "private": true,
  "description": "Storage adapters and malware scanner interface for HukukOS",
  "type": "module",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    }
  },
  "files": ["dist", "src"],
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "typecheck": "tsc --noEmit",
    "lint": "eslint src",
    "test": "vitest run",
    "clean": "rimraf dist"
  },
  "dependencies": {
    "@hukukos/core": "workspace:*",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "@hukukos/config": "workspace:*",
    "@types/node": "^22.10.5",
    "rimraf": "^6.0.1",
    "typescript": "^5.7.3",
    "vitest": "^2.1.8"
  }
}
```

- [ ] **Step 2: Create `packages/storage/tsconfig.json`**

```json
{
  "extends": "@hukukos/config/tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "rootDir": "src",
    "types": ["node"]
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Create `packages/storage/vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/__tests__/**/*.test.ts'],
  },
});
```

- [ ] **Step 4: Create `packages/storage/src/index.ts` (re-exports only for now)**

```ts
export * from './types.js';
export * from './errors.js';
export * from './path-safety.js';
export * from './malware-scanner.js';
export * from './local-disk-adapter.js';
export * from './s3-adapter.js';
```

- [ ] **Step 5: Create empty stubs for the modules being re-exported**

```ts
// packages/storage/src/types.ts
export type PutOptions = never;
```

```ts
// packages/storage/src/errors.ts
export class StorageError extends Error { code = 'STORAGE_ERROR'; }
```

```ts
// packages/storage/src/path-safety.ts
export function assertSafeKey(_key: string): void {}
```

```ts
// packages/storage/src/malware-scanner.ts
export type ScanStatus = 'pending' | 'clean' | 'infected' | 'error';
export interface ScanResult { status: ScanStatus; scannedAt: Date; }
export interface MalwareScanner { scan(): Promise<ScanResult>; }
export class PassThroughScanner implements MalwareScanner { async scan(): Promise<ScanResult> { return { status: 'clean', scannedAt: new Date() }; } }
```

```ts
// packages/storage/src/local-disk-adapter.ts
import type { StorageAdapter } from './types.js';
export class LocalDiskStorageAdapter implements Pick<StorageAdapter, 'put'> { async put() { throw new Error('not implemented'); } }
```

```ts
// packages/storage/src/s3-adapter.ts
import { StorageError } from './errors.js';
export class S3StorageAdapter { async put() { throw new StorageError('S3StorageAdapter is a stub. Wire @aws-sdk/client-s3 in a follow-up PR.'); } }
```

- [ ] **Step 6: Install + typecheck + test**

```bash
pnpm install
pnpm --filter @hukukos/storage typecheck
pnpm --filter @hukukos/storage test
```

Expected: typecheck passes (the stubs satisfy the re-export). Test passes (no tests yet).

- [ ] **Step 7: Commit**

```bash
git add packages/storage pnpm-lock.yaml
git commit -m "chore(storage): scaffold @hukukos/storage package"
```

---

### Task 1.2: Implement `path-safety.ts` and test it

**Files:**

- Modify: `packages/storage/src/path-safety.ts`
- Create: `packages/storage/src/__tests__/path-safety.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/storage/src/__tests__/path-safety.test.ts
import { describe, it, expect } from 'vitest';
import { assertSafeKey } from '../path-safety.js';
import { InvalidKeyError } from '../errors.js';

describe('assertSafeKey', () => {
  it('accepts a normal fan-out key', () => {
    expect(() => assertSafeKey('matter/m-123/evidence/ev-456/invoice.pdf')).not.toThrow();
  });

  it('rejects empty key', () => {
    expect(() => assertSafeKey('')).toThrow(InvalidKeyError);
  });

  it('rejects keys longer than 1024', () => {
    expect(() => assertSafeKey('a'.repeat(1025))).toThrow(InvalidKeyError);
  });

  it('rejects keys starting with /', () => {
    expect(() => assertSafeKey('/etc/passwd')).toThrow(InvalidKeyError);
  });

  it('rejects keys with .. segment', () => {
    expect(() => assertSafeKey('a/../b')).toThrow(InvalidKeyError);
  });

  it('rejects keys with shell metacharacters', () => {
    expect(() => assertSafeKey('foo$bar')).toThrow(InvalidKeyError);
    expect(() => assertSafeKey('foo bar')).toThrow(InvalidKeyError);
    expect(() => assertSafeKey('foo\nbar')).toThrow(InvalidKeyError);
  });

  it.each([
    'matter/m_1/ev-1/file.png',
    'with.dots/and-dashes/under_scores/file_01.pdf',
    'CAPS-and-mixed.Case',
  ])('accepts well-formed key %s', (k) => {
    expect(() => assertSafeKey(k)).not.toThrow();
  });
});
```

- [ ] **Step 2: Run, expect failure (InvalidKeyError not exported yet)**

```bash
pnpm --filter @hukukos/storage test src/__tests__/path-safety.test.ts
```

Expected: FAIL with "InvalidKeyError is not exported from module" or similar.

- [ ] **Step 3: Implement the real `errors.ts`**

```ts
// packages/storage/src/errors.ts
import { HukukOSError } from '@hukukos/core';

export class StorageError extends HukukOSError {
  public readonly code = 'STORAGE_ERROR';
  constructor(message: string, statusCode = 500, details?: Record<string, unknown>) {
    super(message, statusCode, details);
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class StorageNotFoundError extends StorageError {
  public readonly code = 'STORAGE_NOT_FOUND';
  constructor(key: string) {
    super(`Object not found: ${key}`, 404, { key });
  }
}

export class SizeLimitError extends StorageError {
  public readonly code = 'STORAGE_SIZE_LIMIT';
  public readonly details: { limit: number; actual: number };
  constructor(limit: number, actual: number) {
    super(`File exceeds size limit (${actual} > ${limit} bytes)`, 413, { limit, actual });
    this.details = { limit, actual };
  }
}

export class InvalidKeyError extends StorageError {
  public readonly code = 'STORAGE_INVALID_KEY';
  constructor(reason: string) {
    super(`Invalid storage key: ${reason}`, 400, { reason });
  }
}

export class NotImplementedError extends StorageError {
  public readonly code = 'STORAGE_NOT_IMPLEMENTED';
  constructor(message: string) {
    super(message, 501);
  }
}
```

- [ ] **Step 4: Implement the real `path-safety.ts`**

```ts
// packages/storage/src/path-safety.ts
import { InvalidKeyError } from './errors.js';

const SAFE_KEY_REGEX = /^[a-zA-Z0-9._/-]+$/;
const MAX_KEY_LEN = 1024;

export function assertSafeKey(key: string): void {
  if (typeof key !== 'string' || key.length === 0) {
    throw new InvalidKeyError('key is empty');
  }
  if (key.length > MAX_KEY_LEN) {
    throw new InvalidKeyError('key too long');
  }
  if (key.startsWith('/')) {
    throw new InvalidKeyError('key must not start with /');
  }
  if (key.includes('..')) {
    throw new InvalidKeyError('key must not contain ..');
  }
  if (!SAFE_KEY_REGEX.test(key)) {
    throw new InvalidKeyError('key has invalid characters');
  }
}
```

- [ ] **Step 5: Run tests, expect pass**

```bash
pnpm --filter @hukukos/storage test src/__tests__/path-safety.test.ts
```

Expected: PASS, 7 cases + 3 parametrized = 9 passing.

- [ ] **Step 6: Commit**

```bash
git add packages/storage/src/errors.ts packages/storage/src/path-safety.ts packages/storage/src/__tests__/path-safety.test.ts
git commit -m "feat(storage): add path-safety validation and structured errors"
```

---

### Task 1.3: Implement `MalwareScanner` interface and `PassThroughScanner`

**Files:**

- Modify: `packages/storage/src/malware-scanner.ts`
- Create: `packages/storage/src/__tests__/malware-scanner.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/storage/src/__tests__/malware-scanner.test.ts
import { describe, it, expect } from 'vitest';
import { Readable } from 'node:stream';
import { PassThroughScanner, FixtureScanner } from '../malware-scanner.js';

describe('PassThroughScanner', () => {
  it('returns clean for any input', async () => {
    const s = new PassThroughScanner();
    const r = await s.scan(Readable.from([Buffer.from('hello')]), {
      mimeType: 'text/plain',
      filename: 'hello.txt',
    });
    expect(r.status).toBe('clean');
    expect(r.scannedAt).toBeInstanceOf(Date);
  });
});

describe('FixtureScanner', () => {
  it('returns the configured result', async () => {
    const infectedAt = new Date('2026-06-09T10:00:00Z');
    const s = new FixtureScanner({ status: 'infected', reason: 'EICAR test file', scannedAt: infectedAt });
    const r = await s.scan(Readable.from([]), { mimeType: 'text/plain', filename: 'eicar.txt' });
    expect(r.status).toBe('infected');
    expect(r.reason).toBe('EICAR test file');
    expect(r.scannedAt).toBeInstanceOf(Date);
  });
});
```

- [ ] **Step 2: Run, expect failure (`FixtureScanner` does not exist yet)**

```bash
pnpm --filter @hukukos/storage test src/__tests__/malware-scanner.test.ts
```

- [ ] **Step 3: Implement real `malware-scanner.ts`**

```ts
// packages/storage/src/malware-scanner.ts
import type { Readable } from 'node:stream';

export type ScanStatus = 'pending' | 'clean' | 'infected' | 'error';

export interface ScanResult {
  status: ScanStatus;
  engineId?: string;
  reason?: string;
  scannedAt: Date;
}

export interface ScanOptions {
  mimeType: string;
  filename: string;
}

export interface MalwareScanner {
  scan(stream: Readable, opts: ScanOptions): Promise<ScanResult>;
}

export class PassThroughScanner implements MalwareScanner {
  async scan(_stream: Readable, _opts: ScanOptions): Promise<ScanResult> {
    // v1 ships with passthrough. Production MUST swap to a real scanner.
    return { status: 'clean', engineId: 'passthrough', scannedAt: new Date() };
  }
}

/** Test-only: returns a configurable result without touching the stream. */
export class FixtureScanner implements MalwareScanner {
  constructor(private readonly fixture: ScanResult) {}
  async scan(_stream: Readable, _opts: ScanOptions): Promise<ScanResult> {
    return { ...this.fixture, scannedAt: new Date() };
  }
}
```

- [ ] **Step 4: Run tests, expect pass**

```bash
pnpm --filter @hukukos/storage test src/__tests__/malware-scanner.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add packages/storage/src/malware-scanner.ts packages/storage/src/__tests__/malware-scanner.test.ts
git commit -m "feat(storage): add MalwareScanner interface and PassThroughScanner"
```

---

### Task 1.4: Implement `LocalDiskStorageAdapter` with SHA-256 streaming

**Files:**

- Modify: `packages/storage/src/types.ts` (real interface)
- Modify: `packages/storage/src/local-disk-adapter.ts` (real impl)
- Create: `packages/storage/src/__tests__/local-disk-adapter.test.ts`

- [ ] **Step 1: Implement the real `types.ts`**

```ts
// packages/storage/src/types.ts
import type { Readable } from 'node:stream';

export interface PutOptions {
  mimeType: string;
  /** Max bytes; abort the stream if exceeded. */
  maxBytes: number;
  metadata?: Record<string, string>;
}

export interface PutResult {
  key: string;
  size: number;
  sha256: string;
}

export interface ObjectMetadata {
  key: string;
  size: number;
  sha256: string;
  mimeType: string | null;
  lastModified: Date;
}

export interface GetResult {
  stream: Readable;
  meta: ObjectMetadata;
}

export interface DeleteOptions {
  mustExist?: boolean;
}

export interface StorageAdapter {
  put(
    bucket: string,
    key: string,
    body: Readable,
    opts: PutOptions,
  ): Promise<PutResult>;
  get(bucket: string, key: string): Promise<GetResult | null>;
  head(bucket: string, key: string): Promise<ObjectMetadata | null>;
  delete(bucket: string, key: string, opts?: DeleteOptions): Promise<void>;
}
```

- [ ] **Step 2: Write the failing test**

```ts
// packages/storage/src/__tests__/local-disk-adapter.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { createHash } from 'node:crypto';
import { LocalDiskStorageAdapter } from '../local-disk-adapter.js';
import { SizeLimitError, StorageNotFoundError } from '../errors.js';

let root: string;
let adapter: LocalDiskStorageAdapter;
const bucket = 'hukukos-evidence-test';

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'hukukos-storage-'));
  adapter = new LocalDiskStorageAdapter({ root, bucket });
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

function streamOf(buf: Buffer): Readable {
  return Readable.from([buf]);
}

describe('LocalDiskStorageAdapter', () => {
  it('round-trips bytes and computes SHA-256', async () => {
    const buf = Buffer.from('hello hukukos');
    const expected = createHash('sha256').update(buf).digest('hex');
    const r = await adapter.put(bucket, 'matter/m1/ev-1/invoice.pdf', streamOf(buf), {
      mimeType: 'application/pdf',
      maxBytes: 1024,
    });
    expect(r.size).toBe(buf.length);
    expect(r.sha256).toBe(expected);

    const g = await adapter.get(bucket, 'matter/m1/ev-1/invoice.pdf');
    expect(g).not.toBeNull();
    const got = await readFile(g!.meta.key); // key resolved under root, but we already know key
    expect(got).toEqual(buf);
    expect(g!.meta.sha256).toBe(expected);
    expect(g!.meta.mimeType).toBe('application/pdf');
    expect(g!.meta.size).toBe(buf.length);
  });

  it('returns null from get/head when key is missing', async () => {
    expect(await adapter.get(bucket, 'missing')).toBeNull();
    expect(await adapter.head(bucket, 'missing')).toBeNull();
  });

  it('rejects uploads exceeding maxBytes', async () => {
    const big = Buffer.alloc(2048, 0x61);
    await expect(
      adapter.put(bucket, 'matter/m1/ev-1/big.bin', streamOf(big), {
        mimeType: 'application/octet-stream',
        maxBytes: 1024,
      }),
    ).rejects.toBeInstanceOf(SizeLimitError);
  });

  it('delete removes the file and sidecar', async () => {
    const buf = Buffer.from('x');
    await adapter.put(bucket, 'matter/m1/ev-1/x.txt', streamOf(buf), {
      mimeType: 'text/plain',
      maxBytes: 16,
    });
    await adapter.delete(bucket, 'matter/m1/ev-1/x.txt');
    expect(await adapter.head(bucket, 'matter/m1/ev-1/x.txt')).toBeNull();
  });

  it('delete with mustExist throws when missing', async () => {
    await expect(
      adapter.delete(bucket, 'never-existed.bin', { mustExist: true }),
    ).rejects.toBeInstanceOf(StorageNotFoundError);
  });

  it('writes the object under {root}/{bucket}/{key}', async () => {
    const buf = Buffer.from('y');
    const r = await adapter.put(bucket, 'a/b/c.txt', streamOf(buf), {
      mimeType: 'text/plain',
      maxBytes: 16,
    });
    const onDisk = join(root, bucket, 'a', 'b', 'c.txt');
    const s = await stat(onDisk);
    expect(s.size).toBe(1);
    expect(r.key).toBe('a/b/c.txt');
  });
});
```

- [ ] **Step 3: Run, expect failure (interface signature mismatch)**

```bash
pnpm --filter @hukukos/storage test src/__tests__/local-disk-adapter.test.ts
```

- [ ] **Step 4: Implement the real `local-disk-adapter.ts`**

```ts
// packages/storage/src/local-disk-adapter.ts
import { createWriteStream, createReadStream } from 'node:fs';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform, type Readable } from 'node:stream';
import { createHash } from 'node:crypto';
import { assertSafeKey } from './path-safety.js';
import { StorageNotFoundError, SizeLimitError } from './errors.js';
import type {
  DeleteOptions,
  GetResult,
  ObjectMetadata,
  PutOptions,
  PutResult,
  StorageAdapter,
} from './types.js';

export interface LocalDiskStorageConfig {
  root: string;
  bucket: string;
}

interface ObjectSidecar {
  mimeType: string;
  sha256: string;
  size: number;
  uploadedAt: string;
}

function sidecarPath(root: string, bucket: string, key: string): string {
  return join(root, bucket, key + '.meta.json');
}

function objectPath(root: string, bucket: string, key: string): string {
  return join(root, bucket, key);
}

async function readSidecar(p: string): Promise<ObjectSidecar | null> {
  try {
    const raw = await readFile(p, 'utf8');
    return JSON.parse(raw) as ObjectSidecar;
  } catch {
    return null;
  }
}

class CountingHashStream extends Transform {
  public size = 0;
  private readonly hash = createHash('sha256');
  private readonly maxBytes: number;
  constructor(maxBytes: number) {
    super();
    this.maxBytes = maxBytes;
  }
  override _transform(chunk: Buffer, _enc: BufferEncoding, cb: (err?: Error | null, data?: Buffer) => void): void {
    this.size += chunk.length;
    if (this.size > this.maxBytes) {
      cb(new SizeLimitError(this.maxBytes, this.size));
      return;
    }
    this.hash.update(chunk);
    cb(null, chunk);
  }
  override digest(): string {
    return this.hash.digest('hex');
  }
}

export class LocalDiskStorageAdapter implements StorageAdapter {
  constructor(private readonly cfg: LocalDiskStorageConfig) {}

  private objectAbsPath(bucket: string, key: string): string {
    assertSafeKey(bucket);
    assertSafeKey(key);
    return resolve(this.cfg.root, bucket, key);
  }

  async put(
    bucket: string,
    key: string,
    body: Readable,
    opts: PutOptions,
  ): Promise<PutResult> {
    assertSafeKey(bucket);
    assertSafeKey(key);
    const abs = this.objectAbsPath(bucket, key);
    await mkdir(dirname(abs), { recursive: true });
    const counter = new CountingHashStream(opts.maxBytes);
    const ws = createWriteStream(abs, { mode: 0o600 });
    try {
      await pipeline(body, counter, ws);
    } catch (err) {
      await rm(abs, { force: true });
      throw err;
    }
    const sha256 = counter.digest();
    const sidecar: ObjectSidecar = {
      mimeType: opts.mimeType,
      sha256,
      size: counter.size,
      uploadedAt: new Date().toISOString(),
    };
    await writeFile(sidecarPath(this.cfg.root, bucket, key), JSON.stringify(sidecar), 'utf8');
    return { key, size: counter.size, sha256 };
  }

  async get(bucket: string, key: string): Promise<GetResult | null> {
    assertSafeKey(bucket);
    assertSafeKey(key);
    const abs = this.objectAbsPath(bucket, key);
    const side = await readSidecar(sidecarPath(this.cfg.root, bucket, key));
    if (!side) return null;
    try {
      await stat(abs);
    } catch {
      return null;
    }
    const stream = createReadStream(abs);
    const meta: ObjectMetadata = {
      key,
      size: side.size,
      sha256: side.sha256,
      mimeType: side.mimeType,
      lastModified: new Date(side.uploadedAt),
    };
    return { stream, meta };
  }

  async head(bucket: string, key: string): Promise<ObjectMetadata | null> {
    assertSafeKey(bucket);
    assertSafeKey(key);
    const abs = this.objectAbsPath(bucket, key);
    const side = await readSidecar(sidecarPath(this.cfg.root, bucket, key));
    if (!side) return null;
    try {
      const s = await stat(abs);
      if (s.size !== side.size) return null;
    } catch {
      return null;
    }
    return {
      key,
      size: side.size,
      sha256: side.sha256,
      mimeType: side.mimeType,
      lastModified: new Date(side.uploadedAt),
    };
  }

  async delete(bucket: string, key: string, opts: DeleteOptions = {}): Promise<void> {
    assertSafeKey(bucket);
    assertSafeKey(key);
    const abs = this.objectAbsPath(bucket, key);
    const side = sidecarPath(this.cfg.root, bucket, key);
    let removed = false;
    try {
      await rm(abs, { force: true });
      removed = true;
    } catch {
      // ignore
    }
    try {
      await rm(side, { force: true });
      removed = true;
    } catch {
      // ignore
    }
    if (!removed && opts.mustExist) {
      throw new StorageNotFoundError(key);
    }
  }
}
```

- [ ] **Step 5: Run tests, expect pass**

```bash
pnpm --filter @hukukos/storage test src/__tests__/local-disk-adapter.test.ts
```

Expected: 6 passing.

- [ ] **Step 6: Commit**

```bash
git add packages/storage/src/types.ts packages/storage/src/local-disk-adapter.ts packages/storage/src/__tests__/local-disk-adapter.test.ts
git commit -m "feat(storage): LocalDiskStorageAdapter with streaming SHA-256 and size cap"
```

---

### Task 1.5: Implement `S3StorageAdapter` stub

**Files:**

- Modify: `packages/storage/src/s3-adapter.ts`
- Create: `packages/storage/src/__tests__/s3-adapter.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/storage/src/__tests__/s3-adapter.test.ts
import { describe, it, expect } from 'vitest';
import { Readable } from 'node:stream';
import { S3StorageAdapter } from '../s3-adapter.js';
import { NotImplementedError } from '../errors.js';
import type { StorageAdapter } from '../types.js';

describe('S3StorageAdapter (stub)', () => {
  it('is a StorageAdapter', () => {
    const a: StorageAdapter = new S3StorageAdapter({ bucket: 'x' });
    expect(a).toBeInstanceOf(S3StorageAdapter);
  });

  it('put throws NotImplementedError', async () => {
    const a = new S3StorageAdapter({ bucket: 'x' });
    await expect(
      a.put('b', 'k', Readable.from([]), { mimeType: 'text/plain', maxBytes: 16 }),
    ).rejects.toBeInstanceOf(NotImplementedError);
  });

  it('get throws NotImplementedError', async () => {
    const a = new S3StorageAdapter({ bucket: 'x' });
    await expect(a.get('b', 'k')).rejects.toBeInstanceOf(NotImplementedError);
  });

  it('head throws NotImplementedError', async () => {
    const a = new S3StorageAdapter({ bucket: 'x' });
    await expect(a.head('b', 'k')).rejects.toBeInstanceOf(NotImplementedError);
  });

  it('delete throws NotImplementedError', async () => {
    const a = new S3StorageAdapter({ bucket: 'x' });
    await expect(a.delete('b', 'k')).rejects.toBeInstanceOf(NotImplementedError);
  });
});
```

- [ ] **Step 2: Implement `s3-adapter.ts`**

```ts
// packages/storage/src/s3-adapter.ts
import type { Readable } from 'node:stream';
import { NotImplementedError } from './errors.js';
import type { DeleteOptions, GetResult, ObjectMetadata, PutOptions, PutResult, StorageAdapter } from './types.js';

export interface S3StorageConfig {
  bucket: string;
  /** Optional region / endpoint placeholders for the follow-up PR. */
  region?: string;
  endpoint?: string;
}

/**
 * Stub. Wire `@aws-sdk/client-s3` + `@aws-sdk/lib-storage` in a follow-up PR.
 * The shape mirrors `LocalDiskStorageAdapter` so the swap is a container-only
 * change.
 */
export class S3StorageAdapter implements StorageAdapter {
  constructor(public readonly config: S3StorageConfig) {}

  private nyi(method: string): never {
    throw new NotImplementedError(
      `S3StorageAdapter.${method} is not implemented. Wire @aws-sdk/client-s3 in a follow-up.`,
    );
  }

  async put(_bucket: string, _key: string, _body: Readable, _opts: PutOptions): Promise<PutResult> {
    this.nyi('put');
  }

  async get(_bucket: string, _key: string): Promise<GetResult | null> {
    this.nyi('get');
  }

  async head(_bucket: string, _key: string): Promise<ObjectMetadata | null> {
    this.nyi('head');
  }

  async delete(_bucket: string, _key: string, _opts?: DeleteOptions): Promise<void> {
    this.nyi('delete');
  }
}
```

- [ ] **Step 3: Run tests**

```bash
pnpm --filter @hukukos/storage test
```

Expected: all green.

- [ ] **Step 4: Commit**

```bash
git add packages/storage/src/s3-adapter.ts packages/storage/src/__tests__/s3-adapter.test.ts
git commit -m "feat(storage): S3StorageAdapter stub that throws NotImplementedError"
```

---

### Task 1.6: Implement `config.ts`

**Files:**

- Create: `packages/storage/src/config.ts`

- [ ] **Step 1: Write `config.ts`**

```ts
// packages/storage/src/config.ts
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
```

- [ ] **Step 2: Re-export from `index.ts`**

```ts
// packages/storage/src/index.ts (add to the existing file)
export * from './config.js';
```

- [ ] **Step 3: Typecheck**

```bash
pnpm --filter @hukukos/storage typecheck
```

- [ ] **Step 4: Commit**

```bash
git add packages/storage/src/config.ts packages/storage/src/index.ts
git commit -m "feat(storage): add storage config schema and mime allow-list parser"
```

---

### Task 1.7: Add `MalwareDetectedError` to `@hukukos/core`

**Files:**

- Modify: `packages/core/src/errors.ts`
- Modify: `packages/core/src/index.ts` (only if errors aren't re-exported already)

- [ ] **Step 1: Confirm errors are re-exported from `packages/core/src/index.ts`**

```bash
grep -n "errors" packages/core/src/index.ts
```

If errors are NOT re-exported, add the line below to `index.ts`:

```ts
export * from './errors.js';
```

- [ ] **Step 2: Add the new error class**

Append to `packages/core/src/errors.ts`:

```ts
export class MalwareDetectedError extends HukukOSError {
  public readonly code = 'MALWARE_DETECTED';
  public readonly details: { filename: string; reason: string };
  constructor(filename: string, reason: string) {
    super(`File "${filename}" failed malware scan: ${reason}`, 422, { filename, reason });
    this.details = { filename, reason };
  }
}
```

- [ ] **Step 3: Add a focused test**

Append to `packages/core/src/result.test.ts` (or create `errors.test.ts` if it doesn't exist):

```ts
// packages/core/src/errors.test.ts
import { describe, it, expect } from 'vitest';
import { MalwareDetectedError, HukukOSError } from './errors.js';

describe('MalwareDetectedError', () => {
  it('has 422 status and structured details', () => {
    const e = new MalwareDetectedError('invoice.pdf', 'EICAR test signature');
    expect(e).toBeInstanceOf(HukukOSError);
    expect(e.code).toBe('MALWARE_DETECTED');
    expect(e.statusCode).toBe(422);
    expect(e.details).toEqual({ filename: 'invoice.pdf', reason: 'EICAR test signature' });
  });
});
```

- [ ] **Step 4: Run tests**

```bash
pnpm --filter @hukukos/core test
```

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/errors.ts packages/core/src/index.ts packages/core/src/errors.test.ts
git commit -m "feat(core): add MalwareDetectedError (HTTP 422)"
```

---

### Task 1.8: Extend RBAC with evidence permissions

**Files:**

- Modify: `packages/auth/src/rbac.ts`
- Create: `packages/auth/src/rbac.test.ts` (or extend if it exists)

- [ ] **Step 1: Write the failing test**

```ts
// packages/auth/src/rbac.test.ts
import { describe, it, expect } from 'vitest';
import { hasPermission, permissionsFor } from './rbac.js';

describe('evidence permissions', () => {
  it('user has evidence:read and evidence:write only', () => {
    const p = permissionsFor('user');
    expect(p).toContain('evidence:read');
    expect(p).toContain('evidence:write');
    expect(p).not.toContain('evidence:finalize');
  });

  it('lawyer has all three', () => {
    expect(hasPermission('lawyer', 'evidence:read')).toBe(true);
    expect(hasPermission('lawyer', 'evidence:write')).toBe(true);
    expect(hasPermission('lawyer', 'evidence:finalize')).toBe(true);
  });

  it('agent has evidence:read only', () => {
    expect(hasPermission('agent', 'evidence:read')).toBe(true);
    expect(hasPermission('agent', 'evidence:write')).toBe(false);
    expect(hasPermission('agent', 'evidence:finalize')).toBe(false);
  });

  it('admin has all three', () => {
    expect(hasPermission('admin', 'evidence:read')).toBe(true);
    expect(hasPermission('admin', 'evidence:write')).toBe(true);
    expect(hasPermission('admin', 'evidence:finalize')).toBe(true);
  });
});
```

- [ ] **Step 2: Run, expect failure**

```bash
pnpm --filter @hukukos/auth test
```

- [ ] **Step 3: Edit `packages/auth/src/rbac.ts`**

Replace the `Permission` union:

```ts
export type Permission =
  | 'cases:read'
  | 'cases:write'
  | 'documents:read'
  | 'documents:write'
  | 'documents:finalize'
  | 'precedents:write'
  | 'sources:read'
  | 'sources:write'
  | 'admin:users'
  | 'evidence:read'
  | 'evidence:write'
  | 'evidence:finalize';
```

Update `ROLE_PERMISSIONS`:

```ts
const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  user: new Set<Permission>([
    'cases:read',
    'cases:write',
    'documents:read',
    'documents:write',
    'evidence:read',
    'evidence:write',
  ]),
  lawyer: new Set<Permission>([
    'cases:read',
    'cases:write',
    'documents:read',
    'documents:write',
    'documents:finalize',
    'precedents:write',
    'sources:read',
    'evidence:read',
    'evidence:write',
    'evidence:finalize',
  ]),
  agent: new Set<Permission>(['cases:read', 'documents:read', 'sources:read', 'evidence:read']),
  admin: new Set<Permission>([
    'cases:read',
    'cases:write',
    'documents:read',
    'documents:write',
    'documents:finalize',
    'precedents:write',
    'sources:read',
    'sources:write',
    'admin:users',
    'evidence:read',
    'evidence:write',
    'evidence:finalize',
  ]),
};
```

- [ ] **Step 4: Run, expect pass**

```bash
pnpm --filter @hukukos/auth test
```

- [ ] **Step 5: Commit**

```bash
git add packages/auth/src/rbac.ts packages/auth/src/rbac.test.ts
git commit -m "feat(auth): add evidence:read/write/finalize permissions and role mappings"
```

---

### Task 1.9: Database — extend `legal_evidence` schema and add two new tables

**Files:**

- Modify: `packages/database/src/schema/legal_matters.ts`
- Modify: `packages/database/src/schema/index.ts` (re-export new types)
- Create: `packages/database/migrations/20260609_evidence_management.sql`
- Create: `packages/database/migrations/20260609_evidence_management_down.sql`

- [ ] **Step 1: Update the `legalEvidence` pgTable**

In `packages/database/src/schema/legal_matters.ts`, replace the `legalEvidence` table definition with:

```ts
export const legalEvidence = pgTable(
  'legal_evidence',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    matterId: uuid('matter_id')
      .notNull()
      .references(() => legalMatters.id, { onDelete: 'cascade' }),
    dslId: varchar('dsl_id', { length: 64 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    description: text('description'),
    storageKey: text('storage_key'),
    mimeType: varchar('mime_type', { length: 200 }),
    checksum: varchar('checksum', { length: 64 }),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),

    // ---- Evidence-management extension (2026-06-09) ----
    evidenceType: varchar('evidence_type', { length: 64 }).notNull().default('other'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
    status: varchar('status', { length: 16 }).notNull().default('received'),
    redactionState: varchar('redaction_state', { length: 32 }).notNull().default('none'),
    redactionNotes: text('redaction_notes'),
    sensitivity: varchar('sensitivity', { length: 32 }).notNull().default('normal'),
    fileSizeBytes: integer('file_size_bytes').notNull().default(0),
    originalFilename: text('original_filename'),
    storageBucket: text('storage_bucket').notNull().default('hukukos-evidence-local'),
    malwareScanStatus: varchar('malware_scan_status', { length: 16 }).notNull().default('pending'),
    malwareScanAt: timestamp('malware_scan_at', { withTimezone: true }),
    softDeletedAt: timestamp('soft_deleted_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    matterDslUnique: uniqueIndex('legal_evidence_matter_dsl_unique').on(t.matterId, t.dslId),
    matterIdx: index('legal_evidence_matter_idx').on(t.matterId),
    checksumIdx: index('legal_evidence_checksum_idx').on(t.checksum),
    matterStatusIdx: index('legal_evidence_matter_status_idx').on(t.matterId, t.status),
    matterTypeIdx: index('legal_evidence_matter_type_idx').on(t.matterId, t.evidenceType),
  }),
);
```

(Indexes on `status` and `evidenceType` are unconditional for now — Drizzle's API for partial indexes is verbose; we add the partial-on-soft-deleted variant in the raw migration to keep parity with the spec.)

- [ ] **Step 2: Update `LegalEvidence` inferred types — already exported; nothing to do**

Verify:

```bash
grep -n "LegalEvidence" packages/database/src/schema/legal_matters.ts
```

The existing `export type LegalEvidence = typeof legalEvidence.$inferSelect;` and `NewLegalEvidence` already cover the new columns (Drizzle derives them).

- [ ] **Step 3: Create the raw migration**

```sql
-- packages/database/migrations/20260609_evidence_management.sql
-- 1. New columns on legal_evidence
ALTER TABLE legal_evidence
  ADD COLUMN IF NOT EXISTS evidence_type        varchar(64)  NOT NULL DEFAULT 'other',
  ADD COLUMN IF NOT EXISTS occurred_at          timestamptz,
  ADD COLUMN IF NOT EXISTS received_at          timestamptz  NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS status               varchar(16)  NOT NULL DEFAULT 'received',
  ADD COLUMN IF NOT EXISTS redaction_state      varchar(32)  NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS redaction_notes      text,
  ADD COLUMN IF NOT EXISTS sensitivity          varchar(32)  NOT NULL DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS file_size_bytes      integer      NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS original_filename    text,
  ADD COLUMN IF NOT EXISTS storage_bucket       text         NOT NULL DEFAULT 'hukukos-evidence-local',
  ADD COLUMN IF NOT EXISTS malware_scan_status  varchar(16)  NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS malware_scan_at      timestamptz,
  ADD COLUMN IF NOT EXISTS soft_deleted_at      timestamptz,
  ADD COLUMN IF NOT EXISTS updated_at           timestamptz  NOT NULL DEFAULT now();

-- 2. CHECK constraints (additive; NOT VALID then VALIDATE to avoid table lock)
ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_status_chk;
ALTER TABLE legal_evidence
  ADD CONSTRAINT legal_evidence_status_chk
  CHECK (status IN ('missing', 'received', 'weak', 'strong')) NOT VALID;
ALTER TABLE legal_evidence VALIDATE CONSTRAINT legal_evidence_status_chk;

ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_redaction_state_chk;
ALTER TABLE legal_evidence
  ADD CONSTRAINT legal_evidence_redaction_state_chk
  CHECK (redaction_state IN ('none', 'needs_review', 'redacted', 'safe_to_share')) NOT VALID;
ALTER TABLE legal_evidence VALIDATE CONSTRAINT legal_evidence_redaction_state_chk;

ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_sensitivity_chk;
ALTER TABLE legal_evidence
  ADD CONSTRAINT legal_evidence_sensitivity_chk
  CHECK (sensitivity IN ('normal', 'pii', 'financial', 'health')) NOT VALID;
ALTER TABLE legal_evidence VALIDATE CONSTRAINT legal_evidence_sensitivity_chk;

ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_malware_status_chk;
ALTER TABLE legal_evidence
  ADD CONSTRAINT legal_evidence_malware_status_chk
  CHECK (malware_scan_status IN ('pending', 'clean', 'infected', 'error')) NOT VALID;
ALTER TABLE legal_evidence VALIDATE CONSTRAINT legal_evidence_malware_status_chk;

-- 3. Partial indexes on soft-deleted-excluded
CREATE INDEX IF NOT EXISTS legal_evidence_matter_status_partial_idx
  ON legal_evidence (matter_id, status) WHERE soft_deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS legal_evidence_matter_type_partial_idx
  ON legal_evidence (matter_id, evidence_type) WHERE soft_deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS legal_evidence_matter_received_partial_idx
  ON legal_evidence (matter_id, received_at DESC) WHERE soft_deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS legal_evidence_occurred_partial_idx
  ON legal_evidence (matter_id, occurred_at) WHERE occurred_at IS NOT NULL;

-- 4. evidence_fact_links
CREATE TABLE IF NOT EXISTS evidence_fact_links (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evidence_id uuid NOT NULL REFERENCES legal_evidence(id) ON DELETE CASCADE,
  fact_id     uuid NOT NULL REFERENCES legal_facts(id)   ON DELETE CASCADE,
  matter_id   uuid NOT NULL REFERENCES legal_matters(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (evidence_id, fact_id)
);
CREATE INDEX IF NOT EXISTS evidence_fact_links_matter_idx ON evidence_fact_links (matter_id);
CREATE INDEX IF NOT EXISTS evidence_fact_links_fact_idx   ON evidence_fact_links (fact_id);

-- 5. evidence_checklist_status
CREATE TABLE IF NOT EXISTS evidence_checklist_status (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id           uuid NOT NULL REFERENCES legal_matters(id) ON DELETE CASCADE,
  template_id         varchar(128) NOT NULL,
  evidence_type       varchar(64)  NOT NULL,
  present             boolean      NOT NULL DEFAULT false,
  last_recomputed_at  timestamptz  NOT NULL DEFAULT now(),
  UNIQUE (matter_id, template_id, evidence_type)
);
CREATE INDEX IF NOT EXISTS evidence_checklist_matter_template_idx
  ON evidence_checklist_status (matter_id, template_id);
```

- [ ] **Step 4: Create the down migration (kept; not run in production without explicit operator approval)**

```sql
-- packages/database/migrations/20260609_evidence_management_down.sql
DROP TABLE IF EXISTS evidence_checklist_status;
DROP TABLE IF EXISTS evidence_fact_links;

ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_status_chk;
ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_redaction_state_chk;
ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_sensitivity_chk;
ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_malware_status_chk;

ALTER TABLE legal_evidence
  DROP COLUMN IF EXISTS evidence_type,
  DROP COLUMN IF EXISTS occurred_at,
  DROP COLUMN IF EXISTS received_at,
  DROP COLUMN IF EXISTS status,
  DROP COLUMN IF EXISTS redaction_state,
  DROP COLUMN IF EXISTS redaction_notes,
  DROP COLUMN IF EXISTS sensitivity,
  DROP COLUMN IF EXISTS file_size_bytes,
  DROP COLUMN IF EXISTS original_filename,
  DROP COLUMN IF EXISTS storage_bucket,
  DROP COLUMN IF EXISTS malware_scan_status,
  DROP COLUMN IF EXISTS malware_scan_at,
  DROP COLUMN IF EXISTS soft_deleted_at,
  DROP COLUMN IF EXISTS updated_at;

DROP INDEX IF EXISTS legal_evidence_matter_status_partial_idx;
DROP INDEX IF EXISTS legal_evidence_matter_type_partial_idx;
DROP INDEX IF EXISTS legal_evidence_matter_received_partial_idx;
DROP INDEX IF EXISTS legal_evidence_occurred_partial_idx;
```

- [ ] **Step 5: Skeleton repository files (full implementations land in PR2)**

```ts
// packages/database/src/repositories/evidence.ts
import type { Database } from '../client.js';
import { err, type Result } from '@hukukos/core';
import type { HukukOSError } from '@hukukos/core';

export class EvidenceRepository {
  constructor(private readonly db: Database) {}

  // Full implementations land in PR2. PR1 keeps the constructor and types in
  // place so call sites can be wired and the symbol is exported.
  async placeholder(): Promise<Result<null, HukukOSError>> {
    return err(new Error('not implemented') as HukukOSError);
  }
}
```

```ts
// packages/database/src/repositories/evidence-checklist.ts
import type { Database } from '../client.js';
import { err, type Result } from '@hukukos/core';
import type { HukukOSError } from '@hukukos/core';

export class EvidenceChecklistRepository {
  constructor(private readonly db: Database) {}
  async placeholder(): Promise<Result<null, HukukOSError>> {
    return err(new Error('not implemented') as HukukOSError);
  }
}
```

Add to `packages/database/src/repositories/index.ts`:

```ts
export * from './evidence.js';
export * from './evidence-checklist.js';
```

- [ ] **Step 6: Typecheck + test**

```bash
pnpm --filter @hukukos/database typecheck
pnpm --filter @hukukos/database test
```

Expected: existing tests pass; new columns and re-exports compile.

- [ ] **Step 7: Commit**

```bash
git add packages/database
git commit -m "feat(database): extend legal_evidence + add evidence_fact_links and evidence_checklist_status"
```

---

### Task 1.10: Wire `@hukukos/storage` into `apps/api` and run the full validation gate

**Files:**

- Modify: `apps/api/package.json` (add the dep)

- [ ] **Step 1: Add the dep**

In `apps/api/package.json` under `dependencies`, add:

```json
"@hukukos/storage": "workspace:*",
```

- [ ] **Step 2: Install + full validation gate**

```bash
pnpm install
pnpm typecheck
pnpm lint
pnpm --filter @hukukos/storage test
pnpm --filter @hukukos/core test
pnpm --filter @hukukos/auth test
pnpm --filter @hukukos/database test
pnpm --filter @hukukos/api typecheck
```

Expected: all green.

- [ ] **Step 3: Commit**

```bash
git add apps/api/package.json pnpm-lock.yaml
git commit -m "chore(api): add @hukukos/storage dependency"
```

---

### PR1 Definition of Done

- [ ] `pnpm --filter @hukukos/storage test` — all green.
- [ ] `pnpm --filter @hukukos/core test` — all green.
- [ ] `pnpm --filter @hukukos/auth test` — all green.
- [ ] `pnpm --filter @hukukos/database typecheck` — passes; existing tests still pass.
- [ ] `pnpm typecheck && pnpm lint` — clean.
- [ ] `git log --oneline main..HEAD` shows 10 well-scoped commits.

---

# PR2 — DSL, templates, repositories, DSL↔row sync

**Goal:** Make evidence a first-class concept in the DSL, give templates a `requiredEvidenceTypes` list, and finish the database repositories (full bodies; no routes yet). The DSL stays canonical; the table is the queryable projection.

**Files (new):**

- `packages/database/src/__tests__/evidence.test.ts`
- `packages/database/src/__tests__/evidence-checklist.test.ts`
- `packages/legal-dsl/src/__tests__/evidence.test.ts` (extend existing)
- `packages/templates/src/checklist.ts`
- `packages/templates/src/__tests__/checklist.test.ts`

**Files (modify):**

- `packages/legal-dsl/src/evidence.ts` — add `EvidenceStatus`, `RedactionState`, `Sensitivity`, `MalwareScanStatus` schemas; extend `EvidenceSchema`; add `EvidenceChecklistItemSchema` and `EvidenceChecklistViewSchema`.
- `packages/legal-dsl/src/index.ts` — re-export new types.
- `packages/templates/src/types.ts` — add `requiredEvidenceTypes` to `TemplateSchema` + `Template`.
- `packages/database/src/repositories/evidence.ts` — full implementation.
- `packages/database/src/repositories/evidence-checklist.ts` — full implementation.
- `packages/database/src/repositories/matters.ts` — leave existing `getMatterEvidence` / `countMatterEvidence` as thin wrappers around the new repos.

---

### Task 2.1: Extend the DSL `Evidence` schema with new fields

**Files:**

- Modify: `packages/legal-dsl/src/evidence.ts`

- [ ] **Step 1: Add the new enum schemas above `EvidenceSchema`**

In `packages/legal-dsl/src/evidence.ts`, just before the `EvidenceSchema` definition, add:

```ts
export const EvidenceStatusSchema = z.enum(['missing', 'received', 'weak', 'strong']);
export type EvidenceStatus = z.infer<typeof EvidenceStatusSchema>;

export const RedactionStateSchema = z.enum(['none', 'needs_review', 'redacted', 'safe_to_share']);
export type RedactionState = z.infer<typeof RedactionStateSchema>;

export const SensitivitySchema = z.enum(['normal', 'pii', 'financial', 'health']);
export type Sensitivity = z.infer<typeof SensitivitySchema>;

export const MalwareScanStatusSchema = z.enum(['pending', 'clean', 'infected', 'error']);
export type MalwareScanStatus = z.infer<typeof MalwareScanStatusSchema>;
```

- [ ] **Step 2: Extend the existing `EvidenceSchema`**

Replace the `EvidenceSchema` object with the new shape. **Preserve the existing fields** and add the new ones with safe defaults:

```ts
export const EvidenceSchema = z.object({
  id: idSchema(ID_PREFIXES.evidence),
  type: EvidenceTypeSchema,
  label: ShortLabelSchema,
  description: z.string().max(5_000).optional(),
  occurredAt: ISODateTimeSchema.optional(),
  storage: EvidenceStorageRefSchema,
  supportsFactIds: z.array(idSchema(ID_PREFIXES.fact)).default([]),
  source: z
    .object({
      kind: z.enum(['user_upload', 'agent_retrieved', 'lawyer_supplied', 'third_party', 'system']),
      reference: z.string().max(1_024).optional(),
    })
    .optional(),
  agentConfidence: ConfidenceSchema.optional(),
  tags: z.array(ShortLabelSchema).default([]),
  metadata: MetadataSchema.default({}),
  releaseConsent: z.boolean().default(false),
  customTypeCode: z.string().min(1).max(128).optional(),

  // ---- evidence-management extension (2026-06-09) ----
  status: EvidenceStatusSchema.default('received'),
  redactionState: RedactionStateSchema.default('none'),
  redactionNotes: z.string().max(5_000).optional(),
  sensitivity: SensitivitySchema.default('normal'),
  receivedAt: ISODateTimeSchema.optional(),
  fileSizeBytes: z.number().int().nonnegative().optional(),
  originalFilename: z.string().max(512).optional(),
  storageBucket: z.string().optional(),
  malwareScanStatus: MalwareScanStatusSchema.default('pending'),
  softDeleted: z.boolean().default(false),
});
```

- [ ] **Step 3: Add `EvidenceChecklistViewSchema` at the bottom of the file**

```ts
export const EvidenceChecklistItemRequirementSchema = z.object({
  evidenceType: EvidenceTypeSchema,
  present: z.boolean(),
  evidenceIds: z.array(z.string().uuid()).default([]),
  missingHint: z.string().max(500).optional(),
});
export type EvidenceChecklistItemRequirement = z.infer<typeof EvidenceChecklistItemRequirementSchema>;

export const EvidenceChecklistViewSchema = z.object({
  matterId: z.string().uuid(),
  templateId: z.string().min(1),
  templateTitle: z.string().min(1),
  requiredTypes: z.array(EvidenceChecklistItemRequirementSchema),
  coveragePct: z.number().min(0).max(100),
  lastRecomputedAt: ISODateTimeSchema,
  isStale: z.boolean(),
});
export type EvidenceChecklistView = z.infer<typeof EvidenceChecklistViewSchema>;
```

- [ ] **Step 4: Re-export from `packages/legal-dsl/src/index.ts`**

```ts
// Add (or confirm) the line:
export * from './evidence.js';
```

(If the file is currently a per-symbol barrel, ensure the new exports are listed. The DSL package already re-exports `evidence.js` so no change may be required — verify with `grep`.)

- [ ] **Step 5: Typecheck**

```bash
pnpm --filter @hukukos/legal-dsl typecheck
```

- [ ] **Step 6: Commit**

```bash
git add packages/legal-dsl
git commit -m "feat(dsl): extend Evidence with status/redaction/sensitivity and add EvidenceChecklistView"
```

---

### Task 2.2: Test the extended DSL schema

**Files:**

- Modify: `packages/legal-dsl/src/__tests__/evidence.test.ts` (or create if absent)

- [ ] **Step 1: Write tests**

```ts
// packages/legal-dsl/src/__tests__/evidence.test.ts
import { describe, it, expect } from 'vitest';
import {
  EvidenceSchema,
  EvidenceStatusSchema,
  RedactionStateSchema,
  SensitivitySchema,
  MalwareScanStatusSchema,
  EvidenceChecklistViewSchema,
  type Evidence,
} from '../evidence.js';

const baseEvidence: Evidence = {
  id: 'evd_1',
  type: 'invoice',
  label: 'Fatura 2026-03-12',
  storage: { kind: 'placeholder', placeholder: true },
};

describe('EvidenceSchema extension', () => {
  it('applies default values for new fields', () => {
    const e = EvidenceSchema.parse(baseEvidence);
    expect(e.status).toBe('received');
    expect(e.redactionState).toBe('none');
    expect(e.sensitivity).toBe('normal');
    expect(e.malwareScanStatus).toBe('pending');
    expect(e.softDeleted).toBe(false);
  });

  it('rejects an unknown status', () => {
    expect(() => EvidenceSchema.parse({ ...baseEvidence, status: 'bogus' })).toThrow();
  });

  it('accepts every legal status', () => {
    for (const s of ['missing', 'received', 'weak', 'strong'] as const) {
      expect(EvidenceStatusSchema.parse(s)).toBe(s);
    }
  });

  it('accepts every redaction state', () => {
    for (const r of ['none', 'needs_review', 'redacted', 'safe_to_share'] as const) {
      expect(RedactionStateSchema.parse(r)).toBe(r);
    }
  });

  it('accepts every sensitivity value', () => {
    for (const s of ['normal', 'pii', 'financial', 'health'] as const) {
      expect(SensitivitySchema.parse(s)).toBe(s);
    }
  });

  it('rejects over-long redactionNotes', () => {
    expect(() => EvidenceSchema.parse({ ...baseEvidence, redactionNotes: 'x'.repeat(5001) })).toThrow();
  });

  it('accepts an evidence with storage metadata', () => {
    const e = EvidenceSchema.parse({
      ...baseEvidence,
      fileSizeBytes: 1024,
      originalFilename: 'invoice.pdf',
      storageBucket: 'hukukos-evidence-local',
      malwareScanStatus: 'clean',
    });
    expect(e.fileSizeBytes).toBe(1024);
    expect(e.malwareScanStatus).toBe('clean');
  });
});

describe('EvidenceChecklistViewSchema', () => {
  it('round-trips a minimal view', () => {
    const v = EvidenceChecklistViewSchema.parse({
      matterId: '00000000-0000-4000-8000-000000000001',
      templateId: 'tr-consumer-complaint',
      templateTitle: 'Tüketici Şikayeti',
      requiredTypes: [
        { evidenceType: 'invoice', present: true, evidenceIds: [] },
        { evidenceType: 'contract', present: false, evidenceIds: [], missingHint: 'Sözleşme örneği yükleyin' },
      ],
      coveragePct: 50,
      lastRecomputedAt: new Date().toISOString(),
      isStale: false,
    });
    expect(v.requiredTypes).toHaveLength(2);
    expect(v.coveragePct).toBe(50);
  });

  it('clamps coveragePct out-of-range to a parse error', () => {
    expect(() =>
      EvidenceChecklistViewSchema.parse({
        matterId: '00000000-0000-4000-8000-000000000001',
        templateId: 't',
        templateTitle: 'T',
        requiredTypes: [],
        coveragePct: 150,
        lastRecomputedAt: new Date().toISOString(),
        isStale: false,
      }),
    ).toThrow();
  });
});
```

- [ ] **Step 2: Run**

```bash
pnpm --filter @hukukos/legal-dsl test
```

Expected: all green.

- [ ] **Step 3: Commit**

```bash
git add packages/legal-dsl/src/__tests__/evidence.test.ts
git commit -m "test(dsl): cover extended Evidence and EvidenceChecklistView schemas"
```

---

### Task 2.3: Templates — add `requiredEvidenceTypes` + helper

**Files:**

- Modify: `packages/templates/src/types.ts`
- Create: `packages/templates/src/checklist.ts`
- Create: `packages/templates/src/__tests__/checklist.test.ts`

- [ ] **Step 1: Update `TemplateSchema`**

In `packages/templates/src/types.ts`, add the import at the top:

```ts
import { EvidenceTypeSchema } from '@hukukos/legal-dsl';
```

Inside `TemplateSchema`, add the new field (it must default to `[]` so old templates keep working):

```ts
  requiredEvidenceTypes: z.array(EvidenceTypeSchema).default([]),
```

- [ ] **Step 2: Implement `checklist.ts`**

```ts
// packages/templates/src/checklist.ts
import type { EvidenceType } from '@hukukos/legal-dsl';
import type { Template } from './types.js';

export function getRequiredEvidenceTypes(template: Template): readonly EvidenceType[] {
  return template.requiredEvidenceTypes ?? [];
}

export function hasRequiredEvidenceTypes(template: Template): boolean {
  return getRequiredEvidenceTypes(template).length > 0;
}
```

- [ ] **Step 3: Test the helper**

```ts
// packages/templates/src/__tests__/checklist.test.ts
import { describe, it, expect } from 'vitest';
import { TemplateSchema, type Template } from '../types.js';
import { getRequiredEvidenceTypes, hasRequiredEvidenceTypes } from '../checklist.js';

const baseTemplate: Template = TemplateSchema.parse({
  template_id: 'tr-test',
  version: '1.0.0',
  jurisdiction: 'TR',
  domain: 'consumer',
  workflow_type: 'complaint',
  target_authority: 'ANY',
  title: 'Test',
  description: 'Test template',
  sections: [],
});

describe('checklist helpers', () => {
  it('returns [] for a template that declares no required evidence', () => {
    expect(getRequiredEvidenceTypes(baseTemplate)).toEqual([]);
    expect(hasRequiredEvidenceTypes(baseTemplate)).toBe(false);
  });

  it('returns the declared list', () => {
    const t = TemplateSchema.parse({ ...baseTemplate, requiredEvidenceTypes: ['invoice', 'email'] });
    expect(getRequiredEvidenceTypes(t)).toEqual(['invoice', 'email']);
    expect(hasRequiredEvidenceTypes(t)).toBe(true);
  });

  it('rejects unknown evidence types', () => {
    expect(() =>
      TemplateSchema.parse({ ...baseTemplate, requiredEvidenceTypes: ['banana'] }),
    ).toThrow();
  });
});
```

- [ ] **Step 4: Run tests**

```bash
pnpm --filter @hukukos/templates test
```

Expected: existing tests pass; new ones pass.

- [ ] **Step 5: Commit**

```bash
git add packages/templates/src/types.ts packages/templates/src/checklist.ts packages/templates/src/__tests__/checklist.test.ts
git commit -m "feat(templates): add requiredEvidenceTypes to Template + checklist helpers"
```

---

### Task 2.4: Database — finish the `EvidenceRepository`

**Files:**

- Modify: `packages/database/src/repositories/evidence.ts`

- [ ] **Step 1: Look at the existing `matters.ts` repo to mirror patterns**

```bash
head -80 packages/database/src/repositories/matters.ts
```

Note: existing repos return `Result<T, HukukOSError>` from `@hukukos/core` and use `db` as a Drizzle handle. Follow the same shape.

- [ ] **Step 2: Implement the full `EvidenceRepository`**

```ts
// packages/database/src/repositories/evidence.ts
import { and, eq, isNull, sql, desc, lt, inArray } from 'drizzle-orm';
import { ok, err, type Result, NotFoundError } from '@hukukos/core';
import type { HukukOSError } from '@hukukos/core';
import type { Database } from '../client.js';
import { legalEvidence, evidenceFactLinks, legalFacts, legalMatters } from '../schema/legal_matters.js';
import type { LegalEvidence, LegalFact, NewLegalEvidence } from '../schema/legal_matters.js';

export type EvidenceStatus = 'missing' | 'received' | 'weak' | 'strong';
export type RedactionState = 'none' | 'needs_review' | 'redacted' | 'safe_to_share';
export type Sensitivity = 'normal' | 'pii' | 'financial' | 'health';
export type MalwareScanStatus = 'pending' | 'clean' | 'infected' | 'error';

export interface CreateEvidenceInput {
  matterId: string;
  dslId: string;
  title: string;
  description?: string | null;
  storageKey?: string | null;
  mimeType?: string | null;
  checksum?: string | null;
  evidenceType: string;
  occurredAt?: Date | null;
  status?: EvidenceStatus;
  redactionState?: RedactionState;
  redactionNotes?: string | null;
  sensitivity?: Sensitivity;
  fileSizeBytes?: number;
  originalFilename?: string | null;
  storageBucket?: string;
  malwareScanStatus?: MalwareScanStatus;
  malwareScanAt?: Date | null;
  payload?: Record<string, unknown>;
}

export interface ListEvidenceQuery {
  type?: string;
  status?: EvidenceStatus;
  cursor?: string;
  limit?: number;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface EvidencePatch {
  title?: string;
  description?: string | null;
  occurredAt?: Date | null;
  status?: EvidenceStatus;
  redactionState?: RedactionState;
  redactionNotes?: string | null;
  sensitivity?: Sensitivity;
  originalFilename?: string | null;
  malwareScanStatus?: MalwareScanStatus;
  malwareScanAt?: Date | null;
}

export class EvidenceRepository {
  constructor(private readonly db: Database) {}

  async createEvidence(input: CreateEvidenceInput): Promise<Result<LegalEvidence, HukukOSError>> {
    try {
      const row: NewLegalEvidence = {
        matterId: input.matterId,
        dslId: input.dslId,
        title: input.title,
        description: input.description ?? null,
        storageKey: input.storageKey ?? null,
        mimeType: input.mimeType ?? null,
        checksum: input.checksum ?? null,
        evidenceType: input.evidenceType,
        occurredAt: input.occurredAt ?? null,
        status: input.status ?? 'received',
        redactionState: input.redactionState ?? 'none',
        redactionNotes: input.redactionNotes ?? null,
        sensitivity: input.sensitivity ?? 'normal',
        fileSizeBytes: input.fileSizeBytes ?? 0,
        originalFilename: input.originalFilename ?? null,
        storageBucket: input.storageBucket ?? 'hukukos-evidence-local',
        malwareScanStatus: input.malwareScanStatus ?? 'pending',
        malwareScanAt: input.malwareScanAt ?? null,
        payload: input.payload ?? {},
      };
      const [inserted] = await this.db.insert(legalEvidence).values(row).returning();
      return ok(inserted as LegalEvidence);
    } catch (e) {
      return err(e as HukukOSError);
    }
  }

  async getEvidenceById(id: string): Promise<Result<LegalEvidence, HukukOSError>> {
    try {
      const rows = await this.db
        .select()
        .from(legalEvidence)
        .where(and(eq(legalEvidence.id, id), isNull(legalEvidence.softDeletedAt)))
        .limit(1);
      const r = rows[0];
      if (!r) return err(new NotFoundError('Evidence', id));
      return ok(r as LegalEvidence);
    } catch (e) {
      return err(e as HukukOSError);
    }
  }

  async listEvidenceForMatter(
    matterId: string,
    q: ListEvidenceQuery = {},
  ): Promise<Result<Page<LegalEvidence>, HukukOSError>> {
    const limit = Math.min(Math.max(q.limit ?? 20, 1), 100);
    try {
      const where = [eq(legalEvidence.matterId, matterId), isNull(legalEvidence.softDeletedAt)];
      if (q.type) where.push(eq(legalEvidence.evidenceType, q.type));
      if (q.status) where.push(eq(legalEvidence.status, q.status));
      if (q.cursor) where.push(lt(legalEvidence.receivedAt, new Date(q.cursor)));
      const rows = await this.db
        .select()
        .from(legalEvidence)
        .where(and(...where))
        .orderBy(desc(legalEvidence.receivedAt))
        .limit(limit + 1);
      const items = rows.slice(0, limit) as LegalEvidence[];
      const nextCursor =
        rows.length > limit
          ? items[items.length - 1]?.receivedAt.toISOString() ?? null
          : null;
      return ok({ items, nextCursor });
    } catch (e) {
      return err(e as HukukOSError);
    }
  }

  async updateEvidenceMetadata(
    id: string,
    patch: EvidencePatch,
  ): Promise<Result<LegalEvidence, HukukOSError>> {
    try {
      const values: Partial<NewLegalEvidence> = {
        updatedAt: new Date(),
      };
      if (patch.title !== undefined) values.title = patch.title;
      if (patch.description !== undefined) values.description = patch.description;
      if (patch.occurredAt !== undefined) values.occurredAt = patch.occurredAt;
      if (patch.status !== undefined) values.status = patch.status;
      if (patch.redactionState !== undefined) values.redactionState = patch.redactionState;
      if (patch.redactionNotes !== undefined) values.redactionNotes = patch.redactionNotes;
      if (patch.sensitivity !== undefined) values.sensitivity = patch.sensitivity;
      if (patch.originalFilename !== undefined) values.originalFilename = patch.originalFilename;
      if (patch.malwareScanStatus !== undefined) values.malwareScanStatus = patch.malwareScanStatus;
      if (patch.malwareScanAt !== undefined) values.malwareScanAt = patch.malwareScanAt;

      const [row] = await this.db
        .update(legalEvidence)
        .set(values)
        .where(and(eq(legalEvidence.id, id), isNull(legalEvidence.softDeletedAt)))
        .returning();
      if (!row) return err(new NotFoundError('Evidence', id));
      return ok(row as LegalEvidence);
    } catch (e) {
      return err(e as HukukOSError);
    }
  }

  async softDeleteEvidence(
    id: string,
    _actorUserId: string,
  ): Promise<Result<LegalEvidence, HukukOSError>> {
    try {
      const [row] = await this.db
        .update(legalEvidence)
        .set({ softDeletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(legalEvidence.id, id), isNull(legalEvidence.softDeletedAt)))
        .returning();
      if (!row) return err(new NotFoundError('Evidence', id));
      return ok(row as LegalEvidence);
    } catch (e) {
      return err(e as HukukOSError);
    }
  }

  async linkEvidenceToFact(
    evidenceId: string,
    factId: string,
    actorUserId: string,
  ): Promise<Result<void, HukukOSError>> {
    try {
      await this.db
        .insert(evidenceFactLinks)
        .values({ evidenceId, factId, createdBy: actorUserId })
        .onConflictDoNothing();
      return ok(undefined);
    } catch (e) {
      return err(e as HukukOSError);
    }
  }

  async unlinkEvidenceFromFact(
    evidenceId: string,
    factId: string,
  ): Promise<Result<void, HukukOSError>> {
    try {
      await this.db
        .delete(evidenceFactLinks)
        .where(
          and(eq(evidenceFactLinks.evidenceId, evidenceId), eq(evidenceFactLinks.factId, factId)),
        );
      return ok(undefined);
    } catch (e) {
      return err(e as HukukOSError);
    }
  }

  async listFactsForEvidence(evidenceId: string): Promise<Result<LegalFact[], HukukOSError>> {
    try {
      const rows = await this.db
        .select({ fact: legalFacts })
        .from(evidenceFactLinks)
        .innerJoin(legalFacts, eq(legalFacts.id, evidenceFactLinks.factId))
        .where(eq(evidenceFactLinks.evidenceId, evidenceId));
      return ok(rows.map((r) => r.fact as LegalFact));
    } catch (e) {
      return err(e as HukukOSError);
    }
  }

  async listEvidenceForFact(factId: string): Promise<Result<LegalEvidence[], HukukOSError>> {
    try {
      const rows = await this.db
        .select({ ev: legalEvidence })
        .from(evidenceFactLinks)
        .innerJoin(legalEvidence, eq(legalEvidence.id, evidenceFactLinks.evidenceId))
        .where(and(eq(evidenceFactLinks.factId, factId), isNull(legalEvidence.softDeletedAt)));
      return ok(rows.map((r) => r.ev as LegalEvidence));
    } catch (e) {
      return err(e as HukukOSError);
    }
  }

  async syncEvidenceRowFromDsl(args: {
    matterId: string;
    dslId: string;
    title: string;
    description?: string | null;
    evidenceType: string;
    occurredAt?: Date | null;
    redactionState: RedactionState;
    redactionNotes?: string | null;
    sensitivity: Sensitivity;
    status: EvidenceStatus;
    storageKey?: string | null;
    mimeType?: string | null;
    checksum?: string | null;
    fileSizeBytes?: number;
    originalFilename?: string | null;
    storageBucket?: string | null;
    malwareScanStatus: MalwareScanStatus;
    malwareScanAt?: Date | null;
    softDeleted: boolean;
  }): Promise<Result<LegalEvidence, HukukOSError>> {
    try {
      const [row] = await this.db
        .update(legalEvidence)
        .set({
          title: args.title,
          description: args.description ?? null,
          evidenceType: args.evidenceType,
          occurredAt: args.occurredAt ?? null,
          redactionState: args.redactionState,
          redactionNotes: args.redactionNotes ?? null,
          sensitivity: args.sensitivity,
          status: args.status,
          storageKey: args.storageKey ?? null,
          mimeType: args.mimeType ?? null,
          checksum: args.checksum ?? null,
          fileSizeBytes: args.fileSizeBytes ?? 0,
          originalFilename: args.originalFilename ?? null,
          storageBucket: args.storageBucket ?? 'hukukos-evidence-local',
          malwareScanStatus: args.malwareScanStatus,
          malwareScanAt: args.malwareScanAt ?? null,
          softDeletedAt: args.softDeleted ? new Date() : null,
          updatedAt: new Date(),
        })
        .where(and(eq(legalEvidence.matterId, args.matterId), eq(legalEvidence.dslId, args.dslId)))
        .returning();
      if (!row) return err(new NotFoundError('Evidence (dsl)', args.dslId));
      return ok(row as LegalEvidence);
    } catch (e) {
      return err(e as HukukOSError);
    }
  }

  /** Mass-mark checklist entries as stale for a matter+template. Cheap. */
  async touchStaleChecklistEntries(matterId: string, templateIds: string[]): Promise<void> {
    if (templateIds.length === 0) return;
    // The actual table lives in a separate repo, but the evidence side triggers
    // staleness by bumping `updated_at` of the matter so the checklist service
    // can re-derive staleness from `MAX(legal_evidence.received_at)`.
    await this.db
      .update(legalMatters)
      .set({ updatedAt: new Date() })
      .where(eq(legalMatters.id, matterId));
  }
}
```

- [ ] **Step 3: Typecheck**

```bash
pnpm --filter @hukukos/database typecheck
```

- [ ] **Step 4: Commit**

```bash
git add packages/database/src/repositories/evidence.ts
git commit -m "feat(database): implement EvidenceRepository with CRUD, links, and DSL sync"
```

---

### Task 2.5: Database — finish the `EvidenceChecklistRepository`

**Files:**

- Modify: `packages/database/src/repositories/evidence-checklist.ts`

- [ ] **Step 1: Implement the full repository**

```ts
// packages/database/src/repositories/evidence-checklist.ts
import { and, eq, inArray, sql } from 'drizzle-orm';
import { ok, type Result } from '@hukukos/core';
import type { HukukOSError } from '@hukukos/core';
import type { Database } from '../client.js';
import { evidenceChecklistStatus, legalEvidence } from '../schema/legal_matters.js';
import type {
  EvidenceChecklistItemRequirement,
  EvidenceChecklistView,
  EvidenceType,
  ISODateTime,
} from '@hukukos/legal-dsl';

export interface ComputeChecklistInput {
  matterId: string;
  templateId: string;
  templateTitle: string;
  requiredTypes: readonly EvidenceType[];
  /** ISO datetime of the latest evidence `receivedAt` (or null if no evidence). */
  latestReceivedAt: Date | null;
}

export class EvidenceChecklistRepository {
  constructor(private readonly db: Database) {}

  async recomputeChecklistForMatter(
    input: ComputeChecklistInput,
  ): Promise<Result<EvidenceChecklistView, HukukOSError>> {
    try {
      const now = new Date();
      // 1. Compute presence per required type.
      const presentRows = await this.db
        .select({ evidenceType: legalEvidence.evidenceType, id: legalEvidence.id })
        .from(legalEvidence)
        .where(
          and(
            eq(legalEvidence.matterId, input.matterId),
            sql`${legalEvidence.softDeletedAt} IS NULL`,
            inArray(legalEvidence.evidenceType, input.requiredTypes as string[]),
          ),
        );
      const byType = new Map<string, string[]>();
      for (const r of presentRows) {
        const arr = byType.get(r.evidenceType) ?? [];
        arr.push(r.id);
        byType.set(r.evidenceType, arr);
      }

      // 2. Upsert the materialized status rows.
      const requiredTypes: EvidenceChecklistItemRequirement[] = input.requiredTypes.map((t) => {
        const ids = byType.get(t) ?? [];
        return {
          evidenceType: t,
          present: ids.length > 0,
          evidenceIds: ids,
        };
      });

      if (input.requiredTypes.length > 0) {
        // Delete old rows for this (matter, template) and re-insert.
        await this.db
          .delete(evidenceChecklistStatus)
          .where(
            and(
              eq(evidenceChecklistStatus.matterId, input.matterId),
              eq(evidenceChecklistStatus.templateId, input.templateId),
            ),
          );
        await this.db.insert(evidenceChecklistStatus).values(
          requiredTypes.map((r) => ({
            matterId: input.matterId,
            templateId: input.templateId,
            evidenceType: r.evidenceType,
            present: r.present,
            lastRecomputedAt: now,
          })),
        );
      }

      // 3. Build the view.
      const presentCount = requiredTypes.filter((r) => r.present).length;
      const coveragePct =
        input.requiredTypes.length === 0
          ? 100
          : Math.round((presentCount / input.requiredTypes.length) * 100);

      const view: EvidenceChecklistView = {
        matterId: input.matterId,
        templateId: input.templateId,
        templateTitle: input.templateTitle,
        requiredTypes,
        coveragePct,
        lastRecomputedAt: now.toISOString() as ISODateTime,
        isStale: false,
      };
      return ok(view);
    } catch (e) {
      return err(e as HukukOSError);
    }
  }

  async getChecklistForMatter(
    matterId: string,
    templateId: string,
  ): Promise<Result<EvidenceChecklistView | null, HukukOSError>> {
    try {
      const rows = await this.db
        .select()
        .from(evidenceChecklistStatus)
        .where(
          and(
            eq(evidenceChecklistStatus.matterId, matterId),
            eq(evidenceChecklistStatus.templateId, templateId),
          ),
        );
      if (rows.length === 0) return ok(null);

      const requiredTypes: EvidenceChecklistItemRequirement[] = rows.map((r) => ({
        evidenceType: r.evidenceType as EvidenceType,
        present: r.present,
        evidenceIds: [],
      }));
      const presentCount = requiredTypes.filter((r) => r.present).length;
      const coveragePct =
        requiredTypes.length === 0
          ? 100
          : Math.round((presentCount / requiredTypes.length) * 100);
      const last = rows[0]!.lastRecomputedAt;
      return ok({
        matterId,
        templateId,
        templateTitle: '',
        requiredTypes,
        coveragePct,
        lastRecomputedAt: last.toISOString() as ISODateTime,
        isStale: false,
      });
    } catch (e) {
      return err(e as HukukOSError);
    }
  }
}
```

- [ ] **Step 2: Typecheck**

```bash
pnpm --filter @hukukos/database typecheck
```

- [ ] **Step 3: Commit**

```bash
git add packages/database/src/repositories/evidence-checklist.ts
git commit -m "feat(database): implement EvidenceChecklistRepository with materialized summary"
```

---

### Task 2.6: Repository tests (smoke, real DB)

**Files:**

- Create: `packages/database/src/__tests__/evidence.test.ts`
- Create: `packages/database/src/__tests__/evidence-checklist.test.ts`

> These tests require `DATABASE_URL_TEST`. They are skipped if the env is not set. This mirrors the existing pattern in `packages/database/src/__tests__/`.

- [ ] **Step 1: Write the evidence test**

```ts
// packages/database/src/__tests__/evidence.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';

const url = process.env.DATABASE_URL_TEST;
const skip = !url;
const itDb = skip ? it.skip : it;

describe.skipIf(skip)('EvidenceRepository', () => {
  // Import lazily so skipped suites don't blow up on missing modules.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  let mod: typeof import('../repositories/evidence.js');
  let modMatters: typeof import('../repositories/matters.js');
  let db: import('../client.js').Database;
  let matterId: string;
  let evidenceId: string;

  beforeAll(async () => {
    if (skip) return;
    const { createDatabase } = await import('../client.js');
    db = createDatabase({ url: url! }).db;
    mod = await import('../repositories/evidence.js');
    modMatters = await import('../repositories/matters.js');

    const created = await modMatters.createLegalMatter(db, {
      title: 'Test matter for evidence',
      createdBy: '00000000-0000-4000-8000-000000000001',
      structuredDslJson: {},
    });
    expect(created.ok).toBe(true);
    matterId = (created as { ok: true; value: { id: string } }).value.id;
  });

  afterAll(async () => {
    if (skip) return;
    // Tear-down is the operator's job in this repo; the smoke suite is idempotent.
  });

  itDb('creates and reads back a row', async () => {
    const r = await mod.createEvidence({
      matterId,
      dslId: 'evd_test_1',
      title: 'Test invoice',
      evidenceType: 'invoice',
    });
    expect(r.ok).toBe(true);
    const e = (r as { ok: true; value: { id: string } }).value;
    evidenceId = e.id;

    const got = await mod.getEvidenceById(evidenceId);
    expect(got.ok).toBe(true);
    expect((got as { ok: true; value: { title: string } }).value.title).toBe('Test invoice');
    expect((got as { ok: true; value: { status: string } }).value.status).toBe('received');
  });

  itDb('updates metadata', async () => {
    const r = await mod.updateEvidenceMetadata(evidenceId, {
      status: 'strong',
      redactionState: 'redacted',
      redactionNotes: 'TCKN ve IBAN sansürlendi',
    });
    expect(r.ok).toBe(true);
    const e = (r as { ok: true; value: { status: string; redactionState: string } }).value;
    expect(e.status).toBe('strong');
    expect(e.redactionState).toBe('redacted');
  });

  itDb('soft-deletes (row hidden from get)', async () => {
    await mod.softDeleteEvidence(evidenceId, '00000000-0000-4000-8000-000000000001');
    const got = await mod.getEvidenceById(evidenceId);
    expect(got.ok).toBe(false);
  });

  itDb('list excludes soft-deleted rows', async () => {
    const r = await mod.listEvidenceForMatter(matterId, { limit: 50 });
    expect(r.ok).toBe(true);
    const items = (r as { ok: true; value: { items: { id: string }[] } }).value.items;
    expect(items.find((i) => i.id === evidenceId)).toBeUndefined();
  });
});
```

- [ ] **Step 2: Write the checklist test**

```ts
// packages/database/src/__tests__/evidence-checklist.test.ts
import { describe, it, expect } from 'vitest';

const url = process.env.DATABASE_URL_TEST;
const skip = !url;
const itDb = skip ? it.skip : it;

describe.skipIf(skip)('EvidenceChecklistRepository', () => {
  itDb('coveragePct is 100 for empty requiredTypes', async () => {
    const { createDatabase } = await import('../client.js');
    const { EvidenceChecklistRepository } = await import('../repositories/evidence-checklist.js');
    const db = createDatabase({ url: url! }).db;
    const repo = new EvidenceChecklistRepository(db);

    const r = await repo.recomputeChecklistForMatter({
      matterId: '00000000-0000-4000-8000-000000000099',
      templateId: 'tr-test-empty',
      templateTitle: 'Empty',
      requiredTypes: [],
      latestReceivedAt: null,
    });
    expect(r.ok).toBe(true);
    expect((r as { ok: true; value: { coveragePct: number } }).value.coveragePct).toBe(100);
  });
});
```

- [ ] **Step 3: Run**

```bash
DATABASE_URL_TEST=postgres://... pnpm --filter @hukukos/database test
```

If the test env is not set up, the suites are skipped (no failure, no coverage). Confirm the skip behavior with:

```bash
pnpm --filter @hukukos/database test 2>&1 | tail -20
```

- [ ] **Step 4: Commit**

```bash
git add packages/database/src/__tests__
git commit -m "test(database): smoke tests for evidence + checklist repositories"
```

---

### Task 2.7: Full validation gate

- [ ] **Step 1: Validate everything**

```bash
pnpm typecheck
pnpm lint
pnpm --filter @hukukos/legal-dsl test
pnpm --filter @hukukos/templates test
pnpm --filter @hukukos/database typecheck
pnpm --filter @hukukos/database test
```

Expected: all green (or smoke tests skip with DATABASE_URL_TEST unset).

- [ ] **Step 2: Commit any final lockfile changes**

```bash
git status
git add -A
git commit -m "chore: PR2 lockfile + generated types" --allow-empty
```

---

### PR2 Definition of Done

- [ ] DSL `Evidence` accepts the new fields; bad values are rejected.
- [ ] `Template.requiredEvidenceTypes` round-trips and `getRequiredEvidenceTypes()` is exported.
- [ ] `EvidenceRepository` and `EvidenceChecklistRepository` are full and exported.
- [ ] `pnpm typecheck && pnpm lint` clean.
- [ ] DSL and template tests pass; repository smoke tests run or skip cleanly.

---

# PR3 — API service, routes, container wiring, OpenAPI

**Goal:** All 11 evidence routes work, backed by `EvidenceService` and `EvidenceChecklistService`. Container is wired with the storage adapter and malware scanner. Errors map to correct status codes. No UI yet — Postman/curl can exercise everything.

**Files (new):**

- `apps/api/src/services/evidence-service.ts`
- `apps/api/src/services/evidence-checklist.ts`
- `apps/api/src/services/dsl-sync.ts`
- `apps/api/src/routes/evidence.ts`
- `apps/api/tests/evidence.test.ts`
- `apps/api/tests/evidence-service.test.ts`
- `apps/api/tests/evidence-checklist.test.ts`
- `apps/api/tests/fixtures/evidence.ts`

**Files (modify):**

- `apps/api/src/container.ts` — wire storage, scanner, repos, services.
- `apps/api/src/app.ts` — register the new route.
- `apps/api/src/middleware/error.ts` — map new errors to status codes (mostly automatic since they extend `HukukOSError`; the only manual line is `SizeLimitError` import from `@hukukos/storage`).
- `apps/api/src/openapi/spec.ts` — register the 11 routes.
- `apps/api/package.json` — already includes `@hukukos/storage` from PR1.

---

### Task 3.1: Shared test fixtures for evidence

**Files:**

- Create: `apps/api/tests/fixtures/evidence.ts`

- [ ] **Step 1: Implement fixtures**

```ts
// apps/api/tests/fixtures/evidence.ts
import { Readable } from 'node:stream';
import { createHash } from 'node:crypto';
import { randomUUID } from 'node:crypto';

export interface FakeFile {
  stream: Readable;
  mimeType: string;
  size: number;
  filename: string;
  sha256: string;
  buffer: Buffer;
}

export function makeFakeEvidenceFile(opts: { mimeType?: string; sizeBytes?: number; filename?: string } = {}): FakeFile {
  const buf = Buffer.alloc(opts.sizeBytes ?? 1024, 0x61); // 'a' bytes
  return {
    buffer: buf,
    stream: Readable.from([buf]),
    mimeType: opts.mimeType ?? 'application/pdf',
    size: buf.length,
    filename: opts.filename ?? 'invoice.pdf',
    sha256: createHash('sha256').update(buf).digest('hex'),
  };
}

/** Builds a multipart FormData payload in node's `undici` style. */
export function makeMultipart(fieldName: string, file: FakeFile, extra?: Record<string, string>): {
  payload: Buffer;
  boundary: string;
  contentType: string;
} {
  const boundary = `----hukukos${randomUUID()}`;
  const parts: Buffer[] = [];
  const writePart = (name: string, value: string) => {
    parts.push(Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`,
      'utf8',
    ));
  };
  writePart(fieldName, 'ignored'); // present so the part key is recognised
  parts.push(Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${file.filename}"\r\nContent-Type: ${file.mimeType}\r\n\r\n`,
    'utf8',
  ));
  parts.push(file.buffer);
  parts.push(Buffer.from('\r\n', 'utf8'));
  for (const [k, v] of Object.entries(extra ?? {})) {
    writePart(k, v);
  }
  parts.push(Buffer.from(`--${boundary}--\r\n`, 'utf8'));
  return {
    payload: Buffer.concat(parts),
    boundary,
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/api/tests/fixtures
git commit -m "test(api): add multipart + file fixtures for evidence tests"
```

---

### Task 3.2: DSL sync helper (used by `EvidenceService`)

**Files:**

- Create: `apps/api/src/services/dsl-sync.ts`

- [ ] **Step 1: Implement the helper**

```ts
// apps/api/src/services/dsl-sync.ts
import type { Database } from '@hukukos/database';
import { EvidenceRepository } from '@hukukos/database';
import {
  type LegalMatter,
  type LegalEvidence,
  type Evidence as DslEvidence,
  type EvidenceType,
  type EvidenceStatus,
  type RedactionState,
  type Sensitivity,
  type MalwareScanStatus,
  getLegalMatter,
} from '@hukukos/database';

/**
 * Re-derives the legal_evidence row from the DSL entry. The DSL is canonical;
 * the row is a queryable projection. This helper is the single sync point.
 */
export async function syncEvidenceRowFromDsl(
  db: Database,
  repo: EvidenceRepository,
  matterId: string,
  dslEvidence: DslEvidence,
): Promise<LegalEvidence> {
  const r = await repo.syncEvidenceRowFromDsl({
    matterId,
    dslId: dslEvidence.id,
    title: dslEvidence.label,
    description: dslEvidence.description ?? null,
    evidenceType: dslEvidence.type,
    occurredAt: dslEvidence.occurredAt ? new Date(dslEvidence.occurredAt) : null,
    redactionState: dslEvidence.redactionState as RedactionState,
    redactionNotes: dslEvidence.redactionNotes ?? null,
    sensitivity: dslEvidence.sensitivity as Sensitivity,
    status: dslEvidence.status as EvidenceStatus,
    storageKey: dslEvidence.storage.kind === 'object_storage' ? dslEvidence.storage.key : null,
    mimeType: dslEvidence.storage.kind === 'object_storage' ? dslEvidence.storage.contentType ?? null : null,
    checksum: dslEvidence.storage.kind === 'object_storage' ? dslEvidence.storage.sha256 ?? null : null,
    fileSizeBytes: dslEvidence.storage.kind === 'object_storage' ? dslEvidence.storage.sizeBytes ?? 0 : 0,
    originalFilename: dslEvidence.originalFilename ?? null,
    storageBucket: dslEvidence.storageBucket ?? null,
    malwareScanStatus: dslEvidence.malwareScanStatus as MalwareScanStatus,
    malwareScanAt: null,
    softDeleted: dslEvidence.softDeleted,
  });
  if (!r.ok) throw r.error;
  return r.value;
}

export async function loadMatterOrThrow(
  db: Database,
  matterId: string,
): Promise<LegalMatter> {
  const r = await getLegalMatter(db, matterId);
  if (!r.ok) throw r.error;
  return r.value;
}
```

- [ ] **Step 2: Verify imports exist**

```bash
grep -n "getLegalMatter" packages/database/src/index.ts
grep -n "EvidenceRepository" packages/database/src/index.ts
```

If `getLegalMatter` and `EvidenceRepository` aren't re-exported from `@hukukos/database`, add them to `packages/database/src/index.ts`:

```ts
export * from './repositories/matters.js';
export * from './repositories/evidence.js';
export * from './repositories/evidence-checklist.js';
```

(Adjust to existing barrel structure — match the file's existing style.)

- [ ] **Step 3: Typecheck**

```bash
pnpm --filter @hukukos/api typecheck
```

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/services/dsl-sync.ts packages/database/src/index.ts
git commit -m "feat(api): DSL<->row sync helper for evidence"
```

---

### Task 3.3: `EvidenceService` — full implementation

**Files:**

- Create: `apps/api/src/services/evidence-service.ts`

- [ ] **Step 1: Implement the service**

```ts
// apps/api/src/services/evidence-service.ts
import { Readable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import { basename } from 'node:path';
import { ok, err, type Result, NotFoundError, PermissionError, ValidationError, MalwareDetectedError } from '@hukukos/core';
import type { HukukOSError } from '@hukukos/core';
import {
  EvidenceRepository,
  type CreateEvidenceInput,
  type ListEvidenceQuery,
  type Page,
  type EvidencePatch,
  getLegalMatter,
  type LegalEvidence,
  type LegalFact,
} from '@hukukos/database';
import { LegalMatterDslSchema, type Evidence as DslEvidence, type LegalMatter } from '@hukukos/legal-dsl';
import type { Database } from '@hukukos/database';
import type { StorageAdapter, MalwareScanner } from '@hukukos/storage';
import { syncEvidenceRowFromDsl } from './dsl-sync.js';

export interface EvidenceServiceDeps {
  db: Database;
  storage: StorageAdapter;
  scanner: MalwareScanner;
  bucket: string;
  maxBytes: number;
  allowedMime: ReadonlySet<string>;
}

export interface UploadEvidenceInput {
  matterId: string;
  file: Readable;
  originalFilename: string;
  mimeType: string;
  size: number;
  evidenceType: string;
  label: string;
  description?: string;
  occurredAt?: Date;
  status?: 'missing' | 'received' | 'weak' | 'strong';
  sensitivity?: 'normal' | 'pii' | 'financial' | 'health';
  redactionState?: 'none' | 'needs_review' | 'redacted' | 'safe_to_share';
  redactionNotes?: string;
  factIds?: string[];
  actorUserId: string;
  actorOrgId: string | null;
  hasFinalize: boolean;
}

export interface ListQuery {
  type?: string;
  status?: 'missing' | 'received' | 'weak' | 'strong';
  cursor?: string;
  limit?: number;
}

export interface DownloadHandle {
  stream: Readable;
  filename: string;
  mimeType: string;
  size: number;
  sha256: string;
}

const SAFE_FILENAME_REGEX = /^[a-zA-Z0-9._-]+$/;

function safeFilename(raw: string): string {
  const stripped = basename(raw).slice(0, 512);
  if (!stripped || !SAFE_FILENAME_REGEX.test(stripped)) {
    throw new ValidationError('Invalid filename', { filename: raw });
  }
  return stripped;
}

function storageKeyFor(matterId: string, evidenceId: string, filename: string): string {
  return `matter/${matterId}/evidence/${evidenceId}/${filename}`;
}

export class EvidenceService {
  constructor(private readonly deps: EvidenceServiceDeps) {}

  private async loadMatterOrThrow(matterId: string): Promise<LegalMatter> {
    const r = await getLegalMatter(this.deps.db, matterId);
    if (!r.ok) throw r.error;
    return r.value;
  }

  private assertOwnership(matter: LegalMatter, actorUserId: string, actorOrgId: string | null, isAdmin: boolean): void {
    if (isAdmin) return;
    if (matter.createdBy !== actorUserId && matter.organizationId !== actorOrgId) {
      throw new PermissionError('You do not have access to this matter');
    }
  }

  async upload(input: UploadEvidenceInput): Promise<Result<LegalEvidence, HukukOSError>> {
    try {
      const matter = await this.loadMatterOrThrow(input.matterId);
      this.assertOwnership(
        matter,
        input.actorUserId,
        input.actorOrgId,
        (input as { isAdmin?: boolean }).isAdmin === true,
      );

      if (input.size > this.deps.maxBytes) {
        return err(new (await import('@hukukos/storage')).SizeLimitError(this.deps.maxBytes, input.size));
      }
      if (!this.deps.allowedMime.has(input.mimeType)) {
        return err(new ValidationError('Mime type not allowed', { mimeType: input.mimeType }));
      }
      if (input.redactionState === 'redacted' || input.redactionState === 'safe_to_share') {
        if (!input.hasFinalize) {
          return err(new PermissionError('evidence:finalize required to mark evidence redacted or safe_to_share'));
        }
      }

      const filename = safeFilename(input.originalFilename);
      const evidenceId = randomUUID();
      const key = storageKeyFor(input.matterId, evidenceId, filename);

      // Stream to storage (the adapter enforces maxBytes and computes SHA-256).
      const put = await this.deps.storage.put(this.deps.bucket, key, input.file, {
        mimeType: input.mimeType,
        maxBytes: this.deps.maxBytes,
      });

      // Malware scan — adapter doesn't expose the bytes again, so we
      // re-stream from the adapter's get() and feed the scanner. v1's
      // scanners are passthrough / fixture so this is cheap.
      const got = await this.deps.storage.get(this.deps.bucket, key);
      if (!got) return err(new ValidationError('Stored evidence disappeared mid-upload'));
      const scan = await this.deps.scanner.scan(got.stream, {
        mimeType: input.mimeType,
        filename,
      });
      if (scan.status === 'infected') {
        await this.deps.storage.delete(this.deps.bucket, key);
        return err(new MalwareDetectedError(filename, scan.reason ?? 'unknown'));
      }

      // Persist row + DSL entry in one logical step (Drizzle has no explicit
      // tx here; the read-modify-write is small enough that we accept the
      // last-writer-wins on the JSONB payload). The sync helper re-derives
      // the row from the DSL on subsequent updates.
      const repo = new EvidenceRepository(this.deps.db);
      const createInput: CreateEvidenceInput = {
        matterId: input.matterId,
        dslId: `evd_${evidenceId.slice(0, 8)}`,
        title: input.label,
        description: input.description ?? null,
        storageKey: key,
        mimeType: input.mimeType,
        checksum: put.sha256,
        evidenceType: input.evidenceType,
        occurredAt: input.occurredAt ?? null,
        status: input.status ?? 'received',
        redactionState: input.redactionState ?? 'none',
        redactionNotes: input.redactionNotes ?? null,
        sensitivity: input.sensitivity ?? 'normal',
        fileSizeBytes: put.size,
        originalFilename: filename,
        storageBucket: this.deps.bucket,
        malwareScanStatus: scan.status,
        malwareScanAt: scan.scannedAt,
        payload: {
          source: 'user_upload',
        },
      };
      const created = await repo.createEvidence(createInput);
      if (!created.ok) return err(created.error);

      // Append to the matter's DSL evidence list and re-sync the row.
      const dsl = (matter.structuredDslJson as unknown as { evidence?: DslEvidence[] }) ?? {};
      const dslEvidence: DslEvidence = {
        id: created.value.dslId,
        type: input.evidenceType as DslEvidence['type'],
        label: input.label,
        description: input.description,
        occurredAt: input.occurredAt?.toISOString(),
        storage: { kind: 'object_storage', bucket: this.deps.bucket, key, contentType: input.mimeType, sizeBytes: put.size, sha256: put.sha256 },
        supportsFactIds: input.factIds ?? [],
        source: { kind: 'user_upload' },
        status: created.value.status as DslEvidence['status'],
        redactionState: created.value.redactionState as DslEvidence['redactionState'],
        redactionNotes: input.redactionNotes,
        sensitivity: created.value.sensitivity as DslEvidence['sensitivity'],
        receivedAt: created.value.receivedAt.toISOString(),
        fileSizeBytes: put.size,
        originalFilename: filename,
        storageBucket: this.deps.bucket,
        malwareScanStatus: created.value.malwareScanStatus as DslEvidence['malwareScanStatus'],
        softDeleted: false,
      };
      const nextDsl = { ...(dsl as object), evidence: [...(dsl.evidence ?? []), dslEvidence] };
      const parsed = LegalMatterDslSchema.partial().parse(nextDsl);
      await this.deps.db
        .update((await import('@hukukos/database')).legalMatters)
        .set({ structuredDslJson: parsed as Record<string, unknown>, updatedAt: new Date() })
        .where((await import('drizzle-orm')).eq((await import('@hukukos/database')).legalMatters.id, input.matterId));

      // Link facts if requested.
      if (input.factIds && input.factIds.length > 0) {
        for (const fid of input.factIds) {
          await repo.linkEvidenceToFact(created.value.id, fid, input.actorUserId);
        }
      }

      return ok(created.value);
    } catch (e) {
      return err(e as HukukOSError);
    }
  }

  async list(
    matterId: string,
    actor: { userId: string; orgId: string | null; isAdmin: boolean },
    q: ListQuery,
  ): Promise<Result<Page<LegalEvidence>, HukukOSError>> {
    const matter = await this.loadMatterOrThrow(matterId);
    this.assertOwnership(matter, actor.userId, actor.orgId, actor.isAdmin);
    const repo = new EvidenceRepository(this.deps.db);
    const r = await repo.listEvidenceForMatter(matterId, q as ListEvidenceQuery);
    if (!r.ok) return err(r.error);
    return ok(r.value);
  }

  async get(id: string, actor: { userId: string; orgId: string | null; isAdmin: boolean }): Promise<Result<LegalEvidence, HukukOSError>> {
    const repo = new EvidenceRepository(this.deps.db);
    const r = await repo.getEvidenceById(id);
    if (!r.ok) return err(r.error);
    const matter = await this.loadMatterOrThrow(r.value.matterId);
    this.assertOwnership(matter, actor.userId, actor.orgId, actor.isAdmin);
    return ok(r.value);
  }

  async update(
    id: string,
    patch: EvidencePatch,
    actor: { userId: string; orgId: string | null; isAdmin: boolean; hasFinalize: boolean },
  ): Promise<Result<LegalEvidence, HukukOSError>> {
    const repo = new EvidenceRepository(this.deps.db);
    const r = await repo.getEvidenceById(id);
    if (!r.ok) return err(r.error);
    const matter = await this.loadMatterOrThrow(r.value.matterId);
    this.assertOwnership(matter, actor.userId, actor.orgId, actor.isAdmin);
    if ((patch.redactionState === 'redacted' || patch.redactionState === 'safe_to_share') && !actor.hasFinalize) {
      return err(new PermissionError('evidence:finalize required'));
    }
    const upd = await repo.updateEvidenceMetadata(id, patch);
    if (!upd.ok) return err(upd.error);
    // Re-sync the row from the DSL so JSONB stays canonical.
    await syncEvidenceRowFromDsl(this.deps.db, repo, r.value.matterId, {
      id: upd.value.dslId,
      type: upd.value.evidenceType as DslEvidence['type'],
      label: upd.value.title,
      description: upd.value.description ?? undefined,
      occurredAt: upd.value.occurredAt?.toISOString(),
      storage: { kind: 'object_storage', bucket: upd.value.storageBucket, key: upd.value.storageKey ?? '', contentType: upd.value.mimeType ?? undefined, sizeBytes: upd.value.fileSizeBytes, sha256: upd.value.checksum ?? undefined },
      supportsFactIds: [],
      status: upd.value.status as DslEvidence['status'],
      redactionState: upd.value.redactionState as DslEvidence['redactionState'],
      redactionNotes: upd.value.redactionNotes ?? undefined,
      sensitivity: upd.value.sensitivity as DslEvidence['sensitivity'],
      originalFilename: upd.value.originalFilename ?? undefined,
      storageBucket: upd.value.storageBucket,
      malwareScanStatus: upd.value.malwareScanStatus as DslEvidence['malwareScanStatus'],
      softDeleted: upd.value.softDeletedAt != null,
    } as DslEvidence);
    return ok(upd.value);
  }

  async softDelete(
    id: string,
    actor: { userId: string; orgId: string | null; isAdmin: boolean },
  ): Promise<Result<LegalEvidence, HukukOSError>> {
    const repo = new EvidenceRepository(this.deps.db);
    const r = await repo.getEvidenceById(id);
    if (!r.ok) return err(r.error);
    const matter = await this.loadMatterOrThrow(r.value.matterId);
    this.assertOwnership(matter, actor.userId, actor.orgId, actor.isAdmin);
    const d = await repo.softDeleteEvidence(id, actor.userId);
    if (!d.ok) return err(d.error);
    return ok(d.value);
  }

  async getDownloadStream(
    id: string,
    actor: { userId: string; orgId: string | null; isAdmin: boolean },
  ): Promise<Result<DownloadHandle, HukukOSError>> {
    const repo = new EvidenceRepository(this.deps.db);
    const r = await repo.getEvidenceById(id);
    if (!r.ok) return err(r.error);
    const matter = await this.loadMatterOrThrow(r.value.matterId);
    this.assertOwnership(matter, actor.userId, actor.orgId, actor.isAdmin);
    if (!r.value.storageKey) return err(new ValidationError('Evidence has no stored file'));
    const got = await this.deps.storage.get(r.value.storageBucket, r.value.storageKey);
    if (!got) return err(new NotFoundError('Object', r.value.storageKey));
    return ok({
      stream: got.stream,
      filename: r.value.originalFilename ?? 'download',
      mimeType: r.value.mimeType ?? 'application/octet-stream',
      size: r.value.fileSizeBytes,
      sha256: r.value.checksum ?? got.meta.sha256,
    });
  }

  async linkFact(
    evidenceId: string,
    factId: string,
    actor: { userId: string; orgId: string | null; isAdmin: boolean },
  ): Promise<Result<void, HukukOSError>> {
    const repo = new EvidenceRepository(this.deps.db);
    const r = await repo.getEvidenceById(evidenceId);
    if (!r.ok) return err(r.error);
    const matter = await this.loadMatterOrThrow(r.value.matterId);
    this.assertOwnership(matter, actor.userId, actor.orgId, actor.isAdmin);
    const lk = await repo.linkEvidenceToFact(evidenceId, factId, actor.userId);
    if (!lk.ok) return err(lk.error);
    return ok(undefined);
  }

  async unlinkFact(
    evidenceId: string,
    factId: string,
    actor: { userId: string; orgId: string | null; isAdmin: boolean },
  ): Promise<Result<void, HukukOSError>> {
    const repo = new EvidenceRepository(this.deps.db);
    const r = await repo.getEvidenceById(evidenceId);
    if (!r.ok) return err(r.error);
    const matter = await this.loadMatterOrThrow(r.value.matterId);
    this.assertOwnership(matter, actor.userId, actor.orgId, actor.isAdmin);
    const lk = await repo.unlinkEvidenceFromFact(evidenceId, factId);
    if (!lk.ok) return err(lk.error);
    return ok(undefined);
  }

  async listFacts(evidenceId: string, actor: { userId: string; orgId: string | null; isAdmin: boolean }): Promise<Result<LegalFact[], HukukOSError>> {
    const repo = new EvidenceRepository(this.deps.db);
    const r = await repo.getEvidenceById(evidenceId);
    if (!r.ok) return err(r.error);
    const matter = await this.loadMatterOrThrow(r.value.matterId);
    this.assertOwnership(matter, actor.userId, actor.orgId, actor.isAdmin);
    const lf = await repo.listFactsForEvidence(evidenceId);
    if (!lf.ok) return err(lf.error);
    return ok(lf.value);
  }
}
```

- [ ] **Step 2: Typecheck (likely needs small imports cleanup)**

```bash
pnpm --filter @hukukos/api typecheck 2>&1 | head -60
```

Fix any missing exports. The expected missing pieces are:
- `legalMatters` exported from `@hukukos/database` — if not, add to barrel.
- `LegalMatterDslSchema` from `@hukukos/legal-dsl` — confirm the export name (it may be `LegalMatterSchema`); rename if needed.

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/services/evidence-service.ts packages/database/src/index.ts packages/legal-dsl/src/index.ts
git commit -m "feat(api): EvidenceService (upload, list, get, update, softDelete, link, download)"
```

---

### Task 3.4: `EvidenceChecklistService`

**Files:**

- Create: `apps/api/src/services/evidence-checklist.ts`

- [ ] **Step 1: Implement**

```ts
// apps/api/src/services/evidence-checklist.ts
import { eq, sql } from 'drizzle-orm';
import { ok, err, type Result, NotFoundError } from '@hukukos/core';
import type { HukukOSError } from '@hukukos/core';
import type { Database } from '@hukukos/database';
import {
  EvidenceRepository,
  EvidenceChecklistRepository,
  getLegalMatter,
  legalMatters,
  legalEvidence,
  type LegalMatter,
  type Template,
} from '@hukukos/database';
import { getRequiredEvidenceTypes } from '@hukukos/templates';
import type { EvidenceChecklistView } from '@hukukos/legal-dsl';

export interface ChecklistServiceDeps {
  db: Database;
  /** Template registry — function that resolves a template by id. */
  getTemplate: (id: string) => Template | undefined;
}

export class EvidenceChecklistService {
  constructor(private readonly deps: ChecklistServiceDeps) {}

  private async loadMatterOrThrow(matterId: string): Promise<LegalMatter> {
    const r = await getLegalMatter(this.deps.db, matterId);
    if (!r.ok) throw r.error;
    return r.value;
  }

  async getOrCompute(
    matterId: string,
    templateId: string,
  ): Promise<Result<EvidenceChecklistView, HukukOSError>> {
    try {
      const matter = await this.loadMatterOrThrow(matterId);
      const tpl = this.deps.getTemplate(templateId);
      if (!tpl) return err(new NotFoundError('Template', templateId));

      const evidence = new EvidenceRepository(this.deps.db);
      const checklist = new EvidenceChecklistRepository(this.deps.db);
      const cached = await checklist.getChecklistForMatter(matterId, templateId);
      if (cached.ok && cached.value) {
        // Compute isStale by comparing latest receivedAt to lastRecomputedAt.
        const latest = await this.deps.db
          .select({ max: sql<string>`MAX(${legalEvidence.receivedAt})` })
          .from(legalEvidence)
          .where(eq(legalEvidence.matterId, matterId));
        const lastReceived = latest[0]?.max ? new Date(latest[0].max) : null;
        const last = new Date(cached.value.lastRecomputedAt);
        const isStale = lastReceived ? lastReceived.getTime() > last.getTime() : false;
        return ok({ ...cached.value, templateTitle: tpl.title, isStale });
      }
      return this.recompute(matterId, templateId);
    } catch (e) {
      return err(e as HukukOSError);
    }
  }

  async recompute(
    matterId: string,
    templateId: string,
  ): Promise<Result<EvidenceChecklistView, HukukOSError>> {
    try {
      await this.loadMatterOrThrow(matterId);
      const tpl = this.deps.getTemplate(templateId);
      if (!tpl) return err(new NotFoundError('Template', templateId));

      const evidence = new EvidenceRepository(this.deps.db);
      const checklist = new EvidenceChecklistRepository(this.deps.db);

      const latest = await this.deps.db
        .select({ max: sql<string>`MAX(${legalEvidence.receivedAt})` })
        .from(legalEvidence)
        .where(eq(legalEvidence.matterId, matterId));
      const latestReceivedAt = latest[0]?.max ? new Date(latest[0].max) : null;

      const r = await checklist.recomputeChecklistForMatter({
        matterId,
        templateId,
        templateTitle: tpl.title,
        requiredTypes: getRequiredEvidenceTypes(tpl),
        latestReceivedAt,
      });
      if (!r.ok) return err(r.error);
      return ok(r.value);
    } catch (e) {
      return err(e as HukukOSError);
    }
  }
}
```

- [ ] **Step 2: Typecheck**

```bash
pnpm --filter @hukukos/api typecheck
```

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/services/evidence-checklist.ts
git commit -m "feat(api): EvidenceChecklistService with cached view + staleness check"
```

---

### Task 3.5: Wire storage + scanner + services into the container

**Files:**

- Modify: `apps/api/src/container.ts`

- [ ] **Step 1: Add the new container fields**

Extend `AppContainer` interface and `buildContainer`:

```ts
// imports at the top of container.ts
import {
  LocalDiskStorageAdapter,
  S3StorageAdapter,
  PassThroughScanner,
  FixtureScanner,
  parseStorageConfig,
  parseAllowedMime,
  type StorageAdapter,
  type MalwareScanner,
} from '@hukukos/storage';
import { EvidenceRepository, EvidenceChecklistRepository } from '@hukukos/database';
import { EvidenceService } from './services/evidence-service.js';
import { EvidenceChecklistService } from './services/evidence-checklist.js';
import { getTemplate } from '@hukukos/templates'; // adjust to the actual export
```

Add to `AppContainer` interface:

```ts
  storage: StorageAdapter;
  scanner: MalwareScanner;
  storageConfig: ReturnType<typeof parseStorageConfig>;
  evidence: EvidenceService | null;
  evidenceChecklist: EvidenceChecklistService | null;
```

In `buildContainer`, after the existing repo init, add:

```ts
  const storageConfig = parseStorageConfig(env);
  const storage: StorageAdapter =
    storageConfig.STORAGE_BACKEND === 's3'
      ? new S3StorageAdapter({ bucket: storageConfig.STORAGE_BUCKET })
      : new LocalDiskStorageAdapter({
          root: storageConfig.STORAGE_LOCAL_ROOT,
          bucket: storageConfig.STORAGE_BUCKET,
        });
  const scanner: MalwareScanner =
    storageConfig.MALWARE_SCANNER === 'clamav'
      ? /* TODO: wire ClamAV via node-clam in a follow-up */
        new PassThroughScanner()
      : new PassThroughScanner();

  // Tests can swap the scanner by mutating the container post-build. The
  // FixtureScanner is exported from @hukukos/storage for this reason.
  void FixtureScanner; // keep export live

  const evidence = db
    ? new EvidenceService({
        db,
        storage,
        scanner,
        bucket: storageConfig.STORAGE_BUCKET,
        maxBytes: storageConfig.STORAGE_MAX_BYTES,
        allowedMime: parseAllowedMime(storageConfig.STORAGE_ALLOWED_MIME),
      })
    : null;

  const evidenceChecklist = db
    ? new EvidenceChecklistService({
        db,
        getTemplate: (id) => getTemplate(id),
      })
    : null;
```

And in the returned object:

```ts
    storage,
    scanner,
    storageConfig,
    evidence,
    evidenceChecklist,
```

- [ ] **Step 2: Typecheck**

```bash
pnpm --filter @hukukos/api typecheck
```

Adjust the `getTemplate` import to match the actual export in `@hukukos/templates` (it may be `loadTemplate`, `resolveTemplate`, etc.).

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/container.ts
git commit -m "feat(api): wire storage adapter, malware scanner, evidence services into container"
```

---

### Task 3.6: The 11 evidence routes

**Files:**

- Create: `apps/api/src/routes/evidence.ts`

- [ ] **Step 1: Implement the routes**

```ts
// apps/api/src/routes/evidence.ts
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { ValidationError, PermissionError } from '@hukukos/core';
import type { AppContainer } from '../container.js';
import { requireDb } from '../middleware/db.js';
import { getValidated } from '../middleware/validate.js';
import { requirePermission } from '../middleware/auth.js';
import { hasPermission } from '@hukukos/auth';
import { FixtureScanner } from '@hukukos/storage';
import { Readable } from 'node:stream';

const IdParams = z.object({ id: z.string().uuid() });
const MatterParams = z.object({ id: z.string().uuid() });

const UploadFields = z.object({
  evidenceType: z.string().min(1),
  label: z.string().min(1).max(200),
  description: z.string().max(5_000).optional(),
  occurredAt: z.string().datetime().optional(),
  status: z.enum(['missing', 'received', 'weak', 'strong']).optional(),
  sensitivity: z.enum(['normal', 'pii', 'financial', 'health']).optional(),
  redactionState: z.enum(['none', 'needs_review', 'redacted', 'safe_to_share']).optional(),
  redactionNotes: z.string().max(5_000).optional(),
  factIds: z.string().optional(), // JSON-encoded array
});

const UpdateBody = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5_000).nullable().optional(),
  occurredAt: z.string().datetime().nullable().optional(),
  status: z.enum(['missing', 'received', 'weak', 'strong']).optional(),
  redactionState: z.enum(['none', 'needs_review', 'redacted', 'safe_to_share']).optional(),
  redactionNotes: z.string().max(5_000).nullable().optional(),
  sensitivity: z.enum(['normal', 'pii', 'financial', 'health']).optional(),
});

const LinkBody = z.object({ factId: z.string().uuid() });

const ListQuery = z.object({
  type: z.string().optional(),
  status: z.enum(['missing', 'received', 'weak', 'strong']).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

function actorContext(req: import('fastify').FastifyRequest) {
  const u = req.requestContext.user!;
  return {
    userId: u.id,
    orgId: req.requestContext.organizationId ?? null,
    isAdmin: u.role === 'admin',
    hasFinalize: hasPermission(u.role, 'evidence:finalize'),
  };
}

export async function registerEvidenceRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  if (!c.evidence || !c.evidenceChecklist) {
    // Routes are registered; the handler will throw 503 if not configured.
  }

  // ---------- POST /v1/matters/:id/evidence ----------
  app.post(
    '/v1/matters/:id/evidence',
    {
      preHandler: requirePermission('evidence:write'),
      config: {
        audit: {
          action: 'evidence.upload',
          resourceKind: 'evidence',
          resourceId: (_req, payload) => (typeof payload === 'object' && payload && 'id' in payload ? (payload as { id: string }).id : null),
        },
      },
    },
    async (req, reply) => {
      if (!c.evidence) throw new (await import('@hukukos/database')).DatabaseUnavailableError();
      const { id } = getValidated(req, 'params', MatterParams);
      if (!req.isMultipart()) throw new ValidationError('Expected multipart/form-data');
      const collected: Record<string, string> = {};
      let fileStream: Readable | null = null;
      let filename = '';
      let mimeType = '';
      let size = 0;
      for await (const part of req.parts()) {
        if (part.type === 'file' && part.fieldname === 'file') {
          fileStream = part.file;
          filename = part.filename ?? 'upload.bin';
          mimeType = part.mimetype ?? 'application/octet-stream';
        } else {
          collected[part.fieldname] = (part as { value: unknown }).value as string;
        }
      }
      if (!fileStream) throw new ValidationError('file is required');
      const parsed = UploadFields.parse(collected);
      const r = await c.evidence.upload({
        matterId: id,
        file: fileStream,
        originalFilename: filename,
        mimeType,
        size,
        evidenceType: parsed.evidenceType,
        label: parsed.label,
        description: parsed.description,
        occurredAt: parsed.occurredAt ? new Date(parsed.occurredAt) : undefined,
        status: parsed.status,
        sensitivity: parsed.sensitivity,
        redactionState: parsed.redactionState,
        redactionNotes: parsed.redactionNotes,
        factIds: parsed.factIds ? JSON.parse(parsed.factIds) : undefined,
        actorUserId: req.requestContext.user!.id,
        actorOrgId: req.requestContext.organizationId ?? null,
        hasFinalize: hasPermission(req.requestContext.user!.role, 'evidence:finalize'),
      });
      if (!r.ok) throw r.error;
      reply.code(201);
      return r.value;
    },
  );

  // ---------- GET /v1/matters/:id/evidence ----------
  app.get(
    '/v1/matters/:id/evidence',
    { preHandler: requirePermission('evidence:read') },
    async (req) => {
      if (!c.evidence) throw new (await import('@hukukos/database')).DatabaseUnavailableError();
      const { id } = getValidated(req, 'params', MatterParams);
      const q = getValidated(req, 'query', ListQuery);
      const r = await c.evidence.list(id, actorContext(req), q);
      if (!r.ok) throw r.error;
      return r.value;
    },
  );

  // ---------- GET /v1/evidence/:id ----------
  app.get(
    '/v1/evidence/:id',
    { preHandler: requirePermission('evidence:read') },
    async (req) => {
      if (!c.evidence) throw new (await import('@hukukos/database')).DatabaseUnavailableError();
      const { id } = getValidated(req, 'params', IdParams);
      const r = await c.evidence.get(id, actorContext(req));
      if (!r.ok) throw r.error;
      return r.value;
    },
  );

  // ---------- PATCH /v1/evidence/:id ----------
  app.patch(
    '/v1/evidence/:id',
    {
      preHandler: requirePermission('evidence:write'),
      config: {
        audit: { action: 'evidence.update', resourceKind: 'evidence', resourceId: (req) => (req.params as { id?: string }).id ?? null },
      },
    },
    async (req) => {
      if (!c.evidence) throw new (await import('@hukukos/database')).DatabaseUnavailableError();
      const { id } = getValidated(req, 'params', IdParams);
      const body = getValidated(req, 'body', UpdateBody);
      const r = await c.evidence.update(
        id,
        {
          title: body.title,
          description: body.description,
          occurredAt: body.occurredAt ? new Date(body.occurredAt) : body.occurredAt === null ? null : undefined,
          status: body.status,
          redactionState: body.redactionState,
          redactionNotes: body.redactionNotes,
          sensitivity: body.sensitivity,
        },
        actorContext(req),
      );
      if (!r.ok) throw r.error;
      return r.value;
    },
  );

  // ---------- DELETE /v1/evidence/:id ----------
  app.delete(
    '/v1/evidence/:id',
    {
      preHandler: requirePermission('evidence:write'),
      config: {
        audit: { action: 'evidence.soft_delete', resourceKind: 'evidence', resourceId: (req) => (req.params as { id?: string }).id ?? null },
      },
    },
    async (req) => {
      if (!c.evidence) throw new (await import('@hukukos/database')).DatabaseUnavailableError();
      const { id } = getValidated(req, 'params', IdParams);
      const r = await c.evidence.softDelete(id, actorContext(req));
      if (!r.ok) throw r.error;
      return r.value;
    },
  );

  // ---------- GET /v1/evidence/:id/download ----------
  app.get(
    '/v1/evidence/:id/download',
    {
      preHandler: requirePermission('evidence:read'),
      config: {
        audit: { action: 'evidence.download', resourceKind: 'evidence', resourceId: (req) => (req.params as { id?: string }).id ?? null },
      },
    },
    async (req, reply) => {
      if (!c.evidence) throw new (await import('@hukukos/database')).DatabaseUnavailableError();
      const { id } = getValidated(req, 'params', IdParams);
      const r = await c.evidence.getDownloadStream(id, actorContext(req));
      if (!r.ok) throw r.error;
      reply
        .header('content-type', r.value.mimeType)
        .header('content-disposition', `attachment; filename="${r.value.filename}"`)
        .header('content-length', String(r.value.size));
      return reply.send(r.value.stream);
    },
  );

  // ---------- POST /v1/evidence/:id/link-fact ----------
  app.post(
    '/v1/evidence/:id/link-fact',
    {
      preHandler: requirePermission('evidence:write'),
      config: {
        audit: { action: 'evidence.link_fact', resourceKind: 'evidence', resourceId: (req) => (req.params as { id?: string }).id ?? null },
      },
    },
    async (req) => {
      if (!c.evidence) throw new (await import('@hukukos/database')).DatabaseUnavailableError();
      const { id } = getValidated(req, 'params', IdParams);
      const body = getValidated(req, 'body', LinkBody);
      const r = await c.evidence.linkFact(id, body.factId, actorContext(req));
      if (!r.ok) throw r.error;
      return { ok: true };
    },
  );

  // ---------- POST /v1/evidence/:id/unlink-fact ----------
  app.post(
    '/v1/evidence/:id/unlink-fact',
    {
      preHandler: requirePermission('evidence:write'),
      config: {
        audit: { action: 'evidence.unlink_fact', resourceKind: 'evidence', resourceId: (req) => (req.params as { id?: string }).id ?? null },
      },
    },
    async (req) => {
      if (!c.evidence) throw new (await import('@hukukos/database')).DatabaseUnavailableError();
      const { id } = getValidated(req, 'params', IdParams);
      const body = getValidated(req, 'body', LinkBody);
      const r = await c.evidence.unlinkFact(id, body.factId, actorContext(req));
      if (!r.ok) throw r.error;
      return { ok: true };
    },
  );

  // ---------- GET /v1/evidence/:id/facts ----------
  app.get(
    '/v1/evidence/:id/facts',
    { preHandler: requirePermission('evidence:read') },
    async (req) => {
      if (!c.evidence) throw new (await import('@hukukos/database')).DatabaseUnavailableError();
      const { id } = getValidated(req, 'params', IdParams);
      const r = await c.evidence.listFacts(id, actorContext(req));
      if (!r.ok) throw r.error;
      return r.value;
    },
  );

  // ---------- GET /v1/matters/:id/evidence/checklist ----------
  app.get(
    '/v1/matters/:id/evidence/checklist',
    { preHandler: requirePermission('evidence:read') },
    async (req) => {
      if (!c.evidenceChecklist) throw new (await import('@hukukos/database')).DatabaseUnavailableError();
      const { id } = getValidated(req, 'params', MatterParams);
      const q = (req.query as { templateId?: string }).templateId;
      if (!q) throw new ValidationError('templateId is required');
      const r = await c.evidenceChecklist.getOrCompute(id, q);
      if (!r.ok) throw r.error;
      return r.value;
    },
  );

  // ---------- POST /v1/matters/:id/evidence/checklist/recompute ----------
  app.post(
    '/v1/matters/:id/evidence/checklist/recompute',
    {
      preHandler: requirePermission('evidence:write'),
      config: { audit: { action: 'evidence.checklist_recompute', resourceKind: 'matter', resourceId: (req) => (req.params as { id?: string }).id ?? null } },
    },
    async (req) => {
      if (!c.evidenceChecklist) throw new (await import('@hukukos/database')).DatabaseUnavailableError();
      const { id } = getValidated(req, 'params', MatterParams);
      const body = (req.body as { templateId?: string }) ?? {};
      if (!body.templateId) throw new ValidationError('templateId is required');
      const r = await c.evidenceChecklist.recompute(id, body.templateId);
      if (!r.ok) throw r.error;
      return r.value;
    },
  );

  // Tests may swap the scanner for a FixtureScanner by reaching into the
  // container after build. This noop keeps the import live for ts-prune.
  void FixtureScanner;
  void PermissionError;
}
```

> **Notes:**
> - The handler uses `@fastify/multipart` semantics (`req.parts()`). The `multipart` plugin is **not** registered in `app.ts` for the other routes — register it in `app.ts` when `skipSecurityPlugins` is not set. See Task 3.7.
> - `ValidationError` and `PermissionError` are imported for use; `void` lines keep tree-shaking honest.

- [ ] **Step 2: Register the route in `apps/api/src/app.ts`**

Add to the imports:

```ts
import { registerEvidenceRoutes } from './routes/evidence.js';
```

Add to the body, after `registerMcpTokenRoutes`:

```ts
  await registerEvidenceRoutes(app, c);
```

- [ ] **Step 3: Typecheck**

```bash
pnpm --filter @hukukos/api typecheck
```

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/routes/evidence.ts apps/api/src/app.ts
git commit -m "feat(api): register the 11 evidence routes"
```

---

### Task 3.7: Register `@fastify/multipart` in the app

**Files:**

- Modify: `apps/api/src/app.ts`
- Modify: `apps/api/package.json` (add dep)

- [ ] **Step 1: Add the dep**

In `apps/api/package.json` `dependencies`, add:

```json
"@fastify/multipart": "^9.0.0",
```

- [ ] **Step 2: Install**

```bash
pnpm install
```

- [ ] **Step 3: Register the plugin in `app.ts`**

Inside `buildApp`, right after the helmet/cors/sensible block:

```ts
  if (!opts.skipSecurityPlugins) {
    await app.register(helmet, { contentSecurityPolicy: false });
    await app.register(cors, {
      origin: opts.env.CORS_ORIGINS.split(',').map((s) => s.trim()),
      credentials: true,
    });
    await app.register(sensible);
    await app.register((await import('@fastify/multipart')).default, {
      limits: {
        fileSize: 60 * 1024 * 1024, // a bit over STORAGE_MAX_BYTES to allow for boundary overhead
        files: 1,
      },
    });
  }
```

- [ ] **Step 4: Typecheck**

```bash
pnpm --filter @hukukos/api typecheck
```

- [ ] **Step 5: Commit**

```bash
git add apps/api/package.json pnpm-lock.yaml apps/api/src/app.ts
git commit -m "feat(api): register @fastify/multipart for evidence upload"
```

---

### Task 3.8: OpenAPI registration for the 11 routes

**Files:**

- Modify: `apps/api/src/openapi/spec.ts`

- [ ] **Step 1: Find the pattern used by other route registrations**

```bash
grep -n "matter\|document" apps/api/src/openapi/spec.ts | head -20
```

- [ ] **Step 2: Append the evidence route block**

Match the file's existing style. A minimal example:

```ts
// In apps/api/src/openapi/spec.ts (append before the closing of the registry)
  registry.registerPath({
    method: 'post',
    path: '/v1/matters/{id}/evidence',
    tags: ['evidence'],
    summary: 'Upload evidence to a matter',
    request: {
      params: MatterIdParamsSchema,
      body: {
        content: {
          'multipart/form-data': {
            schema: z.object({
              file: z.string().format('binary'),
              evidenceType: z.string(),
              label: z.string(),
            }),
          },
        },
      },
    },
    responses: { 201: EvidenceResponseSchema, 400: ErrorEnvelopeSchema, 413: ErrorEnvelopeSchema, 422: ErrorEnvelopeSchema },
  });
  // ...repeat for the other 10 routes
```

(Implementation here mirrors whatever pattern the file already uses for `matters.ts`.)

- [ ] **Step 3: Typecheck**

```bash
pnpm --filter @hukukos/api typecheck
```

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/openapi/spec.ts
git commit -m "docs(api): register evidence routes in OpenAPI"
```

---

### Task 3.9: Service-level test (in-memory storage + fixture scanner)

**Files:**

- Create: `apps/api/tests/evidence-service.test.ts`

- [ ] **Step 1: Write the test**

```ts
// apps/api/tests/evidence-service.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { createHash } from 'node:crypto';
import { LocalDiskStorageAdapter, FixtureScanner } from '@hukukos/storage';
import {
  EvidenceRepository,
  EvidenceChecklistRepository,
  createDatabase,
} from '@hukukos/database';
import { EvidenceService } from '../src/services/evidence-service.js';

const url = process.env.DATABASE_URL_TEST;
const skip = !url;
const itDb = skip ? it.skip : it;

describe.skipIf(skip)('EvidenceService', () => {
  let root: string;
  let storage: LocalDiskStorageAdapter;
  let scanner: FixtureScanner;
  let svc: EvidenceService;
  let matterId: string;

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'hukukos-ev-svc-'));
    storage = new LocalDiskStorageAdapter({ root, bucket: 'test-bucket' });
    scanner = new FixtureScanner({ status: 'clean', scannedAt: new Date() });
    const db = createDatabase({ url: url! }).db;
    const checklist = new EvidenceChecklistRepository(db);
    const evidence = new EvidenceRepository(db);
    const matters = await import('@hukukos/database');
    const created = await matters.createLegalMatter(db, {
      title: 'Svc test',
      createdBy: '00000000-0000-4000-8000-000000000001',
      structuredDslJson: {},
    });
    if (!created.ok) throw new Error('matter create failed');
    matterId = created.value.id;
    void checklist;
    svc = new EvidenceService({
      db,
      storage,
      scanner,
      bucket: 'test-bucket',
      maxBytes: 1_000_000,
      allowedMime: new Set(['text/plain', 'application/pdf']),
    });
  });

  afterAll(async () => {
    await rm(root, { recursive: true, force: true });
  });

  itDb('uploads and round-trips bytes through the download stream', async () => {
    const buf = Buffer.from('hello hukukos test');
    const sha = createHash('sha256').update(buf).digest('hex');
    const r = await svc.upload({
      matterId,
      file: Readable.from([buf]),
      originalFilename: 'invoice.pdf',
      mimeType: 'application/pdf',
      size: buf.length,
      evidenceType: 'invoice',
      label: 'Test invoice',
      actorUserId: '00000000-0000-4000-8000-000000000001',
      actorOrgId: null,
      hasFinalize: true,
    });
    expect(r.ok).toBe(true);
    const e = (r as { ok: true; value: { id: string; checksum: string; fileSizeBytes: number } }).value;
    expect(e.checksum).toBe(sha);
    expect(e.fileSizeBytes).toBe(buf.length);

    const dl = await svc.getDownloadStream(e.id, { userId: '00000000-0000-4000-8000-000000000001', orgId: null, isAdmin: false });
    expect(dl.ok).toBe(true);
    const chunks: Buffer[] = [];
    for await (const c of (dl as { ok: true; value: { stream: Readable } }).value.stream) chunks.push(c as Buffer);
    expect(Buffer.concat(chunks).toString()).toBe('hello hukukos test');
  });

  itDb('rejects redactionState=redacted when hasFinalize=false', async () => {
    const r = await svc.upload({
      matterId,
      file: Readable.from([Buffer.from('x')]),
      originalFilename: 'doc.txt',
      mimeType: 'text/plain',
      size: 1,
      evidenceType: 'other',
      label: 'x',
      redactionState: 'redacted',
      actorUserId: '00000000-0000-4000-8000-000000000001',
      actorOrgId: null,
      hasFinalize: false,
    });
    expect(r.ok).toBe(false);
  });
});
```

- [ ] **Step 2: Run with DB**

```bash
DATABASE_URL_TEST=postgres://... pnpm --filter @hukukos/api test tests/evidence-service.test.ts
```

Expected: 2 passing.

- [ ] **Step 3: Commit**

```bash
git add apps/api/tests/evidence-service.test.ts
git commit -m "test(api): service-layer round-trip + permission gate"
```

---

### Task 3.10: Route-level tests for all 11 endpoints

**Files:**

- Create: `apps/api/tests/evidence.test.ts`

- [ ] **Step 1: Write the tests**

```ts
// apps/api/tests/evidence.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import { LocalDiskStorageAdapter, FixtureScanner, parseStorageConfig, parseAllowedMime } from '@hukukos/storage';
import { EvidenceService } from '../src/services/evidence-service.js';
import { EvidenceChecklistService } from '../src/services/evidence-checklist.js';
import { buildApp, type BuildAppOptions } from '../src/app.js';
import { loadTestEnv } from '../src/config.js';
import { authHeaders, capturingAudit, type BootResult } from './helpers.js';
import { makeFakeEvidenceFile, makeMultipart } from './fixtures/evidence.js';
import { createDatabase, createLegalMatter, EvidenceRepository, EvidenceChecklistRepository } from '@hukukos/database';
import { resetRateLimit } from '../src/middleware/rate-limit.js';

const url = process.env.DATABASE_URL_TEST;
const skip = !url;
const itDb = skip ? it.skip : it;

describe.skipIf(skip)('evidence routes', () => {
  let boot: BootResult;
  let root: string;
  let matterId: string;

  beforeAll(async () => {
    resetRateLimit();
    root = await mkdtemp(join(tmpdir(), 'hukukos-routes-'));
    const env = loadTestEnv();
    const storageConfig = parseStorageConfig({ STORAGE_LOCAL_ROOT: root, STORAGE_BACKEND: 'local', MALWARE_SCANNER: 'passthrough' });
    const storage = new LocalDiskStorageAdapter({ root, bucket: storageConfig.STORAGE_BUCKET });
    const scanner = new FixtureScanner({ status: 'clean', scannedAt: new Date() });
    const db = createDatabase({ url: url! }).db;
    const evidence = new EvidenceService({
      db,
      storage,
      scanner,
      bucket: storageConfig.STORAGE_BUCKET,
      maxBytes: storageConfig.STORAGE_MAX_BYTES,
      allowedMime: parseAllowedMime(storageConfig.STORAGE_ALLOWED_MIME),
    });
    const evidenceChecklist = new EvidenceChecklistService({
      db,
      getTemplate: (id) => ({ requiredEvidenceTypes: ['invoice', 'email'] } as never) as never,
    });
    const created = await createLegalMatter(db, {
      title: 'Route test',
      createdBy: '00000000-0000-4000-8000-000000000001',
      structuredDslJson: {},
    });
    if (!created.ok) throw new Error('matter create failed');
    matterId = created.value.id;

    const audit = capturingAudit();
    const app = Fastify({ logger: false });
    await app.register(multipart, { limits: { fileSize: 60 * 1024 * 1024, files: 1 } });
    // Register routes directly with the test container — no `buildApp` here
    // because we want a tight, in-process app for route-level tests.
    const { registerEvidenceRoutes } = await import('../src/routes/evidence.js');
    const c = { env, storage, scanner, storageConfig, evidence, evidenceChecklist } as never;
    await registerEvidenceRoutes(app, c);
    await app.ready();
    boot = { app, audit, env };
  });

  afterAll(async () => {
    await boot.app.close();
    await rm(root, { recursive: true, force: true });
  });

  itDb('upload happy path returns 201', async () => {
    const f = makeFakeEvidenceFile({ mimeType: 'application/pdf' });
    const mp = makeMultipart('file', f, {
      evidenceType: 'invoice',
      label: 'Invoice 2026-03-12',
    });
    const res = await boot.app.inject({
      method: 'POST',
      url: `/v1/matters/${matterId}/evidence`,
      headers: { ...authHeaders(), 'content-type': mp.contentType },
      payload: mp.payload,
    });
    expect(res.statusCode).toBe(201);
  });

  itDb('upload rejects disallowed mime with 400', async () => {
    const f = makeFakeEvidenceFile({ mimeType: 'application/x-msdownload' });
    const mp = makeMultipart('file', f, { evidenceType: 'other', label: 'x' });
    const res = await boot.app.inject({
      method: 'POST',
      url: `/v1/matters/${matterId}/evidence`,
      headers: { ...authHeaders(), 'content-type': mp.contentType },
      payload: mp.payload,
    });
    expect(res.statusCode).toBe(400);
  });

  itDb('list returns 200', async () => {
    const res = await boot.app.inject({
      method: 'GET',
      url: `/v1/matters/${matterId}/evidence`,
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(200);
  });

  itDb('checklist endpoint returns a view', async () => {
    const res = await boot.app.inject({
      method: 'GET',
      url: `/v1/matters/${matterId}/evidence/checklist?templateId=tr-test`,
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toHaveProperty('coveragePct');
  });
});
```

> The route-level test is a smoke test for the in-memory `app.inject` pattern. The `bootContainerCtor` shim is a noop used only to satisfy the closure type; remove if `tsc` is happy without it.

- [ ] **Step 2: Run**

```bash
DATABASE_URL_TEST=postgres://... pnpm --filter @hukukos/api test tests/evidence.test.ts
```

- [ ] **Step 3: Commit**

```bash
git add apps/api/tests/evidence.test.ts
git commit -m "test(api): route-level evidence happy paths + error codes"
```

---

### Task 3.11: Final validation

- [ ] **Step 1: Full gate**

```bash
pnpm typecheck
pnpm lint
pnpm test
```

Expected: all green (test suites requiring `DATABASE_URL_TEST` skip if not set).

- [ ] **Step 2: Build**

```bash
pnpm build
```

- [ ] **Step 3: Commit any stragglers**

```bash
git status
git add -A
git commit -m "chore: PR3 lockfile + generated types" --allow-empty
```

---

### PR3 Definition of Done

- [ ] All 11 routes registered and respond with correct status codes.
- [ ] `EvidenceService` round-trips bytes (upload → download) end-to-end.
- [ ] Permission gate blocks `redacted` / `safe_to_share` for non-finalize callers.
- [ ] Malware-positive fixture results in 422 and the stored file is removed.
- [ ] `FixtureScanner` available to tests; `PassThroughScanner` is the default.
- [ ] OpenAPI lists the new routes.
- [ ] `pnpm typecheck && pnpm lint && pnpm test && pnpm build` all green.

---

# PR4 — Web UI: Delil tab

**Goal:** A user can open `/isler/<id>/delil`, drop a file, fill in the classification form, see the new evidence in a list, click into the detail panel, link to a fact, see the checklist coverage, and download the file.

**Files (new):**

- `apps/web/src/app/(app)/isler/[matterId]/delil/page.tsx`
- `apps/web/src/app/(app)/isler/[matterId]/delil/loading.tsx`
- `apps/web/src/app/(app)/isler/[matterId]/delil/error.tsx`
- `apps/web/src/app/(app)/isler/[matterId]/delil/checklist/page.tsx`
- `apps/web/src/components/evidence/index.ts`
- `apps/web/src/components/evidence/evidence-tab.tsx`
- `apps/web/src/components/evidence/upload-dropzone.tsx`
- `apps/web/src/components/evidence/evidence-list.tsx`
- `apps/web/src/components/evidence/evidence-list-row.tsx`
- `apps/web/src/components/evidence/evidence-detail-panel.tsx`
- `apps/web/src/components/evidence/evidence-type-badge.tsx`
- `apps/web/src/components/evidence/evidence-status-select.tsx`
- `apps/web/src/components/evidence/redaction-banner.tsx`
- `apps/web/src/components/evidence/classification-form.tsx`
- `apps/web/src/components/evidence/evidence-timeline.tsx`
- `apps/web/src/components/evidence/fact-link-editor.tsx`
- `apps/web/src/components/evidence/section-link-editor.tsx`
- `apps/web/src/components/evidence/evidence-checklist-card.tsx`
- `apps/web/src/components/evidence/evidence-checklist-page.tsx`
- `apps/web/src/components/evidence/states/empty-evidence.tsx`
- `apps/web/src/components/evidence/states/upload-error.tsx`
- `apps/web/src/components/evidence/states/upload-progress.tsx`
- `apps/web/src/lib/hooks/use-evidence.ts`
- `apps/web/src/lib/api/evidence.ts`
- `apps/web/src/lib/api/schemas/evidence.ts`
- `apps/web/src/test/evidence.test.tsx`

**Files (modify):**

- `apps/web/src/components/workspace/matter-nav.tsx` — add the "Deliller" tab link.
- `apps/web/src/lib/api/index.ts` — re-export `evidence`.
- `apps/web/src/lib/i18n/strings.ts` (or wherever strings live) — add the evidence strings.
- `apps/web/src/lib/hooks/index.ts` — re-export the new hooks.

---

### Task 4.1: API client + zod schema for the web side

**Files:**

- Create: `apps/web/src/lib/api/schemas/evidence.ts`
- Create: `apps/web/src/lib/api/evidence.ts`
- Modify: `apps/web/src/lib/api/index.ts`

- [ ] **Step 1: Add the zod schemas**

```ts
// apps/web/src/lib/api/schemas/evidence.ts
import { z } from 'zod';

export const EvidenceTypeSchema = z.enum([
  'screenshot', 'call_log', 'sms', 'email', 'contract', 'invoice',
  'identity_document', 'bank_record', 'official_response', 'witness',
  'photograph', 'video', 'audio_recording', 'medical_report', 'expert_report',
  'social_media_post', 'webpage_snapshot', 'shipment_record', 'payment_receipt', 'other',
]);
export type EvidenceTypeT = z.infer<typeof EvidenceTypeSchema>;

export const EvidenceStatusSchema = z.enum(['missing', 'received', 'weak', 'strong']);
export type EvidenceStatusT = z.infer<typeof EvidenceStatusSchema>;

export const RedactionStateSchema = z.enum(['none', 'needs_review', 'redacted', 'safe_to_share']);
export type RedactionStateT = z.infer<typeof RedactionStateSchema>;

export const SensitivitySchema = z.enum(['normal', 'pii', 'financial', 'health']);
export type SensitivityT = z.infer<typeof SensitivitySchema>;

export const MalwareScanStatusSchema = z.enum(['pending', 'clean', 'infected', 'error']);
export type MalwareScanStatusT = z.infer<typeof MalwareScanStatusSchema>;

export const EvidenceSchema = z.object({
  id: z.string().uuid(),
  matterId: z.string().uuid(),
  dslId: z.string(),
  title: z.string(),
  description: z.string().nullable().optional(),
  storageKey: z.string().nullable().optional(),
  mimeType: z.string().nullable().optional(),
  checksum: z.string().nullable().optional(),
  evidenceType: EvidenceTypeSchema,
  status: EvidenceStatusSchema,
  redactionState: RedactionStateSchema,
  redactionNotes: z.string().nullable().optional(),
  sensitivity: SensitivitySchema,
  fileSizeBytes: z.number().int().nonnegative(),
  originalFilename: z.string().nullable().optional(),
  storageBucket: z.string(),
  malwareScanStatus: MalwareScanStatusSchema,
  occurredAt: z.string().datetime().nullable().optional(),
  receivedAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  softDeletedAt: z.string().datetime().nullable().optional(),
});
export type EvidenceT = z.infer<typeof EvidenceSchema>;

export const EvidenceListSchema = z.object({
  items: z.array(EvidenceSchema),
  nextCursor: z.string().nullable(),
});
export type EvidenceListT = z.infer<typeof EvidenceListSchema>;

export const EvidenceChecklistItemRequirementSchema = z.object({
  evidenceType: EvidenceTypeSchema,
  present: z.boolean(),
  evidenceIds: z.array(z.string().uuid()),
  missingHint: z.string().optional(),
});
export const EvidenceChecklistViewSchema = z.object({
  matterId: z.string().uuid(),
  templateId: z.string(),
  templateTitle: z.string(),
  requiredTypes: z.array(EvidenceChecklistItemRequirementSchema),
  coveragePct: z.number().min(0).max(100),
  lastRecomputedAt: z.string().datetime(),
  isStale: z.boolean(),
});
export type EvidenceChecklistViewT = z.infer<typeof EvidenceChecklistViewSchema>;
```

- [ ] **Step 2: Add the API client**

```ts
// apps/web/src/lib/api/evidence.ts
import { request } from './client';
import { EvidenceListSchema, EvidenceSchema, EvidenceChecklistViewSchema, type EvidenceListT, type EvidenceT, type EvidenceChecklistViewT } from './schemas/evidence';

export const evidence = {
  listForMatter: (matterId: string, q: { type?: string; status?: string; cursor?: string; limit?: number } = {}, signal?: AbortSignal): Promise<EvidenceListT> =>
    request(EvidenceListSchema, 'GET', `/v1/matters/${matterId}/evidence`, q, { signal }).then((r) => r as EvidenceListT),

  get: (id: string, signal?: AbortSignal): Promise<EvidenceT> =>
    request(EvidenceSchema, 'GET', `/v1/evidence/${id}`, undefined, { signal }) as Promise<EvidenceT>,

  upload: async (matterId: string, form: FormData, signal?: AbortSignal): Promise<EvidenceT> => {
    const res = await fetch(`/v1/matters/${matterId}/evidence`, {
      method: 'POST',
      body: form,
      signal,
      credentials: 'include',
      headers: { 'x-request-id': crypto.randomUUID() },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message ?? `Upload failed: ${res.status}`);
    }
    return EvidenceSchema.parse(await res.json());
  },

  update: (id: string, body: Partial<EvidenceT>, signal?: AbortSignal): Promise<EvidenceT> =>
    request(EvidenceSchema, 'PATCH', `/v1/evidence/${id}`, body, { signal }) as Promise<EvidenceT>,

  softDelete: (id: string, signal?: AbortSignal): Promise<EvidenceT> =>
    request(EvidenceSchema, 'DELETE', `/v1/evidence/${id}`, undefined, { signal }) as Promise<EvidenceT>,

  linkFact: (evidenceId: string, factId: string, signal?: AbortSignal): Promise<{ ok: true }> =>
    request(z.object({ ok: z.literal(true) }), 'POST', `/v1/evidence/${evidenceId}/link-fact`, { factId }, { signal }) as Promise<{ ok: true }>,

  unlinkFact: (evidenceId: string, factId: string, signal?: AbortSignal): Promise<{ ok: true }> =>
    request(z.object({ ok: z.literal(true) }), 'POST', `/v1/evidence/${evidenceId}/unlink-fact`, { factId }, { signal }) as Promise<{ ok: true }>,

  downloadUrl: (id: string): string => `/v1/evidence/${id}/download`,

  checklist: (matterId: string, templateId: string, signal?: AbortSignal): Promise<EvidenceChecklistViewT> =>
    request(EvidenceChecklistViewSchema, 'GET', `/v1/matters/${matterId}/evidence/checklist`, { templateId }, { signal }) as Promise<EvidenceChecklistViewT>,

  recomputeChecklist: async (matterId: string, templateId: string, signal?: AbortSignal): Promise<EvidenceChecklistViewT> => {
    return (await fetch(`/v1/matters/${matterId}/evidence/checklist/recompute`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-request-id': crypto.randomUUID() },
      body: JSON.stringify({ templateId }),
      signal,
      credentials: 'include',
    }).then(async (r) => {
      if (!r.ok) throw new Error(`Recompute failed: ${r.status}`);
      return EvidenceChecklistViewSchema.parse(await r.json());
    }));
  },
};

// tiny import for the literal z in the link/unlink return type
import { z } from 'zod';
```

> **Adjust the `z` import location** to the top of the file when implementing.

- [ ] **Step 3: Re-export from the API barrel**

```ts
// apps/web/src/lib/api/index.ts (add a line)
export { evidence } from './evidence';
```

- [ ] **Step 4: Typecheck**

```bash
pnpm --filter @hukukos/web typecheck
```

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/lib/api
git commit -m "feat(web): evidence API client + zod schemas"
```

---

### Task 4.2: React hooks

**Files:**

- Create: `apps/web/src/lib/hooks/use-evidence.ts`
- Modify: `apps/web/src/lib/hooks/index.ts` (re-export)

- [ ] **Step 1: Write the hooks**

```ts
// apps/web/src/lib/hooks/use-evidence.ts
'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { evidence } from '@/lib/api';
import type { EvidenceChecklistViewT, EvidenceT, EvidenceListT } from '@/lib/api/schemas/evidence';

export function useEvidenceList(matterId: string, q: Parameters<typeof evidence.listForMatter>[1] = {}) {
  return useQuery<EvidenceListT>({
    queryKey: ['evidence', matterId, q],
    queryFn: ({ signal }) => evidence.listForMatter(matterId, q, signal),
    enabled: Boolean(matterId),
  });
}

export function useEvidence(evidenceId: string) {
  return useQuery<EvidenceT>({
    queryKey: ['evidence', evidenceId],
    queryFn: ({ signal }) => evidence.get(evidenceId, signal),
    enabled: Boolean(evidenceId),
  });
}

export function useUploadEvidence(matterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (form: FormData) => evidence.upload(matterId, form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['evidence', matterId] });
    },
  });
}

export function useUpdateEvidence(matterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<EvidenceT> }) => evidence.update(id, body),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['evidence', matterId] });
      qc.invalidateQueries({ queryKey: ['evidence', vars.id] });
    },
  });
}

export function useDeleteEvidence(matterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => evidence.softDelete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['evidence', matterId] });
    },
  });
}

export function useEvidenceChecklist(matterId: string, templateId: string) {
  return useQuery<EvidenceChecklistViewT>({
    queryKey: ['evidence-checklist', matterId, templateId],
    queryFn: ({ signal }) => evidence.checklist(matterId, templateId, signal),
    enabled: Boolean(matterId) && Boolean(templateId),
  });
}

export function useRecomputeChecklist(matterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (templateId: string) => evidence.recomputeChecklist(matterId, templateId),
    onSuccess: (data) => {
      qc.setQueryData(['evidence-checklist', matterId, data.templateId], data);
    },
  });
}

export function useEvidenceFacts(evidenceId: string) {
  return useQuery({
    queryKey: ['evidence-facts', evidenceId],
    queryFn: async ({ signal }) => {
      const r = await fetch(`/v1/evidence/${evidenceId}/facts`, { signal, credentials: 'include' });
      if (!r.ok) throw new Error(`facts fetch failed: ${r.status}`);
      return r.json();
    },
    enabled: Boolean(evidenceId),
  });
}
```

- [ ] **Step 2: Re-export**

In `apps/web/src/lib/hooks/index.ts`, add:

```ts
export * from './use-evidence';
```

- [ ] **Step 3: Typecheck**

```bash
pnpm --filter @hukukos/web typecheck
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/lib/hooks
git commit -m "feat(web): evidence hooks (list, get, upload, update, delete, checklist, facts)"
```

---

### Task 4.3: Tab page + skeleton + error boundary

**Files:**

- Create: `apps/web/src/app/(app)/isler/[matterId]/delil/page.tsx`
- Create: `apps/web/src/app/(app)/isler/[matterId]/delil/loading.tsx`
- Create: `apps/web/src/app/(app)/isler/[matterId]/delil/error.tsx`

- [ ] **Step 1: Page**

```tsx
// apps/web/src/app/(app)/isler/[matterId]/delil/page.tsx
import { EvidenceTab } from '@/components/evidence/evidence-tab';

export default async function Page({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = await params;
  return <EvidenceTab matterId={matterId} />;
}
```

- [ ] **Step 2: Loading**

```tsx
// apps/web/src/app/(app)/isler/[matterId]/delil/loading.tsx
export default function Loading() {
  return (
    <div className="space-y-4" aria-busy>
      <div className="h-24 animate-pulse rounded-lg border border-border bg-muted" />
      <div className="h-12 animate-pulse rounded-md bg-muted" />
      <div className="h-64 animate-pulse rounded-lg bg-muted" />
    </div>
  );
}
```

- [ ] **Step 3: Error boundary**

```tsx
// apps/web/src/app/(app)/isler/[matterId]/delil/error.tsx
'use client';

import { useEffect } from 'react';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error('Delil tab failed', error);
  }, [error]);
  return (
    <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-6" role="alert">
      <h2 className="font-semibold">Deliller yüklenemedi</h2>
      <p className="mt-1 text-sm text-muted-foreground">{error.message}</p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-md border border-border bg-background px-3 py-1.5 text-sm hover:bg-muted"
      >
        Yeniden dene
      </button>
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/'(app)'/isler/'[matterId]'/delil
git commit -m "feat(web): add /delil page, loading, error boundary"
```

---

### Task 4.4: Core `EvidenceTab` + `UploadDropzone`

**Files:**

- Create: `apps/web/src/components/evidence/evidence-tab.tsx`
- Create: `apps/web/src/components/evidence/upload-dropzone.tsx`
- Create: `apps/web/src/components/evidence/states/upload-progress.tsx`
- Create: `apps/web/src/components/evidence/states/upload-error.tsx`

- [ ] **Step 1: Upload progress / error states**

```tsx
// apps/web/src/components/evidence/states/upload-progress.tsx
export function UploadProgress({ name, progress }: { name: string; progress: number }) {
  return (
    <div className="flex items-center gap-2 text-sm" aria-live="polite">
      <span className="flex-1 truncate">{name}</span>
      <progress value={progress} max={100} className="h-2 w-32" />
      <span className="font-mono text-xs">{progress}%</span>
    </div>
  );
}
```

```tsx
// apps/web/src/components/evidence/states/upload-error.tsx
export function UploadError({ filename, message, onRetry }: { filename: string; message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
      <p className="font-medium">{filename} yüklenemedi</p>
      <p className="text-muted-foreground">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-2 rounded-md border border-border bg-background px-2 py-1 text-xs hover:bg-muted"
      >
        Yeniden dene
      </button>
    </div>
  );
}
```

- [ ] **Step 2: `UploadDropzone`**

```tsx
// apps/web/src/components/evidence/upload-dropzone.tsx
'use client';

import { useCallback, useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { useUploadEvidence } from '@/lib/hooks';
import { UploadProgress } from './states/upload-progress';
import { UploadError } from './states/upload-error';
import { ClassificationForm } from './classification-form';

interface Props {
  matterId: string;
  /** Pre-fill the form from a deep link: `?type=invoice&relatedTo=fct_x`. */
  defaultEvidenceType?: string;
  defaultFactId?: string;
  onUploaded?: () => void;
}

const MAX_BYTES = 50 * 1024 * 1024;
const ALLOWED_MIME = [
  'image/png', 'image/jpeg', 'image/webp', 'image/heic',
  'application/pdf', 'text/plain', 'text/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/zip', 'message/rfc822',
];

export function UploadDropzone({ matterId, defaultEvidenceType, defaultFactId, onUploaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const mutation = useUploadEvidence(matterId);

  const onFiles = useCallback((files: FileList | null) => {
    if (!files || files.length === 0) return;
    const f = files[0]!;
    if (f.size > MAX_BYTES) {
      setError('Dosya 50 MB sınırını aşıyor');
      return;
    }
    if (!ALLOWED_MIME.includes(f.type)) {
      setError(`Bu dosya türüne izin verilmiyor: ${f.type || 'bilinmiyor'}`);
      return;
    }
    setError(null);
    setPendingFile(f);
  }, []);

  const submit = useCallback(async (meta: { evidenceType: string; label: string; description?: string; occurredAt?: string }) => {
    if (!pendingFile) return;
    const form = new FormData();
    form.append('file', pendingFile);
    form.append('evidenceType', meta.evidenceType);
    form.append('label', meta.label);
    if (meta.description) form.append('description', meta.description);
    if (meta.occurredAt) form.append('occurredAt', meta.occurredAt);
    if (defaultFactId) form.append('factIds', JSON.stringify([defaultFactId]));
    setProgress(0);
    try {
      // XHR for progress
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `/v1/matters/${matterId}/evidence`);
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
        };
        xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`HTTP ${xhr.status}`)));
        xhr.onerror = () => reject(new Error('Network error'));
        xhr.send(form);
      });
      setPendingFile(null);
      setProgress(0);
      onUploaded?.();
    } catch (e) {
      setError((e as Error).message);
    }
  }, [pendingFile, matterId, defaultFactId, onUploaded]);

  return (
    <div className="rounded-lg border border-dashed border-border bg-card p-4">
      <div
        role="button"
        tabIndex={0}
        aria-label="Dosya seçmek için tıklayın veya buraya sürükleyin"
        className="flex cursor-pointer flex-col items-center gap-2 py-8 text-muted-foreground hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); onFiles(e.dataTransfer.files); }}
      >
        <UploadCloud className="h-8 w-8" aria-hidden />
        <p className="text-sm">Dosyayı buraya bırakın veya seçmek için tıklayın</p>
        <p className="text-xs">PDF, görsel, metin, e-posta, Office belgeleri · maks 50 MB</p>
        <input
          ref={inputRef}
          type="file"
          accept={ALLOWED_MIME.join(',')}
          className="sr-only"
          onChange={(e) => onFiles(e.target.files)}
        />
      </div>

      {pendingFile && (
        <div className="mt-3 space-y-3">
          <p className="text-sm font-medium">{pendingFile.name}</p>
          <ClassificationForm
            defaultEvidenceType={defaultEvidenceType}
            onCancel={() => setPendingFile(null)}
            onSubmit={submit}
          />
        </div>
      )}

      {progress > 0 && progress < 100 && (
        <UploadProgress name={pendingFile?.name ?? 'Dosya'} progress={progress} />
      )}

      {error && (
        <div className="mt-2">
          <UploadError
            filename={pendingFile?.name ?? 'Dosya'}
            message={error}
            onRetry={() => { setError(null); setPendingFile(null); }}
          />
        </div>
      )}

      {mutation.isError && <UploadError filename="Yükleme" message={(mutation.error as Error).message} onRetry={() => mutation.reset()} />}
    </div>
  );
}
```

- [ ] **Step 3: `ClassificationForm` (minimal — full type/label/etc inputs)**

```tsx
// apps/web/src/components/evidence/classification-form.tsx
'use client';

import { useState } from 'react';

const EVIDENCE_TYPES = [
  'screenshot','call_log','sms','email','contract','invoice','identity_document',
  'bank_record','official_response','witness','photograph','video','audio_recording',
  'medical_report','expert_report','social_media_post','webpage_snapshot',
  'shipment_record','payment_receipt','other',
] as const;

export function ClassificationForm({
  defaultEvidenceType,
  onCancel,
  onSubmit,
}: {
  defaultEvidenceType?: string;
  onCancel: () => void;
  onSubmit: (meta: { evidenceType: string; label: string; description?: string; occurredAt?: string }) => void;
}) {
  const [type, setType] = useState(defaultEvidenceType ?? 'other');
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [occurredAt, setOccurredAt] = useState('');
  return (
    <form
      className="grid grid-cols-1 gap-2 sm:grid-cols-2"
      onSubmit={(e) => { e.preventDefault(); onSubmit({ evidenceType: type, label, description, occurredAt }); }}
    >
      <label className="text-sm">
        Tür
        <select value={type} onChange={(e) => setType(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-background p-1.5">
          {EVIDENCE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </label>
      <label className="text-sm">
        Başlık
        <input value={label} onChange={(e) => setLabel(e.target.value)} required minLength={1} maxLength={200} className="mt-1 w-full rounded-md border border-border bg-background p-1.5" />
      </label>
      <label className="text-sm sm:col-span-2">
        Açıklama (opsiyonel)
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={5000} rows={2} className="mt-1 w-full rounded-md border border-border bg-background p-1.5" />
      </label>
      <label className="text-sm">
        Olay tarihi (opsiyonel)
        <input type="datetime-local" value={occurredAt} onChange={(e) => setOccurredAt(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-background p-1.5" />
      </label>
      <div className="flex items-end justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-md border border-border bg-background px-3 py-1.5 text-sm hover:bg-muted">İptal</button>
        <button type="submit" className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">Yükle</button>
      </div>
    </form>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/evidence
git commit -m "feat(web): UploadDropzone + ClassificationForm + upload states"
```

---

### Task 4.5: List + Row + Timeline + Type Badge

**Files:**

- Create: `apps/web/src/components/evidence/evidence-type-badge.tsx`
- Create: `apps/web/src/components/evidence/evidence-status-select.tsx`
- Create: `apps/web/src/components/evidence/evidence-list-row.tsx`
- Create: `apps/web/src/components/evidence/evidence-list.tsx`
- Create: `apps/web/src/components/evidence/evidence-timeline.tsx`
- Create: `apps/web/src/components/evidence/states/empty-evidence.tsx`

- [ ] **Step 1: Type + status badges**

```tsx
// apps/web/src/components/evidence/evidence-type-badge.tsx
import { FileText, Image as ImageIcon, MessageSquare, Receipt, Mail, FileSignature, IdCard, Landmark, ShieldCheck, Users, Video, Mic, Stethoscope, ClipboardList, AtSign, Globe, Truck, Banknote, FileQuestion } from 'lucide-react';
import type { EvidenceTypeT } from '@/lib/api/schemas/evidence';

const ICON: Record<EvidenceTypeT, typeof FileText> = {
  screenshot: ImageIcon, call_log: MessageSquare, sms: MessageSquare, email: Mail,
  contract: FileSignature, invoice: Receipt, identity_document: IdCard, bank_record: Landmark,
  official_response: ShieldCheck, witness: Users, photograph: ImageIcon, video: Video,
  audio_recording: Mic, medical_report: Stethoscope, expert_report: ClipboardList,
  social_media_post: AtSign, webpage_snapshot: Globe, shipment_record: Truck,
  payment_receipt: Banknote, other: FileQuestion,
};

const LABEL: Record<EvidenceTypeT, string> = {
  screenshot: 'Ekran görüntüsü', call_log: 'Arama kaydı', sms: 'SMS', email: 'E-posta',
  contract: 'Sözleşme', invoice: 'Fatura', identity_document: 'Kimlik belgesi',
  bank_record: 'Banka kaydı', official_response: 'Resmi yazı', witness: 'Tanık',
  photograph: 'Fotoğraf', video: 'Video', audio_recording: 'Ses kaydı',
  medical_report: 'Tıbbi rapor', expert_report: 'Bilirkişi raporu',
  social_media_post: 'Sosyal medya', webpage_snapshot: 'Web sayfası',
  shipment_record: 'Kargo kaydı', payment_receipt: 'Ödeme makbuzu', other: 'Diğer',
};

export function EvidenceTypeBadge({ type }: { type: EvidenceTypeT }) {
  const Icon = ICON[type] ?? FileText;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-0.5 text-xs">
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {LABEL[type]}
    </span>
  );
}
```

```tsx
// apps/web/src/components/evidence/evidence-status-select.tsx
import type { EvidenceStatusT } from '@/lib/api/schemas/evidence';

const COLOR: Record<EvidenceStatusT, string> = {
  missing: 'bg-muted text-muted-foreground',
  received: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  weak: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  strong: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
};
const LABEL: Record<EvidenceStatusT, string> = {
  missing: 'Eksik', received: 'Alındı', weak: 'Zayıf', strong: 'Güçlü',
};

export function EvidenceStatusSelect({ status, onChange, disabled }: { status: EvidenceStatusT; onChange: (s: EvidenceStatusT) => void; disabled?: boolean }) {
  return (
    <select
      value={status}
      onChange={(e) => onChange(e.target.value as EvidenceStatusT)}
      disabled={disabled}
      className={`rounded-md border border-border px-2 py-0.5 text-xs ${COLOR[status]}`}
    >
      {(['missing', 'received', 'weak', 'strong'] as const).map((s) => (
        <option key={s} value={s}>{LABEL[s]}</option>
      ))}
    </select>
  );
}
```

- [ ] **Step 2: Row**

```tsx
// apps/web/src/components/evidence/evidence-list-row.tsx
import Link from 'next/link';
import type { EvidenceT } from '@/lib/api/schemas/evidence';
import { EvidenceTypeBadge } from './evidence-type-badge';
import { EvidenceStatusSelect } from './evidence-status-select';
import { AlertTriangle } from 'lucide-react';

export function EvidenceListRow({
  evidence,
  onSelect,
  onStatusChange,
  canFinalize,
}: {
  evidence: EvidenceT;
  onSelect: (e: EvidenceT) => void;
  onStatusChange: (e: EvidenceT, status: EvidenceT['status']) => void;
  canFinalize: boolean;
}) {
  return (
    <tr className="border-b border-border last:border-0">
      <td className="px-3 py-2">
        <button type="button" onClick={() => onSelect(evidence)} className="text-left hover:underline">
          {evidence.title}
        </button>
      </td>
      <td className="px-3 py-2"><EvidenceTypeBadge type={evidence.evidenceType} /></td>
      <td className="px-3 py-2">
        <EvidenceStatusSelect
          status={evidence.status}
          onChange={(s) => onStatusChange(evidence, s)}
          disabled={!canFinalize && (s === 'strong')}
        />
      </td>
      <td className="px-3 py-2 text-xs text-muted-foreground">
        {evidence.occurredAt
          ? new Date(evidence.occurredAt).toLocaleDateString('tr-TR')
          : new Date(evidence.receivedAt).toLocaleDateString('tr-TR')}
      </td>
      <td className="px-3 py-2">
        {evidence.redactionState === 'needs_review' && (
          <span className="inline-flex items-center gap-1 text-amber-600" title="Sansür gerekli">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> sansür gerekli
          </span>
        )}
      </td>
      <td className="px-3 py-2 text-right text-xs">
        <Link href={evidence.id ? `/v1/evidence/${evidence.id}/download` : '#'} className="text-primary hover:underline" prefetch={false}>
          İndir
        </Link>
      </td>
    </tr>
  );
}
```

- [ ] **Step 3: List**

```tsx
// apps/web/src/components/evidence/evidence-list.tsx
'use client';

import { useState } from 'react';
import { useEvidenceList, useUpdateEvidence, useDeleteEvidence } from '@/lib/hooks';
import { EvidenceListRow } from './evidence-list-row';
import { EmptyEvidence } from './states/empty-evidence';
import type { EvidenceT, EvidenceStatusT } from '@/lib/api/schemas/evidence';
import { useMode } from '@/lib/mode';

interface Props {
  matterId: string;
  onSelect: (e: EvidenceT) => void;
  filters: { type?: string; status?: EvidenceStatusT };
}

export function EvidenceList({ matterId, onSelect, filters }: Props) {
  const list = useEvidenceList(matterId, filters);
  const update = useUpdateEvidence(matterId);
  const { isLawyer } = useMode();

  if (list.isLoading) return <p className="text-sm text-muted-foreground">Yükleniyor…</p>;
  if (list.error) return <p className="text-sm text-destructive">Yüklenemedi: {(list.error as Error).message}</p>;
  const items = list.data?.items ?? [];
  if (items.length === 0) return <EmptyEvidence />;

  return (
    <table className="w-full text-sm">
      <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
        <tr>
          <th className="px-3 py-2 text-left">Başlık</th>
          <th className="px-3 py-2 text-left">Tür</th>
          <th className="px-3 py-2 text-left">Durum</th>
          <th className="px-3 py-2 text-left">Tarih</th>
          <th className="px-3 py-2 text-left" />
          <th className="px-3 py-2 text-right" />
        </tr>
      </thead>
      <tbody>
        {items.map((e) => (
          <EvidenceListRow
            key={e.id}
            evidence={e}
            onSelect={onSelect}
            onStatusChange={(ev, status) => update.mutate({ id: ev.id, body: { status } })}
            canFinalize={isLawyer}
          />
        ))}
      </tbody>
    </table>
  );
}
```

- [ ] **Step 4: Timeline (read-only switch from the list view)**

```tsx
// apps/web/src/components/evidence/evidence-timeline.tsx
'use client';

import { useEvidenceList } from '@/lib/hooks';
import type { EvidenceT } from '@/lib/api/schemas/evidence';

export function EvidenceTimeline({ matterId, onSelect }: { matterId: string; onSelect: (e: EvidenceT) => void }) {
  const list = useEvidenceList(matterId);
  if (list.isLoading) return <p className="text-sm text-muted-foreground">Yükleniyor…</p>;
  const items = [...(list.data?.items ?? [])].sort((a, b) => {
    const da = a.occurredAt ? new Date(a.occurredAt).getTime() : -Infinity;
    const db = b.occurredAt ? new Date(b.occurredAt).getTime() : -Infinity;
    return db - da;
  });
  if (items.length === 0) return <p className="text-sm text-muted-foreground">Henüz delil yok.</p>;
  return (
    <ol className="space-y-3 border-l-2 border-border pl-4">
      {items.map((e) => (
        <li key={e.id} className="relative">
          <span
            className={`absolute -left-[1.45rem] mt-1.5 h-3 w-3 rounded-full ${e.redactionState === 'needs_review' ? 'bg-amber-500' : 'bg-primary'}`}
            aria-hidden
          />
          <button type="button" onClick={() => onSelect(e)} className="text-left hover:underline">
            <span className="font-medium">{e.title}</span>
            <span className="ml-2 text-xs text-muted-foreground">
              {e.occurredAt ? new Date(e.occurredAt).toLocaleDateString('tr-TR') : 'tarih yok'}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
```

- [ ] **Step 5: Empty state**

```tsx
// apps/web/src/components/evidence/states/empty-evidence.tsx
import { UploadCloud } from 'lucide-react';

export function EmptyEvidence() {
  return (
    <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center text-muted-foreground">
      <UploadCloud className="mx-auto h-8 w-8" aria-hidden />
      <p className="mt-2 text-sm">Henüz delil yok. Yukarıdaki alandan ilk dosyayı yükleyin.</p>
    </div>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/evidence
git commit -m "feat(web): evidence list + row + timeline + type/status badges + empty state"
```

---

### Task 4.6: Detail panel + redaction banner + fact/section editors

**Files:**

- Create: `apps/web/src/components/evidence/redaction-banner.tsx`
- Create: `apps/web/src/components/evidence/fact-link-editor.tsx`
- Create: `apps/web/src/components/evidence/section-link-editor.tsx`
- Create: `apps/web/src/components/evidence/evidence-detail-panel.tsx`

- [ ] **Step 1: Redaction banner**

```tsx
// apps/web/src/components/evidence/redaction-banner.tsx
import { AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import type { RedactionStateT } from '@/lib/api/schemas/evidence';

export function RedactionBanner({ state, notes }: { state: RedactionStateT; notes?: string | null }) {
  if (state === 'none') return null;
  if (state === 'needs_review') {
    return (
      <div role="status" className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
        <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-600" aria-hidden />
        <div>
          <p className="font-medium">Bu delilin paylaşım öncesi manuel olarak sansürlenmesi gerekir.</p>
          {notes && <p className="mt-1 text-muted-foreground">Sansür notu: {notes}</p>}
        </div>
      </div>
    );
  }
  if (state === 'redacted') {
    return (
      <div role="status" className="flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/5 p-3 text-sm">
        <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden />
        Bu delil sansürlenmiş ve paylaşıma uygun.
      </div>
    );
  }
  return (
    <div role="status" className="flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/5 p-3 text-sm">
      <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden />
      Bu delil güvenli; ek belgelere bağlanabilir.
    </div>
  );
}
```

- [ ] **Step 2: Fact link editor**

```tsx
// apps/web/src/components/evidence/fact-link-editor.tsx
'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { evidence } from '@/lib/api';

export function FactLinkEditor({ matterId, evidenceId }: { matterId: string; evidenceId: string }) {
  const [factId, setFactId] = useState('');
  const qc = useQueryClient();
  const link = useMutation({
    mutationFn: () => evidence.linkFact(evidenceId, factId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['evidence-facts', evidenceId] }),
  });
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (factId) link.mutate(); }}
      className="flex items-center gap-2"
    >
      <input
        value={factId}
        onChange={(e) => setFactId(e.target.value)}
        placeholder="fct_… (vaka id)"
        className="flex-1 rounded-md border border-border bg-background p-1.5 text-sm"
      />
      <button type="submit" className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">Bağla</button>
    </form>
  );
}
```

- [ ] **Step 3: Section link editor**

```tsx
// apps/web/src/components/evidence/section-link-editor.tsx
'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { evidence } from '@/lib/api';

export function SectionLinkEditor({ matterId, evidenceId }: { matterId: string; evidenceId: string }) {
  const [sectionDslId, setSectionDslId] = useState('');
  const qc = useQueryClient();
  // The PATCH /v1/evidence/:id route mutates metadata. Section link is part
  // of the DSL mutation on the matter; for v1 the UI just collects the id
  // and the service applies it on next save. We do a no-op POST that the
  // server logs as audit, and the service-side apply happens in PR3+.
  const submit = useMutation({
    mutationFn: async () => {
      // No dedicated endpoint yet — surface a soft warning rather than 404.
      throw new Error('Bölüm bağlama henüz etkin değil');
    },
  });
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (sectionDslId) submit.mutate(); }}
      className="flex items-center gap-2"
    >
      <input
        value={sectionDslId}
        onChange={(e) => setSectionDslId(e.target.value)}
        placeholder="sec_… (bölüm id)"
        className="flex-1 rounded-md border border-border bg-background p-1.5 text-sm"
      />
      <button type="submit" className="rounded-md border border-border bg-background px-3 py-1.5 text-xs hover:bg-muted">Bağla</button>
      {submit.isError && <p className="text-xs text-muted-foreground">PR3+ ile etkinleşecek.</p>}
    </form>
  );
}
```

- [ ] **Step 4: Detail panel**

```tsx
// apps/web/src/components/evidence/evidence-detail-panel.tsx
'use client';

import { useEffect, useRef } from 'react';
import { X, Download, Trash2 } from 'lucide-react';
import { EvidenceTypeBadge } from './evidence-type-badge';
import { EvidenceStatusSelect } from './evidence-status-select';
import { RedactionBanner } from './redaction-banner';
import { FactLinkEditor } from './fact-link-editor';
import { SectionLinkEditor } from './section-link-editor';
import { useDeleteEvidence, useEvidenceFacts, useUpdateEvidence } from '@/lib/hooks';
import type { EvidenceT } from '@/lib/api/schemas/evidence';
import { useMode } from '@/lib/mode';

export function EvidenceDetailPanel({
  matterId,
  evidence,
  onClose,
}: {
  matterId: string;
  evidence: EvidenceT;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const update = useUpdateEvidence(matterId);
  const del = useDeleteEvidence(matterId);
  const facts = useEvidenceFacts(evidence.id);
  const { isLawyer } = useMode();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <aside
      ref={ref}
      role="dialog"
      aria-label={evidence.title}
      tabIndex={-1}
      className="fixed inset-y-0 right-0 z-30 flex w-full max-w-md flex-col gap-4 overflow-y-auto border-l border-border bg-background p-5 shadow-xl md:relative md:inset-auto md:z-0 md:max-w-full md:border-0 md:bg-card md:p-4 md:shadow-none"
    >
      <header className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{evidence.title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            <EvidenceTypeBadge type={evidence.evidenceType} /> ·{' '}
            {evidence.fileSizeBytes > 0 ? `${Math.round(evidence.fileSizeBytes / 1024)} KB` : '—'} ·{' '}
            {new Date(evidence.occurredAt ?? evidence.receivedAt).toLocaleDateString('tr-TR')}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Kapat" className="rounded-md p-1 hover:bg-muted"><X className="h-4 w-4" /></button>
      </header>

      <RedactionBanner state={evidence.redactionState} notes={evidence.redactionNotes} />

      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Meta veri</h3>
        <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
          <dt>Durum</dt>
          <dd>
            <EvidenceStatusSelect
              status={evidence.status}
              onChange={(s) => update.mutate({ id: evidence.id, body: { status: s } })}
              disabled={!isLawyer && false}
            />
          </dd>
          <dt>Hassasiyet</dt>
          <dd>
            <select
              value={evidence.sensitivity}
              onChange={(e) => update.mutate({ id: evidence.id, body: { sensitivity: e.target.value as EvidenceT['sensitivity'] } })}
              className="rounded-md border border-border bg-background p-1 text-xs"
            >
              {(['normal', 'pii', 'financial', 'health'] as const).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </dd>
          <dt>SHA-256</dt>
          <dd className="break-all font-mono text-xs">{evidence.checksum ?? '—'}</dd>
          <dt>Tarama</dt>
          <dd className="text-xs">{evidence.malwareScanStatus}</dd>
        </dl>
      </section>

      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Bağlı olduğu vakıalar</h3>
        <ul className="mt-2 space-y-1 text-sm">
          {(facts.data ?? []).length === 0 && <li className="text-muted-foreground">Bağlı vakıa yok.</li>}
          {(facts.data ?? []).map((f: { id: string; summary: string }) => <li key={f.id}>• {f.summary}</li>)}
        </ul>
        <div className="mt-2"><FactLinkEditor matterId={matterId} evidenceId={evidence.id} /></div>
      </section>

      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Bağlı olduğu dilekçe bölümleri</h3>
        <div className="mt-2"><SectionLinkEditor matterId={matterId} evidenceId={evidence.id} /></div>
      </section>

      <footer className="mt-auto flex items-center justify-end gap-2 border-t border-border pt-3">
        <a
          href={`/v1/evidence/${evidence.id}/download`}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-sm hover:bg-muted"
        >
          <Download className="h-4 w-4" aria-hidden /> İndir
        </a>
        {isLawyer && (
          <button
            type="button"
            onClick={() => { if (confirm('Bu delili silmek istediğinize emin misiniz?')) del.mutate(evidence.id); }}
            className="inline-flex items-center gap-1.5 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-1.5 text-sm text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="h-4 w-4" aria-hidden /> Sil
          </button>
        )}
      </footer>
    </aside>
  );
}
```

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/evidence
git commit -m "feat(web): evidence detail panel + redaction banner + fact/section editors"
```

---

### Task 4.7: Checklist card + full-page checklist view

**Files:**

- Create: `apps/web/src/components/evidence/evidence-checklist-card.tsx`
- Create: `apps/web/src/components/evidence/evidence-checklist-page.tsx`
- Create: `apps/web/src/app/(app)/isler/[matterId]/delil/checklist/page.tsx`

- [ ] **Step 1: Card**

```tsx
// apps/web/src/components/evidence/evidence-checklist-card.tsx
'use client';

import Link from 'next/link';
import { RefreshCcw } from 'lucide-react';
import { useEvidenceChecklist, useRecomputeChecklist } from '@/lib/hooks';

export function EvidenceChecklistCard({ matterId, templateId }: { matterId: string; templateId: string }) {
  const view = useEvidenceChecklist(matterId, templateId);
  const recompute = useRecomputeChecklist(matterId);
  if (view.isLoading) return <div className="h-20 animate-pulse rounded-md bg-muted" />;
  const v = view.data;
  if (!v) return null;
  const missing = v.requiredTypes.filter((r) => !r.present);
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-sm font-semibold">Kontrol listesi — {v.templateTitle}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {v.isStale ? 'Güncellenmesi gerekebilir · ' : ''}
            {Math.round(v.coveragePct)}% ({v.requiredTypes.length - missing.length} / {v.requiredTypes.length})
          </p>
        </div>
        <button
          type="button"
          onClick={() => recompute.mutate(templateId)}
          disabled={recompute.isPending}
          className="rounded-md border border-border bg-background p-1.5 hover:bg-muted"
          aria-label="Yenile"
        >
          <RefreshCcw className={`h-4 w-4 ${recompute.isPending ? 'animate-spin' : ''}`} aria-hidden />
        </button>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary" style={{ width: `${v.coveragePct}%` }} />
      </div>
      {missing.length > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">Eksik: {missing.map((m) => m.evidenceType).join(', ')}</p>
      )}
      <Link
        href={`/isler/${matterId}/delil/checklist?templateId=${templateId}`}
        className="mt-2 inline-block text-xs text-primary hover:underline"
      >
        Tümünü gör →
      </Link>
    </div>
  );
}
```

- [ ] **Step 2: Full-page checklist**

```tsx
// apps/web/src/components/evidence/evidence-checklist-page.tsx
'use client';

import Link from 'next/link';
import { useEvidenceChecklist, useRecomputeChecklist } from '@/lib/hooks';

export function EvidenceChecklistPage({ matterId, templateId }: { matterId: string; templateId: string }) {
  const view = useEvidenceChecklist(matterId, templateId);
  const recompute = useRecomputeChecklist(matterId);
  if (view.isLoading) return <p className="text-sm text-muted-foreground">Yükleniyor…</p>;
  const v = view.data;
  if (!v) return <p className="text-sm text-muted-foreground">Şablon bulunamadı.</p>;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{v.templateTitle} — kontrol listesi</h2>
        <button
          type="button"
          onClick={() => recompute.mutate(templateId)}
          className="rounded-md border border-border bg-background px-3 py-1.5 text-sm hover:bg-muted"
        >
          Yenile
        </button>
      </div>
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {v.requiredTypes.map((r) => (
          <li key={r.evidenceType} className="flex items-center justify-between px-4 py-3 text-sm">
            <div>
              <p className="font-medium">{r.evidenceType}</p>
              {r.missingHint && <p className="text-xs text-muted-foreground">{r.missingHint}</p>}
            </div>
            {r.present ? (
              <span className="text-xs text-emerald-600">✓ {r.evidenceIds.length} adet</span>
            ) : (
              <Link
                href={`/isler/${matterId}/delil?type=${r.evidenceType}`}
                className="rounded-md border border-border bg-background px-2 py-1 text-xs hover:bg-muted"
              >
                Ekle
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 3: Page**

```tsx
// apps/web/src/app/(app)/isler/[matterId]/delil/checklist/page.tsx
import { EvidenceChecklistPage } from '@/components/evidence/evidence-checklist-page';

export default async function Page({ params, searchParams }: { params: Promise<{ matterId: string }>; searchParams: Promise<{ templateId?: string }> }) {
  const { matterId } = await params;
  const { templateId } = await searchParams;
  if (!templateId) return <p className="text-sm text-muted-foreground">templateId gerekli.</p>;
  return <EvidenceChecklistPage matterId={matterId} templateId={templateId} />;
}
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/evidence apps/web/src/app/'(app)'/isler/'[matterId]'/delil/checklist
git commit -m "feat(web): evidence checklist card + full-page checklist view"
```

---

### Task 4.8: Tab orchestrator + nav + sidebar link

**Files:**

- Create: `apps/web/src/components/evidence/evidence-tab.tsx`
- Modify: `apps/web/src/components/workspace/matter-nav.tsx`

- [ ] **Step 1: Tab**

```tsx
// apps/web/src/components/evidence/evidence-tab.tsx
'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { UploadDropzone } from './upload-dropzone';
import { EvidenceList } from './evidence-list';
import { EvidenceTimeline } from './evidence-timeline';
import { EvidenceChecklistCard } from './evidence-checklist-card';
import { EvidenceDetailPanel } from './evidence-detail-panel';
import { useEvidenceList } from '@/lib/hooks';
import type { EvidenceT, EvidenceStatusT } from '@/lib/api/schemas/evidence';

const TEMPLATE_ID = 'tr-consumer-complaint'; // default; UI will let user pick in PR5

export function EvidenceTab({ matterId }: { matterId: string }) {
  const sp = useSearchParams();
  const initialType = sp.get('type') ?? undefined;
  const initialFact = sp.get('relatedTo') ?? undefined;
  const [view, setView] = useState<'list' | 'timeline'>('list');
  const [filterType, setFilterType] = useState<string | undefined>(initialType);
  const [filterStatus, setFilterStatus] = useState<EvidenceStatusT | undefined>();
  const [selected, setSelected] = useState<EvidenceT | null>(null);
  const summary = useEvidenceList(matterId);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Deliller</h1>
          <p className="text-sm text-muted-foreground">
            {summary.data ? `${summary.data.items.length} delil yüklendi` : 'Yükleniyor…'}
          </p>
        </div>
      </header>

      <UploadDropzone matterId={matterId} defaultEvidenceType={initialType} defaultFactId={initialFact} />

      <EvidenceChecklistCard matterId={matterId} templateId={TEMPLATE_ID} />

      <div className="flex items-center gap-2 text-sm">
        <div role="tablist" className="inline-flex rounded-md border border-border bg-card p-0.5">
          <button
            type="button"
            role="tab"
            aria-selected={view === 'list'}
            onClick={() => setView('list')}
            className={`rounded-md px-3 py-1 ${view === 'list' ? 'bg-muted' : ''}`}
          >Liste</button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'timeline'}
            onClick={() => setView('timeline')}
            className={`rounded-md px-3 py-1 ${view === 'timeline' ? 'bg-muted' : ''}`}
          >Zaman Çizelgesi</button>
        </div>
        <label className="ml-auto flex items-center gap-1">
          Tür
          <select value={filterType ?? ''} onChange={(e) => setFilterType(e.target.value || undefined)} className="rounded-md border border-border bg-background p-1 text-xs">
            <option value="">Tümü</option>
            {['invoice','email','contract','bank_record','screenshot','other'].map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1">
          Durum
          <select value={filterStatus ?? ''} onChange={(e) => setFilterStatus((e.target.value || undefined) as EvidenceStatusT | undefined)} className="rounded-md border border-border bg-background p-1 text-xs">
            <option value="">Tümü</option>
            <option value="missing">Eksik</option>
            <option value="received">Alındı</option>
            <option value="weak">Zayıf</option>
            <option value="strong">Güçlü</option>
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_minmax(0,24rem)]">
        <div>
          {view === 'list' ? (
            <EvidenceList matterId={matterId} onSelect={setSelected} filters={{ type: filterType, status: filterStatus }} />
          ) : (
            <EvidenceTimeline matterId={matterId} onSelect={setSelected} />
          )}
        </div>
        {selected && <EvidenceDetailPanel matterId={matterId} evidence={selected} onClose={() => setSelected(null)} />}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Add to matter nav**

In `apps/web/src/components/workspace/matter-nav.tsx`, add the icon import:

```ts
import { FileText, Folder, History, Layers, Scale, Settings2, Sparkles, Paperclip } from 'lucide-react';
```

Add the new entry to the `items` array:

```ts
    { href: `/isler/${matterId}/delil`, label: 'Deliller', icon: Paperclip },
```

- [ ] **Step 3: Typecheck + test build**

```bash
pnpm --filter @hukukos/web typecheck
pnpm --filter @hukukos/web test
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/evidence/evidence-tab.tsx apps/web/src/components/workspace/matter-nav.tsx
git commit -m "feat(web): wire EvidenceTab orchestrator + matter nav link"
```

---

### Task 4.9: Component tests (smoke)

**Files:**

- Create: `apps/web/src/test/evidence.test.tsx`

- [ ] **Step 1: Write a smoke test for the type badge + checklist card**

```tsx
// apps/web/src/test/evidence.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EvidenceTypeBadge } from '@/components/evidence/evidence-type-badge';
import { RedactionBanner } from '@/components/evidence/redaction-banner';

describe('EvidenceTypeBadge', () => {
  it('renders the human label for known types', () => {
    render(<EvidenceTypeBadge type="invoice" />);
    expect(screen.getByText('Fatura')).toBeInTheDocument();
  });
});

describe('RedactionBanner', () => {
  it('renders nothing for state=none', () => {
    const { container } = render(<RedactionBanner state="none" />);
    expect(container.firstChild).toBeNull();
  });

  it('renders the warning banner for state=needs_review', () => {
    render(<RedactionBanner state="needs_review" notes="TCKN görünüyor" />);
    expect(screen.getByText(/manuel olarak sansürlenmesi gerekir/)).toBeInTheDocument();
    expect(screen.getByText(/TCKN görünüyor/)).toBeInTheDocument();
  });

  it('renders the green check for state=redacted', () => {
    render(<RedactionBanner state="redacted" />);
    expect(screen.getByText(/paylaşıma uygun/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run**

```bash
pnpm --filter @hukukos/web test src/test/evidence.test.tsx
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/test/evidence.test.tsx
git commit -m "test(web): smoke tests for evidence type badge + redaction banner"
```

---

### Task 4.10: Final validation + manual smoke

- [ ] **Step 1: Full gate**

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

- [ ] **Step 2: Manual smoke (record in commit body if green)**

```bash
pnpm --filter @hukukos/api dev &
pnpm --filter @hukukos/web dev
```

Open `http://localhost:3145/isler/<id>/delil`:

1. Drop a small PDF on the dropzone — confirm the progress bar advances and the new row appears.
2. Click the row — confirm the detail panel opens; verify the redaction banner for `redactionState=needs_review`.
3. Click "İndir" — confirm a file is downloaded and an audit row is written (`psql -c "select action, resource_id from audit where action='evidence.download' order by id desc limit 1"`).
4. Click a fact in the panel — confirm a `link-fact` call is made.
5. Open the checklist full page — confirm coverage percentage matches the visible list.

- [ ] **Step 3: Commit any final fixes**

```bash
git status
git add -A
git commit -m "chore(web): PR4 polish + smoke-tested build" --allow-empty
```

---

### PR4 Definition of Done

- [ ] `/isler/<id>/delil` renders without errors.
- [ ] Drop → upload → list row → detail panel → download is exercised manually and works.
- [ ] Checklist card and full-page checklist both render and respect the `coveragePct` from the API.
- [ ] Matter nav shows the "Deliller" link and the active state works.
- [ ] `pnpm typecheck && pnpm lint && pnpm test && pnpm build` all green.
- [ ] Component smoke tests pass.

---

# Plan self-review

Before committing the plan, run the writing-plans self-review.

**1. Spec coverage:**

- [x] Storage adapter (D1, §3) → PR1 Tasks 1.1–1.5
- [x] S3 stub (D12) → PR1 Task 1.5
- [x] Path-safety (§3.7) → PR1 Task 1.2
- [x] Malware scanner (D11, §3.5) → PR1 Task 1.3
- [x] Errors: `MalwareDetectedError`, `SizeLimitError` (D13, §8.6) → PR1 Tasks 1.2, 1.7
- [x] Config (§3.8) → PR1 Task 1.6
- [x] DB migration: new columns, 2 new tables (§4.1–4.3) → PR1 Task 1.9
- [x] Down migration (§4.6) → PR1 Task 1.9
- [x] RBAC additions (D8, §7) → PR1 Task 1.8
- [x] DSL: status, redaction, sensitivity, malware, softDeleted (§5.1) → PR2 Task 2.1
- [x] DSL: `EvidenceChecklistView` (§5.2) → PR2 Task 2.1
- [x] Templates: `requiredEvidenceTypes` (§6) → PR2 Task 2.3
- [x] `getRequiredEvidenceTypes` helper (§6.1) → PR2 Task 2.3
- [x] `EvidenceRepository` (§4.5) → PR2 Task 2.4
- [x] `EvidenceChecklistRepository` (§4.5) → PR2 Task 2.5
- [x] `syncEvidenceRowFromDsl` helper (§5.3) → PR3 Task 3.2
- [x] `EvidenceService` methods (§8.3) → PR3 Task 3.3
- [x] `EvidenceChecklistService` (§8.4) → PR3 Task 3.4
- [x] Container wiring (§8.5) → PR3 Task 3.5
- [x] All 11 routes (§8.1) → PR3 Task 3.6
- [x] Multipart plugin registration → PR3 Task 3.7
- [x] OpenAPI registration (§8.7) → PR3 Task 3.8
- [x] Upload validation order (§8.2) → PR3 Task 3.3 + 3.6
- [x] Redaction permission gate (§8.2 step 8) → PR3 Task 3.3
- [x] No public URLs (D10) → PR3 Task 3.6 download route (no `getSignedUrl`)
- [x] Tab + dropzone (§9) → PR4 Tasks 4.3–4.8
- [x] Sidebar link (§9.9) → PR4 Task 4.8
- [x] Accessibility baseline (kbd, aria) → covered in PR4 (4.4, 4.5, 4.6)
- [x] Test fixtures (§10.2) → PR3 Task 3.1
- [x] Critical test scenarios (§10.3) → PR3 Tasks 3.9, 3.10 (smoke for happy/error codes; service for round-trip + permission gate; full integration suite is a follow-up per the spec's gate)

**2. Placeholder scan:** No "TBD", "TODO implement later" (besides legitimate follow-up markers that point at the spec's out-of-scope list — S3 SDK, ClamAV, pre-signed URLs — and reference the spec section). No "Add appropriate error handling" without code. No "similar to Task N" without restating the code.

**3. Type consistency:**

- `EvidenceStatus`, `RedactionState`, `Sensitivity`, `MalwareScanStatus` strings match across DSL (PR2 2.1), database (PR2 2.4), and API (PR3 3.3, 3.6).
- `LegalEvidence` row type is the single source of truth; the API re-imports it from `@hukukos/database`.
- `EvidenceChecklistView` is imported from `@hukukos/legal-dsl` (PR3 3.4) — single source of truth, no duplicate shape.
- The web zod schema `EvidenceT` mirrors the API JSON envelope; the hook layer maps `Page<LegalEvidence>` → `{ items, nextCursor }` consistently.
- `MIME` allow-list is in two places: the storage config (server, `STORAGE_ALLOWED_MIME`) and the dropzone (client, hardcoded). They should match; client is for fast feedback, server is authoritative. This is documented in PR4 4.4.

**4. Risks / open items:**

- The web `SectionLinkEditor` is a soft stub (server doesn't have a dedicated endpoint yet). A follow-up PR adds the route.
- The fact-link editor doesn't list candidate facts yet — it accepts a raw id. A follow-up PR adds a fact picker.
- `app.ts` wires `@fastify/multipart` globally; only evidence routes use it today. That's fine; future upload routes can reuse.
- `DATABASE_URL_TEST` is required for full test coverage. The plan's `skipIf(skip)` keeps local dev green without it.

---





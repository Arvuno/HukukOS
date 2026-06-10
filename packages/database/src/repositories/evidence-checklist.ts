/**
 * Evidence-checklist repository — skeleton.
 *
 * Full implementations land in PR2. PR1 keeps the constructor and
 * types in place so call sites can be wired and the symbol is
 * exported from the barrel.
 */

import type { Database } from '../client.js';
import { err, type Result } from '@hukukos/core';
import type { HukukOSError } from '@hukukos/core';

export class EvidenceChecklistRepository {
  constructor(private readonly db: Database) {}

  // Full implementations land in PR2. PR1 keeps the constructor and types in
  // place so call sites can be wired and the symbol is exported.
  async placeholder(): Promise<Result<null, HukukOSError>> {
    // Touch the field so the noUnusedLocals check passes for the skeleton.
    void this.db;
    return err(new Error('not implemented') as HukukOSError);
  }
}

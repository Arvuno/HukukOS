export { TR_CONSTITUTION_ARTICLE_1 } from './tr-constitution-article-1.js';
export { TBK_ARTICLE_27 } from './tbk-article-27.js';
export { KVKK_ARTICLE_4 } from './kvkk-article-4.js';

import { TR_CONSTITUTION_ARTICLE_1 } from './tr-constitution-article-1.js';
import { TBK_ARTICLE_27 } from './tbk-article-27.js';
import { KVKK_ARTICLE_4 } from './kvkk-article-4.js';

export interface FixtureDocument {
  readonly externalId: string;
  readonly title: string;
  readonly body: string;
  readonly publishedAt?: string;
  readonly url?: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

/** All bundled fixtures in stable order. */
export const ALL_FIXTURES: readonly FixtureDocument[] = [
  TR_CONSTITUTION_ARTICLE_1,
  TBK_ARTICLE_27,
  KVKK_ARTICLE_4,
];

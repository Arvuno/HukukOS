import { TemplateSchema, type Template } from './types.js';

import cimerComplaintRaw from './registry/built-in/tr-cimer-complaint/v1.0.0.json';
import kvkkApplicationRaw from './registry/built-in/tr-kvkk-application/v1.0.0.json';
import tradeMinistryComplaintRaw from './registry/built-in/tr-trade-ministry-complaint/v1.0.0.json';
import consumerArbitrationApplicationRaw from './registry/built-in/tr-consumer-arbitration-application/v1.0.0.json';
import bankInternalComplaintRaw from './registry/built-in/tr-bank-internal-complaint/v1.0.0.json';
import ceaseAndDesistNoticeRaw from './registry/built-in/tr-cease-and-desist-notice/v1.0.0.json';
import prosecutorComplaintDraftRaw from './registry/built-in/tr-prosecutor-complaint-draft/v1.0.0.json';
import administrativeObjectionRaw from './registry/built-in/tr-administrative-objection/v1.0.0.json';
import genericPetitionRaw from './registry/built-in/tr-generic-petition/v1.0.0.json';

/**
 * Bundled built-in templates.
 *
 * The JSONs live under `./registry/built-in/<id>/<version>.json`. We import
 * each one statically and run each through `TemplateSchema.parse` so that
 * default-valued fields (e.g. `optional_fields`, `required_fields`) are
 * populated and `tone` is normalized. The static form is bulletproof
 * under `tsc --noEmit` (no Vite glob required) and ships each JSON inline
 * in the published `.js` (because `resolveJsonModule` is on in the base
 * tsconfig).
 */
export const builtInTemplates: Template[] = [
  TemplateSchema.parse(cimerComplaintRaw),
  TemplateSchema.parse(kvkkApplicationRaw),
  TemplateSchema.parse(tradeMinistryComplaintRaw),
  TemplateSchema.parse(consumerArbitrationApplicationRaw),
  TemplateSchema.parse(bankInternalComplaintRaw),
  TemplateSchema.parse(ceaseAndDesistNoticeRaw),
  TemplateSchema.parse(prosecutorComplaintDraftRaw),
  TemplateSchema.parse(administrativeObjectionRaw),
  TemplateSchema.parse(genericPetitionRaw),
];

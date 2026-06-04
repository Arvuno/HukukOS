/**
 * Jurisdictions supported by the Legal DSL.
 *
 * The DSL itself is jurisdiction-agnostic. Each entity carries an optional
 * `jurisdiction` so adapters can specialise for a single legal system while
 * the core types remain reusable.
 */
import { z } from 'zod';

/** ISO 3166-1 alpha-2 country codes for the legal systems we support. */
export const KNOWN_JURISDICTIONS = ['TR', 'EU', 'INTL'] as const;

export type KnownJurisdiction = (typeof KNOWN_JURISDICTIONS)[number];

export const JurisdictionCodeSchema = z.enum(KNOWN_JURISDICTIONS);
export type JurisdictionCode = z.infer<typeof JurisdictionCodeSchema>;

/** Default jurisdiction for first-release HukukOS. */
export const DEFAULT_JURISDICTION: JurisdictionCode = 'TR';

/**
 * Languages used in citizen input and generated documents. ISO 639-1.
 * Extensible — adapters may layer additional codes via the same schema.
 */
export const KNOWN_LANGUAGES = ['tr', 'en', 'ku', 'ar', 'de'] as const;
export type KnownLanguage = (typeof KNOWN_LANGUAGES)[number];

export const LanguageCodeSchema = z.enum(KNOWN_LANGUAGES);
export type LanguageCode = z.infer<typeof LanguageCodeSchema>;

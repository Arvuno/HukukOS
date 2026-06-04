import type { Tone } from './types.js';

export interface ToneVocabulary {
  opening: string;
  closing: string;
  request_phrase: string;
  /** Phrase used in the safety banner to remind the reader of the tone. */
  banner_suffix: string;
}

const CITIZEN_FRIENDLY: ToneVocabulary = {
  opening: 'Sayın ilgili,',
  closing: 'Saygılarımla,',
  request_phrase: 'Yazımı ekte bilgilerinize sunarım.',
  banner_suffix: 'Bu taslak vatandaş dilinde hazırlanmıştır.',
};

const LAWYER_PROFESSIONAL: ToneVocabulary = {
  opening: 'Sayın İlgili Makama,',
  closing: 'Saygılarımızla,',
  request_phrase: 'Gereğini saygılarımızla arz ederiz.',
  banner_suffix: 'Bu taslak hukuki dilde hazırlanmış olup avukat incelemesi gerektirir.',
};

const VOCAB: Record<Tone, ToneVocabulary> = {
  citizen_friendly: CITIZEN_FRIENDLY,
  lawyer_professional: LAWYER_PROFESSIONAL,
};

export function getToneVocabulary(tone: Tone): ToneVocabulary {
  return VOCAB[tone];
}

/**
 * Substitute `{{opening}}`, `{{closing}}`, `{{request_phrase}}` placeholders
 * in a text snippet with the vocabulary for the given tone. Unknown
 * placeholders are left untouched.
 */
export function applyTone(text: string, tone: Tone): string {
  const v = VOCAB[tone];
  return text
    .replace(/\{\{opening\}\}/g, v.opening)
    .replace(/\{\{closing\}\}/g, v.closing)
    .replace(/\{\{request_phrase\}\}/g, v.request_phrase);
}

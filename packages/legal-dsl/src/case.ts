import { z } from 'zod';

export const CourtSchema = z.enum([
  'yargitay',
  'danistay',
  'aym', // Anayasa Mahkemesi
  'aihm', // Avrupa İnsan Hakları Mahkemesi
  'ilkderece',
  'bolgeadliye',
]);
export type Court = z.infer<typeof CourtSchema>;

export const CaseDecisionSchema = z.object({
  court: CourtSchema,
  chamber: z.string().optional(), // e.g. "Hukuk Genel Kurulu", "9. HD"
  number: z.string(), // esas + karar no
  date: z.string(), // ISO date
  title: z.string(),
  summary: z.string().optional(),
  url: z.string().url().optional(),
});
export type CaseDecision = z.infer<typeof CaseDecisionSchema>;

/** A user-described legal matter, before any case filing. */
export const UserMatterSchema = z.object({
  id: z.string(),
  title: z.string().min(3),
  description: z.string().min(10),
  domain: z.enum(['is_hukuku', 'borclar_hukuku', 'aile_hukuku', 'ceza_hukuku', 'idare_hukuku', 'ticaret_hukuku', 'diger']),
  facts: z.array(z.string()).default([]),
  desiredOutcome: z.string().optional(),
});
export type UserMatter = z.infer<typeof UserMatterSchema>;

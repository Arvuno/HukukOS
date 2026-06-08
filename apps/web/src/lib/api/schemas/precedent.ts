import { z } from 'zod';

export const ComparedFactSchema = z.object({
  text: z.string(),
  source: z.enum(['matter', 'precedent']),
  overlapScore: z.number().min(0).max(1),
});
export type ComparedFactT = z.infer<typeof ComparedFactSchema>;

export const AnalyzedPrecedentSchema = z.object({
  id: z.string(),
  court: z.string(),
  chamber: z.string().nullable().optional(),
  decisionNumber: z.string(),
  caseNumber: z.string().nullable().optional(),
  decisionDate: z.string(),
  title: z.string(),
  topic: z.string(),
  summary: z.string(),
  matchedFacts: z.array(ComparedFactSchema),
  differences: z.array(ComparedFactSchema),
  relevanceScore: z.number().min(0).max(1),
  relevanceBreakdown: z.object({
    relevance: z.number(),
    authority: z.number(),
    freshness: z.number(),
    overlap: z.number(),
  }),
  cautionFlags: z.array(z.string()),
  narrativeExplanation: z.string().max(500),
  sourceUrl: z.string().url().nullable().optional(),
});
export type AnalyzedPrecedentT = z.infer<typeof AnalyzedPrecedentSchema>;

export const PrecedentAnalysisSchema = z.object({
  precedents: z.array(AnalyzedPrecedentSchema),
  grouped: z.object({
    byChamber: z.record(z.string(), z.array(z.string())),
    byTopic: z.record(z.string(), z.array(z.string())),
  }),
  agentConfidence: z.number().min(0).max(1),
  caveats: z.array(z.string()),
});
export type PrecedentAnalysisT = z.infer<typeof PrecedentAnalysisSchema>;

export const ResearchMemoSectionSchema = z.object({
  title: z.string(),
  body: z.string(),
  citedPrecedentIds: z.array(z.string()),
});
export type ResearchMemoSectionT = z.infer<typeof ResearchMemoSectionSchema>;

export const ResearchMemoSchema = z.object({
  title: z.string(),
  sections: z.array(ResearchMemoSectionSchema).min(1).max(6),
  generatedAt: z.string(),
  agentConfidence: z.number().min(0).max(1),
});
export type ResearchMemoT = z.infer<typeof ResearchMemoSchema>;

export const MatterPrecedentRowSchema = z.object({
  matterId: z.string(),
  precedentId: z.string(),
  addedBy: z.string(),
  note: z.string().nullable().optional(),
  attachedAt: z.string(),
});
export type MatterPrecedentRowT = z.infer<typeof MatterPrecedentRowSchema>;

#!/usr/bin/env node
/**
 * Seed script — bootstraps a HukukOS demo tenant with one user, one
 * organization, one legal matter, a few legal sources, and a sample
 * generated document.
 *
 * Run with:
 *
 *   pnpm --filter @hukukos/database seed
 *
 * Or directly:
 *
 *   tsx packages/database/scripts/seed.ts
 *
 * The script is **idempotent**: it truncates the public tables and
 * re-inserts. NEVER run this in production.
 *
 * Required env: `DATABASE_URL`.
 */

import { sql } from 'drizzle-orm';
import { Pool } from 'pg';
import { createDatabase, closeDatabase } from '../src/client';
import { runMigrations } from '../src/migrate';
import {
  createLegalMatter,
  createGeneratedDocument,
  createLegalSource,
  createLegalSourceDocument,
  createSourceChunk,
  createPrecedent,
  recordAudit,
} from '../src/repositories';
import {
  users,
  organizations,
  organizationMembers,
  legalMatterEvents,
  legalFacts,
} from '../src/schema';

const SEED_DEMO_USER_EMAIL = 'demo@hukukos.local';
const SEED_DEMO_ORG_SLUG = 'demo-hukuk';

const DEMO_STRUCTURED_DSL = {
  id: 'mtr_seed0001',
  schemaVersion: '1.0',
  jurisdiction: 'TR',
  createdAt: '2026-06-01T10:00:00.000Z',
  updatedAt: '2026-06-01T10:30:00.000Z',
  title: 'Ödenmeyen maaş ve kıdem tazminatı (demo)',
  primaryDomain: 'labor_law',
  secondaryDomains: [],
  workflow: {
    type: 'employment_complaint',
    state: 'drafting',
    history: [
      {
        from: 'draft_intake',
        to: 'classified',
        at: '2026-06-01T10:05:00.000Z',
        actor: { kind: 'agent' },
      },
      {
        from: 'classified',
        to: 'drafting',
        at: '2026-06-01T10:20:00.000Z',
        actor: { kind: 'agent' },
      },
    ],
  },
  intake: {
    rawInput:
      'Şubat ve Mart 2026 maaşlarımı işveren ödemedi. Toplam yaklaşık 90.000 TL alacağım var. 1 Mayıs 2026 tarihinde haklı nedenle istifa ettim. Maaş alacağımın ve kıdem tazminatımın ödenmesini istiyorum.',
    normalizedSummary:
      'İşçi, ödenmemiş maaş ve kıdem tazminatı talebiyle demo başvurusu oluşturdu.',
    language: 'tr',
    channel: 'web',
    submitterKind: 'citizen',
    desiredOutcome: 'Maaş ve kıdem tazminatının tahsili.',
    workingTitle: 'Ödenmeyen maaş (demo)',
    submittedAt: '2026-06-01T10:00:00.000Z',
    containsPII: true,
    metadata: {},
  },
  parties: [
    {
      id: 'pty_seed0001',
      role: 'claimant',
      kind: 'natural_person',
      displayName: 'Demo Vatandaş',
      isSelf: true,
      jurisdiction: 'TR',
      identifiers: [],
      metadata: {},
    },
  ],
  facts: [
    {
      id: 'fct_seed0001',
      occurredAt: '2026-02-01T00:00:00.000Z',
      summary: 'Şubat 2026 maaşı ödenmedi',
      narrative: 'İşveren Şubat 2026 maaşını yatırmadı.',
      position: 1,
      metadata: {},
    },
    {
      id: 'fct_seed0002',
      occurredAt: '2026-03-01T00:00:00.000Z',
      summary: 'Mart 2026 maaşı ödenmedi',
      narrative: 'İşveren Mart 2026 maaşını yatırmadı.',
      position: 2,
      metadata: {},
    },
    {
      id: 'fct_seed0003',
      occurredAt: '2026-05-01T00:00:00.000Z',
      summary: 'Haklı nedenle istifa',
      narrative: 'Maaşların ödenmemesi nedeniyle 1 Mayıs 2026 tarihinde istifa edildi.',
      position: 3,
      metadata: {},
    },
  ],
  evidence: [],
  claims: [
    {
      id: 'clm_seed0001',
      kind: 'monetary',
      summary: 'Maaş alacağı',
      amount: 90000,
      currency: 'TRY',
      metadata: {},
    },
    {
      id: 'clm_seed0002',
      kind: 'monetary',
      summary: 'Kıdem tazminatı',
      amount: 120000,
      currency: 'TRY',
      metadata: {},
    },
  ],
  issues: [],
  routing: [],
  legalSources: [
    {
      id: 'src_seed0001',
      kind: 'statute',
      citation: '4857 sayılı İş Kanunu m. 32',
      title: 'Ücret ödeme yükümlülüğü',
      locator: 'Madde 32',
      metadata: {},
    },
    {
      id: 'src_seed0002',
      kind: 'statute',
      citation: '4857 sayılı İş Kanunu m. 120',
      title: 'Kıdem tazminatı',
      locator: 'Madde 120',
      metadata: {},
    },
  ],
  precedents: [],
  petitionSections: [
    {
      id: 'sec_seed0001',
      kind: 'introduction',
      title: 'Giriş',
      body: 'İşbu dilekçe ile ...',
      order: 1,
      metadata: {},
    },
  ],
  riskFlags: [],
  missingQuestions: [],
  outputs: [],
  tags: ['demo', 'labor_law'],
  metadata: { seeded: true },
};

const DEMO_DOCUMENT_BODY = {
  sections: [
    {
      kind: 'introduction',
      title: 'Giriş',
      body: 'İşbu dilekçe ile Şubat ve Mart 2026 maaş alacaklarım ile kıdem tazminatı alacağımın tarafıma ödenmesini saygıyla arz ve talep ederim.',
    },
    {
      kind: 'facts',
      title: 'Olaylar',
      body: 'İşveren Şubat ve Mart 2026 maaşlarımı yatırmamıştır. 1 Mayıs 2026 tarihinde haklı nedenle istifa ettim.',
    },
    {
      kind: 'law',
      title: 'Hukuki Sebepler',
      body: '4857 sayılı İş Kanunu m. 32 uyarınca ücretin işverence ödenmesi zorunludur. m. 120 uyarınca kıdem tazminatı hak doğmuştur.',
    },
    {
      kind: 'request',
      title: 'Talep Sonucu',
      body: 'Yukarıda arz ve izah edilen sebeplerle maaş ve kıdem tazminatı alacağımın yasal faiziyle birlikte tarafıma ödenmesine karar verilmesini saygıyla arz ve talep ederim.',
    },
  ],
};

async function main(): Promise<void> {
  const url = process.env['DATABASE_URL'];
  if (!url) {
    throw new Error('DATABASE_URL is required');
  }
  const pool = new Pool({ connectionString: url, max: 4 });
  const { db } = createDatabase({ url, max: 4 });

  console.log('Applying migrations…');
  const { applied } = await runMigrations(pool);
  if (applied.length === 0) {
    console.log('  (no pending migrations)');
  } else {
    for (const tag of applied) console.log(`  applied: ${tag}`);
  }

  console.log('Truncating public tables…');
  await db.execute(
    sql`TRUNCATE TABLE
        audit_logs, agent_steps, agent_runs, retrieval_results, retrieval_runs,
        document_versions, generated_documents,
        legal_evidence, legal_facts, legal_matter_events, legal_matters,
        legal_source_chunks, legal_source_documents, legal_sources, legal_precedents,
        organization_members, organizations,
        mcp_tokens, refresh_tokens, provider_credentials, users
        RESTART IDENTITY CASCADE`,
  );

  console.log('Seeding demo user…');
  const [demoUser] = await db
    .insert(users)
    .values({
      email: SEED_DEMO_USER_EMAIL,
      // argon2id of 'demo-password' — placeholder for dev only.
      passwordHash:
        '$argon2id$v=19$m=65536,t=3,p=4$ZHVtbXlzYWx0ZHVtbXlzYWx0$placeholderplaceholderplaceholderplaceholderplaceholderplaceholderplaceholderplaceholder',
      fullName: 'Demo User',
      role: 'lawyer',
      isActive: true,
    })
    .returning({ id: users.id });
  if (!demoUser) throw new Error('failed to insert demo user');

  console.log('Seeding demo organization…');
  const [demoOrg] = await db
    .insert(organizations)
    .values({
      slug: SEED_DEMO_ORG_SLUG,
      name: 'Demo Hukuk Bürosu',
      description: 'Yerel geliştirme için oluşturulmuş demo organizasyon.',
    })
    .returning({ id: organizations.id });
  if (!demoOrg) throw new Error('failed to insert demo org');

  await db.insert(organizationMembers).values({
    organizationId: demoOrg.id,
    userId: demoUser.id,
    role: 'owner',
    acceptedAt: new Date(),
  });

  console.log('Seeding legal sources catalog…');
  const mevzuatRes = await createLegalSource(db, {
    code: 'tr-mevzuat-is-kanunu',
    name: '4857 sayılı İş Kanunu',
    sourceType: 'statute',
    authority: 'TBMM',
    canonicalUrl: 'https://www.mevzuat.gov.tr/mevzuat?MevzuatNo=4857',
    description: 'Türkiye İş Kanunu.',
  });
  if (!mevzuatRes.ok) throw mevzuatRes.error;
  const kvkkRes = await createLegalSource(db, {
    code: 'tr-mevzuat-kvkk',
    name: '6698 sayılı Kişisel Verilerin Korunması Kanunu',
    sourceType: 'statute',
    authority: 'TBMM',
    canonicalUrl: 'https://www.mevzuat.gov.tr/mevzuat?MevzuatNo=6698',
    description: 'KVKK.',
  });
  if (!kvkkRes.ok) throw kvkkRes.error;

  console.log('Seeding source documents and chunks…');
  const docRes = await createLegalSourceDocument(db, {
    sourceId: mevzuatRes.value.id,
    sourceType: 'statute',
    title: '4857 sayılı İş Kanunu — tam metin',
    canonicalUrl: 'https://www.mevzuat.gov.tr/mevzuat?MevzuatNo=4857',
    officialIdentifier: '4857',
    publishedAt: new Date('2003-06-10T00:00:00Z'),
    effectiveFrom: new Date('2003-06-10T00:00:00Z'),
    checksum: 'a'.repeat(64),
    rawText: '…',
    normalizedText: 'Madde 32 — İşveren, işçiye ücretini ödemekle yükümlüdür. …',
  });
  if (!docRes.ok) throw docRes.error;
  await createSourceChunk(db, {
    documentId: docRes.value.id,
    chunkIndex: 0,
    chunkText: 'İşveren, işçiye ücretini ödemekle yükümlüdür.',
    headingPath: ['Bölüm 2', 'Madde 32'],
    articleNumber: '32',
  });

  console.log('Seeding a precedent…');
  await createPrecedent(db, {
    court: 'Yargıtay 9. Hukuk Dairesi',
    decisionNumber: '2024/5512 E., 2024/9988 K.',
    decisionDate: new Date('2024-09-12T00:00:00Z'),
    caseNumber: '2024/5512',
    title: 'Maaş ödenmemesi nedeniyle haklı nedenle fesih ve kıdem tazminatı',
    summary: 'Maaşın süresi geçtikten sonra ödenmemesi haklı fesih sebebidir.',
    fullText: '…',
    canonicalUrl: 'https://karararama.yargitay.gov.tr/',
  });

  console.log('Seeding demo legal matter…');
  const matterRes = await createLegalMatter(db, {
    title: 'Ödenmeyen maaş ve kıdem tazminatı (demo)',
    jurisdiction: 'TR',
    domain: 'labor_law',
    workflowType: 'employment_complaint',
    status: 'drafting',
    structuredDslJson: DEMO_STRUCTURED_DSL,
    dslSchemaVersion: '1.0',
    createdBy: demoUser.id,
    organizationId: demoOrg.id,
  });
  if (!matterRes.ok) throw matterRes.error;
  const matterId = matterRes.value.id;

  console.log('Recording matter events and facts…');
  await db.insert(legalMatterEvents).values([
    {
      matterId,
      eventType: 'created',
      actorUserId: demoUser.id,
      payload: { source: 'seed' },
    },
    {
      matterId,
      eventType: 'classified',
      actorUserId: demoUser.id,
      payload: { domain: 'labor_law', workflowType: 'employment_complaint' },
    },
  ]);
  await db.insert(legalFacts).values([
    {
      matterId,
      dslId: 'fct_seed0001',
      summary: 'Şubat 2026 maaşı ödenmedi',
      narrative: 'İşveren Şubat 2026 maaşını yatırmadı.',
      position: 1,
      occurredAt: new Date('2026-02-01T00:00:00Z'),
    },
    {
      matterId,
      dslId: 'fct_seed0002',
      summary: 'Mart 2026 maaşı ödenmedi',
      narrative: 'İşveren Mart 2026 maaşını yatırmadı.',
      position: 2,
      occurredAt: new Date('2026-03-01T00:00:00Z'),
    },
    {
      matterId,
      dslId: 'fct_seed0003',
      summary: 'Haklı nedenle istifa',
      narrative: 'Maaşların ödenmemesi nedeniyle 1 Mayıs 2026 tarihinde istifa edildi.',
      position: 3,
      occurredAt: new Date('2026-05-01T00:00:00Z'),
    },
  ]);

  console.log('Seeding sample generated document…');
  const docCreate = await createGeneratedDocument(db, {
    matterId,
    documentType: 'court_petition',
    title: 'İş Mahkemesi Dilekçesi (taslak)',
    bodyJson: DEMO_DOCUMENT_BODY,
    plainText: Object.values(DEMO_DOCUMENT_BODY.sections)
      .map((s) => `${s.title}\n\n${s.body}`)
      .join('\n\n'),
    generatedFromSourcesJson: [
      { sourceId: mevzuatRes.value.id, locator: 'Madde 32', quote: 'ücret ödeme yükümlülüğü' },
    ],
    createdBy: demoUser.id,
  });
  if (!docCreate.ok) throw docCreate.error;

  console.log('Recording audit log…');
  const auditRes = await recordAudit(db, {
    actorUserId: demoUser.id,
    actorOrganizationId: demoOrg.id,
    action: 'seed.bootstrap',
    resourceKind: 'organization',
    resourceId: demoOrg.id,
    details: { seed: true, matterId },
  });
  if (!auditRes.ok) throw auditRes.error;

  console.log('Seed complete.');
  console.log(`  user:    ${SEED_DEMO_USER_EMAIL}  (id=${demoUser.id})`);
  console.log(`  org:     ${SEED_DEMO_ORG_SLUG}     (id=${demoOrg.id})`);
  console.log(`  matter:  (id=${matterId})`);
  console.log(`  doc:     (id=${docCreate.value.id})`);

  await closeDatabase({ pool });
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});

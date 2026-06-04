import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  // Drizzle-kit only — uses `.ts` extensions because its CJS loader
  // cannot follow ESM `.js` extension imports. The runtime schema
  // is `./src/schema.ts` (which uses `.js`).
  schema: './src/schema-drizzle.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env['DATABASE_URL'] ?? 'postgresql://hukukos:hukukos_dev_password@localhost:5441/hukukos',
  },
  strict: true,
  verbose: true,
});

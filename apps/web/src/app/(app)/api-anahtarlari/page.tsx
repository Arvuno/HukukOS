import { McpTokensList } from './mcp-tokens-list';

export const metadata = { title: 'API Anahtarları' };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">MCP / API Anahtarları</h1>
        <p className="mt-1 font-sans text-sm text-muted-foreground">Harici ajanların HukukOS'a erişimi için.</p>
      </div>
      <McpTokensList />
    </div>
  );
}

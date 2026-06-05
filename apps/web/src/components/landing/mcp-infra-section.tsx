import { Code2, Cpu, Network } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export function MCPInfraSection() {
  return (
    <section id="mcp" className="container py-16">
      <h2 className="font-serif text-3xl font-semibold tracking-tight">MCP ve ajan altyapısı.</h2>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        HukukOS, harici ajanların (Claude, Claude Code vb.) aynı iş akışlarına ve
        kaynaklara güvenli şekilde erişmesi için Model Context Protocol (MCP) sunar.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <Cpu className="h-5 w-5" aria-hidden />
              <CardTitle>Araçlar</CardTitle>
            </div>
            <CardDescription>İş oluşturma, kaynak tarama, taslak getirme.</CardDescription>
          </CardHeader>
          <CardContent className="font-mono text-xs">
            <code>create_matter(input)</code><br />
            <code>retrieve(query)</code><br />
            <code>get_draft(id)</code>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <Network className="h-5 w-5" aria-hidden />
              <CardTitle>Kapsamlar</CardTitle>
            </div>
            <CardDescription>Her token için okuma / yazma kapsamı.</CardDescription>
          </CardHeader>
          <CardContent className="font-mono text-xs">
            <code>matters:read</code><br />
            <code>documents:read</code><br />
            <code>agent-runs:read</code>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <Code2 className="h-5 w-5" aria-hidden />
              <CardTitle>SDK</CardTitle>
            </div>
            <CardDescription>TypeScript ve Python istemcileri.</CardDescription>
          </CardHeader>
          <CardContent className="font-mono text-xs">
            <code>{`import { HukukOS } from '@hukukos/sdk'`}</code>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

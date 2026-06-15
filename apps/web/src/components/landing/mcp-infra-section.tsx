import { Code2, Cpu, Network } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export function MCPInfraSection() {
  return (
    <section id="mcp" className="container py-20">
      <div className="max-w-2xl">
        <h2 className="font-serif text-3xl font-semibold tracking-tight md:text-4xl">
          MCP ve ajan altyapısı.
        </h2>
        <p className="mt-3 text-muted-foreground">
          HukukOS, harici ajanların (Claude, Claude Code vb.) aynı iş akışlarına ve
          kaynaklara güvenli şekilde erişmesi için Model Context Protocol (MCP) sunar.
        </p>
      </div>
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        <Card className="transition-colors hover:border-primary/20">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/8 text-primary">
                <Cpu className="h-[18px] w-[18px]" aria-hidden />
              </div>
              <CardTitle className="text-base">Araçlar</CardTitle>
            </div>
            <CardDescription className="mt-2">İş oluşturma, kaynak tarama, taslak getirme.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 font-mono text-xs text-muted-foreground">
            <code className="block rounded bg-muted/60 px-2 py-1">create_matter(input)</code>
            <code className="block rounded bg-muted/60 px-2 py-1">retrieve(query)</code>
            <code className="block rounded bg-muted/60 px-2 py-1">get_draft(id)</code>
          </CardContent>
        </Card>
        <Card className="transition-colors hover:border-primary/20">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/8 text-primary">
                <Network className="h-[18px] w-[18px]" aria-hidden />
              </div>
              <CardTitle className="text-base">Kapsamlar</CardTitle>
            </div>
            <CardDescription className="mt-2">Her token için okuma / yazma kapsamı.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 font-mono text-xs text-muted-foreground">
            <code className="block rounded bg-muted/60 px-2 py-1">matters:read</code>
            <code className="block rounded bg-muted/60 px-2 py-1">documents:read</code>
            <code className="block rounded bg-muted/60 px-2 py-1">agent-runs:read</code>
          </CardContent>
        </Card>
        <Card className="transition-colors hover:border-primary/20">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/8 text-primary">
                <Code2 className="h-[18px] w-[18px]" aria-hidden />
              </div>
              <CardTitle className="text-base">SDK</CardTitle>
            </div>
            <CardDescription className="mt-2">TypeScript ve Python istemcileri.</CardDescription>
          </CardHeader>
          <CardContent className="font-mono text-xs text-muted-foreground">
            <code className="block rounded bg-muted/60 px-2 py-1">{`import { HukukOS } from '@hukukos/sdk'`}</code>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

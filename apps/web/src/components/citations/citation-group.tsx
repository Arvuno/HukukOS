import { CitationCard } from './citation-card';
import type { CitationGroupT } from '@/lib/api/schemas/citation';

interface Props {
  group: CitationGroupT;
  onJumpToDocument?: (anchor: string) => void;
  activeCitationId?: string;
}

export function CitationGroup({ group, onJumpToDocument, activeCitationId }: Props) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-serif text-base font-semibold text-foreground">{group.sourceTitle}</h3>
        <span className="font-mono text-[11px] text-muted-foreground">{group.citations.length} kayıt</span>
      </div>
      <div className="space-y-2">
        {group.citations.map((c) => (
          <CitationCard
            key={c.id}
            citation={c}
            onJumpToDocument={onJumpToDocument}
            active={c.id === activeCitationId}
          />
        ))}
      </div>
    </section>
  );
}

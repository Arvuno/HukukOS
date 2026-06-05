import { CitationCard } from './citation-card';
import type { CitationGroupT } from '@/lib/api/schemas/citation';

interface Props {
  group: CitationGroupT;
  onJumpToDocument?: (anchor: string) => void;
  activeCitationId?: string;
}

export function CitationGroup({ group, onJumpToDocument, activeCitationId }: Props) {
  return (
    <section className="space-y-2">
      <h3 className="font-serif text-sm font-semibold">{group.sourceTitle}</h3>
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

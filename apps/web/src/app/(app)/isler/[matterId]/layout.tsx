import { MatterNav } from '@/components/workspace/matter-nav';
import { AgentPanel } from '@/components/workspace/agent-panel';
import { TimelineDrawer } from '@/components/workspace/timeline-drawer';
import { WorkspaceHeader } from '@/components/workspace/workspace-header';

export default async function MatterLayout({ children, params }: { children: React.ReactNode; params: Promise<{ matterId: string }> }) {
  const { matterId } = await params;
  return (
    <div className="-mx-4 -my-6 flex h-[calc(100vh-3.5rem)] flex-col md:-mx-8 md:-my-8">
      <WorkspaceHeader matterId={matterId} />
      <div className="flex min-h-0 flex-1">
        <div className="hidden md:block">
          <MatterNav matterId={matterId} />
        </div>
        <div className="min-w-0 flex-1 overflow-auto px-4 py-6 md:px-8">
          {children}
        </div>
        <AgentPanel matterId={matterId} />
      </div>
      <TimelineDrawer matterId={matterId} />
    </div>
  );
}

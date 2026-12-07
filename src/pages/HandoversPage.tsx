import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Download,
  FilePlus2,
  FolderKanban,
  MessageSquarePlus,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, EmptyState, ProgressBar, Textarea } from '../components/ui/Primitives.tsx';
import { useWorkspace } from '../contexts/WorkspaceContext.tsx';
import { downloadHandoverReport } from '../utils/completeness.ts';

export default function HandoversPage() {
  const {
    organizations,
    handovers,
    responsibilities,
    tasks,
    documents,
    knowledgeGaps,
    approvals,
    activityLogs,
    selectedOrgId,
    selectedHandoverId,
    setSelectedHandoverId,
    updateResponsibilityStatus,
    addActivityLog,
  } = useWorkspace();
  const navigate = useNavigate();
  const [collabNote, setCollabNote] = useState('');

  const visibleHandovers = useMemo(() => {
    if (selectedOrgId === 'all') return handovers;
    return handovers.filter((h) => h.organizationId === selectedOrgId);
  }, [handovers, selectedOrgId]);

  const active = useMemo(
    () =>
      visibleHandovers.find((h) => h.handoverId === selectedHandoverId) ||
      visibleHandovers[0] ||
      null,
    [selectedHandoverId, visibleHandovers],
  );

  const activeOrg = organizations.find((o) => o.organizationId === active?.organizationId);
  const activeResps = responsibilities.filter((r) => r.handoverId === active?.handoverId);
  const activeTasks = tasks.filter((t) => t.handoverId === active?.handoverId);
  const activeLogs = activityLogs.filter((l) => l.handoverId === active?.handoverId);

  const handleSendNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !collabNote.trim()) return;
    await addActivityLog(`Clarification note: ${collabNote.trim()}`, active.handoverId, active.organizationId, 'collaboration');
    setCollabNote('');
    toast.success('Clarification posted to live transfer timeline');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] tracking-tight">My Handovers</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Live knowledge transfer workspace, downloadable reports, and audit trail
          </p>
        </div>
        <Button onClick={() => navigate('/app/create')}>
          <FilePlus2 className="w-4 h-4" />
          + Create Handover
        </Button>
      </div>

      {visibleHandovers.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="w-5 h-5" />}
          title="No handovers found"
          description="Create a handover for this organization to start transferring responsibilities and documents."
          action={<Button onClick={() => navigate('/app/create')}>Create Handover</Button>}
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Handover List */}
          <div className="lg:col-span-5 space-y-3">
            {visibleHandovers.map((h) => {
              const org = organizations.find((o) => o.organizationId === h.organizationId);
              const isSelected = active?.handoverId === h.handoverId;
              return (
                <Card
                  key={h.handoverId}
                  onClick={() => setSelectedHandoverId(h.handoverId)}
                  className={`p-4 cursor-pointer transition-colors ${
                    isSelected ? 'border-[#4338CA] ring-2 ring-[#4338CA]/10' : 'hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#111827] truncate">{h.title}</div>
                      <div className="text-xs text-[#64748B] mt-0.5 truncate">
                        {org?.name || 'Organization'} · {h.department} · {h.domainCategory}
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#4338CA] shrink-0">
                      {h.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <div className="flex justify-between text-[#64748B] mb-1">
                        <span>Completeness</span>
                        <span className="font-semibold text-[#111827] tabular-nums">{h.completenessScore}%</span>
                      </div>
                      <ProgressBar
                        value={h.completenessScore}
                        tone={h.completenessScore >= 80 ? 'green' : h.completenessScore >= 60 ? 'amber' : 'red'}
                        className="h-1.5"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[#64748B] mb-1">
                        <span>Readiness</span>
                        <span className="font-semibold text-[#111827] tabular-nums">{h.readinessScore}%</span>
                      </div>
                      <ProgressBar value={h.readinessScore} tone="indigo" className="h-1.5" />
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Selected Handover Detail & Live Knowledge Transfer */}
          {active && (
            <Card className="lg:col-span-7 p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="text-xs text-[#64748B]">
                    {activeOrg?.name} · {active.category} {active.isSample ? '· Sample Record' : ''}
                  </div>
                  <h2 className="text-xl font-bold text-[#111827] mt-1">{active.title}</h2>
                  <p className="text-sm text-[#64748B] mt-2 leading-relaxed">{active.description}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      downloadHandoverReport({
                        handover: active,
                        organizationName: activeOrg?.name || 'Organization',
                        responsibilities,
                        tasks,
                        documents,
                        gaps: knowledgeGaps,
                        approvals,
                        format: 'md',
                      });
                      toast.success('Markdown handover report downloaded');
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    .MD Report
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      downloadHandoverReport({
                        handover: active,
                        organizationName: activeOrg?.name || 'Organization',
                        responsibilities,
                        tasks,
                        documents,
                        gaps: knowledgeGaps,
                        approvals,
                        format: 'html',
                      });
                      toast.success('Printable HTML handover report downloaded');
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    HTML Report
                  </Button>
                </div>
              </div>

              {/* Stakeholders */}
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="text-[#64748B]">Outgoing Member</div>
                  <div className="font-semibold text-[#111827] mt-0.5">{active.outgoingName || 'Unassigned'}</div>
                  <div className="text-[#64748B] mt-0.5 truncate">{active.outgoingContact}</div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="text-[#64748B]">Successor</div>
                  <div className="font-semibold text-[#111827] mt-0.5">{active.successorName || 'Unassigned'}</div>
                  <div className="text-[#64748B] mt-0.5 truncate">{active.successorContact}</div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="text-[#64748B]">Manager / Approver</div>
                  <div className="font-semibold text-[#111827] mt-0.5">{active.managerName || 'Not yet defined'}</div>
                  <div className="text-[#64748B] mt-0.5">
                    {active.successorAccepted ? 'Successor accepted' : 'Awaiting acceptance'}
                  </div>
                </div>
              </div>

              {/* Responsibilities Interactive Transfer */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-[#111827]">
                    Responsibilities ({activeResps.length})
                  </h3>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('/app/gaps')}
                      className="text-xs font-medium text-[#4338CA] hover:underline cursor-pointer"
                    >
                      Gap Analysis
                    </button>
                    <span className="text-slate-300">·</span>
                    <button
                      type="button"
                      onClick={() => navigate('/app/readiness')}
                      className="text-xs font-medium text-[#4338CA] hover:underline cursor-pointer"
                    >
                      Readiness Check
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  {activeResps.map((r) => (
                    <div
                      key={r.responsibilityId}
                      className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#111827]">{r.title}</div>
                        <div className="text-[11px] text-[#64748B] mt-0.5">
                          {r.priority} · {r.frequency} · {r.description}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant={r.status === 'Acknowledged' ? 'outline' : 'primary'}
                        onClick={() =>
                          void updateResponsibilityStatus(
                            r.responsibilityId,
                            r.status === 'Acknowledged' ? 'Reviewed' : 'Acknowledged',
                          )
                        }
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {r.status === 'Acknowledged' ? 'Acknowledged' : 'Acknowledge'}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Collaboration & Audit Trail */}
              <div className="grid md:grid-cols-2 gap-5 pt-2 border-t border-slate-100">
                <div>
                  <h3 className="text-sm font-semibold text-[#111827] mb-2 flex items-center gap-1.5">
                    <MessageSquarePlus className="w-4 h-4 text-[#4338CA]" />
                    Live Clarification Note
                  </h3>
                  <form onSubmit={handleSendNote} className="space-y-2">
                    <Textarea
                      rows={3}
                      value={collabNote}
                      onChange={(e) => setCollabNote(e.target.value)}
                      placeholder="Ask outgoing member for clarification or log a transition update..."
                    />
                    <Button size="sm" type="submit" disabled={!collabNote.trim()}>
                      <Send className="w-3.5 h-3.5" />
                      Post to Timeline
                    </Button>
                  </form>
                  <div className="mt-4 text-xs text-[#64748B]">
                    Tasks linked: <span className="font-semibold text-[#111827] tabular-nums">{activeTasks.length}</span>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-[#111827] mb-2 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#4338CA]" />
                    Audit Trail ({activeLogs.length})
                  </h3>
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {activeLogs.length === 0 ? (
                      <p className="text-xs text-[#64748B]">No events recorded yet.</p>
                    ) : (
                      activeLogs.map((log) => (
                        <div key={log.logId} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                          <div className="font-medium text-[#111827]">{log.action}</div>
                          <div className="text-[11px] text-[#64748B] mt-0.5">
                            {log.userName} · {new Date(log.timestamp).toLocaleString()}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

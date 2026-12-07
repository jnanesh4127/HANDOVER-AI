import React, { useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, ProgressBar, Select } from '../components/ui/Primitives.tsx';
import { useWorkspace } from '../contexts/WorkspaceContext.tsx';
import { analyzeHandoverGapsWithAI } from '../services/apiClient.ts';
import type { PriorityLevel } from '../types/handover.ts';
import { computeCompletenessMetrics } from '../utils/completeness.ts';

export default function KnowledgeGapPage() {
  const {
    handovers,
    responsibilities,
    tasks,
    documents,
    dependencies,
    knowledgeGaps,
    selectedHandoverId,
    setSelectedHandoverId,
    resolveGap,
    replaceGapsForHandover,
  } = useWorkspace();

  const [reanalyzing, setReanalyzing] = useState(false);

  const activeHandover = useMemo(
    () => handovers.find((h) => h.handoverId === selectedHandoverId) || handovers[0] || null,
    [handovers, selectedHandoverId],
  );

  const metrics = useMemo(() => {
    if (!activeHandover) return null;
    return computeCompletenessMetrics(
      activeHandover,
      responsibilities,
      tasks,
      documents,
      dependencies,
      knowledgeGaps,
    );
  }, [activeHandover, dependencies, documents, knowledgeGaps, responsibilities, tasks]);

  const handoverGaps = useMemo(
    () => knowledgeGaps.filter((g) => g.handoverId === activeHandover?.handoverId),
    [activeHandover?.handoverId, knowledgeGaps],
  );

  const unresolvedGaps = handoverGaps.filter((g) => g.status === 'unresolved');
  const resolvedGaps = handoverGaps.filter((g) => g.status === 'resolved');

  const handleReanalyze = async () => {
    if (!activeHandover) return;
    setReanalyzing(true);
    try {
      const hResps = responsibilities.filter((r) => r.handoverId === activeHandover.handoverId);
      const hTasks = tasks.filter((t) => t.handoverId === activeHandover.handoverId);
      const hDocs = documents.filter((d) => d.handoverId === activeHandover.handoverId);
      const hDeps = dependencies.filter((d) => d.handoverId === activeHandover.handoverId);

      const res = await analyzeHandoverGapsWithAI({
        handover: {
          title: activeHandover.title,
          outgoingName: activeHandover.outgoingName,
          successorName: activeHandover.successorName,
          managerName: activeHandover.managerName,
        },
        responsibilities: hResps,
        tasks: hTasks,
        documents: hDocs.map((d) => ({ fileName: d.fileName, summary: d.extractedSummary })),
        dependencies: hDeps,
      });

      await replaceGapsForHandover(
        activeHandover.handoverId,
        activeHandover.organizationId,
        (res.gaps || []).map((g) => ({
          title: g.title,
          description: g.description,
          severity: (['High', 'Medium', 'Low'].includes(g.severity) ? g.severity : 'Medium') as PriorityLevel,
          assignedOwner: g.assignedOwner || 'Unassigned',
          recommendation: g.recommendation,
          status: 'unresolved',
        })),
      );
      toast.success('AI gap analysis updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Reanalysis failed');
    } finally {
      setReanalyzing(false);
    }
  };

  if (!activeHandover || !metrics) {
    return (
      <Card className="p-8 text-center text-sm text-[#64748B]">
        Create or select a handover to inspect knowledge gaps.
      </Card>
    );
  }

  const scoreTone =
    metrics.score >= 80 ? 'green' : metrics.score >= 60 ? 'amber' : 'red';
  const scoreColor =
    metrics.score >= 80
      ? 'text-[#16A34A]'
      : metrics.score >= 60
        ? 'text-[#D97706]'
        : 'text-[#DC2626]';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] tracking-tight">Knowledge Gap Detector</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            {activeHandover.title} {activeHandover.isSample ? '· sample data' : ''}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Select
            className="sm:w-72"
            value={activeHandover.handoverId}
            onChange={(e) => setSelectedHandoverId(e.target.value)}
          >
            {handovers.map((h) => (
              <option key={h.handoverId} value={h.handoverId}>
                {h.title}
              </option>
            ))}
          </Select>
          <Button onClick={() => void handleReanalyze()} disabled={reanalyzing}>
            <RefreshCw className={`w-4 h-4 ${reanalyzing ? 'animate-spin' : ''}`} />
            {reanalyzing ? 'Analyzing...' : 'Reanalyze'}
          </Button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left: Transparent Completeness Breakdown */}
        <Card className="lg:col-span-4 p-6 space-y-5">
          <div>
            <div className="text-sm font-semibold text-[#111827]">Completeness</div>
            <div className={`text-4xl font-bold tabular-nums mt-2 mb-3 ${scoreColor}`}>
              {metrics.score}%
            </div>
            <ProgressBar value={metrics.score} tone={scoreTone} />
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-100 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Owners assigned</span>
              <span className="font-semibold text-[#111827] tabular-nums">
                {metrics.ownersAssigned}/{metrics.totalTasks}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Deadlines set</span>
              <span
                className={`font-semibold tabular-nums ${
                  metrics.deadlinesSet === metrics.totalTasks && metrics.totalTasks > 0
                    ? 'text-[#16A34A]'
                    : 'text-[#111827]'
                }`}
              >
                {metrics.deadlinesSet}/{metrics.totalTasks}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Documents attached</span>
              <span className="font-semibold text-[#111827] tabular-nums">
                {metrics.documentsAttached}/{metrics.expectedDocuments}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Approver defined</span>
              <span className={`font-semibold ${metrics.approverDefined ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
                {metrics.approverDefined ? 'Yes' : 'No'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Contacts listed</span>
              <span className="font-semibold text-[#111827] tabular-nums">
                {metrics.contactsListed}/{metrics.expectedContacts}
              </span>
            </div>
          </div>
        </Card>

        {/* Right: Unresolved Gaps */}
        <Card className="lg:col-span-8 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111827]">Unresolved gaps ({unresolvedGaps.length})</h2>
            <span className="text-xs text-[#64748B]">Transparent check + AI findings</span>
          </div>

          {unresolvedGaps.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#16A34A] flex flex-col items-center gap-2">
              <CheckCircle2 className="w-6 h-6" />
              <span>All detected knowledge gaps have been resolved.</span>
            </div>
          ) : (
            <div className="space-y-3">
              {unresolvedGaps.map((gap) => (
                <div
                  key={gap.gapId}
                  className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#111827]">{gap.title}</h3>
                      <p className="text-xs text-[#64748B] mt-0.5">{gap.description}</p>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        gap.severity === 'High'
                          ? 'text-[#DC2626]'
                          : gap.severity === 'Medium'
                            ? 'text-[#D97706]'
                            : 'text-[#2563EB]'
                      }`}
                    >
                      {gap.severity}
                    </span>
                  </div>
                  <div className="text-xs text-[#64748B]">
                    Recommended: <span className="text-[#111827]">{gap.recommendation}</span> · Owner:{' '}
                    <span className="font-medium text-[#111827]">{gap.assignedOwner || 'Unassigned'}</span>
                  </div>
                  <div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await resolveGap(gap.gapId, 'resolved');
                        toast.success(`Resolved "${gap.title}"`);
                      }}
                    >
                      Mark as resolved
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Bottom: Verified (resolved) gaps */}
      <Card className="p-6">
        <h2 className="text-sm font-semibold text-[#111827] mb-3">
          Verified (resolved) gaps ({resolvedGaps.length})
        </h2>
        {resolvedGaps.length === 0 ? (
          <p className="text-xs text-[#64748B]">No resolved gaps yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {resolvedGaps.map((gap) => (
              <div key={gap.gapId} className="py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <span className="font-medium text-[#111827]">{gap.title}</span>
                  <span className="text-[#64748B] ml-2">· {gap.recommendation}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-semibold text-[#16A34A]">Resolved</span>
                  <button
                    type="button"
                    onClick={() => void resolveGap(gap.gapId, 'unresolved')}
                    className="text-[#64748B] hover:text-[#111827] cursor-pointer"
                  >
                    Reopen
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

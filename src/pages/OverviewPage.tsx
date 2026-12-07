import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  FilePlus2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { Button, Card, EmptyState, ProgressBar, SkeletonCard } from '../components/ui/Primitives.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useWorkspace } from '../contexts/WorkspaceContext.tsx';
import type { Handover } from '../types/handover.ts';
import { computeCompletenessMetrics } from '../utils/completeness.ts';

export default function OverviewPage() {
  const {
    organizations,
    handovers,
    responsibilities,
    tasks,
    documents,
    dependencies,
    knowledgeGaps,
    notifications,
    selectedOrgId,
    setSelectedHandoverId,
    loading,
    seedCloudDemo,
  } = useWorkspace();
  const { isDemoMode } = useAuth();
  const navigate = useNavigate();
  const [inspectHandover, setInspectHandover] = useState<Handover | null>(null);

  const filteredHandovers = useMemo(() => {
    if (selectedOrgId === 'all') return handovers;
    return handovers.filter((h) => h.organizationId === selectedOrgId);
  }, [handovers, selectedOrgId]);

  const filteredIds = useMemo(
    () => new Set(filteredHandovers.map((h) => h.handoverId)),
    [filteredHandovers],
  );

  const filteredTasks = useMemo(
    () => tasks.filter((t) => filteredIds.has(t.handoverId)),
    [filteredIds, tasks],
  );

  const filteredGaps = useMemo(
    () => knowledgeGaps.filter((g) => filteredIds.has(g.handoverId)),
    [filteredIds, knowledgeGaps],
  );

  const kpis = useMemo(() => {
    const total = filteredHandovers.length;
    const active = filteredHandovers.filter(
      (h) => h.status === 'draft' || h.status === 'in_review' || h.status === 'changes_requested',
    ).length;
    const completed = filteredHandovers.filter(
      (h) => h.status === 'approved' || h.status === 'archived',
    ).length;
    const pendingActivities = filteredTasks.filter((t) => t.status !== 'Completed').length;
    const unresolvedGaps = filteredGaps.filter((g) => g.status === 'unresolved').length;
    const avgReadiness =
      total > 0
        ? Math.round(filteredHandovers.reduce((acc, h) => acc + h.readinessScore, 0) / total)
        : 0;
    return { total, active, completed, pendingActivities, unresolvedGaps, avgReadiness };
  }, [filteredGaps, filteredHandovers, filteredTasks]);

  const activityData = useMemo(() => {
    const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const counts = new Map<string, number>(months.map((m) => [m, 0]));
    for (const h of filteredHandovers) {
      const m = new Date(h.createdAt).toLocaleString('en-US', { month: 'short' });
      if (counts.has(m)) {
        counts.set(m, (counts.get(m) ?? 0) + 1);
      }
    }
    for (const t of filteredTasks) {
      const m = new Date(t.createdAt).toLocaleString('en-US', { month: 'short' });
      if (counts.has(m)) {
        counts.set(m, (counts.get(m) ?? 0) + 1);
      }
    }
    return months.map((month) => ({
      month,
      activity: counts.get(month) ?? 0,
    }));
  }, [filteredHandovers, filteredTasks]);

  const knowledgeHealthRows = useMemo(() => {
    return filteredHandovers.slice(0, 4).map((h) => {
      const metrics = computeCompletenessMetrics(
        h,
        responsibilities,
        tasks,
        documents,
        dependencies,
        knowledgeGaps,
      );
      return { handover: h, metrics };
    });
  }, [dependencies, documents, filteredHandovers, knowledgeGaps, responsibilities, tasks]);

  const criticalRisks = useMemo(() => {
    const rank = { High: 0, Medium: 1, Low: 2 };
    return [...filteredGaps]
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'unresolved' ? -1 : 1;
        return rank[a.severity] - rank[b.severity];
      })
      .slice(0, 4);
  }, [filteredGaps]);

  const upcomingDeadlines = useMemo(() => {
    return [...filteredTasks]
      .filter((t) => Boolean(t.dueDate))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 4);
  }, [filteredTasks]);

  const hasSampleData = filteredHandovers.some((h) => h.isSample);

  const inspectedMetrics = useMemo(() => {
    if (!inspectHandover) return null;
    return computeCompletenessMetrics(
      inspectHandover,
      responsibilities,
      tasks,
      documents,
      dependencies,
      knowledgeGaps,
    );
  }, [dependencies, documents, inspectHandover, knowledgeGaps, responsibilities, tasks]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] tracking-tight">Overview</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            {hasSampleData
              ? 'Sample data – for demonstration only (updates dynamically as you edit records)'
              : `${organizations.length} organization(s) · Live continuity telemetry`}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {!isDemoMode && filteredHandovers.length === 0 && (
            <Button
              variant="outline"
              onClick={async () => {
                await seedCloudDemo();
                toast.success('Seshadripuram Technical Club sample loaded into Firestore');
              }}
            >
              <Sparkles className="w-4 h-4 text-[#4338CA]" />
              Load Sample Handover
            </Button>
          )}
          <Button onClick={() => navigate('/app/create')}>
            <FilePlus2 className="w-4 h-4" />
            + Create Handover
          </Button>
        </div>
      </div>

      {filteredHandovers.length === 0 ? (
        <EmptyState
          icon={<FilePlus2 className="w-5 h-5" />}
          title="No handovers in this workspace yet"
          description="Create your first structured digital handover or load the Seshadripuram Technical Club demonstration dataset."
          action={
            <div className="flex items-center gap-3">
              <Button onClick={() => navigate('/app/create')}>Create Handover</Button>
              {!isDemoMode && (
                <Button variant="outline" onClick={() => void seedCloudDemo()}>
                  Load Sample Dataset
                </Button>
              )}
            </div>
          }
        />
      ) : (
        <>
          {/* 6 KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <Card className="p-4">
              <div className="text-xs font-medium text-[#64748B]">Total Handovers</div>
              <div className="text-2xl font-bold text-[#111827] tabular-nums mt-2">{kpis.total}</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs font-medium text-[#64748B]">Active Handovers</div>
              <div className="text-2xl font-bold text-[#2563EB] tabular-nums mt-2">{kpis.active}</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs font-medium text-[#64748B]">Completed</div>
              <div className="text-2xl font-bold text-[#16A34A] tabular-nums mt-2">{kpis.completed}</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs font-medium text-[#64748B]">Pending Activities</div>
              <div className="text-2xl font-bold text-[#F59E0B] tabular-nums mt-2">{kpis.pendingActivities}</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs font-medium text-[#64748B]">Knowledge Gaps</div>
              <div className="text-2xl font-bold text-[#DC2626] tabular-nums mt-2">{kpis.unresolvedGaps}</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs font-medium text-[#64748B]">Avg. Readiness</div>
              <div className="text-2xl font-bold text-[#4338CA] tabular-nums mt-2">{kpis.avgReadiness}%</div>
            </Card>
          </div>

          {/* Middle 3-column Grid */}
          <div className="grid lg:grid-cols-3 gap-5">
            {/* Handover Activity Chart */}
            <Card className="p-5 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[#111827]">Handover activity</h2>
                <span className="text-xs text-[#64748B]">Jul – Dec</span>
              </div>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activityData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ fontSize: '12px', borderRadius: '8px', border: '1px solid #E2E8F0' }}
                    />
                    <Bar dataKey="activity" fill="#4338CA" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Knowledge Health with Visual Progress Bars & Clickable Cards */}
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[#111827]">Knowledge health</h2>
                <span className="text-[11px] text-[#64748B]">Click card to inspect gaps</span>
              </div>
              <div className="space-y-3">
                {knowledgeHealthRows.map(({ handover, metrics }) => {
                  const tone =
                    metrics.score >= 80 ? 'green' : metrics.score >= 60 ? 'amber' : 'red';
                  const scoreColor =
                    metrics.score >= 80
                      ? 'text-[#16A34A]'
                      : metrics.score >= 60
                        ? 'text-[#F59E0B]'
                        : 'text-[#DC2626]';
                  return (
                    <button
                      key={handover.handoverId}
                      type="button"
                      onClick={() => setInspectHandover(handover)}
                      className="w-full text-left p-2.5 rounded-lg border border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/30 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-medium text-[#111827] truncate">
                          {handover.title}
                        </span>
                        <span className={`text-xs font-semibold tabular-nums shrink-0 ${scoreColor}`}>
                          {metrics.score}%
                        </span>
                      </div>
                      <ProgressBar value={metrics.score} tone={tone} className="h-1.5" />
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* Critical Risks with Severity, Owner, Action, Resolution Status */}
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[#111827]">Critical risks</h2>
                <button
                  type="button"
                  onClick={() => navigate('/app/gaps')}
                  className="text-xs font-medium text-[#4338CA] hover:underline cursor-pointer"
                >
                  Open detector
                </button>
              </div>
              <div className="space-y-3">
                {criticalRisks.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-6 text-center">No active risks detected.</p>
                ) : (
                  criticalRisks.map((risk) => {
                    const sevColor =
                      risk.severity === 'High'
                        ? 'text-[#DC2626]'
                        : risk.severity === 'Medium'
                          ? 'text-[#F59E0B]'
                          : 'text-[#2563EB]';
                    return (
                      <div
                        key={risk.gapId}
                        onClick={() => {
                          setSelectedHandoverId(risk.handoverId);
                          navigate('/app/gaps');
                        }}
                        className="p-2.5 rounded-lg border border-slate-100 hover:border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#111827] truncate">
                            {risk.title}
                          </span>
                          <span className={`text-xs font-semibold shrink-0 ${sevColor}`}>
                            {risk.severity}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-1 flex items-center gap-1.5 truncate">
                          <span>Owner: {risk.assignedOwner || 'Unassigned'}</span>
                          <span aria-hidden="true">·</span>
                          <span className={risk.status === 'resolved' ? 'text-[#16A34A]' : 'text-[#DC2626]'}>
                            {risk.status === 'resolved' ? 'Resolved' : 'Unresolved'}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-0.5 truncate">
                          Action: {risk.recommendation}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </div>

          {/* Bottom 3-column Grid */}
          <div className="grid lg:grid-cols-3 gap-5">
            {/* Upcoming Deadlines with Priority, Assigned Person, Completion Status */}
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[#111827]">Upcoming deadlines</h2>
                <button
                  type="button"
                  onClick={() => navigate('/app/tasks')}
                  className="text-xs font-medium text-[#4338CA] hover:underline cursor-pointer"
                >
                  All tasks
                </button>
              </div>
              <div className="space-y-3">
                {upcomingDeadlines.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-4 text-center">No scheduled deadlines.</p>
                ) : (
                  upcomingDeadlines.map((task) => {
                    const statusColor =
                      task.status === 'Completed'
                        ? 'text-[#16A34A]'
                        : task.status === 'Blocked'
                          ? 'text-[#DC2626]'
                          : 'text-[#F59E0B]';
                    return (
                      <div
                        key={task.taskId}
                        onClick={() => navigate('/app/tasks')}
                        className="flex items-start justify-between gap-3 py-2 border-b border-slate-100 last:border-0 cursor-pointer hover:bg-slate-50/70 rounded px-1"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#111827] truncate">{task.title}</div>
                          <div className="text-[11px] text-[#64748B] mt-0.5 truncate">
                            {task.assignedTo || 'Unassigned'} · {task.priority} ·{' '}
                            <span className={statusColor}>{task.status}</span>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-[#DC2626] tabular-nums shrink-0">
                          {new Date(task.dueDate).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                          })}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>

            {/* Recent Handovers */}
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[#111827]">Recent handovers</h2>
                <button
                  type="button"
                  onClick={() => navigate('/app/handovers')}
                  className="text-xs font-medium text-[#4338CA] hover:underline cursor-pointer"
                >
                  View all
                </button>
              </div>
              <div className="space-y-3">
                {filteredHandovers.slice(0, 4).map((h) => {
                  const statusTone =
                    h.status === 'approved' || h.status === 'archived'
                      ? 'text-[#16A34A]'
                      : h.status === 'in_review'
                        ? 'text-[#2563EB]'
                        : h.status === 'changes_requested'
                          ? 'text-[#DC2626]'
                          : 'text-[#64748B]';
                  const label =
                    h.status === 'in_review'
                      ? 'In review'
                      : h.status === 'changes_requested'
                        ? 'Changes requested'
                        : h.status.charAt(0).toUpperCase() + h.status.slice(1);
                  return (
                    <button
                      key={h.handoverId}
                      type="button"
                      onClick={() => {
                        setSelectedHandoverId(h.handoverId);
                        navigate('/app/handovers');
                      }}
                      className="w-full flex items-center justify-between gap-2 py-2 border-b border-slate-100 last:border-0 text-left hover:bg-slate-50/70 rounded px-1 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#111827] truncate">{h.title}</div>
                        <div className="text-[11px] text-[#64748B] truncate">{h.department}</div>
                      </div>
                      <span className={`text-xs font-semibold shrink-0 ${statusTone}`}>{label}</span>
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* Recent Notifications */}
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[#111827]">Recent notifications</h2>
                <span className="text-xs text-[#64748B] tabular-nums">
                  {notifications.filter((n) => !n.read).length} unread
                </span>
              </div>
              <div className="space-y-3">
                {notifications.slice(0, 4).map((n) => (
                  <div
                    key={n.notificationId}
                    className="flex items-start justify-between gap-3 py-2 border-b border-slate-100 last:border-0"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#111827] truncate">{n.title}</div>
                      <div className="text-[11px] text-[#64748B] truncate">{n.message}</div>
                    </div>
                    <span className="text-[11px] text-[#64748B] tabular-nums shrink-0">
                      {new Date(n.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}

      {/* Clickable Knowledge Health Inspection Modal */}
      {inspectHandover && inspectedMetrics && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <Card className="max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#4338CA]">Knowledge Health Breakdown</p>
                <h3 className="text-lg font-bold text-[#111827] mt-0.5">{inspectHandover.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectHandover(null)}
                className="p-1 text-[#64748B] hover:text-[#111827] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#64748B]">Calculated Completeness</span>
                <span className="font-bold text-[#111827] tabular-nums">{inspectedMetrics.score}%</span>
              </div>
              <ProgressBar
                value={inspectedMetrics.score}
                tone={inspectedMetrics.score >= 80 ? 'green' : inspectedMetrics.score >= 60 ? 'amber' : 'red'}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs pt-1">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-[#64748B]">Owners assigned</div>
                <div className="font-semibold text-[#111827] tabular-nums mt-0.5">
                  {inspectedMetrics.ownersAssigned}/{inspectedMetrics.totalTasks}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-[#64748B]">Deadlines set</div>
                <div className="font-semibold text-[#111827] tabular-nums mt-0.5">
                  {inspectedMetrics.deadlinesSet}/{inspectedMetrics.totalTasks}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-[#64748B]">Documents attached</div>
                <div className="font-semibold text-[#111827] tabular-nums mt-0.5">
                  {inspectedMetrics.documentsAttached}/{inspectedMetrics.expectedDocuments}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-[#64748B]">Approver defined</div>
                <div className={`font-semibold mt-0.5 ${inspectedMetrics.approverDefined ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
                  {inspectedMetrics.approverDefined ? 'Yes' : 'No'}
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#111827] mb-2">Missing Information &amp; Action Items</h4>
              {inspectedMetrics.missingReasons.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-[#16A34A] py-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>All primary continuity checks are satisfied.</span>
                </div>
              ) : (
                <ul className="space-y-1.5 max-h-44 overflow-y-auto">
                  {inspectedMetrics.missingReasons.map((reason) => (
                    <li key={reason} className="flex items-start gap-2 text-xs text-[#64748B]">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button variant="outline" onClick={() => setInspectHandover(null)}>
                Close
              </Button>
              <Button
                onClick={() => {
                  setSelectedHandoverId(inspectHandover.handoverId);
                  setInspectHandover(null);
                  navigate('/app/gaps');
                }}
              >
                Open Gap Detector
                <ArrowUpRight className="w-4 h-4" />
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

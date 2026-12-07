import React, { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, EmptyState, ProgressBar } from '../components/ui/Primitives.tsx';
import { useWorkspace } from '../contexts/WorkspaceContext.tsx';
import type { DomainCategory } from '../types/handover.ts';

const DOMAINS: DomainCategory[] = ['Education', 'Employee', 'Social Welfare', 'Organizations'];

export default function AnalyticsPage() {
  const { handovers, tasks, knowledgeGaps, selectedOrgId } = useWorkspace();

  const scopedHandovers = useMemo(() => {
    if (selectedOrgId === 'all') return handovers;
    return handovers.filter((h) => h.organizationId === selectedOrgId);
  }, [handovers, selectedOrgId]);

  const scopedIds = useMemo(
    () => new Set(scopedHandovers.map((h) => h.handoverId)),
    [scopedHandovers],
  );

  const scopedTasks = useMemo(
    () => tasks.filter((t) => scopedIds.has(t.handoverId)),
    [scopedIds, tasks],
  );

  const scopedGaps = useMemo(
    () => knowledgeGaps.filter((g) => scopedIds.has(g.handoverId)),
    [knowledgeGaps, scopedIds],
  );

  // 1. Monthly handover trend
  const monthlyTrend = useMemo(() => {
    const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const map = new Map<string, number>(months.map((m) => [m, 0]));
    for (const h of scopedHandovers) {
      const m = new Date(h.createdAt).toLocaleString('en-US', { month: 'short' });
      if (map.has(m)) map.set(m, (map.get(m) ?? 0) + 1);
    }
    return months.map((month) => ({ month, handovers: map.get(month) ?? 0 }));
  }, [scopedHandovers]);

  // 2. Completion rate Donut
  const completionStats = useMemo(() => {
    const completed = scopedHandovers.filter(
      (h) => h.status === 'approved' || h.status === 'archived',
    ).length;
    const inProgress = scopedHandovers.filter(
      (h) => h.status === 'in_review' || h.status === 'draft',
    ).length;
    const blocked = scopedHandovers.filter((h) => {
      const hasBlockedTask = scopedTasks.some(
        (t) => t.handoverId === h.handoverId && t.status === 'Blocked',
      );
      return h.status === 'changes_requested' || hasBlockedTask;
    }).length;
    const total = Math.max(1, scopedHandovers.length);
    const rate = Math.round((completed / total) * 100);
    return {
      rate,
      data: [
        { name: 'Completed', value: completed, color: '#16A34A' },
        { name: 'In progress', value: inProgress, color: '#F59E0B' },
        { name: 'Blocked', value: blocked, color: '#DC2626' },
      ],
    };
  }, [scopedHandovers, scopedTasks]);

  // 3. Knowledge gaps by severity
  const gapSeverity = useMemo(() => {
    const high = scopedGaps.filter((g) => g.severity === 'High' && g.status === 'unresolved').length;
    const med = scopedGaps.filter((g) => g.severity === 'Medium' && g.status === 'unresolved').length;
    const low = scopedGaps.filter((g) => g.severity === 'Low' && g.status === 'unresolved').length;
    const maxVal = Math.max(1, high, med, low);
    return [
      { label: 'High', count: high, pct: Math.round((high / maxVal) * 100), tone: 'red' as const },
      { label: 'Medium', count: med, pct: Math.round((med / maxVal) * 100), tone: 'amber' as const },
      { label: 'Low', count: low, pct: Math.round((low / maxVal) * 100), tone: 'indigo' as const },
    ];
  }, [scopedGaps]);

  // 4. Department performance
  const deptPerformance = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    for (const h of scopedHandovers) {
      const dept = h.department || 'General';
      const prev = map.get(dept) || { sum: 0, count: 0 };
      map.set(dept, { sum: prev.sum + h.completenessScore, count: prev.count + 1 });
    }
    return Array.from(map.entries()).map(([dept, v]) => ({
      dept,
      score: Math.round(v.sum / v.count),
    }));
  }, [scopedHandovers]);

  // 5. High-risk handovers
  const highRiskHandovers = useMemo(() => {
    return [...scopedHandovers]
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, 4);
  }, [scopedHandovers]);

  // 6. Domain-wise analytics (Education, Employee, Social Welfare, Organizations)
  const domainAnalytics = useMemo(() => {
    return DOMAINS.map((domain) => {
      const items = handovers.filter((h) => h.domainCategory === domain);
      const count = items.length;
      const avgCompleteness =
        count > 0 ? Math.round(items.reduce((a, b) => a + b.completenessScore, 0) / count) : 0;
      const avgReadiness =
        count > 0 ? Math.round(items.reduce((a, b) => a + b.readinessScore, 0) / count) : 0;
      const openGaps = knowledgeGaps.filter(
        (g) => items.some((i) => i.handoverId === g.handoverId) && g.status === 'unresolved',
      ).length;
      return { domain, count, avgCompleteness, avgReadiness, openGaps };
    });
  }, [handovers, knowledgeGaps]);

  if (scopedHandovers.length === 0) {
    return (
      <EmptyState
        icon={<BarChart3 className="w-5 h-5" />}
        title="No analytics data available"
        description="Create handovers or load sample data to visualize completeness, readiness, and domain-wise continuity metrics."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] tracking-tight">Analytics</h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Dynamically calculated continuity metrics across departments and organizational domains
        </p>
      </div>

      {/* Domain-wise Analytics (Education, Employee, Social Welfare, Organizations) */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {domainAnalytics.map((d) => (
          <Card key={d.domain} className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#111827]">{d.domain}</h2>
              <span className="text-xs font-semibold text-[#4338CA] tabular-nums">
                {d.count} handover{d.count === 1 ? '' : 's'}
              </span>
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Avg. Completeness</span>
                <span className="font-semibold tabular-nums text-[#111827]">{d.avgCompleteness}%</span>
              </div>
              <ProgressBar
                value={d.avgCompleteness}
                tone={d.avgCompleteness >= 80 ? 'green' : d.avgCompleteness >= 60 ? 'amber' : 'red'}
                className="h-1.5"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#64748B] pt-1">
              <span>Readiness: <strong className="text-[#111827] tabular-nums">{d.avgReadiness}%</strong></span>
              <span>Open gaps: <strong className="text-[#DC2626] tabular-nums">{d.openGaps}</strong></span>
            </div>
          </Card>
        ))}
      </div>

      {/* Top 3 Charts */}
      <div className="grid lg:grid-cols-3 gap-5">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-[#111827] mb-4">Monthly handover trend</h2>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyTrend} margin={{ top: 5, right: 10, left: -24, bottom: 0 }}>
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: '12px', borderRadius: '8px' }} />
                <Line type="monotone" dataKey="handovers" stroke="#4338CA" strokeWidth={2.5} dot={{ r: 4, fill: '#4338CA' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-[#111827] mb-3">Completion rate</h2>
          <div className="flex items-center gap-4">
            <div className="relative w-36 h-36 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={completionStats.data}
                    dataKey="value"
                    innerRadius={42}
                    outerRadius={58}
                    paddingAngle={2}
                  >
                    {completionStats.data.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex items-center justify-center text-lg font-bold text-[#111827] tabular-nums">
                {completionStats.rate}%
              </div>
            </div>
            <div className="space-y-2 text-xs">
              {completionStats.data.map((item) => (
                <div key={item.name} className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: item.color }} />
                  <span className="text-[#64748B]">{item.name}</span>
                  <span className="font-semibold text-[#111827] tabular-nums">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#111827]">Knowledge gaps by severity</h2>
          <div className="space-y-3">
            {gapSeverity.map((g) => (
              <div key={g.label} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="font-medium text-[#111827]">
                    {g.label} · <span className="tabular-nums">{g.count}</span>
                  </span>
                </div>
                <ProgressBar value={g.pct} tone={g.tone} />
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Bottom 3 Cards */}
      <div className="grid lg:grid-cols-3 gap-5">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-[#111827] mb-4">Department performance</h2>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptPerformance} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                <XAxis dataKey="dept" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: '12px', borderRadius: '8px' }} />
                <Bar dataKey="score" fill="#4338CA" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#111827]">Average successor readiness</h2>
          <div className="space-y-3">
            {scopedHandovers.slice(0, 4).map((h) => (
              <div key={h.handoverId} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="font-medium text-[#111827] truncate">{h.title}</span>
                  <span className="font-semibold tabular-nums text-[#64748B] shrink-0 ml-2">
                    {h.readinessScore}%
                  </span>
                </div>
                <ProgressBar
                  value={h.readinessScore}
                  tone={h.readinessScore >= 80 ? 'green' : h.readinessScore >= 55 ? 'indigo' : 'red'}
                />
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#111827]">High-risk handovers</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {highRiskHandovers.map((h) => (
              <div key={h.handoverId} className="py-2.5 flex items-center justify-between gap-2">
                <span className="font-medium text-[#111827] truncate">{h.title}</span>
                <span
                  className={`font-semibold tabular-nums shrink-0 ${
                    h.riskScore >= 6 ? 'text-[#DC2626]' : 'text-[#D97706]'
                  }`}
                >
                  Risk {h.riskScore}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

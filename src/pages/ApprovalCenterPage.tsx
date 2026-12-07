import React, { useMemo, useState } from 'react';
import { Archive, CheckCircle2, Clock, Download, ShieldCheck, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, ProgressBar, Select, Textarea } from '../components/ui/Primitives.tsx';
import { useWorkspace } from '../contexts/WorkspaceContext.tsx';
import { downloadHandoverReport } from '../utils/completeness.ts';

export default function ApprovalCenterPage() {
  const {
    organizations,
    handovers,
    responsibilities,
    tasks,
    documents,
    knowledgeGaps,
    approvals,
    activityLogs,
    selectedHandoverId,
    setSelectedHandoverId,
    submitApprovalAction,
  } = useWorkspace();

  const [comments, setComments] = useState('');
  const [busy, setBusy] = useState(false);

  const active = useMemo(
    () => handovers.find((h) => h.handoverId === selectedHandoverId) || handovers[0] || null,
    [handovers, selectedHandoverId],
  );

  const activeOrg = organizations.find((o) => o.organizationId === active?.organizationId);
  const hApprovals = approvals.filter((a) => a.handoverId === active?.handoverId);
  const hLogs = activityLogs.filter((l) => l.handoverId === active?.handoverId);
  const unresolvedHigh = knowledgeGaps.filter(
    (g) => g.handoverId === active?.handoverId && g.status === 'unresolved' && g.severity === 'High',
  ).length;

  const runAction = async (
    stage: 'submitted' | 'successor_acknowledged' | 'manager_approved' | 'changes_requested' | 'archived',
    decision: 'Submitted' | 'Acknowledged' | 'Approved' | 'Changes Requested' | 'Archived',
    newStatus: 'draft' | 'in_review' | 'changes_requested' | 'approved' | 'archived',
  ) => {
    if (!active) return;
    setBusy(true);
    try {
      await submitApprovalAction({
        handoverId: active.handoverId,
        stage,
        decision,
        comments: comments.trim() || `${decision} recorded via Approval Center.`,
        newStatus,
      });
      setComments('');
      toast.success(`Handover marked as ${decision}`);
    } finally {
      setBusy(false);
    }
  };

  if (!active) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] tracking-tight">Approval Center</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Human-in-the-loop verification, successor acceptance, and manager sign-off
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Select
            className="sm:w-72"
            value={active.handoverId}
            onChange={(e) => setSelectedHandoverId(e.target.value)}
          >
            {handovers.map((h) => (
              <option key={h.handoverId} value={h.handoverId}>
                {h.title}
              </option>
            ))}
          </Select>
          <Button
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
              toast.success('Downloaded printable approval dossier');
            }}
          >
            <Download className="w-4 h-4" />
            Export Report
          </Button>
        </div>
      </div>

      {/* Stage Pipeline */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="text-xs text-[#64748B]">
              {activeOrg?.name} · Current Status: <span className="font-semibold text-[#4338CA]">{active.status}</span>
            </div>
            <h2 className="text-lg font-bold text-[#111827] mt-0.5">{active.title}</h2>
          </div>
          <div className="text-xs text-[#64748B]">
            AI never auto-approves handovers. Final acceptance requires authorized human sign-off.
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-[#64748B]">AI Completeness Check</span>
              <span className="font-bold text-[#111827] tabular-nums">{active.completenessScore}%</span>
            </div>
            <ProgressBar value={active.completenessScore} tone={active.completenessScore >= 80 ? 'green' : 'amber'} />
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-[#64748B]">Successor Readiness</span>
              <span className="font-bold text-[#111827] tabular-nums">{active.readinessScore}%</span>
            </div>
            <ProgressBar value={active.readinessScore} tone="indigo" />
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
            <div className="text-xs text-[#64748B]">Gate Status</div>
            <div className="text-sm font-semibold text-[#111827]">
              {active.successorAccepted ? 'Successor Accepted' : 'Pending Successor Acceptance'}
            </div>
            <div className="text-[11px] text-[#DC2626]">
              {unresolvedHigh > 0 ? `${unresolvedHigh} high-severity gap(s) open` : 'Zero high-severity gaps'}
            </div>
          </div>
        </div>

        {/* Review Decision Box */}
        <div className="space-y-3 pt-2">
          <label className="block text-xs font-semibold text-[#111827]">Review &amp; Sign-off Comments</label>
          <Textarea
            rows={3}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Record verification remarks, conditions, or required changes..."
          />
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              disabled={busy || active.status === 'archived'}
              onClick={() => void runAction('submitted', 'Submitted', 'in_review')}
            >
              1. Outgoing Submit
            </Button>
            <Button
              variant="secondary"
              disabled={busy || active.status === 'archived'}
              onClick={() => void runAction('successor_acknowledged', 'Acknowledged', 'in_review')}
            >
              <CheckCircle2 className="w-4 h-4" />
              2. Successor Acknowledge
            </Button>
            <Button
              disabled={busy || active.status === 'archived'}
              onClick={() => void runAction('manager_approved', 'Approved', 'approved')}
            >
              <ShieldCheck className="w-4 h-4" />
              3. Manager Approve
            </Button>
            <Button
              variant="danger"
              disabled={busy || active.status === 'archived'}
              onClick={() => void runAction('changes_requested', 'Changes Requested', 'changes_requested')}
            >
              <XCircle className="w-4 h-4" />
              Request Changes
            </Button>
            <Button
              variant="outline"
              disabled={busy || active.status !== 'approved'}
              onClick={() => void runAction('archived', 'Archived', 'archived')}
            >
              <Archive className="w-4 h-4" />
              4. Archive Handover
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#111827]">Approval History ({hApprovals.length})</h3>
          {hApprovals.length === 0 ? (
            <p className="text-xs text-[#64748B]">No approval events recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {hApprovals.map((a) => (
                <div key={a.approvalId} className="p-3 rounded-lg border border-slate-200 text-xs">
                  <div className="flex items-center justify-between font-semibold">
                    <span className="text-[#111827]">{a.decision} · {a.reviewerName}</span>
                    <span className="text-[#64748B] tabular-nums">{new Date(a.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-[#64748B] mt-1">{a.comments}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#111827] flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[#4338CA]" />
            Handover Audit Trail ({hLogs.length})
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {hLogs.map((log) => (
              <div key={log.logId} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                <div className="font-medium text-[#111827]">{log.action}</div>
                <div className="text-[11px] text-[#64748B] mt-0.5">
                  {log.userName} · {new Date(log.timestamp).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

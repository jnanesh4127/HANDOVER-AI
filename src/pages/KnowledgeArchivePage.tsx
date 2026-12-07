import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Archive, Copy, Download, FileText, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, EmptyState, Input, Select } from '../components/ui/Primitives.tsx';
import { useWorkspace } from '../contexts/WorkspaceContext.tsx';
import { downloadHandoverReport } from '../utils/completeness.ts';

export default function KnowledgeArchivePage() {
  const {
    organizations,
    handovers,
    responsibilities,
    tasks,
    documents,
    knowledgeGaps,
    approvals,
    createFullHandover,
    setSelectedHandoverId,
  } = useWorkspace();
  const navigate = useNavigate();

  const [queryText, setQueryText] = useState('');
  const [orgFilter, setOrgFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');

  const departments = useMemo(() => {
    const set = new Set(handovers.map((h) => h.department).filter(Boolean));
    return Array.from(set);
  }, [handovers]);

  const results = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return handovers.filter((h) => {
      if (orgFilter !== 'all' && h.organizationId !== orgFilter) return false;
      if (deptFilter !== 'all' && h.department !== deptFilter) return false;
      if (!q) return true;
      const hResps = responsibilities.filter((r) => r.handoverId === h.handoverId);
      const hDocs = documents.filter((d) => d.handoverId === h.handoverId);
      return (
        h.title.toLowerCase().includes(q) ||
        h.description.toLowerCase().includes(q) ||
        hResps.some((r) => r.title.toLowerCase().includes(q)) ||
        hDocs.some(
          (d) =>
            d.fileName.toLowerCase().includes(q) ||
            d.extractedContent.toLowerCase().includes(q),
        )
      );
    });
  }, [deptFilter, documents, handovers, orgFilter, queryText, responsibilities]);

  const handleReuseTemplate = async (sourceHandoverId: string) => {
    const src = handovers.find((h) => h.handoverId === sourceHandoverId);
    if (!src) return;
    const srcResps = responsibilities.filter((r) => r.handoverId === sourceHandoverId);
    const srcTasks = tasks.filter((t) => t.handoverId === sourceHandoverId);

    await createFullHandover({
      handover: {
        organizationId: src.organizationId,
        title: `${src.title} (Next Cohort)`,
        department: src.department,
        category: src.category,
        domainCategory: src.domainCategory,
        description: src.description,
        outgoingUserId: src.successorUserId,
        outgoingName: src.successorName,
        outgoingContact: src.successorContact,
        successorUserId: '',
        successorName: 'TBD Successor',
        successorContact: '',
        managerUserId: src.managerUserId,
        managerName: src.managerName,
        status: 'draft',
      },
      responsibilities: srcResps.map((r) => ({
        title: r.title,
        description: r.description,
        priority: r.priority,
        frequency: r.frequency,
        status: 'Pending',
      })),
      tasks: srcTasks.map((t) => ({
        title: t.title,
        description: t.description,
        assignedTo: 'Unassigned',
        dueDate: '',
        priority: t.priority,
        status: 'Not Started',
        dependencies: [],
      })),
      documents: [],
      dependencies: [],
      gaps: [],
    });

    toast.success('Cloned handover structure into a new draft');
    navigate('/app/handovers');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] tracking-tight">Knowledge Archive</h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Searchable institutional memory across past handovers, responsibilities, documents, and decisions
        </p>
      </div>

      <Card className="p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            className="pl-9"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search handovers, responsibilities, documents, or decisions..."
          />
        </div>
        <Select className="w-56" value={orgFilter} onChange={(e) => setOrgFilter(e.target.value)}>
          <option value="all">All Organizations</option>
          {organizations.map((o) => (
            <option key={o.organizationId} value={o.organizationId}>
              {o.name}
            </option>
          ))}
        </Select>
        <Select className="w-44" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
          <option value="all">All Departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </Select>
      </Card>

      {results.length === 0 ? (
        <EmptyState
          icon={<Archive className="w-5 h-5" />}
          title="No archived records matched"
          description="Try broadening your search terms or clearing organization filters."
        />
      ) : (
        <div className="space-y-4">
          {results.map((h) => {
            const org = organizations.find((o) => o.organizationId === h.organizationId);
            const hResps = responsibilities.filter((r) => r.handoverId === h.handoverId);
            const hDocs = documents.filter((d) => d.handoverId === h.handoverId);
            const hTasks = tasks.filter((t) => t.handoverId === h.handoverId);
            return (
              <Card key={h.handoverId} className="p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#64748B]">
                      {org?.name} · {h.department} · {h.domainCategory} · {h.status}
                    </div>
                    <h2 className="text-base font-bold text-[#111827] mt-0.5">{h.title}</h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedHandoverId(h.handoverId);
                        navigate('/app/handovers');
                      }}
                    >
                      Open
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        downloadHandoverReport({
                          handover: h,
                          organizationName: org?.name || 'Organization',
                          responsibilities,
                          tasks,
                          documents,
                          gaps: knowledgeGaps,
                          approvals,
                          format: 'md',
                        });
                      }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export
                    </Button>
                    <Button size="sm" onClick={() => void handleReuseTemplate(h.handoverId)}>
                      <Copy className="w-3.5 h-3.5" />
                      Reuse Template
                    </Button>
                  </div>
                </div>

                <p className="text-xs text-[#64748B]">{h.description}</p>

                <div className="grid sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <span className="font-semibold text-[#111827] tabular-nums">{hResps.length}</span>{' '}
                    <span className="text-[#64748B]">responsibilities</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#111827] tabular-nums">{hTasks.length}</span>{' '}
                    <span className="text-[#64748B]">historical tasks</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[#64748B]">
                    <FileText className="w-3.5 h-3.5 text-[#4338CA]" />
                    <span className="tabular-nums font-semibold text-[#111827]">{hDocs.length}</span> documents indexed
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

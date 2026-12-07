import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, Input, Select, Textarea } from '../components/ui/Primitives.tsx';
import { useWorkspace } from '../contexts/WorkspaceContext.tsx';
import { ORGANIZATION_TEMPLATES } from '../data/demoSeed.ts';
import { analyzeHandoverGapsWithAI, extractDocumentWithAI } from '../services/apiClient.ts';
import type { DomainCategory, PriorityLevel, TaskStatus } from '../types/handover.ts';

const STEPS = [
  'Basic Info',
  'People',
  'Responsibilities',
  'Pending Activities',
  'Resources',
  'Dependencies',
  'AI Analysis',
];

export default function CreateHandoverPage() {
  const { organizations, selectedOrgId, createFullHandover } = useWorkspace();
  const navigate = useNavigate();

  const defaultOrg = organizations.find((o) => o.organizationId === selectedOrgId) || organizations[0];
  const [step, setStep] = useState(0);

  // Step 1
  const [organizationId, setOrganizationId] = useState(defaultOrg?.organizationId || '');
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState(defaultOrg?.departments[0] || 'Operations');
  const [category, setCategory] = useState('Role Transition');
  const [domainCategory, setDomainCategory] = useState<DomainCategory>(
    defaultOrg?.domainCategory || 'Education',
  );
  const [description, setDescription] = useState('');

  // Step 2
  const [outgoingName, setOutgoingName] = useState('');
  const [outgoingContact, setOutgoingContact] = useState('');
  const [successorName, setSuccessorName] = useState('');
  const [successorContact, setSuccessorContact] = useState('');
  const [managerName, setManagerName] = useState('');

  // Step 3
  const [responsibilities, setResponsibilities] = useState<
    Array<{ title: string; description: string; priority: PriorityLevel; frequency: string }>
  >([]);

  // Step 4
  const [tasks, setTasks] = useState<
    Array<{ title: string; description: string; dueDate: string; priority: PriorityLevel; assignedTo: string; status: TaskStatus }>
  >([]);

  // Step 5
  const [documents, setDocuments] = useState<
    Array<{ fileName: string; fileType: string; storagePath: string; extractedContent: string; verified: boolean }>
  >([]);
  const [resourceUrl, setResourceUrl] = useState('');
  const [extracting, setExtracting] = useState(false);

  // Step 6
  const [dependencies, setDependencies] = useState<
    Array<{ sourceTitle: string; targetTitle: string; relationship: string; riskLevel: PriorityLevel }>
  >([]);

  // Step 7
  const [analyzing, setAnalyzing] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<{
    executiveSummary: string;
    gaps: Array<{ title: string; description: string; severity: PriorityLevel; assignedOwner?: string; recommendation: string }>;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const applyTemplate = (templateId: string) => {
    const tpl = ORGANIZATION_TEMPLATES.find((t) => t.templateId === templateId);
    if (!tpl) return;
    setCategory(tpl.name);
    setDomainCategory(tpl.domainCategory);
    setResponsibilities(tpl.defaultResponsibilities);
    setTasks(
      tpl.defaultTasks.map((t) => ({
        title: t.title,
        description: t.description,
        dueDate: '',
        priority: t.priority,
        assignedTo: successorName || 'Unassigned',
        status: 'Not Started',
      })),
    );
    toast.success(`Applied "${tpl.name}" template`);
  };

  const handleUploadResource = async (file: File) => {
    setExtracting(true);
    try {
      const res = await extractDocumentWithAI({ file });
      setDocuments((prev) => [
        ...prev,
        {
          fileName: res.fileName,
          fileType: res.fileType,
          storagePath: `uploaded/${res.fileName}`,
          extractedContent: res.extraction.summary + '\n' + res.extraction.extractedTextPreview,
          verified: true,
        },
      ]);
      if (res.extraction.responsibilities?.length) {
        setResponsibilities((prev) => [
          ...prev,
          ...res.extraction.responsibilities.slice(0, 4).map((r) => ({
            title: r.title,
            description: r.description,
            priority: (['High', 'Medium', 'Low'].includes(r.priority) ? r.priority : 'Medium') as PriorityLevel,
            frequency: r.frequency || 'Weekly',
          })),
        ]);
      }
      if (res.extraction.pendingActivities?.length) {
        setTasks((prev) => [
          ...prev,
          ...res.extraction.pendingActivities.slice(0, 4).map((t) => ({
            title: t.title,
            description: t.description,
            dueDate: t.dueDate || '',
            priority: (['High', 'Medium', 'Low'].includes(t.priority) ? t.priority : 'Medium') as PriorityLevel,
            assignedTo: t.assignedTo || 'Unassigned',
            status: 'Not Started' as TaskStatus,
          })),
        ]);
      }
      toast.success(`Extracted knowledge from ${res.fileName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Document extraction failed');
    } finally {
      setExtracting(false);
    }
  };

  const runAiAnalysis = async () => {
    setAnalyzing(true);
    try {
      const result = await analyzeHandoverGapsWithAI({
        title,
        department,
        category,
        description,
        outgoingName,
        outgoingContact,
        successorName,
        successorContact,
        managerName,
        responsibilities,
        tasks,
        documents,
        dependencies,
      });
      setAiAnalysis({
        executiveSummary: result.executiveSummary,
        gaps: result.gaps.map((g) => ({
          ...g,
          severity: (['High', 'Medium', 'Low'].includes(g.severity) ? g.severity : 'Medium') as PriorityLevel,
        })),
      });
      toast.success('AI handover analysis complete');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'AI analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveHandover = async (status: 'draft' | 'in_review') => {
    if (!title.trim()) {
      toast.error('Please enter a handover title in Step 1');
      setStep(0);
      return;
    }
    const targetOrgId = organizationId || organizations[0]?.organizationId;
    if (!targetOrgId) {
      toast.error('Please create an organization in Settings first');
      return;
    }

    setSaving(true);
    try {
      const created = await createFullHandover({
        handover: {
          organizationId: targetOrgId,
          title: title.trim(),
          department: department.trim() || 'General',
          category: category.trim() || 'Role Transition',
          domainCategory,
          description: description.trim(),
          outgoingUserId: 'outgoing',
          outgoingName: outgoingName.trim() || 'Outgoing Member',
          outgoingContact: outgoingContact.trim(),
          successorUserId: 'successor',
          successorName: successorName.trim() || 'Incoming Successor',
          successorContact: successorContact.trim(),
          managerUserId: managerName.trim() ? 'manager' : '',
          managerName: managerName.trim(),
          status,
        },
        responsibilities: responsibilities.map((r) => ({
          title: r.title,
          description: r.description,
          priority: r.priority,
          frequency: r.frequency,
          status: 'Pending',
        })),
        tasks: tasks.map((t) => ({
          title: t.title,
          description: t.description,
          assignedTo: t.assignedTo || 'Unassigned',
          dueDate: t.dueDate,
          priority: t.priority,
          status: t.status,
          dependencies: [],
        })),
        documents: documents.map((d) => ({
          fileName: d.fileName,
          fileType: d.fileType,
          storagePath: d.storagePath,
          uploadedBy: outgoingName || 'Creator',
          extractedContent: d.extractedContent,
          verified: d.verified,
          reviewedBySuccessor: false,
        })),
        dependencies,
        gaps: (aiAnalysis?.gaps || []).map((g) => ({
          title: g.title,
          description: g.description,
          severity: g.severity,
          assignedOwner: g.assignedOwner || 'Unassigned',
          recommendation: g.recommendation,
          status: 'unresolved',
        })),
      });
      toast.success(
        status === 'draft'
          ? `Saved "${created.title}" as draft`
          : `Submitted "${created.title}" for review`,
      );
      navigate('/app/handovers');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save handover');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] tracking-tight">Create Smart Handover</h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          7-step continuity capture with configurable templates and AI completeness checks
        </p>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={`px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              step === idx
                ? 'bg-[#4338CA] text-white'
                : idx < step
                  ? 'bg-indigo-50 text-[#4338CA]'
                  : 'bg-white border border-slate-200 text-[#64748B]'
            }`}
          >
            {idx + 1}. {label}
          </button>
        ))}
      </div>

      <Card className="p-6 space-y-5">
        {step === 0 && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-[#111827]">Step 1: Basic Information</h2>
                <p className="text-xs text-[#64748B]">Optionally apply an organization-specific template.</p>
              </div>
              <Select
                className="sm:w-72"
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) applyTemplate(e.target.value);
                }}
              >
                <option value="">Apply organization template...</option>
                {ORGANIZATION_TEMPLATES.map((tpl) => (
                  <option key={tpl.templateId} value={tpl.templateId}>
                    {tpl.orgType}: {tpl.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#111827] mb-1">Handover Title *</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Annual Technical Fest Leadership Transfer"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Organization</label>
                <Select
                  value={organizationId}
                  onChange={(e) => {
                    setOrganizationId(e.target.value);
                    const found = organizations.find((o) => o.organizationId === e.target.value);
                    if (found) setDomainCategory(found.domainCategory);
                  }}
                >
                  {organizations.map((o) => (
                    <option key={o.organizationId} value={o.organizationId}>
                      {o.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Department</label>
                <Input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Events, Engineering, Finance..."
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Handover Category</label>
                <Input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Role Transition"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Domain Analytics Group</label>
                <Select
                  value={domainCategory}
                  onChange={(e) => setDomainCategory(e.target.value as DomainCategory)}
                >
                  <option value="Education">Education</option>
                  <option value="Employee">Employee</option>
                  <option value="Social Welfare">Social Welfare</option>
                  <option value="Organizations">Organizations</option>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#111827] mb-1">Description</label>
                <Textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Scope of responsibilities, ongoing initiatives, and transition goals..."
                />
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-[#111827]">Step 2: People &amp; Approvers</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Outgoing Member</label>
                <Input value={outgoingName} onChange={(e) => setOutgoingName(e.target.value)} placeholder="Rohan Kulkarni" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Outgoing Contact</label>
                <Input value={outgoingContact} onChange={(e) => setOutgoingContact(e.target.value)} placeholder="email or phone" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Successor</label>
                <Input value={successorName} onChange={(e) => setSuccessorName(e.target.value)} placeholder="Nisha Patel" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Successor Contact</label>
                <Input value={successorContact} onChange={(e) => setSuccessorContact(e.target.value)} placeholder="email or phone" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#111827] mb-1">Manager / Final Approver</label>
                <Input value={managerName} onChange={(e) => setManagerName(e.target.value)} placeholder="Dr. Kavitha Rao (Faculty Coordinator)" />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#111827]">Step 3: Responsibilities</h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setResponsibilities((prev) => [
                    ...prev,
                    { title: '', description: '', priority: 'Medium', frequency: 'Weekly' },
                  ])
                }
              >
                <Plus className="w-3.5 h-3.5" />
                Add Responsibility
              </Button>
            </div>
            {responsibilities.length === 0 && (
              <p className="text-xs text-[#64748B]">No responsibilities added yet. Click &ldquo;Add Responsibility&rdquo; or apply a template in Step 1.</p>
            )}
            <div className="space-y-3">
              {responsibilities.map((r, i) => (
                <div key={i} className="p-3 rounded-lg border border-slate-200 space-y-2">
                  <div className="flex gap-2">
                    <Input
                      value={r.title}
                      placeholder="Responsibility title"
                      onChange={(e) =>
                        setResponsibilities((prev) => prev.map((x, idx) => (idx === i ? { ...x, title: e.target.value } : x)))
                      }
                    />
                    <Select
                      className="w-32"
                      value={r.priority}
                      onChange={(e) =>
                        setResponsibilities((prev) =>
                          prev.map((x, idx) => (idx === i ? { ...x, priority: e.target.value as PriorityLevel } : x)),
                        )
                      }
                    >
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </Select>
                    <Input
                      className="w-36"
                      value={r.frequency}
                      placeholder="Weekly"
                      onChange={(e) =>
                        setResponsibilities((prev) => prev.map((x, idx) => (idx === i ? { ...x, frequency: e.target.value } : x)))
                      }
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setResponsibilities((prev) => prev.filter((_, idx) => idx !== i))}
                    >
                      <Trash2 className="w-4 h-4 text-[#DC2626]" />
                    </Button>
                  </div>
                  <Input
                    value={r.description}
                    placeholder="Operational details and frequency notes"
                    onChange={(e) =>
                      setResponsibilities((prev) => prev.map((x, idx) => (idx === i ? { ...x, description: e.target.value } : x)))
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#111827]">Step 4: Pending Activities</h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setTasks((prev) => [
                    ...prev,
                    {
                      title: '',
                      description: '',
                      dueDate: '',
                      priority: 'High',
                      assignedTo: successorName || 'Unassigned',
                      status: 'Not Started',
                    },
                  ])
                }
              >
                <Plus className="w-3.5 h-3.5" />
                Add Task
              </Button>
            </div>
            <div className="space-y-3">
              {tasks.map((t, i) => (
                <div key={i} className="p-3 rounded-lg border border-slate-200 grid sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-4">
                    <Input
                      value={t.title}
                      placeholder="Task name"
                      onChange={(e) =>
                        setTasks((prev) => prev.map((x, idx) => (idx === i ? { ...x, title: e.target.value } : x)))
                      }
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      value={t.assignedTo}
                      placeholder="Assigned person"
                      onChange={(e) =>
                        setTasks((prev) => prev.map((x, idx) => (idx === i ? { ...x, assignedTo: e.target.value } : x)))
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      type="date"
                      value={t.dueDate}
                      onChange={(e) =>
                        setTasks((prev) => prev.map((x, idx) => (idx === i ? { ...x, dueDate: e.target.value } : x)))
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Select
                      value={t.priority}
                      onChange={(e) =>
                        setTasks((prev) =>
                          prev.map((x, idx) => (idx === i ? { ...x, priority: e.target.value as PriorityLevel } : x)),
                        )
                      }
                    >
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </Select>
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setTasks((prev) => prev.filter((_, idx) => idx !== i))}
                    >
                      <Trash2 className="w-4 h-4 text-[#DC2626]" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-[#111827]">Step 5: Resources &amp; Documents</h2>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-dashed border-[#4338CA] bg-indigo-50/40 text-xs font-semibold text-[#4338CA] cursor-pointer hover:bg-indigo-50">
                <Upload className="w-4 h-4" />
                {extracting ? 'Extracting with Gemini AI...' : 'Upload PDF / DOCX / TXT / CSV / Image'}
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.docx,.txt,.csv,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadResource(f);
                  }}
                />
              </label>
            </div>
            <div className="flex gap-2">
              <Input
                value={resourceUrl}
                onChange={(e) => setResourceUrl(e.target.value)}
                placeholder="Add resource link or tool reference (e.g., https://drive.google.com/...)"
              />
              <Button
                variant="outline"
                onClick={() => {
                  if (!resourceUrl.trim()) return;
                  setDocuments((prev) => [
                    ...prev,
                    {
                      fileName: resourceUrl.trim(),
                      fileType: 'text/uri-list',
                      storagePath: resourceUrl.trim(),
                      extractedContent: `Linked operational resource: ${resourceUrl.trim()}`,
                      verified: true,
                    },
                  ]);
                  setResourceUrl('');
                }}
              >
                Add Link
              </Button>
            </div>
            <div className="space-y-2">
              {documents.map((d, i) => (
                <div key={i} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-[#111827]">{d.fileName}</div>
                    <div className="text-[#64748B] truncate max-w-lg">{d.extractedContent}</div>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDocuments((prev) => prev.filter((_, idx) => idx !== i))}
                  >
                    <Trash2 className="w-4 h-4 text-[#DC2626]" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#111827]">Step 6: Task Dependencies</h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setDependencies((prev) => [
                    ...prev,
                    {
                      sourceTitle: tasks[0]?.title || '',
                      targetTitle: tasks[1]?.title || '',
                      relationship: 'Blocks completion',
                      riskLevel: 'Medium',
                    },
                  ])
                }
              >
                <Plus className="w-3.5 h-3.5" />
                Add Dependency
              </Button>
            </div>
            <div className="space-y-2">
              {dependencies.map((dep, i) => (
                <div key={i} className="p-3 rounded-lg border border-slate-200 grid sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-3">
                    <Input
                      value={dep.sourceTitle}
                      placeholder="Upstream task"
                      onChange={(e) =>
                        setDependencies((prev) => prev.map((x, idx) => (idx === i ? { ...x, sourceTitle: e.target.value } : x)))
                      }
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      value={dep.targetTitle}
                      placeholder="Dependent task"
                      onChange={(e) =>
                        setDependencies((prev) => prev.map((x, idx) => (idx === i ? { ...x, targetTitle: e.target.value } : x)))
                      }
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      value={dep.relationship}
                      placeholder="Relationship"
                      onChange={(e) =>
                        setDependencies((prev) => prev.map((x, idx) => (idx === i ? { ...x, relationship: e.target.value } : x)))
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Select
                      value={dep.riskLevel}
                      onChange={(e) =>
                        setDependencies((prev) =>
                          prev.map((x, idx) => (idx === i ? { ...x, riskLevel: e.target.value as PriorityLevel } : x)),
                        )
                      }
                    >
                      <option value="High">High Risk</option>
                      <option value="Medium">Medium Risk</option>
                      <option value="Low">Low Risk</option>
                    </Select>
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <Button size="sm" variant="ghost" onClick={() => setDependencies((prev) => prev.filter((_, idx) => idx !== i))}>
                      <Trash2 className="w-4 h-4 text-[#DC2626]" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#111827]">Step 7: Generate AI Handover Analysis</h2>
                <p className="text-xs text-[#64748B]">Run Gemini AI completeness and risk verification before saving.</p>
              </div>
              <Button onClick={() => void runAiAnalysis()} disabled={analyzing}>
                <Sparkles className="w-4 h-4" />
                {analyzing ? 'Analyzing...' : 'Run AI Analysis'}
              </Button>
            </div>

            {aiAnalysis ? (
              <div className="space-y-3">
                <div className="p-4 rounded-lg bg-indigo-50/50 border border-indigo-100 text-xs text-[#111827]">
                  <div className="font-semibold text-[#4338CA] mb-1">Executive Summary</div>
                  {aiAnalysis.executiveSummary}
                </div>
                {aiAnalysis.gaps.map((g, idx) => (
                  <div key={idx} className="p-3 rounded-lg border border-slate-200 text-xs">
                    <div className="flex items-center justify-between font-semibold">
                      <span>{g.title}</span>
                      <span className={g.severity === 'High' ? 'text-[#DC2626]' : 'text-[#F59E0B]'}>{g.severity}</span>
                    </div>
                    <div className="text-[#64748B] mt-1">Recommended: {g.recommendation}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#64748B] py-4">
                Click &ldquo;Run AI Analysis&rdquo; to scan for missing owners, unclear approvers, and operational risks, or save directly below.
              </p>
            )}
          </div>
        )}

        {/* Wizard Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <Button
            variant="outline"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Button>

          <div className="flex items-center gap-2">
            <Button variant="outline" disabled={saving} onClick={() => void handleSaveHandover('draft')}>
              Save as Draft
            </Button>
            {step < STEPS.length - 1 ? (
              <Button onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
                Next Step
                <ChevronRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button disabled={saving} onClick={() => void handleSaveHandover('in_review')}>
                <CheckCircle2 className="w-4 h-4" />
                {saving ? 'Saving...' : 'Submit Handover'}
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

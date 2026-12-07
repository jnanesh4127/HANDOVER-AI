import React, { useMemo, useState } from 'react';
import {
  Background,
  Controls,
  type Edge,
  Handle,
  MarkerType,
  type Node,
  type NodeProps,
  Position,
  ReactFlow,
} from '@xyflow/react';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, Input, Select } from '../components/ui/Primitives.tsx';
import { useWorkspace } from '../contexts/WorkspaceContext.tsx';
import { explainDependencyRiskWithAI } from '../services/apiClient.ts';
import type { PriorityLevel } from '../types/handover.ts';

interface TaskNodeData extends Record<string, unknown> {
  label: string;
  subtitle: string;
  tone: 'green' | 'red' | 'amber' | 'slate' | 'indigo';
}

function DependencyTaskNode({ data }: NodeProps<Node<TaskNodeData>>) {
  const borderClass =
    data.tone === 'green'
      ? 'border-[#16A34A] bg-white'
      : data.tone === 'red'
        ? 'border-[#DC2626] bg-white'
        : data.tone === 'amber'
          ? 'border-[#F59E0B] bg-white'
          : data.tone === 'indigo'
            ? 'border-[#4338CA] ring-2 ring-[#4338CA]/15 bg-white'
            : 'border-slate-300 bg-white';

  const subColor =
    data.tone === 'green'
      ? 'text-[#16A34A]'
      : data.tone === 'red'
        ? 'text-[#DC2626]'
        : data.tone === 'amber'
          ? 'text-[#D97706]'
          : data.tone === 'indigo'
            ? 'text-[#4338CA]'
            : 'text-[#64748B]';

  return (
    <div className={`px-4 py-2.5 rounded-xl border-2 shadow-xs min-w-[175px] max-w-[210px] ${borderClass}`}>
      <Handle type="target" position={Position.Left} className="w-2 h-2 bg-slate-400" />
      <div className="text-xs font-semibold text-[#111827] leading-snug">{data.label}</div>
      <div className={`text-[11px] font-medium mt-0.5 ${subColor}`}>{data.subtitle}</div>
      <Handle type="source" position={Position.Right} className="w-2 h-2 bg-slate-400" />
    </div>
  );
}

const nodeTypes = { taskNode: DependencyTaskNode };

type FilterKey = 'All' | 'Completed' | 'Pending' | 'Blocked' | 'High risk';

export default function DependencyMapPage() {
  const {
    handovers,
    tasks,
    dependencies,
    selectedHandoverId,
    setSelectedHandoverId,
    addDependency,
    removeDependency,
  } = useWorkspace();

  const [filter, setFilter] = useState<FilterKey>('All');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [sourceId, setSourceId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [relationship, setRelationship] = useState('Blocks downstream work');
  const [riskLevel, setRiskLevel] = useState<PriorityLevel>('High');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiReport, setAiReport] = useState<{
    headline: string;
    explanation: string;
    affectedTasks: string[];
    mitigationSteps: string[];
    sourceNote: string;
  } | null>(null);

  const activeHandover = useMemo(
    () => handovers.find((h) => h.handoverId === selectedHandoverId) || handovers[0] || null,
    [handovers, selectedHandoverId],
  );

  const hTasks = useMemo(
    () => tasks.filter((t) => t.handoverId === activeHandover?.handoverId),
    [activeHandover?.handoverId, tasks],
  );

  const hDeps = useMemo(
    () => dependencies.filter((d) => d.handoverId === activeHandover?.handoverId),
    [activeHandover?.handoverId, dependencies],
  );

  const filteredTasks = useMemo(() => {
    return hTasks.filter((t) => {
      if (filter === 'All') return true;
      if (filter === 'Completed') return t.status === 'Completed';
      if (filter === 'Pending') return t.status === 'Not Started' || t.status === 'In Progress';
      if (filter === 'Blocked') return t.status === 'Blocked';
      if (filter === 'High risk') return t.status === 'Blocked' || t.priority === 'High' || t.assignedTo === 'Unassigned';
      return true;
    });
  }, [filter, hTasks]);

  const nodes: Node<TaskNodeData>[] = useMemo(() => {
    const visibleIds = new Set(filteredTasks.map((t) => t.taskId));
    const list: Node<TaskNodeData>[] = filteredTasks.map((t, index) => {
      const hasHighRisk = t.status === 'Blocked' || t.assignedTo === 'Unassigned';
      const tone: TaskNodeData['tone'] =
        t.status === 'Completed'
          ? 'green'
          : hasHighRisk
            ? 'red'
            : t.status === 'In Progress'
              ? 'amber'
              : 'slate';
      const subtitle =
        t.status === 'Blocked'
          ? 'Blocked · High risk'
          : t.assignedTo === 'Unassigned'
            ? 'No owner · High risk'
            : t.status;

      const col = index % 3;
      const row = Math.floor(index / 3);
      return {
        id: t.taskId,
        type: 'taskNode',
        position: { x: 40 + col * 245, y: 40 + row * 125 },
        data: { label: t.title, subtitle, tone },
      };
    });

    if (filter === 'All' && activeHandover) {
      list.push({
        id: 'target-milestone',
        type: 'taskNode',
        position: { x: 530, y: 170 },
        data: {
          label: activeHandover.title.split(' ').slice(0, 3).join(' '),
          subtitle: 'Target milestone',
          tone: 'indigo',
        },
      });
    }

    return list.filter((n) => n.id === 'target-milestone' || visibleIds.has(n.id));
  }, [activeHandover, filter, filteredTasks]);

  const edges: Edge[] = useMemo(() => {
    const nodeIds = new Set(nodes.map((n) => n.id));
    const base: Edge[] = hDeps
      .filter((d) => nodeIds.has(d.sourceTaskId) && nodeIds.has(d.targetTaskId))
      .map((d) => ({
        id: d.dependencyId,
        source: d.sourceTaskId,
        target: d.targetTaskId,
        label: d.relationship,
        animated: d.riskLevel === 'High',
        style: {
          stroke: d.riskLevel === 'High' ? '#DC2626' : '#64748B',
          strokeWidth: 2,
        },
        labelStyle: { fontSize: 10, fill: '#64748B' },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: d.riskLevel === 'High' ? '#DC2626' : '#64748B',
        },
      }));

    if (filter === 'All' && nodeIds.has('target-milestone') && hTasks.length > 0) {
      const promotion = hTasks.find((t) => t.title.toLowerCase().includes('promotion')) || hTasks[hTasks.length - 1];
      if (promotion && nodeIds.has(promotion.taskId)) {
        base.push({
          id: 'edge-milestone',
          source: promotion.taskId,
          target: 'target-milestone',
          style: { stroke: '#4338CA', strokeWidth: 2 },
          markerEnd: { type: MarkerType.ArrowClosed, color: '#4338CA' },
        });
      }
    }
    return base;
  }, [filter, hDeps, hTasks, nodes]);

  const selectedDepExplanation = useMemo(() => {
    if (aiReport) return aiReport;
    const focusTask =
      hTasks.find((t) => t.taskId === selectedTaskId) ||
      hTasks.find((t) => t.status === 'Blocked') ||
      hTasks[0];
    if (!focusTask) return null;
    const relatedDep = hDeps.find((d) => d.sourceTaskId === focusTask.taskId || d.targetTaskId === focusTask.taskId);
    const downstreamTitles = hDeps
      .filter((d) => d.sourceTaskId === focusTask.taskId)
      .map((d) => hTasks.find((t) => t.taskId === d.targetTaskId)?.title)
      .filter((x): x is string => Boolean(x));

    return {
      headline: `${focusTask.title} is ${focusTask.status}`,
      explanation:
        relatedDep?.aiExplanation ||
        `${focusTask.title} (${focusTask.priority} priority, owner: ${focusTask.assignedTo || 'Unassigned'}) directly impacts downstream milestone progress.`,
      affectedTasks: downstreamTitles,
      mitigationSteps: [
        focusTask.assignedTo === 'Unassigned'
          ? 'Assign a dedicated task owner immediately.'
          : `Confirm target completion with ${focusTask.assignedTo}.`,
      ],
      sourceNote: 'Derived from Handover tasks & dependency links. AI findings require human verification.',
    };
  }, [aiReport, hDeps, hTasks, selectedTaskId]);

  const handleAnalyzeWithAI = async () => {
    if (!activeHandover) return;
    setAiLoading(true);
    try {
      const res = await explainDependencyRiskWithAI({
        handoverTitle: activeHandover.title,
        tasks: hTasks.map((t) => ({ id: t.taskId, title: t.title, status: t.status, owner: t.assignedTo, dueDate: t.dueDate })),
        dependencies: hDeps,
      });
      setAiReport(res);
      toast.success('AI risk analysis updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Dependency risk analysis failed');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAddEdge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHandover || !sourceId || !targetId || sourceId === targetId) {
      toast.error('Select two distinct tasks to connect.');
      return;
    }
    await addDependency({
      handoverId: activeHandover.handoverId,
      organizationId: activeHandover.organizationId,
      sourceTaskId: sourceId,
      targetTaskId: targetId,
      relationship: relationship.trim() || 'Depends on',
      riskLevel,
    });
    toast.success('Dependency added to graph');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] tracking-tight">Dependency Map</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            {activeHandover?.title || 'Select a handover'} {activeHandover?.isSample ? '· sample data' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            className="w-64"
            value={activeHandover?.handoverId || ''}
            onChange={(e) => {
              setSelectedHandoverId(e.target.value);
              setAiReport(null);
            }}
          >
            {handovers.map((h) => (
              <option key={h.handoverId} value={h.handoverId}>
                {h.title}
              </option>
            ))}
          </Select>

          <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
            {(['All', 'Completed', 'Pending', 'Blocked', 'High risk'] as FilterKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  filter === key
                    ? 'bg-[#4338CA] text-white'
                    : 'text-[#64748B] hover:text-[#111827]'
                }`}
              >
                {key}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        {/* Interactive React Flow Graph */}
        <Card className="lg:col-span-8 h-[500px] overflow-hidden">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            fitView
            onNodeClick={(_evt, node) => {
              if (node.id !== 'target-milestone') {
                setSelectedTaskId(node.id);
                setAiReport(null);
              }
            }}
          >
            <Background gap={20} size={1} color="#E2E8F0" />
            <Controls />
          </ReactFlow>
        </Card>

        {/* Right: AI Risk Explanation & Add Dependency */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#111827]">AI risk explanation</h2>
              <Button size="sm" variant="outline" onClick={() => void handleAnalyzeWithAI()} disabled={aiLoading}>
                <Sparkles className="w-3.5 h-3.5 text-[#4338CA]" />
                {aiLoading ? 'Analyzing...' : 'Analyze Graph'}
              </Button>
            </div>

            {selectedDepExplanation ? (
              <div className="space-y-2.5 text-xs">
                <div className="font-semibold text-[#DC2626]">{selectedDepExplanation.headline}</div>
                <p className="text-[#111827] leading-relaxed">{selectedDepExplanation.explanation}</p>
                {selectedDepExplanation.affectedTasks.length > 0 && (
                  <div className="text-[#64748B]">
                    Downstream impacted:{' '}
                    <span className="font-medium text-[#111827]">
                      {selectedDepExplanation.affectedTasks.join(', ')}
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-100 text-[11px] text-[#64748B]">
                  {selectedDepExplanation.sourceNote}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#64748B]">Click a task node or analyze the graph to inspect bottlenecks.</p>
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#111827]">Connect Dependency</h3>
            <form onSubmit={handleAddEdge} className="space-y-2.5 text-xs">
              <Select value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
                <option value="">Select upstream task...</option>
                {hTasks.map((t) => (
                  <option key={t.taskId} value={t.taskId}>
                    {t.title}
                  </option>
                ))}
              </Select>
              <Select value={targetId} onChange={(e) => setTargetId(e.target.value)}>
                <option value="">Select dependent task...</option>
                {hTasks.map((t) => (
                  <option key={t.taskId} value={t.taskId}>
                    {t.title}
                  </option>
                ))}
              </Select>
              <div className="flex gap-2">
                <Input
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  placeholder="Relationship label"
                />
                <Select
                  className="w-28"
                  value={riskLevel}
                  onChange={(e) => setRiskLevel(e.target.value as PriorityLevel)}
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </Select>
              </div>
              <Button size="sm" type="submit" className="w-full">
                <Plus className="w-3.5 h-3.5" />
                Add Dependency Link
              </Button>
            </form>

            {hDeps.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-1.5 max-h-36 overflow-y-auto">
                {hDeps.map((d) => {
                  const s = hTasks.find((t) => t.taskId === d.sourceTaskId)?.title || d.sourceTaskId;
                  const tgt = hTasks.find((t) => t.taskId === d.targetTaskId)?.title || d.targetTaskId;
                  return (
                    <div key={d.dependencyId} className="flex items-center justify-between text-[11px] text-[#64748B]">
                      <span className="truncate">
                        {s} → {tgt}
                      </span>
                      <button
                        type="button"
                        onClick={() => void removeDependency(d.dependencyId)}
                        className="text-[#DC2626] hover:underline ml-2 shrink-0 cursor-pointer"
                        aria-label="Remove dependency"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import { Calendar, CheckSquare, Kanban, List, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, EmptyState, Input, Select } from '../components/ui/Primitives.tsx';
import { useWorkspace } from '../contexts/WorkspaceContext.tsx';
import type { PriorityLevel, TaskStatus } from '../types/handover.ts';

const STATUSES: TaskStatus[] = ['Not Started', 'In Progress', 'Blocked', 'Completed'];

export default function TaskManagementPage() {
  const {
    handovers,
    tasks,
    dependencies,
    selectedHandoverId,
    setSelectedHandoverId,
    addTask,
    updateTask,
  } = useWorkspace();

  const [view, setView] = useState<'kanban' | 'list' | 'calendar'>('kanban');
  const [filterText, setFilterText] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showAdd, setShowAdd] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newOwner, setNewOwner] = useState('');
  const [newDue, setNewDue] = useState('');
  const [newPriority, setNewPriority] = useState<PriorityLevel>('High');
  const [newDepId, setNewDepId] = useState('');

  const activeHandover = useMemo(
    () => handovers.find((h) => h.handoverId === selectedHandoverId) || handovers[0] || null,
    [handovers, selectedHandoverId],
  );

  const scopedTasks = useMemo(() => {
    return tasks
      .filter((t) => (!activeHandover ? true : t.handoverId === activeHandover.handoverId))
      .filter((t) => {
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (statusFilter !== 'all' && t.status !== statusFilter) return false;
        if (filterText.trim()) {
          const q = filterText.toLowerCase();
          return (
            t.title.toLowerCase().includes(q) ||
            t.assignedTo.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  }, [activeHandover, filterText, priorityFilter, statusFilter, tasks]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHandover || !newTitle.trim()) return;
    await addTask({
      handoverId: activeHandover.handoverId,
      organizationId: activeHandover.organizationId,
      title: newTitle.trim(),
      description: newDesc.trim(),
      assignedTo: newOwner.trim() || 'Unassigned',
      dueDate: newDue,
      priority: newPriority,
      status: 'Not Started',
      dependencies: newDepId ? [newDepId] : [],
    });
    setNewTitle('');
    setNewDesc('');
    setNewOwner('');
    setNewDue('');
    setNewDepId('');
    setShowAdd(false);
    toast.success('Task added');
  };

  const getTaskDependencySummary = (taskId: string) => {
    const blockedBy = dependencies
      .filter((d) => d.targetTaskId === taskId)
      .map((d) => tasks.find((t) => t.taskId === d.sourceTaskId)?.title)
      .filter(Boolean);
    return blockedBy;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] tracking-tight">Task Management</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Track pending activities, owners, deadlines, and upstream task dependencies
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            className="w-60"
            value={activeHandover?.handoverId || ''}
            onChange={(e) => setSelectedHandoverId(e.target.value)}
          >
            {handovers.map((h) => (
              <option key={h.handoverId} value={h.handoverId}>
                {h.title}
              </option>
            ))}
          </Select>

          <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
            <button
              type="button"
              onClick={() => setView('kanban')}
              className={`px-2.5 py-1 rounded text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                view === 'kanban' ? 'bg-[#4338CA] text-white' : 'text-[#64748B]'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              className={`px-2.5 py-1 rounded text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                view === 'list' ? 'bg-[#4338CA] text-white' : 'text-[#64748B]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setView('calendar')}
              className={`px-2.5 py-1 rounded text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                view === 'calendar' ? 'bg-[#4338CA] text-white' : 'text-[#64748B]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              Calendar
            </button>
          </div>

          <Button onClick={() => setShowAdd((v) => !v)}>
            <Plus className="w-4 h-4" />
            Add Task
          </Button>
        </div>
      </div>

      {/* Filters Bar */}
      <Card className="p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            className="pl-9"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter tasks by title or owner..."
          />
        </div>
        <Select className="w-36" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
          <option value="all">All Priorities</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </Select>
        <Select className="w-40" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
      </Card>

      {/* Add Task Form */}
      {showAdd && (
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-[#111827] mb-3">New Transition Task</h2>
          <form onSubmit={handleCreateTask} className="grid sm:grid-cols-6 gap-3">
            <div className="sm:col-span-2">
              <Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Task title *" required />
            </div>
            <div className="sm:col-span-1">
              <Input value={newOwner} onChange={(e) => setNewOwner(e.target.value)} placeholder="Owner" />
            </div>
            <div className="sm:col-span-1">
              <Input type="date" value={newDue} onChange={(e) => setNewDue(e.target.value)} />
            </div>
            <div className="sm:col-span-1">
              <Select value={newPriority} onChange={(e) => setNewPriority(e.target.value as PriorityLevel)}>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </Select>
            </div>
            <div className="sm:col-span-1 flex gap-2">
              <Button type="submit" className="w-full">Save</Button>
            </div>
            <div className="sm:col-span-4">
              <Input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Operational instructions / acceptance notes" />
            </div>
            <div className="sm:col-span-2">
              <Select value={newDepId} onChange={(e) => setNewDepId(e.target.value)}>
                <option value="">No prerequisite task</option>
                {scopedTasks.map((t) => (
                  <option key={t.taskId} value={t.taskId}>
                    Depends on: {t.title}
                  </option>
                ))}
              </Select>
            </div>
          </form>
        </Card>
      )}

      {scopedTasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="w-5 h-5" />}
          title="No tasks match current filters"
          description="Create a pending activity or clear filters to inspect handover tasks."
        />
      ) : view === 'kanban' ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
          {STATUSES.map((colStatus) => {
            const colTasks = scopedTasks.filter((t) => t.status === colStatus);
            return (
              <div key={colStatus} className="bg-slate-100/70 rounded-xl p-3 space-y-3 border border-slate-200/70">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-[#111827]">{colStatus}</span>
                  <span className="text-xs font-semibold text-[#64748B] tabular-nums">{colTasks.length}</span>
                </div>
                {colTasks.map((t) => {
                  const deps = getTaskDependencySummary(t.taskId);
                  return (
                    <Card key={t.taskId} className="p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-semibold text-[#111827]">{t.title}</div>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            t.priority === 'High'
                              ? 'text-[#DC2626]'
                              : t.priority === 'Medium'
                                ? 'text-[#D97706]'
                                : 'text-[#64748B]'
                          }`}
                        >
                          {t.priority}
                        </span>
                      </div>
                      {t.description && (
                        <p className="text-[11px] text-[#64748B] line-clamp-2">{t.description}</p>
                      )}
                      {deps.length > 0 && (
                        <div className="text-[11px] text-[#4338CA]">
                          Depends on: {deps.join(', ')}
                        </div>
                      )}
                      <div className="text-[11px] text-[#64748B] flex items-center justify-between pt-1 border-t border-slate-100">
                        <span className={t.assignedTo === 'Unassigned' ? 'text-[#DC2626] font-medium' : ''}>
                          {t.assignedTo || 'Unassigned'}
                        </span>
                        <span className="tabular-nums">{t.dueDate || 'No date'}</span>
                      </div>
                      <Select
                        className="h-7 text-[11px]"
                        value={t.status}
                        onChange={(e) =>
                          void updateTask(
                            t.taskId,
                            { status: e.target.value as TaskStatus },
                            `Updated "${t.title}" status to ${e.target.value}`,
                          )
                        }
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </Select>
                    </Card>
                  );
                })}
              </div>
            );
          })}
        </div>
      ) : view === 'list' ? (
        <Card className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[#64748B] bg-slate-50/70">
                <th className="py-3 px-4 font-semibold">Task</th>
                <th className="py-3 px-4 font-semibold">Assigned Owner</th>
                <th className="py-3 px-4 font-semibold">Priority</th>
                <th className="py-3 px-4 font-semibold">Due Date</th>
                <th className="py-3 px-4 font-semibold">Dependencies</th>
                <th className="py-3 px-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedTasks.map((t) => {
                const deps = getTaskDependencySummary(t.taskId);
                return (
                  <tr key={t.taskId} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 font-medium text-[#111827]">{t.title}</td>
                    <td className="py-3 px-4 text-[#64748B]">{t.assignedTo || 'Unassigned'}</td>
                    <td className="py-3 px-4 font-semibold">{t.priority}</td>
                    <td className="py-3 px-4 tabular-nums text-[#64748B]">{t.dueDate || '—'}</td>
                    <td className="py-3 px-4 text-[#4338CA]">{deps.length ? deps.join(', ') : 'None'}</td>
                    <td className="py-3 px-4">
                      <Select
                        className="h-7 text-xs w-32"
                        value={t.status}
                        onChange={(e) =>
                          void updateTask(
                            t.taskId,
                            { status: e.target.value as TaskStatus },
                            `Updated "${t.title}" status to ${e.target.value}`,
                          )
                        }
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </Select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {scopedTasks.map((t) => (
            <Card key={t.taskId} className="p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-[#4338CA] tabular-nums">
                  {t.dueDate || 'Unscheduled'}
                </span>
                <span className="font-semibold text-[#64748B]">{t.status}</span>
              </div>
              <div className="text-sm font-semibold text-[#111827]">{t.title}</div>
              <div className="text-xs text-[#64748B]">
                Owner: {t.assignedTo || 'Unassigned'} · {t.priority}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

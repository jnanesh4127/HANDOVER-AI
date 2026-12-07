import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createDemoSeedState, type WorkspaceSeedState } from '../data/demoSeed.ts';
import {
  createActivityLogInFirestore,
  createApprovalInFirestore,
  createChatMessageInFirestore,
  createDependencyInFirestore,
  createDocumentInFirestore,
  createGapInFirestore,
  createHandoverInFirestore,
  createNotificationInFirestore,
  createOrganizationInFirestore,
  createPracticeResultInFirestore,
  createResponsibilityInFirestore,
  createTaskInFirestore,
  deleteDependencyInFirestore,
  fetchWorkspaceFromFirestore,
  markNotificationReadInFirestore,
  seedDemoIntoFirestore,
  updateDocumentInFirestore,
  updateGapInFirestore,
  updateHandoverInFirestore,
  updateResponsibilityInFirestore,
  updateTaskInFirestore,
  uploadFileToFirebaseStorage,
} from '../services/firestoreService.ts';
import type {
  ActivityLog,
  Approval,
  ChatMessage,
  Handover,
  HandoverDocument,
  HandoverTask,
  KnowledgeGap,
  NotificationItem,
  Organization,
  PracticeResult,
  Responsibility,
  TaskDependency,
} from '../types/handover.ts';
import { computeCompletenessMetrics, computeReadinessMetrics } from '../utils/completeness.ts';
import { useAuth } from './AuthContext.tsx';

const DEMO_DATA_KEY = 'handover_ai_workspace_v1';

interface WorkspaceContextValue extends WorkspaceSeedState {
  loading: boolean;
  error: string | null;
  selectedOrgId: string;
  setSelectedOrgId: (id: string) => void;
  selectedHandoverId: string;
  setSelectedHandoverId: (id: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  activeOrganization: Organization | null;
  activeHandover: Handover | null;
  refreshWorkspace: () => Promise<void>;
  resetDemoWorkspace: () => void;
  seedCloudDemo: () => Promise<void>;
  createOrganization: (org: Omit<Organization, 'organizationId' | 'ownerId' | 'adminIds' | 'memberIds' | 'createdAt'>) => Promise<Organization>;
  createFullHandover: (input: {
    handover: Omit<Handover, 'handoverId' | 'ownerId' | 'authorizedUids' | 'completenessScore' | 'readinessScore' | 'riskScore' | 'successorAccepted' | 'createdAt' | 'updatedAt'>;
    responsibilities: Array<Omit<Responsibility, 'responsibilityId' | 'handoverId' | 'organizationId' | 'ownerId' | 'authorizedUids' | 'createdAt'>>;
    tasks: Array<Omit<HandoverTask, 'taskId' | 'handoverId' | 'organizationId' | 'ownerId' | 'authorizedUids' | 'acknowledgedBySuccessor' | 'createdAt' | 'updatedAt'>>;
    documents: Array<Omit<HandoverDocument, 'documentId' | 'handoverId' | 'organizationId' | 'ownerId' | 'authorizedUids' | 'createdAt'>>;
    dependencies: Array<{ sourceTitle: string; targetTitle: string; relationship: string; riskLevel: 'Low' | 'Medium' | 'High' }>;
    gaps: Array<Omit<KnowledgeGap, 'gapId' | 'handoverId' | 'organizationId' | 'ownerId' | 'authorizedUids' | 'createdAt' | 'updatedAt'>>;
  }) => Promise<Handover>;
  updateHandover: (handoverId: string, patch: Partial<Handover>, logAction?: string) => Promise<void>;
  updateTask: (taskId: string, patch: Partial<HandoverTask>, logAction?: string) => Promise<void>;
  addTask: (task: Omit<HandoverTask, 'taskId' | 'ownerId' | 'authorizedUids' | 'acknowledgedBySuccessor' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateResponsibilityStatus: (id: string, status: Responsibility['status']) => Promise<void>;
  addDocumentRecord: (docInput: Omit<HandoverDocument, 'documentId' | 'ownerId' | 'authorizedUids' | 'createdAt'>, rawFile?: File) => Promise<void>;
  markDocumentReviewed: (documentId: string) => Promise<void>;
  addDependency: (dep: Omit<TaskDependency, 'dependencyId' | 'ownerId' | 'authorizedUids' | 'createdAt'>) => Promise<void>;
  removeDependency: (dependencyId: string) => Promise<void>;
  resolveGap: (gapId: string, status: 'resolved' | 'unresolved', assignedOwner?: string) => Promise<void>;
  replaceGapsForHandover: (handoverId: string, orgId: string, gaps: Array<Omit<KnowledgeGap, 'gapId' | 'handoverId' | 'organizationId' | 'ownerId' | 'authorizedUids' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  submitApprovalAction: (params: {
    handoverId: string;
    stage: Approval['stage'];
    decision: Approval['decision'];
    comments: string;
    newStatus: Handover['status'];
  }) => Promise<void>;
  saveChatMessage: (msg: Omit<ChatMessage, 'messageId' | 'userId' | 'authorizedUids' | 'createdAt'>) => Promise<void>;
  savePracticeResult: (res: Omit<PracticeResult, 'resultId' | 'userId' | 'authorizedUids' | 'createdAt'>) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  addActivityLog: (action: string, handoverId?: string, organizationId?: string, category?: string) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function recalculateHandoverScores(state: WorkspaceSeedState, handoverId: string): WorkspaceSeedState {
  const target = state.handovers.find((h) => h.handoverId === handoverId);
  if (!target) return state;

  const comp = computeCompletenessMetrics(
    target,
    state.responsibilities,
    state.tasks,
    state.documents,
    state.dependencies,
    state.knowledgeGaps,
  );
  const ready = computeReadinessMetrics(
    target,
    state.responsibilities,
    state.tasks,
    state.documents,
    state.practiceResults,
  );

  const unresolvedHigh = state.knowledgeGaps.filter(
    (g) => g.handoverId === handoverId && g.status === 'unresolved' && g.severity === 'High',
  ).length;
  const blockedTasks = state.tasks.filter(
    (t) => t.handoverId === handoverId && t.status === 'Blocked',
  ).length;
  const riskScore = Number(
    Math.min(10, Math.max(1.2, (100 - comp.score) / 14 + unresolvedHigh * 1.4 + blockedTasks * 1.2)).toFixed(1),
  );

  return {
    ...state,
    handovers: state.handovers.map((h) =>
      h.handoverId === handoverId
        ? {
            ...h,
            completenessScore: comp.score,
            readinessScore: ready.score,
            riskScore,
            updatedAt: new Date().toISOString(),
          }
        : h,
    ),
  };
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { profile, firebaseUser, isDemoMode, authReady } = useAuth();
  const [state, setState] = useState<WorkspaceSeedState>(() => createDemoSeedState('demo-user'));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrgId, setSelectedOrgId] = useState<string>('all');
  const [selectedHandoverId, setSelectedHandoverId] = useState<string>('ho-fest-2026');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const persistDemo = useCallback(
    (next: WorkspaceSeedState) => {
      if (isDemoMode) {
        try {
          localStorage.setItem(DEMO_DATA_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota issues
        }
      }
    },
    [isDemoMode],
  );

  const updateState = useCallback(
    (updater: (prev: WorkspaceSeedState) => WorkspaceSeedState) => {
      setState((prev) => {
        const next = updater(prev);
        persistDemo(next);
        return next;
      });
    },
    [persistDemo],
  );

  const refreshWorkspace = useCallback(async () => {
    if (!authReady) return;
    setError(null);

    if (isDemoMode || !firebaseUser) {
      try {
        const saved = localStorage.getItem(DEMO_DATA_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as WorkspaceSeedState;
          if (parsed && Array.isArray(parsed.handovers)) {
            setState(parsed);
            if (parsed.handovers.length > 0 && !parsed.handovers.some((h) => h.handoverId === selectedHandoverId)) {
              setSelectedHandoverId(parsed.handovers[0].handoverId);
            }
            return;
          }
        }
      } catch {
        // Fallback to fresh demo seed
      }
      const fresh = createDemoSeedState('demo-user');
      setState(fresh);
      localStorage.setItem(DEMO_DATA_KEY, JSON.stringify(fresh));
      return;
    }

    if (!firebaseUser.emailVerified) {
      setState({
        organizations: [],
        handovers: [],
        responsibilities: [],
        tasks: [],
        documents: [],
        dependencies: [],
        knowledgeGaps: [],
        approvals: [],
        chatMessages: [],
        activityLogs: [],
        practiceResults: [],
        notifications: [],
      });
      return;
    }

    setLoading(true);
    try {
      const live = await fetchWorkspaceFromFirestore(firebaseUser.uid);
      setState(live);
      if (live.handovers.length > 0) {
        setSelectedHandoverId((cur) =>
          live.handovers.some((h) => h.handoverId === cur) ? cur : live.handovers[0].handoverId,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workspace data');
    } finally {
      setLoading(false);
    }
  }, [authReady, firebaseUser, isDemoMode, selectedHandoverId]);

  useEffect(() => {
    void refreshWorkspace();
  }, [refreshWorkspace]);

  const resetDemoWorkspace = () => {
    const fresh = createDemoSeedState(profile?.uid || 'demo-user');
    setState(fresh);
    localStorage.setItem(DEMO_DATA_KEY, JSON.stringify(fresh));
    setSelectedOrgId('all');
    setSelectedHandoverId('ho-fest-2026');
  };

  const seedCloudDemo = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      await seedDemoIntoFirestore(firebaseUser.uid, profile?.name || 'Organization Admin');
      await refreshWorkspace();
    } finally {
      setLoading(false);
    }
  };

  const activeOrganization = useMemo(() => {
    if (selectedOrgId === 'all') return state.organizations[0] || null;
    return state.organizations.find((o) => o.organizationId === selectedOrgId) || state.organizations[0] || null;
  }, [selectedOrgId, state.organizations]);

  const activeHandover = useMemo(() => {
    return state.handovers.find((h) => h.handoverId === selectedHandoverId) || state.handovers[0] || null;
  }, [selectedHandoverId, state.handovers]);

  const uid = profile?.uid || 'demo-user';
  const userName = profile?.name || 'Nisha Patel';
  const isLiveCloud = Boolean(firebaseUser && firebaseUser.emailVerified && !isDemoMode);

  const addActivityLog = async (
    action: string,
    handoverId?: string,
    organizationId?: string,
    category = 'general',
  ) => {
    const orgId = organizationId || activeOrganization?.organizationId || 'org-seshadripuram';
    const log: ActivityLog = {
      logId: makeId('log'),
      organizationId: orgId,
      handoverId,
      userId: uid,
      userName,
      authorizedUids: [uid],
      action,
      category,
      timestamp: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      activityLogs: [log, ...prev.activityLogs],
    }));
    if (isLiveCloud) {
      await createActivityLogInFirestore(log);
    }
  };

  const createOrganization: WorkspaceContextValue['createOrganization'] = async (input) => {
    const org: Organization = {
      ...input,
      organizationId: makeId('org'),
      ownerId: uid,
      adminIds: [uid],
      memberIds: [uid],
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      organizations: [org, ...prev.organizations],
    }));
    setSelectedOrgId(org.organizationId);
    if (isLiveCloud) {
      await createOrganizationInFirestore(org, userName);
    }
    await addActivityLog(`Created organization ${org.name}`, undefined, org.organizationId, 'org');
    return org;
  };

  const createFullHandover: WorkspaceContextValue['createFullHandover'] = async (input) => {
    const nowIso = new Date().toISOString();
    const handoverId = makeId('ho');
    const orgId = input.handover.organizationId;

    const newHandover: Handover = {
      ...input.handover,
      handoverId,
      ownerId: uid,
      authorizedUids: [uid],
      completenessScore: 50,
      readinessScore: 0,
      riskScore: 4.0,
      successorAccepted: false,
      dependenciesUnderstood: false,
      contactsIdentifiedCount: input.handover.outgoingContact ? 2 : 1,
      expectedDocumentsCount: Math.max(4, input.documents.length),
      expectedContactsCount: 4,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const newResps: Responsibility[] = input.responsibilities.map((r) => ({
      ...r,
      responsibilityId: makeId('resp'),
      handoverId,
      organizationId: orgId,
      ownerId: uid,
      authorizedUids: [uid],
      createdAt: nowIso,
    }));

    const newTasks: HandoverTask[] = input.tasks.map((t) => ({
      ...t,
      taskId: makeId('task'),
      handoverId,
      organizationId: orgId,
      ownerId: uid,
      authorizedUids: [uid],
      acknowledgedBySuccessor: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    }));

    const newDocs: HandoverDocument[] = input.documents.map((d) => ({
      ...d,
      documentId: makeId('doc'),
      handoverId,
      organizationId: orgId,
      ownerId: uid,
      authorizedUids: [uid],
      createdAt: nowIso,
    }));

    const newDeps: TaskDependency[] = input.dependencies.map((dep) => {
      const src = newTasks.find((t) => t.title.toLowerCase() === dep.sourceTitle.toLowerCase());
      const tgt = newTasks.find((t) => t.title.toLowerCase() === dep.targetTitle.toLowerCase());
      return {
        dependencyId: makeId('dep'),
        handoverId,
        organizationId: orgId,
        ownerId: uid,
        authorizedUids: [uid],
        sourceTaskId: src?.taskId || newTasks[0]?.taskId || 'task-src',
        targetTaskId: tgt?.taskId || newTasks[1]?.taskId || 'task-tgt',
        relationship: dep.relationship,
        riskLevel: dep.riskLevel,
        createdAt: nowIso,
      };
    });

    const newGaps: KnowledgeGap[] = input.gaps.map((g) => ({
      ...g,
      gapId: makeId('gap'),
      handoverId,
      organizationId: orgId,
      ownerId: uid,
      authorizedUids: [uid],
      createdAt: nowIso,
      updatedAt: nowIso,
    }));

    updateState((prev) => {
      const merged: WorkspaceSeedState = {
        ...prev,
        handovers: [newHandover, ...prev.handovers],
        responsibilities: [...newResps, ...prev.responsibilities],
        tasks: [...newTasks, ...prev.tasks],
        documents: [...newDocs, ...prev.documents],
        dependencies: [...newDeps, ...prev.dependencies],
        knowledgeGaps: [...newGaps, ...prev.knowledgeGaps],
      };
      return recalculateHandoverScores(merged, handoverId);
    });
    setSelectedHandoverId(handoverId);

    if (isLiveCloud) {
      await createHandoverInFirestore(newHandover);
      for (const r of newResps) await createResponsibilityInFirestore(r);
      for (const t of newTasks) await createTaskInFirestore(t);
      for (const d of newDocs) await createDocumentInFirestore(d);
      for (const dep of newDeps) await createDependencyInFirestore(dep);
      for (const g of newGaps) await createGapInFirestore(g);
    }

    await addActivityLog(`Created handover "${newHandover.title}"`, handoverId, orgId, 'handover');
    return newHandover;
  };

  const updateHandover = async (handoverId: string, patch: Partial<Handover>, logAction?: string) => {
    updateState((prev) => {
      const next: WorkspaceSeedState = {
        ...prev,
        handovers: prev.handovers.map((h) =>
          h.handoverId === handoverId ? { ...h, ...patch, updatedAt: new Date().toISOString() } : h,
        ),
      };
      return recalculateHandoverScores(next, handoverId);
    });
    if (isLiveCloud) {
      await updateHandoverInFirestore(handoverId, patch);
    }
    if (logAction) {
      const h = state.handovers.find((x) => x.handoverId === handoverId);
      await addActivityLog(logAction, handoverId, h?.organizationId, 'handover');
    }
  };

  const updateTask = async (taskId: string, patch: Partial<HandoverTask>, logAction?: string) => {
    const existingTask = state.tasks.find((t) => t.taskId === taskId);
    updateState((prev) => {
      const next: WorkspaceSeedState = {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.taskId === taskId ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t,
        ),
      };
      return existingTask ? recalculateHandoverScores(next, existingTask.handoverId) : next;
    });
    if (isLiveCloud) {
      await updateTaskInFirestore(taskId, patch);
    }
    if (logAction && existingTask) {
      await addActivityLog(logAction, existingTask.handoverId, existingTask.organizationId, 'task');
    }
  };

  const addTask = async (
    taskInput: Omit<HandoverTask, 'taskId' | 'ownerId' | 'authorizedUids' | 'acknowledgedBySuccessor' | 'createdAt' | 'updatedAt'>,
  ) => {
    const nowIso = new Date().toISOString();
    const newTask: HandoverTask = {
      ...taskInput,
      taskId: makeId('task'),
      ownerId: uid,
      authorizedUids: [uid],
      acknowledgedBySuccessor: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    updateState((prev) => {
      const next: WorkspaceSeedState = { ...prev, tasks: [newTask, ...prev.tasks] };
      return recalculateHandoverScores(next, newTask.handoverId);
    });
    if (isLiveCloud) {
      await createTaskInFirestore(newTask);
    }
    await addActivityLog(`Added task "${newTask.title}"`, newTask.handoverId, newTask.organizationId, 'task');
  };

  const updateResponsibilityStatus = async (id: string, status: Responsibility['status']) => {
    const resp = state.responsibilities.find((r) => r.responsibilityId === id);
    updateState((prev) => {
      const next: WorkspaceSeedState = {
        ...prev,
        responsibilities: prev.responsibilities.map((r) =>
          r.responsibilityId === id ? { ...r, status } : r,
        ),
      };
      return resp ? recalculateHandoverScores(next, resp.handoverId) : next;
    });
    if (isLiveCloud) {
      await updateResponsibilityInFirestore(id, status);
    }
    if (resp) {
      await addActivityLog(`Marked responsibility "${resp.title}" as ${status}`, resp.handoverId, resp.organizationId, 'readiness');
    }
  };

  const addDocumentRecord = async (
    docInput: Omit<HandoverDocument, 'documentId' | 'ownerId' | 'authorizedUids' | 'createdAt'>,
    rawFile?: File,
  ) => {
    let storagePath = docInput.storagePath;
    if (isLiveCloud && rawFile) {
      storagePath = await uploadFileToFirebaseStorage(docInput.organizationId, docInput.handoverId, rawFile);
    }
    const newDoc: HandoverDocument = {
      ...docInput,
      storagePath,
      documentId: makeId('doc'),
      ownerId: uid,
      authorizedUids: [uid],
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => {
      const next: WorkspaceSeedState = { ...prev, documents: [newDoc, ...prev.documents] };
      return recalculateHandoverScores(next, newDoc.handoverId);
    });
    if (isLiveCloud) {
      await createDocumentInFirestore(newDoc);
    }
    await addActivityLog(`Verified and saved document "${newDoc.fileName}"`, newDoc.handoverId, newDoc.organizationId, 'document');
  };

  const markDocumentReviewed = async (documentId: string) => {
    const d = state.documents.find((x) => x.documentId === documentId);
    updateState((prev) => {
      const next: WorkspaceSeedState = {
        ...prev,
        documents: prev.documents.map((docItem) =>
          docItem.documentId === documentId ? { ...docItem, reviewedBySuccessor: true } : docItem,
        ),
      };
      return d ? recalculateHandoverScores(next, d.handoverId) : next;
    });
    if (isLiveCloud) {
      await updateDocumentInFirestore(documentId, { reviewedBySuccessor: true });
    }
    if (d) {
      await addActivityLog(`Successor reviewed and verified "${d.fileName}"`, d.handoverId, d.organizationId, 'readiness');
    }
  };

  const addDependency = async (
    depInput: Omit<TaskDependency, 'dependencyId' | 'ownerId' | 'authorizedUids' | 'createdAt'>,
  ) => {
    const dep: TaskDependency = {
      ...depInput,
      dependencyId: makeId('dep'),
      ownerId: uid,
      authorizedUids: [uid],
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => {
      const next: WorkspaceSeedState = { ...prev, dependencies: [dep, ...prev.dependencies] };
      return recalculateHandoverScores(next, dep.handoverId);
    });
    if (isLiveCloud) {
      await createDependencyInFirestore(dep);
    }
    await addActivityLog(`Linked dependency: ${dep.relationship}`, dep.handoverId, dep.organizationId, 'dependency');
  };

  const removeDependency = async (dependencyId: string) => {
    const existing = state.dependencies.find((d) => d.dependencyId === dependencyId);
    updateState((prev) => {
      const next: WorkspaceSeedState = {
        ...prev,
        dependencies: prev.dependencies.filter((d) => d.dependencyId !== dependencyId),
      };
      return existing ? recalculateHandoverScores(next, existing.handoverId) : next;
    });
    if (isLiveCloud) {
      await deleteDependencyInFirestore(dependencyId);
    }
  };

  const resolveGap = async (gapId: string, status: 'resolved' | 'unresolved', assignedOwner?: string) => {
    const g = state.knowledgeGaps.find((x) => x.gapId === gapId);
    updateState((prev) => {
      const next: WorkspaceSeedState = {
        ...prev,
        knowledgeGaps: prev.knowledgeGaps.map((item) =>
          item.gapId === gapId
            ? { ...item, status, assignedOwner: assignedOwner ?? item.assignedOwner, updatedAt: new Date().toISOString() }
            : item,
        ),
      };
      return g ? recalculateHandoverScores(next, g.handoverId) : next;
    });
    if (isLiveCloud) {
      await updateGapInFirestore(gapId, { status, assignedOwner });
    }
    if (g) {
      await addActivityLog(
        `${status === 'resolved' ? 'Resolved' : 'Reopened'} knowledge gap "${g.title}"`,
        g.handoverId,
        g.organizationId,
        'ai',
      );
    }
  };

  const replaceGapsForHandover = async (
    handoverId: string,
    orgId: string,
    newGapsInput: Array<Omit<KnowledgeGap, 'gapId' | 'handoverId' | 'organizationId' | 'ownerId' | 'authorizedUids' | 'createdAt' | 'updatedAt'>>,
  ) => {
    const nowIso = new Date().toISOString();
    const created: KnowledgeGap[] = newGapsInput.map((g) => ({
      ...g,
      gapId: makeId('gap'),
      handoverId,
      organizationId: orgId,
      ownerId: uid,
      authorizedUids: [uid],
      createdAt: nowIso,
      updatedAt: nowIso,
    }));

    updateState((prev) => {
      const resolvedKeep = prev.knowledgeGaps.filter((g) => g.handoverId === handoverId && g.status === 'resolved');
      const others = prev.knowledgeGaps.filter((g) => g.handoverId !== handoverId);
      const next: WorkspaceSeedState = {
        ...prev,
        knowledgeGaps: [...created, ...resolvedKeep, ...others],
      };
      return recalculateHandoverScores(next, handoverId);
    });

    if (isLiveCloud) {
      for (const g of created) await createGapInFirestore(g);
    }
    await addActivityLog(`Reanalyzed knowledge gaps (${created.length} findings)`, handoverId, orgId, 'ai');
  };

  const submitApprovalAction: WorkspaceContextValue['submitApprovalAction'] = async ({
    handoverId,
    stage,
    decision,
    comments,
    newStatus,
  }) => {
    const h = state.handovers.find((x) => x.handoverId === handoverId);
    if (!h) return;

    const approval: Approval = {
      approvalId: makeId('app'),
      handoverId,
      organizationId: h.organizationId,
      ownerId: uid,
      authorizedUids: [uid],
      reviewerId: uid,
      reviewerName: userName,
      stage,
      decision,
      comments,
      createdAt: new Date().toISOString(),
    };

    const patch: Partial<Handover> = {
      status: newStatus,
      ...(stage === 'successor_acknowledged'
        ? { successorAccepted: true, successorAcceptedAt: new Date().toISOString() }
        : {}),
    };

    updateState((prev) => {
      const next: WorkspaceSeedState = {
        ...prev,
        approvals: [approval, ...prev.approvals],
        handovers: prev.handovers.map((item) =>
          item.handoverId === handoverId ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item,
        ),
      };
      return recalculateHandoverScores(next, handoverId);
    });

    if (isLiveCloud) {
      await createApprovalInFirestore(approval);
      await updateHandoverInFirestore(handoverId, patch);
    }

    const notif: NotificationItem = {
      notificationId: makeId('notif'),
      organizationId: h.organizationId,
      userId: uid,
      handoverId,
      title: `${decision}: ${h.title}`,
      message: comments || `Handover moved to ${newStatus}`,
      type: 'approval',
      read: false,
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({ ...prev, notifications: [notif, ...prev.notifications] }));
    if (isLiveCloud) await createNotificationInFirestore(notif);

    await addActivityLog(`${decision} "${h.title}" — ${comments}`, handoverId, h.organizationId, 'approval');
  };

  const saveChatMessage = async (
    msgInput: Omit<ChatMessage, 'messageId' | 'userId' | 'authorizedUids' | 'createdAt'>,
  ) => {
    const msg: ChatMessage = {
      ...msgInput,
      messageId: makeId('msg'),
      userId: uid,
      authorizedUids: [uid],
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({ ...prev, chatMessages: [...prev.chatMessages, msg] }));
    if (isLiveCloud) {
      await createChatMessageInFirestore(msg);
    }
  };

  const savePracticeResult = async (
    resInput: Omit<PracticeResult, 'resultId' | 'userId' | 'authorizedUids' | 'createdAt'>,
  ) => {
    const result: PracticeResult = {
      ...resInput,
      resultId: makeId('quiz'),
      userId: uid,
      authorizedUids: [uid],
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => {
      const next: WorkspaceSeedState = {
        ...prev,
        practiceResults: [result, ...prev.practiceResults],
      };
      return recalculateHandoverScores(next, result.handoverId);
    });
    if (isLiveCloud) {
      await createPracticeResultInFirestore(result);
    }
    await addActivityLog(
      `Completed successor readiness assessment with ${result.score}%`,
      result.handoverId,
      result.organizationId,
      'readiness',
    );
  };

  const markNotificationRead = async (notificationId: string) => {
    updateState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.notificationId === notificationId ? { ...n, read: true } : n,
      ),
    }));
    if (isLiveCloud) {
      await markNotificationReadInFirestore(notificationId);
    }
  };

  return (
    <WorkspaceContext.Provider
      value={{
        ...state,
        loading,
        error,
        selectedOrgId,
        setSelectedOrgId,
        selectedHandoverId,
        setSelectedHandoverId,
        searchQuery,
        setSearchQuery,
        activeOrganization,
        activeHandover,
        refreshWorkspace,
        resetDemoWorkspace,
        seedCloudDemo,
        createOrganization,
        createFullHandover,
        updateHandover,
        updateTask,
        addTask,
        updateResponsibilityStatus,
        addDocumentRecord,
        markDocumentReviewed,
        addDependency,
        removeDependency,
        resolveGap,
        replaceGapsForHandover,
        submitApprovalAction,
        saveChatMessage,
        savePracticeResult,
        markNotificationRead,
        addActivityLog,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}

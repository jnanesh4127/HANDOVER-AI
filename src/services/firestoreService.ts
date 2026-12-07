import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { createDemoSeedState } from '../data/demoSeed.ts';
import { OperationType, db, handleFirestoreError, storage } from '../firebase/config.ts';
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
  UserProfile,
} from '../types/handover.ts';

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function syncUserProfileToFirestore(profile: UserProfile): Promise<void> {
  const publicPath = `users/${profile.uid}`;
  const privatePath = `users/${profile.uid}/private/info`;
  const roleForFirestore =
    profile.role === 'Super Admin' ? 'Organization Admin' : profile.role;

  try {
    const publicRef = doc(db, 'users', profile.uid);
    const existingPublic = await getDoc(publicRef);
    if (!existingPublic.exists()) {
      await setDoc(publicRef, {
        uid: profile.uid,
        name: profile.name.slice(0, 120),
        profilePhoto: (profile.profilePhoto || '').slice(0, 1000),
        role: roleForFirestore,
        department: (profile.department || 'General').slice(0, 100),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(publicRef, {
        name: profile.name.slice(0, 120),
        profilePhoto: (profile.profilePhoto || '').slice(0, 1000),
        department: (profile.department || 'General').slice(0, 100),
        updatedAt: serverTimestamp(),
      });
    }

    const privateRef = doc(db, 'users', profile.uid, 'private', 'info');
    const existingPrivate = await getDoc(privateRef);
    if (!existingPrivate.exists()) {
      await setDoc(privateRef, {
        uid: profile.uid,
        email: profile.email.slice(0, 254),
        organizationIds: profile.organizationIds.slice(0, 25),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${publicPath} | ${privatePath}`);
  }
}

export async function fetchWorkspaceFromFirestore(uid: string) {
  try {
    const [
      orgSnap,
      handoverSnap,
      respSnap,
      taskSnap,
      docSnap,
      depSnap,
      gapSnap,
      appSnap,
      chatSnap,
      logSnap,
      quizSnap,
      notifSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'organizations'), where('memberIds', 'array-contains', uid), limit(50))),
      getDocs(query(collection(db, 'handovers'), where('authorizedUids', 'array-contains', uid), limit(50))),
      getDocs(query(collection(db, 'responsibilities'), where('authorizedUids', 'array-contains', uid), limit(50))),
      getDocs(query(collection(db, 'tasks'), where('authorizedUids', 'array-contains', uid), limit(50))),
      getDocs(query(collection(db, 'documents'), where('authorizedUids', 'array-contains', uid), limit(50))),
      getDocs(query(collection(db, 'dependencies'), where('authorizedUids', 'array-contains', uid), limit(50))),
      getDocs(query(collection(db, 'knowledgeGaps'), where('authorizedUids', 'array-contains', uid), limit(50))),
      getDocs(query(collection(db, 'approvals'), where('authorizedUids', 'array-contains', uid), limit(50))),
      getDocs(query(collection(db, 'chatMessages'), where('authorizedUids', 'array-contains', uid), limit(50))),
      getDocs(query(collection(db, 'activityLogs'), where('authorizedUids', 'array-contains', uid), limit(50))),
      getDocs(query(collection(db, 'practiceResults'), where('authorizedUids', 'array-contains', uid), limit(50))),
      getDocs(query(collection(db, 'notifications'), where('userId', '==', uid), limit(50))),
    ]);

    return {
      organizations: orgSnap.docs.map((d) => {
        const data = d.data();
        return { ...data, createdAt: toIso(data.createdAt), updatedAt: toIso(data.updatedAt) } as Organization;
      }),
      handovers: handoverSnap.docs.map((d) => {
        const data = d.data();
        return { ...data, createdAt: toIso(data.createdAt), updatedAt: toIso(data.updatedAt) } as Handover;
      }),
      responsibilities: respSnap.docs.map((d) => {
        const data = d.data();
        return { ...data, createdAt: toIso(data.createdAt) } as Responsibility;
      }),
      tasks: taskSnap.docs.map((d) => {
        const data = d.data();
        return {
          ...data,
          dependencies: data.dependencies || [],
          acknowledgedBySuccessor: Boolean(data.acknowledgedBySuccessor),
          createdAt: toIso(data.createdAt),
          updatedAt: toIso(data.updatedAt),
        } as HandoverTask;
      }),
      documents: docSnap.docs.map((d) => {
        const data = d.data();
        return { ...data, createdAt: toIso(data.createdAt) } as HandoverDocument;
      }),
      dependencies: depSnap.docs.map((d) => {
        const data = d.data();
        return { ...data, createdAt: toIso(data.createdAt) } as TaskDependency;
      }),
      knowledgeGaps: gapSnap.docs.map((d) => {
        const data = d.data();
        return { ...data, createdAt: toIso(data.createdAt), updatedAt: toIso(data.updatedAt) } as KnowledgeGap;
      }),
      approvals: appSnap.docs.map((d) => {
        const data = d.data();
        return { ...data, createdAt: toIso(data.createdAt) } as Approval;
      }),
      chatMessages: chatSnap.docs.map((d) => {
        const data = d.data();
        return { ...data, sourceReferences: data.sourceReferences || [], createdAt: toIso(data.createdAt) } as ChatMessage;
      }),
      activityLogs: logSnap.docs.map((d) => {
        const data = d.data();
        return { ...data, timestamp: toIso(data.timestamp) } as ActivityLog;
      }),
      practiceResults: quizSnap.docs.map((d) => {
        const data = d.data();
        return { ...data, answers: data.answers || [], createdAt: toIso(data.createdAt) } as PracticeResult;
      }),
      notifications: notifSnap.docs.map((d) => {
        const data = d.data();
        return { ...data, createdAt: toIso(data.createdAt) } as NotificationItem;
      }),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'workspace_collections');
  }
}

export async function createOrganizationInFirestore(org: Organization, creatorName: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'organizations', org.organizationId), {
      organizationId: org.organizationId,
      name: org.name.slice(0, 160),
      type: org.type,
      domainCategory: org.domainCategory,
      description: (org.description || '').slice(0, 1000),
      logoUrl: (org.logoUrl || '').slice(0, 1000),
      ownerId: org.ownerId,
      adminIds: org.adminIds.slice(0, 20),
      memberIds: org.memberIds.slice(0, 50),
      departments: org.departments.slice(0, 25),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'organizations', org.organizationId, 'members', org.ownerId), {
      uid: org.ownerId,
      name: creatorName.slice(0, 120),
      role: 'Organization Admin',
      department: org.departments[0] || 'General',
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `organizations/${org.organizationId}`);
  }
}

export async function createHandoverInFirestore(h: Handover): Promise<void> {
  try {
    await setDoc(doc(db, 'handovers', h.handoverId), {
      handoverId: h.handoverId,
      organizationId: h.organizationId,
      ownerId: h.ownerId,
      authorizedUids: h.authorizedUids.slice(0, 50),
      title: h.title.slice(0, 200),
      department: (h.department || 'General').slice(0, 120),
      category: h.category.slice(0, 120),
      domainCategory: h.domainCategory,
      description: (h.description || '').slice(0, 4000),
      outgoingUserId: (h.outgoingUserId || '').slice(0, 128),
      outgoingName: (h.outgoingName || '').slice(0, 120),
      outgoingContact: (h.outgoingContact || '').slice(0, 200),
      successorUserId: (h.successorUserId || '').slice(0, 128),
      successorName: (h.successorName || '').slice(0, 120),
      successorContact: (h.successorContact || '').slice(0, 200),
      managerUserId: (h.managerUserId || '').slice(0, 128),
      managerName: (h.managerName || '').slice(0, 120),
      status: h.status,
      completenessScore: h.completenessScore,
      readinessScore: h.readinessScore,
      riskScore: h.riskScore,
      successorAccepted: Boolean(h.successorAccepted),
      isSample: Boolean(h.isSample),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `handovers/${h.handoverId}`);
  }
}

export async function updateHandoverInFirestore(handoverId: string, patch: Partial<Handover>): Promise<void> {
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    const allowedKeys = [
      'title', 'department', 'category', 'domainCategory', 'description',
      'outgoingUserId', 'outgoingName', 'outgoingContact',
      'successorUserId', 'successorName', 'successorContact',
      'managerUserId', 'managerName', 'authorizedUids', 'status',
      'completenessScore', 'readinessScore', 'riskScore', 'successorAccepted',
    ] as const;
    for (const key of allowedKeys) {
      if (patch[key] !== undefined) {
        clean[key] = patch[key];
      }
    }
    await updateDoc(doc(db, 'handovers', handoverId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `handovers/${handoverId}`);
  }
}

export async function createResponsibilityInFirestore(r: Responsibility): Promise<void> {
  try {
    await setDoc(doc(db, 'responsibilities', r.responsibilityId), {
      responsibilityId: r.responsibilityId,
      handoverId: r.handoverId,
      organizationId: r.organizationId,
      ownerId: r.ownerId,
      authorizedUids: r.authorizedUids.slice(0, 50),
      title: r.title.slice(0, 200),
      description: (r.description || '').slice(0, 2000),
      priority: r.priority,
      frequency: r.frequency.slice(0, 80),
      status: r.status,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `responsibilities/${r.responsibilityId}`);
  }
}

export async function updateResponsibilityInFirestore(id: string, status: Responsibility['status']): Promise<void> {
  try {
    await updateDoc(doc(db, 'responsibilities', id), { status, updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `responsibilities/${id}`);
  }
}

export async function createTaskInFirestore(t: HandoverTask): Promise<void> {
  try {
    await setDoc(doc(db, 'tasks', t.taskId), {
      taskId: t.taskId,
      handoverId: t.handoverId,
      organizationId: t.organizationId,
      ownerId: t.ownerId,
      authorizedUids: t.authorizedUids.slice(0, 50),
      title: t.title.slice(0, 200),
      description: (t.description || '').slice(0, 2000),
      assignedTo: (t.assignedTo || 'Unassigned').slice(0, 120),
      dueDate: (t.dueDate || '').slice(0, 64),
      priority: t.priority,
      status: t.status,
      dependencies: (t.dependencies || []).slice(0, 20),
      acknowledgedBySuccessor: Boolean(t.acknowledgedBySuccessor),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `tasks/${t.taskId}`);
  }
}

export async function updateTaskInFirestore(taskId: string, patch: Partial<HandoverTask>): Promise<void> {
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    const allowed = ['title', 'description', 'assignedTo', 'dueDate', 'priority', 'status', 'dependencies', 'acknowledgedBySuccessor'] as const;
    for (const k of allowed) {
      if (patch[k] !== undefined) clean[k] = patch[k];
    }
    await updateDoc(doc(db, 'tasks', taskId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tasks/${taskId}`);
  }
}

export async function uploadFileToFirebaseStorage(
  organizationId: string,
  handoverId: string,
  file: File,
): Promise<string> {
  try {
    const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const path = `handovers/${organizationId}/${handoverId}/${safeName}`;
    const storageRef = ref(storage, path);
    await uploadBytes(storageRef, file);
    return await getDownloadURL(storageRef);
  } catch {
    return `local/${organizationId}/${handoverId}/${file.name}`;
  }
}

export async function createDocumentInFirestore(d: HandoverDocument): Promise<void> {
  try {
    await setDoc(doc(db, 'documents', d.documentId), {
      documentId: d.documentId,
      handoverId: d.handoverId,
      organizationId: d.organizationId,
      ownerId: d.ownerId,
      authorizedUids: d.authorizedUids.slice(0, 50),
      fileName: d.fileName.slice(0, 240),
      fileType: d.fileType.slice(0, 80),
      storagePath: (d.storagePath || '').slice(0, 500),
      uploadedBy: d.uploadedBy.slice(0, 120),
      extractedContent: (d.extractedContent || '').slice(0, 20000),
      verified: Boolean(d.verified),
      reviewedBySuccessor: Boolean(d.reviewedBySuccessor),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `documents/${d.documentId}`);
  }
}

export async function updateDocumentInFirestore(documentId: string, patch: Partial<HandoverDocument>): Promise<void> {
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.verified !== undefined) clean.verified = patch.verified;
    if (patch.reviewedBySuccessor !== undefined) clean.reviewedBySuccessor = patch.reviewedBySuccessor;
    if (patch.extractedContent !== undefined) clean.extractedContent = patch.extractedContent.slice(0, 20000);
    await updateDoc(doc(db, 'documents', documentId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `documents/${documentId}`);
  }
}

export async function createDependencyInFirestore(dep: TaskDependency): Promise<void> {
  try {
    await setDoc(doc(db, 'dependencies', dep.dependencyId), {
      dependencyId: dep.dependencyId,
      handoverId: dep.handoverId,
      organizationId: dep.organizationId,
      ownerId: dep.ownerId,
      authorizedUids: dep.authorizedUids.slice(0, 50),
      sourceTaskId: dep.sourceTaskId,
      targetTaskId: dep.targetTaskId,
      relationship: dep.relationship.slice(0, 160),
      riskLevel: dep.riskLevel,
      aiExplanation: (dep.aiExplanation || '').slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `dependencies/${dep.dependencyId}`);
  }
}

export async function deleteDependencyInFirestore(dependencyId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'dependencies', dependencyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `dependencies/${dependencyId}`);
  }
}

export async function createGapInFirestore(g: KnowledgeGap): Promise<void> {
  try {
    await setDoc(doc(db, 'knowledgeGaps', g.gapId), {
      gapId: g.gapId,
      handoverId: g.handoverId,
      organizationId: g.organizationId,
      ownerId: g.ownerId,
      authorizedUids: g.authorizedUids.slice(0, 50),
      title: g.title.slice(0, 200),
      description: (g.description || '').slice(0, 1500),
      severity: g.severity,
      assignedOwner: (g.assignedOwner || 'Unassigned').slice(0, 120),
      recommendation: g.recommendation.slice(0, 1000),
      status: g.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `knowledgeGaps/${g.gapId}`);
  }
}

export async function updateGapInFirestore(gapId: string, patch: Partial<KnowledgeGap>): Promise<void> {
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.status !== undefined) clean.status = patch.status;
    if (patch.assignedOwner !== undefined) clean.assignedOwner = patch.assignedOwner.slice(0, 120);
    if (patch.recommendation !== undefined) clean.recommendation = patch.recommendation.slice(0, 1000);
    await updateDoc(doc(db, 'knowledgeGaps', gapId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `knowledgeGaps/${gapId}`);
  }
}

export async function createApprovalInFirestore(a: Approval): Promise<void> {
  try {
    await setDoc(doc(db, 'approvals', a.approvalId), {
      approvalId: a.approvalId,
      handoverId: a.handoverId,
      organizationId: a.organizationId,
      ownerId: a.ownerId,
      authorizedUids: a.authorizedUids.slice(0, 50),
      reviewerId: a.reviewerId,
      reviewerName: a.reviewerName.slice(0, 120),
      stage: a.stage,
      decision: a.decision,
      comments: (a.comments || '').slice(0, 1500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `approvals/${a.approvalId}`);
  }
}

export async function createChatMessageInFirestore(m: ChatMessage): Promise<void> {
  try {
    await setDoc(doc(db, 'chatMessages', m.messageId), {
      messageId: m.messageId,
      handoverId: m.handoverId,
      organizationId: m.organizationId,
      userId: m.userId,
      authorizedUids: m.authorizedUids.slice(0, 50),
      language: m.language,
      question: m.question.slice(0, 2000),
      answer: m.answer.slice(0, 8000),
      sourceReferences: (m.sourceReferences || []).slice(0, 20),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `chatMessages/${m.messageId}`);
  }
}

export async function createActivityLogInFirestore(l: ActivityLog): Promise<void> {
  try {
    await setDoc(doc(db, 'activityLogs', l.logId), {
      logId: l.logId,
      organizationId: l.organizationId,
      handoverId: l.handoverId || '',
      userId: l.userId,
      userName: l.userName.slice(0, 120),
      authorizedUids: l.authorizedUids.slice(0, 50),
      action: l.action.slice(0, 300),
      category: (l.category || 'general').slice(0, 60),
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `activityLogs/${l.logId}`);
  }
}

export async function createPracticeResultInFirestore(r: PracticeResult): Promise<void> {
  try {
    await setDoc(doc(db, 'practiceResults', r.resultId), {
      resultId: r.resultId,
      handoverId: r.handoverId,
      organizationId: r.organizationId,
      userId: r.userId,
      authorizedUids: r.authorizedUids.slice(0, 50),
      score: r.score,
      totalQuestions: r.totalQuestions,
      answers: r.answers.slice(0, 50),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `practiceResults/${r.resultId}`);
  }
}

export async function createNotificationInFirestore(n: NotificationItem): Promise<void> {
  try {
    await setDoc(doc(db, 'notifications', n.notificationId), {
      notificationId: n.notificationId,
      organizationId: n.organizationId,
      userId: n.userId,
      handoverId: n.handoverId || '',
      title: n.title.slice(0, 200),
      message: (n.message || '').slice(0, 600),
      type: n.type,
      read: Boolean(n.read),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${n.notificationId}`);
  }
}

export async function markNotificationReadInFirestore(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function seedDemoIntoFirestore(uid: string, userName: string): Promise<void> {
  const seed = createDemoSeedState(uid);
  const stc = seed.organizations[0];
  await createOrganizationInFirestore(stc, userName);
  const fest = seed.handovers[0];
  await createHandoverInFirestore(fest);

  for (const r of seed.responsibilities) await createResponsibilityInFirestore(r);
  for (const t of seed.tasks.filter((x) => x.handoverId === fest.handoverId)) await createTaskInFirestore(t);
  for (const d of seed.documents) await createDocumentInFirestore(d);
  for (const dep of seed.dependencies) await createDependencyInFirestore(dep);
  for (const g of seed.knowledgeGaps.filter((x) => x.handoverId === fest.handoverId)) await createGapInFirestore(g);
  for (const l of seed.activityLogs.slice(0, 3)) await createActivityLogInFirestore(l);
  for (const n of seed.notifications) await createNotificationInFirestore(n);
}

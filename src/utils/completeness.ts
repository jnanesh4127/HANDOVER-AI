import type {
  Approval,
  Handover,
  HandoverDocument,
  HandoverTask,
  KnowledgeGap,
  PracticeResult,
  Responsibility,
  TaskDependency,
} from '../types/handover.ts';

export interface CompletenessMetrics {
  score: number;
  ownersAssigned: number;
  totalTasks: number;
  deadlinesSet: number;
  documentsAttached: number;
  expectedDocuments: number;
  approverDefined: boolean;
  contactsListed: number;
  expectedContacts: number;
  responsibilitiesDefined: number;
  dependenciesMapped: number;
  unresolvedGapCount: number;
  resolvedGapCount: number;
  missingReasons: string[];
}

export function computeCompletenessMetrics(
  handover: Handover,
  responsibilities: Responsibility[],
  tasks: HandoverTask[],
  documents: HandoverDocument[],
  dependencies: TaskDependency[],
  gaps: KnowledgeGap[],
): CompletenessMetrics {
  const hResps = responsibilities.filter((r) => r.handoverId === handover.handoverId);
  const hTasks = tasks.filter((t) => t.handoverId === handover.handoverId);
  const hDocs = documents.filter((d) => d.handoverId === handover.handoverId);
  const hDeps = dependencies.filter((d) => d.handoverId === handover.handoverId);
  const hGaps = gaps.filter((g) => g.handoverId === handover.handoverId);

  const totalTasks = hTasks.length;
  const ownersAssigned = hTasks.filter((t) => t.assignedTo && t.assignedTo.trim().length > 0 && t.assignedTo !== 'Unassigned').length;
  const deadlinesSet = hTasks.filter((t) => t.dueDate && t.dueDate.trim().length > 0).length;
  const documentsAttached = hDocs.length;
  const expectedDocuments = Math.max(handover.expectedDocumentsCount ?? 6, documentsAttached, 4);
  const approverDefined = Boolean(handover.managerName && handover.managerName.trim().length > 0);

  let baseContacts = 0;
  if (handover.outgoingContact?.trim()) baseContacts += 1;
  if (handover.successorContact?.trim()) baseContacts += 1;
  if (handover.managerName?.trim()) baseContacts += 1;
  const contactsListed = Math.max(handover.contactsIdentifiedCount ?? baseContacts, baseContacts);
  const expectedContacts = Math.max(handover.expectedContactsCount ?? 5, contactsListed, 3);

  const unresolvedGapCount = hGaps.filter((g) => g.status === 'unresolved').length;
  const resolvedGapCount = hGaps.filter((g) => g.status === 'resolved').length;

  // Deterministic weighted score out of 100
  const ownerWeight = totalTasks > 0 ? (ownersAssigned / totalTasks) * 20 : 10;
  const deadlineWeight = totalTasks > 0 ? (deadlinesSet / totalTasks) * 15 : 10;
  const docWeight = Math.min(1, documentsAttached / expectedDocuments) * 20;
  const approverWeight = approverDefined ? 15 : 0;
  const contactWeight = Math.min(1, contactsListed / expectedContacts) * 10;
  const respWeight = hResps.length > 0 ? Math.min(1, hResps.length / 3) * 10 : 0;
  const depWeight = hDeps.length > 0 ? 10 : 0;

  const rawScore = ownerWeight + deadlineWeight + docWeight + approverWeight + contactWeight + respWeight + depWeight;
  const gapPenalty = Math.min(18, unresolvedGapCount * 4);
  const score = Math.max(0, Math.min(100, Math.round(rawScore - gapPenalty)));

  const missingReasons: string[] = [];
  if (totalTasks === 0) missingReasons.push('No pending activities or transition tasks defined.');
  if (ownersAssigned < totalTasks) {
    missingReasons.push(`${totalTasks - ownersAssigned} task(s) missing an assigned owner.`);
  }
  if (deadlinesSet < totalTasks) {
    missingReasons.push(`${totalTasks - deadlinesSet} task(s) missing target deadlines.`);
  }
  if (documentsAttached < expectedDocuments) {
    missingReasons.push(`${expectedDocuments - documentsAttached} expected document(s) still missing.`);
  }
  if (!approverDefined) {
    missingReasons.push('Final approval manager is not assigned.');
  }
  if (contactsListed < expectedContacts) {
    missingReasons.push(`${expectedContacts - contactsListed} key stakeholder contact(s) not listed.`);
  }
  if (hResps.length === 0) {
    missingReasons.push('No core responsibilities documented.');
  }
  if (hDeps.length === 0) {
    missingReasons.push('No task dependencies mapped.');
  }
  for (const gap of hGaps.filter((g) => g.status === 'unresolved')) {
    missingReasons.push(`${gap.title} (${gap.severity})`);
  }

  return {
    score,
    ownersAssigned,
    totalTasks,
    deadlinesSet,
    documentsAttached,
    expectedDocuments,
    approverDefined,
    contactsListed,
    expectedContacts,
    responsibilitiesDefined: hResps.length,
    dependenciesMapped: hDeps.length,
    unresolvedGapCount,
    resolvedGapCount,
    missingReasons,
  };
}

export interface ReadinessMetrics {
  score: number;
  responsibilitiesReviewed: number;
  totalResponsibilities: number;
  documentsReviewed: number;
  totalDocuments: number;
  tasksAcknowledged: number;
  totalTasks: number;
  dependenciesUnderstood: boolean;
  contactsIdentified: number;
  expectedContacts: number;
  quizCompleted: boolean;
  bestQuizScore: number;
  recommendedNext: string[];
  readyForAcceptance: boolean;
}

export function computeReadinessMetrics(
  handover: Handover,
  responsibilities: Responsibility[],
  tasks: HandoverTask[],
  documents: HandoverDocument[],
  practiceResults: PracticeResult[],
): ReadinessMetrics {
  const hResps = responsibilities.filter((r) => r.handoverId === handover.handoverId);
  const hTasks = tasks.filter((t) => t.handoverId === handover.handoverId);
  const hDocs = documents.filter((d) => d.handoverId === handover.handoverId);
  const hResults = practiceResults.filter((p) => p.handoverId === handover.handoverId);

  const totalResponsibilities = hResps.length;
  const responsibilitiesReviewed = hResps.filter((r) => r.status === 'Reviewed' || r.status === 'Acknowledged').length;

  const totalDocuments = hDocs.length;
  const documentsReviewed = hDocs.filter((d) => d.reviewedBySuccessor).length;

  const totalTasks = hTasks.length;
  const tasksAcknowledged = hTasks.filter((t) => t.acknowledgedBySuccessor).length;

  const dependenciesUnderstood = Boolean(handover.dependenciesUnderstood);
  const expectedContacts = Math.max(handover.expectedContactsCount ?? 5, 3);
  const contactsIdentified = Math.min(expectedContacts, handover.contactsIdentifiedCount ?? (handover.outgoingContact ? 2 : 1));

  const bestQuizScore = hResults.reduce((max, r) => Math.max(max, r.score), 0);
  const quizCompleted = hResults.length > 0 && bestQuizScore >= 60;

  // Transparent readiness scoring (opening a document alone does not complete readiness)
  const respRatio = totalResponsibilities > 0 ? responsibilitiesReviewed / totalResponsibilities : 0;
  const docRatio = totalDocuments > 0 ? documentsReviewed / totalDocuments : 0;
  const taskRatio = totalTasks > 0 ? tasksAcknowledged / totalTasks : 0;
  const contactRatio = expectedContacts > 0 ? contactsIdentified / expectedContacts : 0;

  const score = Math.round(
    respRatio * 20 +
      docRatio * 20 +
      taskRatio * 20 +
      (dependenciesUnderstood ? 15 : 0) +
      contactRatio * 10 +
      (quizCompleted ? 15 : hResults.length > 0 ? 7 : 0),
  );

  const recommendedNext: string[] = [];
  if (responsibilitiesReviewed < totalResponsibilities) {
    recommendedNext.push(`Review and acknowledge ${totalResponsibilities - responsibilitiesReviewed} remaining responsibility items`);
  }
  if (documentsReviewed < totalDocuments) {
    recommendedNext.push(`Verify understanding of ${totalDocuments - documentsReviewed} unreviewed handover document(s)`);
  }
  if (tasksAcknowledged < totalTasks) {
    recommendedNext.push(`Acknowledge ${totalTasks - tasksAcknowledged} pending activity assignment(s)`);
  }
  if (!dependenciesUnderstood) {
    recommendedNext.push('Review the interactive Dependency Map and confirm critical bottlenecks');
  }
  if (!quizCompleted) {
    recommendedNext.push('Complete the verified knowledge readiness quiz (60%+ required)');
  }

  return {
    score: Math.min(100, score),
    responsibilitiesReviewed,
    totalResponsibilities,
    documentsReviewed,
    totalDocuments,
    tasksAcknowledged,
    totalTasks,
    dependenciesUnderstood,
    contactsIdentified,
    expectedContacts,
    quizCompleted,
    bestQuizScore,
    recommendedNext,
    readyForAcceptance: score >= 75 && quizCompleted,
  };
}

export function downloadHandoverReport(params: {
  handover: Handover;
  organizationName: string;
  responsibilities: Responsibility[];
  tasks: HandoverTask[];
  documents: HandoverDocument[];
  gaps: KnowledgeGap[];
  approvals: Approval[];
  format: 'md' | 'html';
}): void {
  const { handover, organizationName, responsibilities, tasks, documents, gaps, approvals, format } = params;
  const hResps = responsibilities.filter((r) => r.handoverId === handover.handoverId);
  const hTasks = tasks.filter((t) => t.handoverId === handover.handoverId);
  const hDocs = documents.filter((d) => d.handoverId === handover.handoverId);
  const hGaps = gaps.filter((g) => g.handoverId === handover.handoverId);
  const hApprovals = approvals.filter((a) => a.handoverId === handover.handoverId);

  const safeSlug = handover.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  if (format === 'md') {
    const md = [
      `# Handover Continuity Report: ${handover.title}`,
      ``,
      `- **Organization:** ${organizationName}`,
      `- **Department:** ${handover.department}`,
      `- **Category:** ${handover.category} (${handover.domainCategory})`,
      `- **Status:** ${handover.status.toUpperCase()}`,
      `- **Completeness Score:** ${handover.completenessScore}%`,
      `- **Successor Readiness:** ${handover.readinessScore}%`,
      `- **Outgoing Member:** ${handover.outgoingName} (${handover.outgoingContact})`,
      `- **Successor:** ${handover.successorName} (${handover.successorContact})`,
      `- **Approver / Manager:** ${handover.managerName || 'Unassigned'}`,
      `- **Generated:** ${new Date().toISOString()}`,
      ``,
      `## Executive Summary`,
      handover.description || 'No description provided.',
      ``,
      `## Responsibilities (${hResps.length})`,
      ...hResps.map((r) => `- **${r.title}** [${r.priority} · ${r.frequency} · ${r.status}]: ${r.description}`),
      ``,
      `## Pending & Operational Tasks (${hTasks.length})`,
      ...hTasks.map((t) => `- **${t.title}** | Owner: ${t.assignedTo || 'Unassigned'} | Due: ${t.dueDate || 'TBD'} | Priority: ${t.priority} | Status: ${t.status}`),
      ``,
      `## Knowledge Gaps (${hGaps.length})`,
      ...hGaps.map((g) => `- **${g.title}** [${g.severity} · ${g.status}]: ${g.recommendation}`),
      ``,
      `## Documents (${hDocs.length})`,
      ...hDocs.map((d) => `- **${d.fileName}** (${d.fileType}) — ${d.verified ? 'Verified' : 'Pending Verification'}`),
      ``,
      `## Approval History (${hApprovals.length})`,
      ...hApprovals.map((a) => `- **${a.decision}** by ${a.reviewerName} on ${new Date(a.createdAt).toLocaleString()} — ${a.comments}`),
    ].join('\n');

    triggerDownload(md, `${safeSlug || 'handover'}-report.md`, 'text/markdown;charset=utf-8');
    return;
  }

  const escapeHtml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Handover Report - ${escapeHtml(handover.title)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #111827; max-width: 900px; margin: 40px auto; padding: 0 24px; line-height: 1.5; }
    h1 { font-size: 24px; margin-bottom: 4px; color: #111827; }
    .sub { color: #64748B; font-size: 14px; margin-bottom: 24px; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 24px; }
    .box { border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px; background: #F8FAFC; }
    .label { font-size: 11px; text-transform: uppercase; color: #64748B; }
    .val { font-size: 18px; font-weight: 700; color: #4338CA; }
    h2 { font-size: 16px; border-bottom: 1px solid #E2E8F0; padding-bottom: 6px; margin-top: 24px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 13px; }
    th, td { text-align: left; padding: 8px; border-bottom: 1px solid #E2E8F0; }
    th { color: #64748B; font-weight: 600; }
  </style>
</head>
<body>
  <h1>${escapeHtml(handover.title)}</h1>
  <div class="sub">${escapeHtml(organizationName)} · ${escapeHtml(handover.department)} · ${escapeHtml(handover.category)} · Generated ${new Date().toLocaleDateString()}</div>
  <div class="grid">
    <div class="box"><div class="label">Completeness</div><div class="val">${handover.completenessScore}%</div></div>
    <div class="box"><div class="label">Successor Readiness</div><div class="val">${handover.readinessScore}%</div></div>
    <div class="box"><div class="label">Status</div><div class="val">${escapeHtml(handover.status)}</div></div>
  </div>
  <h2>Stakeholders & Summary</h2>
  <p><strong>Outgoing:</strong> ${escapeHtml(handover.outgoingName)} (${escapeHtml(handover.outgoingContact)})<br/>
     <strong>Successor:</strong> ${escapeHtml(handover.successorName)} (${escapeHtml(handover.successorContact)})<br/>
     <strong>Approver:</strong> ${escapeHtml(handover.managerName || 'Unassigned')}</p>
  <p>${escapeHtml(handover.description || '')}</p>
  <h2>Responsibilities (${hResps.length})</h2>
  <table><thead><tr><th>Title</th><th>Priority</th><th>Frequency</th><th>Status</th></tr></thead><tbody>
  ${hResps.map((r) => `<tr><td>${escapeHtml(r.title)}</td><td>${escapeHtml(r.priority)}</td><td>${escapeHtml(r.frequency)}</td><td>${escapeHtml(r.status)}</td></tr>`).join('')}
  </tbody></table>
  <h2>Tasks (${hTasks.length})</h2>
  <table><thead><tr><th>Task</th><th>Owner</th><th>Due Date</th><th>Priority</th><th>Status</th></tr></thead><tbody>
  ${hTasks.map((t) => `<tr><td>${escapeHtml(t.title)}</td><td>${escapeHtml(t.assignedTo || 'Unassigned')}</td><td>${escapeHtml(t.dueDate || 'TBD')}</td><td>${escapeHtml(t.priority)}</td><td>${escapeHtml(t.status)}</td></tr>`).join('')}
  </tbody></table>
  <h2>Knowledge Gaps (${hGaps.length})</h2>
  <table><thead><tr><th>Gap</th><th>Severity</th><th>Status</th><th>Recommended Action</th></tr></thead><tbody>
  ${hGaps.map((g) => `<tr><td>${escapeHtml(g.title)}</td><td>${escapeHtml(g.severity)}</td><td>${escapeHtml(g.status)}</td><td>${escapeHtml(g.recommendation)}</td></tr>`).join('')}
  </tbody></table>
  <h2>Approval Trail (${hApprovals.length})</h2>
  <table><thead><tr><th>Decision</th><th>Reviewer</th><th>Timestamp</th><th>Comments</th></tr></thead><tbody>
  ${hApprovals.map((a) => `<tr><td>${escapeHtml(a.decision)}</td><td>${escapeHtml(a.reviewerName)}</td><td>${escapeHtml(new Date(a.createdAt).toLocaleString())}</td><td>${escapeHtml(a.comments)}</td></tr>`).join('')}
  </tbody></table>
</body>
</html>`;

  triggerDownload(html, `${safeSlug || 'handover'}-report.html`, 'text/html;charset=utf-8');
}

function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

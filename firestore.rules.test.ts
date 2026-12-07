/**
 * Adversarial Security Rules Verification Spec (Dirty Dozen)
 * Documents expected PERMISSION_DENIED outcomes for Firestore Security Rules.
 */
export const dirtyDozenSecuritySpec = [
  { id: 1, name: 'Shadow Field Injection on Handover', path: '/handovers/h1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'OwnerId Spoofing on Handover', path: '/handovers/h2', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Cross-User PII Read', path: '/users/victim/private/info', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Self-Assigned Super Admin Role', path: '/users/attacker', op: 'update', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Unverified Email Admin Spoof', path: '/organizations/org1', op: 'delete', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Invalid Path ID Poisoning', path: '/handovers/invalid..id', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Unscoped Handover List Query', path: '/handovers', op: 'list', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Orphaned Task Without Valid Handover', path: '/tasks/t1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Archived Handover Mutation', path: '/handovers/archived_h', op: 'update', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Immutable CreatedAt Tampering', path: '/tasks/t1', op: 'update', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Oversized Title Value Poisoning', path: '/handovers/h1', op: 'update', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Audit Log Modification Attempt', path: '/activityLogs/l1', op: 'update', expected: 'PERMISSION_DENIED' },
] as const;

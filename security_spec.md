# Handover AI — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Integrity**: Every user-created document (`organizations`, `handovers`, `responsibilities`, `tasks`, `documents`, `dependencies`, `knowledgeGaps`, `approvals`, `chatMessages`, `activityLogs`, `practiceResults`, `notifications`) must bind `ownerId` or `userId` to `request.auth.uid` on creation.
2. **Organization Isolation**: Cross-organization reads and writes are denied. Users can only read or list records where `request.auth.uid` is in `resource.data.authorizedUids` (or `ownerId`/`userId == request.auth.uid`), or where the caller is a verified Super Admin.
3. **PII Isolation**: Email addresses and private membership arrays are isolated in `/users/{userId}/private/info`, readable and writable only by the owning user or verified Super Admin.
4. **Immutable Audit & Approvals**: `activityLogs` and `approvals` cannot be modified or deleted once created (`allow update, delete: if false`).
5. **Terminal State Locking**: Once a handover reaches `status == 'archived'`, non-admin users cannot modify its core fields or revert its status.
6. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps must equal `request.time`.
7. **Self-Assigned Role Prevention**: Users cannot assign themselves `Super Admin` in `/users/{userId}` or `/organizations/{orgId}/members/{uid}`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection**: Creating a handover with an undeclared field `isVerified: true` -> MUST be rejected by `keys().hasOnly(...)`.
2. **Identity Spoofing**: Creating a handover with `ownerId: "victim-uid"` when signed in as `"attacker-uid"` -> MUST be rejected by `ownerId == request.auth.uid`.
3. **PII Blanket Read**: Reading `/users/victim-uid/private/info` as `"attacker-uid"` -> MUST be rejected by `isOwner(userId)`.
4. **Privilege Escalation**: Updating `/users/attacker-uid` with `role: "Super Admin"` -> MUST be rejected by action-specific `affectedKeys().hasOnly(...)` and role allowlist.
5. **Unverified Email Bypass**: Accessing admin rules with `email: "jnanesh4127@gmail.com"` and `email_verified: false` -> MUST be rejected by `request.auth.token.email_verified == true`.
6. **ID Poisoning (Resource Exhaustion)**: Creating a document with a 500-character ID or invalid characters `../admin` -> MUST be rejected by `isValidId()`.
7. **List Query Scraping**: Listing `/handovers` without filtering to records containing caller UID -> MUST be rejected by `request.auth.uid in resource.data.authorizedUids`.
8. **Orphaned Sub-Record**: Creating a task referencing a non-existent `handoverId` or `organizationId` -> MUST be rejected by `exists(...)`.
9. **Terminal State Override**: Updating a handover whose existing `status == "archived"` back to `"draft"` as a normal member -> MUST be rejected.
10. **Immortal Field Tampering**: Updating a task with a modified `createdAt` or `ownerId` -> MUST be rejected by immutability checks.
11. **Value Poisoning**: Updating a handover's `title` with a 50,000-char string or non-string type -> MUST be rejected by `isValidHandover(incoming())`.
12. **Audit Log Tampering**: Updating or deleting an entry in `/activityLogs/{logId}` -> MUST be rejected by `allow update, delete: if false`.

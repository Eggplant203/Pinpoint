# Security Specification — TâmĐiểm Eisenhower Matrix

## 1. Data Invariants
1. **Identity Isolation**: Every document in `/users/{userId}`, `/tasks/{taskId}`, and `/focusSessions/{sessionId}` belongs exclusively to a single verified Firebase Auth user (`request.auth.uid`). No cross-user reads or writes are permitted.
2. **PII Separation**: `/users/{userId}` stores only non-PII workspace preferences (`displayName`, `theme`, `soundEnabled`, `dailyFocusGoalMinutes`, `defaultPomodoroMinutes`, `sampleSeeded`, `updatedAt`). Email addresses, phone numbers, and street addresses are never persisted in Firestore.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot be modified after creation. Server time (`request.time`) is strictly enforced on `createdAt`, `updatedAt`, and `completedAt`.
4. **Coordinate & Quadrant Consistency**: Every task enforces integer bounds `importance` in `[1, 10]`, `urgency` in `[1, 10]`, and `quadrant` strictly derived from those coordinates (`>= 6` threshold).
5. **Bounded Arrays & Strings**: Every string enforces explicit `.size()` limits; `tags` is capped at 8 elements and `subtasks` is capped at 20 elements to prevent Denial-of-Wallet attacks.
6. **Relational Integrity on Focus Logs**: Creating a `/focusSessions/{sessionId}` document verifies the referenced `/tasks/{taskId}` exists and is owned by `request.auth.uid`.

## 2. Dirty Dozen Attack Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated read of tasks**: `{ "op": "list", "path": "tasks", "auth": null }`
2. **Cross-user task creation (Identity Spoofing)**: `{ "ownerId": "victim_uid", "title": "Spoofed" }` with `auth.uid = "attacker_uid"`
3. **Unverified email write**: valid task payload with `auth.token.email_verified = false`
4. **Shadow field injection on create**: valid task payload plus `{ "isAdmin": true }`
5. **Shadow field injection on update**: updating `{ "title": "Edited", "role": "superuser" }`
6. **ID poisoning attack**: creating `/tasks/` with a 200-character or `../bad$id` document ID
7. **Out-of-bounds importance level**: `{ "importance": 99, "urgency": 5, "quadrant": "Q2" }`
8. **Mismatched quadrant spoofing**: `{ "importance": 9, "urgency": 9, "quadrant": "Q4" }`
9. **Client-forged timestamp**: `{ "createdAt": "2020-01-01T00:00:00Z" }` instead of `serverTimestamp()`
10. **Unbounded array bombing**: `tags` containing 25 strings or `subtasks` containing 50 objects
11. **Orphaned focus session**: creating a `focusSession` referencing a nonexistent or another user's `taskId`
12. **Blanket list query without ownerId filter**: `getDocs(collection(db, 'tasks'))` without `where('ownerId', '==', uid)`

## 3. Verification Note
All invariants above are enforced in `firestore.rules` via standalone validation helpers (`isValidUserPreference`, `isValidTask`, `isValidFocusSession`), `isValidId()`, `request.time` checks, strict `affectedKeys().hasOnly(...)` action branches, and `resource.data.ownerId == request.auth.uid` list query enforcement.

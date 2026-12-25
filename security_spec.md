# Security Specification & Payload-First Threat Model

## 1. Data Invariants

1. **Google-Only Provider Lock**: No user can read or write `/users/{userId}` or `/users/{userId}/sessions/{sessionId}` unless `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.token.firebase.sign_in_provider == 'google.com'`.
2. **Owner-Only PII Isolation**: A user's profile (`/users/{userId}`) contains PII (`email`, `displayName`, `photoURL`) and is strictly readable and writable only by `request.auth.uid == userId`. Collection-level `list` on `/users` is completely denied.
3. **Immutable Identity & Timestamps**: `uid`, `providerId`, and `createdAt` are immutable after document creation. All timestamps (`createdAt`, `lastLoginAt`, `updatedAt`) must equal `request.time`.
4. **Master Gate on Subcollections**: A `SignInSession` under `/users/{userId}/sessions/{sessionId}` can only be created if `/users/{userId}` exists (or existsAfter in the same atomic batch), and `uid` matches `userId` and `request.auth.uid`.
5. **Strict Schema & Bounds**: Unknown/shadow keys are rejected (`hasOnly`), and every string field enforces strict `.size()` bounds and ID regex validation (`^[a-zA-Z0-9_\-]+$`).

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Non-Google Provider Attempt**: Auth token with `sign_in_provider: 'password'` attempting `create` on `/users/u1` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoofing**: Auth token with `email_verified: false` attempting `create` or `get` on `/users/u1` -> `PERMISSION_DENIED`.
3. **Cross-User PII Read**: User `u2` attempting `get` on `/users/u1` -> `PERMISSION_DENIED`.
4. **Users Collection Scraping**: Any signed-in user attempting `list` on `/users` -> `PERMISSION_DENIED`.
5. **Shadow / Privilege Escalation Field**: User `u1` creating `/users/u1` with `{ ..., "isAdmin": true }` -> `PERMISSION_DENIED` (blocked by `hasOnly`).
6. **UID Mismatch Spoofing**: User `u1` creating `/users/u1` with `uid: "u2"` -> `PERMISSION_DENIED`.
7. **Email Spoofing**: User `u1` creating `/users/u1` with `email: "victim@gmail.com"` when token email is `"attacker@gmail.com"` -> `PERMISSION_DENIED`.
8. **Backdated Timestamp Injection**: User `u1` creating `/users/u1` with client-supplied `createdAt` != `request.time` -> `PERMISSION_DENIED`.
9. **Immutable Field Mutation**: User `u1` updating `/users/u1` trying to alter `createdAt` or `providerId` -> `PERMISSION_DENIED`.
10. **Payload Size Exhaustion (DoW)**: User `u1` updating `bio` with a 5,000-character string (>280 limit) -> `PERMISSION_DENIED`.
11. **Path Variable ID Poisoning**: Attempting write to `/users/u1/sessions/bad$id!` -> `PERMISSION_DENIED` (fails `isValidId`).
12. **Orphaned Session Write / Mutation**: Attempting to update an existing immutable session document at `/users/u1/sessions/s1` -> `PERMISSION_DENIED`.

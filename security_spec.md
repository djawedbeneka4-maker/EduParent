# Security Specification & Payload-First Threat Model

## 1. Data Invariants

1. **Verified Provider Lock**: No user can read or write user data unless `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.token.firebase.sign_in_provider in ['google.com', 'password']`.
2. **Owner-Only PII Isolation**: User profiles (`/users/{userId}`) and sign-in sessions (`/users/{userId}/sessions/{sessionId}`) are strictly readable and writable only by `request.auth.uid == userId`. Collection-level `list` on `/users` is denied.
3. **Immutable Identity & Timestamps**: `uid`, `providerId`, and `createdAt` are immutable after document creation. All server timestamps (`createdAt`, `lastLoginAt`, `updatedAt`) must equal `request.time`.
4. **Student-Only Lesson Comprehension Writes**: Only the student (`isOwner(userId)`) can create/update `/users/{userId}/lessonProgress/{progressId}`; approved linked parents (`isApprovedParentOf(userId)`) have read-only access and are strictly blocked from mutating lesson statuses.
5. **Master Gate on Chat & Help Requests**: Subcollections `/parentStudentLinks/{linkId}/messages/{messageId}` and `/parentStudentLinks/{linkId}/helpRequests/{requestId}` always `get()` the parent link document to require `status == 'approved'` and verify participant identity. Revoking a link immediately terminates read/write access.
6. **Notification Pair Scoping**: Notifications under `/users/{userId}/notifications/{notificationId}` require `actorUid == request.auth.uid` and an existing link document between `actorUid` and `userId` (or self-notification), and only the recipient (`isOwner(userId)`) may mark `isRead: true`.
7. **Terminal State Locking**: Once a `HelpRequest` reaches `status == 'resolved'`, no further updates are permitted.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Unverified Email Spoofing**: Auth token with `email_verified: false` attempting `create` or `get` on `/users/u1` -> `PERMISSION_DENIED`.
2. **Cross-User PII Read**: User `u2` attempting `get` on `/users/u1` -> `PERMISSION_DENIED`.
3. **Users Collection Scraping**: Any signed-in user attempting `list` on `/users` -> `PERMISSION_DENIED`.
4. **Shadow / Privilege Escalation Field**: User `u1` creating `/users/u1` with `{ ..., "isAdmin": true }` -> `PERMISSION_DENIED`.
5. **Parent Mutating Student Lesson Progress**: Approved parent `p1` attempting `create` or `update` on `/users/s1/lessonProgress/math_l1` -> `PERMISSION_DENIED`.
6. **Backdated Timestamp Injection**: User `u1` creating `/users/u1` with client-supplied `createdAt != request.time` -> `PERMISSION_DENIED`.
7. **Revoked Link Chat Access**: User `u1` attempting to list or send `/parentStudentLinks/p1_s1/messages` when link status is `revoked` or `pending` -> `PERMISSION_DENIED`.
8. **Chat Sender Spoofing**: Parent `p1` creating a message in `/parentStudentLinks/p1_s1/messages/m1` with `senderUid: "s1"` -> `PERMISSION_DENIED`.
9. **Unauthorized or Spoofed Help Request Completion**: Stranger `u3` attempting to mark `/parentStudentLinks/p1_s1/helpRequests/h1` resolved, or linked participant spoofing `resolvedByUid != request.auth.uid` -> `PERMISSION_DENIED`.
10. **Terminal Help Request Mutation**: Parent `p1` attempting to edit `parentReply` after `status == 'resolved'` -> `PERMISSION_DENIED`.
11. **Unlinked User Notification Spam**: Stranger `u3` attempting `create` on `/users/s1/notifications/n1` -> `PERMISSION_DENIED`.
12. **Recipient Notification Tampering**: Actor `p1` attempting `update` (`isRead: true`) on `/users/s1/notifications/n1` -> `PERMISSION_DENIED`.

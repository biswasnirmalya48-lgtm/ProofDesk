# Fieldwork Security Specification

## 1. Data Invariants

1. **Strict Ownership**: Every document under `/users/{uid}/**` belongs exclusively to the verified user whose `request.auth.uid == uid` and `request.auth.token.email_verified == true`.
2. **PII Isolation**: User email addresses and account details live only in `/users/{uid}/private/profile`, readable and writable only by that owner.
3. **Parent Integrity**: Report artifacts (`/artifacts/report`) and turn documents (`/turns/{turnId}`) require an existing parent session owned by `request.auth.uid`, and their `sessionId` and `ownerId` fields must match the path and parent.
4. **Immutable Identity & Timestamps**: `ownerId`, `uid`, `sessionId`, and `createdAt` can never change after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Bounded Sizes & Strict Keys**: Every string, list, and map enforces exact allowed/required keys and maximum sizes matching `firebase-blueprint.json`.
6. **Safe Citation URLs**: Stored report citations only allow `http://` or `https://` URLs.
7. **Scoped List Queries**: Every `allow list` verifies `resource.data.ownerId == request.auth.uid`.

## 2. The Dirty Dozen Rejection Payloads

1. **Cross-User Profile Read**: User B attempts `get /users/userA/private/profile` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Auth token with `email_verified: false` writes `/users/userA/sessions/s1` -> `PERMISSION_DENIED`.
3. **Owner ID Hijack**: User A creates `/users/userA/sessions/s1` with `{ ownerId: "userB", ... }` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: User A updates session with extra ghost field `{ isAdmin: true }` -> `PERMISSION_DENIED`.
5. **Poisoned Document ID**: User A creates `/users/userA/sessions/../../evil` or 200-char ID -> `PERMISSION_DENIED`.
6. **Oversized Prompt Payload**: User A creates session with 50,000-char `prompt` -> `PERMISSION_DENIED`.
7. **Invalid Tool Injection**: User A creates session with `tools: ["shell_exec"]` -> `PERMISSION_DENIED`.
8. **Forged Timestamp**: User A creates session with backdated `createdAt` != `request.time` -> `PERMISSION_DENIED`.
9. **Immutable Owner Rewrite**: User A updates existing session to change `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
10. **Orphaned Report Artifact**: User A writes `/users/userA/sessions/nonexistent/artifacts/report` -> `PERMISSION_DENIED`.
11. **Malicious Citation URL**: User A writes report with `sources: [{ title: "Bad", url: "javascript:alert(1)", domain: "bad" }]` -> `PERMISSION_DENIED`.
12. **Unscoped List Query**: User B queries `/users/userA/sessions` -> `PERMISSION_DENIED`.

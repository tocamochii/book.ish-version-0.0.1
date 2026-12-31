# Security Specification — book.ish Firestore Rules

## 1. Data Invariants
1. Every document under `/users/{userId}` and `/users/{userId}/stories/{storyId}` is strictly private to the authenticated owner (`request.auth.uid == userId`).
2. `ownerId` inside every profile and story document must always equal `request.auth.uid` and `userId`, and is immutable after creation.
3. All document IDs (`userId`, `storyId`) must be `<= 128` characters and match `^[a-zA-Z0-9_\-]+$`.
4. All writes require a signed-in user with a verified email (`request.auth.token.email_verified == true`).
5. `createdAt` and `updatedAt` must equal `request.time` on create; `createdAt` is immutable on update and `updatedAt` must equal `request.time` on update.
6. Every story write must include a valid parent `/users/{userId}` profile document (`exists(...)` on create) or matching owner check on update.
7. Shadow/extra fields are rejected via `data.keys().hasAll(...) && data.keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.
8. PII (`email`) lives solely inside owner-only `/users/{userId}`; there are no blanket `isSignedIn()` reads anywhere.
9. `data` inside `/users/{userId}/stories/{storyId}` must be a native Firestore map with required `book_metadata`, `narrator_card`, `character_cards`, and `script_segments` keys (never JSON-stringified blobs).
10. Story lists are strictly bounded by path wildcard ownership (`request.auth.uid == userId`) and `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated read of profile**: `GET /users/alice` with `auth = null` → `PERMISSION_DENIED`.
2. **Cross-user PII read**: `GET /users/alice` as `bob` → `PERMISSION_DENIED`.
3. **Unverified email write**: `SET /users/alice` as `alice` with `email_verified = false` → `PERMISSION_DENIED`.
4. **Owner spoofing on profile create**: `CREATE /users/alice` as `bob` with `{ ownerId: 'alice', ... }` → `PERMISSION_DENIED`.
5. **Shadow field injection on profile create**: `CREATE /users/alice` as `alice` with extra `{ isAdmin: true }` → `PERMISSION_DENIED`.
6. **Client timestamp forgery on profile update**: `UPDATE /users/alice` with `updatedAt = '2020-01-01T00:00:00Z'` → `PERMISSION_DENIED`.
7. **Immutable createdAt tampering**: `UPDATE /users/alice` changing `createdAt` → `PERMISSION_DENIED`.
8. **Poisoned story ID**: `CREATE /users/alice/stories/bad..id$with/slashes` → `PERMISSION_DENIED`.
9. **Oversized displayName**: `UPDATE /users/alice` with 200-char `displayName` → `PERMISSION_DENIED`.
10. **Cross-user story list scraping**: `LIST /users/alice/stories` as `bob` → `PERMISSION_DENIED`.
11. **Story missing required schema or invalid data type**: `CREATE /users/alice/stories/s1` with `data: "stringified_json"` → `PERMISSION_DENIED`.
12. **Story update changing ownerId or id**: `UPDATE /users/alice/stories/s1` altering `ownerId` or `id` → `PERMISSION_DENIED`.

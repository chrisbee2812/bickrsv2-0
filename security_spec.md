# Security Specification & Payload-First TDD

## 1. Data Invariants
1. A `UserProfile` at `/users/{userId}` can only be read, created, updated, or deleted by the verified authenticated user whose `request.auth.uid == userId`.
2. A `Chapter` at `/users/{userId}/chapters/{chapterId}` belongs exclusively to `userId`. Its `ownerId` must equal `request.auth.uid`, and `ownerId` and `createdAt` are immutable after creation.
3. A `ChapterProgress` at `/users/{userId}/progress/{chapterId}` belongs exclusively to `userId`, must reference an existing chapter at `/users/{userId}/chapters/{chapterId}` on creation, and cannot mutate `ownerId`, `chapterId`, or `createdAt`.
4. All document IDs (`userId`, `chapterId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
5. All string fields enforce explicit `size()` limits matching `firebase-blueprint.json`; `paragraphs` is bounded to `<= 200` items; `completedSections` is bounded to `<= 20` items.
6. All timestamps (`createdAt`, `updatedAt`) must strictly equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/users/u1/chapters/c1` -> PERMISSION_DENIED.
2. Unverified email user creating `/users/u1` -> PERMISSION_DENIED.
3. Cross-user chapter read (`auth.uid = 'u2'` reading `/users/u1/chapters/c1`) -> PERMISSION_DENIED.
4. Identity spoofing on create (`auth.uid = 'u1'` creating chapter with `ownerId: 'u2'`) -> PERMISSION_DENIED.
5. Shadow field injection (`extraAdminFlag: true` on chapter create/update) -> PERMISSION_DENIED.
6. Oversized document ID (`chapterId` > 128 chars or containing invalid chars) -> PERMISSION_DENIED.
7. Oversized `title` (> 200 chars) or `frenchRawText` (> 50000 chars) -> PERMISSION_DENIED.
8. Invalid CEFR `level` (`"D1"`) or invalid `part` (`3`) -> PERMISSION_DENIED.
9. Client-forged `createdAt` or `updatedAt` timestamp != `request.time` -> PERMISSION_DENIED.
10. Mutating immutable `ownerId` or `createdAt` on chapter update -> PERMISSION_DENIED.
11. Orphaned `ChapterProgress` create referencing a non-existent `chapterId` -> PERMISSION_DENIED.
12. Unbounded array (`paragraphs` > 200 or `completedSections` > 20) -> PERMISSION_DENIED.

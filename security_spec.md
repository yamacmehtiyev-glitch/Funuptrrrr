# FUNUP Yeni Yil Security Specification

## 1. Data Invariants
1. A Banner must always specify `isPublic == true`, a non-empty `title` (<= 120 chars), valid positive `aspectWidth` and `aspectHeight`, `expiresAtMs > 0`, `deleteAtMs == expiresAtMs + 86400000`, `authorId == request.auth.uid`, and `createdAt == request.time`.
2. A BannerAsset must reference an existing or atomically created `/banners/{bannerId}`, carry `authorId == request.auth.uid`, and bound `posterDataUrl` strictly under 850,000 characters.
3. No unauthenticated user or unverified email account can create, modify, or delete documents.
4. `authorId` and `createdAt` are immutable on updates.
5. `admins` documents can never be self-created or modified by non-admins.
6. Public list queries on `/banners` enforce `resource.data.isPublic == true`.

## 2. The Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated banner create (`request.auth == null`).
2. Unverified email banner create (`email_verified == false`).
3. Spoofed `authorId` (`authorId != request.auth.uid`).
4. Shadow field injection (`isAdmin: true` or `extraField: "x"`).
5. Oversized `title` (> 120 chars) or `description` (> 2000 chars).
6. Forged `createdAt` timestamp (`createdAt != request.time`).
7. Invalid `deleteAtMs` (`deleteAtMs != expiresAtMs + 86400000`).
8. Invalid path ID (`bannerId` containing invalid characters or > 128 chars).
9. Updating immutable `authorId` or `createdAt` on an existing banner.
10. Non-owner, non-admin trying to delete an active banner before `deleteAtMs`.
11. Self-registering into `/admins/{uid}` as a regular user.
12. Spoofing admin email with `email_verified == false`.

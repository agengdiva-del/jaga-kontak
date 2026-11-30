# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Owner Isolation**: Every document in `/users/{userId}`, `/users/{userId}/blockedNumbers/{blockId}`, and `/users/{userId}/callLogs/{logId}` can only be read or written by the authenticated user whose `request.auth.uid == userId` and `email_verified == true`.
2. **Master Gate**: Subcollections under `/users/{userId}` verify the parent user profile document exists and belongs to `request.auth.uid`.
3. **Anti-Spoofing & Immutability**: `ownerId`, `uid`, and `createdAt` cannot be modified after creation. `updatedBy` on `/callerDirectory/{numberId}` must always equal `request.auth.uid`.
4. **Privilege Integrity**: Standard users cannot set `isVerified: true` on `/callerDirectory/{numberId}` or write to `/databaseUpdates/{updateId}` or `/admins/{adminId}`.
5. **Temporal & Volumetric Integrity**: All `createdAt`/`updatedAt` timestamps must equal `request.time`. Every string and array enforces strict `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read on User Profile**: `GET /users/userA` with `auth == null`.
2. **Cross-Tenant Read on Blocked Numbers**: `GET /users/userA/blockedNumbers/block1` as `userB`.
3. **Unverified Email Write**: `CREATE /users/userA/blockedNumbers/block1` with `auth.uid == 'userA'` and `email_verified == false`.
4. **Shadow Field Injection**: `CREATE /users/userA` with extra ghost field `isAdmin: true`.
5. **OwnerId Spoofing**: `CREATE /users/userA/blockedNumbers/block1` with `ownerId: 'userB'` while signed in as `userA`.
6. **Privilege Escalation on Caller Directory**: `CREATE /callerDirectory/628111222333` with `isVerified: true` as non-admin user.
7. **Immutable Field Tampering**: `UPDATE /users/userA/blockedNumbers/block1` changing `createdAt` or `ownerId`.
8. **Client-Forged Timestamp**: `CREATE /users/userA/callLogs/log1` with past/future `createdAt` instead of `request.time`.
9. **Path ID Poisoning**: `CREATE /callerDirectory/bad$id!@#` violating `^[a-zA-Z0-9_\-]+$`.
10. **Value Poisoning (Denial of Wallet)**: `CREATE /users/userA/blockedNumbers/block1` with `encryptedNote` > 2048 chars or `tags` > 10 items.
11. **Blanket List Query Scraping**: `LIST /users/userA/blockedNumbers` by `userB` or without ownership check.
12. **Unauthorized Database Update Write**: `CREATE /databaseUpdates/v99` by non-admin user.

# Security Specification — Sophia Social Commerce

## 1. Data Invariants
1. **Identity Integrity**: A `userProfiles/{userId}` or `userPrivate/{userId}` document may only be created or updated by `request.auth.uid == userId` with a verified email (`request.auth.token.email_verified == true`), and `data.uid` must equal `request.auth.uid`.
2. **PII Isolation**: `userPrivate/{userId}` holds `email`, `phone`, and `deliveryAddress`. Non-owners are denied both `get` and `list` access.
3. **Storefront Ownership**: A `vendors/{vendorId}` storefront must have `ownerUid == request.auth.uid` and only the store owner may update or delete it.
4. **Clip-to-Store Relational Integrity**: A `clips/{clipId}` post can only be created when `incoming().vendorId` exists in `/vendors` and belongs to `request.auth.uid`.
5. **Immutable Audit Fields & Server Timestamps**: `uid`, `ownerUid`, `vendorId`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.

## 2. "Dirty Dozen" Adversarial Payloads (Must All Fail with PERMISSION_DENIED)
1. **Unauthenticated Write**: Create `/clips/c1` with `request.auth == null`.
2. **Unverified Email Write**: Create `/userProfiles/u1` with `email_verified: false`.
3. **UID Spoofing**: Create `/userProfiles/victimUid` as `attackerUid` with `uid: "victimUid"`.
4. **Shadow Field Injection**: Create `/userProfiles/u1` with extra ghost field `isAdmin: true` or `isVerified: true`.
5. **PII Cross-Read**: `get(/userPrivate/victimUid)` as `attackerUid`.
6. **PII Collection Scrape**: `list(/userPrivate)` as any signed-in user.
7. **Orphan Clip Creation**: Create `/clips/c2` referencing a non-existent `vendorId: "ghost-vendor"`.
8. **Cross-Vendor Clip Hijack**: Create `/clips/c3` referencing another user's `vendorId`.
9. **ID Poisoning**: Create `/clips/<1500-char string>` or `/vendors/bad$id!`.
10. **Client Timestamp Forgery**: Create `/clips/c4` with backdated `createdAt` != `request.time`.
11. **Clip Price / Owner Tampering by Non-Owner**: Update `/clips/c1` field `priceNaira` or `ownerUid` as another signed-in user.
12. **Unbounded Array / Oversized String**: Create `/clips/c5` with `sizesOrSpecs` containing 20 items or a 1,000-character `title`.

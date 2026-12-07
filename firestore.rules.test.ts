/**
 * Security Rules Specification & Boundary Test Matrix for Sophia
 * Validates that every schema invariant declared in firebase-blueprint.json
 * aligns with the Eight Pillars constraints enforced in firestore.rules.
 */

export interface DirtyPayloadCase {
  name: string;
  collection: 'userProfiles' | 'userPrivate' | 'vendors' | 'clips';
  operation: 'get' | 'list' | 'create' | 'update';
  expectedOutcome: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_SECURITY_CASES: DirtyPayloadCase[] = [
  {
    name: 'Unauthenticated clip write',
    collection: 'clips',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isVerifiedUser() requires request.auth != null and email_verified == true.',
  },
  {
    name: 'Unverified email user profile write',
    collection: 'userProfiles',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isVerifiedUser() enforces request.auth.token.email_verified == true.',
  },
  {
    name: 'UID spoofing on profile creation',
    collection: 'userProfiles',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isOwner(userId) and data.uid == request.auth.uid reject mismatched IDs.',
  },
  {
    name: 'Shadow admin field injection',
    collection: 'userProfiles',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'data.keys().hasOnly(...) rejects unallowlisted shadow fields such as isAdmin.',
  },
  {
    name: 'Cross-user PII get',
    collection: 'userPrivate',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'userPrivate get is strictly restricted to isOwner(userId).',
  },
  {
    name: 'Blanket PII list scrape',
    collection: 'userPrivate',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'userPrivate explicitly sets allow list: if false.',
  },
  {
    name: 'Orphan clip without valid vendor',
    collection: 'clips',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'exists(/vendors/$(vendorId)) blocks orphan clip records.',
  },
  {
    name: 'Cross-vendor clip hijack',
    collection: 'clips',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'get(/vendors/$(vendorId)).data.ownerUid == request.auth.uid blocks posting into another vendor store.',
  },
  {
    name: 'ID poisoning with invalid chars or length > 128',
    collection: 'clips',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isValidId(clipId) enforces ^[a-zA-Z0-9_\\-]+$ and size <= 128.',
  },
  {
    name: 'Client-forged createdAt timestamp',
    collection: 'clips',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'incoming().createdAt == request.time blocks forged timestamps.',
  },
  {
    name: 'Non-owner tampering with clip priceNaira',
    collection: 'clips',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Non-owners are restricted by affectedKeys().hasOnly(["likes", "updatedAt"]).',
  },
  {
    name: 'Unbounded sizesOrSpecs array (> 10)',
    collection: 'clips',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'sizesOrSpecs.size() <= 10 enforces Pillar 5 array bounds.',
  },
];

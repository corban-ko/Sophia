import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AdminDisputeDecision,
  DeliveryStepIndex,
  EscrowOrder,
  EscrowStatus,
  PlatformSettings,
  ProblemReason,
  VendorVerificationIdType,
  VendorVerificationRequest,
} from '../types/sophia';
import { normalizeImageMedia, normalizeRemoteVideoUrl } from './sophiaAccountService';

export const ADMIN_EMAIL = 'faithkate123komumech@gmail.com';
export const DEFAULT_NEW_SELLER_LIMIT_NAIRA = 50000;
export const AUTO_RELEASE_DURATION_MS = 3 * 24 * 60 * 60 * 1000; // 3 days
export const VENDOR_REPLY_WINDOW_MS = 48 * 60 * 60 * 1000; // 48 hours

export function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL);
}

export function generateSixDigitCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

const toSafeId = (raw: string): string =>
  raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, 120) || `id-${Date.now()}`;

const clampStr = (val: string, min: number, max: number, fallback: string): string => {
  const cleaned = val.trim().slice(0, max);
  return cleaned.length < min ? fallback.slice(0, max) : cleaned;
};

const formatTimestampLabel = (ts: unknown): string => {
  if (ts instanceof Timestamp) {
    return ts.toDate().toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return 'Just now';
};

export function mapDocToOrder(data: Record<string, unknown>): EscrowOrder {
  const hasProblem = Boolean(data.problemReason && data.problemOpenedAtMs);
  return {
    id: String(data.id),
    buyerUid: data.buyerUid ? String(data.buyerUid) : undefined,
    vendorId: String(data.vendorId),
    vendorOwnerUid: data.vendorOwnerUid ? String(data.vendorOwnerUid) : undefined,
    buyerName: String(data.buyerName || 'Sophia Buyer'),
    itemsSummary: String(data.itemsSummary || 'Sophia Order'),
    itemSubtotalNaira: Number(data.itemSubtotalNaira || 0),
    deliveryPartner:
      (data.deliveryPartner as EscrowOrder['deliveryPartner']) || 'Gokada Express',
    deliveryFeeNaira: Number(data.deliveryFeeNaira || 0),
    platformCommissionNaira: Number(data.platformCommissionNaira || 0),
    totalPaidNaira: Number(data.totalPaidNaira || 0),
    riderName: String(data.riderName || 'Sophia Rider'),
    riderPlate: String(data.riderPlate || 'LAG-001'),
    routeLabel: String(data.routeLabel || 'Lagos'),
    etaLabel: String(data.etaLabel || 'In progress'),
    stepIndex: Math.max(0, Math.min(3, Number(data.stepIndex || 0))) as DeliveryStepIndex,
    deliveryCode: String(data.deliveryCode || '123456'),
    deliveredAtMs:
      typeof data.deliveredAtMs === 'number' ? data.deliveredAtMs : undefined,
    autoReleasePausedAtMs:
      typeof data.autoReleasePausedAtMs === 'number'
        ? data.autoReleasePausedAtMs
        : undefined,
    escrowStatus: (data.escrowStatus as EscrowStatus) || 'Held in Escrow',
    payoutSplitBuyerNaira:
      typeof data.payoutSplitBuyerNaira === 'number'
        ? data.payoutSplitBuyerNaira
        : undefined,
    payoutSplitVendorNaira:
      typeof data.payoutSplitVendorNaira === 'number'
        ? data.payoutSplitVendorNaira
        : undefined,
    adminDecision: data.adminDecision as AdminDisputeDecision | undefined,
    adminNote: data.adminNote ? String(data.adminNote) : undefined,
    resolvedAtMs:
      typeof data.resolvedAtMs === 'number' ? data.resolvedAtMs : undefined,
    createdAt: formatTimestampLabel(data.createdAt),
    trackingCode: String(data.trackingCode || 'SPH-LAG'),
    problemReport: hasProblem
      ? {
          reason: (data.problemReason as ProblemReason) || 'not_as_shown',
          note: String(data.problemNote || ''),
          photoUrls: Array.isArray(data.problemMediaUrls)
            ? data.problemMediaUrls.map(String)
            : undefined,
          hasVideo: Boolean(data.problemHasVideo),
          videoUrl: data.problemVideoUrl ? String(data.problemVideoUrl) : undefined,
          openedAtMs: Number(data.problemOpenedAtMs || Date.now()),
          vendorReplyText: data.vendorReplyText
            ? String(data.vendorReplyText)
            : undefined,
          vendorRepliedAtMs:
            typeof data.vendorRepliedAtMs === 'number'
              ? data.vendorRepliedAtMs
              : undefined,
        }
      : undefined,
  };
}

export async function createOrderInFirestore(
  order: EscrowOrder,
  buyerUid: string,
  vendorOwnerUid: string
): Promise<void> {
  const orderId = toSafeId(order.id);
  const path = `orders/${orderId}`;
  try {
    await setDoc(doc(db, 'orders', orderId), {
      id: orderId,
      buyerUid: toSafeId(buyerUid),
      buyerName: clampStr(order.buyerName, 2, 80, 'Sophia Buyer'),
      vendorId: toSafeId(order.vendorId),
      vendorOwnerUid: toSafeId(vendorOwnerUid),
      itemsSummary: clampStr(order.itemsSummary, 2, 240, 'Sophia Order'),
      itemSubtotalNaira: Math.max(100, Math.round(order.itemSubtotalNaira)),
      deliveryPartner: order.deliveryPartner,
      deliveryFeeNaira: Math.max(0, Math.round(order.deliveryFeeNaira)),
      platformCommissionNaira: Math.max(0, Math.round(order.platformCommissionNaira)),
      totalPaidNaira: Math.max(100, Math.round(order.totalPaidNaira)),
      riderName: clampStr(order.riderName, 2, 80, 'Sophia Rider'),
      riderPlate: clampStr(order.riderPlate, 2, 40, 'LND-001'),
      routeLabel: clampStr(order.routeLabel, 2, 180, 'Lagos'),
      etaLabel: clampStr(order.etaLabel, 2, 160, 'Locked in safe escrow'),
      stepIndex: order.stepIndex,
      deliveryCode: /^\d{6}$/.test(order.deliveryCode) ? order.deliveryCode : '123456',
      escrowStatus: 'Held in Escrow',
      trackingCode: clampStr(order.trackingCode, 2, 40, orderId),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderStepInFirestore(
  orderId: string,
  stepIndex: DeliveryStepIndex,
  etaLabel: string,
  deliveredAtMs?: number
): Promise<void> {
  const safeId = toSafeId(orderId);
  const payload: Record<string, unknown> = {
    stepIndex,
    etaLabel: clampStr(etaLabel, 2, 160, 'Updated'),
    updatedAt: serverTimestamp(),
  };
  if (deliveredAtMs !== undefined) {
    payload.deliveredAtMs = deliveredAtMs;
  }
  try {
    await updateDoc(doc(db, 'orders', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${safeId}`);
  }
}

export async function releaseOrderEscrowInFirestore(
  orderId: string,
  opts: {
    byRole: 'buyer' | 'vendor';
    etaLabel: string;
    deliveredAtMs?: number;
    resolvedAtMs: number;
    vendorId?: string;
    nextCompletedOrdersCount?: number;
  }
): Promise<void> {
  const safeId = toSafeId(orderId);
  const payload: Record<string, unknown> = {
    escrowStatus: 'Released to Vendor',
    etaLabel: clampStr(opts.etaLabel, 2, 160, 'Released to vendor'),
    resolvedAtMs: opts.resolvedAtMs,
    updatedAt: serverTimestamp(),
  };
  if (opts.byRole === 'buyer') {
    payload.stepIndex = 3;
    if (opts.deliveredAtMs !== undefined) {
      payload.deliveredAtMs = opts.deliveredAtMs;
    }
  }
  try {
    await updateDoc(doc(db, 'orders', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${safeId}`);
  }

  if (opts.vendorId && typeof opts.nextCompletedOrdersCount === 'number') {
    try {
      await updateDoc(doc(db, 'vendors', toSafeId(opts.vendorId)), {
        completedOrdersCount: Math.max(0, Math.round(opts.nextCompletedOrdersCount)),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal if vendor doc is a local sample store
    }
  }
}

export async function openOrderProblemInFirestore(
  orderId: string,
  input: {
    reason: ProblemReason;
    note: string;
    photoUrls?: string[];
    hasVideo?: boolean;
    videoUrl?: string;
    openedAtMs: number;
  }
): Promise<void> {
  const safeId = toSafeId(orderId);
  const safePhotos = (input.photoUrls || [])
    .map((u) => normalizeImageMedia(u))
    .filter((u): u is string => Boolean(u))
    .slice(0, 3);
  const safeVideo = normalizeRemoteVideoUrl(input.videoUrl);

  const payload: Record<string, unknown> = {
    escrowStatus: 'Dispute Review',
    etaLabel: 'Problem open · Money held & timer stopped',
    autoReleasePausedAtMs: input.openedAtMs,
    problemReason: input.reason,
    problemNote: clampStr(input.note, 2, 400, 'Buyer reported an issue.'),
    problemHasVideo: Boolean(input.hasVideo || safeVideo),
    problemOpenedAtMs: input.openedAtMs,
    updatedAt: serverTimestamp(),
  };
  if (safePhotos.length > 0) {
    payload.problemMediaUrls = safePhotos;
  }
  if (safeVideo) {
    payload.problemVideoUrl = safeVideo;
  }

  try {
    await updateDoc(doc(db, 'orders', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${safeId}`);
  }
}

export async function submitVendorProblemReplyInFirestore(
  orderId: string,
  replyText: string,
  repliedAtMs: number
): Promise<void> {
  const safeId = toSafeId(orderId);
  try {
    await updateDoc(doc(db, 'orders', safeId), {
      vendorReplyText: clampStr(replyText, 2, 400, 'Vendor replied'),
      vendorRepliedAtMs: repliedAtMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${safeId}`);
  }
}

export async function resolveOrderProblemAsAdminInFirestore(
  orderId: string,
  input: {
    decision: AdminDisputeDecision;
    adminNote: string;
    buyerAmountNaira: number;
    vendorAmountNaira: number;
    etaLabel: string;
    resolvedAtMs: number;
    vendorId?: string;
    nextCompletedOrdersCount?: number;
    nextLostDisputesCount?: number;
  }
): Promise<void> {
  const safeId = toSafeId(orderId);
  const nextStatus: EscrowStatus =
    input.decision === 'refund_buyer'
      ? 'Refunded to Buyer'
      : input.decision === 'pay_vendor'
      ? 'Released to Vendor'
      : 'Split Resolved';

  try {
    await updateDoc(doc(db, 'orders', safeId), {
      escrowStatus: nextStatus,
      etaLabel: clampStr(input.etaLabel, 2, 160, 'Resolved by Admin'),
      adminDecision: input.decision,
      adminNote: clampStr(input.adminNote || 'Resolved by admin', 2, 300, 'Resolved'),
      payoutSplitBuyerNaira: Math.max(0, Math.round(input.buyerAmountNaira)),
      payoutSplitVendorNaira: Math.max(0, Math.round(input.vendorAmountNaira)),
      resolvedAtMs: input.resolvedAtMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${safeId}`);
  }

  if (input.vendorId) {
    try {
      const vendorUpdate: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (typeof input.nextCompletedOrdersCount === 'number') {
        vendorUpdate.completedOrdersCount = Math.max(
          0,
          Math.round(input.nextCompletedOrdersCount)
        );
      }
      if (typeof input.nextLostDisputesCount === 'number') {
        vendorUpdate.lostDisputesCount = Math.max(0, Math.round(input.nextLostDisputesCount));
      }
      await updateDoc(doc(db, 'vendors', toSafeId(input.vendorId)), vendorUpdate);
    } catch {
      // Non-fatal if vendor is sample
    }
  }
}

export async function fetchOrdersForUserOrAdmin(
  uid: string,
  email?: string | null
): Promise<EscrowOrder[]> {
  const map = new Map<string, EscrowOrder>();

  if (isAdminEmail(email)) {
    try {
      const snap = await getDocs(query(collection(db, 'orders'), limit(40)));
      snap.docs.forEach((d) => {
        const mapped = mapDocToOrder(d.data());
        map.set(mapped.id, mapped);
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
    return Array.from(map.values());
  }

  try {
    const buyerSnap = await getDocs(
      query(collection(db, 'orders'), where('buyerUid', '==', uid), limit(30))
    );
    buyerSnap.docs.forEach((d) => {
      const mapped = mapDocToOrder(d.data());
      map.set(mapped.id, mapped);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }

  try {
    const vendorSnap = await getDocs(
      query(collection(db, 'orders'), where('vendorOwnerUid', '==', uid), limit(30))
    );
    vendorSnap.docs.forEach((d) => {
      const mapped = mapDocToOrder(d.data());
      map.set(mapped.id, mapped);
    });
  } catch {
    // Ignore secondary query errors if user is customer only
  }

  return Array.from(map.values());
}

export function mapDocToVerificationRequest(
  data: Record<string, unknown>
): VendorVerificationRequest {
  return {
    vendorId: String(data.vendorId),
    ownerUid: data.ownerUid ? String(data.ownerUid) : undefined,
    vendorName: String(data.vendorName || 'Vendor'),
    phoneNumber: String(data.phoneNumber || ''),
    phoneConfirmed: Boolean(data.phoneConfirmed),
    idType: (data.idType as VendorVerificationIdType) || 'NIN Slip',
    idCardUrl: String(data.idCardUrl || ''),
    status: (data.status as VendorVerificationRequest['status']) || 'pending',
    adminNote: data.adminNote ? String(data.adminNote) : undefined,
    submittedAtLabel: formatTimestampLabel(data.submittedAt),
    reviewedAtLabel: data.reviewedAt ? formatTimestampLabel(data.reviewedAt) : undefined,
  };
}

export async function submitVendorVerificationInFirestore(input: {
  vendorId: string;
  ownerUid: string;
  vendorName: string;
  phoneNumber: string;
  idType: VendorVerificationIdType;
  idCardUrl: string;
}): Promise<VendorVerificationRequest> {
  const safeVendorId = toSafeId(input.vendorId);
  const safeOwnerUid = toSafeId(input.ownerUid);
  const safeIdUrl = normalizeImageMedia(input.idCardUrl);
  if (!safeIdUrl) {
    throw new Error('ID photo is missing or too large. Please upload a clear JPG or PNG.');
  }
  const safePhone = clampStr(input.phoneNumber, 7, 30, '+2348000000000');
  const safeName = clampStr(input.vendorName, 2, 60, 'Sophia Shop');

  const ref = doc(db, 'vendorVerifications', safeVendorId);
  let exists = false;
  try {
    const snap = await getDoc(ref);
    exists = snap.exists();
  } catch {
    exists = false;
  }

  const payload = {
    vendorId: safeVendorId,
    ownerUid: safeOwnerUid,
    vendorName: safeName,
    phoneNumber: safePhone,
    phoneConfirmed: true,
    idType: input.idType,
    idCardUrl: safeIdUrl,
    status: 'pending' as const,
    submittedAt: serverTimestamp(),
  };

  try {
    if (exists) {
      await updateDoc(ref, {
        vendorName: safeName,
        phoneNumber: safePhone,
        phoneConfirmed: true,
        idType: input.idType,
        idCardUrl: safeIdUrl,
        status: 'pending',
        submittedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `vendorVerifications/${safeVendorId}`);
  }

  try {
    await updateDoc(doc(db, 'vendors', safeVendorId), {
      verificationStatus: 'pending',
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal if vendor doc not synced
  }

  return {
    vendorId: safeVendorId,
    ownerUid: safeOwnerUid,
    vendorName: safeName,
    phoneNumber: safePhone,
    phoneConfirmed: true,
    idType: input.idType,
    idCardUrl: safeIdUrl,
    status: 'pending',
    submittedAtLabel: 'Just now',
  };
}

export async function fetchVerificationRequests(
  uid: string,
  email?: string | null,
  ownVendorId?: string
): Promise<VendorVerificationRequest[]> {
  if (isAdminEmail(email)) {
    try {
      const snap = await getDocs(query(collection(db, 'vendorVerifications'), limit(30)));
      return snap.docs.map((d) => mapDocToVerificationRequest(d.data()));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'vendorVerifications');
    }
  }

  if (!ownVendorId) return [];
  try {
    const snap = await getDoc(doc(db, 'vendorVerifications', toSafeId(ownVendorId)));
    if (snap.exists() && snap.data().ownerUid === uid) {
      return [mapDocToVerificationRequest(snap.data())];
    }
  } catch {
    // ignore
  }
  return [];
}

export async function reviewVendorVerificationAsAdminInFirestore(
  vendorId: string,
  decision: 'verified' | 'rejected',
  adminNote: string
): Promise<void> {
  const safeId = toSafeId(vendorId);
  try {
    await updateDoc(doc(db, 'vendorVerifications', safeId), {
      status: decision,
      adminNote: clampStr(adminNote || (decision === 'verified' ? 'Approved' : 'Rejected'), 1, 240, decision),
      reviewedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vendorVerifications/${safeId}`);
  }

  try {
    await updateDoc(doc(db, 'vendors', safeId), {
      verificationStatus: decision,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal if sample store
  }
}

export async function fetchPlatformSettingsFromFirestore(): Promise<PlatformSettings> {
  try {
    const snap = await getDoc(doc(db, 'platformConfig', 'settings'));
    if (snap.exists()) {
      const val = Number(snap.data().newSellerOrderLimitNaira);
      if (Number.isFinite(val) && val >= 1000) {
        return { newSellerOrderLimitNaira: val };
      }
    }
  } catch {
    // Fall back to default limit if not yet initialized
  }
  return { newSellerOrderLimitNaira: DEFAULT_NEW_SELLER_LIMIT_NAIRA };
}

export async function updateNewSellerLimitAsAdminInFirestore(
  limitNaira: number
): Promise<PlatformSettings> {
  const clamped = Math.max(1000, Math.min(10000000, Math.round(limitNaira)));
  try {
    await setDoc(doc(db, 'platformConfig', 'settings'), {
      newSellerOrderLimitNaira: clamped,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'platformConfig/settings');
  }
  return { newSellerOrderLimitNaira: clamped };
}

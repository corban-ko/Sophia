import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  DirectChatMessage,
  DirectConversation,
  LiveChatMessage,
  LiveRoom,
  ProductClip,
  UserAccountProfile,
  Vendor,
} from '../types/sophia';
import { normalizeImageMedia } from './sophiaAccountService';

const toSafeId = (raw: string): string =>
  raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, 120) || `id-${Date.now()}`;

const clampStr = (val: string, min: number, max: number, fallback: string): string => {
  const cleaned = val.trim().slice(0, max);
  if (cleaned.length < min) return fallback.slice(0, max);
  return cleaned;
};

const formatTimestampLabel = (ts: unknown): string => {
  if (ts instanceof Timestamp) {
    return ts.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return 'Just now';
};

const getTimestampMs = (ts: unknown): number => {
  if (ts instanceof Timestamp) return ts.toMillis();
  return Date.now();
};

/* --- Real-Time Live Rooms --- */

export function subscribeToLiveRooms(
  onRooms: (rooms: LiveRoom[]) => void
): () => void {
  const q = query(
    collection(db, 'liveRooms'),
    where('isLive', '==', true),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rooms: LiveRoom[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          ownerUid: data.ownerUid ? String(data.ownerUid) : undefined,
          title: String(data.title || 'Sophia Live Show'),
          vendorId: String(data.vendorId || ''),
          viewers: Number(data.viewers || 1),
          isLive: Boolean(data.isLive),
          sponsorName: String(data.sponsorName || 'Paystack Escrow'),
          sponsorPerk: String(data.sponsorPerk || '0% buyer escrow fee on live bids'),
          coverImageUrl: data.coverImageUrl ? String(data.coverImageUrl) : undefined,
          pinnedItem: {
            id: `pin-${d.id}`,
            clipId: String(data.pinnedClipId || ''),
            title: String(data.pinnedTitle || 'Featured Product'),
            vendorId: String(data.vendorId || ''),
            buyNowNaira: Number(data.pinnedBuyNowNaira || 15000),
            currentBidNaira: Number(data.pinnedCurrentBidNaira || 12000),
            highestBidder: String(data.pinnedHighestBidder || 'Opening bid'),
            remainingUnits: Number(data.pinnedRemainingUnits ?? 5),
            imageUrl: data.pinnedImageUrl ? String(data.pinnedImageUrl) : undefined,
          },
          chatMessages: [],
        };
      });
      onRooms(rooms);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'liveRooms');
    }
  );
}

export function subscribeToLiveRoomMessages(
  roomId: string,
  onMessages: (messages: LiveChatMessage[]) => void
): () => void {
  const safeRoomId = toSafeId(roomId);
  const q = query(
    collection(db, 'liveRooms', safeRoomId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const msgs: LiveChatMessage[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          senderUid: data.senderUid ? String(data.senderUid) : undefined,
          user: String(data.user || '@shopper'),
          text: String(data.text || ''),
          bidNaira: typeof data.bidNaira === 'number' ? data.bidNaira : undefined,
          timestamp: formatTimestampLabel(data.createdAt),
        };
      });
      onMessages(msgs);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `liveRooms/${safeRoomId}/messages`);
    }
  );
}

export async function createLiveRoomInFirestore(input: {
  ownerUid: string;
  vendorId: string;
  vendorName: string;
  title: string;
  sponsorName: string;
  clip: ProductClip;
}): Promise<LiveRoom> {
  const roomId = toSafeId(`live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  const safeOwnerUid = toSafeId(input.ownerUid);
  const safeVendorId = toSafeId(input.vendorId);
  const safeClipId = toSafeId(input.clip.id);
  const title = clampStr(input.title, 2, 100, `${input.vendorName} Live Show`);
  const sponsorName = clampStr(input.sponsorName, 2, 60, 'Paystack Escrow');
  const sponsorPerk =
    sponsorName === 'GIG Logistics'
      ? '₦1,200 flat Lagos & Abuja insured courier during live'
      : '0% buyer escrow fee on live bids tonight';
  const pinnedTitle = clampStr(input.clip.title, 2, 90, 'Featured Product');
  const buyNowNaira = Math.max(100, Math.min(50000000, Math.round(input.clip.priceNaira || 15000)));
  const openingBid = Math.max(100, Math.min(buyNowNaira, Math.round(input.clip.haggleFloorNaira || buyNowNaira * 0.85)));
  const remainingUnits = Math.max(0, Math.min(10000, Math.round(input.clip.stockCount ?? 5)));
  const safeCoverImage = normalizeImageMedia(input.clip.photoUrls?.[0] || input.clip.imageUrl);

  const payload: Record<string, unknown> = {
    id: roomId,
    ownerUid: safeOwnerUid,
    vendorId: safeVendorId,
    title,
    isLive: true,
    viewers: 1,
    sponsorName,
    sponsorPerk,
    pinnedClipId: safeClipId,
    pinnedTitle,
    pinnedBuyNowNaira: buyNowNaira,
    pinnedCurrentBidNaira: openingBid,
    pinnedHighestBidder: 'Opening bid',
    pinnedRemainingUnits: remainingUnits,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (safeCoverImage) {
    payload.coverImageUrl = safeCoverImage;
    payload.pinnedImageUrl = safeCoverImage;
  }

  try {
    await setDoc(doc(db, 'liveRooms', roomId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `liveRooms/${roomId}`);
  }

  const welcomeId = toSafeId(`msg-${Date.now()}`);
  try {
    await setDoc(doc(db, 'liveRooms', roomId, 'messages', welcomeId), {
      id: welcomeId,
      roomId,
      senderUid: safeOwnerUid,
      user: clampStr(input.vendorName, 1, 50, 'Vendor Host'),
      text: 'Welcome to the live room! Ask to see items up close or place a quick bid below.',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `liveRooms/${roomId}/messages/${welcomeId}`);
  }

  return {
    id: roomId,
    ownerUid: safeOwnerUid,
    title,
    vendorId: safeVendorId,
    viewers: 1,
    isLive: true,
    sponsorName,
    sponsorPerk,
    coverImageUrl: safeCoverImage,
    pinnedItem: {
      id: `pin-${roomId}`,
      clipId: safeClipId,
      title: pinnedTitle,
      vendorId: safeVendorId,
      buyNowNaira,
      currentBidNaira: openingBid,
      highestBidder: 'Opening bid',
      remainingUnits,
      imageUrl: safeCoverImage,
    },
    chatMessages: [],
  };
}

export async function endLiveRoomInFirestore(roomId: string): Promise<void> {
  const safeRoomId = toSafeId(roomId);
  try {
    await updateDoc(doc(db, 'liveRooms', safeRoomId), {
      isLive: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `liveRooms/${safeRoomId}`);
  }
}

export async function switchPinnedProductInFirestore(
  roomId: string,
  clip: ProductClip
): Promise<void> {
  const safeRoomId = toSafeId(roomId);
  const buyNowNaira = Math.max(100, Math.min(50000000, Math.round(clip.priceNaira || 15000)));
  const openingBid = Math.max(100, Math.min(buyNowNaira, Math.round(clip.haggleFloorNaira || buyNowNaira * 0.85)));
  const safeImg = normalizeImageMedia(clip.photoUrls?.[0] || clip.imageUrl);

  const payload: Record<string, unknown> = {
    pinnedClipId: toSafeId(clip.id),
    pinnedTitle: clampStr(clip.title, 2, 90, 'Featured Product'),
    pinnedBuyNowNaira: buyNowNaira,
    pinnedCurrentBidNaira: openingBid,
    pinnedHighestBidder: 'Opening bid',
    pinnedRemainingUnits: Math.max(0, Math.min(10000, Math.round(clip.stockCount ?? 5))),
    updatedAt: serverTimestamp(),
  };
  if (safeImg) {
    payload.pinnedImageUrl = safeImg;
  }

  try {
    await updateDoc(doc(db, 'liveRooms', safeRoomId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `liveRooms/${safeRoomId}`);
  }
}

export async function postLiveRoomMessageInFirestore(input: {
  roomId: string;
  senderUid: string;
  userLabel: string;
  text: string;
  bidNaira?: number;
}): Promise<void> {
  const safeRoomId = toSafeId(input.roomId);
  const msgId = toSafeId(`lmsg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  const safeSenderUid = toSafeId(input.senderUid);
  const safeUser = clampStr(input.userLabel, 1, 50, '@shopper');
  const safeText = clampStr(input.text, 1, 300, 'Hello!');

  const msgPayload: Record<string, unknown> = {
    id: msgId,
    roomId: safeRoomId,
    senderUid: safeSenderUid,
    user: safeUser,
    text: safeText,
    createdAt: serverTimestamp(),
  };
  if (typeof input.bidNaira === 'number' && input.bidNaira > 0) {
    msgPayload.bidNaira = Math.min(50000000, Math.round(input.bidNaira));
  }

  if (typeof input.bidNaira === 'number' && input.bidNaira > 0) {
    try {
      await updateDoc(doc(db, 'liveRooms', safeRoomId), {
        pinnedCurrentBidNaira: Math.min(50000000, Math.round(input.bidNaira)),
        pinnedHighestBidder: safeUser,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `liveRooms/${safeRoomId}`);
    }
  }

  try {
    await setDoc(doc(db, 'liveRooms', safeRoomId, 'messages', msgId), msgPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `liveRooms/${safeRoomId}/messages/${msgId}`);
  }
}

/* --- Direct Customer ↔ Vendor Chat --- */

export function buildConversationId(customerUid: string, vendorId: string): string {
  const c = toSafeId(customerUid).slice(0, 48);
  const v = toSafeId(vendorId).slice(0, 48);
  return toSafeId(`chat-${c}-${v}`);
}

const mapDocToConversation = (id: string, data: Record<string, unknown>): DirectConversation => ({
  id: String(data.id || id),
  customerUid: String(data.customerUid || ''),
  customerName: String(data.customerName || 'Customer'),
  customerAvatarUrl: data.customerAvatarUrl ? String(data.customerAvatarUrl) : undefined,
  vendorId: String(data.vendorId || ''),
  vendorOwnerUid: String(data.vendorOwnerUid || ''),
  vendorName: String(data.vendorName || 'Sophia Seller'),
  vendorAvatarUrl: data.vendorAvatarUrl ? String(data.vendorAvatarUrl) : undefined,
  vendorInitials: String(data.vendorInitials || 'SP'),
  vendorAccentHex: String(data.vendorAccentHex || '#0D7A5F'),
  clipId: data.clipId ? String(data.clipId) : undefined,
  clipTitle: data.clipTitle ? String(data.clipTitle) : undefined,
  lastMessageText: String(data.lastMessageText || ''),
  lastSenderUid: String(data.lastSenderUid || ''),
  updatedAtMs: getTimestampMs(data.updatedAt),
  updatedAtLabel: formatTimestampLabel(data.updatedAt),
});

export function subscribeToUserConversations(
  uid: string,
  onConversations: (conversations: DirectConversation[]) => void
): () => void {
  const safeUid = toSafeId(uid);
  const customerMap = new Map<string, DirectConversation>();
  const vendorMap = new Map<string, DirectConversation>();

  const emitMerged = () => {
    const merged = new Map<string, DirectConversation>([...customerMap, ...vendorMap]);
    const sorted = Array.from(merged.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    onConversations(sorted);
  };

  const qCustomer = query(
    collection(db, 'conversations'),
    where('customerUid', '==', safeUid),
    limit(30)
  );
  const qVendor = query(
    collection(db, 'conversations'),
    where('vendorOwnerUid', '==', safeUid),
    limit(30)
  );

  const unsubCustomer = onSnapshot(
    qCustomer,
    (snap) => {
      customerMap.clear();
      snap.docs.forEach((d) => {
        customerMap.set(d.id, mapDocToConversation(d.id, d.data()));
      });
      emitMerged();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'conversations');
    }
  );

  const unsubVendor = onSnapshot(
    qVendor,
    (snap) => {
      vendorMap.clear();
      snap.docs.forEach((d) => {
        vendorMap.set(d.id, mapDocToConversation(d.id, d.data()));
      });
      emitMerged();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'conversations');
    }
  );

  return () => {
    unsubCustomer();
    unsubVendor();
  };
}

export function subscribeToConversationMessages(
  conversationId: string,
  onMessages: (messages: DirectChatMessage[]) => void
): () => void {
  const safeConvId = toSafeId(conversationId);
  const q = query(
    collection(db, 'conversations', safeConvId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const msgs: DirectChatMessage[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          conversationId: String(data.conversationId || safeConvId),
          senderUid: String(data.senderUid || ''),
          senderRole: data.senderRole === 'vendor' ? 'vendor' : 'customer',
          senderName: String(data.senderName || 'User'),
          text: String(data.text || ''),
          clipTitle: data.clipTitle ? String(data.clipTitle) : undefined,
          timestampLabel: formatTimestampLabel(data.createdAt),
        };
      });
      onMessages(msgs);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `conversations/${safeConvId}/messages`);
    }
  );
}

export async function sendDirectChatMessageInFirestore(input: {
  senderUid: string;
  senderRole: 'customer' | 'vendor';
  senderProfile: UserAccountProfile;
  vendor: Vendor;
  text: string;
  clip?: ProductClip;
  existingConversation?: DirectConversation;
}): Promise<string> {
  const safeSenderUid = toSafeId(input.senderUid);
  const customerUid = input.existingConversation
    ? toSafeId(input.existingConversation.customerUid)
    : safeSenderUid;
  const vendorId = toSafeId(input.existingConversation?.vendorId || input.vendor.id);
  const vendorOwnerUid = toSafeId(
    input.existingConversation?.vendorOwnerUid || input.vendor.ownerUid || input.vendor.id
  );
  const conversationId = input.existingConversation
    ? toSafeId(input.existingConversation.id)
    : buildConversationId(customerUid, vendorId);

  const safeText = clampStr(input.text, 1, 500, 'Hello!');
  const lastMessageText = safeText.slice(0, 300);
  const senderName = clampStr(input.senderProfile.displayName, 2, 60, 'Sophia User');
  const customerName = input.existingConversation
    ? clampStr(input.existingConversation.customerName, 2, 60, 'Customer')
    : senderName;
  const vendorName = clampStr(
    input.existingConversation?.vendorName || input.vendor.name,
    2,
    60,
    'Sophia Vendor'
  );
  const vendorInitials = clampStr(
    input.existingConversation?.vendorInitials || input.vendor.initials,
    1,
    4,
    'SP'
  );
  const accentRaw = input.existingConversation?.vendorAccentHex || input.vendor.accentHex;
  const vendorAccentHex = /^#[0-9A-Fa-f]{6}$/.test(accentRaw) ? accentRaw : '#0D7A5F';

  const safeCustomerAvatar = normalizeImageMedia(
    input.senderRole === 'customer'
      ? input.senderProfile.avatarUrl
      : input.existingConversation?.customerAvatarUrl
  );
  const safeVendorAvatar = normalizeImageMedia(
    input.senderRole === 'vendor'
      ? input.vendor.avatarUrl || input.senderProfile.avatarUrl
      : input.vendor.avatarUrl || input.existingConversation?.vendorAvatarUrl
  );
  const safeClipId = input.clip ? toSafeId(input.clip.id) : input.existingConversation?.clipId;
  const safeClipTitle = input.clip
    ? clampStr(input.clip.title, 1, 90, 'Product')
    : input.existingConversation?.clipTitle;

  const convRef = doc(db, 'conversations', conversationId);
  let exists = false;
  try {
    const snap = await getDoc(convRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `conversations/${conversationId}`);
  }

  try {
    if (exists) {
      const updatePayload: Record<string, unknown> = {
        lastMessageText,
        lastSenderUid: safeSenderUid,
        updatedAt: serverTimestamp(),
      };
      if (input.senderRole === 'customer') {
        updatePayload.customerName = customerName;
        if (safeCustomerAvatar && safeCustomerAvatar.length <= 250000) {
          updatePayload.customerAvatarUrl = safeCustomerAvatar;
        }
      } else {
        updatePayload.vendorName = vendorName;
        if (safeVendorAvatar && safeVendorAvatar.length <= 250000) {
          updatePayload.vendorAvatarUrl = safeVendorAvatar;
        }
      }
      if (safeClipId && safeClipTitle) {
        updatePayload.clipId = safeClipId;
        updatePayload.clipTitle = safeClipTitle;
      }
      await updateDoc(convRef, updatePayload);
    } else {
      const createPayload: Record<string, unknown> = {
        id: conversationId,
        customerUid,
        customerName,
        vendorId,
        vendorOwnerUid,
        vendorName,
        vendorInitials,
        vendorAccentHex,
        lastMessageText,
        lastSenderUid: safeSenderUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (safeCustomerAvatar && safeCustomerAvatar.length <= 250000) {
        createPayload.customerAvatarUrl = safeCustomerAvatar;
      }
      if (safeVendorAvatar && safeVendorAvatar.length <= 250000) {
        createPayload.vendorAvatarUrl = safeVendorAvatar;
      }
      if (safeClipId && safeClipTitle) {
        createPayload.clipId = safeClipId;
        createPayload.clipTitle = safeClipTitle;
      }
      await setDoc(convRef, createPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `conversations/${conversationId}`);
  }

  const msgId = toSafeId(`cmsg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  const msgPayload: Record<string, unknown> = {
    id: msgId,
    conversationId,
    senderUid: safeSenderUid,
    senderRole: input.senderRole,
    senderName,
    text: safeText,
    createdAt: serverTimestamp(),
  };
  if (safeClipTitle) {
    msgPayload.clipTitle = safeClipTitle;
  }

  try {
    await setDoc(doc(db, 'conversations', conversationId, 'messages', msgId), msgPayload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `conversations/${conversationId}/messages/${msgId}`
    );
  }

  return conversationId;
}

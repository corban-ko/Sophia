import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AccountType,
  ClipKind,
  ProductCategory,
  ProductClip,
  UserAccountProfile,
  UserPrivateInfo,
  Vendor,
} from '../types/sophia';
import {
  deleteClipVideoBlob,
  loadClipVideoUrl,
  saveClipVideoBlob,
} from '../utils/mediaStorage';

const clampStr = (val: string, min: number, max: number, fallback: string): string => {
  const cleaned = val.trim().slice(0, max);
  if (cleaned.length < min) return fallback.slice(0, max);
  return cleaned;
};

const toSafeId = (raw: string): string =>
  raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, 120) || `id-${Date.now()}`;

const toSafeHandle = (name: string): string => {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 34);
  return `@${slug || 'sophia_shop'}`;
};

const toInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase().slice(0, 2);
  return name.trim().slice(0, 2).toUpperCase() || 'SP';
};

export const normalizeImageMedia = (url?: string): string | undefined => {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (trimmed.length === 0 || trimmed.length > 350000) return undefined;
  if (
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('https://') ||
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  ) {
    return trimmed;
  }
  return undefined;
};

export const normalizeRemoteVideoUrl = (url?: string): string | undefined => {
  if (!url) return undefined;
  const trimmed = url.trim().slice(0, 500);
  if (trimmed.startsWith('https://') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  return undefined;
};

export const mapFirestoreDocToVendor = (data: Record<string, unknown>): Vendor => {
  const name = String(data.name || 'Sophia Vendor');
  const category = (data.category as Exclude<ProductCategory, 'All'>) || 'Fashion';
  const neighborhood = String(data.neighborhood || 'Lekki Phase 1');
  const city = String(data.city || 'Lagos');
  return {
    id: String(data.id),
    ownerUid: data.ownerUid ? String(data.ownerUid) : undefined,
    name,
    handle: String(data.handle || toSafeHandle(name)),
    city,
    neighborhood,
    category,
    initials: String(data.initials || toInitials(name)),
    avatarUrl: data.avatarUrl ? String(data.avatarUrl) : undefined,
    accentHex: String(data.accentHex || '#0D7A5F'),
    bio: String(data.bio || `Verified ${category} seller in ${neighborhood}, ${city}.`),
    followers: typeof data.followersCount === 'number' ? data.followersCount : 1,
    following: false,
    joinedCommunity: false,
    escrowReleaseRate: '100%',
    completedOrders:
      typeof data.completedOrdersCount === 'number' ? data.completedOrdersCount : 0,
    lostDisputesCount:
      typeof data.lostDisputesCount === 'number' ? data.lostDisputesCount : 0,
    verificationStatus:
      (data.verificationStatus as Vendor['verificationStatus']) || 'unverified',
    avgDispatchTime: 'Same-day Lagos dispatch',
    trustRating: 5.0,
    badges: [
      { id: `bdg-${data.id}-1`, label: 'Verified Sophia Seller', metric: 'Escrow Active' },
      { id: `bdg-${data.id}-2`, label: `${neighborhood} Hub`, metric: 'Fast Dispatch' },
    ],
    communityDiscountCode: `${name.replace(/[^a-zA-Z]/g, '').slice(0, 5).toUpperCase() || 'SOPH'}10`,
    communityDiscountLabel: '10% off member haggle offers',
    earlyAccessDrop: 'New clips drop here first for club members',
    poll: {
      id: `poll-${data.id}`,
      question: `What should ${name} post next?`,
      closesIn: '3 days left',
      totalVotes: 1,
      options: [
        { id: 'opt-1', label: `More ${category} steals`, votes: 1 },
        { id: 'opt-2', label: 'Weekend bundle deals', votes: 0 },
      ],
    },
    communityMessages: [
      {
        id: `cm-${data.id}-welcome`,
        author: name,
        role: 'Vendor',
        text: `Welcome to ${name}'s club! Ask about sizes, real-life videos, or delivery times.`,
        timestamp: 'Just now',
      },
    ],
    boostTier: (data.boostTier as Vendor['boostTier']) || 'Standard',
  };
};

export const mapFirestoreDocToClip = (data: Record<string, unknown>): ProductClip => {
  const sizesRaw = Array.isArray(data.sizesOrSpecs) ? data.sizesOrSpecs.map(String) : ['Standard'];
  const highlightsRaw = Array.isArray(data.videoHighlights)
    ? data.videoHighlights.map(String)
    : ['0:03 Real daylight look'];
  const photoUrls = Array.isArray(data.photoUrls)
    ? data.photoUrls.map(String).filter(Boolean).slice(0, 4)
    : data.imageUrl
    ? [String(data.imageUrl)]
    : undefined;

  return {
    id: String(data.id),
    ownerUid: data.ownerUid ? String(data.ownerUid) : undefined,
    vendorId: String(data.vendorId),
    title: String(data.title || 'Sophia Item'),
    category: (data.category as Exclude<ProductCategory, 'All'>) || 'Fashion',
    clipKind: (data.clipKind as ClipKind) || 'Styling',
    durationSec: Number(data.durationSec || 24),
    priceNaira: Number(data.priceNaira || 15000),
    haggleFloorNaira: Number(data.haggleFloorNaira || 12000),
    stockCount: Number(data.stockCount ?? 5),
    sizesOrSpecs: sizesRaw.length > 0 ? sizesRaw.slice(0, 10) : ['Standard'],
    selectedSpec: String(data.selectedSpec || sizesRaw[0] || 'Standard'),
    caption: String(data.caption || ''),
    imageUrl: data.imageUrl ? String(data.imageUrl) : photoUrls?.[0],
    photoUrls,
    videoUrl: data.videoUrl ? String(data.videoUrl) : undefined,
    hasVideo: Boolean(data.hasVideo || data.videoUrl),
    fallbackTone: String(data.fallbackTone || 'from-emerald-950 via-stone-900 to-neutral-950'),
    likes: Number(data.likes || 0),
    saves: Number(data.saves || 0),
    isBoosted: Boolean(data.isBoosted),
    isPublished: data.isPublished !== false,
    sponsorTag: data.sponsorTag ? String(data.sponsorTag) : undefined,
    detailChecks: [],
    videoHighlights: highlightsRaw.length > 0 ? highlightsRaw.slice(0, 6) : ['0:03 Product check'],
  };
};

export async function fetchUserAccountBundle(uid: string): Promise<{
  profile: UserAccountProfile | null;
  privateInfo: UserPrivateInfo | null;
  vendorStore: Vendor | null;
}> {
  const profilePath = `userProfiles/${uid}`;
  let profile: UserAccountProfile | null = null;
  let privateInfo: UserPrivateInfo | null = null;
  let vendorStore: Vendor | null = null;

  try {
    const snap = await getDoc(doc(db, 'userProfiles', uid));
    if (snap.exists()) {
      const d = snap.data();
      profile = {
        uid: String(d.uid),
        displayName: String(d.displayName),
        accountType: d.accountType === 'vendor' ? 'vendor' : 'customer',
        city: String(d.city || 'Lagos'),
        avatarInitials: String(d.avatarInitials || 'SP'),
        avatarUrl: d.avatarUrl ? String(d.avatarUrl) : undefined,
        followersCount: typeof d.followersCount === 'number' ? d.followersCount : 0,
        vendorId: d.vendorId ? String(d.vendorId) : undefined,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  try {
    const privSnap = await getDoc(doc(db, 'userPrivate', uid));
    if (privSnap.exists()) {
      const p = privSnap.data();
      privateInfo = {
        uid: String(p.uid),
        email: String(p.email),
        phone: p.phone ? String(p.phone) : undefined,
        deliveryAddress: p.deliveryAddress ? String(p.deliveryAddress) : undefined,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `userPrivate/${uid}`);
  }

  if (profile?.vendorId) {
    try {
      const vSnap = await getDoc(doc(db, 'vendors', profile.vendorId));
      if (vSnap.exists()) {
        vendorStore = mapFirestoreDocToVendor(vSnap.data());
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `vendors/${profile.vendorId}`);
    }
  }

  return { profile, privateInfo, vendorStore };
}

export interface SaveAccountInput {
  uid: string;
  email: string;
  displayName: string;
  accountType: AccountType;
  city: string;
  phone?: string;
  avatarUrl?: string;
  existingProfile?: UserAccountProfile | null;
  existingPrivate?: UserPrivateInfo | null;
  vendorDetails?: {
    shopName: string;
    neighborhood: string;
    category: Exclude<ProductCategory, 'All'>;
    bio: string;
    accentHex: string;
  };
}

export async function saveSophiaAccount(input: SaveAccountInput): Promise<{
  profile: UserAccountProfile;
  privateInfo: UserPrivateInfo;
  vendorStore: Vendor | null;
}> {
  const safeUid = toSafeId(input.uid);
  const displayName = clampStr(input.displayName, 2, 60, 'Sophia User');
  const city = clampStr(input.city, 2, 60, 'Lekki, Lagos');
  const avatarInitials = toInitials(displayName);
  const safeEmail = clampStr(input.email || 'user@sophia.app', 3, 120, 'user@sophia.app');
  const safeAvatarUrl = normalizeImageMedia(input.avatarUrl ?? input.existingProfile?.avatarUrl);

  let vendorId = input.existingProfile?.vendorId;
  let vendorStore: Vendor | null = null;

  if (input.accountType === 'vendor' && input.vendorDetails) {
    const targetVendorId = vendorId || toSafeId(`vnd-${safeUid.slice(0, 20)}`);
    vendorId = targetVendorId;
    const shopName = clampStr(input.vendorDetails.shopName, 2, 60, `${displayName} Shop`);
    const neighborhood = clampStr(input.vendorDetails.neighborhood, 2, 50, city);
    const shortCity = city.includes(',') ? city.split(',').pop()!.trim() : city;
    const safeCity = clampStr(shortCity, 2, 40, 'Lagos');
    const bio = clampStr(
      input.vendorDetails.bio,
      4,
      240,
      `Authentic ${input.vendorDetails.category.toLowerCase()} drops in ${neighborhood}.`
    );
    const accentHex = /^#[0-9A-Fa-f]{6}$/.test(input.vendorDetails.accentHex)
      ? input.vendorDetails.accentHex
      : '#0D7A5F';
    const handle = toSafeHandle(shopName);
    const initials = toInitials(shopName);

    const vendorRef = doc(db, 'vendors', targetVendorId);
    let vendorExists = false;
    try {
      const existingVendorSnap = await getDoc(vendorRef);
      vendorExists = existingVendorSnap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `vendors/${targetVendorId}`);
    }

    try {
      const vendorUpdateFields: Record<string, unknown> = {
        name: shopName,
        handle,
        city: safeCity,
        neighborhood,
        category: input.vendorDetails.category,
        initials,
        accentHex,
        bio,
        isActive: true,
        updatedAt: serverTimestamp(),
      };
      if (safeAvatarUrl) {
        vendorUpdateFields.avatarUrl = safeAvatarUrl;
      }

      if (vendorExists) {
        await updateDoc(vendorRef, vendorUpdateFields);
      } else {
        await setDoc(vendorRef, {
          id: targetVendorId,
          ownerUid: safeUid,
          ...vendorUpdateFields,
          followersCount: 1,
          boostTier: 'Standard',
          verificationStatus: 'unverified',
          completedOrdersCount: 0,
          lostDisputesCount: 0,
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `vendors/${targetVendorId}`);
    }

    vendorStore = mapFirestoreDocToVendor({
      id: targetVendorId,
      ownerUid: safeUid,
      name: shopName,
      handle,
      city: safeCity,
      neighborhood,
      category: input.vendorDetails.category,
      initials,
      avatarUrl: safeAvatarUrl,
      followersCount: 1,
      accentHex,
      bio,
      boostTier: 'Standard',
    });
  } else if (vendorId) {
    try {
      const vSnap = await getDoc(doc(db, 'vendors', vendorId));
      if (vSnap.exists()) {
        vendorStore = mapFirestoreDocToVendor(vSnap.data());
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `vendors/${vendorId}`);
    }
  }

  const profileRef = doc(db, 'userProfiles', safeUid);
  const profilePayload: Record<string, unknown> = {
    uid: safeUid,
    displayName,
    accountType: input.accountType,
    city,
    avatarInitials,
    updatedAt: serverTimestamp(),
  };
  if (safeAvatarUrl) {
    profilePayload.avatarUrl = safeAvatarUrl;
  }
  if (vendorId) {
    profilePayload.vendorId = vendorId;
  }

  try {
    if (input.existingProfile) {
      await updateDoc(profileRef, profilePayload);
    } else {
      await setDoc(profileRef, {
        ...profilePayload,
        followersCount: 0,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `userProfiles/${safeUid}`);
  }

  const privRef = doc(db, 'userPrivate', safeUid);
  const trimmedPhone = input.phone?.trim().slice(0, 30);
  const privPayload: Record<string, unknown> = {
    uid: safeUid,
    email: safeEmail,
    updatedAt: serverTimestamp(),
  };
  if (trimmedPhone) {
    privPayload.phone = trimmedPhone;
  }

  try {
    if (input.existingPrivate) {
      await updateDoc(privRef, privPayload);
    } else {
      await setDoc(privRef, {
        ...privPayload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `userPrivate/${safeUid}`);
  }

  return {
    profile: {
      uid: safeUid,
      displayName,
      accountType: input.accountType,
      city,
      avatarInitials,
      avatarUrl: safeAvatarUrl,
      followersCount: input.existingProfile?.followersCount ?? 0,
      vendorId,
    },
    privateInfo: {
      uid: safeUid,
      email: safeEmail,
      phone: trimmedPhone || input.existingPrivate?.phone,
    },
    vendorStore,
  };
}

export async function updateUserAvatarInFirestore(
  uid: string,
  rawAvatarUrl: string,
  vendorId?: string
): Promise<string> {
  const safeAvatar = normalizeImageMedia(rawAvatarUrl);
  if (!safeAvatar) {
    throw new Error('Image is invalid or too large. Please pick a smaller JPG/PNG photo.');
  }

  try {
    await updateDoc(doc(db, 'userProfiles', uid), {
      avatarUrl: safeAvatar,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `userProfiles/${uid}`);
  }

  if (vendorId) {
    try {
      await updateDoc(doc(db, 'vendors', vendorId), {
        avatarUrl: safeAvatar,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `vendors/${vendorId}`);
    }
  }

  return safeAvatar;
}

export async function updateVendorFollowersInFirestore(
  vendorId: string,
  nextFollowersCount: number
): Promise<void> {
  try {
    await updateDoc(doc(db, 'vendors', vendorId), {
      followersCount: Math.max(0, Math.round(nextFollowersCount)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vendors/${vendorId}`);
  }
}

export async function switchAccountModeInFirestore(
  uid: string,
  accountType: AccountType
): Promise<void> {
  try {
    await updateDoc(doc(db, 'userProfiles', uid), {
      accountType,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `userProfiles/${uid}`);
  }
}

export async function fetchPublicVendorsAndClips(): Promise<{
  vendors: Vendor[];
  clips: ProductClip[];
}> {
  let vendors: Vendor[] = [];
  let clips: ProductClip[] = [];

  try {
    const vQuery = query(collection(db, 'vendors'), where('isActive', '==', true), limit(40));
    const vSnap = await getDocs(vQuery);
    vendors = vSnap.docs.map((d) => mapFirestoreDocToVendor(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'vendors');
  }

  try {
    const cQuery = query(collection(db, 'clips'), where('isPublished', '==', true), limit(50));
    const cSnap = await getDocs(cQuery);
    const mapped = cSnap.docs.map((d) => mapFirestoreDocToClip(d.data()));
    clips = await Promise.all(
      mapped.map(async (clip) => {
        if (!clip.videoUrl && clip.hasVideo) {
          const localVideo = await loadClipVideoUrl(clip.id);
          if (localVideo) {
            return { ...clip, videoUrl: localVideo };
          }
        }
        return clip;
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'clips');
  }

  return { vendors, clips };
}

export async function createVendorClipInFirestore(
  ownerUid: string,
  vendorId: string,
  clipData: Omit<ProductClip, 'id' | 'likes' | 'saves' | 'detailChecks'>,
  videoBlob?: Blob
): Promise<ProductClip> {
  const clipId = toSafeId(`clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  const priceNaira = Math.max(100, Math.min(50000000, Math.round(clipData.priceNaira || 15000)));
  const haggleFloorNaira = Math.max(
    100,
    Math.min(priceNaira, Math.round(clipData.haggleFloorNaira || Math.round(priceNaira * 0.85)))
  );
  const stockCount = Math.max(0, Math.min(10000, Math.round(clipData.stockCount ?? 8)));
  const sizesOrSpecs =
    clipData.sizesOrSpecs.length > 0
      ? clipData.sizesOrSpecs.slice(0, 10).map((s) => clampStr(s, 1, 40, 'Standard'))
      : ['Standard'];
  const videoHighlights =
    clipData.videoHighlights.length > 0
      ? clipData.videoHighlights.slice(0, 6).map((h) => clampStr(h, 1, 80, '0:03 Product check'))
      : ['0:03 Daylight reveal'];

  const sanitizedPhotos = (clipData.photoUrls || (clipData.imageUrl ? [clipData.imageUrl] : []))
    .map((p) => normalizeImageMedia(p))
    .filter((p): p is string => Boolean(p))
    .slice(0, 4);

  const imageUrl = sanitizedPhotos[0];
  const remoteVideoUrl = normalizeRemoteVideoUrl(clipData.videoUrl);

  const payload: Record<string, unknown> = {
    id: clipId,
    ownerUid: toSafeId(ownerUid),
    vendorId: toSafeId(vendorId),
    title: clampStr(clipData.title, 2, 90, 'New Sophia Item'),
    category: clipData.category,
    clipKind: clipData.clipKind,
    durationSec: Math.max(5, Math.min(180, Math.round(clipData.durationSec || 24))),
    priceNaira,
    haggleFloorNaira,
    stockCount,
    sizesOrSpecs,
    selectedSpec: clampStr(clipData.selectedSpec || sizesOrSpecs[0], 1, 40, sizesOrSpecs[0]),
    caption: clampStr(clipData.caption, 2, 300, 'Posted with Sophia Escrow protection.'),
    fallbackTone: clampStr(
      clipData.fallbackTone || 'from-emerald-950 via-stone-900 to-neutral-950',
      1,
      100,
      'from-emerald-950 via-stone-900 to-neutral-950'
    ),
    likes: 0,
    saves: 0,
    isBoosted: Boolean(clipData.isBoosted),
    isPublished: true,
    hasVideo: Boolean(remoteVideoUrl || videoBlob || clipData.hasVideo || clipData.videoUrl),
    videoHighlights,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (imageUrl) {
    payload.imageUrl = imageUrl;
  }
  if (sanitizedPhotos.length > 0) {
    payload.photoUrls = sanitizedPhotos;
  }
  if (remoteVideoUrl) {
    payload.videoUrl = remoteVideoUrl;
  }
  if (clipData.sponsorTag) {
    payload.sponsorTag = clipData.sponsorTag.trim().slice(0, 80);
  }

  try {
    await setDoc(doc(db, 'clips', clipId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `clips/${clipId}`);
  }

  let hydratedVideoUrl = remoteVideoUrl;
  if (videoBlob) {
    await saveClipVideoBlob(clipId, videoBlob);
    hydratedVideoUrl = URL.createObjectURL(videoBlob);
  } else if (clipData.videoUrl && clipData.videoUrl.startsWith('blob:')) {
    hydratedVideoUrl = clipData.videoUrl;
  }

  return mapFirestoreDocToClip({
    ...payload,
    videoUrl: hydratedVideoUrl,
  });
}

export async function updateVendorClipInFirestore(
  clipId: string,
  updates: {
    title?: string;
    priceNaira?: number;
    haggleFloorNaira?: number;
    stockCount?: number;
    caption?: string;
    isBoosted?: boolean;
    sponsorTag?: string;
  }
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.title !== undefined) payload.title = clampStr(updates.title, 2, 90, 'Item');
  if (updates.priceNaira !== undefined) {
    payload.priceNaira = Math.max(100, Math.min(50000000, Math.round(updates.priceNaira)));
  }
  if (updates.haggleFloorNaira !== undefined) {
    payload.haggleFloorNaira = Math.max(100, Math.round(updates.haggleFloorNaira));
  }
  if (updates.stockCount !== undefined) {
    payload.stockCount = Math.max(0, Math.min(10000, Math.round(updates.stockCount)));
  }
  if (updates.caption !== undefined) payload.caption = clampStr(updates.caption, 2, 300, 'Updated item');
  if (updates.isBoosted !== undefined) payload.isBoosted = Boolean(updates.isBoosted);
  if (updates.sponsorTag !== undefined) payload.sponsorTag = updates.sponsorTag.trim().slice(0, 80);

  try {
    await updateDoc(doc(db, 'clips', clipId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `clips/${clipId}`);
  }
}

export async function deleteVendorClipInFirestore(clipId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'clips', clipId));
    await deleteClipVideoBlob(clipId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `clips/${clipId}`);
  }
}

export async function updateVendorBoostInFirestore(
  vendorId: string,
  boostTier: 'Standard' | 'Feed Spotlight' | 'Verified Pro'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'vendors', vendorId), {
      boostTier,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vendors/${vendorId}`);
  }
}

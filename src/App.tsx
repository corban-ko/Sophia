import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  Briefcase,
  CheckCircle2,
  Compass,
  MessageCircle,
  Package,
  Radio,
  Shield,
  ShoppingBag,
  Tag,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import { EscrowCartDrawer, HaggleModal, ShareClipModal } from './components/ActionModals';
import { AdminModerationView } from './components/AdminModerationView';
import { AuthOnboardingModal } from './components/AuthOnboardingModal';
import { DiscoverFeed } from './components/DiscoverFeed';
import { HaggleBoardView } from './components/HaggleBoardView';
import { LiveShoppingView } from './components/LiveShoppingView';
import { MeView } from './components/MeView';
import { OrdersEscrowView } from './components/OrdersEscrowView';
import { ProfileDetailModal } from './components/ProfileDetailModal';
import { SellerStudioView } from './components/SellerStudioView';
import { ThemeToggle } from './components/ThemeToggle';
import { getVendorTrustState } from './components/VendorBadgePill';
import { VendorChatDrawer } from './components/VendorChatDrawer';
import { VendorCommunityModal } from './components/VendorCommunityModal';
import {
  formatNaira,
  INITIAL_CLIPS,
  INITIAL_HAGGLES,
  INITIAL_LIVE_ROOMS,
  INITIAL_ORDERS,
  INITIAL_REPLAY_HIGHLIGHTS,
  INITIAL_VENDORS,
  INITIAL_VERIFICATION_REQUESTS,
} from './data/mockSophiaData';
import { auth, googleProvider } from './firebase';
import {
  createVendorClipInFirestore,
  deleteVendorClipInFirestore,
  fetchPublicVendorsAndClips,
  fetchUserAccountBundle,
  saveSophiaAccount,
  switchAccountModeInFirestore,
  updateUserAvatarInFirestore,
  updateVendorBoostInFirestore,
  updateVendorClipInFirestore,
  updateVendorFollowersInFirestore,
} from './services/sophiaAccountService';
import {
  buildConversationId,
  createLiveRoomInFirestore,
  endLiveRoomInFirestore,
  postLiveRoomMessageInFirestore,
  sendDirectChatMessageInFirestore,
  subscribeToLiveRooms,
  subscribeToUserConversations,
  switchPinnedProductInFirestore,
} from './services/sophiaLiveChatService';
import {
  AUTO_RELEASE_DURATION_MS,
  createOrderInFirestore,
  DEFAULT_NEW_SELLER_LIMIT_NAIRA,
  fetchOrdersForUserOrAdmin,
  fetchPlatformSettingsFromFirestore,
  fetchVerificationRequests,
  generateSixDigitCode,
  isAdminEmail,
  openOrderProblemInFirestore,
  releaseOrderEscrowInFirestore,
  resolveOrderProblemAsAdminInFirestore,
  reviewVendorVerificationAsAdminInFirestore,
  submitVendorProblemReplyInFirestore,
  submitVendorVerificationInFirestore,
  updateNewSellerLimitAsAdminInFirestore,
  updateOrderStepInFirestore,
} from './services/sophiaTrustOrdersService';
import {
  compressImageFile,
  loadLowDataModePreference,
  loadOfflineSavedEntries,
  OfflineSavedEntry,
  saveClipVideoBlob,
  saveLowDataModePreference,
  saveOfflineSavedEntries,
} from './utils/mediaStorage';
import {
  AccountType,
  AdminDisputeDecision,
  AppTab,
  CartItem,
  DeliveryStepIndex,
  DirectConversation,
  EscrowOrder,
  HaggleOffer,
  LiveRoom,
  ProblemReason,
  ProductCategory,
  ProductClip,
  UserAccountProfile,
  UserPrivateInfo,
  Vendor,
  VendorVerificationIdType,
  VendorVerificationRequest,
} from './types/sophia';

const NAV_ITEMS: { id: AppTab; label: string; mobileLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'discover', label: 'Watch & Shop', mobileLabel: 'Watch', icon: Compass },
  { id: 'live', label: 'Live Party', mobileLabel: 'Live', icon: Radio },
  { id: 'haggles', label: 'Make a Deal', mobileLabel: 'Deals', icon: Tag },
  { id: 'orders', label: 'My Orders', mobileLabel: 'Orders', icon: Package },
  { id: 'studio', label: 'Sell Stuff', mobileLabel: 'Sell', icon: Briefcase },
  { id: 'me', label: 'Me', mobileLabel: 'Me', icon: UserIcon },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('discover');
  const [vendors, setVendors] = useState<Vendor[]>(INITIAL_VENDORS);
  const [clips, setClips] = useState<ProductClip[]>(INITIAL_CLIPS);
  const [liveRooms, setLiveRooms] = useState<LiveRoom[]>(INITIAL_LIVE_ROOMS);
  const [haggles, setHaggles] = useState<HaggleOffer[]>(INITIAL_HAGGLES);
  const [orders, setOrders] = useState<EscrowOrder[]>(INITIAL_ORDERS);

  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeClipId, setActiveClipId] = useState<string>(INITIAL_CLIPS[0].id);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const [bundleClipIds, setBundleClipIds] = useState<string[]>([]);
  const [haggleModalClips, setHaggleModalClips] = useState<ProductClip[] | null>(null);
  const [haggleModalIsBundle, setHaggleModalIsBundle] = useState(false);

  const [communityVendorId, setCommunityVendorId] = useState<string | null>(null);
  const [profileVendorId, setProfileVendorId] = useState<string | null>(null);
  const [shareClip, setShareClip] = useState<ProductClip | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('sophia-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'light';
  });

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserAccountProfile | null>(null);
  const [userPrivate, setUserPrivate] = useState<UserPrivateInfo | null>(null);
  const [userVendorStore, setUserVendorStore] = useState<Vendor | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'welcome' | 'login' | 'complete_profile'>('welcome');
  const [authModalRole, setAuthModalRole] = useState<AccountType>('customer');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [conversations, setConversations] = useState<DirectConversation[]>([]);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [chatTargetVendorId, setChatTargetVendorId] = useState<string | null>(null);
  const [chatTargetClipId, setChatTargetClipId] = useState<string | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [openHostStudioOnLive, setOpenHostStudioOnLive] = useState(false);

  // Feature 1, 2 & 3 states: Trust/Orders, Verification/Admin Limit, Low-Data & Offline Saved List
  const [newSellerLimitNaira, setNewSellerLimitNaira] = useState<number>(
    DEFAULT_NEW_SELLER_LIMIT_NAIRA
  );
  const [verificationRequests, setVerificationRequests] = useState<
    VendorVerificationRequest[]
  >(INITIAL_VERIFICATION_REQUESTS);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [lowDataMode, setLowDataMode] = useState<boolean>(() =>
    loadLowDataModePreference()
  );
  const [savedEntries, setSavedEntries] = useState<OfflineSavedEntry[]>(() =>
    loadOfflineSavedEntries()
  );
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    saveLowDataModePreference(lowDataMode);
  }, [lowDataMode]);

  useEffect(() => {
    saveOfflineSavedEntries(savedEntries);
  }, [savedEntries]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('sophia-theme', theme);
    } catch {
      // ignore storage failure
    }
  }, [theme]);

  // Load persisted vendor stores, clips & platform settings from Firestore on startup
  useEffect(() => {
    let active = true;
    fetchPublicVendorsAndClips()
      .then(({ vendors: dbVendors, clips: dbClips }) => {
        if (!active) return;
        if (dbVendors.length > 0) {
          setVendors((prev) => {
            const existingIds = new Set(dbVendors.map((v) => v.id));
            return [...dbVendors, ...prev.filter((v) => !existingIds.has(v.id))];
          });
        }
        if (dbClips.length > 0) {
          setClips((prev) => {
            const existingIds = new Set(dbClips.map((c) => c.id));
            return [...dbClips, ...prev.filter((c) => !existingIds.has(c.id))];
          });
          setActiveClipId(dbClips[0].id);
        }
      })
      .catch(() => {
        // Keep initial curated Lagos sample feed if offline or uninitialized
      });

    fetchPlatformSettingsFromFirestore()
      .then((settings) => {
        if (active) setNewSellerLimitNaira(settings.newSellerOrderLimitNaira);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  // Subscribe to Firebase Auth state + fetch user/admin orders & verification queue
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setUserPrivate(null);
        setUserVendorStore(null);
        setAuthReady(true);
        try {
          if (window.sessionStorage.getItem('sophia-welcome-dismissed') !== '1') {
            setAuthModalMode('welcome');
            setAuthModalOpen(true);
          }
        } catch {
          // ignore sessionStorage access errors
        }
        return;
      }

      try {
        setOrdersLoading(true);
        setOrdersError(null);
        const bundle = await fetchUserAccountBundle(user.uid);
        setUserProfile(bundle.profile);
        setUserPrivate(bundle.privateInfo);
        setUserVendorStore(bundle.vendorStore);
        if (bundle.vendorStore) {
          const store = bundle.vendorStore;
          setVendors((prev) => {
            const others = prev.filter((v) => v.id !== store.id);
            return [store, ...others];
          });
        }
        if (!bundle.profile) {
          setAuthModalMode('complete_profile');
          setAuthModalOpen(true);
        }

        const [dbOrders, dbVerifications] = await Promise.all([
          fetchOrdersForUserOrAdmin(user.uid, user.email).catch((err) => {
            setOrdersError(
              err instanceof Error ? err.message : 'Could not load cloud orders.'
            );
            return [] as EscrowOrder[];
          }),
          fetchVerificationRequests(
            user.uid,
            user.email,
            bundle.vendorStore?.id
          ).catch(() => [] as VendorVerificationRequest[]),
        ]);

        if (dbOrders.length > 0) {
          setOrders((prev) => {
            const dbIds = new Set(dbOrders.map((o) => o.id));
            return [...dbOrders, ...prev.filter((o) => !dbIds.has(o.id))];
          });
        }

        if (dbVerifications.length > 0) {
          setVerificationRequests((prev) => {
            const dbVendorIds = new Set(dbVerifications.map((r) => r.vendorId));
            return [
              ...dbVerifications,
              ...prev.filter((r) => !dbVendorIds.has(r.vendorId)),
            ];
          });
        }
      } catch {
        // Error surfaced cleanly via handleFirestoreError logs
      } finally {
        setOrdersLoading(false);
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  // Subscribe to active Firestore Live Rooms in real time
  useEffect(() => {
    const unsubscribe = subscribeToLiveRooms((dbRooms) => {
      setLiveRooms((prev) => {
        const dbIds = new Set(dbRooms.map((r) => r.id));
        const localOnly = prev.filter((r) => !r.ownerUid && !dbIds.has(r.id));
        return [...dbRooms, ...localOnly];
      });
    });
    return unsubscribe;
  }, []);

  // Subscribe to Customer <-> Vendor Direct Conversations for current signed-in user
  useEffect(() => {
    if (!firebaseUser) {
      setConversations([]);
      return;
    }
    const unsubscribe = subscribeToUserConversations(firebaseUser.uid, (items) => {
      setConversations(items);
    });
    return unsubscribe;
  }, [firebaseUser]);

  const toggleTheme = () => setTheme((t) => (t === 'light' ? 'dark' : 'light'));
  const toggleLowDataMode = () => setLowDataMode((prev) => !prev);
  const isAdminUser = isAdminEmail(firebaseUser?.email);

  const notify = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  };

  // Automatic 3-day release check for delivered orders without open problems
  useEffect(() => {
    const checkAutoRelease = () => {
      const now = Date.now();
      const dueOrders = orders.filter(
        (o) =>
          o.stepIndex === 3 &&
          o.escrowStatus === 'Held in Escrow' &&
          typeof o.deliveredAtMs === 'number' &&
          !o.problemReport &&
          now >= o.deliveredAtMs + AUTO_RELEASE_DURATION_MS
      );
      if (dueOrders.length === 0) return;

      const dueIds = new Set(dueOrders.map((d) => d.id));
      setOrders((prev) =>
        prev.map((o) =>
          dueIds.has(o.id)
            ? {
                ...o,
                escrowStatus: 'Released to Vendor',
                etaLabel: 'Auto-released after 3 days',
                resolvedAtMs: now,
              }
            : o
        )
      );

      dueOrders.forEach((order) => {
        const vendor = vendors.find((v) => v.id === order.vendorId);
        const nextCount = (vendor?.completedOrders || 0) + 1;
        setVendors((prev) =>
          prev.map((v) =>
            v.id === order.vendorId ? { ...v, completedOrders: nextCount } : v
          )
        );
        if (firebaseUser && (order.buyerUid === firebaseUser.uid || isAdminUser)) {
          void releaseOrderEscrowInFirestore(order.id, {
            byRole: 'buyer',
            etaLabel: 'Auto-released after 3 days',
            resolvedAtMs: now,
            vendorId: order.vendorId,
            nextCompletedOrdersCount: nextCount,
          }).catch(() => {});
        }
      });
    };

    checkAutoRelease();
    const timer = window.setInterval(checkAutoRelease, 60000);
    return () => window.clearInterval(timer);
  }, [orders, vendors, firebaseUser, isAdminUser]);

  /* --- Auth & Account Handlers --- */
  const handleDismissAuthModal = () => {
    setAuthModalOpen(false);
    setAuthError(null);
    try {
      window.sessionStorage.setItem('sophia-welcome-dismissed', '1');
    } catch {
      // ignore
    }
  };

  const handleOpenAuthModal = (role: AccountType, forceSetup?: boolean) => {
    setAuthModalRole(role);
    setAuthError(null);
    setAuthModalMode(forceSetup ? 'complete_profile' : 'login');
    setAuthModalOpen(true);
  };

  const handleStartGoogleSignIn = async (chosenRole: AccountType) => {
    setAuthModalRole(chosenRole);
    setAuthBusy(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const bundle = await fetchUserAccountBundle(cred.user.uid);
      setUserProfile(bundle.profile);
      setUserPrivate(bundle.privateInfo);
      setUserVendorStore(bundle.vendorStore);

      if (!bundle.profile) {
        setAuthModalMode('complete_profile');
        return;
      }

      if (chosenRole === 'vendor' && !bundle.vendorStore) {
        setAuthModalMode('complete_profile');
        return;
      }

      if (bundle.profile.accountType !== chosenRole) {
        await switchAccountModeInFirestore(cred.user.uid, chosenRole);
        setUserProfile({ ...bundle.profile, accountType: chosenRole });
      }

      if (bundle.vendorStore) {
        const store = bundle.vendorStore;
        setVendors((prev) => [store, ...prev.filter((v) => v.id !== store.id)]);
      }

      setAuthModalOpen(false);
      if (chosenRole === 'vendor') {
        setActiveTab('me');
      }
      notify(`Welcome back, ${bundle.profile.displayName}!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In did not complete.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCompleteProfile = async (payload: {
    displayName: string;
    accountType: AccountType;
    city: string;
    phone?: string;
    avatarUrl?: string;
    vendorDetails?: {
      shopName: string;
      neighborhood: string;
      category: Exclude<ProductCategory, 'All'>;
      bio: string;
      accentHex: string;
    };
  }) => {
    if (!firebaseUser) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      const saved = await saveSophiaAccount({
        uid: firebaseUser.uid,
        email: firebaseUser.email || 'user@sophia.app',
        displayName: payload.displayName,
        accountType: payload.accountType,
        city: payload.city,
        phone: payload.phone,
        avatarUrl: payload.avatarUrl,
        existingProfile: userProfile,
        existingPrivate: userPrivate,
        vendorDetails: payload.vendorDetails,
      });

      setUserProfile(saved.profile);
      setUserPrivate(saved.privateInfo);
      setUserVendorStore(saved.vendorStore);

      if (saved.vendorStore) {
        const store = saved.vendorStore;
        setVendors((prev) => [store, ...prev.filter((v) => v.id !== store.id)]);
      }

      setAuthModalOpen(false);
      try {
        window.sessionStorage.setItem('sophia-welcome-dismissed', '1');
      } catch {
        // ignore
      }

      if (saved.profile.accountType === 'vendor') {
        setActiveTab('me');
        notify(`Vendor shop "${saved.vendorStore?.name}" is ready! View your posts in Me.`);
      } else {
        notify(`Account created! Welcome to Sophia, ${saved.profile.displayName}.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save your profile.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSwitchAccountMode = async (nextMode: AccountType) => {
    if (!firebaseUser || !userProfile) return;
    if (nextMode === 'vendor' && !userVendorStore) {
      handleOpenAuthModal('vendor', true);
      return;
    }
    try {
      await switchAccountModeInFirestore(firebaseUser.uid, nextMode);
      setUserProfile({ ...userProfile, accountType: nextMode });
      notify(
        nextMode === 'vendor'
          ? `Switched to Vendor mode (${userVendorStore?.name}).`
          : 'Switched to Customer mode.'
      );
    } catch {
      notify('Could not switch account mode right now.');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setUserProfile(null);
      setUserPrivate(null);
      setUserVendorStore(null);
      notify('Signed out of Sophia.');
    } catch {
      notify('Could not sign out right now.');
    }
  };

  const handleUpdateAvatar = async (file: File) => {
    if (!firebaseUser || !userProfile) return;
    try {
      const compressed = await compressImageFile(file, 280, 0.8);
      const savedUrl = await updateUserAvatarInFirestore(
        firebaseUser.uid,
        compressed,
        userVendorStore?.id
      );
      setUserProfile((prev) => (prev ? { ...prev, avatarUrl: savedUrl } : prev));
      if (userVendorStore) {
        const updatedStore = { ...userVendorStore, avatarUrl: savedUrl };
        setUserVendorStore(updatedStore);
        setVendors((prev) =>
          prev.map((v) => (v.id === updatedStore.id ? { ...v, avatarUrl: savedUrl } : v))
        );
      }
      notify('Profile photo updated!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update profile photo.';
      notify(msg);
    }
  };

  /* --- Feed Handlers --- */
  const handleSelectSpec = (clipId: string, spec: string) => {
    setClips((prev) =>
      prev.map((c) => (c.id === clipId ? { ...c, selectedSpec: spec } : c))
    );
  };

  const handleToggleLike = (clipId: string, forceLike?: boolean) => {
    setClips((prev) =>
      prev.map((c) => {
        if (c.id !== clipId) return c;
        if (forceLike && c.liked) return c;
        const nextLiked = forceLike ? true : !c.liked;
        return {
          ...c,
          liked: nextLiked,
          likes: nextLiked ? c.likes + 1 : c.likes - 1,
        };
      })
    );
  };

  const handleToggleFollow = (vendorId: string) => {
    const targetVendor = vendors.find((v) => v.id === vendorId);
    if (!targetVendor) return;
    const nextFollowing = !targetVendor.following;
    const nextFollowers = Math.max(
      0,
      nextFollowing ? targetVendor.followers + 1 : targetVendor.followers - 1
    );

    setVendors((prev) =>
      prev.map((v) =>
        v.id === vendorId
          ? {
              ...v,
              following: nextFollowing,
              followers: nextFollowers,
            }
          : v
      )
    );
    if (userVendorStore?.id === vendorId) {
      setUserVendorStore((prev) =>
        prev ? { ...prev, following: nextFollowing, followers: nextFollowers } : prev
      );
    }
    if (firebaseUser && targetVendor.ownerUid) {
      void updateVendorFollowersInFirestore(vendorId, nextFollowers).catch(() => {});
    }
  };

  const handleRequestDetailCheck = (clipId: string, question: string) => {
    setClips((prev) =>
      prev.map((c) =>
        c.id === clipId
          ? {
              ...c,
              detailChecks: [
                {
                  id: `dc-${Date.now()}`,
                  requester: 'You (Buyer)',
                  question,
                  status: 'Pending Vendor Clip',
                  timestamp: 'Just now',
                },
                ...c.detailChecks,
              ],
            }
          : c
      )
    );
    notify('Detail check request sent to vendor.');
  };

  const handleToggleSaveClip = (clip: ProductClip) => {
    const vendor = vendors.find((v) => v.id === clip.vendorId);
    const exists = savedEntries.some((item) => item.clip.id === clip.id);
    if (exists) {
      setSavedEntries((prev) => prev.filter((item) => item.clip.id !== clip.id));
      notify('Removed from saved list.');
    } else {
      const entry: OfflineSavedEntry = {
        clip,
        vendorName: vendor?.name || 'Sophia Seller',
        vendorNeighborhood: vendor?.neighborhood || 'Lagos',
        savedAtMs: Date.now(),
      };
      setSavedEntries((prev) => [entry, ...prev]);
      notify('Saved! Available offline in Me.');
    }
  };

  const handleRemoveSavedEntry = (clipId: string) => {
    setSavedEntries((prev) => prev.filter((item) => item.clip.id !== clipId));
    notify('Removed from saved list.');
  };

  const handleBuyNow = (clip: ProductClip, overridePriceNaira?: number, fromHaggleId?: string) => {
    const price = overridePriceNaira ?? clip.priceNaira;
    const vendor = vendors.find((v) => v.id === clip.vendorId);
    const trust = getVendorTrustState(vendor, newSellerLimitNaira);
    if (trust.isNewSeller && price > newSellerLimitNaira) {
      notify(
        `${vendor?.name || 'This shop'} is a New seller. Max order is ${formatNaira(
          newSellerLimitNaira
        )}.`
      );
      return;
    }
    setCart((prev) => {
      const exists = prev.find((item) => item.clipId === clip.id && item.spec === clip.selectedSpec);
      if (exists) {
        return prev.map((item) =>
          item.clipId === clip.id && item.spec === clip.selectedSpec
            ? { ...item, quantity: item.quantity + 1, priceNaira: price }
            : item
        );
      }
      return [
        ...prev,
        {
          clipId: clip.id,
          vendorId: clip.vendorId,
          title: clip.title,
          spec: clip.selectedSpec,
          priceNaira: price,
          quantity: 1,
          imageUrl: clip.imageUrl,
          fromHaggleId,
        },
      ];
    });
    setIsCartOpen(true);
  };

  const handleToggleBundleItem = (clip: ProductClip) => {
    setBundleClipIds((prev) => {
      if (prev.includes(clip.id)) {
        return prev.filter((id) => id !== clip.id);
      }
      notify(`Added "${clip.title.slice(0, 26)}..." to bundle.`);
      return [...prev, clip.id];
    });
  };

  /* --- Vendor Community Handlers --- */
  const handleToggleJoinCommunity = (vendorId: string) => {
    setVendors((prev) =>
      prev.map((v) =>
        v.id === vendorId ? { ...v, joinedCommunity: !v.joinedCommunity } : v
      )
    );
  };

  const handleVotePoll = (vendorId: string, optionId: string) => {
    setVendors((prev) =>
      prev.map((v) => {
        if (v.id !== vendorId) return v;
        const previousVote = v.poll.votedOptionId;
        if (previousVote === optionId) return v;
        return {
          ...v,
          poll: {
            ...v.poll,
            votedOptionId: optionId,
            totalVotes: previousVote ? v.poll.totalVotes : v.poll.totalVotes + 1,
            options: v.poll.options.map((opt) => {
              if (opt.id === optionId) return { ...opt, votes: opt.votes + 1 };
              if (opt.id === previousVote) return { ...opt, votes: Math.max(0, opt.votes - 1) };
              return opt;
            }),
          },
        };
      })
    );
    notify('Restock vote recorded.');
  };

  const currentActorName = userProfile?.displayName || 'You (Adewale)';
  const currentActorHandle =
    userProfile?.accountType === 'vendor' && userVendorStore
      ? userVendorStore.handle
      : userProfile
      ? `@${userProfile.displayName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`
      : '@you_adewale';

  const handlePostCommunityMessage = (vendorId: string, text: string) => {
    setVendors((prev) =>
      prev.map((v) =>
        v.id === vendorId
          ? {
              ...v,
              communityMessages: [
                ...v.communityMessages,
                {
                  id: `cm-${Date.now()}`,
                  author: currentActorName,
                  role: 'Buyer',
                  text,
                  timestamp: 'Just now',
                },
              ],
            }
          : v
      )
    );
  };

  /* --- Direct Customer <-> Vendor Chat Handlers --- */
  const handleOpenVendorChat = (vendorId: string, clip?: ProductClip) => {
    setChatTargetVendorId(vendorId);
    setChatTargetClipId(clip?.id || null);
    if (firebaseUser) {
      const expectedConvId = buildConversationId(firebaseUser.uid, vendorId);
      const existing = conversations.find(
        (c) =>
          c.id === expectedConvId ||
          (c.vendorId === vendorId && c.customerUid === firebaseUser.uid)
      );
      setActiveConversationId(existing?.id || expectedConvId);
    } else {
      setActiveConversationId(null);
    }
    setChatDrawerOpen(true);
  };

  const handleOpenChatInbox = () => {
    setChatTargetVendorId(null);
    setChatTargetClipId(null);
    if (conversations.length > 0 && !activeConversationId) {
      setActiveConversationId(conversations[0].id);
    }
    setChatDrawerOpen(true);
  };

  const handleSendDirectMessage = async ({
    text,
    vendor,
    clip,
    existingConversation,
  }: {
    text: string;
    vendor: Vendor;
    clip?: ProductClip | null;
    existingConversation?: DirectConversation;
  }): Promise<string | null> => {
    if (!firebaseUser || !userProfile) {
      handleOpenAuthModal('customer');
      return null;
    }

    const isReplyingAsVendor = Boolean(
      existingConversation &&
        existingConversation.vendorOwnerUid === firebaseUser.uid &&
        existingConversation.customerUid !== firebaseUser.uid
    );
    const senderRole: 'customer' | 'vendor' = isReplyingAsVendor ? 'vendor' : 'customer';

    const convId = await sendDirectChatMessageInFirestore({
      senderUid: firebaseUser.uid,
      senderRole,
      senderProfile: userProfile,
      vendor,
      text,
      clip: clip || undefined,
      existingConversation,
    });
    setActiveConversationId(convId);
    return convId;
  };

  /* --- Live Rooms Handlers --- */
  const handlePlaceLiveBid = async (roomId: string, bidNaira: number) => {
    const targetRoom = liveRooms.find((r) => r.id === roomId);
    if (targetRoom?.ownerUid) {
      if (!firebaseUser) {
        handleOpenAuthModal('customer');
        notify('Sign in to place a live bid!');
        return;
      }
      try {
        await postLiveRoomMessageInFirestore({
          roomId,
          senderUid: firebaseUser.uid,
          userLabel: currentActorHandle,
          text: 'Placed live bid',
          bidNaira,
        });
        notify(`Live bid of ${formatNaira(bidNaira)} placed!`);
      } catch {
        notify('Could not submit live bid right now.');
      }
      return;
    }

    setLiveRooms((prev) =>
      prev.map((room) =>
        room.id === roomId
          ? {
              ...room,
              pinnedItem: {
                ...room.pinnedItem,
                currentBidNaira: bidNaira,
                highestBidder: currentActorHandle,
              },
              chatMessages: [
                {
                  id: `lc-${Date.now()}`,
                  user: currentActorHandle,
                  text: 'Placed live bid',
                  bidNaira,
                  timestamp: 'Just now',
                },
                ...room.chatMessages,
              ],
            }
          : room
      )
    );
    notify(`Live bid of ${formatNaira(bidNaira)} placed!`);
  };

  const handlePostLiveChat = async (roomId: string, text: string) => {
    const targetRoom = liveRooms.find((r) => r.id === roomId);
    if (targetRoom?.ownerUid) {
      if (!firebaseUser) {
        handleOpenAuthModal('customer');
        notify('Sign in to chat in live rooms!');
        return;
      }
      try {
        await postLiveRoomMessageInFirestore({
          roomId,
          senderUid: firebaseUser.uid,
          userLabel: currentActorHandle,
          text,
        });
      } catch {
        notify('Could not send live comment right now.');
      }
      return;
    }

    setLiveRooms((prev) =>
      prev.map((room) =>
        room.id === roomId
          ? {
              ...room,
              chatMessages: [
                {
                  id: `lc-${Date.now()}`,
                  user: currentActorHandle,
                  text,
                  timestamp: 'Just now',
                },
                ...room.chatMessages,
              ],
            }
          : room
      )
    );
  };

  const handleStartLiveRoom = async (
    title: string,
    vendorId: string,
    clipId: string,
    sponsorName: string
  ): Promise<string | null> => {
    const clip = clips.find((c) => c.id === clipId) || clips[0];
    if (firebaseUser && userVendorStore && userVendorStore.id === vendorId) {
      try {
        const createdRoom = await createLiveRoomInFirestore({
          ownerUid: firebaseUser.uid,
          vendorId,
          vendorName: userVendorStore.name,
          title,
          sponsorName,
          clip,
        });
        setLiveRooms((prev) => [createdRoom, ...prev.filter((r) => r.id !== createdRoom.id)]);
        notify(`Live room "${createdRoom.title}" is now broadcasting!`);
        return createdRoom.id;
      } catch {
        notify('Could not start live broadcast right now.');
        return null;
      }
    }

    const newRoom: LiveRoom = {
      id: `live-${Date.now()}`,
      title,
      vendorId,
      viewers: 42,
      isLive: true,
      sponsorName,
      sponsorPerk:
        sponsorName === 'GIG Logistics'
          ? '₦1,200 flat Lagos & Abuja insured courier during live'
          : '0% buyer escrow fee on live bids tonight',
      coverImageUrl: clip.imageUrl || '/src/assets/images/live_room_yaba_host_1796581260649.jpg',
      pinnedItem: {
        id: `pin-${Date.now()}`,
        clipId: clip.id,
        title: clip.title,
        vendorId: clip.vendorId,
        buyNowNaira: clip.priceNaira,
        currentBidNaira: clip.haggleFloorNaira,
        highestBidder: 'Opening bid',
        remainingUnits: clip.stockCount,
        imageUrl: clip.imageUrl,
      },
      chatMessages: [
        {
          id: `lc-${Date.now()}`,
          user: '@sophia_host',
          text: 'Live room opened! Ask for real-life close-ups or place a bid below.',
          timestamp: 'Just now',
        },
      ],
    };
    setLiveRooms((prev) => [newRoom, ...prev]);
    notify(`Live room "${title}" is now broadcasting!`);
    return newRoom.id;
  };

  const handleEndLiveRoom = async (roomId: string) => {
    const targetRoom = liveRooms.find((r) => r.id === roomId);
    if (firebaseUser && targetRoom?.ownerUid === firebaseUser.uid) {
      try {
        await endLiveRoomInFirestore(roomId);
      } catch {
        notify('Could not end live room in cloud right now.');
        return;
      }
    }
    setLiveRooms((prev) => prev.filter((r) => r.id !== roomId));
    notify('Live broadcast ended.');
  };

  const handleSwitchPinnedClip = async (roomId: string, clip: ProductClip) => {
    const targetRoom = liveRooms.find((r) => r.id === roomId);
    if (firebaseUser && targetRoom?.ownerUid === firebaseUser.uid) {
      try {
        await switchPinnedProductInFirestore(roomId, clip);
      } catch {
        notify('Could not switch pinned item right now.');
        return;
      }
    }
    setLiveRooms((prev) =>
      prev.map((r) =>
        r.id === roomId
          ? {
              ...r,
              pinnedItem: {
                ...r.pinnedItem,
                clipId: clip.id,
                title: clip.title,
                buyNowNaira: clip.priceNaira,
                currentBidNaira: clip.haggleFloorNaira,
                highestBidder: 'Opening bid',
                remainingUnits: clip.stockCount,
                imageUrl: clip.photoUrls?.[0] || clip.imageUrl,
              },
            }
          : r
      )
    );
    notify(`Now featuring "${clip.title}" in your live show!`);
  };

  /* --- Haggling Handlers --- */
  const handleSubmitNewHaggle = (
    targetClips: ProductClip[],
    offerNaira: number,
    note: string,
    isBundle: boolean
  ) => {
    const listTotal = targetClips.reduce((s, c) => s + c.priceNaira, 0);
    const newOffer: HaggleOffer = {
      id: `hag-${Date.now().toString().slice(-4)}`,
      vendorId: targetClips[0].vendorId,
      buyerName: `${currentActorName} · ${userProfile?.city || 'Lekki'}`,
      isBundle,
      items: targetClips.map((c) => ({
        clipId: c.id,
        title: `${c.title} (${c.selectedSpec})`,
        listPriceNaira: c.priceNaira,
        imageUrl: c.imageUrl,
      })),
      listTotalNaira: listTotal,
      offerNaira,
      note,
      status: 'Pending Vendor',
      expiresInHours: 24,
      createdAt: 'Just now',
    };
    setHaggles((prev) => [newOffer, ...prev]);
    setHaggleModalClips(null);
    if (isBundle) setBundleClipIds([]);
    setActiveTab('haggles');
    notify(`Formal 24h offer of ${formatNaira(offerNaira)} sent!`);
  };

  const handleVendorRespondHaggle = (
    haggleId: string,
    action: 'accept' | 'decline' | 'counter',
    counterNaira?: number
  ) => {
    setHaggles((prev) =>
      prev.map((h) => {
        if (h.id !== haggleId) return h;
        if (action === 'accept') return { ...h, status: 'Accepted' };
        if (action === 'decline') return { ...h, status: 'Declined' };
        return { ...h, status: 'Countered', counterNaira: counterNaira ?? h.offerNaira };
      })
    );
    notify(
      action === 'accept'
        ? 'Vendor accepted the offer — buyer can now pay into Escrow.'
        : action === 'decline'
        ? 'Offer declined.'
        : `1-tap counter offer of ${formatNaira(counterNaira || 0)} sent.`
    );
  };

  const handleBuyerRespondCounter = (haggleId: string, accept: boolean) => {
    setHaggles((prev) =>
      prev.map((h) =>
        h.id === haggleId ? { ...h, status: accept ? 'Accepted' : 'Declined' } : h
      )
    );
    notify(accept ? 'Counter accepted! Ready for Escrow Checkout.' : 'Counter declined.');
  };

  const handleCheckoutAcceptedHaggle = (haggle: HaggleOffer) => {
    const agreedTotal = haggle.counterNaira ?? haggle.offerNaira;
    const firstItem = haggle.items[0];
    const matchedClip = clips.find((c) => c.id === firstItem.clipId) || clips[0];
    setCart([
      {
        clipId: matchedClip.id,
        vendorId: haggle.vendorId,
        title:
          haggle.items.length > 1
            ? `Bundle: ${haggle.items.map((i) => i.title).join(' + ')}`
            : firstItem.title,
        spec: haggle.isBundle ? `${haggle.items.length}-Item Bundle` : matchedClip.selectedSpec,
        priceNaira: agreedTotal,
        quantity: 1,
        imageUrl: firstItem.imageUrl || matchedClip.imageUrl,
        fromHaggleId: haggle.id,
      },
    ]);
    setIsCartOpen(true);
  };

  /* --- Escrow Checkout, Safe Delivery, Problem Reporting & Admin Moderation Handlers --- */
  const handleConfirmEscrowPayment = ({
    buyerName,
    address,
    deliveryPartner,
    deliveryFeeNaira,
  }: {
    buyerName: string;
    phone: string;
    address: string;
    deliveryPartner: 'Gokada Express' | 'GIG Logistics' | 'Kwik Rider';
    deliveryFeeNaira: number;
  }) => {
    const subtotal = cart.reduce((s, item) => s + item.priceNaira * item.quantity, 0);
    const primaryVendorId = cart[0]?.vendorId || vendors[0].id;
    const primaryVendor = vendors.find((v) => v.id === primaryVendorId);
    const trust = getVendorTrustState(primaryVendor, newSellerLimitNaira);
    if (trust.isNewSeller && subtotal > newSellerLimitNaira) {
      notify(
        `New seller limit is ${formatNaira(newSellerLimitNaira)} per order.`
      );
      return;
    }

    const commission = Math.round(subtotal * 0.025);
    const newOrder: EscrowOrder = {
      id: `SPH-${Math.floor(8900 + Math.random() * 999)}`,
      buyerUid: firebaseUser?.uid,
      vendorId: primaryVendorId,
      vendorOwnerUid: primaryVendor?.ownerUid || primaryVendorId,
      buyerName,
      itemsSummary: cart.map((i) => `${i.title} (${i.quantity}x)`).join(', '),
      itemSubtotalNaira: subtotal,
      deliveryPartner,
      deliveryFeeNaira,
      platformCommissionNaira: commission,
      totalPaidNaira: subtotal + deliveryFeeNaira,
      riderName:
        deliveryPartner === 'GIG Logistics'
          ? 'GIGL Dispatch Hub'
          : deliveryPartner === 'Gokada Express'
          ? 'Sadiq Lawal'
          : 'Emeka Obi',
      riderPlate:
        deliveryPartner === 'GIG Logistics' ? 'WAYBILL #51204' : 'LND-731-LAG',
      routeLabel: `${primaryVendor?.neighborhood || 'Lagos'} → ${address}`,
      etaLabel: 'Payment held safely · Waiting for dispatch',
      stepIndex: 0,
      deliveryCode: generateSixDigitCode(),
      escrowStatus: 'Held in Escrow',
      createdAt: 'Just now',
      trackingCode: `${deliveryPartner.slice(0, 3).toUpperCase()}-${Math.floor(10000 + Math.random() * 89999)}`,
    };

    setOrders((prev) => [newOrder, ...prev]);
    if (firebaseUser) {
      void createOrderInFirestore(
        newOrder,
        firebaseUser.uid,
        primaryVendor?.ownerUid || primaryVendorId
      ).catch(() => {});
    }
    setCart([]);
    setIsCartOpen(false);
    setActiveTab('orders');
    notify(`Order #${newOrder.id} locked in safe escrow!`);
  };

  const handleAdvanceDeliveryStep = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target || target.stepIndex >= 3) return;
    const nextStep = (target.stepIndex + 1) as DeliveryStepIndex;
    const deliveredAtMs = nextStep === 3 ? Date.now() : target.deliveredAtMs;
    const etaMap: Record<DeliveryStepIndex, string> = {
      0: 'Money locked safely',
      1: `${target.deliveryPartner} rider picking up`,
      2: 'Rider on the way',
      3: 'Delivered · 6-digit code ready',
    };
    const nextEta = etaMap[nextStep];

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, stepIndex: nextStep, etaLabel: nextEta, deliveredAtMs }
          : o
      )
    );
    if (firebaseUser && (target.buyerUid === firebaseUser.uid || target.vendorOwnerUid === firebaseUser.uid)) {
      void updateOrderStepInFirestore(orderId, nextStep, nextEta, deliveredAtMs).catch(() => {});
    }
  };

  const handleConfirmAndReleaseEscrow = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    const now = Date.now();
    const vendor = vendors.find((v) => v.id === target.vendorId);
    const nextCompleted = (vendor?.completedOrders || 0) + 1;

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              stepIndex: 3,
              deliveredAtMs: o.deliveredAtMs || now,
              escrowStatus: 'Released to Vendor',
              etaLabel: 'Confirmed by buyer · Money released',
              resolvedAtMs: now,
            }
          : o
      )
    );
    setVendors((prev) =>
      prev.map((v) =>
        v.id === target.vendorId
          ? {
              ...v,
              completedOrders: nextCompleted,
              trustRating: Math.min(5, Number((v.trustRating + 0.01).toFixed(2))),
            }
          : v
      )
    );
    if (userVendorStore?.id === target.vendorId) {
      setUserVendorStore((prev) =>
        prev ? { ...prev, completedOrders: nextCompleted } : prev
      );
    }
    if (firebaseUser && (target.buyerUid === firebaseUser.uid || isAdminUser)) {
      void releaseOrderEscrowInFirestore(orderId, {
        byRole: 'buyer',
        etaLabel: 'Confirmed by buyer · Money released',
        deliveredAtMs: target.deliveredAtMs || now,
        resolvedAtMs: now,
        vendorId: target.vendorId,
        nextCompletedOrdersCount: nextCompleted,
      }).catch(() => {});
    }
    notify(`Order #${orderId} confirmed! Money sent to seller.`);
  };

  const handleReleaseWithRiderCode = async (
    orderId: string,
    enteredCode: string
  ): Promise<boolean> => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return false;
    if (enteredCode.trim() !== target.deliveryCode) {
      notify('Code did not match buyer code.');
      return false;
    }

    const now = Date.now();
    const vendor = vendors.find((v) => v.id === target.vendorId);
    const nextCompleted = (vendor?.completedOrders || 0) + 1;

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              stepIndex: 3,
              escrowStatus: 'Released to Vendor',
              etaLabel: 'Rider code verified · Money released',
              resolvedAtMs: now,
            }
          : o
      )
    );
    setVendors((prev) =>
      prev.map((v) =>
        v.id === target.vendorId
          ? { ...v, completedOrders: nextCompleted }
          : v
      )
    );
    if (userVendorStore?.id === target.vendorId) {
      setUserVendorStore((prev) =>
        prev ? { ...prev, completedOrders: nextCompleted } : prev
      );
    }
    if (
      firebaseUser &&
      (target.vendorOwnerUid === firebaseUser.uid ||
        target.buyerUid === firebaseUser.uid ||
        isAdminUser)
    ) {
      await releaseOrderEscrowInFirestore(orderId, {
        byRole: 'vendor',
        etaLabel: 'Rider code verified · Money released',
        resolvedAtMs: now,
        vendorId: target.vendorId,
        nextCompletedOrdersCount: nextCompleted,
      }).catch(() => {});
    }
    notify(`Code matched! Money released for #${orderId}.`);
    return true;
  };

  const handleSubmitProblemReport = async (
    orderId: string,
    payload: {
      reason: ProblemReason;
      note: string;
      photoUrls: string[];
      videoFile?: File;
    }
  ) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    const now = Date.now();
    let localVideoUrl: string | undefined;
    if (payload.videoFile) {
      try {
        await saveClipVideoBlob(`problem-${orderId}`, payload.videoFile);
      } catch {
        // fallback to object url only
      }
      localVideoUrl = URL.createObjectURL(payload.videoFile);
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              escrowStatus: 'Dispute Review',
              autoReleasePausedAtMs: now,
              etaLabel: 'Problem open · Money held & timer stopped',
              problemReport: {
                reason: payload.reason,
                note: payload.note,
                photoUrls: payload.photoUrls,
                hasVideo: Boolean(payload.videoFile),
                videoUrl: localVideoUrl,
                openedAtMs: now,
              },
            }
          : o
      )
    );

    if (firebaseUser && target.buyerUid === firebaseUser.uid) {
      await openOrderProblemInFirestore(orderId, {
        reason: payload.reason,
        note: payload.note,
        photoUrls: payload.photoUrls,
        hasVideo: Boolean(payload.videoFile),
        openedAtMs: now,
      }).catch(() => {});
    }
    notify(`Problem reported on #${orderId}. Money held & timer stopped.`);
  };

  const handleVendorReplyProblem = async (orderId: string, replyText: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target || !target.problemReport) return;
    const now = Date.now();

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId && o.problemReport
          ? {
              ...o,
              problemReport: {
                ...o.problemReport,
                vendorReplyText: replyText,
                vendorRepliedAtMs: now,
              },
            }
          : o
      )
    );

    if (firebaseUser && target.vendorOwnerUid === firebaseUser.uid) {
      await submitVendorProblemReplyInFirestore(orderId, replyText, now).catch(() => {});
    }
    notify(`Reply sent on #${orderId}.`);
  };

  const handleResolveDisputeAsAdmin = async (
    orderId: string,
    decision: AdminDisputeDecision,
    buyerSharePct: number,
    adminNote: string
  ) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    const now = Date.now();
    const total = target.itemSubtotalNaira;
    const buyerAmountNaira =
      decision === 'refund_buyer'
        ? total
        : decision === 'pay_vendor'
        ? 0
        : Math.round((total * buyerSharePct) / 100);
    const vendorAmountNaira = Math.max(0, total - buyerAmountNaira);
    const nextStatus =
      decision === 'refund_buyer'
        ? 'Refunded to Buyer'
        : decision === 'pay_vendor'
        ? 'Released to Vendor'
        : 'Split Resolved';
    const etaLabel =
      decision === 'refund_buyer'
        ? 'Admin refunded buyer'
        : decision === 'pay_vendor'
        ? 'Admin paid vendor'
        : `Admin split (${buyerSharePct}% buyer / ${100 - buyerSharePct}% vendor)`;

    const vendor = vendors.find((v) => v.id === target.vendorId);
    const nextCompleted =
      decision === 'pay_vendor'
        ? (vendor?.completedOrders || 0) + 1
        : vendor?.completedOrders;
    const nextLost =
      decision === 'refund_buyer'
        ? (vendor?.lostDisputesCount || 0) + 1
        : vendor?.lostDisputesCount;

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              escrowStatus: nextStatus,
              etaLabel,
              adminDecision: decision,
              adminNote: adminNote || etaLabel,
              payoutSplitBuyerNaira: buyerAmountNaira,
              payoutSplitVendorNaira: vendorAmountNaira,
              resolvedAtMs: now,
            }
          : o
      )
    );

    if (vendor && (nextCompleted !== undefined || nextLost !== undefined)) {
      setVendors((prev) =>
        prev.map((v) =>
          v.id === vendor.id
            ? {
                ...v,
                completedOrders: nextCompleted ?? v.completedOrders,
                lostDisputesCount: nextLost ?? v.lostDisputesCount,
              }
            : v
        )
      );
    }

    if (firebaseUser && isAdminUser) {
      await resolveOrderProblemAsAdminInFirestore(orderId, {
        decision,
        adminNote: adminNote || etaLabel,
        buyerAmountNaira,
        vendorAmountNaira,
        etaLabel,
        resolvedAtMs: now,
        vendorId: target.vendorId,
        nextCompletedOrdersCount: nextCompleted,
        nextLostDisputesCount: nextLost,
      }).catch(() => {});
    }
    notify(`Order #${orderId} resolved: ${etaLabel}.`);
  };

  const handleSubmitVendorVerification = async (payload: {
    vendorId: string;
    phone: string;
    idType: VendorVerificationIdType;
    idCardImageUrl: string;
  }) => {
    const vendor = vendors.find((v) => v.id === payload.vendorId);
    if (!vendor) return;

    if (firebaseUser && vendor.ownerUid === firebaseUser.uid) {
      const saved = await submitVendorVerificationInFirestore({
        vendorId: vendor.id,
        ownerUid: firebaseUser.uid,
        vendorName: vendor.name,
        phoneNumber: payload.phone,
        idType: payload.idType,
        idCardUrl: payload.idCardImageUrl,
      });
      setVerificationRequests((prev) => [
        saved,
        ...prev.filter((r) => r.vendorId !== vendor.id),
      ]);
    } else {
      const localReq: VendorVerificationRequest = {
        vendorId: vendor.id,
        ownerUid: vendor.ownerUid,
        vendorName: vendor.name,
        phoneNumber: payload.phone,
        phoneConfirmed: true,
        idType: payload.idType,
        idCardUrl: payload.idCardImageUrl,
        status: 'pending',
        submittedAtLabel: 'Just now',
      };
      setVerificationRequests((prev) => [
        localReq,
        ...prev.filter((r) => r.vendorId !== vendor.id),
      ]);
    }

    setVendors((prev) =>
      prev.map((v) =>
        v.id === vendor.id ? { ...v, verificationStatus: 'pending' } : v
      )
    );
    if (userVendorStore?.id === vendor.id) {
      setUserVendorStore((prev) =>
        prev ? { ...prev, verificationStatus: 'pending' } : prev
      );
    }
    notify('ID sent for admin review!');
  };

  const handleReviewVerificationAsAdmin = async (
    vendorId: string,
    decision: 'verified' | 'rejected',
    adminNote: string
  ) => {
    setVerificationRequests((prev) =>
      prev.map((r) =>
        r.vendorId === vendorId
          ? {
              ...r,
              status: decision,
              adminNote: adminNote || (decision === 'verified' ? 'Approved' : 'Rejected'),
              reviewedAtLabel: 'Just now',
            }
          : r
      )
    );
    setVendors((prev) =>
      prev.map((v) =>
        v.id === vendorId ? { ...v, verificationStatus: decision } : v
      )
    );
    if (userVendorStore?.id === vendorId) {
      setUserVendorStore((prev) =>
        prev ? { ...prev, verificationStatus: decision } : prev
      );
    }
    if (firebaseUser && isAdminUser) {
      await reviewVendorVerificationAsAdminInFirestore(
        vendorId,
        decision,
        adminNote
      ).catch(() => {});
    }
    notify(
      decision === 'verified'
        ? 'Vendor approved and given Verified badge!'
        : 'Verification rejected.'
    );
  };

  const handleUpdateNewSellerLimitAsAdmin = async (limitNaira: number) => {
    const clamped = Math.max(1000, Math.min(10000000, Math.round(limitNaira)));
    setNewSellerLimitNaira(clamped);
    if (firebaseUser && isAdminUser) {
      await updateNewSellerLimitAsAdminInFirestore(clamped).catch(() => {});
    }
    notify(`New seller order limit set to ${formatNaira(clamped)}.`);
  };

  /* --- Seller Studio & Me Post Handlers --- */
  const handlePublishClip = async (
    newClipData: Omit<ProductClip, 'id' | 'likes' | 'saves' | 'detailChecks'>,
    overrideVendorId?: string,
    videoBlob?: Blob
  ) => {
    const targetVendorId = overrideVendorId || newClipData.vendorId;
    if (firebaseUser && userVendorStore && targetVendorId === userVendorStore.id) {
      try {
        const persisted = await createVendorClipInFirestore(
          firebaseUser.uid,
          targetVendorId,
          newClipData,
          videoBlob
        );
        setClips((prev) => [persisted, ...prev]);
        setActiveClipId(persisted.id);
        notify(`Posted "${persisted.title}"! Saved to Watch & Shop and Me.`);
        return;
      } catch {
        notify('Could not save post to cloud right now.');
        return;
      }
    }

    const localVideoUrl = videoBlob ? URL.createObjectURL(videoBlob) : newClipData.videoUrl;
    const created: ProductClip = {
      ...newClipData,
      vendorId: targetVendorId,
      videoUrl: localVideoUrl,
      hasVideo: Boolean(localVideoUrl || newClipData.hasVideo),
      id: `clip-${Date.now()}`,
      likes: 1,
      saves: 0,
      detailChecks: [],
    };
    setClips((prev) => [created, ...prev]);
    setActiveClipId(created.id);
    notify(`Published "${created.title}" to Discover feed!`);
  };

  const handleUpdateClip = async (
    clipId: string,
    updates: { title?: string; priceNaira?: number; haggleFloorNaira?: number; stockCount?: number }
  ) => {
    setClips((prev) =>
      prev.map((c) => (c.id === clipId ? { ...c, ...updates } : c))
    );
    const target = clips.find((c) => c.id === clipId);
    if (firebaseUser && target?.ownerUid === firebaseUser.uid) {
      try {
        await updateVendorClipInFirestore(clipId, updates);
      } catch {
        notify('Saved locally; cloud sync had a hiccup.');
        return;
      }
    }
    notify('Post updated!');
  };

  const handleDeleteClip = async (clipId: string) => {
    const target = clips.find((c) => c.id === clipId);
    setClips((prev) => prev.filter((c) => c.id !== clipId));
    if (firebaseUser && target?.ownerUid === firebaseUser.uid) {
      try {
        await deleteVendorClipInFirestore(clipId);
      } catch {
        notify('Could not delete from cloud right now.');
        return;
      }
    }
    notify('Post removed.');
  };

  const handleActivateBoost = (vendorId: string, tier: 'Feed Spotlight' | 'Verified Pro') => {
    setVendors((prev) =>
      prev.map((v) => (v.id === vendorId ? { ...v, boostTier: tier } : v))
    );
    setClips((prev) =>
      prev.map((c) => (c.vendorId === vendorId ? { ...c, isBoosted: true } : c))
    );
    if (firebaseUser && userVendorStore?.id === vendorId) {
      void updateVendorBoostInFirestore(vendorId, tier).catch(() => {});
    }
    notify(`${tier} activated! Your clips are now boosted in Discover.`);
  };

  const handleOptInSponsorPromo = (vendorId: string, sponsorTag: string) => {
    setClips((prev) =>
      prev.map((c) => (c.vendorId === vendorId ? { ...c, sponsorTag } : c))
    );
    notify(`Sponsor promo "${sponsorTag}" applied to vendor clips.`);
  };

  const communityVendor = vendors.find((v) => v.id === communityVendorId) || null;
  const communityVendorClips = clips.filter((c) => c.vendorId === communityVendorId);
  const profileVendor = vendors.find((v) => v.id === profileVendorId) || null;
  const profileVendorClips = clips.filter((c) => c.vendorId === profileVendorId);
  const chatTargetVendor = vendors.find((v) => v.id === chatTargetVendorId) || null;
  const chatTargetClip = clips.find((c) => c.id === chatTargetClipId) || null;
  const bundleClips = clips.filter((c) => bundleClipIds.includes(c.id));

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0] pb-20 lg:pb-12 transition-colors duration-200">
      {/* Desktop & Mobile Top Navigation (Strict 3-Zone Top Bar Contract) */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/90 dark:bg-[#0C0C0B]/90 backdrop-blur-md border-b border-[#E7E5E0] dark:border-[#2B2B27]">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-13 lg:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-Element Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('discover')}
            className="font-display text-xl lg:text-2xl font-bold tracking-tight text-[#141413] dark:text-[#F5F4F0] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sophia
          </button>

          {/* Zone 2: 6 Single-Line Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
                    active
                      ? 'text-[#141413] dark:text-[#F5F4F0] border-[#0D7A5F] dark:border-emerald-400 font-semibold'
                      : 'text-[#6B6860] dark:text-[#9C988E] border-transparent hover:text-[#141413] dark:hover:text-[#F5F4F0]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action Button */}
          <div className="flex items-center shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => setIsCartOpen(true)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#141413] dark:bg-[#0D7A5F] hover:bg-[#2B2B29] dark:hover:bg-[#0A634D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 text-emerald-400 dark:text-white" />
              <span>Safe Bag</span>
              <span className="font-mono-num">({cart.reduce((s, i) => s + i.quantity, 0)})</span>
            </motion.button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main
        className={`max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 ${
          activeTab === 'discover' ? 'py-3 lg:py-4' : 'py-6 lg:py-8'
        }`}
      >
        {activeTab !== 'discover' && (
          <div className="flex items-center justify-end gap-2 mb-3 flex-wrap">
            {(isAdminUser || !firebaseUser) && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'admin'
                    ? 'border-[#0D7A5F] bg-[#0D7A5F] text-white'
                    : 'border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] text-[#141413] dark:text-[#F5F4F0]'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Admin</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenChatInbox}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
              <span>Messages</span>
              {conversations.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#0D7A5F]/15 text-[#0D7A5F] dark:text-emerald-300 text-[10px] font-mono-num">
                  {conversations.length}
                </span>
              )}
            </button>
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
          </div>
        )}

        {activeTab === 'discover' && (
          <DiscoverFeed
            clips={clips}
            vendors={vendors}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            activeClipId={activeClipId}
            onSelectClip={setActiveClipId}
            onSelectSpec={handleSelectSpec}
            onToggleLike={handleToggleLike}
            onToggleFollow={handleToggleFollow}
            onToggleSaveClip={handleToggleSaveClip}
            savedClipIds={savedEntries.map((s) => s.clip.id)}
            lowDataMode={lowDataMode}
            isOffline={isOffline}
            newSellerLimitNaira={newSellerLimitNaira}
            onToggleLowDataMode={toggleLowDataMode}
            onBuyNow={(clip) => handleBuyNow(clip)}
            onOpenHaggle={(clip) => {
              setHaggleModalIsBundle(false);
              setHaggleModalClips([clip]);
            }}
            onToggleBundleItem={handleToggleBundleItem}
            bundleClipIds={bundleClipIds}
            onOpenBundleHaggle={() => {
              if (bundleClips.length === 0) return;
              setHaggleModalIsBundle(bundleClips.length > 1);
              setHaggleModalClips(bundleClips);
            }}
            onOpenVendorCommunity={(vid) => setCommunityVendorId(vid)}
            onOpenProfile={(vid) => setProfileVendorId(vid)}
            onOpenVendorChat={handleOpenVendorChat}
            onRequestDetailCheck={handleRequestDetailCheck}
            onOpenShare={(clip) => setShareClip(clip)}
            themeToggle={<ThemeToggle theme={theme} onToggle={toggleTheme} />}
            accountButton={
              <>
                <button
                  type="button"
                  onClick={handleOpenChatInbox}
                  aria-label="Open seller and customer messages"
                  className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 text-[#0D7A5F] dark:text-emerald-400" />
                  <span className="hidden xl:inline">Chats</span>
                  {conversations.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#0D7A5F] text-white text-[10px] font-mono-num">
                      {conversations.length}
                    </span>
                  )}
                </button>
                {userProfile ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('me')}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span
                      className="w-5 h-5 rounded-md text-white text-[10px] font-bold flex items-center justify-center overflow-hidden"
                      style={{
                        backgroundColor:
                          userProfile.accountType === 'vendor' && userVendorStore
                            ? userVendorStore.accentHex
                            : '#0D7A5F',
                      }}
                    >
                      {userProfile.avatarUrl ? (
                        <img
                          src={userProfile.avatarUrl}
                          alt={userProfile.displayName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        userProfile.avatarInitials
                      )}
                    </span>
                    <span>
                      {userProfile.accountType === 'vendor' ? 'Me · Vendor' : 'Me'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenAuthModal('customer')}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#0D7A5F] bg-[#0D7A5F]/10 hover:bg-[#0D7A5F] text-[#0D7A5F] dark:text-emerald-300 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Create Account</span>
                    <span className="sm:hidden">Join</span>
                  </button>
                )}
              </>
            }
          />
        )}

        {activeTab === 'live' && (
          <LiveShoppingView
            rooms={liveRooms}
            replays={INITIAL_REPLAY_HIGHLIGHTS}
            vendors={vendors}
            clips={clips}
            newSellerLimitNaira={newSellerLimitNaira}
            currentUserProfile={userProfile}
            userVendorStore={userVendorStore}
            initialOpenHostStudio={openHostStudioOnLive}
            onConsumedOpenHostStudio={() => setOpenHostStudioOnLive(false)}
            onPlaceLiveBid={handlePlaceLiveBid}
            onPostLiveChat={handlePostLiveChat}
            onBuyPinnedItem={(clipId, priceNaira) => {
              const c = clips.find((item) => item.id === clipId) || clips[0];
              handleBuyNow(c, priceNaira);
            }}
            onOpenReplayClip={(clipId) => {
              setActiveClipId(clipId);
              setActiveTab('discover');
            }}
            onOpenVendorCommunity={(vid) => setCommunityVendorId(vid)}
            onOpenProfile={(vid) => setProfileVendorId(vid)}
            onOpenVendorChat={handleOpenVendorChat}
            onStartLiveRoom={handleStartLiveRoom}
            onEndLiveRoom={handleEndLiveRoom}
            onSwitchPinnedClip={handleSwitchPinnedClip}
            onOpenAuthModal={handleOpenAuthModal}
          />
        )}

        {activeTab === 'haggles' && (
          <HaggleBoardView
            haggles={haggles}
            vendors={vendors}
            clips={clips}
            newSellerLimitNaira={newSellerLimitNaira}
            onVendorRespond={handleVendorRespondHaggle}
            onBuyerRespondCounter={handleBuyerRespondCounter}
            onCheckoutAcceptedHaggle={handleCheckoutAcceptedHaggle}
            onCreateOffer={(clip, offerNaira, note) =>
              handleSubmitNewHaggle([clip], offerNaira, note, false)
            }
          />
        )}

        {activeTab === 'orders' && (
          <OrdersEscrowView
            orders={orders}
            vendors={vendors}
            loading={ordersLoading}
            errorMessage={ordersError}
            newSellerLimitNaira={newSellerLimitNaira}
            currentUserVendorId={userVendorStore?.id}
            onAdvanceDeliveryStep={handleAdvanceDeliveryStep}
            onConfirmAndReleaseEscrow={handleConfirmAndReleaseEscrow}
            onReleaseWithRiderCode={handleReleaseWithRiderCode}
            onSubmitProblemReport={handleSubmitProblemReport}
            onVendorReplyProblem={handleVendorReplyProblem}
          />
        )}

        {activeTab === 'studio' && (
          <SellerStudioView
            vendors={vendors}
            clips={clips}
            orders={orders}
            preferredVendorId={userVendorStore?.id}
            newSellerLimitNaira={newSellerLimitNaira}
            verificationRequests={verificationRequests}
            onDispatchOrder={(orderId) => {
              handleAdvanceDeliveryStep(orderId);
              notify(`Order #${orderId} updated.`);
            }}
            onReleaseWithRiderCode={handleReleaseWithRiderCode}
            onVendorReplyProblem={handleVendorReplyProblem}
            onSubmitVendorVerification={handleSubmitVendorVerification}
            onPublishClip={handlePublishClip}
            onActivateBoost={handleActivateBoost}
            onOptInSponsorPromo={handleOptInSponsorPromo}
            onGoLive={() => {
              setOpenHostStudioOnLive(true);
              setActiveTab('live');
            }}
            onOpenInbox={handleOpenChatInbox}
          />
        )}

        {activeTab === 'me' && (
          <MeView
            authReady={authReady}
            isSignedIn={Boolean(firebaseUser)}
            isAdminUser={isAdminUser}
            isOffline={isOffline}
            lowDataMode={lowDataMode}
            newSellerLimitNaira={newSellerLimitNaira}
            profile={userProfile}
            privateInfo={userPrivate}
            vendorStore={userVendorStore}
            clips={clips}
            vendors={vendors}
            haggles={haggles}
            orders={orders}
            savedEntries={savedEntries}
            verificationRequests={verificationRequests}
            onToggleLowDataMode={toggleLowDataMode}
            onRemoveSavedEntry={handleRemoveSavedEntry}
            onSubmitVendorVerification={handleSubmitVendorVerification}
            onOpenAdminPage={() => setActiveTab('admin')}
            onOpenAuthModal={handleOpenAuthModal}
            onSwitchAccountMode={handleSwitchAccountMode}
            onSignOut={handleSignOut}
            onUpdateAvatar={handleUpdateAvatar}
            onOpenProfile={(vid) => setProfileVendorId(vid)}
            onPublishClip={handlePublishClip}
            onUpdateClip={handleUpdateClip}
            onDeleteClip={handleDeleteClip}
            onOpenClipInFeed={(clipId) => {
              setActiveClipId(clipId);
              setActiveTab('discover');
            }}
            onGoToOrders={() => setActiveTab('orders')}
            onGoToHaggles={() => setActiveTab('haggles')}
            conversationsCount={conversations.length}
            onOpenInbox={handleOpenChatInbox}
            onGoLive={() => {
              setOpenHostStudioOnLive(true);
              setActiveTab('live');
            }}
          />
        )}

        {activeTab === 'admin' && (
          <AdminModerationView
            isAdminUser={isAdminUser}
            isSignedIn={Boolean(firebaseUser)}
            orders={orders}
            vendors={vendors}
            verificationRequests={verificationRequests}
            newSellerLimitNaira={newSellerLimitNaira}
            loading={ordersLoading}
            errorMessage={ordersError}
            onResolveDispute={handleResolveDisputeAsAdmin}
            onReviewVerification={handleReviewVerificationAsAdmin}
            onUpdateNewSellerLimit={handleUpdateNewSellerLimitAsAdmin}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb Navigation (<= 15% aggregate sticky height with top bar) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#161614]/95 backdrop-blur-md border-t border-[#E7E5E0] dark:border-[#2B2B27] grid grid-cols-6 h-[60px]"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center transition-colors cursor-pointer ${
                active
                  ? 'text-[#0D7A5F] dark:text-emerald-400 font-semibold'
                  : 'text-[#6B6860] dark:text-[#9C988E]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] tracking-tight mt-0.5">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Interactive Modals & Drawers */}
      <ProfileDetailModal
        vendor={profileVendor}
        clips={profileVendorClips}
        newSellerLimitNaira={newSellerLimitNaira}
        onClose={() => setProfileVendorId(null)}
        onToggleFollow={handleToggleFollow}
        onSelectClip={(clipId) => {
          setActiveClipId(clipId);
          setActiveTab('discover');
        }}
        onOpenCommunity={(vid) => setCommunityVendorId(vid)}
        onOpenChat={(vid) => handleOpenVendorChat(vid)}
      />

      <VendorCommunityModal
        vendor={communityVendor}
        vendorClips={communityVendorClips}
        newSellerLimitNaira={newSellerLimitNaira}
        onClose={() => setCommunityVendorId(null)}
        onToggleFollow={handleToggleFollow}
        onToggleJoinCommunity={handleToggleJoinCommunity}
        onVotePoll={handleVotePoll}
        onPostCommunityMessage={handlePostCommunityMessage}
        onSelectClipFromVendor={(clipId) => {
          setActiveClipId(clipId);
          setCommunityVendorId(null);
          setActiveTab('discover');
        }}
        onClaimCommunityPerk={(code) =>
          notify(`Community perk code ${code} copied for your next offer or checkout!`)
        }
        onOpenChat={(vid) => handleOpenVendorChat(vid)}
      />

      <VendorChatDrawer
        isOpen={chatDrawerOpen}
        isSignedIn={Boolean(firebaseUser)}
        userProfile={userProfile}
        userVendorStore={userVendorStore}
        targetVendor={chatTargetVendor}
        targetClip={chatTargetClip}
        newSellerLimitNaira={newSellerLimitNaira}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={(cid) => {
          setActiveConversationId(cid);
          if (cid) {
            const conv = conversations.find((c) => c.id === cid);
            if (conv) setChatTargetVendorId(conv.vendorId);
            setChatTargetClipId(null);
          } else {
            setChatTargetVendorId(null);
            setChatTargetClipId(null);
          }
        }}
        onClose={() => setChatDrawerOpen(false)}
        onOpenAuthModal={(role) => handleOpenAuthModal(role)}
        onSendMessage={handleSendDirectMessage}
      />

      <EscrowCartDrawer
        isOpen={isCartOpen}
        items={cart}
        vendors={vendors}
        newSellerLimitNaira={newSellerLimitNaira}
        onClose={() => setIsCartOpen(false)}
        onRemoveItem={(clipId) => setCart((prev) => prev.filter((i) => i.clipId !== clipId))}
        onConfirmEscrowPayment={handleConfirmEscrowPayment}
      />

      {haggleModalClips && (
        <HaggleModal
          clips={haggleModalClips}
          vendors={vendors}
          newSellerLimitNaira={newSellerLimitNaira}
          isBundle={haggleModalIsBundle}
          onClose={() => setHaggleModalClips(null)}
          onSubmitOffer={(offerNaira, note) =>
            handleSubmitNewHaggle(haggleModalClips, offerNaira, note, haggleModalIsBundle)
          }
        />
      )}

      <ShareClipModal
        clip={shareClip}
        vendor={vendors.find((v) => v.id === shareClip?.vendorId)}
        onClose={() => setShareClip(null)}
        onCopied={(channel) => notify(`${channel} link copied!`)}
      />

      <AuthOnboardingModal
        isOpen={authModalOpen}
        mode={authModalMode}
        initialRole={authModalRole}
        authEmail={firebaseUser?.email || undefined}
        authDisplayName={firebaseUser?.displayName || undefined}
        existingProfile={userProfile}
        busy={authBusy}
        errorMessage={authError}
        onClose={handleDismissAuthModal}
        onStartGoogleSignIn={handleStartGoogleSignIn}
        onCompleteProfile={handleCompleteProfile}
      />

      {/* Joyful animated action toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            key={toastMessage}
            role="status"
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 bg-[#141413] dark:bg-[#22221F] text-white px-4 py-3 rounded-2xl shadow-lg border border-white/10 dark:border-[#3A3A34] flex items-center gap-2.5 max-w-sm"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs sm:text-sm font-medium">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

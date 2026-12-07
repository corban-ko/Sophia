import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Bookmark,
  Camera,
  Check,
  Clock,
  Edit3,
  Film,
  Gauge,
  Heart,
  ImagePlus,
  LogOut,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Play,
  PlusCircle,
  Radio,
  RefreshCw,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Video,
  WifiOff,
  X,
} from 'lucide-react';
import { formatNaira } from '../data/mockSophiaData';
import {
  AccountType,
  ClipKind,
  EscrowOrder,
  HaggleOffer,
  ProductCategory,
  ProductClip,
  UserAccountProfile,
  UserPrivateInfo,
  Vendor,
  VendorVerificationIdType,
  VendorVerificationRequest,
} from '../types/sophia';
import { compressImageFile, OfflineSavedEntry } from '../utils/mediaStorage';
import { MediaFrame } from './MediaFrame';
import { getVendorTrustState, VendorBadgePill } from './VendorBadgePill';

interface MeViewProps {
  authReady: boolean;
  isSignedIn: boolean;
  isAdminUser: boolean;
  isOffline: boolean;
  lowDataMode: boolean;
  newSellerLimitNaira: number;
  profile: UserAccountProfile | null;
  privateInfo: UserPrivateInfo | null;
  vendorStore: Vendor | null;
  clips: ProductClip[];
  vendors: Vendor[];
  haggles: HaggleOffer[];
  orders: EscrowOrder[];
  savedEntries: OfflineSavedEntry[];
  verificationRequests: VendorVerificationRequest[];
  onToggleLowDataMode: () => void;
  onRemoveSavedEntry: (clipId: string) => void;
  onSubmitVendorVerification: (payload: {
    vendorId: string;
    phone: string;
    idType: VendorVerificationIdType;
    idCardImageUrl: string;
  }) => Promise<void> | void;
  onOpenAdminPage: () => void;
  onOpenAuthModal: (role: AccountType, forceSetup?: boolean) => void;
  onSwitchAccountMode: (nextMode: AccountType) => void;
  onSignOut: () => void;
  onUpdateAvatar: (file: File) => Promise<void>;
  onOpenProfile: (vendorId: string) => void;
  onPublishClip: (
    clip: Omit<ProductClip, 'id' | 'likes' | 'saves' | 'detailChecks'>,
    overrideVendorId?: string,
    videoBlob?: Blob
  ) => Promise<void> | void;
  onUpdateClip: (
    clipId: string,
    updates: { title?: string; priceNaira?: number; haggleFloorNaira?: number; stockCount?: number }
  ) => Promise<void> | void;
  onDeleteClip: (clipId: string) => Promise<void> | void;
  onOpenClipInFeed: (clipId: string) => void;
  onGoToOrders: () => void;
  onGoToHaggles: () => void;
  conversationsCount?: number;
  onOpenInbox: () => void;
  onGoLive?: () => void;
}

const PRESET_CLIP_IMAGES = [
  {
    label: 'Ankara Jacket',
    url: '/src/assets/images/clip_ankara_jacket_1796581259747.jpg',
  },
  {
    label: 'Thrift Denim',
    url: '/src/assets/images/clip_yaba_thrift_denim_1796581259275.jpg',
  },
  {
    label: 'Shea Skincare',
    url: '/src/assets/images/clip_shea_skincare_1796581259023.jpg',
  },
  {
    label: 'Earbuds & Gadgets',
    url: '/src/assets/images/clip_ikeja_gadgets_1796581258989.jpg',
  },
  {
    label: 'Beaded Bag',
    url: '/src/assets/images/clip_beaded_bag_1796581259325.jpg',
  },
];

export const MeView: React.FC<MeViewProps> = ({
  authReady,
  isSignedIn,
  isAdminUser,
  isOffline,
  lowDataMode,
  newSellerLimitNaira,
  profile,
  privateInfo,
  vendorStore,
  clips,
  vendors,
  haggles,
  orders,
  savedEntries,
  verificationRequests,
  onToggleLowDataMode,
  onRemoveSavedEntry,
  onSubmitVendorVerification,
  onOpenAdminPage,
  onOpenAuthModal,
  onSwitchAccountMode,
  onSignOut,
  onUpdateAvatar,
  onOpenProfile,
  onPublishClip,
  onUpdateClip,
  onDeleteClip,
  onOpenClipInFeed,
  onGoToOrders,
  onGoToHaggles,
  conversationsCount = 0,
  onOpenInbox,
  onGoLive,
}) => {
  const [showPostForm, setShowPostForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newFloor, setNewFloor] = useState('');
  const [newStock, setNewStock] = useState('6');
  const [newCategory, setNewCategory] = useState<Exclude<ProductCategory, 'All'>>(
    vendorStore?.category || 'Fashion'
  );
  const [newClipKind, setNewClipKind] = useState<ClipKind>('Styling');
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [remoteVideoUrl, setRemoteVideoUrl] = useState('');
  const [newCaption, setNewCaption] = useState('');
  const [postError, setPostError] = useState<string | null>(null);
  const [postingBusy, setPostingBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);

  const [editingClipId, setEditingClipId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editStock, setEditStock] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Vendor ID verification form state
  const [verifyPhone, setVerifyPhone] = useState(privateInfo?.phone || '+234 80');
  const [verifyIdType, setVerifyIdType] = useState<VendorVerificationIdType>('NIN Slip');
  const [verifyIdUrl, setVerifyIdUrl] = useState('');
  const [verifyErr, setVerifyErr] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);

  useEffect(() => {
    return () => {
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    };
  }, [videoPreviewUrl]);

  const handleMeIdUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setVerifyErr(null);
    try {
      const compressed = await compressImageFile(file, 720, 0.78);
      setVerifyIdUrl(compressed);
    } catch (err) {
      setVerifyErr(
        err instanceof Error ? err.message : 'Could not read ID photo. Use JPG or PNG.'
      );
    }
  };

  const handleSubmitMeVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorStore) return;
    if (verifyPhone.trim().length < 7) {
      setVerifyErr('Enter your phone number.');
      return;
    }
    if (!verifyIdUrl) {
      setVerifyErr('Upload a photo of your ID.');
      return;
    }
    setVerifyBusy(true);
    setVerifyErr(null);
    try {
      await onSubmitVendorVerification({
        vendorId: vendorStore.id,
        phone: verifyPhone.trim(),
        idType: verifyIdType,
        idCardImageUrl: verifyIdUrl,
      });
      setVerifyIdUrl('');
    } catch (err) {
      setVerifyErr(err instanceof Error ? err.message : 'Could not submit right now.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const settingsAndOfflineSection = (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <Gauge className="w-5 h-5 text-[#0D7A5F] dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#141413] dark:text-[#F5F4F0]">
                Settings · Low-data mode
              </h2>
              <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                Videos wait for your tap. Photos load only when on screen.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={lowDataMode}
            aria-label="Toggle Low-data mode"
            onClick={onToggleLowDataMode}
            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
              lowDataMode ? 'bg-[#0D7A5F]' : 'bg-[#D5D2CA] dark:bg-[#3A3A34]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                lowDataMode ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {(isAdminUser || !isSignedIn) && (
          <div className="pt-3 border-t border-[#EFECE6] dark:border-[#252521] flex items-center justify-between gap-3 flex-wrap">
            <div className="text-xs text-[#6B6860] dark:text-[#9C988E]">
              Open Admin page to review problems, IDs, and seller order limits.
            </div>
            <button
              type="button"
              onClick={onOpenAdminPage}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-[#0D7A5F]" />
              <span>Admin Page</span>
            </button>
          </div>
        )}
      </div>

      {/* Offline-Capable Saved Products List */}
      <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0] flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-[#0D7A5F] dark:text-emerald-400" />
            <span>Saved Products ({savedEntries.length})</span>
          </h2>
          {isOffline ? (
            <span className="text-[11px] font-semibold text-[#B45309] dark:text-amber-300 inline-flex items-center gap-1">
              <WifiOff className="w-3.5 h-3.5" />
              <span>Offline · Saved items ready</span>
            </span>
          ) : (
            <span className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">
              Saved on your phone for offline view
            </span>
          )}
        </div>

        {savedEntries.length === 0 ? (
          <p className="text-xs text-[#6B6860] dark:text-[#9C988E] py-4 text-center bg-[#FAF9F6] dark:bg-[#0C0C0B] rounded-xl border border-[#EFECE6] dark:border-[#252521]">
            No saved products yet. Tap Save on any video to view it offline here.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {savedEntries.map((item) => (
              <div
                key={item.clip.id}
                className="p-3 rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#EFECE6] dark:border-[#252521] flex items-center gap-3"
              >
                <MediaFrame
                  src={item.clip.photoUrls?.[0] || item.clip.imageUrl}
                  alt={item.clip.title}
                  lazy={true}
                  isLowDataMode={lowDataMode}
                  className="w-14 h-16 rounded-lg shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E] truncate">
                    {item.vendorName} · {item.vendorNeighborhood}
                  </p>
                  <p className="text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] truncate">
                    {item.clip.title}
                  </p>
                  <p className="font-mono-num text-xs font-bold text-[#0D7A5F] dark:text-emerald-400">
                    {formatNaira(item.clip.priceNaira)}
                  </p>
                  <div className="flex items-center gap-3 pt-1">
                    {!isOffline && (
                      <button
                        type="button"
                        onClick={() => onOpenClipInFeed(item.clip.id)}
                        className="text-[11px] font-semibold text-[#141413] dark:text-[#F5F4F0] hover:underline cursor-pointer"
                      >
                        View
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveSavedEntry(item.clip.id)}
                      className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  if (!authReady) {
    return (
      <section className="py-16 text-center text-sm text-[#6B6860] dark:text-[#9C988E]">
        Loading your Sophia account...
      </section>
    );
  }

  // Signed-out Guest View: Clear Customer Login vs Vendor Login + Create Account
  if (!isSignedIn || !profile) {
    return (
      <section className="space-y-8 max-w-4xl mx-auto">
        <div className="text-center space-y-2 pt-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7A5F] dark:text-emerald-400">
            <Sparkles className="w-4 h-4" />
            <span>Me · Account &amp; Store Hub</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#F5F4F0]">
            Log In or Create Your Sophia Account
          </h1>
          <p className="text-sm text-[#6B6860] dark:text-[#9C988E] max-w-xl mx-auto">
            Sign in as a Customer to track favorites and safe orders, or log in as a Vendor to post items and view everything you posted right here in <strong>Me</strong>.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Customer Login Card */}
          <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-3xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#0D7A5F] text-white flex items-center justify-center">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-[#141413] dark:text-[#F5F4F0]">
                  Customer Login
                </h2>
                <p className="text-xs text-[#6B6860] dark:text-[#9C988E] mt-1 leading-relaxed">
                  Save clips you love, send 24h haggle offers, join shop clubs, and protect every purchase with Escrow.
                </p>
              </div>
              <ul className="space-y-1.5 text-xs text-[#4A4945] dark:text-[#D4D1C8]">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                  Save favorite items &amp; follow Lagos sellers
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                  Track Gokada, Kwik &amp; GIGL deliveries live
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => onOpenAuthModal('customer')}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Customer Login / Create Account</span>
            </button>
          </div>

          {/* Vendor Login Card */}
          <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-3xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#D97706] text-white flex items-center justify-center">
                <Store className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-[#141413] dark:text-[#F5F4F0]">
                  Vendor Login
                </h2>
                <p className="text-xs text-[#6B6860] dark:text-[#9C988E] mt-1 leading-relaxed">
                  Open your shop in seconds, post shoppable product clips, and see everything you posted in <strong>Me</strong>.
                </p>
              </div>
              <ul className="space-y-1.5 text-xs text-[#4A4945] dark:text-[#D4D1C8]">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400" />
                  See all items you posted in one place
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400" />
                  Edit prices, stock &amp; accept haggles in 1 tap
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => onOpenAuthModal('vendor')}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Store className="w-4 h-4" />
              <span>Vendor Login / Open Shop</span>
            </button>
          </div>
        </div>

        {settingsAndOfflineSection}
      </section>
    );
  }

  const vendorTrust = getVendorTrustState(vendorStore, newSellerLimitNaira);
  const myVerificationReq = verificationRequests.find(
    (r) => r.vendorId === vendorStore?.id
  );

  const isVendorMode = profile.accountType === 'vendor';
  const myPostedClips = clips.filter(
    (c) => c.ownerUid === profile.uid || (vendorStore && c.vendorId === vendorStore.id)
  );
  const likedClips = clips.filter((c) => c.liked);
  const followedVendors = vendors.filter((v) => v.following);
  const myVendorOrders = vendorStore
    ? orders.filter((o) => o.vendorId === vendorStore.id)
    : [];

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarBusy(true);
    try {
      await onUpdateAvatar(file);
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleProductPhotosUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setPostError(null);
    const remainingSlots = Math.max(0, 4 - photoUrls.length);
    const slice = files.slice(0, remainingSlots || 4);
    try {
      const compressed = await Promise.all(slice.map((f) => compressImageFile(f, 720, 0.78)));
      setPhotoUrls((prev) => [...prev, ...compressed].slice(0, 4));
    } catch (err) {
      setPostError(
        err instanceof Error ? err.message : 'Could not read one of those photos. Please use JPG or PNG.'
      );
    }
  };

  const handleAddPresetPhoto = (url: string) => {
    setPostError(null);
    setPhotoUrls((prev) => {
      if (prev.includes(url)) return prev;
      if (prev.length >= 4) return [...prev.slice(0, 3), url];
      return [...prev, url];
    });
  };

  const handleProductVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPostError(null);
    if (!file.type.startsWith('video/')) {
      setPostError('Please pick a real video file (.mp4, .webm, or .mov).');
      return;
    }
    if (file.size > 45 * 1024 * 1024) {
      setPostError('Video is over 45MB. Please pick a shorter product clip.');
      return;
    }
    if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    setVideoFile(file);
    setVideoPreviewUrl(URL.createObjectURL(file));
  };

  const hasValidRemoteVideo = remoteVideoUrl.trim().startsWith('https://');
  const hasMandatoryPhoto = photoUrls.length > 0;
  const hasMandatoryVideo = Boolean(videoFile || hasValidRemoteVideo);

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !vendorStore) return;

    if (!hasMandatoryPhoto || !hasMandatoryVideo) {
      setPostError(
        !hasMandatoryPhoto && !hasMandatoryVideo
          ? 'Both a product photo and a product video are mandatory before publishing.'
          : !hasMandatoryPhoto
          ? 'Please add at least 1 product photo (mandatory).'
          : 'Please upload a product video or paste an https:// video link (mandatory).'
      );
      return;
    }

    setPostError(null);
    setPostingBusy(true);
    try {
      const priceNaira = Number(newPrice.replace(/[^0-9]/g, '')) || 25000;
      const haggleFloorNaira =
        Number(newFloor.replace(/[^0-9]/g, '')) || Math.round(priceNaira * 0.85);
      const stockCount = Math.max(1, Number(newStock.replace(/[^0-9]/g, '')) || 6);

      await onPublishClip(
        {
          ownerUid: profile.uid,
          vendorId: vendorStore.id,
          title: newTitle.trim(),
          category: newCategory,
          clipKind: newClipKind,
          durationSec: 22,
          priceNaira,
          haggleFloorNaira: Math.min(priceNaira, haggleFloorNaira),
          stockCount,
          sizesOrSpecs: ['Standard', 'Medium', 'Large'],
          selectedSpec: 'Standard',
          caption:
            newCaption.trim() ||
            `Posted by ${vendorStore.name} (${vendorStore.neighborhood}). Safe Sophia Escrow checkout.`,
          imageUrl: photoUrls[0],
          photoUrls,
          videoUrl: hasValidRemoteVideo ? remoteVideoUrl.trim() : undefined,
          hasVideo: true,
          fallbackTone: 'from-emerald-950 via-stone-900 to-neutral-950',
          isBoosted: vendorStore.boostTier !== 'Standard',
          isPublished: true,
          videoHighlights: ['0:03 Daylight view', '0:12 Quality check'],
        },
        vendorStore.id,
        videoFile || undefined
      );

      setNewTitle('');
      setNewPrice('');
      setNewFloor('');
      setNewCaption('');
      setPhotoUrls([]);
      setVideoFile(null);
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
      setVideoPreviewUrl(null);
      setRemoteVideoUrl('');
      setShowPostForm(false);
    } finally {
      setPostingBusy(false);
    }
  };

  const startEditing = (clip: ProductClip) => {
    setEditingClipId(clip.id);
    setEditTitle(clip.title);
    setEditPrice(String(clip.priceNaira));
    setEditStock(String(clip.stockCount));
  };

  const handleSaveEdit = async (clip: ProductClip) => {
    const parsedPrice = Number(editPrice.replace(/[^0-9]/g, '')) || clip.priceNaira;
    const parsedStock = Math.max(0, Number(editStock.replace(/[^0-9]/g, '')) || 0);
    await onUpdateClip(clip.id, {
      title: editTitle.trim() || clip.title,
      priceNaira: parsedPrice,
      haggleFloorNaira: Math.min(clip.haggleFloorNaira, parsedPrice),
      stockCount: parsedStock,
    });
    setEditingClipId(null);
  };

  return (
    <section className="space-y-8">
      {/* Top Profile Banner */}
      <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                if (vendorStore) onOpenProfile(vendorStore.id);
              }}
              aria-label={vendorStore ? 'View your public profile and posts' : 'Profile photo'}
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl text-white font-display font-bold text-xl flex items-center justify-center overflow-hidden border border-black/10 dark:border-white/10 ${
                vendorStore ? 'cursor-pointer hover:ring-2 hover:ring-[#0D7A5F]' : 'cursor-default'
              }`}
              style={{
                backgroundColor:
                  isVendorMode && vendorStore ? vendorStore.accentHex : '#0D7A5F',
              }}
            >
              {(isVendorMode && vendorStore?.avatarUrl) || profile.avatarUrl ? (
                <img
                  src={(isVendorMode && vendorStore?.avatarUrl) || profile.avatarUrl}
                  alt={profile.displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>
                  {isVendorMode && vendorStore ? vendorStore.initials : profile.avatarInitials}
                </span>
              )}
            </button>

            <label
              title={avatarBusy ? 'Saving photo...' : 'Change profile photo'}
              className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413] border-2 border-white dark:border-[#161614] flex items-center justify-center shadow-md cursor-pointer hover:scale-105 transition-transform"
            >
              <Camera className="w-3.5 h-3.5" />
              <input
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                disabled={avatarBusy}
                className="sr-only"
              />
            </label>
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#141413] dark:text-[#F5F4F0] truncate">
                {isVendorMode && vendorStore ? vendorStore.name : profile.displayName}
              </h1>
              {isVendorMode && vendorStore && (
                <VendorBadgePill
                  vendor={vendorStore}
                  newSellerLimitNaira={newSellerLimitNaira}
                />
              )}
              <span
                className={`px-2.5 py-0.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 ${
                  isVendorMode
                    ? 'bg-[#D97706]/15 text-[#B45309] dark:text-amber-300'
                    : 'bg-[#0D7A5F]/15 text-[#0D7A5F] dark:text-emerald-300'
                }`}
              >
                {isVendorMode ? (
                  <>
                    <Store className="w-3 h-3" />
                    Vendor Account
                  </>
                ) : (
                  <>
                    <UserCheck className="w-3 h-3" />
                    Customer Account
                  </>
                )}
              </span>
            </div>

            <p className="text-xs text-[#6B6860] dark:text-[#9C988E] flex flex-wrap items-center gap-x-3 gap-y-1">
              {isVendorMode && vendorStore && (
                <span className="font-medium text-[#141413] dark:text-[#F5F4F0]">
                  {vendorStore.handle}
                </span>
              )}
              <span className="inline-flex items-center gap-1 font-medium text-[#141413] dark:text-[#F5F4F0]">
                <Users className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                {isVendorMode && vendorStore
                  ? `${vendorStore.followers.toLocaleString()} followers`
                  : `${(profile.followersCount ?? 0).toLocaleString()} followers`}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                {isVendorMode && vendorStore
                  ? `${vendorStore.neighborhood}, ${vendorStore.city}`
                  : profile.city}
              </span>
              {privateInfo?.email && <span>{privateInfo.email}</span>}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-0.5">
              <label className="text-[11px] font-semibold text-[#0D7A5F] dark:text-emerald-400 hover:underline cursor-pointer inline-flex items-center gap-1">
                <Camera className="w-3 h-3" />
                <span>
                  {avatarBusy
                    ? 'Saving photo...'
                    : profile.avatarUrl || vendorStore?.avatarUrl
                    ? 'Change Profile Photo'
                    : 'Add Profile Photo'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  disabled={avatarBusy}
                  className="sr-only"
                />
              </label>
              {vendorStore && (
                <button
                  type="button"
                  onClick={() => onOpenProfile(vendorStore.id)}
                  className="text-[11px] font-semibold text-[#4A4945] dark:text-[#D4D1C8] hover:underline cursor-pointer"
                >
                  Preview Public Shop Profile →
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Account Actions: Messages + Switch Customer/Vendor + Sign Out */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenInbox}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Messages</span>
            {conversationsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px] font-mono-num">
                {conversationsCount}
              </span>
            )}
          </button>

          {isVendorMode ? (
            <button
              type="button"
              onClick={() => onSwitchAccountMode('customer')}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Switch to Customer View</span>
            </button>
          ) : vendorStore ? (
            <button
              type="button"
              onClick={() => onSwitchAccountMode('vendor')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Switch to Vendor ({vendorStore.name})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuthModal('vendor', true)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Open a Vendor Shop</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-700 dark:hover:text-rose-300 text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* VENDOR MODE: Prominent "What I Posted" Workspace */}
      {isVendorMode && (
        <div className="space-y-5">
          {!vendorStore ? (
            <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-3xl p-8 text-center space-y-3">
              <Store className="w-10 h-10 text-[#D97706] mx-auto" />
              <h2 className="font-display text-xl font-bold text-[#141413] dark:text-[#F5F4F0]">
                Finish Creating Your Vendor Shop
              </h2>
              <p className="text-sm text-[#6B6860] dark:text-[#9C988E] max-w-md mx-auto">
                Add your shop name and category so you can start posting products and see everything you posted here.
              </p>
              <button
                type="button"
                onClick={() => onOpenAuthModal('vendor', true)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-semibold cursor-pointer"
              >
                Create Vendor Shop
              </button>
            </div>
          ) : (
            <>
              {/* Shop Verification & Order Limit Status */}
              <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BadgeCheck className="w-5 h-5 text-[#0D7A5F] dark:text-emerald-400" />
                    <span className="font-display text-sm font-bold text-[#141413] dark:text-[#F5F4F0]">
                      Shop Trust &amp; Badges
                    </span>
                    <VendorBadgePill
                      vendor={vendorStore}
                      newSellerLimitNaira={newSellerLimitNaira}
                    />
                  </div>
                  <span className="text-xs font-mono-num text-[#6B6860] dark:text-[#9C988E]">
                    {vendorTrust.isNewSeller
                      ? `Order cap: ${formatNaira(newSellerLimitNaira)}`
                      : `${vendorStore.completedOrders}/10 safe orders`}
                  </span>
                </div>

                {vendorStore.verificationStatus === 'verified' ? (
                  <p className="text-xs text-[#0D7A5F] dark:text-emerald-400 font-medium">
                    Verified phone &amp; ID approved. Order limit removed.
                  </p>
                ) : myVerificationReq?.status === 'pending' ||
                  vendorStore.verificationStatus === 'pending' ? (
                  <p className="text-xs text-[#B45309] dark:text-amber-300 font-medium flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>Your ID check is waiting for admin approval.</span>
                  </p>
                ) : (
                  <form onSubmit={handleSubmitMeVerify} className="space-y-2.5">
                    {verifyErr && (
                      <p className="text-xs text-rose-600 dark:text-rose-400">{verifyErr}</p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="relative">
                        <Phone className="w-3.5 h-3.5 text-[#0D7A5F] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          value={verifyPhone}
                          onChange={(e) => setVerifyPhone(e.target.value)}
                          placeholder="Phone number"
                          className="w-full min-h-[40px] pl-8 pr-3 py-1.5 text-xs border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                          required
                        />
                      </div>
                      <select
                        value={verifyIdType}
                        onChange={(e) =>
                          setVerifyIdType(e.target.value as VendorVerificationIdType)
                        }
                        className="min-h-[40px] px-3 py-1.5 text-xs border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                      >
                        <option value="NIN Slip">NIN Slip</option>
                        <option value="Voter Card">Voter Card</option>
                        <option value="Driver License">Driver License</option>
                        <option value="Passport">Passport</option>
                      </select>
                      <div className="flex gap-2">
                        <label className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center justify-center gap-1 cursor-pointer">
                          <ImagePlus className="w-3.5 h-3.5 text-[#0D7A5F]" />
                          <span>{verifyIdUrl ? 'ID Ready' : 'Upload ID'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleMeIdUpload}
                            className="sr-only"
                          />
                        </label>
                        <button
                          type="submit"
                          disabled={verifyBusy}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#0D7A5F] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {verifyBusy ? 'Sending...' : 'Verify'}
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </div>

              {/* What I Posted Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#141413] dark:text-[#F5F4F0]">
                    What I Posted
                  </h2>
                  <p className="text-xs text-[#6B6860] dark:text-[#9C988E] mt-0.5">
                    {myPostedClips.length}{' '}
                    {myPostedClips.length === 1 ? 'item' : 'items'} live in Watch &amp; Shop · saved to your vendor account
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                  {onGoLive && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={onGoLive}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Radio className="w-4 h-4" />
                      <span>Go Live Now</span>
                    </motion.button>
                  )}
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setShowPostForm((v) => !v)}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>{showPostForm ? 'Close Post Form' : 'Post New Item'}</span>
                  </motion.button>
                </div>
              </div>

              {/* Inline Post New Item Form */}
              {showPostForm && (
                <form
                  onSubmit={handlePublishSubmit}
                  className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-3xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
                      Post a New Product
                    </h3>
                    <div className="flex items-center gap-2 text-[11px] font-semibold">
                      <span
                        className={`px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${
                          hasMandatoryPhoto
                            ? 'bg-emerald-500/15 text-[#0D7A5F] dark:text-emerald-300'
                            : 'bg-amber-500/15 text-[#B45309] dark:text-amber-300'
                        }`}
                      >
                        {hasMandatoryPhoto ? <Check className="w-3 h-3" /> : '*'}
                        Photo {hasMandatoryPhoto ? 'Ready' : 'Required'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${
                          hasMandatoryVideo
                            ? 'bg-emerald-500/15 text-[#0D7A5F] dark:text-emerald-300'
                            : 'bg-amber-500/15 text-[#B45309] dark:text-amber-300'
                        }`}
                      >
                        {hasMandatoryVideo ? <Check className="w-3 h-3" /> : '*'}
                        Video {hasMandatoryVideo ? 'Ready' : 'Required'}
                      </span>
                    </div>
                  </div>

                  {postError && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 font-medium flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{postError}</span>
                    </div>
                  )}

                  {/* Mandatory Media Grid: Product Photos + Product Video */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Mandatory Photos */}
                    <div className="p-4 rounded-2xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#E7E5E0] dark:border-[#2B2B27] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#141413] dark:text-[#F5F4F0] flex items-center gap-1.5">
                          <ImagePlus className="w-4 h-4 text-[#0D7A5F] dark:text-emerald-400" />
                          Product Photos <span className="text-rose-500">*</span>
                        </span>
                        <span className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">
                          {photoUrls.length}/4 added
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <label className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>Upload Photo(s)</span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={handleProductPhotosUpload}
                            className="sr-only"
                          />
                        </label>
                      </div>

                      {photoUrls.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {photoUrls.map((url, idx) => (
                            <div key={`${url.slice(0, 24)}-${idx}`} className="relative">
                              <MediaFrame
                                src={url}
                                alt={`Product photo ${idx + 1}`}
                                className="w-16 h-16 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setPhotoUrls((prev) => prev.filter((_, i) => i !== idx))
                                }
                                aria-label="Remove photo"
                                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="space-y-1">
                        <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">
                          Or tap a sample photo:
                        </p>
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                          {PRESET_CLIP_IMAGES.map((img) => {
                            const active = photoUrls.includes(img.url);
                            return (
                              <button
                                key={img.url}
                                type="button"
                                onClick={() => handleAddPresetPhoto(img.url)}
                                className={`shrink-0 rounded-xl border p-0.5 cursor-pointer ${
                                  active
                                    ? 'border-[#0D7A5F] bg-[#0D7A5F]/10'
                                    : 'border-[#E7E5E0] dark:border-[#2B2B27]'
                                }`}
                              >
                                <MediaFrame
                                  src={img.url}
                                  alt={img.label}
                                  className="w-10 h-10 rounded-lg"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Mandatory Product Video */}
                    <div className="p-4 rounded-2xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#E7E5E0] dark:border-[#2B2B27] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#141413] dark:text-[#F5F4F0] flex items-center gap-1.5">
                          <Video className="w-4 h-4 text-[#D97706] dark:text-amber-400" />
                          Product Video <span className="text-rose-500">*</span>
                        </span>
                        <span className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">
                          MP4 / WebM / MOV
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <label className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                          <Film className="w-3.5 h-3.5" />
                          <span>{videoFile ? 'Change Video' : 'Upload Product Video'}</span>
                          <input
                            type="file"
                            accept="video/*"
                            onChange={handleProductVideoUpload}
                            className="sr-only"
                          />
                        </label>
                        {videoFile && (
                          <button
                            type="button"
                            onClick={() => {
                              setVideoFile(null);
                              if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
                              setVideoPreviewUrl(null);
                            }}
                            className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      {videoPreviewUrl && (
                        <div className="relative rounded-xl overflow-hidden bg-black aspect-video max-h-36">
                          <video
                            src={videoPreviewUrl}
                            controls
                            muted
                            playsInline
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}

                      <div className="space-y-1">
                        <label className="text-[11px] text-[#6B6860] dark:text-[#9C988E] block">
                          Or paste a video URL (https://...)
                        </label>
                        <input
                          type="url"
                          value={remoteVideoUrl}
                          onChange={(e) => {
                            setRemoteVideoUrl(e.target.value);
                            setPostError(null);
                          }}
                          placeholder="https://example.com/product-demo.mp4"
                          className="w-full min-h-[36px] px-3 py-1.5 text-xs border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                        Item Title
                      </label>
                      <input
                        type="text"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="e.g. Oversized Ankara Street Hoodie"
                        maxLength={90}
                        required
                        className="w-full min-h-[42px] px-3.5 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                          Price (₦)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={newPrice}
                          onChange={(e) => setNewPrice(e.target.value)}
                          placeholder="28000"
                          required
                          className="w-full min-h-[42px] px-3 py-2 text-sm font-mono-num border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                          Min Offer (₦)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={newFloor}
                          onChange={(e) => setNewFloor(e.target.value)}
                          placeholder="24000"
                          className="w-full min-h-[42px] px-3 py-2 text-sm font-mono-num border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                          Stock
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={newStock}
                          onChange={(e) => setNewStock(e.target.value)}
                          placeholder="6"
                          className="w-full min-h-[42px] px-3 py-2 text-sm font-mono-num border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                        Category
                      </label>
                      <select
                        value={newCategory}
                        onChange={(e) =>
                          setNewCategory(e.target.value as Exclude<ProductCategory, 'All'>)
                        }
                        className="w-full min-h-[42px] px-3 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                      >
                        <option value="Fashion">Fashion</option>
                        <option value="Thrift">Thrift</option>
                        <option value="Beauty">Beauty</option>
                        <option value="Accessories">Accessories</option>
                        <option value="Gadgets">Gadgets</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                        Clip Style
                      </label>
                      <select
                        value={newClipKind}
                        onChange={(e) => setNewClipKind(e.target.value as ClipKind)}
                        className="w-full min-h-[42px] px-3 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                      >
                        <option value="Styling">Styling</option>
                        <option value="Unboxing">Unboxing</option>
                        <option value="Tech Demo">Tech Demo</option>
                        <option value="Quality Check">Quality Check</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                        Short Caption
                      </label>
                      <input
                        type="text"
                        value={newCaption}
                        onChange={(e) => setNewCaption(e.target.value)}
                        placeholder="Describe sizing, fabric, or flaws..."
                        maxLength={300}
                        className="w-full min-h-[42px] px-3.5 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={postingBusy}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#141413] dark:bg-[#F5F4F0] hover:bg-[#2B2B29] dark:hover:bg-[#E2E0D8] text-white dark:text-[#141413] text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {postingBusy ? 'Publishing...' : 'Publish Item to Sophia Feed'}
                  </button>
                </form>
              )}

              {/* Grid of Vendor's Posted Items */}
              {myPostedClips.length === 0 ? (
                <div className="bg-white dark:bg-[#161614] border border-dashed border-[#D6D3CB] dark:border-[#34342F] rounded-3xl p-10 text-center space-y-3">
                  <Sparkles className="w-9 h-9 text-[#0D7A5F] dark:text-emerald-400 mx-auto" />
                  <h3 className="font-display text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
                    You haven&apos;t posted any items yet!
                  </h3>
                  <p className="text-xs text-[#6B6860] dark:text-[#9C988E] max-w-md mx-auto">
                    Tap <strong>Post New Item</strong> above to add your first clip. Everything you post appears right here under <strong>What I Posted</strong> and goes live in the feed.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowPostForm(true)}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Post Your First Item</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {myPostedClips.map((clip) => {
                    const isEditing = editingClipId === clip.id;
                    return (
                      <div
                        key={clip.id}
                        className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          <div className="relative aspect-[4/3] bg-stone-900">
                            <MediaFrame
                              src={clip.photoUrls?.[0] || clip.imageUrl}
                              alt={clip.title}
                              fallbackTone={clip.fallbackTone}
                              fallbackLabel={clip.title}
                              className="w-full h-full"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 p-3 flex flex-col justify-between text-white">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="px-2 py-0.5 rounded-md bg-black/55 backdrop-blur-sm font-medium inline-flex items-center gap-1">
                                  {(clip.videoUrl || clip.hasVideo) && (
                                    <Film className="w-3 h-3 text-emerald-300" />
                                  )}
                                  {clip.category} · {clip.clipKind}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-black/55 backdrop-blur-sm font-mono-num">
                                  {clip.stockCount} in stock
                                </span>
                              </div>
                              <div className="flex items-end justify-between gap-2">
                                <span className="font-mono-num text-lg font-bold">
                                  {formatNaira(clip.priceNaira)}
                                </span>
                                <span className="text-xs inline-flex items-center gap-1 bg-black/50 px-2 py-0.5 rounded-md">
                                  <Heart className="w-3 h-3 text-rose-400 fill-rose-400" />
                                  {clip.likes}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="p-4 space-y-2">
                            {isEditing ? (
                              <div className="space-y-2">
                                <input
                                  type="text"
                                  value={editTitle}
                                  onChange={(e) => setEditTitle(e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-lg bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                                />
                                <div className="grid grid-cols-2 gap-2">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={editPrice}
                                    onChange={(e) => setEditPrice(e.target.value)}
                                    placeholder="Price ₦"
                                    className="px-2.5 py-1.5 text-xs font-mono-num border border-[#E7E5E0] dark:border-[#2B2B27] rounded-lg bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                                  />
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={editStock}
                                    onChange={(e) => setEditStock(e.target.value)}
                                    placeholder="Stock"
                                    className="px-2.5 py-1.5 text-xs font-mono-num border border-[#E7E5E0] dark:border-[#2B2B27] rounded-lg bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                                  />
                                </div>
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEdit(clip)}
                                    className="flex-1 min-h-[36px] rounded-lg bg-[#0D7A5F] text-white text-xs font-semibold cursor-pointer"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingClipId(null)}
                                    className="min-h-[36px] px-3 rounded-lg border border-[#E7E5E0] dark:border-[#2B2B27] text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <h3 className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0] line-clamp-1">
                                  {clip.title}
                                </h3>
                                <p className="text-xs text-[#6B6860] dark:text-[#9C988E] line-clamp-2">
                                  {clip.caption}
                                </p>
                                <p className="text-[11px] text-[#0D7A5F] dark:text-emerald-400 font-mono-num font-medium">
                                  Min haggle floor: {formatNaira(clip.haggleFloorNaira)}
                                </p>
                              </>
                            )}
                          </div>
                        </div>

                        {!isEditing && (
                          <div className="px-4 pb-4 pt-2 border-t border-[#EFECE6] dark:border-[#252521] flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenClipInFeed(clip.id)}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#141413] dark:bg-[#F5F4F0] hover:bg-[#2B2B29] dark:hover:bg-[#E2E0D8] text-white dark:text-[#141413] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>Watch in Feed</span>
                            </button>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => startEditing(clip)}
                                aria-label={`Edit ${clip.title}`}
                                className="min-h-[38px] min-w-[38px] px-2.5 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] text-[#4A4945] dark:text-[#D4D1C8] inline-flex items-center justify-center cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>

                              {confirmDeleteId === clip.id ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    void onDeleteClip(clip.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="min-h-[38px] px-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                                >
                                  Confirm
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(clip.id)}
                                  aria-label={`Delete ${clip.title}`}
                                  className="min-h-[38px] min-w-[38px] px-2.5 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 inline-flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Quick Store Orders & Haggles Links */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <button
                  type="button"
                  onClick={onGoToOrders}
                  className="p-4 rounded-2xl bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] hover:bg-[#FAF9F6] dark:hover:bg-[#22221F] flex items-center justify-between text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Package className="w-5 h-5 text-[#0D7A5F] dark:text-emerald-400" />
                    <div>
                      <p className="text-sm font-bold text-[#141413] dark:text-[#F5F4F0]">
                        Shop Escrow Orders ({myVendorOrders.length})
                      </p>
                      <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                        Check rider dispatch &amp; payouts
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#6B6860] dark:text-[#9C988E]" />
                </button>

                <button
                  type="button"
                  onClick={onGoToHaggles}
                  className="p-4 rounded-2xl bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] hover:bg-[#FAF9F6] dark:hover:bg-[#22221F] flex items-center justify-between text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Tag className="w-5 h-5 text-[#D97706] dark:text-amber-400" />
                    <div>
                      <p className="text-sm font-bold text-[#141413] dark:text-[#F5F4F0]">
                        1-Tap Haggle Inbox ({haggles.length})
                      </p>
                      <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                        Accept or counter buyer offers
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#6B6860] dark:text-[#9C988E]" />
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* CUSTOMER MODE: My Favorites, Followed Shops & Safe Orders */}
      {!isVendorMode && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 space-y-1">
              <p className="text-xs text-[#6B6860] dark:text-[#9C988E] flex items-center justify-between">
                <span>Liked Clips</span>
                <Heart className="w-4 h-4 text-rose-500" />
              </p>
              <p className="font-mono-num text-2xl font-bold text-[#141413] dark:text-[#F5F4F0]">
                {likedClips.length}
              </p>
            </div>

            <button
              type="button"
              onClick={onGoToHaggles}
              className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 space-y-1 text-left hover:bg-[#FAF9F6] dark:hover:bg-[#22221F] cursor-pointer"
            >
              <p className="text-xs text-[#6B6860] dark:text-[#9C988E] flex items-center justify-between">
                <span>My Deal Offers</span>
                <Tag className="w-4 h-4 text-[#D97706] dark:text-amber-400" />
              </p>
              <p className="font-mono-num text-2xl font-bold text-[#141413] dark:text-[#F5F4F0]">
                {haggles.length}
              </p>
            </button>

            <button
              type="button"
              onClick={onGoToOrders}
              className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 space-y-1 text-left hover:bg-[#FAF9F6] dark:hover:bg-[#22221F] cursor-pointer"
            >
              <p className="text-xs text-[#6B6860] dark:text-[#9C988E] flex items-center justify-between">
                <span>Escrow Orders</span>
                <ShieldCheck className="w-4 h-4 text-[#0D7A5F] dark:text-emerald-400" />
              </p>
              <p className="font-mono-num text-2xl font-bold text-[#141413] dark:text-[#F5F4F0]">
                {orders.length}
              </p>
            </button>
          </div>

          {/* Liked Clips Grid */}
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
              Saved &amp; Liked Clips
            </h2>
            {likedClips.length === 0 ? (
              <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-6 text-center text-xs text-[#6B6860] dark:text-[#9C988E]">
                Double-tap any clip in <strong>Watch &amp; Shop</strong> to save items you love here!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {likedClips.map((clip) => (
                  <div
                    key={clip.id}
                    className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-3.5 flex items-center gap-3.5"
                  >
                    <MediaFrame
                      src={clip.imageUrl}
                      alt={clip.title}
                      className="w-16 h-16 rounded-xl shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#141413] dark:text-[#F5F4F0] truncate">
                        {clip.title}
                      </p>
                      <p className="font-mono-num text-xs font-bold text-[#0D7A5F] dark:text-emerald-400">
                        {formatNaira(clip.priceNaira)}
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenClipInFeed(clip.id)}
                        className="mt-1 text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] hover:underline cursor-pointer"
                      >
                        Watch clip →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Following Vendors */}
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
              Shops I Follow ({followedVendors.length})
            </h2>
            <div className="flex flex-wrap gap-2.5">
              {followedVendors.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onOpenProfile(v.id)}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] hover:border-[#0D7A5F] flex items-center gap-2.5 text-xs text-left cursor-pointer transition-colors"
                >
                  <span
                    className="w-8 h-8 rounded-lg text-white font-bold flex items-center justify-center text-[11px] overflow-hidden shrink-0"
                    style={{ backgroundColor: v.accentHex }}
                  >
                    {v.avatarUrl ? (
                      <img src={v.avatarUrl} alt={v.name} className="w-full h-full object-cover" />
                    ) : (
                      v.initials
                    )}
                  </span>
                  <div>
                    <p className="font-semibold text-[#141413] dark:text-[#F5F4F0]">{v.name}</p>
                    <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">
                      {v.followers.toLocaleString()} followers · {v.neighborhood}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {settingsAndOfflineSection}
    </section>
  );
};

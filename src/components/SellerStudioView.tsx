import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BadgeCheck,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  Film,
  ImagePlus,
  KeyRound,
  MessageCircle,
  MessageSquareReply,
  Phone,
  PlusCircle,
  Radio,
  Rocket,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { formatNaira } from '../data/mockSophiaData';
import { VENDOR_REPLY_WINDOW_MS } from '../services/sophiaTrustOrdersService';
import {
  ClipKind,
  EscrowOrder,
  ProductCategory,
  ProductClip,
  Vendor,
  VendorVerificationIdType,
  VendorVerificationRequest,
} from '../types/sophia';
import { compressImageFile } from '../utils/mediaStorage';
import { MediaFrame } from './MediaFrame';
import { getVendorTrustState, VendorBadgePill } from './VendorBadgePill';

interface SellerStudioViewProps {
  vendors: Vendor[];
  clips: ProductClip[];
  orders: EscrowOrder[];
  preferredVendorId?: string;
  newSellerLimitNaira: number;
  verificationRequests: VendorVerificationRequest[];
  onDispatchOrder: (orderId: string) => void;
  onReleaseWithRiderCode: (orderId: string, enteredCode: string) => Promise<boolean> | boolean;
  onVendorReplyProblem: (orderId: string, replyText: string) => Promise<void> | void;
  onSubmitVendorVerification: (payload: {
    vendorId: string;
    phone: string;
    idType: VendorVerificationIdType;
    idCardImageUrl: string;
  }) => Promise<void> | void;
  onPublishClip: (
    clip: Omit<ProductClip, 'id' | 'likes' | 'saves' | 'detailChecks'>,
    overrideVendorId?: string,
    videoBlob?: Blob
  ) => void;
  onActivateBoost: (vendorId: string, tier: 'Feed Spotlight' | 'Verified Pro') => void;
  onOptInSponsorPromo: (vendorId: string, sponsorTag: string) => void;
  onGoLive?: () => void;
  onOpenInbox?: () => void;
}

export const SellerStudioView: React.FC<SellerStudioViewProps> = ({
  vendors,
  clips,
  orders,
  preferredVendorId,
  newSellerLimitNaira,
  verificationRequests,
  onDispatchOrder,
  onReleaseWithRiderCode,
  onVendorReplyProblem,
  onSubmitVendorVerification,
  onPublishClip,
  onActivateBoost,
  onOptInSponsorPromo,
  onGoLive,
  onOpenInbox,
}) => {
  const [selectedVendorId, setSelectedVendorId] = useState(
    preferredVendorId || vendors[0]?.id || ''
  );
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [floor, setFloor] = useState('');
  const [category, setCategory] = useState<Exclude<ProductCategory, 'All'>>('Fashion');
  const [clipKind, setClipKind] = useState<ClipKind>('Styling');
  const [caption, setCaption] = useState('');
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [remoteVideoUrl, setRemoteVideoUrl] = useState('');
  const [postError, setPostError] = useState<string | null>(null);

  // Verification submission state
  const [verifyPhone, setVerifyPhone] = useState('+234 80');
  const [verifyIdType, setVerifyIdType] = useState<VendorVerificationIdType>('NIN Slip');
  const [verifyIdUrl, setVerifyIdUrl] = useState('');
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);

  // Rider 6-digit code & problem reply drafts
  const [riderCodes, setRiderCodes] = useState<Record<string, string>>({});
  const [riderErrors, setRiderErrors] = useState<Record<string, string>>({});
  const [problemReplies, setProblemReplies] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (preferredVendorId) {
      setSelectedVendorId(preferredVendorId);
    }
  }, [preferredVendorId]);

  useEffect(() => {
    return () => {
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    };
  }, [videoPreviewUrl]);

  const activeVendor = vendors.find((v) => v.id === selectedVendorId) || vendors[0];
  const vendorOrders = orders.filter((o) => o.vendorId === activeVendor?.id);
  const vendorClips = clips.filter((c) => c.vendorId === activeVendor?.id);
  const vendorTrust = getVendorTrustState(activeVendor, newSellerLimitNaira);
  const activeVerificationReq = verificationRequests.find(
    (r) => r.vendorId === activeVendor?.id
  );

  const heldEscrow = vendorOrders
    .filter((o) => o.escrowStatus === 'Held in Escrow')
    .reduce((sum, o) => sum + (o.itemSubtotalNaira - o.platformCommissionNaira), 0);

  const releasedPayout = vendorOrders
    .filter((o) => o.escrowStatus === 'Released to Vendor')
    .reduce((sum, o) => sum + (o.itemSubtotalNaira - o.platformCommissionNaira), 0);

  const totalCommission = vendorOrders.reduce(
    (sum, o) => sum + o.platformCommissionNaira,
    0
  );

  const handlePhotosUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setPostError(null);
    const slice = files.slice(0, Math.max(1, 4 - photoUrls.length));
    try {
      const compressed = await Promise.all(slice.map((f) => compressImageFile(f, 720, 0.78)));
      setPhotoUrls((prev) => [...prev, ...compressed].slice(0, 4));
    } catch (err) {
      setPostError(
        err instanceof Error ? err.message : 'Could not read image. Please upload JPG or PNG.'
      );
    }
  };

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPostError(null);
    if (!file.type.startsWith('video/')) {
      setPostError('Please upload a real video file (.mp4, .webm, or .mov).');
      return;
    }
    if (file.size > 45 * 1024 * 1024) {
      setPostError('Video file must be under 45MB.');
      return;
    }
    if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    setVideoFile(file);
    setVideoPreviewUrl(URL.createObjectURL(file));
  };

  const hasValidRemoteVideo = remoteVideoUrl.trim().startsWith('https://');
  const hasMandatoryPhoto = photoUrls.length > 0;
  const hasMandatoryVideo = Boolean(videoFile || hasValidRemoteVideo);

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVendor || !title.trim()) return;

    if (!hasMandatoryPhoto || !hasMandatoryVideo) {
      setPostError(
        !hasMandatoryPhoto && !hasMandatoryVideo
          ? 'Both a product photo and a product video are mandatory before publishing.'
          : !hasMandatoryPhoto
          ? 'Please upload at least 1 product photo (mandatory).'
          : 'Please upload a product video or enter an https:// video link (mandatory).'
      );
      return;
    }

    setPostError(null);
    const parsedPrice = Number(price.replace(/[^0-9]/g, '')) || 25000;
    const parsedFloor = Number(floor.replace(/[^0-9]/g, '')) || Math.round(parsedPrice * 0.85);

    onPublishClip(
      {
        vendorId: activeVendor.id,
        title: title.trim(),
        category,
        clipKind,
        durationSec: 25,
        priceNaira: parsedPrice,
        haggleFloorNaira: parsedFloor,
        stockCount: 8,
        sizesOrSpecs: ['Standard', 'Large'],
        selectedSpec: 'Standard',
        caption:
          caption.trim() ||
          `Freshly uploaded from ${activeVendor.neighborhood}. Available with Sophia Escrow & Lagos same-day dispatch.`,
        imageUrl: photoUrls[0],
        photoUrls,
        videoUrl: hasValidRemoteVideo ? remoteVideoUrl.trim() : undefined,
        hasVideo: true,
        fallbackTone: 'from-emerald-950 via-stone-900 to-neutral-950',
        isBoosted: activeVendor.boostTier !== 'Standard',
        isPublished: true,
        videoHighlights: ['0:03 Daylight reveal', '0:12 Quality & seam check', '0:20 Packaging preview'],
      },
      activeVendor.id,
      videoFile || undefined
    );

    setTitle('');
    setPrice('');
    setFloor('');
    setCaption('');
    setPhotoUrls([]);
    setVideoFile(null);
    if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    setVideoPreviewUrl(null);
    setRemoteVideoUrl('');
  };

  const handleIdUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setVerifyError(null);
    try {
      const compressed = await compressImageFile(file, 720, 0.78);
      setVerifyIdUrl(compressed);
    } catch (err) {
      setVerifyError(
        err instanceof Error ? err.message : 'Could not read ID photo. Use JPG or PNG.'
      );
    }
  };

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVendor) return;
    if (verifyPhone.trim().length < 7) {
      setVerifyError('Please enter your phone number.');
      return;
    }
    if (!verifyIdUrl) {
      setVerifyError('Please upload a clear photo of your ID.');
      return;
    }
    setVerifyBusy(true);
    setVerifyError(null);
    try {
      await onSubmitVendorVerification({
        vendorId: activeVendor.id,
        phone: verifyPhone.trim(),
        idType: verifyIdType,
        idCardImageUrl: verifyIdUrl,
      });
      setVerifyIdUrl('');
    } catch (err) {
      setVerifyError(
        err instanceof Error ? err.message : 'Could not submit verification right now.'
      );
    } finally {
      setVerifyBusy(false);
    }
  };

  if (!activeVendor) return null;

  return (
    <section className="space-y-8">
      {/* Header + Active Vendor Switcher */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#E7E5E0] dark:border-[#2B2B27]">
        <div>
          <div className="flex items-center flex-wrap gap-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#F5F4F0]">
              Seller Studio &amp; Growth
            </h1>
            <VendorBadgePill
              vendor={activeVendor}
              newSellerLimitNaira={newSellerLimitNaira}
            />
          </div>
          <p className="text-sm text-[#6B6860] dark:text-[#9C988E] mt-1">
            {vendorTrust.isNewSeller
              ? `New seller limit: ${formatNaira(newSellerLimitNaira)} max per order until verified.`
              : vendorTrust.isTrusted
              ? 'Trusted seller: no order cap.'
              : `${activeVendor.completedOrders}/10 completed orders toward Trusted badge.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onGoLive && (
            <button
              type="button"
              onClick={onGoLive}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Go Live</span>
            </button>
          )}
          {onOpenInbox && (
            <button
              type="button"
              onClick={onOpenInbox}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Customer Chats</span>
            </button>
          )}
          <label htmlFor="studio-vendor" className="text-xs font-semibold text-[#6B6860] dark:text-[#9C988E] whitespace-nowrap">
            Manage Store:
          </label>
          <select
            id="studio-vendor"
            value={activeVendor.id}
            onChange={(e) => setSelectedVendorId(e.target.value)}
            className="min-h-[42px] px-3.5 py-2 text-sm font-medium border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0]"
          >
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} ({v.neighborhood})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Verify Your Shop Card (Verified & Trusted Badges) */}
      <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BadgeCheck className="w-5 h-5 text-[#0D7A5F] dark:text-emerald-400" />
            <div>
              <h2 className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0]">
                Shop Badges &amp; ID Check
              </h2>
              <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                Confirm phone + upload ID for Verified badge. Reach 10 safe orders for Trusted badge.
              </p>
            </div>
          </div>
          <div className="text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] font-mono-num">
            {activeVendor.completedOrders}/10 safe orders
          </div>
        </div>

        {activeVendor.verificationStatus === 'verified' ? (
          <div className="p-3.5 rounded-xl bg-[#0D7A5F]/10 dark:bg-emerald-500/15 text-xs text-[#0D7A5F] dark:text-emerald-300 font-semibold flex items-center gap-2">
            <BadgeCheck className="w-4 h-4 shrink-0" />
            <span>Your shop has the Verified badge! No New seller order limit applies.</span>
          </div>
        ) : activeVerificationReq?.status === 'pending' || activeVendor.verificationStatus === 'pending' ? (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 text-xs text-[#B45309] dark:text-amber-300 font-medium flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0" />
            <span>
              ID check pending admin review ({activeVerificationReq?.idType || 'ID'} ·{' '}
              {activeVerificationReq?.phoneNumber || 'Phone submitted'}).
            </span>
          </div>
        ) : (
          <form onSubmit={handleSubmitVerification} className="space-y-3">
            {activeVerificationReq?.status === 'rejected' && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
                Rejected: {activeVerificationReq.adminNote || 'Please upload a clearer ID photo.'}
              </div>
            )}
            {verifyError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{verifyError}</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[#0D7A5F]" />
                  <span>Phone Number</span>
                </label>
                <input
                  type="tel"
                  value={verifyPhone}
                  onChange={(e) => setVerifyPhone(e.target.value)}
                  placeholder="+234 803 000 0000"
                  required
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                  ID Type
                </label>
                <select
                  value={verifyIdType}
                  onChange={(e) => setVerifyIdType(e.target.value as VendorVerificationIdType)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                >
                  <option value="NIN Slip">NIN Slip</option>
                  <option value="Voter Card">Voter Card</option>
                  <option value="Driver License">Driver License</option>
                  <option value="Passport">Passport</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label className="flex-1 min-h-[42px] px-3 py-2 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-[#0D7A5F]" />
                  <span>{verifyIdUrl ? 'ID Ready ✓' : 'Upload ID'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleIdUpload}
                    className="sr-only"
                  />
                </label>
                <button
                  type="submit"
                  disabled={verifyBusy}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {verifyBusy ? 'Sending...' : 'Submit'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Escrow Wallet & Commission Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#6B6860] dark:text-[#9C988E]">
            <span>Held in Escrow (Pending Delivery)</span>
            <Wallet className="w-4 h-4 text-[#D97706] dark:text-amber-400" />
          </div>
          <p className="font-mono-num text-2xl font-bold text-[#141413] dark:text-[#F5F4F0]">
            {formatNaira(heldEscrow)}
          </p>
          <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
            Releases automatically when buyer confirms item
          </p>
        </div>

        <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#6B6860] dark:text-[#9C988E]">
            <span>Released Net Payouts</span>
            <ShieldCheck className="w-4 h-4 text-[#0D7A5F] dark:text-emerald-400" />
          </div>
          <p className="font-mono-num text-2xl font-bold text-[#0D7A5F] dark:text-emerald-400">
            {formatNaira(releasedPayout)}
          </p>
          <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
            {activeVendor.completedOrders} historical orders · {activeVendor.escrowReleaseRate} smooth
          </p>
        </div>

        <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#6B6860] dark:text-[#9C988E]">
            <span>Sophia Escrow Commission (2.5%)</span>
            <TrendingUp className="w-4 h-4 text-[#141413] dark:text-[#F5F4F0]" />
          </div>
          <p className="font-mono-num text-2xl font-bold text-[#141413] dark:text-[#F5F4F0]">
            {formatNaira(totalCommission)}
          </p>
          <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
            Tier: {activeVendor.boostTier || 'Standard'} · {vendorClips.length} active clips
          </p>
        </div>
      </div>

      {/* Two-Column Studio Workspace: Publish Clip + Dispatch Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Publish Shoppable Clip */}
        <form
          onSubmit={handlePublish}
          className="lg:col-span-6 bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#141413] dark:text-[#F5F4F0] flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-[#0D7A5F] dark:text-emerald-400" />
              <span>Post Shoppable Product Clip</span>
            </h2>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
              <span
                className={`px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${
                  hasMandatoryPhoto
                    ? 'bg-emerald-500/15 text-[#0D7A5F] dark:text-emerald-300'
                    : 'bg-amber-500/15 text-[#B45309] dark:text-amber-300'
                }`}
              >
                {hasMandatoryPhoto ? <Check className="w-3 h-3" /> : '*'}
                Photo
              </span>
              <span
                className={`px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${
                  hasMandatoryVideo
                    ? 'bg-emerald-500/15 text-[#0D7A5F] dark:text-emerald-300'
                    : 'bg-amber-500/15 text-[#B45309] dark:text-amber-300'
                }`}
              >
                {hasMandatoryVideo ? <Check className="w-3 h-3" /> : '*'}
                Video
              </span>
            </div>
          </div>

          {postError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{postError}</span>
            </div>
          )}

          <div className="space-y-3">
            {/* Mandatory Photo + Video Uploads */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#E7E5E0] dark:border-[#2B2B27] space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center gap-1.5">
                    <ImagePlus className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                    Product Photo(s) <span className="text-rose-500">*</span>
                  </span>
                  <span className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">
                    {photoUrls.length}/4
                  </span>
                </div>

                <label className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Add Photo(s)</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotosUpload}
                    className="sr-only"
                  />
                </label>

                {photoUrls.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {photoUrls.map((url, idx) => (
                      <div key={`${url.slice(0, 20)}-${idx}`} className="relative">
                        <MediaFrame
                          src={url}
                          alt={`Photo ${idx + 1}`}
                          className="w-12 h-12 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPhotoUrls((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove photo"
                          className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#E7E5E0] dark:border-[#2B2B27] space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400" />
                    Product Video <span className="text-rose-500">*</span>
                  </span>
                  <span className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">Required</span>
                </div>

                <label className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <Film className="w-3.5 h-3.5" />
                  <span>{videoFile ? 'Change Video' : 'Add Video'}</span>
                  <input
                    type="file"
                    accept="video/*"
                    onChange={handleVideoUpload}
                    className="sr-only"
                  />
                </label>

                {videoPreviewUrl && (
                  <div className="relative rounded-lg overflow-hidden bg-black aspect-video max-h-24">
                    <video
                      src={videoPreviewUrl}
                      controls
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <input
                  type="url"
                  value={remoteVideoUrl}
                  onChange={(e) => {
                    setRemoteVideoUrl(e.target.value);
                    setPostError(null);
                  }}
                  placeholder="Or paste https:// video URL"
                  className="w-full min-h-[34px] px-2.5 py-1 text-xs border border-[#E7E5E0] dark:border-[#2B2B27] rounded-lg bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">Product Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Vintage Leather Moto Jacket (Size L)"
                className="w-full min-h-[42px] px-3.5 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0] placeholder:text-[#8E8B84] dark:placeholder:text-[#78756C] focus:outline-none focus:border-[#0D7A5F]"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                  List Price (₦)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="38000"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono-num border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0] placeholder:text-[#8E8B84] dark:placeholder:text-[#78756C]"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                  Min Haggle Floor (₦)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={floor}
                  onChange={(e) => setFloor(e.target.value)}
                  placeholder="33000"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono-num border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0] placeholder:text-[#8E8B84] dark:placeholder:text-[#78756C]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Exclude<ProductCategory, 'All'>)}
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
                <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">Clip Format</label>
                <select
                  value={clipKind}
                  onChange={(e) => setClipKind(e.target.value as ClipKind)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                >
                  <option value="Styling">Styling</option>
                  <option value="Unboxing">Unboxing</option>
                  <option value="Tech Demo">Tech Demo</option>
                  <option value="Quality Check">Quality Check</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                Authentic Clip Notes
              </label>
              <textarea
                rows={2}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Describe fabric, measurements, or real-life flaws honestly..."
                className="w-full px-3.5 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0] placeholder:text-[#8E8B84] dark:placeholder:text-[#78756C] focus:outline-none focus:border-[#0D7A5F]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#141413] dark:bg-[#F5F4F0] hover:bg-[#2B2B29] dark:hover:bg-[#E2E0D8] text-white dark:text-[#141413] text-sm font-semibold transition-colors cursor-pointer"
          >
            Publish Clip to Discover Feed
          </button>
        </form>

        {/* Vendor Dispatch Queue */}
        <div className="lg:col-span-6 bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#141413] dark:text-[#F5F4F0] flex items-center gap-2">
              <Bike className="w-5 h-5 text-[#0D7A5F] dark:text-emerald-400" />
              <span>Escrow Orders &amp; Partner Dispatch</span>
            </h2>
            <span className="text-xs text-[#6B6860] dark:text-[#9C988E] font-mono-num">
              {vendorOrders.length} orders
            </span>
          </div>

          {vendorOrders.length === 0 ? (
            <p className="text-sm text-[#6B6860] dark:text-[#9C988E] py-6 text-center bg-[#FAF9F6] dark:bg-[#0C0C0B] rounded-xl border border-[#EFECE6] dark:border-[#252521]">
              No active orders for {activeVendor.name} yet. Buy an item from this store to test dispatch!
            </p>
          ) : (
            <div className="space-y-3">
              {vendorOrders.map((order) => {
                const problem = order.problemReport;
                const replyExpired =
                  problem && !problem.vendorReplyText
                    ? Date.now() > problem.openedAtMs + VENDOR_REPLY_WINDOW_MS
                    : false;

                return (
                  <div
                    key={order.id}
                    className="p-4 rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#EFECE6] dark:border-[#252521] space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-num font-bold text-[#141413] dark:text-[#F5F4F0]">
                        #{order.id} · {order.deliveryPartner}
                      </span>
                      <span className="font-mono-num font-semibold text-[#0D7A5F] dark:text-emerald-400">
                        Net: {formatNaira(order.itemSubtotalNaira - order.platformCommissionNaira)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#141413] dark:text-[#F5F4F0]">
                      {order.itemsSummary}
                    </p>
                    <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                      {order.buyerName} · {order.routeLabel}
                    </p>

                    {order.stepIndex < 3 && order.escrowStatus === 'Held in Escrow' && (
                      <button
                        type="button"
                        onClick={() => onDispatchOrder(order.id)}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        {order.stepIndex === 0
                          ? `Send ${order.deliveryPartner} Rider`
                          : order.stepIndex === 1
                          ? 'Mark On The Way'
                          : 'Mark Delivered (Generates Code)'}
                      </button>
                    )}

                    {order.stepIndex === 3 && order.escrowStatus === 'Held in Escrow' && (
                      <div className="p-3 rounded-xl bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] space-y-2">
                        <p className="text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] flex items-center gap-1.5">
                          <KeyRound className="w-3.5 h-3.5 text-[#0D7A5F]" />
                          <span>Enter Buyer 6-Digit Code to Release Money</span>
                        </p>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={riderCodes[order.id] || ''}
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                              setRiderCodes((prev) => ({ ...prev, [order.id]: cleaned }));
                              setRiderErrors((prev) => ({ ...prev, [order.id]: '' }));
                            }}
                            placeholder="6-digit code"
                            className="flex-1 min-h-[38px] px-3 py-1 text-xs font-mono-num border border-[#E7E5E0] dark:border-[#2B2B27] rounded-lg bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const code = riderCodes[order.id] || '';
                              if (code.length !== 6) {
                                setRiderErrors((prev) => ({
                                  ...prev,
                                  [order.id]: 'Enter 6 digits.',
                                }));
                                return;
                              }
                              const ok = await onReleaseWithRiderCode(order.id, code);
                              if (!ok) {
                                setRiderErrors((prev) => ({
                                  ...prev,
                                  [order.id]: 'Wrong code.',
                                }));
                              }
                            }}
                            className="min-h-[38px] px-3 py-1 rounded-lg bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413] text-xs font-semibold cursor-pointer"
                          >
                            Verify
                          </button>
                        </div>
                        {riderErrors[order.id] && (
                          <p className="text-[11px] text-rose-600 dark:text-rose-400">
                            {riderErrors[order.id]}
                          </p>
                        )}
                      </div>
                    )}

                    {problem && (
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 space-y-2">
                        <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>Buyer problem: &ldquo;{problem.note}&rdquo;</span>
                        </p>
                        {problem.vendorReplyText ? (
                          <p className="text-xs text-[#0D7A5F] dark:text-emerald-300">
                            Your reply: &ldquo;{problem.vendorReplyText}&rdquo;
                          </p>
                        ) : !replyExpired ? (
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={problemReplies[order.id] || ''}
                              onChange={(e) =>
                                setProblemReplies((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value,
                                }))
                              }
                              placeholder="Reply within 48h..."
                              className="flex-1 min-h-[38px] px-3 py-1 text-xs border border-[#E7E5E0] dark:border-[#2B2B27] rounded-lg bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0]"
                            />
                            <button
                              type="button"
                              disabled={replyBusyId === order.id}
                              onClick={async () => {
                                const text = (problemReplies[order.id] || '').trim();
                                if (!text) return;
                                setReplyBusyId(order.id);
                                try {
                                  await onVendorReplyProblem(order.id, text);
                                  setProblemReplies((prev) => ({ ...prev, [order.id]: '' }));
                                } finally {
                                  setReplyBusyId(null);
                                }
                              }}
                              className="min-h-[38px] px-3 py-1 rounded-lg bg-[#D97706] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <MessageSquareReply className="w-3.5 h-3.5" />
                              <span>Reply</span>
                            </button>
                          </div>
                        ) : (
                          <p className="text-[11px] text-rose-600 dark:text-rose-400">
                            48h reply time ended.
                          </p>
                        )}
                      </div>
                    )}

                    {order.escrowStatus === 'Released to Vendor' && (
                      <p className="text-xs text-[#0D7A5F] dark:text-emerald-400 font-medium inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Delivered &amp; payout released
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Monetization: Paid Visibility Boosts & Brand Sponsorships */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Rocket className="w-5 h-5 text-[#D97706] dark:text-amber-400" />
            <h2 className="font-display text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
              Store Upgrades &amp; Clip Boosts
            </h2>
          </div>
          <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
            Optional paid boosts place your authentic clips higher in Lagos category discovery feeds.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="p-4 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#141413] dark:text-[#F5F4F0]">Feed Spotlight Boost</p>
                <p className="font-mono-num text-lg font-bold text-[#0D7A5F] dark:text-emerald-400">₦3,500 / 48h</p>
                <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                  Priority ranking in Discover clips for 48 hours.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onActivateBoost(activeVendor.id, 'Feed Spotlight')}
                disabled={activeVendor.boostTier === 'Feed Spotlight'}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  activeVendor.boostTier === 'Feed Spotlight'
                    ? 'bg-[#0D7A5F]/15 dark:bg-emerald-500/20 text-[#0D7A5F] dark:text-emerald-300 cursor-default'
                    : 'bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413] hover:bg-[#2B2B29] dark:hover:bg-[#E2E0D8]'
                }`}
              >
                {activeVendor.boostTier === 'Feed Spotlight' ? 'Active on Store' : 'Activate Boost'}
              </button>
            </div>

            <div className="p-4 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#141413] dark:text-[#F5F4F0]">Verified Pro Storefront</p>
                <p className="font-mono-num text-lg font-bold text-[#0D7A5F] dark:text-emerald-400">₦12,000 / mo</p>
                <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                  Custom community perks, analytics &amp; lower 1.8% escrow fee.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onActivateBoost(activeVendor.id, 'Verified Pro')}
                disabled={activeVendor.boostTier === 'Verified Pro'}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  activeVendor.boostTier === 'Verified Pro'
                    ? 'bg-[#0D7A5F]/15 dark:bg-emerald-500/20 text-[#0D7A5F] dark:text-emerald-300 cursor-default'
                    : 'bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413] hover:bg-[#2B2B29] dark:hover:bg-[#E2E0D8]'
                }`}
              >
                {activeVendor.boostTier === 'Verified Pro' ? 'Active Plan' : 'Upgrade to Pro'}
              </button>
            </div>
          </div>
        </div>

        {/* Partner Brand & Logistics Sponsorships */}
        <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#0D7A5F] dark:text-emerald-400" />
            <h2 className="font-display text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
              Partner Brand &amp; Logistics Sponsorships
            </h2>
          </div>
          <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
            Apply partner delivery subsidies and payment promos directly to your shoppable clips and live rooms.
          </p>

          <div className="space-y-3">
            {[
              {
                partner: 'Gokada Express Weekend Promo',
                benefit: '₦1,500 off same-day Lagos rider fees on your clips',
                tag: 'Delivered ₦1,500 off via Gokada',
              },
              {
                partner: 'Paystack Escrow Zero-Fee Live',
                benefit: 'Waives buyer checkout fee during your next Live Room',
                tag: '0% Escrow Fee · Paystack Live',
              },
              {
                partner: 'GIG Logistics Interstate Corridor',
                benefit: '₦1,200 flat insured courier from Lagos to Abuja & PH',
                tag: '₦1,200 Interstate via GIGL',
              },
            ].map((promo) => (
              <div
                key={promo.partner}
                className="p-3.5 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[#141413] dark:text-[#F5F4F0]">{promo.partner}</p>
                  <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">{promo.benefit}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onOptInSponsorPromo(activeVendor.id, promo.tag)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#141413] dark:border-[#F5F4F0] bg-white dark:bg-[#161614] hover:bg-[#141413] dark:hover:bg-[#F5F4F0] hover:text-white dark:hover:text-[#141413] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] transition-colors shrink-0 cursor-pointer"
                >
                  Apply to Clips
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Film,
  ImagePlus,
  KeyRound,
  Lock,
  MapPin,
  MessageSquareReply,
  Package,
  PackageCheck,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { formatNaira } from '../data/mockSophiaData';
import {
  AUTO_RELEASE_DURATION_MS,
  VENDOR_REPLY_WINDOW_MS,
} from '../services/sophiaTrustOrdersService';
import {
  DeliveryStepIndex,
  EscrowOrder,
  ProblemReason,
  Vendor,
} from '../types/sophia';
import { compressImageFile, loadClipVideoUrl } from '../utils/mediaStorage';
import { MediaFrame } from './MediaFrame';
import { VendorBadgePill } from './VendorBadgePill';

const DELIVERY_STEPS = [
  { title: 'Money Locked', hint: 'Safe with Sophia' },
  { title: 'Packed', hint: 'Ready for rider' },
  { title: 'On The Way', hint: 'Coming to you' },
  { title: 'At Your Door', hint: 'Check & confirm' },
];

export const PROBLEM_REASON_LABELS: Record<ProblemReason, string> = {
  not_received: 'Not received',
  wrong_item: 'Wrong item',
  damaged: 'Damaged',
  not_as_shown: 'Not as shown',
};

function formatCountdown(remainingMs: number): string {
  if (remainingMs <= 0) return '0m left';
  const totalMins = Math.floor(remainingMs / 60000);
  const days = Math.floor(totalMins / (24 * 60));
  const hours = Math.floor((totalMins % (24 * 60)) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${Math.max(1, mins)}m left`;
}

interface OrdersEscrowViewProps {
  orders: EscrowOrder[];
  vendors: Vendor[];
  loading?: boolean;
  errorMessage?: string | null;
  newSellerLimitNaira: number;
  currentUserVendorId?: string;
  onAdvanceDeliveryStep: (orderId: string) => void;
  onConfirmAndReleaseEscrow: (orderId: string) => void;
  onReleaseWithRiderCode: (orderId: string, enteredCode: string) => Promise<boolean> | boolean;
  onSubmitProblemReport: (
    orderId: string,
    payload: {
      reason: ProblemReason;
      note: string;
      photoUrls: string[];
      videoFile?: File;
    }
  ) => Promise<void> | void;
  onVendorReplyProblem: (orderId: string, replyText: string) => Promise<void> | void;
}

export const OrdersEscrowView: React.FC<OrdersEscrowViewProps> = ({
  orders,
  vendors,
  loading = false,
  errorMessage = null,
  newSellerLimitNaira,
  currentUserVendorId,
  onAdvanceDeliveryStep,
  onConfirmAndReleaseEscrow,
  onReleaseWithRiderCode,
  onSubmitProblemReport,
  onVendorReplyProblem,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [riderCodeDrafts, setRiderCodeDrafts] = useState<Record<string, string>>({});
  const [riderCodeErrors, setRiderCodeErrors] = useState<Record<string, string>>({});
  const [openRiderBoxId, setOpenRiderBoxId] = useState<string | null>(null);

  // Problem report modal state
  const [problemOrderId, setProblemOrderId] = useState<string | null>(null);
  const [problemReason, setProblemReason] = useState<ProblemReason>('not_received');
  const [problemNote, setProblemNote] = useState('');
  const [problemPhotos, setProblemPhotos] = useState<string[]>([]);
  const [problemVideoFile, setProblemVideoFile] = useState<File | null>(null);
  const [problemVideoPreview, setProblemVideoPreview] = useState<string | null>(null);
  const [problemError, setProblemError] = useState<string | null>(null);
  const [problemBusy, setProblemBusy] = useState(false);

  // Vendor reply drafts
  const [replyOpenOrderId, setReplyOpenOrderId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusyOrderId, setReplyBusyOrderId] = useState<string | null>(null);

  // Local IndexedDB videos for problem reports
  const [localProblemVideos, setLocalProblemVideos] = useState<Record<string, string>>({});

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    const missing = orders.filter(
      (o) =>
        o.problemReport?.hasVideo &&
        !o.problemReport.videoUrl &&
        !localProblemVideos[o.id]
    );
    if (missing.length === 0) return;

    Promise.all(
      missing.map(async (o) => {
        const url = await loadClipVideoUrl(`problem-${o.id}`);
        return url ? ([o.id, url] as const) : null;
      })
    ).then((pairs) => {
      if (!active) return;
      const updates: Record<string, string> = {};
      pairs.forEach((p) => {
        if (p) updates[p[0]] = p[1];
      });
      if (Object.keys(updates).length > 0) {
        setLocalProblemVideos((prev) => ({ ...prev, ...updates }));
      }
    });
    return () => {
      active = false;
    };
  }, [orders, localProblemVideos]);

  useEffect(() => {
    return () => {
      if (problemVideoPreview) URL.revokeObjectURL(problemVideoPreview);
    };
  }, [problemVideoPreview]);

  const heldTotal = orders
    .filter((o) => o.escrowStatus === 'Held in Escrow' || o.escrowStatus === 'Dispute Review')
    .reduce((sum, o) => sum + o.totalPaidNaira, 0);

  const handleCopyCode = (orderId: string, code: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedOrderId(orderId);
    window.setTimeout(() => {
      setCopiedOrderId((prev) => (prev === orderId ? null : prev));
    }, 2000);
  };

  const handleRiderSubmit = async (orderId: string) => {
    const code = (riderCodeDrafts[orderId] || '').replace(/\D/g, '').slice(0, 6);
    if (code.length !== 6) {
      setRiderCodeErrors((prev) => ({
        ...prev,
        [orderId]: 'Enter all 6 numbers.',
      }));
      return;
    }
    const ok = await onReleaseWithRiderCode(orderId, code);
    if (!ok) {
      setRiderCodeErrors((prev) => ({
        ...prev,
        [orderId]: 'Wrong 6-digit code. Check with buyer.',
      }));
    } else {
      setRiderCodeErrors((prev) => ({ ...prev, [orderId]: '' }));
      setOpenRiderBoxId(null);
    }
  };

  const handleUploadProblemPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setProblemError(null);
    try {
      const compressed = await Promise.all(
        files.slice(0, Math.max(1, 3 - problemPhotos.length)).map((f) => compressImageFile(f, 640, 0.72))
      );
      setProblemPhotos((prev) => [...prev, ...compressed].slice(0, 3));
    } catch (err) {
      setProblemError(
        err instanceof Error ? err.message : 'Could not add photo. Use JPG or PNG.'
      );
    }
  };

  const handleUploadProblemVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProblemError(null);
    if (!file.type.startsWith('video/')) {
      setProblemError('Pick a video file (.mp4, .webm, or .mov).');
      return;
    }
    if (file.size > 35 * 1024 * 1024) {
      setProblemError('Video is too big (max 35MB).');
      return;
    }
    if (problemVideoPreview) URL.revokeObjectURL(problemVideoPreview);
    setProblemVideoFile(file);
    setProblemVideoPreview(URL.createObjectURL(file));
  };

  const handleSubmitProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!problemOrderId) return;
    if (!problemNote.trim()) {
      setProblemError('Write a short note about the problem.');
      return;
    }
    setProblemBusy(true);
    setProblemError(null);
    try {
      await onSubmitProblemReport(problemOrderId, {
        reason: problemReason,
        note: problemNote.trim(),
        photoUrls: problemPhotos,
        videoFile: problemVideoFile || undefined,
      });
      setProblemOrderId(null);
      setProblemNote('');
      setProblemPhotos([]);
      setProblemVideoFile(null);
      if (problemVideoPreview) URL.revokeObjectURL(problemVideoPreview);
      setProblemVideoPreview(null);
    } catch (err) {
      setProblemError(
        err instanceof Error ? err.message : 'Could not send problem report.'
      );
    } finally {
      setProblemBusy(false);
    }
  };

  const handleSendVendorReply = async (orderId: string) => {
    const text = (replyDrafts[orderId] || '').trim();
    if (!text) return;
    setReplyBusyOrderId(orderId);
    try {
      await onVendorReplyProblem(orderId, text);
      setReplyOpenOrderId(null);
      setReplyDrafts((prev) => ({ ...prev, [orderId]: '' }));
    } finally {
      setReplyBusyOrderId(null);
    }
  };

  return (
    <section className="space-y-6">
      {/* Header + Held Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E7E5E0] dark:border-[#2B2B27]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#F5F4F0]">
            My Orders &amp; Safe Delivery
          </h1>
          <p className="text-sm text-[#6B6860] dark:text-[#9C988E] mt-1">
            Money stays held until you confirm, the rider enters your 6-digit code, or 3 days pass.
          </p>
        </div>

        <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl px-4 py-3 flex items-center gap-3 self-start sm:self-auto">
          <Lock className="w-5 h-5 text-[#0D7A5F] dark:text-emerald-400 shrink-0" />
          <div>
            <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">Held Safely</p>
            <p className="font-mono-num text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
              {formatNaira(heldTotal)}
            </p>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-10 text-center text-sm text-[#6B6860] dark:text-[#9C988E]">
          Loading your orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-10 text-center space-y-2">
          <Package className="w-8 h-8 text-[#0D7A5F] mx-auto" />
          <p className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0]">
            No orders yet
          </p>
          <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
            Buy any item with Safe Bag to see your delivery steps and 6-digit code here.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const vendor = vendors.find((v) => v.id === order.vendorId);
            const isReleased = order.escrowStatus === 'Released to Vendor';
            const isDisputed = order.escrowStatus === 'Dispute Review';
            const isRefunded = order.escrowStatus === 'Refunded to Buyer';
            const isSplit = order.escrowStatus === 'Split Resolved';
            const isFinished = isReleased || isRefunded || isSplit;
            const vendorPayout = order.itemSubtotalNaira - order.platformCommissionNaira;
            const progressPct = isFinished ? 100 : ((order.stepIndex + 1) / 4) * 100;

            const autoReleaseRemainingMs =
              order.stepIndex === 3 &&
              order.deliveredAtMs &&
              order.escrowStatus === 'Held in Escrow'
                ? order.deliveredAtMs + AUTO_RELEASE_DURATION_MS - nowMs
                : null;

            const vendorReplyRemainingMs =
              isDisputed &&
              order.problemReport &&
              !order.problemReport.vendorReplyText
                ? order.problemReport.openedAtMs + VENDOR_REPLY_WINDOW_MS - nowMs
                : null;

            const problemVideoSrc =
              order.problemReport?.videoUrl || localProblemVideos[order.id];

            const isSellerViewing = Boolean(
              currentUserVendorId && currentUserVendorId === order.vendorId
            );

            return (
              <div
                key={order.id}
                className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5"
              >
                {/* Top Order Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EFECE6] dark:border-[#252521]">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#6B6860] dark:text-[#9C988E]">
                      <span className="font-mono-num font-bold text-[#141413] dark:text-[#F5F4F0]">
                        #{order.id}
                      </span>
                      <span>·</span>
                      <span className="font-medium text-[#141413] dark:text-[#F5F4F0]">
                        {vendor?.name || 'Sophia Seller'}
                      </span>
                      <VendorBadgePill
                        vendor={vendor}
                        newSellerLimitNaira={newSellerLimitNaira}
                        compact
                      />
                      <span>·</span>
                      <span>{order.createdAt}</span>
                    </div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
                      {order.itemsSummary}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-semibold shrink-0">
                    {isReleased ? (
                      <span className="inline-flex items-center gap-1.5 text-[#0D7A5F] dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        Delivered · Seller Paid
                      </span>
                    ) : isRefunded ? (
                      <span className="inline-flex items-center gap-1.5 text-[#0D7A5F] dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        Refunded to Buyer
                      </span>
                    ) : isSplit ? (
                      <span className="inline-flex items-center gap-1.5 text-[#0D7A5F] dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        Split Resolved
                      </span>
                    ) : isDisputed ? (
                      <span className="inline-flex items-center gap-1.5 text-[#B45309] dark:text-amber-400">
                        <AlertTriangle className="w-4 h-4" />
                        Money Held · Problem Open
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[#0D7A5F] dark:text-emerald-400">
                        <ShieldCheck className="w-4 h-4" />
                        Money Held Safely
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress Bar + Steps */}
                <div className="space-y-3">
                  <div className="w-full h-2.5 bg-[#F2F0EB] dark:bg-[#22221F] rounded-full overflow-hidden">
                    <motion.div
                      initial={false}
                      animate={{ width: `${progressPct}%` }}
                      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                      className={`h-full rounded-full ${
                        isDisputed
                          ? 'bg-[#D97706]'
                          : isRefunded
                          ? 'bg-sky-600'
                          : 'bg-[#0D7A5F]'
                      }`}
                    />
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                    {DELIVERY_STEPS.map((stepObj, idx) => {
                      const step = idx as DeliveryStepIndex;
                      const completed = order.stepIndex > step || isFinished;
                      const current = order.stepIndex === step && !isFinished;

                      return (
                        <div
                          key={stepObj.title}
                          className={`p-2.5 sm:p-3 rounded-xl border text-xs transition-colors ${
                            completed
                              ? 'border-[#0D7A5F]/40 dark:border-emerald-500/40 bg-[#0D7A5F]/8 dark:bg-emerald-500/12 text-[#0A5E49] dark:text-emerald-300'
                              : current
                              ? 'border-[#141413] dark:border-[#F5F4F0] bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]'
                              : 'border-[#EFECE6] dark:border-[#252521] bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#8E8B84] dark:text-[#78756E]'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1 font-mono-num">
                            <span className="font-semibold">Step {idx + 1}</span>
                            {completed && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                            )}
                          </div>
                          <p className="font-semibold leading-snug">{stepObj.title}</p>
                          <p className="text-[11px] opacity-80 mt-0.5">{stepObj.hint}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 6-Digit Delivery Code & 3-Day Auto-Release Banner when Delivered */}
                {order.stepIndex === 3 && order.escrowStatus === 'Held in Escrow' && (
                  <div className="p-4 rounded-2xl bg-[#0D7A5F]/8 dark:bg-emerald-500/10 border border-[#0D7A5F]/30 dark:border-emerald-500/30 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-[#0A5E49] dark:text-emerald-300 flex items-center gap-1.5">
                          <KeyRound className="w-4 h-4" />
                          <span>Your 6-digit delivery code</span>
                        </p>
                        <p className="text-xs text-[#4A4945] dark:text-[#D4D1C8]">
                          Share this code with the rider when you get your package, or tap Confirm received.
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#161614] border border-[#0D7A5F]/35 font-mono-num text-xl font-bold tracking-[0.22em] text-[#141413] dark:text-[#F5F4F0]">
                          {order.deliveryCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(order.id, order.deliveryCode)}
                          aria-label="Copy 6-digit code"
                          className="min-h-[42px] px-3 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedOrderId === order.id ? (
                            <Check className="w-3.5 h-3.5 text-[#0D7A5F]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedOrderId === order.id ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>

                    {autoReleaseRemainingMs !== null && (
                      <div className="pt-2 border-t border-[#0D7A5F]/15 flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#0A5E49] dark:text-emerald-300">
                          <Clock className="w-3.5 h-3.5" />
                          Auto-pays seller in{' '}
                          <strong className="font-mono-num">
                            {formatCountdown(autoReleaseRemainingMs)}
                          </strong>
                        </span>
                        <span className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">
                          3-day protection
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Open Problem Card (Money Held + Countdown Stopped + Vendor 48h Reply) */}
                {order.problemReport && (
                  <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/20 border border-amber-300/70 dark:border-amber-500/30 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#B45309] dark:text-amber-300 inline-flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4" />
                        Problem: {PROBLEM_REASON_LABELS[order.problemReport.reason]}
                      </span>
                      {isDisputed && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-500/15 text-[#B45309] dark:text-amber-300">
                          Money held · 3-day timer stopped
                        </span>
                      )}
                    </div>

                    <p className="text-xs sm:text-sm text-[#141413] dark:text-[#F5F4F0]">
                      <strong>Buyer note:</strong> &ldquo;{order.problemReport.note}&rdquo;
                    </p>

                    {(order.problemReport.photoUrls?.length || problemVideoSrc) && (
                      <div className="flex flex-wrap gap-2">
                        {order.problemReport.photoUrls?.map((url, idx) => (
                          <MediaFrame
                            key={`${url.slice(0, 18)}-${idx}`}
                            src={url}
                            alt={`Problem photo ${idx + 1}`}
                            className="w-16 h-16 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27]"
                          />
                        ))}
                        {problemVideoSrc && (
                          <video
                            src={problemVideoSrc}
                            controls
                            playsInline
                            className="w-40 h-24 rounded-xl bg-black object-cover"
                          />
                        )}
                      </div>
                    )}

                    {/* Vendor 48h Reply Section */}
                    {order.problemReport.vendorReplyText ? (
                      <div className="p-3 rounded-xl bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] text-xs space-y-1">
                        <p className="font-bold text-[#0D7A5F] dark:text-emerald-400">
                          Seller reply:
                        </p>
                        <p className="text-[#141413] dark:text-[#F5F4F0]">
                          &ldquo;{order.problemReport.vendorReplyText}&rdquo;
                        </p>
                      </div>
                    ) : isDisputed ? (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-[#B45309] dark:text-amber-300 font-medium inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5" />
                            {vendorReplyRemainingMs && vendorReplyRemainingMs > 0
                              ? `Seller can reply within ${formatCountdown(vendorReplyRemainingMs)}`
                              : '48h reply window ended'}
                          </span>
                          {(isSellerViewing || !currentUserVendorId) &&
                            (!vendorReplyRemainingMs || vendorReplyRemainingMs > 0) && (
                              <button
                                type="button"
                                onClick={() =>
                                  setReplyOpenOrderId((prev) =>
                                    prev === order.id ? null : order.id
                                  )
                                }
                                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <MessageSquareReply className="w-3.5 h-3.5" />
                                <span>Seller Reply</span>
                              </button>
                            )}
                        </div>

                        {replyOpenOrderId === order.id && (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={replyDrafts[order.id] || ''}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value,
                                }))
                              }
                              placeholder="Write seller response for admin review..."
                              maxLength={400}
                              className="flex-1 min-h-[42px] px-3 py-2 text-xs border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0]"
                            />
                            <button
                              type="button"
                              disabled={replyBusyOrderId === order.id}
                              onClick={() => void handleSendVendorReply(order.id)}
                              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0D7A5F] text-white text-xs font-semibold cursor-pointer disabled:opacity-60 shrink-0"
                            >
                              {replyBusyOrderId === order.id ? 'Sending...' : 'Send Reply'}
                            </button>
                          </div>
                        )}
                      </div>
                    ) : null}

                    {/* Admin Decision Summary if resolved */}
                    {order.adminDecision && (
                      <div className="p-3 rounded-xl bg-[#0D7A5F]/10 dark:bg-emerald-500/15 text-xs text-[#0A5E49] dark:text-emerald-300 space-y-0.5">
                        <p className="font-bold">
                          Admin result:{' '}
                          {order.adminDecision === 'refund_buyer'
                            ? 'Refunded buyer'
                            : order.adminDecision === 'pay_vendor'
                            ? 'Paid vendor'
                            : `Split (${formatNaira(order.payoutSplitBuyerNaira || 0)} buyer / ${formatNaira(order.payoutSplitVendorNaira || 0)} seller)`}
                        </p>
                        {order.adminNote && <p>{order.adminNote}</p>}
                      </div>
                    )}
                  </div>
                )}

                {/* Courier & Fee Breakdown */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#EFECE6] dark:border-[#252521] rounded-xl p-4">
                  <div className="lg:col-span-7 space-y-1.5 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-[#141413] dark:text-[#F5F4F0] text-sm">
                      {order.deliveryPartner === 'GIG Logistics' ? (
                        <Truck className="w-4 h-4 text-[#0D7A5F] dark:text-emerald-400" />
                      ) : (
                        <Bike className="w-4 h-4 text-[#0D7A5F] dark:text-emerald-400" />
                      )}
                      <span>
                        {order.deliveryPartner} · {order.trackingCode}
                      </span>
                    </div>
                    <p className="text-[#4A4945] dark:text-[#D4D1C8] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#6B6860] dark:text-[#9C988E] shrink-0" />
                      {order.routeLabel}
                    </p>
                    <p className="text-[#6B6860] dark:text-[#9C988E]">
                      Rider: <strong className="text-[#141413] dark:text-[#F5F4F0]">{order.riderName}</strong> ({order.riderPlate}) · {order.etaLabel}
                    </p>
                  </div>

                  <div className="lg:col-span-5 grid grid-cols-3 gap-2 text-xs border-t lg:border-t-0 lg:border-l border-[#E7E5E0] dark:border-[#2B2B27] pt-3 lg:pt-0 lg:pl-4">
                    <div>
                      <p className="text-[#6B6860] dark:text-[#9C988E]">You Paid</p>
                      <p className="font-mono-num font-bold text-[#141413] dark:text-[#F5F4F0] text-sm">
                        {formatNaira(order.totalPaidNaira)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#6B6860] dark:text-[#9C988E]">Sophia Fee</p>
                      <p className="font-mono-num font-semibold text-[#4A4945] dark:text-[#D4D1C8] text-sm">
                        {formatNaira(order.platformCommissionNaira)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#6B6860] dark:text-[#9C988E]">Seller Gets</p>
                      <p className="font-mono-num font-bold text-[#0D7A5F] dark:text-emerald-400 text-sm">
                        {formatNaira(vendorPayout)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Actions while Held in Escrow */}
                {order.escrowStatus === 'Held in Escrow' && (
                  <div className="space-y-3 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {order.stepIndex < 3 && (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            onClick={() => onAdvanceDeliveryStep(order.id)}
                            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#141413] dark:border-[#3A3A34] bg-white dark:bg-[#22221F] hover:bg-[#F2F0EB] dark:hover:bg-[#2C2C27] text-[#141413] dark:text-[#F5F4F0] text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Move Rider Forward
                          </motion.button>
                        )}

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => onConfirmAndReleaseEscrow(order.id)}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <PackageCheck className="w-4 h-4" />
                          <span>Confirm received</span>
                        </motion.button>

                        {order.stepIndex === 3 && (
                          <button
                            type="button"
                            onClick={() =>
                              setOpenRiderBoxId((prev) =>
                                prev === order.id ? null : order.id
                              )
                            }
                            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-[#0D7A5F]" />
                            <span>Rider: Enter code</span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setProblemOrderId(order.id);
                          setProblemReason('not_received');
                          setProblemNote('');
                          setProblemPhotos([]);
                          setProblemVideoFile(null);
                          setProblemError(null);
                        }}
                        className="min-h-[44px] px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/12 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-semibold cursor-pointer"
                      >
                        Report a problem
                      </button>
                    </div>

                    {openRiderBoxId === order.id && order.stepIndex === 3 && (
                      <div className="p-3.5 rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#E7E5E0] dark:border-[#2B2B27] space-y-2">
                        <p className="text-xs font-semibold text-[#141413] dark:text-[#F5F4F0]">
                          Rider code check: Enter buyer&apos;s 6-digit code to pay seller
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={riderCodeDrafts[order.id] || ''}
                            onChange={(e) => {
                              setRiderCodeDrafts((prev) => ({
                                ...prev,
                                [order.id]: e.target.value.replace(/\D/g, '').slice(0, 6),
                              }));
                              setRiderCodeErrors((prev) => ({ ...prev, [order.id]: '' }));
                            }}
                            placeholder="6-digit code"
                            className="w-40 min-h-[42px] px-3 py-2 text-sm font-mono-num tracking-widest border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0]"
                          />
                          <button
                            type="button"
                            onClick={() => void handleRiderSubmit(order.id)}
                            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413] text-xs font-semibold cursor-pointer"
                          >
                            Verify &amp; Release
                          </button>
                        </div>
                        {riderCodeErrors[order.id] && (
                          <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                            {riderCodeErrors[order.id]}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {isReleased && !order.adminDecision && (
                  <p className="text-xs text-[#0D7A5F] dark:text-emerald-400 font-medium">
                    Done! {formatNaira(vendorPayout)} sent to {vendor?.name || 'seller'}.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Report a Problem Modal */}
      {problemOrderId && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Report a problem"
        >
          <div className="bg-white dark:bg-[#161614] w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#E7E5E0] dark:border-[#2B2B27] max-h-[90vh] flex flex-col overflow-hidden">
            <div className="sm:hidden w-10 h-1.5 bg-[#D5D2CA] dark:bg-[#3A3A34] rounded-full mx-auto mt-3" />
            <div className="px-5 py-4 border-b border-[#EFECE6] dark:border-[#252521] flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
                  Report a problem
                </h2>
                <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                  Money is held and the 3-day timer stops right away.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProblemOrderId(null)}
                aria-label="Close problem form"
                className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitProblem} className="p-5 overflow-y-auto space-y-4">
              {problemError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 font-medium">
                  {problemError}
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8]">
                  What went wrong?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(PROBLEM_REASON_LABELS) as ProblemReason[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setProblemReason(key)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold text-left transition-colors cursor-pointer ${
                        problemReason === key
                          ? 'border-[#0D7A5F] bg-[#0D7A5F]/10 text-[#0D7A5F] dark:text-emerald-300'
                          : 'border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]'
                      }`}
                    >
                      {PROBLEM_REASON_LABELS[key]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                  Short note
                </label>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={problemNote}
                  onChange={(e) => setProblemNote(e.target.value)}
                  placeholder="Tell us what happened..."
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="min-h-[44px] px-3 py-2 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-[#0D7A5F]" />
                  <span>Add Photos ({problemPhotos.length}/3)</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleUploadProblemPhotos}
                    className="sr-only"
                  />
                </label>

                <label className="min-h-[44px] px-3 py-2 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <Film className="w-4 h-4 text-[#D97706]" />
                  <span>{problemVideoFile ? 'Change Video' : 'Add Video'}</span>
                  <input
                    type="file"
                    accept="video/*"
                    onChange={handleUploadProblemVideo}
                    className="sr-only"
                  />
                </label>
              </div>

              {(problemPhotos.length > 0 || problemVideoPreview) && (
                <div className="flex flex-wrap gap-2">
                  {problemPhotos.map((p, idx) => (
                    <div key={`${p.slice(0, 18)}-${idx}`} className="relative">
                      <img
                        src={p}
                        alt={`Proof ${idx + 1}`}
                        className="w-14 h-14 rounded-lg object-cover border border-[#E7E5E0]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setProblemPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {problemVideoPreview && (
                    <video
                      src={problemVideoPreview}
                      controls
                      muted
                      playsInline
                      className="w-28 h-16 rounded-lg bg-black object-cover"
                    />
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={problemBusy}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {problemBusy ? 'Sending report...' : 'Send report & hold money'}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};

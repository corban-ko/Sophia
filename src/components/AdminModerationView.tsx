import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Phone,
  Scale,
  Shield,
  Sliders,
  XCircle,
} from 'lucide-react';
import { formatNaira } from '../data/mockSophiaData';
import {
  AdminDisputeDecision,
  EscrowOrder,
  Vendor,
  VendorVerificationRequest,
} from '../types/sophia';
import { loadClipVideoUrl } from '../utils/mediaStorage';
import { MediaFrame } from './MediaFrame';
import { PROBLEM_REASON_LABELS } from './OrdersEscrowView';
import { VendorBadgePill } from './VendorBadgePill';

interface AdminModerationViewProps {
  isAdminUser: boolean;
  isSignedIn: boolean;
  orders: EscrowOrder[];
  vendors: Vendor[];
  verificationRequests: VendorVerificationRequest[];
  newSellerLimitNaira: number;
  loading?: boolean;
  errorMessage?: string | null;
  onResolveDispute: (
    orderId: string,
    decision: AdminDisputeDecision,
    buyerSharePct: number,
    adminNote: string
  ) => Promise<void> | void;
  onReviewVerification: (
    vendorId: string,
    decision: 'verified' | 'rejected',
    adminNote: string
  ) => Promise<void> | void;
  onUpdateNewSellerLimit: (limitNaira: number) => Promise<void> | void;
}

export const AdminModerationView: React.FC<AdminModerationViewProps> = ({
  isAdminUser,
  isSignedIn,
  orders,
  vendors,
  verificationRequests,
  newSellerLimitNaira,
  loading = false,
  errorMessage = null,
  onResolveDispute,
  onReviewVerification,
  onUpdateNewSellerLimit,
}) => {
  const [subTab, setSubTab] = useState<'problems' | 'verify' | 'limits'>('problems');
  const [splitPctByOrder, setSplitPctByOrder] = useState<Record<string, number>>({});
  const [adminNotesByOrder, setAdminNotesByOrder] = useState<Record<string, string>>({});
  const [splitOpenOrderId, setSplitOpenOrderId] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [limitInput, setLimitInput] = useState(String(newSellerLimitNaira));
  const [verifyNotes, setVerifyNotes] = useState<Record<string, string>>({});
  const [localVideos, setLocalVideos] = useState<Record<string, string>>({});

  useEffect(() => {
    setLimitInput(String(newSellerLimitNaira));
  }, [newSellerLimitNaira]);

  const problemOrders = orders.filter(
    (o) => Boolean(o.problemReport) || o.escrowStatus === 'Dispute Review'
  );
  const openProblemCount = problemOrders.filter(
    (o) => o.escrowStatus === 'Dispute Review'
  ).length;
  const pendingVerificationsCount = verificationRequests.filter(
    (v) => v.status === 'pending'
  ).length;

  useEffect(() => {
    let active = true;
    const missing = problemOrders.filter(
      (o) =>
        o.problemReport?.hasVideo && !o.problemReport.videoUrl && !localVideos[o.id]
    );
    if (missing.length === 0) return;

    Promise.all(
      missing.map(async (o) => {
        const url = await loadClipVideoUrl(`problem-${o.id}`);
        return url ? ([o.id, url] as const) : null;
      })
    ).then((pairs) => {
      if (!active) return;
      const map: Record<string, string> = {};
      pairs.forEach((p) => {
        if (p) map[p[0]] = p[1];
      });
      if (Object.keys(map).length > 0) {
        setLocalVideos((prev) => ({ ...prev, ...map }));
      }
    });

    return () => {
      active = false;
    };
  }, [problemOrders, localVideos]);

  const handleDecision = async (
    orderId: string,
    decision: AdminDisputeDecision,
    buyerPct: number
  ) => {
    setBusyKey(`${orderId}-${decision}`);
    try {
      await onResolveDispute(
        orderId,
        decision,
        buyerPct,
        adminNotesByOrder[orderId] || ''
      );
      setSplitOpenOrderId(null);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(limitInput.replace(/\D/g, ''));
    if (!parsed || parsed < 1000) return;
    setBusyKey('save-limit');
    try {
      await onUpdateNewSellerLimit(parsed);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <section className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E7E5E0] dark:border-[#2B2B27]">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7A5F] dark:text-emerald-400 mb-1">
            <Shield className="w-4 h-4" />
            <span>Sophia Admin</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#F5F4F0]">
            Problems, IDs &amp; Limits
          </h1>
          <p className="text-sm text-[#6B6860] dark:text-[#9C988E] mt-1">
            Read both sides, approve seller IDs, and set order limits for new sellers.
          </p>
        </div>

        <div className="inline-flex p-1 bg-[#F2F0EB] dark:bg-[#22221F] rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] self-start sm:self-auto overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setSubTab('problems')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
              subTab === 'problems'
                ? 'bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0] shadow-xs'
                : 'text-[#6B6860] dark:text-[#9C988E]'
            }`}
          >
            Problems ({openProblemCount})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('verify')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
              subTab === 'verify'
                ? 'bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0] shadow-xs'
                : 'text-[#6B6860] dark:text-[#9C988E]'
            }`}
          >
            Verify IDs ({pendingVerificationsCount})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('limits')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
              subTab === 'limits'
                ? 'bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0] shadow-xs'
                : 'text-[#6B6860] dark:text-[#9C988E]'
            }`}
          >
            Seller Limit
          </button>
        </div>
      </div>

      {!isAdminUser && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-500/30 text-xs text-[#B45309] dark:text-amber-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            {isSignedIn
              ? 'Preview mode: cloud admin actions are locked to the owner account.'
              : 'Preview mode: sign in with the admin account to save changes to cloud.'}
          </span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-10 text-center text-sm text-[#6B6860] dark:text-[#9C988E]">
          Loading admin queue...
        </div>
      ) : null}

      {/* TAB 1: PROBLEM ORDERS */}
      {!loading && subTab === 'problems' && (
        <div className="space-y-4">
          {problemOrders.length === 0 ? (
            <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-10 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-[#0D7A5F] mx-auto" />
              <p className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0]">
                No open problems
              </p>
              <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                All buyer orders are running smoothly.
              </p>
            </div>
          ) : (
            problemOrders.map((order) => {
              const vendor = vendors.find((v) => v.id === order.vendorId);
              const splitBuyerPct = splitPctByOrder[order.id] ?? 50;
              const buyerShare = Math.round((order.totalPaidNaira * splitBuyerPct) / 100);
              const vendorShare = Math.max(0, order.totalPaidNaira - buyerShare);
              const isOpen = order.escrowStatus === 'Dispute Review';
              const videoSrc =
                order.problemReport?.videoUrl || localVideos[order.id];

              return (
                <div
                  key={order.id}
                  className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFECE6] dark:border-[#252521]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B6860] dark:text-[#9C988E]">
                        <span className="font-mono-num font-bold text-[#141413] dark:text-[#F5F4F0]">
                          #{order.id}
                        </span>
                        <span>·</span>
                        <span>{order.buyerName}</span>
                        <span>vs</span>
                        <span className="font-semibold text-[#141413] dark:text-[#F5F4F0]">
                          {vendor?.name || 'Seller'}
                        </span>
                        <VendorBadgePill
                          vendor={vendor}
                          newSellerLimitNaira={newSellerLimitNaira}
                          compact
                        />
                      </div>
                      <h2 className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0] mt-0.5">
                        {order.itemsSummary} · {formatNaira(order.totalPaidNaira)}
                      </h2>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                        isOpen
                          ? 'bg-amber-500/15 text-[#B45309] dark:text-amber-300'
                          : 'bg-[#0D7A5F]/15 text-[#0D7A5F] dark:text-emerald-300'
                      }`}
                    >
                      {order.escrowStatus}
                    </span>
                  </div>

                  {/* Both Sides */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Buyer Side */}
                    <div className="p-4 rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#EFECE6] dark:border-[#252521] space-y-2.5">
                      <p className="text-xs font-bold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Buyer side:{' '}
                        {order.problemReport
                          ? PROBLEM_REASON_LABELS[order.problemReport.reason]
                          : 'Reported issue'}
                      </p>
                      <p className="text-xs sm:text-sm text-[#141413] dark:text-[#F5F4F0]">
                        {order.problemReport?.note || 'No note provided.'}
                      </p>
                      {(order.problemReport?.photoUrls?.length || videoSrc) && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {order.problemReport?.photoUrls?.map((url, idx) => (
                            <MediaFrame
                              key={`${url.slice(0, 18)}-${idx}`}
                              src={url}
                              alt={`Buyer proof ${idx + 1}`}
                              className="w-16 h-16 rounded-lg border border-[#E7E5E0]"
                            />
                          ))}
                          {videoSrc && (
                            <video
                              src={videoSrc}
                              controls
                              playsInline
                              className="w-36 h-20 rounded-lg bg-black object-cover"
                            />
                          )}
                        </div>
                      )}
                    </div>

                    {/* Vendor Side */}
                    <div className="p-4 rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#EFECE6] dark:border-[#252521] space-y-2">
                      <p className="text-xs font-bold text-[#0D7A5F] dark:text-emerald-400">
                        Seller side ({vendor?.name || 'Seller'})
                      </p>
                      {order.problemReport?.vendorReplyText ? (
                        <p className="text-xs sm:text-sm text-[#141413] dark:text-[#F5F4F0]">
                          &ldquo;{order.problemReport.vendorReplyText}&rdquo;
                        </p>
                      ) : (
                        <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                          Seller has not replied yet (48h reply window).
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Admin Choice */}
                  {isOpen ? (
                    <div className="space-y-3 pt-1">
                      <input
                        type="text"
                        value={adminNotesByOrder[order.id] || ''}
                        onChange={(e) =>
                          setAdminNotesByOrder((prev) => ({
                            ...prev,
                            [order.id]: e.target.value,
                          }))
                        }
                        placeholder="Optional short note for both..."
                        maxLength={300}
                        className="w-full min-h-[40px] px-3.5 py-2 text-xs border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                      />

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            void handleDecision(order.id, 'refund_buyer', 100)
                          }
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                        >
                          Refund buyer ({formatNaira(order.totalPaidNaira)})
                        </button>

                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            void handleDecision(order.id, 'pay_vendor', 0)
                          }
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                        >
                          Pay vendor ({formatNaira(order.itemSubtotalNaira - order.platformCommissionNaira)})
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setSplitOpenOrderId((prev) =>
                              prev === order.id ? null : order.id
                            )
                          }
                          className="min-h-[44px] px-4 py-2 rounded-xl border border-[#141413] dark:border-[#F5F4F0] text-[#141413] dark:text-[#F5F4F0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Scale className="w-3.5 h-3.5" />
                          <span>Split</span>
                        </button>
                      </div>

                      {splitOpenOrderId === order.id && (
                        <div className="p-4 rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#E7E5E0] dark:border-[#2B2B27] space-y-3">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span>Buyer: {splitBuyerPct}% ({formatNaira(buyerShare)})</span>
                            <span>Seller: {100 - splitBuyerPct}% ({formatNaira(vendorShare)})</span>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={90}
                            step={10}
                            value={splitBuyerPct}
                            onChange={(e) =>
                              setSplitPctByOrder((prev) => ({
                                ...prev,
                                [order.id]: Number(e.target.value),
                              }))
                            }
                            className="w-full h-3 accent-[#0D7A5F] cursor-pointer"
                          />
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() =>
                              void handleDecision(order.id, 'split', splitBuyerPct)
                            }
                            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413] text-xs font-semibold cursor-pointer"
                          >
                            Confirm Split ({splitBuyerPct}/{100 - splitBuyerPct})
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs font-semibold text-[#0D7A5F] dark:text-emerald-400">
                      Resolved: {order.escrowStatus}
                      {order.adminNote ? ` — ${order.adminNote}` : ''}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: VERIFY SELLERS */}
      {!loading && subTab === 'verify' && (
        <div className="space-y-4">
          {verificationRequests.length === 0 ? (
            <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-10 text-center space-y-2">
              <BadgeCheck className="w-8 h-8 text-[#0D7A5F] mx-auto" />
              <p className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0]">
                No ID checks waiting
              </p>
              <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                Seller ID submissions will show up here for approval.
              </p>
            </div>
          ) : (
            verificationRequests.map((req) => (
              <div
                key={req.vendorId}
                className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0]">
                      {req.vendorName}
                    </h2>
                    <p className="text-xs text-[#6B6860] dark:text-[#9C988E] inline-flex items-center gap-2 mt-0.5">
                      <span className="inline-flex items-center gap-1 text-[#0D7A5F] dark:text-emerald-400 font-medium">
                        <Phone className="w-3 h-3" />
                        {req.phoneNumber} (Confirmed)
                      </span>
                      <span>·</span>
                      <span>{req.idType}</span>
                      <span>·</span>
                      <span>{req.submittedAtLabel}</span>
                    </p>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                      req.status === 'verified'
                        ? 'bg-[#0D7A5F]/15 text-[#0D7A5F] dark:text-emerald-300'
                        : req.status === 'rejected'
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                        : 'bg-amber-500/15 text-[#B45309] dark:text-amber-300'
                    }`}
                  >
                    {req.status === 'verified'
                      ? 'Verified'
                      : req.status === 'rejected'
                      ? 'Rejected'
                      : 'Pending Review'}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  <MediaFrame
                    src={req.idCardUrl}
                    alt={`${req.vendorName} ${req.idType}`}
                    className="w-full sm:w-52 h-36 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] shrink-0"
                  />

                  <div className="flex-1 w-full space-y-3">
                    {req.status === 'pending' ? (
                      <>
                        <input
                          type="text"
                          value={verifyNotes[req.vendorId] || ''}
                          onChange={(e) =>
                            setVerifyNotes((prev) => ({
                              ...prev,
                              [req.vendorId]: e.target.value,
                            }))
                          }
                          placeholder="Optional note (e.g. Clear NIN slip)"
                          className="w-full min-h-[40px] px-3 py-2 text-xs border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={async () => {
                              setBusyKey(`verify-${req.vendorId}`);
                              try {
                                await onReviewVerification(
                                  req.vendorId,
                                  'verified',
                                  verifyNotes[req.vendorId] || 'ID approved'
                                );
                              } finally {
                                setBusyKey(null);
                              }
                            }}
                            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <BadgeCheck className="w-4 h-4" />
                            <span>Approve Verified</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={async () => {
                              setBusyKey(`reject-${req.vendorId}`);
                              try {
                                await onReviewVerification(
                                  req.vendorId,
                                  'rejected',
                                  verifyNotes[req.vendorId] || 'ID photo unclear'
                                );
                              } finally {
                                setBusyKey(null);
                              }
                            }}
                            className="min-h-[44px] px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                        {req.adminNote || 'Reviewed'} {req.reviewedAtLabel ? `· ${req.reviewedAtLabel}` : ''}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: NEW SELLER ORDER LIMIT */}
      {!loading && subTab === 'limits' && (
        <form
          onSubmit={handleSaveLimit}
          className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-6 space-y-4 max-w-lg"
        >
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-[#D97706]" />
            <h2 className="font-display text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
              New Seller Order Limit
            </h2>
          </div>

          <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
            Sellers who are not Verified or Trusted get a &ldquo;New seller&rdquo; label and cannot accept orders above this amount.
          </p>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
              Max order value (₦)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value.replace(/\D/g, ''))}
              className="w-full min-h-[44px] px-3.5 py-2 text-base font-mono-num font-bold border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
              required
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {[25000, 50000, 100000, 200000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setLimitInput(String(preset))}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] text-xs font-mono-num font-semibold text-[#141413] dark:text-[#F5F4F0] cursor-pointer"
              >
                {formatNaira(preset)}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={busyKey === 'save-limit'}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {busyKey === 'save-limit' ? 'Saving...' : 'Save Limit'}
          </button>
        </form>
      )}
    </section>
  );
};

import React, { useState } from 'react';
import {
  Check,
  Clock,
  Layers,
  ShieldCheck,
  ShoppingBag,
  Tag,
  X,
} from 'lucide-react';
import { formatNaira } from '../data/mockSophiaData';
import { HaggleOffer, ProductClip, Vendor } from '../types/sophia';
import { MediaFrame } from './MediaFrame';
import { VendorBadgePill } from './VendorBadgePill';

interface HaggleBoardViewProps {
  haggles: HaggleOffer[];
  vendors: Vendor[];
  clips: ProductClip[];
  newSellerLimitNaira?: number;
  onVendorRespond: (
    haggleId: string,
    action: 'accept' | 'decline' | 'counter',
    counterNaira?: number
  ) => void;
  onBuyerRespondCounter: (haggleId: string, accept: boolean) => void;
  onCheckoutAcceptedHaggle: (haggle: HaggleOffer) => void;
  onCreateOffer: (clip: ProductClip, offerNaira: number, note: string) => void;
}

export const HaggleBoardView: React.FC<HaggleBoardViewProps> = ({
  haggles,
  vendors,
  clips,
  newSellerLimitNaira,
  onVendorRespond,
  onBuyerRespondCounter,
  onCheckoutAcceptedHaggle,
  onCreateOffer,
}) => {
  const [roleView, setRoleView] = useState<'buyer' | 'vendor'>('buyer');
  const [counterDrafts, setCounterDrafts] = useState<Record<string, string>>({});
  const [newClipId, setNewClipId] = useState(clips[0]?.id || '');
  const [newOfferAmount, setNewOfferAmount] = useState('');
  const [newOfferNote, setNewOfferNote] = useState('');

  const selectedClip = clips.find((c) => c.id === newClipId) || clips[0];

  const handleSubmitQuickOffer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClip) return;
    const amount = Number(newOfferAmount.replace(/[^0-9]/g, ''));
    if (!amount || amount <= 0) return;
    onCreateOffer(
      selectedClip,
      amount,
      newOfferNote.trim() || 'Escrow ready for immediate payment upon acceptance.'
    );
    setNewOfferAmount('');
    setNewOfferNote('');
  };

  return (
    <section className="space-y-6">
      {/* Header & Buyer/Vendor Perspective Switch */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E7E5E0] dark:border-[#2B2B27]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#F5F4F0]">
            Structured Haggling &amp; Bundles
          </h1>
          <p className="text-sm text-[#6B6860] dark:text-[#9C988E] mt-1">
            Formal, time-limited offers on single items or multi-item bundles — zero messy DMs.
          </p>
        </div>

        {/* Workspace Perspective Segmented Control */}
        <div className="inline-flex p-1 bg-[#F2F0EB] dark:bg-[#22221F] rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setRoleView('buyer')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              roleView === 'buyer'
                ? 'bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0] shadow-sm'
                : 'text-[#6B6860] dark:text-[#9C988E] hover:text-[#141413] dark:hover:text-[#F5F4F0]'
            }`}
          >
            Buyer Offers
          </button>
          <button
            type="button"
            onClick={() => setRoleView('vendor')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              roleView === 'vendor'
                ? 'bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0] shadow-sm'
                : 'text-[#6B6860] dark:text-[#9C988E] hover:text-[#141413] dark:hover:text-[#F5F4F0]'
            }`}
          >
            Vendor 1-Tap Inbox
          </button>
        </div>
      </div>

      {/* Quick Formal Offer Builder (Buyer Mode) */}
      {roleView === 'buyer' && selectedClip && (
        <form
          onSubmit={handleSubmitQuickOffer}
          className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end"
        >
          <div className="md:col-span-4 space-y-1">
            <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
              Select Product to Haggle
            </label>
            <select
              value={newClipId}
              onChange={(e) => setNewClipId(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
            >
              {clips.map((clip) => (
                <option key={clip.id} value={clip.id}>
                  {clip.title.slice(0, 34)} ({formatNaira(clip.priceNaira)})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 space-y-1">
            <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
              Your Offer (Floor {formatNaira(selectedClip.haggleFloorNaira)})
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={newOfferAmount}
              onChange={(e) => setNewOfferAmount(e.target.value)}
              placeholder={`e.g. ${selectedClip.haggleFloorNaira + 1000}`}
              className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono-num border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0] placeholder:text-[#8E8B84] dark:placeholder:text-[#78756C] focus:outline-none focus:border-[#0D7A5F]"
              required
            />
          </div>

          <div className="md:col-span-3 space-y-1">
            <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
              Delivery / Deal Note
            </label>
            <input
              type="text"
              value={newOfferNote}
              onChange={(e) => setNewOfferNote(e.target.value)}
              placeholder="e.g. Lekki pickup or Gokada today"
              className="w-full min-h-[42px] px-3.5 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0] placeholder:text-[#8E8B84] dark:placeholder:text-[#78756C] focus:outline-none focus:border-[#0D7A5F]"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#141413] dark:bg-[#F5F4F0] hover:bg-[#2B2B29] dark:hover:bg-[#E2E0D8] text-white dark:text-[#141413] text-xs font-semibold transition-colors cursor-pointer"
            >
              Send 24h Offer
            </button>
          </div>
        </form>
      )}

      {/* Structured Offer Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {haggles.map((haggle) => {
          const vendor = vendors.find((v) => v.id === haggle.vendorId);
          const discountPct = Math.round(
            ((haggle.listTotalNaira - (haggle.counterNaira ?? haggle.offerNaira)) /
              haggle.listTotalNaira) *
              100
          );
          const draftCounter =
            counterDrafts[haggle.id] ??
            String(Math.round((haggle.listTotalNaira + haggle.offerNaira) / 2));

          return (
            <div
              key={haggle.id}
              className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3.5">
                {/* Card Top Metadata (Zero-Pill Clean Text) */}
                <div className="flex items-center justify-between gap-2 text-xs pb-3 border-b border-[#EFECE6] dark:border-[#252521]">
                  <span className="font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center flex-wrap gap-1.5">
                    {haggle.isBundle ? (
                      <Layers className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400" />
                    ) : (
                      <Tag className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                    )}
                    {haggle.isBundle ? `Bundle Deal (${haggle.items.length} items)` : 'Single Item Offer'}
                    <span className="text-[#8E8B84] dark:text-[#78756C]">·</span>
                    <span className="text-[#6B6860] dark:text-[#9C988E]">{vendor?.name}</span>
                    <VendorBadgePill
                      vendor={vendor}
                      newSellerLimitNaira={newSellerLimitNaira}
                      compact
                    />
                  </span>

                  <span
                    className={`font-semibold inline-flex items-center gap-1 ${
                      haggle.status === 'Accepted'
                        ? 'text-[#0D7A5F] dark:text-emerald-400'
                        : haggle.status === 'Countered'
                        ? 'text-[#D97706] dark:text-amber-400'
                        : haggle.status === 'Declined'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-[#4A4945] dark:text-[#D4D1C8]'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    {haggle.status} · {haggle.expiresInHours}h left
                  </span>
                </div>

                {/* Items in Offer */}
                <div className="space-y-2">
                  {haggle.items.map((item, idx) => (
                    <div key={`${haggle.id}-${idx}`} className="flex items-center gap-3">
                      <MediaFrame
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-12 h-12 rounded-xl shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#141413] dark:text-[#F5F4F0] truncate">
                          {item.title}
                        </p>
                        <p className="text-xs text-[#6B6860] dark:text-[#9C988E] font-mono-num">
                          List price: {formatNaira(item.listPriceNaira)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Offer Pricing Comparison */}
                <div className="grid grid-cols-3 gap-3 bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#EFECE6] dark:border-[#252521] rounded-xl p-3.5">
                  <div>
                    <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">List Total</p>
                    <p className="font-mono-num text-sm font-semibold text-[#6B6860] dark:text-[#9C988E] line-through">
                      {formatNaira(haggle.listTotalNaira)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">Buyer Offer</p>
                    <p className="font-mono-num text-base font-bold text-[#141413] dark:text-[#F5F4F0]">
                      {formatNaira(haggle.offerNaira)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">
                      {haggle.counterNaira ? 'Vendor Counter' : 'Savings'}
                    </p>
                    <p className="font-mono-num text-base font-bold text-[#0D7A5F] dark:text-emerald-400">
                      {haggle.counterNaira
                        ? formatNaira(haggle.counterNaira)
                        : `${discountPct}% off`}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-[#4A4945] dark:text-[#D4D1C8]">
                  <span className="font-semibold text-[#141413] dark:text-[#F5F4F0]">{haggle.buyerName}:</span>{' '}
                  &ldquo;{haggle.note}&rdquo;
                </p>
              </div>

              {/* Action Controls by Perspective */}
              <div className="pt-3 border-t border-[#EFECE6] dark:border-[#252521]">
                {roleView === 'buyer' ? (
                  <>
                    {haggle.status === 'Accepted' && (
                      <button
                        type="button"
                        onClick={() => onCheckoutAcceptedHaggle(haggle)}
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>
                          Pay Agreed {formatNaira(haggle.counterNaira ?? haggle.offerNaira)} into Escrow
                        </span>
                      </button>
                    )}

                    {haggle.status === 'Countered' && haggle.counterNaira && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => onBuyerRespondCounter(haggle.id, true)}
                          className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          <span>Accept Counter {formatNaira(haggle.counterNaira)}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onBuyerRespondCounter(haggle.id, false)}
                          className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] text-[#141413] dark:text-[#F5F4F0] text-xs font-semibold cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    )}

                    {haggle.status === 'Pending Vendor' && (
                      <p className="text-xs text-[#6B6860] dark:text-[#9C988E] flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400" />
                        Waiting for {vendor?.name} — switch to &ldquo;Vendor 1-Tap Inbox&rdquo; above to test seller response.
                      </p>
                    )}

                    {haggle.status === 'Declined' && (
                      <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                        Offer declined — submit a higher price above to reopen negotiation.
                      </p>
                    )}
                  </>
                ) : (
                  /* Vendor 1-Tap Response Controls */
                  <>
                    {haggle.status === 'Pending Vendor' || haggle.status === 'Countered' ? (
                      <div className="space-y-2.5">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => onVendorRespond(haggle.id, 'accept')}
                            className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                            <span>Accept {formatNaira(haggle.offerNaira)}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onVendorRespond(haggle.id, 'decline')}
                            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                            <span>Decline</span>
                          </button>
                        </div>

                        <div className="flex gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={draftCounter}
                            onChange={(e) =>
                              setCounterDrafts((prev) => ({
                                ...prev,
                                [haggle.id]: e.target.value,
                              }))
                            }
                            aria-label="Counter offer amount in Naira"
                            className="flex-1 min-h-[42px] px-3 py-2 text-xs font-mono-num border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const val = Number(draftCounter.replace(/[^0-9]/g, ''));
                              if (val > 0) onVendorRespond(haggle.id, 'counter', val);
                            }}
                            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#141413] dark:bg-[#F5F4F0] hover:bg-[#2B2B29] dark:hover:bg-[#E2E0D8] text-white dark:text-[#141413] text-xs font-semibold cursor-pointer shrink-0"
                          >
                            1-Tap Counter
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-xs text-[#6B6860] dark:text-[#9C988E]">
                        <span>Resolution complete: {haggle.status}</span>
                        {haggle.status === 'Accepted' && (
                          <span className="text-[#0D7A5F] dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                            <ShoppingBag className="w-3.5 h-3.5" />
                            Awaiting buyer escrow deposit
                          </span>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

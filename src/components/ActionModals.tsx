import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Copy,
  Layers,
  Lock,
  Share2,
  ShieldCheck,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { formatNaira } from '../data/mockSophiaData';
import { CartItem, ProductClip, Vendor } from '../types/sophia';
import { MediaFrame } from './MediaFrame';
import { getVendorTrustState, VendorBadgePill } from './VendorBadgePill';

/* 1. ESCROW BAG & CHECKOUT DRAWER */
interface EscrowCartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  vendors: Vendor[];
  newSellerLimitNaira: number;
  onClose: () => void;
  onRemoveItem: (clipId: string) => void;
  onConfirmEscrowPayment: (params: {
    buyerName: string;
    phone: string;
    address: string;
    deliveryPartner: 'Gokada Express' | 'GIG Logistics' | 'Kwik Rider';
    deliveryFeeNaira: number;
  }) => void;
}

const DELIVERY_OPTIONS: {
  id: 'Gokada Express' | 'Kwik Rider' | 'GIG Logistics';
  label: string;
  eta: string;
  fee: number;
}[] = [
  { id: 'Kwik Rider', label: 'Kwik Bike (Lagos Today)', eta: '2–3 hrs', fee: 1500 },
  { id: 'Gokada Express', label: 'Gokada Fast Bike (Lagos)', eta: '60–90 mins', fee: 2200 },
  { id: 'GIG Logistics', label: 'GIGL Courier (Across Nigeria)', eta: '1–2 days', fee: 3500 },
];

export const EscrowCartDrawer: React.FC<EscrowCartDrawerProps> = ({
  isOpen,
  items,
  vendors,
  newSellerLimitNaira,
  onClose,
  onRemoveItem,
  onConfirmEscrowPayment,
}) => {
  const [buyerName, setBuyerName] = useState('Adewale Ogunleye');
  const [phone, setPhone] = useState('+234 803 412 8890');
  const [address, setAddress] = useState('14 Admiralty Way, Lekki Phase 1, Lagos');
  const [partner, setPartner] = useState<'Gokada Express' | 'Kwik Rider' | 'GIG Logistics'>(
    'Gokada Express'
  );

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.priceNaira * item.quantity, 0);
  const deliveryOption = DELIVERY_OPTIONS.find((d) => d.id === partner) || DELIVERY_OPTIONS[0];
  const commissionInfo = Math.round(subtotal * 0.025);
  const totalPayable = subtotal + (items.length > 0 ? deliveryOption.fee : 0);

  // Enforce New seller order value cap per vendor
  const vendorSubtotals = items.reduce<Record<string, number>>((acc, item) => {
    acc[item.vendorId] = (acc[item.vendorId] || 0) + item.priceNaira * item.quantity;
    return acc;
  }, {});
  const overLimitVendor = Object.entries(vendorSubtotals)
    .map(([vendorId, vendorSub]) => ({
      vendor: vendors.find((v) => v.id === vendorId),
      subtotal: vendorSub,
    }))
    .find(({ vendor, subtotal: vendorSub }) => {
      const trust = getVendorTrustState(vendor, newSellerLimitNaira);
      return trust.isNewSeller && vendorSub > newSellerLimitNaira;
    });

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || overLimitVendor) return;
    onConfirmEscrowPayment({
      buyerName: buyerName.trim() || 'Adewale Ogunleye',
      phone: phone.trim(),
      address: address.trim() || 'Lekki Phase 1, Lagos',
      deliveryPartner: deliveryOption.id,
      deliveryFeeNaira: deliveryOption.fee,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Sophia Safe Bag and Checkout"
    >
      <div className="bg-[#FAF9F6] dark:bg-[#0C0C0B] w-full max-w-md h-full flex flex-col border-l border-[#E7E5E0] dark:border-[#2B2B27]">
        <div className="px-6 py-4 bg-white dark:bg-[#161614] border-b border-[#E7E5E0] dark:border-[#2B2B27] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
              Safe Bag ({items.length})
            </h2>
            <p className="text-xs text-[#0D7A5F] dark:text-emerald-400 font-medium">
              Seller only gets paid after your item arrives!
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Safe Bag"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#22221F] text-[#141413] dark:text-[#F5F4F0] hover:bg-[#F2F0EB] dark:hover:bg-[#2C2C27] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {items.length === 0 ? (
            <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-8 text-center space-y-2">
              <ShieldCheck className="w-9 h-9 text-[#0D7A5F] dark:text-emerald-400 mx-auto" />
              <p className="font-display text-base font-semibold text-[#141413] dark:text-[#F5F4F0]">
                Your Safe Bag is empty
              </p>
              <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                Tap &ldquo;Buy Safe&rdquo; on any video you like to lock your order here!
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {items.map((item) => {
                  const vendor = vendors.find((v) => v.id === item.vendorId);
                  return (
                    <div
                      key={`${item.clipId}-${item.spec}`}
                      className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-3.5 flex items-center gap-3"
                    >
                      <MediaFrame
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-14 h-16 rounded-xl shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-[#6B6860] dark:text-[#9C988E]">
                          <span className="truncate font-medium">{vendor?.name}</span>
                          <VendorBadgePill
                            vendor={vendor}
                            newSellerLimitNaira={newSellerLimitNaira}
                            compact
                          />
                          <span>· {item.spec}</span>
                        </div>
                        <p className="text-sm font-semibold text-[#141413] dark:text-[#F5F4F0] line-clamp-1">
                          {item.title}
                        </p>
                        <p className="font-mono-num text-sm font-bold text-[#0D7A5F] dark:text-emerald-400">
                          {formatNaira(item.priceNaira)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.clipId)}
                        aria-label={`Remove ${item.title}`}
                        className="min-h-[40px] min-w-[40px] rounded-lg text-[#8E8B84] hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <form id="escrow-checkout-form" onSubmit={handleCheckout} className="space-y-4">
                <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-4 space-y-3">
                  <p className="text-xs font-semibold text-[#141413] dark:text-[#F5F4F0]">
                    Pick Your Rider
                  </p>
                  <div className="space-y-2">
                    {DELIVERY_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPartner(opt.id)}
                        className={`w-full text-left p-3 rounded-xl border text-xs flex items-center justify-between transition-colors cursor-pointer ${
                          partner === opt.id
                            ? 'border-[#0D7A5F] dark:border-emerald-400 bg-[#0D7A5F]/6 dark:bg-emerald-500/12 text-[#141413] dark:text-[#F5F4F0]'
                            : 'border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#4A4945] dark:text-[#D4D1C8]'
                        }`}
                      >
                        <div>
                          <p className="font-semibold text-[#141413] dark:text-[#F5F4F0]">{opt.label}</p>
                          <p className="text-[#6B6860] dark:text-[#9C988E]">Arrives in {opt.eta}</p>
                        </div>
                        <span className="font-mono-num font-bold text-[#141413] dark:text-[#F5F4F0]">
                          {formatNaira(opt.fee)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-4 space-y-3">
                  <p className="text-xs font-semibold text-[#141413] dark:text-[#F5F4F0]">
                    Where Should We Deliver?
                  </p>
                  <input
                    type="text"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Your name"
                    className="w-full min-h-[42px] px-3 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                    required
                  />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone number"
                    className="w-full min-h-[42px] px-3 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                    required
                  />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street & city"
                    className="w-full min-h-[42px] px-3 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                    required
                  />
                </div>
              </form>
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 bg-white dark:bg-[#161614] border-t border-[#E7E5E0] dark:border-[#2B2B27] space-y-3">
            <div className="space-y-1.5 text-xs text-[#6B6860] dark:text-[#9C988E]">
              <div className="flex justify-between">
                <span>Item Price</span>
                <span className="font-mono-num text-[#141413] dark:text-[#F5F4F0]">{formatNaira(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>{deliveryOption.id} Rider</span>
                <span className="font-mono-num text-[#141413] dark:text-[#F5F4F0]">
                  {formatNaira(deliveryOption.fee)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Safe Lock Protection</span>
                <span className="font-mono-num text-[#0D7A5F] dark:text-emerald-400 font-semibold">Free for you!</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#EFECE6] dark:border-[#252521] text-sm font-bold text-[#141413] dark:text-[#F5F4F0]">
                <span>Total Locked Safely</span>
                <span className="font-mono-num">{formatNaira(totalPayable)}</span>
              </div>
              <p className="text-[11px] text-[#8E8B84] dark:text-[#9C988E]">
                Seller receives {formatNaira(subtotal - commissionInfo)} (after 2.5% fee) once you say you got it.
              </p>
            </div>

            {overLimitVendor && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 font-medium">
                {overLimitVendor.vendor?.name || 'This shop'} is a New seller. Max order is{' '}
                <strong className="font-mono-num">{formatNaira(newSellerLimitNaira)}</strong> until
                verified.
              </div>
            )}

            <motion.button
              type="submit"
              form="escrow-checkout-form"
              disabled={Boolean(overLimitVendor)}
              whileTap={{ scale: 0.97 }}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>
                {overLimitVendor
                  ? `Over ${formatNaira(newSellerLimitNaira)} limit`
                  : `Lock ${formatNaira(totalPayable)} & Order`}
              </span>
            </motion.button>
          </div>
        )}
      </div>
    </div>
  );
};

/* 2. EASY SLIDER HAGGLE / BUNDLE OFFER MODAL */
interface HaggleModalProps {
  clips: ProductClip[];
  vendors: Vendor[];
  newSellerLimitNaira?: number;
  isBundle: boolean;
  onClose: () => void;
  onSubmitOffer: (offerNaira: number, note: string) => void;
}

export const HaggleModal: React.FC<HaggleModalProps> = ({
  clips,
  vendors,
  newSellerLimitNaira,
  isBundle,
  onClose,
  onSubmitOffer,
}) => {
  const listTotal = clips.reduce((s, c) => s + c.priceNaira, 0);
  const floorTotal = clips.reduce((s, c) => s + c.haggleFloorNaira, 0);
  const minSlider = Math.max(1000, Math.round((floorTotal * 0.8) / 500) * 500);
  const [offerValue, setOfferValue] = useState(
    Math.round((listTotal * 0.88) / 500) * 500
  );
  const [note, setNote] = useState(
    isBundle
      ? 'Bundling these together — ready to pay safely right away!'
      : 'Ready to pay right away if you accept!'
  );

  if (clips.length === 0) return null;
  const primaryVendor = vendors.find((v) => v.id === clips[0].vendorId);

  const dealMood =
    offerValue >= listTotal * 0.93
      ? { label: 'Super Likely Yes!', tone: 'text-[#0D7A5F] dark:text-emerald-400' }
      : offerValue >= floorTotal
      ? { label: 'Fair Offer — Good Chance!', tone: 'text-[#0D7A5F] dark:text-emerald-400' }
      : { label: 'Cheeky Offer — Seller May Counter', tone: 'text-[#B45309] dark:text-amber-400' };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (offerValue <= 0) return;
    onSubmitOffer(offerValue, note.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Offer your price"
    >
      <div className="bg-white dark:bg-[#161614] w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#E7E5E0] dark:border-[#2B2B27] overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-[#D5D2CA] dark:bg-[#3A3A34] rounded-full mx-auto mt-3" />
        <div className="px-6 py-4 border-b border-[#EFECE6] dark:border-[#252521] flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isBundle ? (
              <Layers className="w-5 h-5 text-[#D97706] dark:text-amber-400" />
            ) : (
              <Tag className="w-5 h-5 text-[#0D7A5F] dark:text-emerald-400" />
            )}
            <h2 className="font-display text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
              {isBundle ? `Offer Bundle Price (${clips.length} Items)` : 'Pick Your Price'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close offer screen"
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="space-y-2 max-h-32 overflow-y-auto">
            {clips.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#EFECE6] dark:border-[#252521]"
              >
                <span className="text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] truncate">{c.title}</span>
                <span className="font-mono-num text-xs font-bold text-[#6B6860] dark:text-[#9C988E] shrink-0">
                  {formatNaira(c.priceNaira)}
                </span>
              </div>
            ))}
          </div>

          {/* Big Friendly Slider */}
          <div className="bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#EFECE6] dark:border-[#252521] rounded-2xl p-4 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">Slide to pick your offer</p>
                <p className="font-mono-num text-3xl font-bold text-[#141413] dark:text-[#F5F4F0]">
                  {formatNaira(offerValue)}
                </p>
              </div>
              <div className="text-right">
                <p className={`text-xs font-semibold ${dealMood.tone}`}>{dealMood.label}</p>
                <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E] font-mono-num">
                  Normal: {formatNaira(listTotal)}
                </p>
              </div>
            </div>

            <input
              type="range"
              min={minSlider}
              max={listTotal}
              step={500}
              value={offerValue}
              onChange={(e) => setOfferValue(Number(e.target.value))}
              aria-label="Slide to choose your offer price"
              className="w-full h-3 accent-[#0D7A5F] cursor-pointer"
            />

            <div className="flex gap-2">
              {[0.95, 0.9, 0.85].map((ratio) => {
                const suggested = Math.round((listTotal * ratio) / 500) * 500;
                const pctOff = Math.round((1 - ratio) * 100);
                return (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setOfferValue(suggested)}
                    className={`flex-1 min-h-[38px] px-2 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      offerValue === suggested
                        ? 'bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413]'
                        : 'bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F]'
                    }`}
                  >
                    {pctOff}% Off
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs gap-2 flex-wrap">
              <span className="font-semibold text-[#4A4945] dark:text-[#D4D1C8] inline-flex items-center gap-1.5 flex-wrap">
                <span>Quick Note to {primaryVendor?.name}</span>
                <VendorBadgePill
                  vendor={primaryVendor}
                  newSellerLimitNaira={newSellerLimitNaira}
                  compact
                />
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                'Ready to pay right away!',
                'Can we deliver today?',
                'Buying as a gift!',
              ].map((quickNote) => (
                <button
                  key={quickNote}
                  type="button"
                  onClick={() => setNote(quickNote)}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#F2F0EB] dark:bg-[#22221F] hover:bg-[#E7E4DC] dark:hover:bg-[#2C2C27] text-xs font-medium text-[#141413] dark:text-[#F5F4F0] cursor-pointer"
                >
                  {quickNote}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
            />
          </div>

          <motion.button
            type="submit"
            whileTap={{ scale: 0.97 }}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#141413] dark:bg-[#0D7A5F] hover:bg-[#2B2B29] dark:hover:bg-[#0A634D] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Send Offer ({formatNaira(offerValue)}) · Valid 24h
          </motion.button>
        </form>
      </div>
    </div>
  );
};

/* 3. SOCIAL SHARE MODAL (WhatsApp, Instagram, TikTok) */
interface ShareClipModalProps {
  clip: ProductClip | null;
  vendor: Vendor | undefined;
  onClose: () => void;
  onCopied: (channel: string) => void;
}

export const ShareClipModal: React.FC<ShareClipModalProps> = ({
  clip,
  vendor,
  onClose,
  onCopied,
}) => {
  const [copiedChannel, setCopiedChannel] = useState<string | null>(null);

  if (!clip) return null;

  const smartUrl = `https://sophia.ng/v/${clip.id}`;
  const whatsappText = `Look at this on Sophia (${vendor?.neighborhood || 'Lagos'}): ${clip.title} for ${formatNaira(clip.priceNaira)} — ${smartUrl}`;

  const handleCopy = (channel: string, payload: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(payload).catch(() => {});
    }
    setCopiedChannel(channel);
    onCopied(channel);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Share product clip"
    >
      <div className="bg-white dark:bg-[#161614] w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[#E7E5E0] dark:border-[#2B2B27] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Share2 className="w-5 h-5 text-[#0D7A5F] dark:text-emerald-400" />
            <h2 className="font-display text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
              Send to Friends
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#6B6860] dark:text-[#9C988E] leading-relaxed">
          Tap any option below to copy a safe link for WhatsApp, Instagram, or TikTok!
        </p>

        <div className="p-3 rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#E7E5E0] dark:border-[#2B2B27] flex items-center justify-between gap-2">
          <span className="font-mono-num text-xs text-[#141413] dark:text-[#F5F4F0] truncate">{smartUrl}</span>
          <button
            type="button"
            onClick={() => handleCopy('Link', smartUrl)}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {copiedChannel === 'Link' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedChannel === 'Link' ? 'Copied!' : 'Copy'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {[
            {
              name: 'WhatsApp Chat or Status',
              desc: 'Copies price, Lagos shop & safe checkout link',
              payload: whatsappText,
            },
            {
              name: 'Instagram Story Link',
              desc: 'Copies link for your IG Story sticker',
              payload: smartUrl,
            },
            {
              name: 'TikTok Bio or Comment',
              desc: 'Copies short product link for TikTok',
              payload: `${clip.title} — ${formatNaira(clip.priceNaira)} on Sophia: ${smartUrl}`,
            },
          ].map((ch) => (
            <button
              key={ch.name}
              type="button"
              onClick={() => handleCopy(ch.name, ch.payload)}
              className="w-full text-left p-3.5 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#0C0C0B] hover:bg-[#FAF9F6] dark:hover:bg-[#22221F] flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div>
                <p className="text-sm font-semibold text-[#141413] dark:text-[#F5F4F0]">{ch.name}</p>
                <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">{ch.desc}</p>
              </div>
              <span className="text-xs font-semibold text-[#0D7A5F] dark:text-emerald-400 shrink-0">
                {copiedChannel === ch.name ? 'Copied!' : 'Copy'}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

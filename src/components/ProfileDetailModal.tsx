import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Film,
  Heart,
  MapPin,
  MessageCircle,
  MessageSquare,
  Play,
  Plus,
  ShieldCheck,
  Store,
  Users,
  X,
} from 'lucide-react';
import { formatNaira } from '../data/mockSophiaData';
import { ProductClip, Vendor } from '../types/sophia';
import { MediaFrame } from './MediaFrame';
import { VendorBadgePill } from './VendorBadgePill';

interface ProfileDetailModalProps {
  vendor: Vendor | null;
  clips: ProductClip[];
  newSellerLimitNaira?: number;
  onClose: () => void;
  onToggleFollow: (vendorId: string) => void;
  onSelectClip: (clipId: string) => void;
  onOpenCommunity: (vendorId: string) => void;
  onOpenChat: (vendorId: string) => void;
}

export const ProfileDetailModal: React.FC<ProfileDetailModalProps> = ({
  vendor,
  clips,
  newSellerLimitNaira,
  onClose,
  onToggleFollow,
  onSelectClip,
  onOpenCommunity,
  onOpenChat,
}) => {
  return (
    <AnimatePresence>
      {vendor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${vendor.name} profile and posts`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-2xl bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            {/* Header */}
            <div className="p-6 border-b border-[#EFECE6] dark:border-[#252521] flex items-start justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl text-white font-display font-bold text-2xl flex items-center justify-center shrink-0 overflow-hidden border border-black/10 dark:border-white/10"
                  style={{ backgroundColor: vendor.accentHex }}
                >
                  {vendor.avatarUrl ? (
                    <img
                      src={vendor.avatarUrl}
                      alt={vendor.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    vendor.initials
                  )}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#141413] dark:text-[#F5F4F0] truncate">
                      {vendor.name}
                    </h2>
                    <VendorBadgePill
                      vendor={vendor}
                      newSellerLimitNaira={newSellerLimitNaira}
                    />
                    <span className="px-2 py-0.5 rounded-md bg-[#0D7A5F]/15 text-[#0D7A5F] dark:text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1">
                      <Store className="w-3 h-3" />
                      {vendor.category}
                    </span>
                  </div>

                  <p className="text-xs text-[#6B6860] dark:text-[#9C988E] flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-medium text-[#141413] dark:text-[#F5F4F0]">
                      {vendor.handle}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                      {vendor.neighborhood}, {vendor.city}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close profile"
                className="min-w-[40px] min-h-[40px] rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] flex items-center justify-center text-[#6B6860] dark:text-[#9C988E] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              {/* Bio & Follow Stats Bar */}
              <div className="space-y-4">
                <p className="text-sm text-[#4A4945] dark:text-[#D4D1C8] leading-relaxed">
                  {vendor.bio}
                </p>

                <div className="grid grid-cols-3 gap-3 bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#EFECE6] dark:border-[#252521] rounded-2xl p-4 text-center">
                  <div>
                    <p className="font-mono-num text-xl sm:text-2xl font-bold text-[#141413] dark:text-[#F5F4F0]">
                      {vendor.followers.toLocaleString()}
                    </p>
                    <p className="text-[11px] font-medium text-[#6B6860] dark:text-[#9C988E] inline-flex items-center gap-1 mt-0.5">
                      <Users className="w-3 h-3" />
                      Followers
                    </p>
                  </div>

                  <div>
                    <p className="font-mono-num text-xl sm:text-2xl font-bold text-[#141413] dark:text-[#F5F4F0]">
                      {clips.length}
                    </p>
                    <p className="text-[11px] font-medium text-[#6B6860] dark:text-[#9C988E] mt-0.5">
                      Posts
                    </p>
                  </div>

                  <div>
                    <p className="font-mono-num text-xl sm:text-2xl font-bold text-[#0D7A5F] dark:text-emerald-400">
                      {vendor.trustRating.toFixed(1)}★
                    </p>
                    <p className="text-[11px] font-medium text-[#6B6860] dark:text-[#9C988E] inline-flex items-center gap-1 mt-0.5">
                      <ShieldCheck className="w-3 h-3" />
                      {vendor.escrowReleaseRate} Safe
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-2.5">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => onToggleFollow(vendor.id)}
                    className={`flex-1 min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      vendor.following
                        ? 'border border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]'
                        : 'bg-[#0D7A5F] hover:bg-[#0A634D] text-white'
                    }`}
                  >
                    {vendor.following ? (
                      <>
                        <Check className="w-4 h-4 text-[#0D7A5F] dark:text-emerald-400" />
                        <span>Following</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        <span>Follow</span>
                      </>
                    )}
                  </motion.button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenChat(vendor.id);
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#141413] dark:bg-[#F5F4F0] hover:bg-[#2B2B29] dark:hover:bg-[#E2E0D8] text-white dark:text-[#141413] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Chat Seller</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCommunity(vendor.id);
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] text-sm font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4 text-[#D97706] dark:text-amber-400" />
                    <span>Club &amp; Polls</span>
                  </button>
                </div>
              </div>

              {/* Posts Grid */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0]">
                    Posted Products ({clips.length})
                  </h3>
                  <span className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                    Tap any post to watch &amp; buy
                  </span>
                </div>

                {clips.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#EFECE6] dark:border-[#252521] text-center text-xs text-[#6B6860] dark:text-[#9C988E]">
                    No products posted yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                    {clips.map((clip) => (
                      <button
                        key={clip.id}
                        type="button"
                        onClick={() => {
                          onSelectClip(clip.id);
                          onClose();
                        }}
                        className="group rounded-2xl overflow-hidden border border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] text-left hover:border-[#0D7A5F] transition-colors cursor-pointer flex flex-col"
                      >
                        <div className="relative aspect-[3/4] w-full bg-stone-900 overflow-hidden">
                          {clip.videoUrl && !clip.imageUrl ? (
                            <video
                              src={clip.videoUrl}
                              muted
                              playsInline
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <MediaFrame
                              src={clip.photoUrls?.[0] || clip.imageUrl}
                              alt={clip.title}
                              fallbackTone={clip.fallbackTone}
                              fallbackLabel={clip.title}
                              className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/25 p-2.5 flex flex-col justify-between text-white">
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="px-1.5 py-0.5 rounded bg-black/55 backdrop-blur-xs inline-flex items-center gap-1">
                                {clip.videoUrl || clip.hasVideo ? (
                                  <>
                                    <Film className="w-2.5 h-2.5 text-emerald-300" />
                                    Video
                                  </>
                                ) : (
                                  <>
                                    <Play className="w-2.5 h-2.5" />
                                    Clip
                                  </>
                                )}
                              </span>
                              <span className="inline-flex items-center gap-0.5 bg-black/55 px-1.5 py-0.5 rounded">
                                <Heart className="w-2.5 h-2.5 text-rose-400 fill-rose-400" />
                                {clip.likes}
                              </span>
                            </div>
                            <span className="font-mono-num text-xs font-bold">
                              {formatNaira(clip.priceNaira)}
                            </span>
                          </div>
                        </div>

                        <div className="p-2.5">
                          <p className="text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] line-clamp-1">
                            {clip.title}
                          </p>
                          <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">
                            {clip.stockCount} left
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

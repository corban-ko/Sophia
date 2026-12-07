import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { formatNaira } from '../data/mockSophiaData';
import { ProductClip, Vendor } from '../types/sophia';
import { MediaFrame } from './MediaFrame';
import { VendorBadgePill } from './VendorBadgePill';

interface VendorCommunityModalProps {
  vendor: Vendor | null;
  vendorClips: ProductClip[];
  newSellerLimitNaira?: number;
  onClose: () => void;
  onToggleFollow: (vendorId: string) => void;
  onToggleJoinCommunity: (vendorId: string) => void;
  onVotePoll: (vendorId: string, optionId: string) => void;
  onPostCommunityMessage: (vendorId: string, text: string) => void;
  onSelectClipFromVendor: (clipId: string) => void;
  onClaimCommunityPerk: (code: string) => void;
  onOpenChat?: (vendorId: string) => void;
}

export const VendorCommunityModal: React.FC<VendorCommunityModalProps> = ({
  vendor,
  vendorClips,
  newSellerLimitNaira,
  onClose,
  onToggleFollow,
  onToggleJoinCommunity,
  onVotePoll,
  onPostCommunityMessage,
  onSelectClipFromVendor,
  onClaimCommunityPerk,
  onOpenChat,
}) => {
  const [messageText, setMessageText] = useState('');

  if (!vendor) return null;

  const handleSubmitMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    onPostCommunityMessage(vendor.id, messageText.trim());
    setMessageText('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${vendor.name} storefront and community`}
    >
      <div className="bg-[#FAF9F6] dark:bg-[#0C0C0B] w-full sm:max-w-3xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl border border-[#E7E5E0] dark:border-[#2B2B27] overflow-hidden flex flex-col">
        {/* Top Sheet Handle + Header */}
        <div className="sm:hidden w-10 h-1.5 bg-[#D5D2CA] dark:bg-[#3A3A34] rounded-full mx-auto mt-3" />
        <div className="px-6 py-4 bg-white dark:bg-[#161614] border-b border-[#E7E5E0] dark:border-[#2B2B27] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-display font-bold text-base shrink-0 overflow-hidden border border-black/10 dark:border-white/10"
              style={{ backgroundColor: vendor.accentHex }}
            >
              {vendor.avatarUrl ? (
                <img src={vendor.avatarUrl} alt={vendor.name} className="w-full h-full object-cover" />
              ) : (
                vendor.initials
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center flex-wrap gap-1.5">
                <h2 className="font-display text-lg font-bold text-[#141413] dark:text-[#F5F4F0] truncate">
                  {vendor.name}
                </h2>
                <VendorBadgePill
                  vendor={vendor}
                  newSellerLimitNaira={newSellerLimitNaira}
                />
              </div>
              <p className="text-xs text-[#6B6860] dark:text-[#9C988E] truncate flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                {vendor.neighborhood}, {vendor.city} · {vendor.followers.toLocaleString()} followers
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close vendor community"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#22221F] hover:bg-[#F2F0EB] dark:hover:bg-[#2C2C27] flex items-center justify-center text-[#141413] dark:text-[#F5F4F0] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Bio & Community Action Buttons */}
          <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 space-y-4">
            <p className="text-sm text-[#4A4945] dark:text-[#D4D1C8] leading-relaxed">{vendor.bio}</p>

            <div className="grid grid-cols-3 gap-3 py-3 border-y border-[#EFECE6] dark:border-[#252521] text-center">
              <div>
                <p className="font-mono-num text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
                  {vendor.escrowReleaseRate}
                </p>
                <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">Smooth Escrow</p>
              </div>
              <div>
                <p className="font-mono-num text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
                  {vendor.completedOrders}
                </p>
                <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">Delivered Orders</p>
              </div>
              <div>
                <p className="font-mono-num text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
                  {vendor.trustRating.toFixed(1)} / 5
                </p>
                <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">Trust Score</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onToggleJoinCommunity(vendor.id)}
                className={`min-h-[44px] flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  vendor.joinedCommunity
                    ? 'bg-[#0D7A5F] text-white'
                    : 'bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413] hover:bg-[#2A2A28]'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>{vendor.joinedCommunity ? 'Club Member' : 'Join Seller Club'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleFollow(vendor.id)}
                className={`min-h-[44px] px-5 py-2.5 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                  vendor.following
                    ? 'border-[#0D7A5F] dark:border-emerald-500 text-[#0D7A5F] dark:text-emerald-300 bg-[#0D7A5F]/10 dark:bg-emerald-500/15'
                    : 'border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#22221F] text-[#141413] dark:text-[#F5F4F0] hover:bg-[#F2F0EB]'
                }`}
              >
                {vendor.following ? 'Following' : 'Follow'}
              </button>

              {onOpenChat && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenChat(vendor.id);
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Message Seller</span>
                </button>
              )}
            </div>
          </div>

          {/* Trust Badges & Community Perks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#141413] dark:text-[#F5F4F0]">
                <Award className="w-4 h-4 text-[#0D7A5F] dark:text-emerald-400" />
                <span>Trust Badges</span>
              </div>
              <div className="space-y-2.5">
                {vendor.badges.map((badge) => (
                  <div
                    key={badge.id}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-[#EFECE6] dark:border-[#252521] last:border-0"
                  >
                    <span className="font-medium text-[#141413] dark:text-[#F5F4F0] inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                      {badge.label}
                    </span>
                    <span className="font-mono-num text-[#6B6860] dark:text-[#9C988E]">{badge.metric}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#141413] dark:text-[#F5F4F0]">
                <Sparkles className="w-4 h-4 text-[#D97706] dark:text-amber-400" />
                <span>Club Perks &amp; Early Drops</span>
              </div>
              <p className="text-xs text-[#4A4945] dark:text-[#D4D1C8] leading-relaxed">
                {vendor.earlyAccessDrop}
              </p>
              <div className="pt-1 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#141413] dark:text-[#F5F4F0]">
                    {vendor.communityDiscountLabel}
                  </p>
                  <p className="font-mono-num text-xs text-[#0D7A5F] dark:text-emerald-400">
                    Code: {vendor.communityDiscountCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onClaimCommunityPerk(vendor.communityDiscountCode)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F2F0EB] dark:bg-[#22221F] hover:bg-[#E7E4DC] dark:hover:bg-[#2C2C27] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] cursor-pointer shrink-0"
                >
                  Grab Code
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Restock Poll */}
          <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-[#141413] dark:text-[#F5F4F0]">
                Vote Next Drop: {vendor.poll.question}
              </h3>
              <span className="text-xs text-[#6B6860] dark:text-[#9C988E] font-mono-num shrink-0">
                {vendor.poll.totalVotes} votes · {vendor.poll.closesIn}
              </span>
            </div>

            <div className="space-y-2.5">
              {vendor.poll.options.map((option) => {
                const pct =
                  vendor.poll.totalVotes > 0
                    ? Math.round((option.votes / vendor.poll.totalVotes) * 100)
                    : 0;
                const voted = vendor.poll.votedOptionId === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onVotePoll(vendor.id, option.id)}
                    className={`w-full text-left relative overflow-hidden rounded-xl border p-3.5 transition-colors cursor-pointer ${
                      voted
                        ? 'border-[#0D7A5F] dark:border-emerald-400 bg-[#0D7A5F]/5 dark:bg-emerald-500/10'
                        : 'border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] hover:border-[#C9C5BC] dark:hover:border-[#3A3A34]'
                    }`}
                  >
                    <div
                      className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                        voted ? 'bg-[#0D7A5F]/15 dark:bg-emerald-500/20' : 'bg-[#141413]/5 dark:bg-white/5'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                    <div className="relative flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium text-[#141413] dark:text-[#F5F4F0]">
                        {option.label} {voted && '(Your Vote)'}
                      </span>
                      <span className="font-mono-num text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] shrink-0">
                        {pct}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Community Sizing & Stock Chat */}
          <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-[#141413] dark:text-[#F5F4F0] flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-[#0D7A5F] dark:text-emerald-400" />
                <span>Club Chat</span>
              </h3>
              <span className="text-xs text-[#6B6860] dark:text-[#9C988E]">Ask about sizes &amp; stock</span>
            </div>

            <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
              {vendor.communityMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3 rounded-xl text-sm ${
                    msg.role === 'Vendor'
                      ? 'bg-[#0D7A5F]/8 dark:bg-emerald-500/12 border border-[#0D7A5F]/20 dark:border-emerald-500/30'
                      : 'bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#EFECE6] dark:border-[#252521]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className="font-semibold text-[#141413] dark:text-[#F5F4F0]">
                      {msg.author} · {msg.role}
                    </span>
                    <span className="text-[#6B6860] dark:text-[#9C988E]">{msg.timestamp}</span>
                  </div>
                  <p className="text-[#3A3935] dark:text-[#D4D1C8] text-sm">{msg.text}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handleSubmitMessage} className="flex gap-2">
              <input
                type="text"
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder={`Ask ${vendor.name} a question...`}
                className="flex-1 min-h-[44px] px-3.5 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0] focus:outline-none focus:border-[#0D7A5F]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413] text-sm font-semibold hover:bg-[#2B2B29] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>Post</span>
              </button>
            </form>
          </div>

          {/* Vendor's Clips */}
          {vendorClips.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-display text-base font-semibold text-[#141413] dark:text-[#F5F4F0]">
                Videos from {vendor.name}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {vendorClips.map((clip) => (
                  <button
                    key={clip.id}
                    type="button"
                    onClick={() => onSelectClipFromVendor(clip.id)}
                    className="text-left p-3 rounded-2xl bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] hover:border-[#0D7A5F] dark:hover:border-emerald-400 flex items-center gap-3 transition-colors cursor-pointer"
                  >
                    <MediaFrame
                      src={clip.imageUrl}
                      alt={clip.title}
                      fallbackTone={clip.fallbackTone}
                      className="w-14 h-16 rounded-xl shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#141413] dark:text-[#F5F4F0] line-clamp-1">
                        {clip.title}
                      </p>
                      <p className="font-mono-num text-sm font-bold text-[#0D7A5F] dark:text-emerald-400 mt-0.5">
                        {formatNaira(clip.priceNaira)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

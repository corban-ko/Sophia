import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  UserPlus,
  X,
} from 'lucide-react';
import { formatNaira } from '../data/mockSophiaData';
import { subscribeToConversationMessages } from '../services/sophiaLiveChatService';
import {
  AccountType,
  DirectChatMessage,
  DirectConversation,
  ProductClip,
  UserAccountProfile,
  Vendor,
} from '../types/sophia';
import { MediaFrame } from './MediaFrame';
import { VendorBadgePill } from './VendorBadgePill';

interface VendorChatDrawerProps {
  isOpen: boolean;
  isSignedIn: boolean;
  userProfile: UserAccountProfile | null;
  userVendorStore: Vendor | null;
  targetVendor: Vendor | null;
  targetClip: ProductClip | null;
  newSellerLimitNaira?: number;
  conversations: DirectConversation[];
  activeConversationId: string | null;
  onSelectConversation: (conversationId: string | null) => void;
  onClose: () => void;
  onOpenAuthModal: (role: AccountType) => void;
  onSendMessage: (input: {
    text: string;
    vendor: Vendor;
    clip?: ProductClip | null;
    existingConversation?: DirectConversation;
  }) => Promise<string | null>;
}

const QUICK_PROMPTS = [
  'Hi! Is this item still available?',
  'Can I see a closer photo or video?',
  'What is the delivery time in Lagos?',
];

export const VendorChatDrawer: React.FC<VendorChatDrawerProps> = ({
  isOpen,
  isSignedIn,
  userProfile,
  userVendorStore,
  targetVendor,
  targetClip,
  newSellerLimitNaira,
  conversations,
  activeConversationId,
  onSelectConversation,
  onClose,
  onOpenAuthModal,
  onSendMessage,
}) => {
  const [messages, setMessages] = useState<DirectChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) || null;

  useEffect(() => {
    if (!isOpen || !isSignedIn || !activeConversationId) {
      setMessages([]);
      return;
    }
    const existingInDb = conversations.some((c) => c.id === activeConversationId);
    if (!existingInDb) {
      setMessages([]);
      return;
    }
    const unsub = subscribeToConversationMessages(activeConversationId, (msgs) => {
      setMessages(msgs);
    });
    return () => unsub();
  }, [isOpen, isSignedIn, activeConversationId, conversations]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeConversationId]);

  const activeChatVendor: Vendor | null = targetVendor
    ? targetVendor
    : activeConversation
    ? {
        id: activeConversation.vendorId,
        ownerUid: activeConversation.vendorOwnerUid,
        name: activeConversation.vendorName,
        handle: `@${activeConversation.vendorName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        city: 'Lagos',
        neighborhood: 'Sophia Seller',
        category: 'Fashion',
        initials: activeConversation.vendorInitials,
        avatarUrl: activeConversation.vendorAvatarUrl,
        accentHex: activeConversation.vendorAccentHex,
        bio: '',
        followers: 0,
        following: false,
        joinedCommunity: false,
        escrowReleaseRate: '100%',
        completedOrders: 0,
        avgDispatchTime: 'Same-day',
        trustRating: 5,
        badges: [],
        communityDiscountCode: 'SOPH10',
        communityDiscountLabel: '',
        earlyAccessDrop: '',
        poll: { id: 'p', question: '', closesIn: '', totalVotes: 0, options: [] },
        communityMessages: [],
      }
    : null;

  const isReplyingAsVendor = Boolean(
    activeConversation &&
      userProfile &&
      activeConversation.vendorOwnerUid === userProfile.uid &&
      activeConversation.customerUid !== userProfile.uid
  );

  const chatPartnerName = activeConversation
    ? isReplyingAsVendor
      ? activeConversation.customerName
      : activeConversation.vendorName
    : activeChatVendor?.name || 'Messages';

  const chatPartnerAvatar = activeConversation
    ? isReplyingAsVendor
      ? activeConversation.customerAvatarUrl
      : activeConversation.vendorAvatarUrl
    : activeChatVendor?.avatarUrl;

  const chatPartnerInitials = activeConversation
    ? isReplyingAsVendor
      ? activeConversation.customerName.slice(0, 2).toUpperCase()
      : activeConversation.vendorInitials
    : activeChatVendor?.initials || 'SP';

  const chatPartnerAccent = activeConversation
    ? activeConversation.vendorAccentHex
    : activeChatVendor?.accentHex || '#0D7A5F';

  const handleSend = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || !activeChatVendor || sending) return;
    setSending(true);
    setSendError(null);
    try {
      const nextConvId = await onSendMessage({
        text: trimmed,
        vendor: activeChatVendor,
        clip: targetClip,
        existingConversation: activeConversation || undefined,
      });
      if (nextConvId && nextConvId !== activeConversationId) {
        onSelectConversation(nextConvId);
      }
      setDraft('');
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : 'Could not send message right now.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleSend(draft);
  };

  const showThread = Boolean(activeChatVendor || activeConversation);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Customer and Vendor Chat"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-2xl bg-[#FAF9F6] dark:bg-[#0C0C0B] h-full shadow-2xl border-l border-[#E7E5E0] dark:border-[#2B2B27] flex flex-col"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-white dark:bg-[#161614] border-b border-[#E7E5E0] dark:border-[#2B2B27] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {showThread && conversations.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onSelectConversation(null)}
                    aria-label="Back to inbox"
                    className="sm:hidden min-h-[38px] min-w-[38px] rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] flex items-center justify-center text-[#141413] dark:text-[#F5F4F0] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}

                {showThread ? (
                  <>
                    <div
                      className="w-10 h-10 rounded-xl text-white font-display font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden"
                      style={{ backgroundColor: chatPartnerAccent }}
                    >
                      {chatPartnerAvatar ? (
                        <img
                          src={chatPartnerAvatar}
                          alt={chatPartnerName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        chatPartnerInitials
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center flex-wrap gap-1.5">
                        <h2 className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0] truncate">
                          {chatPartnerName}
                        </h2>
                        {!isReplyingAsVendor && activeChatVendor && (
                          <VendorBadgePill
                            vendor={activeChatVendor}
                            newSellerLimitNaira={newSellerLimitNaira}
                            compact
                          />
                        )}
                      </div>
                      <p className="text-[11px] text-[#0D7A5F] dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {isReplyingAsVendor
                          ? 'Customer Inquiry · Replying as Seller'
                          : 'Direct Sophia Seller Chat'}
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#0D7A5F] text-white flex items-center justify-center">
                      <MessageCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0]">
                        Messages &amp; Seller Chat
                      </h2>
                      <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">
                        Real-time chat between shoppers and vendors
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close chat"
                className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#22221F] flex items-center justify-center text-[#141413] dark:text-[#F5F4F0] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!isSignedIn || !userProfile ? (
              <div className="flex-1 flex items-center justify-center p-6">
                <div className="max-w-sm w-full bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-3xl p-6 text-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#0D7A5F]/15 text-[#0D7A5F] dark:text-emerald-400 flex items-center justify-center mx-auto">
                    <MessageCircle className="w-7 h-7" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-xl font-bold text-[#141413] dark:text-[#F5F4F0]">
                      Sign in to Chat Live
                    </h3>
                    <p className="text-xs text-[#6B6860] dark:text-[#9C988E] leading-relaxed">
                      Create a free Sophia account in seconds so sellers know who you are and can reply straight to your inbox.
                    </p>
                  </div>
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAuthModal('customer');
                      }}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Customer Login / Join</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAuthModal('vendor');
                      }}
                      className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Store className="w-4 h-4 text-[#D97706]" />
                      <span>Vendor Login</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex min-h-0">
                {/* Conversation List Sidebar */}
                <aside
                  className={`${
                    showThread ? 'hidden sm:flex' : 'flex'
                  } w-full sm:w-64 border-r border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] flex-col shrink-0`}
                >
                  <div className="px-4 py-3 border-b border-[#EFECE6] dark:border-[#252521] flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-[#6B6860] dark:text-[#9C988E]">
                      Chats ({conversations.length})
                    </span>
                    {userVendorStore && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#D97706]/15 text-[#B45309] dark:text-amber-300">
                        Shop Inbox
                      </span>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto divide-y divide-[#EFECE6] dark:divide-[#252521]">
                    {conversations.length === 0 ? (
                      <div className="p-5 text-center text-xs text-[#6B6860] dark:text-[#9C988E] space-y-2">
                        <Sparkles className="w-5 h-5 text-[#0D7A5F] mx-auto" />
                        <p>No chats yet! Tap Chat on any item or seller profile to start talking.</p>
                      </div>
                    ) : (
                      conversations.map((conv) => {
                        const isVendorSide =
                          conv.vendorOwnerUid === userProfile.uid &&
                          conv.customerUid !== userProfile.uid;
                        const label = isVendorSide ? conv.customerName : conv.vendorName;
                        const avatar = isVendorSide
                          ? conv.customerAvatarUrl
                          : conv.vendorAvatarUrl;
                        const initials = isVendorSide
                          ? conv.customerName.slice(0, 2).toUpperCase()
                          : conv.vendorInitials;
                        const active = conv.id === activeConversationId;

                        return (
                          <button
                            key={conv.id}
                            type="button"
                            onClick={() => onSelectConversation(conv.id)}
                            className={`w-full p-3.5 text-left flex items-center gap-3 transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#0D7A5F]/10 dark:bg-emerald-500/15'
                                : 'hover:bg-[#FAF9F6] dark:hover:bg-[#22221F]'
                            }`}
                          >
                            <div
                              className="w-10 h-10 rounded-xl text-white font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden"
                              style={{ backgroundColor: conv.vendorAccentHex }}
                            >
                              {avatar ? (
                                <img
                                  src={avatar}
                                  alt={label}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                initials
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <p className="text-xs font-bold text-[#141413] dark:text-[#F5F4F0] truncate">
                                  {label}
                                </p>
                                <span className="text-[10px] text-[#6B6860] dark:text-[#9C988E] shrink-0">
                                  {conv.updatedAtLabel}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E] truncate mt-0.5">
                                {conv.lastMessageText || 'Start chatting...'}
                              </p>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </aside>

                {/* Active Message Thread */}
                <div
                  className={`${
                    showThread ? 'flex' : 'hidden sm:flex'
                  } flex-1 flex-col min-w-0`}
                >
                  {!activeChatVendor ? (
                    <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-[#6B6860] dark:text-[#9C988E]">
                      Pick a conversation on the left or tap &ldquo;Chat with Seller&rdquo; on any product!
                    </div>
                  ) : (
                    <>
                      {/* Product Context Banner */}
                      {(targetClip || activeConversation?.clipTitle) && (
                        <div className="px-4 py-2.5 bg-white dark:bg-[#161614] border-b border-[#EFECE6] dark:border-[#252521] flex items-center gap-3">
                          {targetClip && (
                            <MediaFrame
                              src={targetClip.photoUrls?.[0] || targetClip.imageUrl}
                              alt={targetClip.title}
                              className="w-10 h-10 rounded-lg shrink-0"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">
                              Chatting about
                            </p>
                            <p className="text-xs font-bold text-[#141413] dark:text-[#F5F4F0] truncate">
                              {targetClip?.title || activeConversation?.clipTitle}
                              {targetClip ? ` · ${formatNaira(targetClip.priceNaira)}` : ''}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Messages List */}
                      <div className="flex-1 overflow-y-auto p-4 space-y-3">
                        {messages.length === 0 ? (
                          <div className="py-8 text-center space-y-3">
                            <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                              Say hello to <strong>{chatPartnerName}</strong>! Tap a quick question below or write your own:
                            </p>
                            <div className="flex flex-wrap justify-center gap-2">
                              {QUICK_PROMPTS.map((q) => (
                                <button
                                  key={q}
                                  type="button"
                                  onClick={() => void handleSend(q)}
                                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] hover:border-[#0D7A5F] text-xs font-medium text-[#141413] dark:text-[#F5F4F0] cursor-pointer"
                                >
                                  {q}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          messages.map((msg) => {
                            const isMine = msg.senderUid === userProfile.uid;
                            return (
                              <div
                                key={msg.id}
                                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                              >
                                <div
                                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm space-y-1 ${
                                    isMine
                                      ? 'bg-[#0D7A5F] text-white rounded-br-sm'
                                      : 'bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0] rounded-bl-sm'
                                  }`}
                                >
                                  <div
                                    className={`flex items-center justify-between gap-3 text-[10px] ${
                                      isMine
                                        ? 'text-white/80'
                                        : 'text-[#6B6860] dark:text-[#9C988E]'
                                    }`}
                                  >
                                    <span className="font-semibold">
                                      {msg.senderName}{' '}
                                      {msg.senderRole === 'vendor' ? '· Seller' : ''}
                                    </span>
                                    <span>{msg.timestampLabel}</span>
                                  </div>
                                  <p className="leading-relaxed break-words">{msg.text}</p>
                                </div>
                              </div>
                            );
                          })
                        )}
                        <div ref={scrollEndRef} />
                      </div>

                      {sendError && (
                        <div className="mx-4 mb-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
                          {sendError}
                        </div>
                      )}

                      {/* Input Bar */}
                      <form
                        onSubmit={handleSubmit}
                        className="p-3.5 bg-white dark:bg-[#161614] border-t border-[#E7E5E0] dark:border-[#2B2B27] flex gap-2"
                      >
                        <input
                          type="text"
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          placeholder={`Message ${chatPartnerName}...`}
                          maxLength={500}
                          className="flex-1 min-h-[44px] px-3.5 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0] focus:outline-none focus:border-[#0D7A5F]"
                        />
                        <button
                          type="submit"
                          disabled={sending || !draft.trim()}
                          aria-label="Send message"
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Send className="w-4 h-4" />
                          <span>{sending ? '...' : 'Send'}</span>
                        </button>
                      </form>
                    </>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

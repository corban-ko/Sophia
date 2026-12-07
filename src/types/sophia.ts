export type ProductCategory = 'All' | 'Fashion' | 'Thrift' | 'Beauty' | 'Accessories' | 'Gadgets';

export type ClipKind = 'Styling' | 'Unboxing' | 'Tech Demo' | 'Quality Check';

export type AppTab = 'discover' | 'live' | 'haggles' | 'orders' | 'studio' | 'me' | 'admin';

export type AccountType = 'customer' | 'vendor';

export type VendorVerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export type VendorVerificationIdType = 'NIN Slip' | 'Voter Card' | 'Driver License' | 'Passport';

export interface VendorVerificationRequest {
  vendorId: string;
  ownerUid?: string;
  vendorName: string;
  phoneNumber: string;
  phoneConfirmed: boolean;
  idType: VendorVerificationIdType;
  idCardUrl: string;
  status: 'pending' | 'verified' | 'rejected';
  adminNote?: string;
  submittedAtLabel: string;
  reviewedAtLabel?: string;
}

export interface PlatformSettings {
  newSellerOrderLimitNaira: number;
}

export interface UserAccountProfile {
  uid: string;
  displayName: string;
  accountType: AccountType;
  city: string;
  avatarInitials: string;
  avatarUrl?: string;
  followersCount?: number;
  vendorId?: string;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone?: string;
  deliveryAddress?: string;
}

export interface TrustBadge {
  id: string;
  label: string;
  metric: string;
}

export interface CommunityPollOption {
  id: string;
  label: string;
  votes: number;
}

export interface CommunityPoll {
  id: string;
  question: string;
  closesIn: string;
  totalVotes: number;
  options: CommunityPollOption[];
  votedOptionId?: string;
}

export interface CommunityMessage {
  id: string;
  author: string;
  role: 'Buyer' | 'Vendor' | 'Top Member';
  text: string;
  timestamp: string;
}

export interface Vendor {
  id: string;
  ownerUid?: string;
  name: string;
  handle: string;
  city: string;
  neighborhood: string;
  category: Exclude<ProductCategory, 'All'>;
  initials: string;
  avatarUrl?: string;
  accentHex: string;
  bio: string;
  followers: number;
  following: boolean;
  joinedCommunity: boolean;
  escrowReleaseRate: string;
  completedOrders: number;
  lostDisputesCount?: number;
  verificationStatus?: VendorVerificationStatus;
  avgDispatchTime: string;
  trustRating: number;
  badges: TrustBadge[];
  communityDiscountCode: string;
  communityDiscountLabel: string;
  earlyAccessDrop: string;
  poll: CommunityPoll;
  communityMessages: CommunityMessage[];
  boostTier?: 'Standard' | 'Feed Spotlight' | 'Verified Pro';
}

export interface DetailCheckEntry {
  id: string;
  requester: string;
  question: string;
  answer?: string;
  proofNote?: string;
  status: 'Answered' | 'Pending Vendor Clip';
  timestamp: string;
}

export interface ProductClip {
  id: string;
  ownerUid?: string;
  vendorId: string;
  title: string;
  category: Exclude<ProductCategory, 'All'>;
  clipKind: ClipKind;
  durationSec: number;
  priceNaira: number;
  originalPriceNaira?: number;
  haggleFloorNaira: number;
  stockCount: number;
  sizesOrSpecs: string[];
  selectedSpec: string;
  caption: string;
  imageUrl?: string;
  photoUrls?: string[];
  videoUrl?: string;
  hasVideo?: boolean;
  fallbackTone: string;
  likes: number;
  liked?: boolean;
  saved?: boolean;
  saves: number;
  isBoosted?: boolean;
  isPublished?: boolean;
  sponsorTag?: string;
  detailChecks: DetailCheckEntry[];
  videoHighlights: string[];
}

export interface LiveChatMessage {
  id: string;
  senderUid?: string;
  user: string;
  text: string;
  bidNaira?: number;
  timestamp: string;
}

export interface LivePinnedProduct {
  id: string;
  clipId: string;
  title: string;
  vendorId: string;
  buyNowNaira: number;
  currentBidNaira: number;
  highestBidder: string;
  remainingUnits: number;
  imageUrl?: string;
}

export interface LiveRoom {
  id: string;
  ownerUid?: string;
  title: string;
  vendorId: string;
  viewers: number;
  isLive: boolean;
  sponsorName: string;
  sponsorPerk: string;
  coverImageUrl?: string;
  pinnedItem: LivePinnedProduct;
  chatMessages: LiveChatMessage[];
}

export interface DirectConversation {
  id: string;
  customerUid: string;
  customerName: string;
  customerAvatarUrl?: string;
  vendorId: string;
  vendorOwnerUid: string;
  vendorName: string;
  vendorAvatarUrl?: string;
  vendorInitials: string;
  vendorAccentHex: string;
  clipId?: string;
  clipTitle?: string;
  lastMessageText: string;
  lastSenderUid: string;
  updatedAtMs: number;
  updatedAtLabel: string;
}

export interface DirectChatMessage {
  id: string;
  conversationId: string;
  senderUid: string;
  senderRole: 'customer' | 'vendor';
  senderName: string;
  text: string;
  clipTitle?: string;
  timestampLabel: string;
}

export interface ReplayHighlight {
  id: string;
  title: string;
  vendorId: string;
  clipId: string;
  durationLabel: string;
  timestampTag: string;
  views: number;
  priceNaira: number;
  summary: string;
  imageUrl?: string;
}

export type HaggleStatus = 'Pending Vendor' | 'Countered' | 'Accepted' | 'Declined' | 'Expired';

export interface HaggleOffer {
  id: string;
  vendorId: string;
  buyerName: string;
  isBundle: boolean;
  items: {
    clipId: string;
    title: string;
    listPriceNaira: number;
    imageUrl?: string;
  }[];
  listTotalNaira: number;
  offerNaira: number;
  counterNaira?: number;
  note: string;
  status: HaggleStatus;
  expiresInHours: number;
  createdAt: string;
}

export type DeliveryStepIndex = 0 | 1 | 2 | 3; // 0: Escrow Held, 1: Dispatched, 2: In Transit, 3: Arrived / Confirm

export type ProblemReason = 'not_received' | 'wrong_item' | 'damaged' | 'not_as_shown';

export type AdminDisputeDecision = 'refund_buyer' | 'pay_vendor' | 'split';

export type EscrowStatus =
  | 'Held in Escrow'
  | 'Released to Vendor'
  | 'Dispute Review'
  | 'Refunded to Buyer'
  | 'Split Resolved';

export interface OrderProblemReport {
  reason: ProblemReason;
  note: string;
  photoUrls?: string[];
  videoUrl?: string;
  hasVideo?: boolean;
  openedAtMs: number;
  vendorReplyText?: string;
  vendorRepliedAtMs?: number;
}

export interface EscrowOrder {
  id: string;
  buyerUid?: string;
  vendorId: string;
  vendorOwnerUid?: string;
  buyerName: string;
  itemsSummary: string;
  itemSubtotalNaira: number;
  deliveryPartner: 'Gokada Express' | 'GIG Logistics' | 'Kwik Rider';
  deliveryFeeNaira: number;
  platformCommissionNaira: number; // 2.5% Sophia fee
  totalPaidNaira: number;
  riderName: string;
  riderPlate: string;
  routeLabel: string;
  etaLabel: string;
  stepIndex: DeliveryStepIndex;
  deliveryCode: string;
  deliveredAtMs?: number;
  autoReleasePausedAtMs?: number;
  escrowStatus: EscrowStatus;
  problemReport?: OrderProblemReport;
  adminDecision?: AdminDisputeDecision;
  adminNote?: string;
  payoutSplitBuyerNaira?: number;
  payoutSplitVendorNaira?: number;
  resolvedAtMs?: number;
  createdAt: string;
  trackingCode: string;
}

export interface CartItem {
  clipId: string;
  vendorId: string;
  title: string;
  spec: string;
  priceNaira: number;
  quantity: number;
  imageUrl?: string;
  fromHaggleId?: string;
}

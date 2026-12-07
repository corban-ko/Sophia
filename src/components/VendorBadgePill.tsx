import React from 'react';
import { Award, BadgeCheck, Sparkles } from 'lucide-react';
import { Vendor } from '../types/sophia';
import { DEFAULT_NEW_SELLER_LIMIT_NAIRA } from '../services/sophiaTrustOrdersService';

export interface VendorTrustInfo {
  isVerified: boolean;
  isTrusted: boolean;
  isNewSeller: boolean;
  orderLimitNaira: number | null;
}

export function getVendorTrustState(
  vendor?: Vendor | null,
  newSellerLimitNaira: number = DEFAULT_NEW_SELLER_LIMIT_NAIRA
): VendorTrustInfo {
  if (!vendor) {
    return {
      isVerified: false,
      isTrusted: false,
      isNewSeller: true,
      orderLimitNaira: newSellerLimitNaira,
    };
  }
  const isVerified = vendor.verificationStatus === 'verified';
  const lostDisputes = vendor.lostDisputesCount ?? 0;
  const isTrusted = vendor.completedOrders >= 10 && lostDisputes === 0;
  const isNewSeller = !isVerified && !isTrusted;

  return {
    isVerified,
    isTrusted,
    isNewSeller,
    orderLimitNaira: isNewSeller ? newSellerLimitNaira : null,
  };
}

interface VendorBadgePillProps {
  vendor?: Vendor | null;
  newSellerLimitNaira?: number;
  compact?: boolean;
  darkSurface?: boolean;
}

export const VendorBadgePill: React.FC<VendorBadgePillProps> = ({
  vendor,
  newSellerLimitNaira = DEFAULT_NEW_SELLER_LIMIT_NAIRA,
  compact = false,
  darkSurface = false,
}) => {
  const { isVerified, isTrusted, isNewSeller } = getVendorTrustState(
    vendor,
    newSellerLimitNaira
  );

  return (
    <span className="inline-flex items-center flex-wrap gap-1 align-middle">
      {isVerified && (
        <span
          title="Verified phone and ID"
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold leading-none whitespace-nowrap ${
            darkSurface
              ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/30'
              : 'bg-[#0D7A5F]/12 dark:bg-emerald-500/20 text-[#0D7A5F] dark:text-emerald-300'
          }`}
        >
          <BadgeCheck className="w-3 h-3 shrink-0" />
          <span>Verified</span>
        </span>
      )}

      {isTrusted && (!compact || !isVerified) && (
        <span
          title="Trusted: 10+ completed orders with no lost problems"
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold leading-none whitespace-nowrap ${
            darkSurface
              ? 'bg-sky-500/25 text-sky-200 border border-sky-400/30'
              : 'bg-sky-500/12 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300'
          }`}
        >
          <Award className="w-3 h-3 shrink-0" />
          <span>Trusted</span>
        </span>
      )}

      {isNewSeller && (
        <span
          title={`New seller (max ₦${newSellerLimitNaira.toLocaleString('en-NG')} per order)`}
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold leading-none whitespace-nowrap ${
            darkSurface
              ? 'bg-amber-500/25 text-amber-200 border border-amber-400/30'
              : 'bg-amber-500/15 text-[#B45309] dark:text-amber-300'
          }`}
        >
          <Sparkles className="w-3 h-3 shrink-0" />
          <span>New seller</span>
        </span>
      )}
    </span>
  );
};

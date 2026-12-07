import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Camera,
  Check,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  UserPlus,
  X,
} from 'lucide-react';
import { AccountType, ProductCategory, UserAccountProfile } from '../types/sophia';
import { compressImageFile } from '../utils/mediaStorage';

interface AuthOnboardingModalProps {
  isOpen: boolean;
  mode: 'welcome' | 'login' | 'complete_profile';
  initialRole: AccountType;
  authEmail?: string;
  authDisplayName?: string;
  existingProfile?: UserAccountProfile | null;
  busy: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onStartGoogleSignIn: (role: AccountType) => void;
  onCompleteProfile: (payload: {
    displayName: string;
    accountType: AccountType;
    city: string;
    phone?: string;
    avatarUrl?: string;
    vendorDetails?: {
      shopName: string;
      neighborhood: string;
      category: Exclude<ProductCategory, 'All'>;
      bio: string;
      accentHex: string;
    };
  }) => void;
}

const CITY_CHIPS = [
  'Lekki, Lagos',
  'Yaba, Lagos',
  'Ikeja, Lagos',
  'Surulere, Lagos',
  'Wuse II, Abuja',
];

const ACCENT_SWATCHES = ['#0D7A5F', '#D97706', '#2563EB', '#9333EA', '#E11D48'];

export const AuthOnboardingModal: React.FC<AuthOnboardingModalProps> = ({
  isOpen,
  mode,
  initialRole,
  authEmail,
  authDisplayName,
  existingProfile,
  busy,
  errorMessage,
  onClose,
  onStartGoogleSignIn,
  onCompleteProfile,
}) => {
  const [selectedRole, setSelectedRole] = useState<AccountType>(initialRole);
  const [displayName, setDisplayName] = useState(authDisplayName || existingProfile?.displayName || '');
  const [city, setCity] = useState(existingProfile?.city || 'Lekki, Lagos');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(existingProfile?.avatarUrl);
  const [avatarUploadError, setAvatarUploadError] = useState<string | null>(null);
  const [shopName, setShopName] = useState('');
  const [neighborhood, setNeighborhood] = useState('Lekki Phase 1');
  const [category, setCategory] = useState<Exclude<ProductCategory, 'All'>>('Fashion');
  const [bio, setBio] = useState('');
  const [accentHex, setAccentHex] = useState('#0D7A5F');

  useEffect(() => {
    setSelectedRole(initialRole);
  }, [initialRole]);

  useEffect(() => {
    if (authDisplayName && !displayName) {
      setDisplayName(authDisplayName);
    } else if (existingProfile?.displayName && !displayName) {
      setDisplayName(existingProfile.displayName);
    }
    if (existingProfile?.city) {
      setCity(existingProfile.city);
    }
    if (existingProfile?.avatarUrl && !avatarUrl) {
      setAvatarUrl(existingProfile.avatarUrl);
    }
  }, [authDisplayName, existingProfile, displayName, avatarUrl]);

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarUploadError(null);
    try {
      const compressed = await compressImageFile(file, 280, 0.8);
      setAvatarUrl(compressed);
    } catch (err) {
      setAvatarUploadError(
        err instanceof Error ? err.message : 'Could not load that image. Please pick JPG or PNG.'
      );
    }
  };

  const handleSubmitProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    onCompleteProfile({
      displayName: displayName.trim(),
      accountType: selectedRole,
      city: city.trim() || 'Lekki, Lagos',
      phone: phone.trim() || undefined,
      avatarUrl,
      vendorDetails:
        selectedRole === 'vendor'
          ? {
              shopName: shopName.trim() || `${displayName.trim()}'s Shop`,
              neighborhood: neighborhood.trim() || city.trim() || 'Lekki Phase 1',
              category,
              bio:
                bio.trim() ||
                `Friendly ${category.toLowerCase()} store in ${neighborhood.trim() || 'Lagos'} with Escrow protection.`,
              accentHex,
            }
          : undefined,
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create Sophia Account or Login"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={mode === 'complete_profile' ? undefined : onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-lg bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-[#EFECE6] dark:border-[#252521] flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7A5F] dark:text-emerald-400 mb-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {mode === 'complete_profile'
                      ? 'Almost Done — Finish Your Profile'
                      : mode === 'welcome'
                      ? 'Welcome to Sophia'
                      : 'Sign In or Create Account'}
                  </span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#141413] dark:text-[#F5F4F0]">
                  {mode === 'complete_profile'
                    ? selectedRole === 'vendor'
                      ? 'Set Up Your Vendor Shop'
                      : 'Create Your Customer Account'
                    : 'Choose Customer or Vendor Login'}
                </h2>
              </div>

              {mode !== 'complete_profile' && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close account modal"
                  className="min-w-[40px] min-h-[40px] rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] flex items-center justify-center text-[#6B6860] dark:text-[#9C988E] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-5">
              {errorMessage && (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 font-medium">
                  {errorMessage}
                </div>
              )}

              {mode !== 'complete_profile' ? (
                <>
                  <p className="text-sm text-[#4A4945] dark:text-[#D4D1C8]">
                    Just got to Sophia? Pick how you want to use the app and create your free account in seconds!
                  </p>

                  {/* Customer vs Vendor Role Picker */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedRole('customer')}
                      className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                        selectedRole === 'customer'
                          ? 'border-[#0D7A5F] bg-[#0D7A5F]/8 dark:bg-emerald-500/12'
                          : 'border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] hover:border-[#C9C5BC] dark:hover:border-[#3D3D37]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2.5">
                        <div className="w-10 h-10 rounded-xl bg-[#0D7A5F] text-white flex items-center justify-center">
                          <ShoppingBag className="w-5 h-5" />
                        </div>
                        {selectedRole === 'customer' && (
                          <span className="w-6 h-6 rounded-full bg-[#0D7A5F] text-white flex items-center justify-center">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <p className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0]">
                        Customer Login
                      </p>
                      <p className="text-xs text-[#6B6860] dark:text-[#9C988E] mt-1 leading-relaxed">
                        Scroll clips, send haggle offers, join shop clubs, and pay safely with escrow.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedRole('vendor')}
                      className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                        selectedRole === 'vendor'
                          ? 'border-[#D97706] bg-[#D97706]/8 dark:bg-amber-500/12'
                          : 'border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] hover:border-[#C9C5BC] dark:hover:border-[#3D3D37]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2.5">
                        <div className="w-10 h-10 rounded-xl bg-[#D97706] text-white flex items-center justify-center">
                          <Store className="w-5 h-5" />
                        </div>
                        {selectedRole === 'vendor' && (
                          <span className="w-6 h-6 rounded-full bg-[#D97706] text-white flex items-center justify-center">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <p className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0]">
                        Vendor Login
                      </p>
                      <p className="text-xs text-[#6B6860] dark:text-[#9C988E] mt-1 leading-relaxed">
                        Post items to the feed, accept deals, and see everything you posted in <strong>Me</strong>.
                      </p>
                    </button>
                  </div>

                  {/* Google Account Creation / Login CTA */}
                  <div className="space-y-3 pt-1">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      disabled={busy}
                      onClick={() => onStartGoogleSignIn(selectedRole)}
                      className={`w-full min-h-[48px] px-5 py-3 rounded-2xl text-white text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60 ${
                        selectedRole === 'vendor'
                          ? 'bg-[#D97706] hover:bg-[#B45309]'
                          : 'bg-[#0D7A5F] hover:bg-[#0A634D]'
                      }`}
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>
                        {busy
                          ? 'Opening Google Sign-In...'
                          : selectedRole === 'vendor'
                          ? 'Create / Login as Vendor with Google'
                          : 'Create / Login as Customer with Google'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </motion.button>

                    <button
                      type="button"
                      onClick={onClose}
                      className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] transition-colors cursor-pointer"
                    >
                      Just look around the feed first (Guest)
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-[#6B6860] dark:text-[#9C988E] bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#EFECE6] dark:border-[#252521] rounded-xl p-3">
                    <ShieldCheck className="w-4 h-4 text-[#0D7A5F] dark:text-emerald-400 shrink-0" />
                    <span>
                      Your account saves your posts, favorite clips, and vendor shop safely across visits.
                    </span>
                  </div>
                </>
              ) : (
                <form onSubmit={handleSubmitProfile} className="space-y-4">
                  {authEmail && (
                    <div className="text-xs px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#EFECE6] dark:border-[#252521] text-[#4A4945] dark:text-[#D4D1C8] flex items-center justify-between gap-2">
                      <span>Signed in as <strong>{authEmail}</strong></span>
                      <span className="font-semibold text-[#0D7A5F] dark:text-emerald-400 capitalize">
                        {selectedRole}
                      </span>
                    </div>
                  )}

                  {/* Quick role toggle even during setup */}
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F2F0EB] dark:bg-[#22221F] border border-[#E7E5E0] dark:border-[#2B2B27]">
                    <button
                      type="button"
                      onClick={() => setSelectedRole('customer')}
                      className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        selectedRole === 'customer'
                          ? 'bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0] shadow-xs'
                          : 'text-[#6B6860] dark:text-[#9C988E]'
                      }`}
                    >
                      Customer Account
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedRole('vendor')}
                      className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        selectedRole === 'vendor'
                          ? 'bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0] shadow-xs'
                          : 'text-[#6B6860] dark:text-[#9C988E]'
                      }`}
                    >
                      Vendor Account
                    </button>
                  </div>

                  {/* Profile Picture Upload (Both Customer & Vendor) */}
                  <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#E7E5E0] dark:border-[#2B2B27]">
                    <div
                      className="w-14 h-14 rounded-2xl text-white font-display font-bold text-lg flex items-center justify-center shrink-0 overflow-hidden border border-black/10 dark:border-white/10"
                      style={{ backgroundColor: selectedRole === 'vendor' ? accentHex : '#0D7A5F' }}
                    >
                      {avatarUrl ? (
                        <img src={avatarUrl} alt="Profile preview" className="w-full h-full object-cover" />
                      ) : (
                        (displayName.trim().slice(0, 2) || 'SP').toUpperCase()
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="text-xs font-semibold text-[#141413] dark:text-[#F5F4F0]">
                        Profile Picture (Optional)
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="min-h-[34px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center gap-1.5 cursor-pointer">
                          <Camera className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                          <span>{avatarUrl ? 'Change Photo' : 'Add Photo'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleAvatarFileChange}
                            className="sr-only"
                          />
                        </label>
                        {avatarUrl && (
                          <button
                            type="button"
                            onClick={() => setAvatarUrl(undefined)}
                            className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      {avatarUploadError && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-400">{avatarUploadError}</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                      Your Name / Nickname
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Faith Kate"
                      maxLength={60}
                      required
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0] focus:outline-none focus:border-[#0D7A5F]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                      <span>City / Area</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-1.5">
                      {CITY_CHIPS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            setCity(c);
                            setNeighborhood(c.split(',')[0].trim());
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                            city === c
                              ? 'border-[#0D7A5F] bg-[#0D7A5F] text-white'
                              : 'border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#4A4945] dark:text-[#D4D1C8]'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Lekki, Lagos"
                      maxLength={60}
                      required
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                    />
                  </div>

                  {selectedRole === 'vendor' && (
                    <div className="p-4 rounded-2xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#E7E5E0] dark:border-[#2B2B27] space-y-3">
                      <p className="text-xs font-bold text-[#D97706] dark:text-amber-400 uppercase tracking-wide">
                        Your Vendor Shop Details
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                            Shop Name
                          </label>
                          <input
                            type="text"
                            value={shopName}
                            onChange={(e) => setShopName(e.target.value)}
                            placeholder="e.g. Faith Styles Lagos"
                            maxLength={60}
                            required
                            className="w-full min-h-[40px] px-3 py-1.5 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0]"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                            Main Category
                          </label>
                          <select
                            value={category}
                            onChange={(e) =>
                              setCategory(e.target.value as Exclude<ProductCategory, 'All'>)
                            }
                            className="w-full min-h-[40px] px-3 py-1.5 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0]"
                          >
                            <option value="Fashion">Fashion</option>
                            <option value="Thrift">Thrift</option>
                            <option value="Beauty">Beauty</option>
                            <option value="Accessories">Accessories</option>
                            <option value="Gadgets">Gadgets</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                            Neighborhood
                          </label>
                          <input
                            type="text"
                            value={neighborhood}
                            onChange={(e) => setNeighborhood(e.target.value)}
                            placeholder="e.g. Yaba"
                            maxLength={50}
                            required
                            className="w-full min-h-[40px] px-3 py-1.5 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0]"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                            Shop Badge Color
                          </label>
                          <div className="flex items-center gap-2 h-[40px]">
                            {ACCENT_SWATCHES.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                onClick={() => setAccentHex(hex)}
                                style={{ backgroundColor: hex }}
                                aria-label={`Select color ${hex}`}
                                className={`w-7 h-7 rounded-full cursor-pointer flex items-center justify-center ${
                                  accentHex === hex
                                    ? 'ring-2 ring-offset-2 ring-[#141413] dark:ring-[#F5F4F0] dark:ring-offset-[#0C0C0B]'
                                    : ''
                                }`}
                              >
                                {accentHex === hex && <Check className="w-3.5 h-3.5 text-white" />}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                          Short Shop Intro
                        </label>
                        <input
                          type="text"
                          value={bio}
                          onChange={(e) => setBio(e.target.value)}
                          placeholder="What makes your items awesome?"
                          maxLength={240}
                          className="w-full min-h-[40px] px-3 py-1.5 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0]"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                      Phone Number (Optional — Private)
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+234 803 ..."
                      maxLength={30}
                      className="w-full min-h-[40px] px-3.5 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#141413] dark:bg-[#F5F4F0] hover:bg-[#2B2B29] dark:hover:bg-[#E2E0D8] text-white dark:text-[#141413] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {busy
                      ? 'Saving Account...'
                      : selectedRole === 'vendor'
                      ? 'Create Vendor Account & Open Me'
                      : 'Create Customer Account'}
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

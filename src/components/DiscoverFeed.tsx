import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bookmark,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Film,
  Heart,
  Layers,
  MapPin,
  MessageCircle,
  MessageSquare,
  Pause,
  Play,
  Plus,
  Search,
  Share2,
  ShoppingBag,
  SlidersHorizontal,
  Tag,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { formatNaira } from '../data/mockSophiaData';
import { ProductCategory, ProductClip, Vendor } from '../types/sophia';
import { MediaFrame } from './MediaFrame';
import { VendorBadgePill } from './VendorBadgePill';

type MediaSlide =
  | { id: string; type: 'video'; url: string; poster?: string; label: string }
  | { id: string; type: 'image'; url: string; label: string };

const buildClipSlides = (clip: ProductClip): MediaSlide[] => {
  const photos =
    clip.photoUrls && clip.photoUrls.length > 0
      ? clip.photoUrls.filter(Boolean)
      : clip.imageUrl
      ? [clip.imageUrl]
      : [];
  const slides: MediaSlide[] = [];
  if (clip.videoUrl) {
    slides.push({
      id: `${clip.id}-video`,
      type: 'video',
      url: clip.videoUrl,
      poster: photos[0] || clip.imageUrl,
      label: 'Video',
    });
  }
  photos.forEach((url, index) => {
    slides.push({
      id: `${clip.id}-photo-${index}`,
      type: 'image',
      url,
      label: `Photo ${index + 1}`,
    });
  });
  if (slides.length === 0) {
    slides.push({
      id: `${clip.id}-fallback`,
      type: 'image',
      url: '',
      label: 'Preview',
    });
  }
  return slides;
};

const CATEGORIES: { id: ProductCategory; label: string }[] = [
  { id: 'All', label: 'All Drops' },
  { id: 'Fashion', label: 'Clothes' },
  { id: 'Thrift', label: 'Thrift' },
  { id: 'Beauty', label: 'Beauty' },
  { id: 'Accessories', label: 'Bags' },
  { id: 'Gadgets', label: 'Gadgets' },
];

interface FloatingHeart {
  id: number;
  x: number;
  y: number;
}

interface DiscoverFeedProps {
  clips: ProductClip[];
  vendors: Vendor[];
  selectedCategory: ProductCategory;
  onSelectCategory: (cat: ProductCategory) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  activeClipId: string;
  onSelectClip: (clipId: string) => void;
  onSelectSpec: (clipId: string, spec: string) => void;
  onToggleLike: (clipId: string, forceLike?: boolean) => void;
  onToggleFollow: (vendorId: string) => void;
  onToggleSaveClip: (clip: ProductClip) => void;
  savedClipIds: string[];
  lowDataMode: boolean;
  isOffline: boolean;
  newSellerLimitNaira: number;
  onToggleLowDataMode: () => void;
  onBuyNow: (clip: ProductClip) => void;
  onOpenHaggle: (clip: ProductClip) => void;
  onToggleBundleItem: (clip: ProductClip) => void;
  bundleClipIds: string[];
  onOpenBundleHaggle: () => void;
  onOpenVendorCommunity: (vendorId: string) => void;
  onOpenProfile: (vendorId: string) => void;
  onOpenVendorChat: (vendorId: string, clip?: ProductClip) => void;
  onRequestDetailCheck: (clipId: string, question: string) => void;
  onOpenShare: (clip: ProductClip) => void;
  themeToggle?: React.ReactNode;
  accountButton?: React.ReactNode;
}

export const DiscoverFeed: React.FC<DiscoverFeedProps> = ({
  clips,
  vendors,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  activeClipId,
  onSelectClip,
  onSelectSpec,
  onToggleLike,
  onToggleFollow,
  onToggleSaveClip,
  savedClipIds,
  lowDataMode,
  isOffline,
  newSellerLimitNaira,
  onToggleLowDataMode,
  onBuyNow,
  onOpenHaggle,
  onToggleBundleItem,
  bundleClipIds,
  onOpenBundleHaggle,
  onOpenVendorCommunity,
  onOpenProfile,
  onOpenVendorChat,
  onRequestDetailCheck,
  onOpenShare,
  themeToggle,
  accountButton,
}) => {
  const [isPlaying, setIsPlaying] = useState(!lowDataMode);
  const [isMuted, setIsMuted] = useState(true);
  const [progressSec, setProgressSec] = useState(3);
  const [detailQuestion, setDetailQuestion] = useState('');
  const [showDetailSheet, setShowDetailSheet] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [floatingHearts, setFloatingHearts] = useState<FloatingHeart[]>([]);
  const [hasScrolledOnce, setHasScrolledOnce] = useState(false);
  const [activeSlideByClip, setActiveSlideByClip] = useState<Record<string, number>>({});
  const [unblockedLowDataVideoIds, setUnblockedLowDataVideoIds] = useState<Record<string, boolean>>({});
  const [visibleCardIds, setVisibleCardIds] = useState<Record<string, boolean>>(() =>
    clips[0] ? { [clips[0].id]: true } : {}
  );

  const feedScrollRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const horizontalTrackRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const lastTapRef = useRef<number>(0);
  const pointerDragRef = useRef<{
    clipId: string;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  } | null>(null);
  const touchGestureRef = useRef<{
    clipId: string;
    startX: number;
    startY: number;
    startSlide: number;
  } | null>(null);

  const filteredClips = clips.filter((clip) => {
    const vendor = vendors.find((v) => v.id === clip.vendorId);
    const matchesCategory = selectedCategory === 'All' || clip.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      clip.title.toLowerCase().includes(q) ||
      clip.caption.toLowerCase().includes(q) ||
      (vendor &&
        (vendor.name.toLowerCase().includes(q) || vendor.neighborhood.toLowerCase().includes(q)));
    return matchesCategory && matchesQuery;
  });

  const activeClip =
    filteredClips.find((c) => c.id === activeClipId) || filteredClips[0] || clips[0];
  const activeIndex = filteredClips.findIndex((c) => c.id === activeClip?.id);
  const activeVendor = vendors.find((v) => v.id === activeClip?.vendorId);
  const activeClipSlides = activeClip ? buildClipSlides(activeClip) : [];
  const activeClipSlideIdx = activeClip
    ? Math.min(activeSlideByClip[activeClip.id] || 0, Math.max(0, activeClipSlides.length - 1))
    : 0;
  const activeClipCurrentSlide = activeClipSlides[activeClipSlideIdx];

  const scrollToSlide = (clipId: string, slideIdx: number, totalSlides: number) => {
    if (totalSlides <= 0) return;
    const clamped = Math.max(0, Math.min(totalSlides - 1, slideIdx));
    setActiveSlideByClip((prev) => ({ ...prev, [clipId]: clamped }));
    const track = horizontalTrackRefs.current[clipId];
    if (track) {
      track.scrollTo({ left: clamped * track.clientWidth, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    setProgressSec(2);
    if (lowDataMode) {
      setIsPlaying(Boolean(activeClip && unblockedLowDataVideoIds[activeClip.id]));
    }
  }, [activeClip?.id, lowDataMode, unblockedLowDataVideoIds]);

  useEffect(() => {
    Object.entries(videoRefs.current).forEach(([cid, videoEl]) => {
      if (!videoEl) return;
      const clipObj = filteredClips.find((c) => c.id === cid);
      const slides = clipObj ? buildClipSlides(clipObj) : [];
      const slideIdx = Math.min(activeSlideByClip[cid] || 0, Math.max(0, slides.length - 1));
      const onVideoSlide = slides[slideIdx]?.type === 'video';
      const allowedInLowData = !lowDataMode || Boolean(unblockedLowDataVideoIds[cid]);
      const shouldPlay =
        cid === activeClip?.id && isPlaying && onVideoSlide && allowedInLowData;
      videoEl.muted = isMuted;
      if (shouldPlay) {
        void videoEl.play().catch(() => {
          // Autoplay blocked until user interaction
        });
      } else {
        videoEl.pause();
      }
    });
  }, [
    activeClip?.id,
    isPlaying,
    isMuted,
    activeSlideByClip,
    filteredClips,
    lowDataMode,
    unblockedLowDataVideoIds,
  ]);

  useEffect(() => {
    if (!isPlaying || !activeClip) return;
    if (lowDataMode && !unblockedLowDataVideoIds[activeClip.id]) return;
    if (activeClipCurrentSlide?.type === 'video') return;
    const timer = window.setInterval(() => {
      setProgressSec((prev) => (prev >= activeClip.durationSec ? 1 : prev + 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, activeClip, activeClipCurrentSlide?.type, lowDataMode, unblockedLowDataVideoIds]);

  useEffect(() => {
    const container = feedScrollRef.current;
    if (!container || filteredClips.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const newlyVisible: string[] = [];
        for (const entry of entries) {
          const clipId = entry.target.getAttribute('data-clip-id');
          if (!clipId) continue;
          if (entry.isIntersecting) {
            newlyVisible.push(clipId);
          }
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            if (clipId !== activeClipId) {
              setHasScrolledOnce(true);
              onSelectClip(clipId);
            }
          }
        }
        if (newlyVisible.length > 0) {
          setVisibleCardIds((prev) => {
            let changed = false;
            const next = { ...prev };
            newlyVisible.forEach((id) => {
              if (!next[id]) {
                next[id] = true;
                changed = true;
              }
            });
            return changed ? next : prev;
          });
        }
      },
      {
        root: container,
        threshold: [0.05, 0.6],
      }
    );

    filteredClips.forEach((clip) => {
      const el = cardRefs.current[clip.id];
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [filteredClips, activeClipId, onSelectClip]);

  const scrollToClip = (clipId: string) => {
    setHasScrolledOnce(true);
    onSelectClip(clipId);
    const el = cardRefs.current[clipId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleStepClip = (dir: -1 | 1) => {
    if (filteredClips.length === 0) return;
    const nextIdx = Math.max(0, Math.min(filteredClips.length - 1, activeIndex + dir));
    scrollToClip(filteredClips[nextIdx].id);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleStepClip(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleStepClip(-1);
      } else if (e.key === 'ArrowRight' && activeClip && activeClipSlides.length > 1) {
        e.preventDefault();
        scrollToSlide(activeClip.id, activeClipSlideIdx + 1, activeClipSlides.length);
      } else if (e.key === 'ArrowLeft' && activeClip && activeClipSlides.length > 1) {
        e.preventDefault();
        scrollToSlide(activeClip.id, activeClipSlideIdx - 1, activeClipSlides.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const spawnHeart = (x: number, y: number) => {
    const id = Date.now() + Math.random();
    setFloatingHearts((prev) => [...prev, { id, x, y }]);
    window.setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => h.id !== id));
    }, 850);
  };

  const handleVideoSurfaceTap = (e: React.MouseEvent<HTMLDivElement>, clip: ProductClip) => {
    const now = Date.now();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (now - lastTapRef.current < 280) {
      // Double tap -> Heart burst!
      onToggleLike(clip.id, true);
      spawnHeart(x, y);
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
      setIsPlaying((p) => !p);
    }
  };

  const handleSubmitDetailCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailQuestion.trim() || !activeClip) return;
    onRequestDetailCheck(activeClip.id, detailQuestion.trim());
    setDetailQuestion('');
  };

  return (
    <section className="space-y-3 lg:space-y-4">
      {/* Slim Category & Search Bar right above the immediate video feed */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 flex-1">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <motion.button
                key={cat.id}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => onSelectCategory(cat.id)}
                className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413]'
                    : 'bg-[#F2F0EB] dark:bg-[#161614] text-[#4A4945] dark:text-[#D4D1C8] hover:bg-[#E7E4DC] dark:hover:bg-[#22221F] hover:text-[#141413] dark:hover:text-white'
                }`}
              >
                {cat.label}
              </motion.button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:block relative w-56 lg:w-64">
            <Search className="w-4 h-4 text-[#78756E] dark:text-[#9C988E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Find clothes, shoes, tech..."
              aria-label="Search Lagos vendors and products"
              className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-xs bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl text-[#141413] dark:text-[#F5F4F0] placeholder:text-[#8E8B84] dark:placeholder:text-[#78756E] focus:outline-none focus:border-[#0D7A5F]"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowMobileSearch((v) => !v)}
            aria-label="Find items"
            className="md:hidden min-h-[40px] min-w-[40px] rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] flex items-center justify-center text-[#141413] dark:text-[#F5F4F0] cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleLowDataMode}
            title="Low-data mode saves mobile data"
            className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
              lowDataMode
                ? 'border-[#0D7A5F] bg-[#0D7A5F]/12 text-[#0D7A5F] dark:text-emerald-300'
                : 'border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] text-[#6B6860] dark:text-[#9C988E]'
            }`}
          >
            <span>{lowDataMode ? 'Low-Data: On' : 'Low-Data'}</span>
          </button>

          {accountButton}

          {themeToggle}

          {bundleClipIds.length > 0 && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={onOpenBundleHaggle}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#D97706] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#B45309] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Deal Bundle ({bundleClipIds.length})</span>
            </motion.button>
          )}
        </div>
      </div>

      {isOffline && (
        <div className="px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>You are offline. Open Me to view your saved items.</span>
        </div>
      )}

      {/* Expandable Mobile Search */}
      {showMobileSearch && (
        <div className="md:hidden relative">
          <Search className="w-4 h-4 text-[#78756E] dark:text-[#9C988E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Find jackets, bags, skincare, headphones..."
            className="w-full min-h-[44px] pl-10 pr-10 py-2 text-sm bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl text-[#141413] dark:text-[#F5F4F0]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[#6B6860] dark:text-[#9C988E]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {filteredClips.length === 0 ? (
        <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-10 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-[#141413] dark:text-[#F5F4F0]">
            Nothing matched &ldquo;{searchQuery}&rdquo;
          </p>
          <p className="text-sm text-[#6B6860] dark:text-[#9C988E]">
            Tap below to see all fun video drops again!
          </p>
          <button
            type="button"
            onClick={() => {
              onSelectCategory('All');
              onSearchChange('');
            }}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#141413] dark:bg-[#0D7A5F] text-white text-sm font-semibold hover:bg-[#2C2C2A] transition-colors cursor-pointer"
          >
            Show Everything
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* PRIMARY: TikTok-Style Vertical Snap-Scrolling Shoppable Feed */}
          <div className="lg:col-span-6 flex items-center justify-center gap-3">
            <div
              ref={feedScrollRef}
              className="w-full max-w-[460px] h-[calc(100dvh-180px)] min-h-[520px] max-h-[760px] overflow-y-auto snap-y snap-mandatory no-scrollbar rounded-3xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-[#141413] shadow-sm"
              aria-label="Shoppable short video feed"
            >
              {filteredClips.map((clip, idx) => {
                const vendor = vendors.find((v) => v.id === clip.vendorId);
                const isCurrent = clip.id === activeClip?.id;
                const inBundle = bundleClipIds.includes(clip.id);
                const slides = buildClipSlides(clip);
                const activeSlideIdx = Math.min(
                  activeSlideByClip[clip.id] || 0,
                  Math.max(0, slides.length - 1)
                );
                const activeSlide = slides[activeSlideIdx] || slides[0];
                const isCardVisible = isCurrent || Boolean(visibleCardIds[clip.id]);
                const videoTappedToLoad = !lowDataMode || Boolean(unblockedLowDataVideoIds[clip.id]);
                const isSaved = savedClipIds.includes(clip.id);

                return (
                  <div
                    key={clip.id}
                    ref={(el) => {
                      cardRefs.current[clip.id] = el;
                    }}
                    data-clip-id={clip.id}
                    className="relative w-full h-full snap-start snap-always shrink-0 overflow-hidden bg-[#141413]"
                  >
                    {/* Horizontal Swipeable Carousel of Video + Photos for this Post */}
                    <div
                      ref={(el) => {
                        horizontalTrackRefs.current[clip.id] = el;
                      }}
                      onScroll={(e) => {
                        const track = e.currentTarget;
                        const width = track.clientWidth;
                        if (!width) return;
                        const nextIdx = Math.max(
                          0,
                          Math.min(slides.length - 1, Math.round(track.scrollLeft / width))
                        );
                        setActiveSlideByClip((prev) =>
                          prev[clip.id] === nextIdx ? prev : { ...prev, [clip.id]: nextIdx }
                        );
                      }}
                      onTouchStart={(e) => {
                        const t = e.touches[0];
                        if (!t) return;
                        touchGestureRef.current = {
                          clipId: clip.id,
                          startX: t.clientX,
                          startY: t.clientY,
                          startSlide: activeSlideIdx,
                        };
                      }}
                      onTouchEnd={(e) => {
                        const gesture = touchGestureRef.current;
                        touchGestureRef.current = null;
                        if (!gesture || gesture.clipId !== clip.id) return;
                        const t = e.changedTouches[0];
                        if (!t) return;
                        const dx = t.clientX - gesture.startX;
                        const dy = t.clientY - gesture.startY;
                        // If on first slide (nothing to the left) and user swipes right deliberately, jump to next slide
                        if (
                          gesture.startSlide === 0 &&
                          slides.length > 1 &&
                          dx > 52 &&
                          Math.abs(dx) > Math.abs(dy) * 1.4
                        ) {
                          scrollToSlide(clip.id, 1, slides.length);
                        }
                      }}
                      onPointerDown={(e) => {
                        if (e.pointerType !== 'mouse' || slides.length <= 1) return;
                        pointerDragRef.current = {
                          clipId: clip.id,
                          startX: e.clientX,
                          startScrollLeft: e.currentTarget.scrollLeft,
                          moved: false,
                        };
                      }}
                      onPointerMove={(e) => {
                        const drag = pointerDragRef.current;
                        if (!drag || drag.clipId !== clip.id) return;
                        const dx = e.clientX - drag.startX;
                        if (Math.abs(dx) > 8) {
                          drag.moved = true;
                          e.currentTarget.scrollLeft = drag.startScrollLeft - dx;
                        }
                      }}
                      onPointerUp={(e) => {
                        const drag = pointerDragRef.current;
                        if (!drag || drag.clipId !== clip.id) return;
                        if (drag.moved) {
                          const track = e.currentTarget;
                          const width = track.clientWidth || 1;
                          const targetIdx = Math.round(track.scrollLeft / width);
                          scrollToSlide(clip.id, targetIdx, slides.length);
                          window.setTimeout(() => {
                            pointerDragRef.current = null;
                          }, 40);
                        } else {
                          pointerDragRef.current = null;
                        }
                      }}
                      onPointerCancel={() => {
                        pointerDragRef.current = null;
                      }}
                      className="w-full h-full flex flex-row overflow-x-auto snap-x snap-mandatory no-scrollbar touch-pan-x touch-pan-y select-none"
                      aria-label={`${clip.title} video and photos`}
                    >
                      {slides.map((slide) => {
                        const renderVideoHere =
                          slide.type === 'video' && isCardVisible && videoTappedToLoad;
                        return (
                          <div
                            key={slide.id}
                            onClick={(e) => {
                              if (pointerDragRef.current?.moved) return;
                              if (slide.type === 'video' && lowDataMode && !videoTappedToLoad) {
                                setUnblockedLowDataVideoIds((prev) => ({ ...prev, [clip.id]: true }));
                                setIsPlaying(true);
                                return;
                              }
                              handleVideoSurfaceTap(e, clip);
                            }}
                            className="relative w-full h-full shrink-0 snap-start snap-always overflow-hidden cursor-pointer"
                          >
                            {renderVideoHere ? (
                              <video
                                ref={(el) => {
                                  videoRefs.current[clip.id] = el;
                                }}
                                src={slide.url}
                                poster={slide.poster}
                                preload={lowDataMode ? 'none' : 'metadata'}
                                loop
                                playsInline
                                muted={isMuted}
                                onTimeUpdate={(e) => {
                                  if (!isCurrent) return;
                                  const v = e.currentTarget;
                                  if (v.duration && Number.isFinite(v.duration)) {
                                    setProgressSec(
                                      Math.max(
                                        1,
                                        Math.round((v.currentTime / v.duration) * clip.durationSec)
                                      )
                                    );
                                  }
                                }}
                                className="w-full h-full object-cover"
                              />
                            ) : isCardVisible ? (
                              <MediaFrame
                                src={slide.type === 'video' ? slide.poster : slide.url}
                                alt={`${clip.title} — ${slide.label}`}
                                fallbackTone={clip.fallbackTone}
                                fallbackLabel={clip.title}
                                lazy={true}
                                isLowDataMode={lowDataMode}
                                className="w-full h-full"
                                imgClassName={`w-full h-full object-cover transition-transform duration-1000 ${
                                  slide.type === 'image' && isCurrent && isPlaying
                                    ? 'scale-[1.02]'
                                    : 'scale-100'
                                }`}
                              />
                            ) : (
                              <div className="w-full h-full bg-[#1C1C1A]" />
                            )}

                            {/* Low-Data Mode Tap-to-Play Overlay on Video Slide */}
                            {slide.type === 'video' && lowDataMode && !videoTappedToLoad && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setUnblockedLowDataVideoIds((prev) => ({
                                    ...prev,
                                    [clip.id]: true,
                                  }));
                                  setIsPlaying(true);
                                }}
                                className="absolute inset-0 m-auto w-fit h-fit px-4 py-3 rounded-2xl bg-black/75 hover:bg-black/90 border border-white/25 text-white flex items-center gap-2.5 shadow-xl z-10 cursor-pointer"
                              >
                                <span className="w-9 h-9 rounded-full bg-[#0D7A5F] flex items-center justify-center shrink-0">
                                  <Play className="w-4 h-4 fill-white text-white ml-0.5" />
                                </span>
                                <span className="text-left">
                                  <span className="block text-xs font-bold">Tap to play video</span>
                                  <span className="block text-[10px] text-white/75">
                                    Low-data mode · Swipe for photos
                                  </span>
                                </span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Horizontal Slide Navigation Arrows (kept clear of right action rail) */}
                    {slides.length > 1 && activeSlideIdx > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          scrollToSlide(clip.id, activeSlideIdx - 1, slides.length);
                        }}
                        aria-label="Previous photo or video"
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 min-h-[40px] min-w-[40px] rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-sm text-white flex items-center justify-center border border-white/15 cursor-pointer"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                    )}

                    {slides.length > 1 && activeSlideIdx < slides.length - 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          scrollToSlide(clip.id, activeSlideIdx + 1, slides.length);
                        }}
                        aria-label="Next photo or video"
                        className="absolute right-14 top-1/2 -translate-y-1/2 z-10 min-h-[38px] min-w-[38px] rounded-full bg-black/50 hover:bg-black/75 backdrop-blur-sm text-white flex items-center justify-center border border-white/20 cursor-pointer"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    )}

                    {/* Double-Tap Heart Pop Animations */}
                    <AnimatePresence>
                      {isCurrent &&
                        floatingHearts.map((heart) => (
                          <motion.div
                            key={heart.id}
                            initial={{ scale: 0.4, opacity: 0, y: 0 }}
                            animate={{ scale: 1.5, opacity: 1, y: -48 }}
                            exit={{ scale: 1.9, opacity: 0, y: -90 }}
                            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                            style={{ left: heart.x - 24, top: heart.y - 24 }}
                            className="absolute pointer-events-none z-20"
                          >
                            <Heart className="w-12 h-12 fill-rose-500 text-rose-500 drop-shadow-lg" />
                          </motion.div>
                        ))}
                    </AnimatePresence>

                    {/* Gentle Friendly Scroll Hint on First Video */}
                    {idx === 0 && !hasScrolledOnce && filteredClips.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleStepClip(1)}
                        className="absolute top-20 left-1/2 -translate-x-1/2 z-10 px-3.5 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-white text-[11px] font-medium inline-flex items-center gap-1.5 hover:bg-black/75 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <span>
                          {slides.length > 1
                            ? 'Swipe across for video & photos · Up for next'
                            : 'Double-tap to love · Swipe up for next'}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    )}

                    {/* Top Video Progress, Carousel Segmented Bars & Audio Controls */}
                    <div className="absolute top-0 inset-x-0 p-4 bg-gradient-to-b from-black/75 via-black/25 to-transparent pointer-events-none">
                      {slides.length > 1 ? (
                        <div className="flex items-center gap-1.5 mb-2.5 pointer-events-auto">
                          {slides.map((s, sIdx) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                scrollToSlide(clip.id, sIdx, slides.length);
                              }}
                              aria-label={`View ${s.label}`}
                              className={`flex-1 h-1.5 rounded-full overflow-hidden transition-colors cursor-pointer ${
                                sIdx === activeSlideIdx
                                  ? 'bg-white'
                                  : sIdx < activeSlideIdx
                                  ? 'bg-white/70'
                                  : 'bg-white/30 hover:bg-white/50'
                              }`}
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="w-full h-1 bg-white/25 rounded-full overflow-hidden mb-2.5">
                          <div
                            className="h-full bg-white transition-all duration-500"
                            style={{
                              width: isCurrent
                                ? `${Math.min(100, (progressSec / clip.durationSec) * 100)}%`
                                : '0%',
                            }}
                          />
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 text-white pointer-events-auto">
                        <div className="text-xs font-medium tracking-tight text-white/95 truncate">
                          {clip.clipKind}
                          <span className="mx-1.5 text-white/50">·</span>
                          <span className="font-mono-num">
                            {idx + 1} of {filteredClips.length}
                          </span>
                          {clip.isBoosted && (
                            <>
                              <span className="mx-1.5 text-white/50">·</span>
                              <span className="text-amber-300">Featured Pick</span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {slides.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const next = (activeSlideIdx + 1) % slides.length;
                                scrollToSlide(clip.id, next, slides.length);
                              }}
                              className="min-h-[34px] px-2.5 rounded-full bg-black/55 backdrop-blur-sm text-[11px] font-semibold text-white hover:bg-black/75 inline-flex items-center gap-1 cursor-pointer"
                            >
                              {activeSlide.type === 'video' ? (
                                <Film className="w-3 h-3 text-emerald-300" />
                              ) : (
                                <Camera className="w-3 h-3 text-amber-300" />
                              )}
                              <span>
                                {activeSlide.label} ({activeSlideIdx + 1}/{slides.length})
                              </span>
                            </button>
                          )}
                          {activeSlide.type === 'video' && (
                            <>
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.9 }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setIsPlaying((p) => !p);
                                }}
                                aria-label={isPlaying ? 'Pause video' : 'Play video'}
                                className="min-h-[40px] min-w-[40px] rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center text-white hover:bg-black/65 cursor-pointer"
                              >
                                {isCurrent && isPlaying ? (
                                  <Pause className="w-4 h-4" />
                                ) : (
                                  <Play className="w-4 h-4" />
                                )}
                              </motion.button>
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.9 }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setIsMuted((m) => !m);
                                }}
                                aria-label={isMuted ? 'Turn sound on' : 'Mute sound'}
                                className="min-h-[40px] min-w-[40px] rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center text-white hover:bg-black/65 cursor-pointer"
                              >
                                {isMuted ? (
                                  <VolumeX className="w-4 h-4" />
                                ) : (
                                  <Volume2 className="w-4 h-4" />
                                )}
                              </motion.button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right-Edge Compact Action Rail */}
                    <div className="absolute right-2.5 bottom-36 flex flex-col items-center gap-1.5 z-10">
                      {vendor && (
                        <div className="relative mb-0.5">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            onClick={() => onOpenProfile(vendor.id)}
                            aria-label={`View ${vendor.name} profile, followers and posts`}
                            className="w-9 h-9 rounded-full border-[1.5px] border-white flex items-center justify-center text-white font-display font-bold text-[11px] shadow-md cursor-pointer overflow-hidden"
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
                          </motion.button>
                          <button
                            type="button"
                            onClick={() => onToggleFollow(vendor.id)}
                            aria-label={vendor.following ? 'Following seller' : 'Follow seller'}
                            className={`absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full flex items-center justify-center text-white shadow cursor-pointer ${
                              vendor.following ? 'bg-[#0D7A5F]' : 'bg-rose-600'
                            }`}
                          >
                            {vendor.following ? (
                              <Check className="w-2.5 h-2.5" />
                            ) : (
                              <Plus className="w-2.5 h-2.5" />
                            )}
                          </button>
                        </div>
                      )}

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.86 }}
                        onClick={() => onToggleLike(clip.id)}
                        aria-label="Love this item"
                        className="w-10 min-h-[38px] rounded-xl bg-black/50 backdrop-blur-md text-white flex flex-col items-center justify-center px-1 py-1 hover:bg-black/70 transition-colors cursor-pointer"
                      >
                        <Heart
                          className={`w-4 h-4 ${clip.liked ? 'fill-rose-500 text-rose-500' : 'text-white'}`}
                        />
                        <span className="text-[9px] font-mono-num leading-none mt-0.5">{clip.likes}</span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        onClick={() => {
                          onSelectClip(clip.id);
                          setShowDetailSheet(true);
                        }}
                        aria-label="Ask seller for a close-up"
                        className="w-10 min-h-[38px] rounded-xl bg-black/50 backdrop-blur-md text-white flex flex-col items-center justify-center px-1 py-1 hover:bg-black/70 transition-colors cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        <span className="text-[9px] leading-none mt-0.5">Ask</span>
                      </motion.button>

                      {vendor && (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          onClick={() => onOpenVendorChat(vendor.id, clip)}
                          aria-label={`Chat with ${vendor.name}`}
                          className="w-10 min-h-[38px] rounded-xl bg-black/50 backdrop-blur-md text-white flex flex-col items-center justify-center px-1 py-1 hover:bg-black/70 transition-colors cursor-pointer"
                        >
                          <MessageCircle className="w-4 h-4 text-emerald-300" />
                          <span className="text-[9px] leading-none mt-0.5">Chat</span>
                        </motion.button>
                      )}

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        onClick={() => onToggleBundleItem(clip)}
                        aria-label="Group items for a bundle deal"
                        className={`w-10 min-h-[38px] rounded-xl backdrop-blur-md flex flex-col items-center justify-center px-1 py-1 transition-colors cursor-pointer ${
                          inBundle
                            ? 'bg-[#D97706] text-white'
                            : 'bg-black/50 text-white hover:bg-black/70'
                        }`}
                      >
                        <Layers className="w-4 h-4" />
                        <span className="text-[9px] leading-none mt-0.5">
                          {inBundle ? 'Added' : 'Bundle'}
                        </span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        onClick={() => onToggleSaveClip(clip)}
                        aria-label={isSaved ? 'Remove from saved' : 'Save for offline'}
                        className={`w-10 min-h-[38px] rounded-xl backdrop-blur-md flex flex-col items-center justify-center px-1 py-1 transition-colors cursor-pointer ${
                          isSaved
                            ? 'bg-[#0D7A5F] text-white'
                            : 'bg-black/50 text-white hover:bg-black/70'
                        }`}
                      >
                        <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-white' : ''}`} />
                        <span className="text-[9px] leading-none mt-0.5">
                          {isSaved ? 'Saved' : 'Save'}
                        </span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        onClick={() => onOpenShare(clip)}
                        aria-label="Send to WhatsApp, Instagram, or TikTok"
                        className="w-10 min-h-[38px] rounded-xl bg-black/50 backdrop-blur-md text-white flex flex-col items-center justify-center px-1 py-1 hover:bg-black/70 transition-colors cursor-pointer"
                      >
                        <Share2 className="w-4 h-4" />
                        <span className="text-[9px] leading-none mt-0.5">Share</span>
                      </motion.button>
                    </div>

                    {/* Bottom Measured Contrast Scrim: Price, Seller, & Big Friendly Buttons */}
                    <div className="absolute bottom-0 inset-x-0 p-4 sm:p-5 pt-16 bg-gradient-to-t from-black/95 via-black/65 to-transparent text-white">
                      <div className="pr-12 space-y-1.5">
                        {vendor && (
                          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs">
                            <button
                              type="button"
                              onClick={() => onOpenVendorCommunity(vendor.id)}
                              className="font-semibold text-white hover:underline cursor-pointer"
                            >
                              {vendor.name}
                            </button>
                            <VendorBadgePill
                              vendor={vendor}
                              newSellerLimitNaira={newSellerLimitNaira}
                              compact
                              darkSurface
                            />
                            <span className="text-white/50">·</span>
                            <span className="text-white/85 inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-emerald-400" />
                              {vendor.neighborhood}
                            </span>
                          </div>
                        )}

                        <h2 className="font-display text-lg font-bold leading-snug text-white line-clamp-2">
                          {clip.title}
                        </h2>

                        <p className="text-xs text-white/80 line-clamp-2 leading-relaxed">
                          {clip.caption}
                        </p>

                        <div className="flex items-baseline flex-wrap gap-x-2.5 gap-y-1 pt-0.5">
                          <span className="font-mono-num text-2xl font-bold text-white">
                            {formatNaira(clip.priceNaira)}
                          </span>
                          {clip.originalPriceNaira && (
                            <span className="font-mono-num text-xs text-white/60 line-through">
                              {formatNaira(clip.originalPriceNaira)}
                            </span>
                          )}
                          <span className="text-[11px] text-white/80">
                            {clip.selectedSpec} · {clip.stockCount} left
                          </span>
                        </div>
                      </div>

                      {/* Immediate Shoppable Action Row */}
                      <div className="mt-3 grid grid-cols-12 gap-2">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => onBuyNow(clip)}
                          className="col-span-6 min-h-[46px] px-3 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <ShoppingBag className="w-4 h-4 shrink-0" />
                          <span>Buy Safe</span>
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => onOpenHaggle(clip)}
                          className="col-span-4 min-h-[46px] px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 border border-white/20 transition-colors cursor-pointer"
                        >
                          <Tag className="w-4 h-4 shrink-0" />
                          <span>Offer Price</span>
                        </motion.button>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectClip(clip.id);
                            setShowDetailSheet(true);
                          }}
                          aria-label="Pick size or ask seller"
                          className="col-span-2 min-h-[46px] rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white flex items-center justify-center border border-white/20 transition-colors cursor-pointer lg:hidden"
                        >
                          <SlidersHorizontal className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => vendor && onOpenVendorCommunity(vendor.id)}
                          aria-label="Open seller club"
                          className="hidden lg:flex col-span-2 min-h-[46px] rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white items-center justify-center border border-white/20 transition-colors cursor-pointer"
                        >
                          <Users className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Vertical Scroll Arrows beside the TikTok reel */}
            <div className="hidden sm:flex flex-col items-center gap-2 shrink-0">
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => handleStepClip(-1)}
                disabled={activeIndex <= 0}
                aria-label="Previous video"
                className="min-h-[46px] min-w-[46px] rounded-full border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] disabled:opacity-40 flex items-center justify-center text-[#141413] dark:text-[#F5F4F0] shadow-sm transition-colors cursor-pointer"
              >
                <ChevronUp className="w-5 h-5" />
              </motion.button>
              <span className="text-xs font-mono-num font-semibold text-[#6B6860] dark:text-[#9C988E]">
                {activeIndex + 1}/{filteredClips.length}
              </span>
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => handleStepClip(1)}
                disabled={activeIndex >= filteredClips.length - 1}
                aria-label="Next video"
                className="min-h-[46px] min-w-[46px] rounded-full border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] disabled:opacity-40 flex items-center justify-center text-[#141413] dark:text-[#F5F4F0] shadow-sm transition-colors cursor-pointer"
              >
                <ChevronDown className="w-5 h-5" />
              </motion.button>
            </div>
          </div>

          {/* DESKTOP COMPANION PANEL: Easy to read, syncs live as you scroll */}
          <div className="hidden lg:flex lg:col-span-6 flex-col gap-5 h-[calc(100vh-180px)] min-h-[520px] max-h-[760px] overflow-y-auto no-scrollbar pr-1">
            {activeClip && (
              <>
                <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-6 space-y-5">
                  {activeVendor && (
                    <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#EFECE6] dark:border-[#252521]">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => onOpenProfile(activeVendor.id)}
                          aria-label={`View ${activeVendor.name} profile and posts`}
                          className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-display font-bold text-sm shrink-0 overflow-hidden cursor-pointer hover:ring-2 hover:ring-[#0D7A5F]"
                          style={{ backgroundColor: activeVendor.accentHex }}
                        >
                          {activeVendor.avatarUrl ? (
                            <img
                              src={activeVendor.avatarUrl}
                              alt={activeVendor.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            activeVendor.initials
                          )}
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenProfile(activeVendor.id)}
                              className="font-display font-semibold text-base text-[#141413] dark:text-[#F5F4F0] hover:text-[#0D7A5F] dark:hover:text-emerald-400 truncate cursor-pointer"
                            >
                              {activeVendor.name}
                            </button>
                            <VendorBadgePill
                              vendor={activeVendor}
                              newSellerLimitNaira={newSellerLimitNaira}
                            />
                          </div>
                          <p className="text-xs text-[#6B6860] dark:text-[#9C988E] truncate">
                            {activeVendor.followers.toLocaleString()} followers · {activeVendor.neighborhood} · {activeVendor.trustRating.toFixed(1)}★
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.95 }}
                          onClick={() => onToggleFollow(activeVendor.id)}
                          className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                            activeVendor.following
                              ? 'border-[#0D7A5F] dark:border-emerald-500 bg-[#0D7A5F]/10 dark:bg-emerald-500/15 text-[#0D7A5F] dark:text-emerald-300'
                              : 'border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F]'
                          }`}
                        >
                          {activeVendor.following ? 'Following' : 'Follow'}
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.95 }}
                          onClick={() => onOpenVendorChat(activeVendor.id, activeClip)}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Chat Seller</span>
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.95 }}
                          onClick={() => onOpenVendorCommunity(activeVendor.id)}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F2F0EB] dark:bg-[#22221F] hover:bg-[#E7E4DC] dark:hover:bg-[#2C2C27] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Club &amp; Vote</span>
                        </motion.button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                      {activeClip.category} · {activeClip.clipKind} · Only {activeClip.stockCount} left
                    </p>
                    <h1 className="font-display text-2xl font-bold text-[#141413] dark:text-[#F5F4F0] leading-tight">
                      {activeClip.title}
                    </h1>
                    <p className="text-sm text-[#4A4945] dark:text-[#D4D1C8] leading-relaxed">
                      {activeClip.caption}
                    </p>
                  </div>

                  {/* Clip Timestamp Highlights */}
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#6B6860] dark:text-[#9C988E]">
                    {activeClip.videoHighlights.map((hl) => (
                      <span key={hl} className="inline-flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                        {hl}
                      </span>
                    ))}
                  </div>

                  {/* Synced Video + Photo Slide Strip on Desktop */}
                  {activeClipSlides.length > 1 && (
                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                        Video &amp; Photos ({activeClipSlideIdx + 1}/{activeClipSlides.length})
                      </span>
                      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                        {activeClipSlides.map((s, sIdx) => {
                          const selected = sIdx === activeClipSlideIdx;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() =>
                                scrollToSlide(activeClip.id, sIdx, activeClipSlides.length)
                              }
                              className={`relative w-16 h-20 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                                selected
                                  ? 'border-[#0D7A5F] dark:border-emerald-400 ring-2 ring-[#0D7A5F]/20'
                                  : 'border-[#E7E5E0] dark:border-[#2B2B27] opacity-80 hover:opacity-100'
                              }`}
                            >
                              <MediaFrame
                                src={s.type === 'video' ? s.poster : s.url}
                                alt={s.label}
                                lazy={true}
                                isLowDataMode={lowDataMode}
                                className="w-full h-full"
                              />
                              <span className="absolute bottom-1 inset-x-1 px-1 py-0.5 rounded bg-black/70 text-[9px] font-semibold text-white text-center truncate">
                                {s.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Option Selector */}
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                      Pick Size or Style
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {activeClip.sizesOrSpecs.map((spec) => {
                        const selected = activeClip.selectedSpec === spec;
                        return (
                          <motion.button
                            key={spec}
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={() => onSelectSpec(activeClip.id, spec)}
                            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                              selected
                                ? 'border-[#141413] dark:border-[#F5F4F0] bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413]'
                                : 'border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F]'
                            }`}
                          >
                            {spec}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#EFECE6] dark:border-[#252521] flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <span className="font-mono-num text-2xl font-bold text-[#141413] dark:text-[#F5F4F0]">
                        {formatNaira(activeClip.priceNaira)}
                      </span>
                      <p className="text-xs text-[#0D7A5F] dark:text-emerald-400 font-medium">
                        Your money stays locked safe until your package arrives!
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => onBuyNow(activeClip)}
                        className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-sm font-semibold cursor-pointer"
                      >
                        Buy Safe Now
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => onOpenHaggle(activeClip)}
                        className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#141413] dark:border-[#3A3A34] bg-white dark:bg-[#22221F] hover:bg-[#F2F0EB] dark:hover:bg-[#2C2C27] text-[#141413] dark:text-[#F5F4F0] text-sm font-semibold cursor-pointer"
                      >
                        Offer Lower Price
                      </motion.button>
                    </div>
                  </div>
                </div>

                {/* Ask Seller for Close-up Proof */}
                <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-6 space-y-4">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#141413] dark:text-[#F5F4F0]">
                      Ask Seller for a Real-Life Close-Up
                    </h3>
                    <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                      Want to see the zipper, fabric in sunlight, or battery health? Just ask!
                    </p>
                  </div>

                  <form onSubmit={handleSubmitDetailCheck} className="flex gap-2">
                    <input
                      type="text"
                      value={detailQuestion}
                      onChange={(e) => setDetailQuestion(e.target.value)}
                      placeholder="e.g. Can you show the stitching or color outside?"
                      className="flex-1 min-h-[44px] px-3.5 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0] placeholder:text-[#8E8B84] dark:placeholder:text-[#78756E] focus:outline-none focus:border-[#0D7A5F]"
                    />
                    <motion.button
                      type="submit"
                      whileTap={{ scale: 0.95 }}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413] text-xs font-semibold hover:bg-[#2B2B29] dark:hover:bg-white cursor-pointer shrink-0"
                    >
                      Ask Seller
                    </motion.button>
                  </form>

                  <div className="divide-y divide-[#EFECE6] dark:divide-[#252521]">
                    {activeClip.detailChecks.map((dc) => (
                      <div key={dc.id} className="py-3 first:pt-1 last:pb-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#6B6860] dark:text-[#9C988E]">
                          <span className="font-medium text-[#141413] dark:text-[#F5F4F0]">{dc.requester}</span>
                          <span>
                            {dc.status} · {dc.timestamp}
                          </span>
                        </div>
                        <p className="text-sm text-[#141413] dark:text-[#F5F4F0]">&ldquo;{dc.question}&rdquo;</p>
                        {dc.answer ? (
                          <div className="text-xs text-[#0D7A5F] dark:text-emerald-300 bg-[#0D7A5F]/6 dark:bg-emerald-500/12 rounded-xl px-3.5 py-2">
                            <p className="font-medium text-[#0A5E49] dark:text-emerald-200">{dc.answer}</p>
                            {dc.proofNote && <p className="text-[#0D7A5F]/80 dark:text-emerald-300/80 mt-0.5">{dc.proofNote}</p>}
                          </div>
                        ) : (
                          <p className="text-xs text-[#B45309] dark:text-amber-400 flex items-center gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5" />
                            Seller notified — close-up clip coming soon!
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Up Next Visual Strip */}
                <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-[#141413] dark:text-[#F5F4F0]">
                      Jump to Any Video
                    </h3>
                    <span className="text-xs text-[#6B6860] dark:text-[#9C988E]">Scroll video or tap a card</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {filteredClips.map((clip) => {
                      const vendor = vendors.find((v) => v.id === clip.vendorId);
                      const current = clip.id === activeClip.id;
                      return (
                        <button
                          key={clip.id}
                          type="button"
                          onClick={() => scrollToClip(clip.id)}
                          className={`text-left p-2.5 rounded-xl border flex items-center gap-2.5 transition-colors cursor-pointer ${
                            current
                              ? 'border-[#0D7A5F] dark:border-emerald-400 bg-[#0D7A5F]/5 dark:bg-emerald-500/10'
                              : 'border-[#E7E5E0] dark:border-[#2B2B27] bg-[#FAF9F6] dark:bg-[#0C0C0B] hover:border-[#C9C5BC] dark:hover:border-[#3A3A34]'
                          }`}
                        >
                          <MediaFrame
                            src={clip.imageUrl}
                            alt={clip.title}
                            className="w-11 h-14 rounded-lg shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E] truncate">{vendor?.name}</p>
                            <p className="text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] line-clamp-1">
                              {clip.title}
                            </p>
                            <p className="font-mono-num text-xs font-bold text-[#0D7A5F] dark:text-emerald-400">
                              {formatNaira(clip.priceNaira)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet for Sizes, Detail Checks & Seller Club */}
      {showDetailSheet && activeClip && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Pick size or ask seller"
        >
          <div className="bg-white dark:bg-[#161614] w-full rounded-t-3xl max-h-[82vh] flex flex-col border-t border-[#E7E5E0] dark:border-[#2B2B27]">
            <div className="w-10 h-1.5 bg-[#D5D2CA] dark:bg-[#3A3A34] rounded-full mx-auto my-3" />
            <div className="px-5 pb-3 border-b border-[#EFECE6] dark:border-[#252521] flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0] truncate pr-4">
                {activeClip.title}
              </h3>
              <button
                type="button"
                onClick={() => setShowDetailSheet(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8]">Pick Size or Style</p>
                <div className="flex flex-wrap gap-2">
                  {activeClip.sizesOrSpecs.map((spec) => (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => onSelectSpec(activeClip.id, spec)}
                      className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                        activeClip.selectedSpec === spec
                          ? 'border-[#141413] dark:border-[#F5F4F0] bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413]'
                          : 'border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]'
                      }`}
                    >
                      {spec}
                    </button>
                  ))}
                </div>
              </div>

              {activeVendor && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDetailSheet(false);
                      onOpenVendorChat(activeVendor.id, activeClip);
                    }}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-xs font-semibold text-white flex items-center justify-between cursor-pointer"
                  >
                    <span>Chat Directly with {activeVendor.name}</span>
                    <MessageCircle className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDetailSheet(false);
                      onOpenVendorCommunity(activeVendor.id);
                    }}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#F2F0EB] dark:bg-[#22221F] text-xs font-semibold text-[#141413] dark:text-[#F5F4F0] flex items-center justify-between cursor-pointer"
                  >
                    <span>Visit {activeVendor.name} Club &amp; Vote</span>
                    <Users className="w-4 h-4 text-[#0D7A5F] dark:text-emerald-400" />
                  </button>
                </div>
              )}

              <div className="space-y-3">
                <p className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8]">
                  Ask Seller for a Real-Life Close-Up
                </p>
                <form onSubmit={handleSubmitDetailCheck} className="flex gap-2">
                  <input
                    type="text"
                    value={detailQuestion}
                    onChange={(e) => setDetailQuestion(e.target.value)}
                    placeholder="e.g. Show seams or color outside..."
                    className="flex-1 min-h-[44px] px-3 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413] text-xs font-semibold cursor-pointer"
                  >
                    Ask
                  </button>
                </form>

                <div className="space-y-2">
                  {activeClip.detailChecks.map((dc) => (
                    <div
                      key={dc.id}
                      className="p-3 rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#EFECE6] dark:border-[#252521] space-y-1 text-xs"
                    >
                      <p className="font-semibold text-[#141413] dark:text-[#F5F4F0]">
                        {dc.requester} · {dc.status}
                      </p>
                      <p className="text-[#4A4945] dark:text-[#D4D1C8]">&ldquo;{dc.question}&rdquo;</p>
                      {dc.answer && <p className="text-[#0D7A5F] dark:text-emerald-400 font-medium">{dc.answer}</p>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

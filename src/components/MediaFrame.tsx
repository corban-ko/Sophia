import React, { useEffect, useRef, useState } from 'react';
import { ShoppingBag, Sparkles } from 'lucide-react';

interface MediaFrameProps {
  src?: string;
  alt: string;
  fallbackTone?: string;
  fallbackLabel?: string;
  className?: string;
  imgClassName?: string;
  lazy?: boolean;
  isLowDataMode?: boolean;
}

export const MediaFrame: React.FC<MediaFrameProps> = ({
  src,
  alt,
  fallbackTone = 'from-stone-800 via-stone-900 to-neutral-950',
  fallbackLabel,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  lazy = true,
  isLowDataMode = false,
}) => {
  const [errored, setErrored] = useState(false);
  const [isVisible, setIsVisible] = useState(!lazy);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setErrored(false);
  }, [src]);

  useEffect(() => {
    if (!lazy || isVisible) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: isLowDataMode ? '40px' : '140px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [lazy, isVisible, isLowDataMode]);

  if (!src || errored) {
    return (
      <div
        ref={containerRef}
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br ${fallbackTone} text-white/90 p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="w-10 h-10 rounded-2xl border border-white/15 bg-white/10 flex items-center justify-center mb-2">
          {fallbackLabel?.toLowerCase().includes('tech') ? (
            <Sparkles className="w-4 h-4 text-white/80" />
          ) : (
            <ShoppingBag className="w-4 h-4 text-white/80" />
          )}
        </div>
        <p className="text-xs font-medium text-white/90 max-w-[20ch] leading-snug line-clamp-2">
          {fallbackLabel || alt}
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden bg-stone-900/90 ${className}`}
    >
      {isVisible ? (
        <img
          src={src}
          alt={alt}
          loading={lazy ? 'lazy' : 'eager'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setErrored(true)}
          className={imgClassName}
        />
      ) : (
        <div
          className="w-full h-full bg-[#E7E5E0] dark:bg-[#22221F] animate-pulse"
          aria-label={alt}
        />
      )}
    </div>
  );
};

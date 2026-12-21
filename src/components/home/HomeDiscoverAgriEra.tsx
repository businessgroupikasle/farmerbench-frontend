import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { usePromotionalShowcase } from '../../hooks/usePromotionalShowcase';
import { PromotionalBanner } from '../../services/promotionalShowcase.service';
import { getUploadUrl } from '../../utils/image';
import fallbackBannerImg from '../../assets/categories/agri-era-natural-pest-repellent-bottle-clean.png';
import './HomeDiscoverAgriEra.css';

const isSafeRedirectUrl = (url?: string | null): boolean => {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return false;
  return trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed);
};

const isExternalHttpUrl = (url: string): boolean => /^https?:\/\//i.test(url.trim());

const getVisibleCount = (width: number): number => {
  if (width >= 1024) return 4;
  if (width >= 768) return 3;
  if (width >= 560) return 2;
  return 1;
};

export const HomeDiscoverAgriEra: React.FC = () => {
  const { data, isLoading, isError } = usePromotionalShowcase();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [visibleCount, setVisibleCount] = useState(() =>
    typeof window !== 'undefined' ? getVisibleCount(window.innerWidth) : 4
  );
  const [prefersReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    const onResize = () => setVisibleCount(getVisibleCount(window.innerWidth));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const settings = data?.settings;
  const banners = useMemo(
    () => (data?.banners || []).slice().sort((a, b) => (a.displayOrder ?? 1) - (b.displayOrder ?? 1)),
    [data?.banners]
  );

  const showControls = banners.length > visibleCount && banners.length > 1;
  const maxIndex = Math.max(0, banners.length - visibleCount);
  const dotCount = showControls ? maxIndex + 1 : 0;

  const scrollToIndex = useCallback(
    (index: number) => {
      const track = trackRef.current;
      if (!track) return;
      const clamped = Math.max(0, Math.min(index, maxIndex));
      const card = track.children[clamped] as HTMLElement | undefined;
      if (card) {
        track.scrollTo({
          left: card.offsetLeft,
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
        });
      }
      setActiveIndex(clamped);
    },
    [maxIndex, prefersReducedMotion]
  );

  const handlePrev = useCallback(() => {
    scrollToIndex(activeIndex <= 0 ? maxIndex : activeIndex - 1);
  }, [activeIndex, maxIndex, scrollToIndex]);

  const handleNext = useCallback(() => {
    scrollToIndex(activeIndex >= maxIndex ? 0 : activeIndex + 1);
  }, [activeIndex, maxIndex, scrollToIndex]);

  const handleScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track || !banners.length) return;
    const firstCard = track.children[0] as HTMLElement | undefined;
    if (!firstCard) return;
    const step = firstCard.offsetWidth + 14;
    if (step <= 0) return;
    const idx = Math.round(track.scrollLeft / step);
    setActiveIndex(Math.max(0, Math.min(idx, maxIndex)));
  }, [banners.length, maxIndex]);

  useEffect(() => {
    if (
      !settings?.autoSlideEnabled ||
      !showControls ||
      isPaused ||
      prefersReducedMotion
    ) {
      return;
    }
    const intervalMs = Math.max(2000, settings.autoSlideInterval || 5000);
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = prev >= maxIndex ? 0 : prev + 1;
        const track = trackRef.current;
        const card = track?.children[next] as HTMLElement | undefined;
        if (track && card) {
          track.scrollTo({ left: card.offsetLeft, behavior: 'smooth' });
        }
        return next;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [settings?.autoSlideEnabled, settings?.autoSlideInterval, showControls, isPaused, prefersReducedMotion, maxIndex]);

  if (isLoading || isError || !settings?.isVisible || banners.length === 0) {
    return null;
  }

  const exploreUrl = isSafeRedirectUrl(settings.exploreAllUrl) ? settings.exploreAllUrl.trim() : '/products';

  const renderCardMedia = (banner: PromotionalBanner) => {
    const desktopSrc = getUploadUrl(banner.imageUrl, fallbackBannerImg);
    const mobileSrc = banner.mobileImageUrl ? getUploadUrl(banner.mobileImageUrl, desktopSrc) : desktopSrc;

    return (
      <picture className="discover-card-picture">
        {banner.mobileImageUrl && <source media="(max-width: 768px)" srcSet={mobileSrc} />}
        <img
          src={desktopSrc}
          alt={banner.altText || banner.bannerName}
          className="discover-card-img"
          loading="lazy"
          decoding="async"
          onError={(e) => {
            const img = e.currentTarget;
            if (img.src !== fallbackBannerImg) {
              img.src = fallbackBannerImg;
            }
          }}
        />
      </picture>
    );
  };

  return (
    <section
      className="discover-agriera-section"
      aria-labelledby="discover-agriera-heading"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      <div className="container discover-agriera-inner">
        <div className="discover-agriera-header">
          <div className="discover-header-left">
            <h2 id="discover-agriera-heading" className="discover-heading">
              {settings.heading || 'Discover AgriEra'}
            </h2>
            {settings.subtitle && (
              <>
                <span className="discover-header-divider" aria-hidden="true" />
                <p className="discover-subtitle">{settings.subtitle}</p>
              </>
            )}
          </div>

          <div className="discover-header-right">
            {showControls && (
              <div className="discover-nav-controls" aria-label="Promotional showcase navigation">
                <button
                  type="button"
                  className="discover-nav-btn"
                  onClick={handlePrev}
                  aria-label="Previous promotional banners"
                >
                  <ChevronLeft size={16} />
                </button>
                <div className="discover-dots" role="tablist" aria-label="Promotional slides">
                  {Array.from({ length: dotCount }).map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      role="tab"
                      aria-selected={idx === activeIndex}
                      aria-label={`Slide ${idx + 1}`}
                      className={`discover-dot ${idx === activeIndex ? 'active' : ''}`}
                      onClick={() => scrollToIndex(idx)}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="discover-nav-btn"
                  onClick={handleNext}
                  aria-label="Next promotional banners"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}

            {showControls && settings.exploreAllText && (
              <span className="discover-header-divider discover-controls-divider" aria-hidden="true" />
            )}

            {settings.exploreAllText && (
              isExternalHttpUrl(exploreUrl) ? (
                <a
                  href={exploreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="discover-explore-link"
                >
                  <span>{settings.exploreAllText}</span>
                  <ArrowRight size={15} />
                </a>
              ) : (
                <Link to={exploreUrl} className="discover-explore-link">
                  <span>{settings.exploreAllText}</span>
                  <ArrowRight size={15} />
                </Link>
              )
            )}
          </div>
        </div>

        <div
          ref={trackRef}
          className={`discover-carousel-track ${banners.length === 1 ? 'is-single' : ''}`}
          onScroll={handleScroll}
        >
          {banners.map((banner) => {
            const targetUrl =
              banner.redirectType !== 'NONE' && isSafeRedirectUrl(banner.resolvedRedirectUrl)
                ? banner.resolvedRedirectUrl!.trim()
                : null;

            if (!targetUrl) {
              return (
                <div key={banner.id} className="discover-card discover-card-static">
                  {renderCardMedia(banner)}
                </div>
              );
            }

            if (isExternalHttpUrl(targetUrl)) {
              return (
                <a
                  key={banner.id}
                  href={targetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="discover-card"
                  aria-label={banner.altText || banner.bannerName}
                >
                  {renderCardMedia(banner)}
                </a>
              );
            }

            return (
              <Link
                key={banner.id}
                to={targetUrl}
                className="discover-card"
                aria-label={banner.altText || banner.bannerName}
              >
                {renderCardMedia(banner)}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default HomeDiscoverAgriEra;

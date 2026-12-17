import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { getUploadUrl } from '../../utils/image';
import './ProductImageLightbox.css';

interface ProductImageLightboxProps {
  isOpen: boolean;
  images: string[];
  initialIndex: number;
  productTitle: string;
  selectedPackSize?: string;
  onClose: () => void;
  onIndexChange?: (index: number) => void;
}

const MIN_SCALE = 1;
const MAX_SCALE = 3;
const ZOOM_STEP = 0.5;
const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800';

export const ProductImageLightbox: React.FC<ProductImageLightboxProps> = ({
  isOpen,
  images,
  initialIndex,
  productTitle,
  selectedPackSize,
  onClose,
  onIndexChange,
}) => {
  const safeImages = images.length > 0 ? images : [FALLBACK_IMAGE];
  const [activeIndex, setActiveIndex] = useState(() =>
    Math.min(Math.max(initialIndex, 0), safeImages.length - 1)
  );
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1);
  const previousScrollYRef = useRef<number>(0);

  // Sync activeIndex when opened or initialIndex changes
  useEffect(() => {
    if (isOpen) {
      const clamped = Math.min(Math.max(initialIndex, 0), safeImages.length - 1);
      setActiveIndex(clamped);
      setScale(1);
      setPan({ x: 0, y: 0 });
    }
  }, [isOpen, initialIndex, safeImages.length]);

  // Lock background scroll & restore scroll position on close
  useEffect(() => {
    if (!isOpen) return;
    previousScrollYRef.current = window.scrollY;
    const prevOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = prevOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.scrollTo({ top: previousScrollYRef.current, behavior: 'instant' as ScrollBehavior });
    };
  }, [isOpen]);

  const selectImage = useCallback(
    (nextIndex: number) => {
      const wrapped = ((nextIndex % safeImages.length) + safeImages.length) % safeImages.length;
      setActiveIndex(wrapped);
      setScale(1);
      setPan({ x: 0, y: 0 });
      onIndexChange?.(wrapped);
    },
    [safeImages.length, onIndexChange]
  );

  const handleZoomIn = useCallback(() => {
    setScale((prev) => Math.min(MAX_SCALE, Number((prev + ZOOM_STEP).toFixed(2))));
  }, []);

  const handleZoomOut = useCallback(() => {
    setScale((prev) => {
      const next = Math.max(MIN_SCALE, Number((prev - ZOOM_STEP).toFixed(2)));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const handleResetZoom = useCallback(() => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Keyboard navigation: ESC, ArrowLeft, ArrowRight
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft' && safeImages.length > 1) {
        e.preventDefault();
        selectImage(activeIndex - 1);
      } else if (e.key === 'ArrowRight' && safeImages.length > 1) {
        e.preventDefault();
        selectImage(activeIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, activeIndex, safeImages.length, onClose, selectImage]);

  if (!isOpen) return null;

  const currentUrl = getUploadUrl(safeImages[activeIndex], FALLBACK_IMAGE);

  // Mouse pan & click-to-zoom handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (scale <= 1) return;
    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({ x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleDoubleClick = () => {
    if (scale > 1) {
      handleResetZoom();
    } else {
      setScale(2);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (e.deltaY < 0) handleZoomIn();
    else handleZoomOut();
  };

  // Touch handlers: pinch-to-zoom, pan when zoomed, swipe when 1x
  const getTouchDistance = (touches: React.TouchList) => {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      pinchStartDistRef.current = getTouchDistance(e.touches);
      pinchStartScaleRef.current = scale;
      swipeStartRef.current = null;
    } else if (e.touches.length === 1) {
      if (scale > 1) {
        setIsDragging(true);
        dragStartRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          panX: pan.x,
          panY: pan.y,
        };
      } else {
        swipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      const dist = getTouchDistance(e.touches);
      const nextScale = Math.min(
        MAX_SCALE,
        Math.max(MIN_SCALE, Number((pinchStartScaleRef.current * (dist / pinchStartDistRef.current)).toFixed(2)))
      );
      setScale(nextScale);
      if (nextScale <= 1) setPan({ x: 0, y: 0 });
    } else if (e.touches.length === 1 && isDragging && dragStartRef.current) {
      const dx = e.touches[0].clientX - dragStartRef.current.x;
      const dy = e.touches[0].clientY - dragStartRef.current.y;
      setPan({ x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length < 2) {
      pinchStartDistRef.current = null;
    }
    if (isDragging) {
      setIsDragging(false);
      dragStartRef.current = null;
    }
    if (swipeStartRef.current && scale <= 1 && safeImages.length > 1 && e.changedTouches.length === 1) {
      const dx = e.changedTouches[0].clientX - swipeStartRef.current.x;
      const dy = e.changedTouches[0].clientY - swipeStartRef.current.y;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) selectImage(activeIndex + 1);
        else selectImage(activeIndex - 1);
      }
    }
    swipeStartRef.current = null;
  };

  return (
    <div
      className="agriera-lightbox-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`${productTitle} image gallery`}
      onClick={onClose}
    >
      <div className="agriera-lightbox-modal" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="agriera-lightbox-close"
          onClick={onClose}
          aria-label="Close image viewer"
        >
          <X size={20} />
        </button>

        {/* Left / Main Stage */}
        <div
          className="agriera-lightbox-stage"
          style={{ cursor: scale > 1 ? (isDragging ? 'grabbing' : 'grab') : 'zoom-in' }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onDoubleClick={handleDoubleClick}
          onWheel={handleWheel}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {safeImages.length > 1 && (
            <button
              type="button"
              className="agriera-lightbox-nav-btn prev"
              onClick={() => selectImage(activeIndex - 1)}
              aria-label="Previous image"
            >
              <ChevronLeft size={22} />
            </button>
          )}

          <div className="agriera-lightbox-img-container">
            <img
              src={currentUrl}
              alt={`${productTitle} — view ${activeIndex + 1}`}
              className={`agriera-lightbox-img ${isDragging ? 'is-dragging' : ''}`}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
              }}
            />
          </div>

          {safeImages.length > 1 && (
            <button
              type="button"
              className="agriera-lightbox-nav-btn next"
              onClick={() => selectImage(activeIndex + 1)}
              aria-label="Next image"
            >
              <ChevronRight size={22} />
            </button>
          )}

          <div className="agriera-lightbox-controls" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="agriera-lightbox-ctrl-btn"
              onClick={handleZoomOut}
              disabled={scale <= MIN_SCALE}
              aria-label="Zoom out"
            >
              <ZoomOut size={16} />
            </button>
            <span className="agriera-lightbox-zoom-label">{Math.round(scale * 100)}%</span>
            <button
              type="button"
              className="agriera-lightbox-ctrl-btn"
              onClick={handleZoomIn}
              disabled={scale >= MAX_SCALE}
              aria-label="Zoom in"
            >
              <ZoomIn size={16} />
            </button>
            <button
              type="button"
              className="agriera-lightbox-ctrl-btn"
              onClick={handleResetZoom}
              disabled={scale === 1 && pan.x === 0 && pan.y === 0}
              aria-label="Reset zoom"
            >
              <RotateCcw size={15} />
            </button>
            {safeImages.length > 1 && (
              <span className="agriera-lightbox-counter">
                {activeIndex + 1} / {safeImages.length}
              </span>
            )}
          </div>
        </div>

        {/* Right-Side Panel */}
        <aside className="agriera-lightbox-sidebar">
          <div className="agriera-lightbox-header-info">
            <h2 className="agriera-lightbox-title">{productTitle}</h2>
            {selectedPackSize && (
              <span className="agriera-lightbox-pack-badge">Pack Size: {selectedPackSize}</span>
            )}
          </div>

          <p className="agriera-lightbox-thumbs-label">
            Gallery ({safeImages.length})
          </p>

          <div className="agriera-lightbox-thumbs-grid">
            {safeImages.map((img, idx) => (
              <button
                key={`${img}-${idx}`}
                type="button"
                className={`agriera-lightbox-thumb-btn ${idx === activeIndex ? 'active' : ''}`}
                onClick={() => selectImage(idx)}
                aria-label={`View image ${idx + 1}`}
                aria-pressed={idx === activeIndex}
              >
                <img src={getUploadUrl(img, FALLBACK_IMAGE)} alt={`${productTitle} thumbnail ${idx + 1}`} />
              </button>
            ))}
          </div>

          <p className="agriera-lightbox-hint">
            Double-click or use zoom controls to inspect details. Use arrow keys to switch images and ESC to close.
          </p>
        </aside>
      </div>
    </div>
  );
};

export default ProductImageLightbox;

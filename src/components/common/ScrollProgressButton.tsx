import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowUp } from 'lucide-react';
import './ScrollProgressButton.css';

const SHOW_AFTER_PX = 200;

/** On mobile the product page scrolls inside its own container, not the window. */
const getScroller = (): Element => {
  const inner = document.querySelector('.pdp-scrollable-content');
  if (inner && getComputedStyle(inner).overflowY === 'auto') return inner;
  return document.scrollingElement || document.documentElement;
};

/** Floating button that shows how far the page is scrolled and returns to the top. */
export const ScrollProgressButton: React.FC = () => {
  const { pathname } = useLocation();
  const [percent, setPercent] = useState(0);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      const { scrollTop, scrollHeight, clientHeight } = getScroller();
      const scrollable = scrollHeight - clientHeight;
      const ratio = scrollable > 0 ? scrollTop / scrollable : 0;
      setPercent(Math.round(Math.min(Math.max(ratio, 0), 1) * 100));
      setIsVisible(scrollTop > SHOW_AFTER_PX);
    };
    const scheduleUpdate = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    scheduleUpdate();
    // Scroll events do not bubble, so capture is needed to hear the inner container
    window.addEventListener('scroll', scheduleUpdate, { capture: true, passive: true });
    window.addEventListener('resize', scheduleUpdate);
    // Page height changes as images and data load
    const observer = new ResizeObserver(scheduleUpdate);
    observer.observe(document.body);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scheduleUpdate, { capture: true });
      window.removeEventListener('resize', scheduleUpdate);
      observer.disconnect();
    };
  }, [pathname]);

  if (!isVisible) return null;

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    getScroller().scrollTo({ top: 0, behavior: reduceMotion ? 'instant' : 'smooth' });
  };

  return (
    <button
      type="button"
      className="scroll-progress-btn"
      style={{ '--scroll-progress': `${percent}%` } as React.CSSProperties}
      onClick={scrollToTop}
      aria-label="Scroll to top"
      title="Scroll to top"
    >
      <span className="scroll-progress-btn-inner" aria-hidden="true">
        <ArrowUp size={15} strokeWidth={2.8} />
        <span className="scroll-progress-btn-value">{percent}%</span>
      </span>
    </button>
  );
};

export default ScrollProgressButton;

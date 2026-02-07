/**
 * ScrollButtons - Floating scroll-to-top / scroll-to-bottom buttons
 *
 * Shows contextual buttons when content is scrollable.
 * - ↑ appears after scrolling down
 * - ↓ appears when not at bottom
 */

import { useState, useEffect, useCallback, type RefObject } from "react";
import { ChevronUp, ChevronDown } from "lucide-react";
import { cn } from "../lib/utils";

interface ScrollButtonsProps {
  /** Ref to the scrollable container */
  scrollRef: RefObject<HTMLElement | null>;
  /** Minimum scroll distance before showing top button (px) */
  threshold?: number;
  /** Position from edges */
  className?: string;
}

const SCROLL_THRESHOLD = 200;
const BOTTOM_MARGIN = 20;

export function ScrollButtons({
  scrollRef,
  threshold = SCROLL_THRESHOLD,
  className,
}: ScrollButtonsProps) {
  const [showTop, setShowTop] = useState(false);
  const [showBottom, setShowBottom] = useState(false);

  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;

    const { scrollTop, scrollHeight, clientHeight } = el;
    const isScrollable = scrollHeight > clientHeight + BOTTOM_MARGIN;

    setShowTop(scrollTop > threshold);
    setShowBottom(isScrollable && scrollTop < scrollHeight - clientHeight - BOTTOM_MARGIN);
  }, [scrollRef, threshold]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    // Initial check
    checkScroll();

    el.addEventListener("scroll", checkScroll, { passive: true });

    // Also check when content might have changed
    const observer = new ResizeObserver(checkScroll);
    observer.observe(el);

    return () => {
      el.removeEventListener("scroll", checkScroll);
      observer.disconnect();
    };
  }, [scrollRef, checkScroll]);

  const scrollToTop = () => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const scrollToBottom = () => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  };

  if (!showTop && !showBottom) return null;

  return (
    <div
      className={cn(
        "flex flex-col gap-2 z-10",
        className,
      )}
    >
      {showTop && (
        <button
          onClick={scrollToTop}
          className="w-9 h-9 rounded-full bg-base-800/90 border border-base-700 text-base-300 hover:text-base-100 hover:bg-base-700 shadow-lg backdrop-blur-sm flex items-center justify-center transition-all active:scale-90"
          aria-label="Scroll to top"
        >
          <ChevronUp className="w-5 h-5" />
        </button>
      )}
      {showBottom && (
        <button
          onClick={scrollToBottom}
          className="w-9 h-9 rounded-full bg-base-800/90 border border-base-700 text-base-300 hover:text-base-100 hover:bg-base-700 shadow-lg backdrop-blur-sm flex items-center justify-center transition-all active:scale-90"
          aria-label="Scroll to bottom"
        >
          <ChevronDown className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}

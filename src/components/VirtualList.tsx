/**
 * Virtual List Component
 * Efficiently renders large lists by only rendering visible items
 */

import { useState, useRef, useEffect, useCallback, ReactNode } from "react";

interface VirtualListProps<T> {
  items: T[];
  itemHeight: number;
  renderItem: (item: T, index: number) => ReactNode;
  containerHeight?: number;
  overscan?: number;
  className?: string;
  emptyState?: ReactNode;
}

export function VirtualList<T>({
  items,
  itemHeight,
  renderItem,
  containerHeight = 400,
  overscan = 3,
  className = "",
  emptyState,
}: VirtualListProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);

  const handleScroll = useCallback(() => {
    if (containerRef.current) {
      setScrollTop(containerRef.current.scrollTop);
    }
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (container) {
      container.addEventListener("scroll", handleScroll, { passive: true });
      return () => container.removeEventListener("scroll", handleScroll);
    }
  }, [handleScroll]);

  if (items.length === 0 && emptyState) {
    return <div className={className}>{emptyState}</div>;
  }

  const totalHeight = items.length * itemHeight;
  const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
  const endIndex = Math.min(
    items.length - 1,
    Math.ceil((scrollTop + containerHeight) / itemHeight) + overscan,
  );

  const visibleItems = items.slice(startIndex, endIndex + 1);
  const offsetY = startIndex * itemHeight;

  return (
    <div
      ref={containerRef}
      className={`overflow-y-auto ${className}`}
      style={{ height: containerHeight }}
    >
      <div style={{ height: totalHeight, position: "relative" }}>
        <div
          style={{
            position: "absolute",
            top: offsetY,
            left: 0,
            right: 0,
          }}
        >
          {visibleItems.map((item, index) => (
            <div key={startIndex + index} style={{ height: itemHeight }}>
              {renderItem(item, startIndex + index)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Hook for virtual scrolling with dynamic height
 */
export function useVirtualScroll<T>({
  items,
  estimatedItemHeight,
  containerRef,
}: {
  items: T[];
  estimatedItemHeight: number;
  containerRef: React.RefObject<HTMLDivElement>;
}) {
  const [visibleRange, setVisibleRange] = useState({ start: 0, end: 10 });
  const itemHeights = useRef<Map<number, number>>(new Map());

  const updateVisibleRange = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const scrollTop = container.scrollTop;
    const containerHeight = container.clientHeight;

    let accumulatedHeight = 0;
    let start = 0;
    let end = items.length;

    for (let i = 0; i < items.length; i++) {
      const height = itemHeights.current.get(i) || estimatedItemHeight;
      if (accumulatedHeight + height >= scrollTop) {
        start = Math.max(0, i - 2);
        break;
      }
      accumulatedHeight += height;
    }

    accumulatedHeight = 0;
    for (let i = start; i < items.length; i++) {
      const height = itemHeights.current.get(i) || estimatedItemHeight;
      accumulatedHeight += height;
      if (accumulatedHeight >= containerHeight + estimatedItemHeight * 4) {
        end = i + 1;
        break;
      }
    }

    setVisibleRange({ start, end });
  }, [items.length, estimatedItemHeight, containerRef]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.addEventListener("scroll", updateVisibleRange, { passive: true });
    updateVisibleRange();

    return () => container.removeEventListener("scroll", updateVisibleRange);
  }, [updateVisibleRange, containerRef]);

  const measureItem = useCallback((index: number, height: number) => {
    itemHeights.current.set(index, height);
  }, []);

  const getItemOffset = useCallback(
    (index: number) => {
      let offset = 0;
      for (let i = 0; i < index; i++) {
        offset += itemHeights.current.get(i) || estimatedItemHeight;
      }
      return offset;
    },
    [estimatedItemHeight],
  );

  const getTotalHeight = useCallback(() => {
    let total = 0;
    for (let i = 0; i < items.length; i++) {
      total += itemHeights.current.get(i) || estimatedItemHeight;
    }
    return total;
  }, [items.length, estimatedItemHeight]);

  return {
    visibleRange,
    measureItem,
    getItemOffset,
    getTotalHeight,
    visibleItems: items.slice(visibleRange.start, visibleRange.end),
  };
}

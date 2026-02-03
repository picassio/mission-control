/**
 * Screen Reader Announcer Component
 * 
 * Provides ARIA live region announcements for important UI updates.
 * Uses a singleton pattern to announce from anywhere in the app.
 */

import { useState, useEffect, useCallback, createContext, useContext, type ReactNode } from "react";

// ============================================
// Types
// ============================================

type Politeness = "polite" | "assertive" | "off";

interface Announcement {
  message: string;
  politeness: Politeness;
  id: number;
}

interface AnnouncerContextType {
  announce: (message: string, politeness?: Politeness) => void;
  announcePolite: (message: string) => void;
  announceAssertive: (message: string) => void;
}

// ============================================
// Context
// ============================================

const AnnouncerContext = createContext<AnnouncerContextType | null>(null);

// ============================================
// Hook to use announcer
// ============================================

export function useAnnouncer(): AnnouncerContextType {
  const context = useContext(AnnouncerContext);
  if (!context) {
    // Return no-op if used outside provider
    return {
      announce: () => {},
      announcePolite: () => {},
      announceAssertive: () => {},
    };
  }
  return context;
}

// ============================================
// Provider Component
// ============================================

interface ScreenReaderAnnouncerProps {
  children: ReactNode;
}

let announcementId = 0;

export function ScreenReaderAnnouncer({ children }: ScreenReaderAnnouncerProps) {
  const [politeAnnouncement, setPoliteAnnouncement] = useState<Announcement | null>(null);
  const [assertiveAnnouncement, setAssertiveAnnouncement] = useState<Announcement | null>(null);

  const announce = useCallback((message: string, politeness: Politeness = "polite") => {
    const id = ++announcementId;
    const announcement: Announcement = { message, politeness, id };

    if (politeness === "assertive") {
      setAssertiveAnnouncement(announcement);
    } else if (politeness === "polite") {
      setPoliteAnnouncement(announcement);
    }

    // Clear after announcement (helps with repeated identical messages)
    setTimeout(() => {
      if (politeness === "assertive") {
        setAssertiveAnnouncement((current) =>
          current?.id === id ? null : current
        );
      } else {
        setPoliteAnnouncement((current) =>
          current?.id === id ? null : current
        );
      }
    }, 1000);
  }, []);

  const announcePolite = useCallback(
    (message: string) => announce(message, "polite"),
    [announce]
  );

  const announceAssertive = useCallback(
    (message: string) => announce(message, "assertive"),
    [announce]
  );

  const value: AnnouncerContextType = {
    announce,
    announcePolite,
    announceAssertive,
  };

  return (
    <AnnouncerContext.Provider value={value}>
      {children}
      
      {/* Visually hidden live regions */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {politeAnnouncement?.message}
      </div>
      
      <div
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        className="sr-only"
      >
        {assertiveAnnouncement?.message}
      </div>
    </AnnouncerContext.Provider>
  );
}

// ============================================
// Skip Link Component
// ============================================

interface SkipLinkProps {
  targetId: string;
  children?: ReactNode;
}

export function SkipLink({ targetId, children = "Skip to main content" }: SkipLinkProps) {
  return (
    <a
      href={`#${targetId}`}
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-accent-500 focus:text-white focus:rounded-lg focus:outline-none focus:ring-2 focus:ring-white"
    >
      {children}
    </a>
  );
}

// ============================================
// Loading Announcer Hook
// ============================================

interface UseLoadingAnnouncerOptions {
  loadingMessage?: string;
  successMessage?: string;
  errorMessage?: string;
}

export function useLoadingAnnouncer(
  isLoading: boolean,
  error: Error | null,
  options: UseLoadingAnnouncerOptions = {}
) {
  const { announce } = useAnnouncer();
  const {
    loadingMessage = "Loading...",
    successMessage = "Content loaded",
    errorMessage = "Error loading content",
  } = options;

  useEffect(() => {
    if (isLoading) {
      announce(loadingMessage, "polite");
    } else if (error) {
      announce(errorMessage, "assertive");
    } else {
      announce(successMessage, "polite");
    }
  }, [isLoading, error, announce, loadingMessage, successMessage, errorMessage]);
}

// ============================================
// Focus Management Hook
// ============================================

export function useFocusTrap(containerRef: React.RefObject<HTMLElement>, isActive: boolean) {
  useEffect(() => {
    if (!isActive || !containerRef.current) return;

    const container = containerRef.current;
    const focusableElements = container.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;

      if (e.shiftKey) {
        // Shift + Tab
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement?.focus();
        }
      } else {
        // Tab
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement?.focus();
        }
      }
    };

    container.addEventListener("keydown", handleKeyDown);

    // Focus first element when trap activates
    firstElement?.focus();

    return () => {
      container.removeEventListener("keydown", handleKeyDown);
    };
  }, [containerRef, isActive]);
}

// ============================================
// Exports
// ============================================

export default ScreenReaderAnnouncer;

/**
 * Tests for theme store.
 */

import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { useThemeStore } from "./themeStore";
import { act } from "@testing-library/react";

// Mock matchMedia
const mockMatchMedia = (matches: boolean) => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
};

describe("themeStore", () => {
  beforeEach(() => {
    // Reset store state
    useThemeStore.setState({
      theme: "light",
      resolvedTheme: "light",
    });
    
    // Reset DOM
    document.documentElement.classList.remove("dark");
    document.documentElement.style.colorScheme = "";
    
    // Default to light mode system preference
    mockMatchMedia(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("initial state", () => {
    it("should have light theme by default", () => {
      const state = useThemeStore.getState();
      expect(state.theme).toBe("light");
      expect(state.resolvedTheme).toBe("light");
    });
  });

  describe("setTheme", () => {
    it("should set theme to light", () => {
      act(() => {
        useThemeStore.getState().setTheme("light");
      });
      
      const state = useThemeStore.getState();
      expect(state.theme).toBe("light");
      expect(state.resolvedTheme).toBe("light");
      expect(document.documentElement.classList.contains("dark")).toBe(false);
    });

    it("should set theme to dark", () => {
      act(() => {
        useThemeStore.getState().setTheme("dark");
      });
      
      const state = useThemeStore.getState();
      expect(state.theme).toBe("dark");
      expect(state.resolvedTheme).toBe("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });

    it("should set theme to system (light preference)", () => {
      mockMatchMedia(false); // System prefers light
      
      act(() => {
        useThemeStore.getState().setTheme("system");
      });
      
      const state = useThemeStore.getState();
      expect(state.theme).toBe("system");
      expect(state.resolvedTheme).toBe("light");
    });

    it("should set theme to system (dark preference)", () => {
      mockMatchMedia(true); // System prefers dark
      
      act(() => {
        useThemeStore.getState().setTheme("system");
      });
      
      const state = useThemeStore.getState();
      expect(state.theme).toBe("system");
      expect(state.resolvedTheme).toBe("dark");
    });
  });

  describe("DOM updates", () => {
    it("should add dark class when dark theme is set", () => {
      act(() => {
        useThemeStore.getState().setTheme("dark");
      });
      
      expect(document.documentElement.classList.contains("dark")).toBe(true);
      expect(document.documentElement.style.colorScheme).toBe("dark");
    });

    it("should remove dark class when light theme is set", () => {
      // First set to dark
      act(() => {
        useThemeStore.getState().setTheme("dark");
      });
      
      // Then set to light
      act(() => {
        useThemeStore.getState().setTheme("light");
      });
      
      expect(document.documentElement.classList.contains("dark")).toBe(false);
      expect(document.documentElement.style.colorScheme).toBe("light");
    });
  });

  describe("theme transitions", () => {
    it("should transition from light to dark", () => {
      expect(useThemeStore.getState().resolvedTheme).toBe("light");
      
      act(() => {
        useThemeStore.getState().setTheme("dark");
      });
      
      expect(useThemeStore.getState().resolvedTheme).toBe("dark");
    });

    it("should transition from dark to light", () => {
      act(() => {
        useThemeStore.getState().setTheme("dark");
      });
      
      expect(useThemeStore.getState().resolvedTheme).toBe("dark");
      
      act(() => {
        useThemeStore.getState().setTheme("light");
      });
      
      expect(useThemeStore.getState().resolvedTheme).toBe("light");
    });

    it("should transition from light to system", () => {
      mockMatchMedia(true); // System prefers dark
      
      act(() => {
        useThemeStore.getState().setTheme("system");
      });
      
      expect(useThemeStore.getState().theme).toBe("system");
      expect(useThemeStore.getState().resolvedTheme).toBe("dark");
    });
  });
});

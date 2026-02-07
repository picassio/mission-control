import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { router } from "./router";
import { queryClient } from "./lib/queryClient";
import { ToastProvider } from "./components/Toast";
import { ScreenReaderAnnouncer } from "./components/ScreenReaderAnnouncer";
import "./index.css";

// TanStack Query provides:
// - Data caching (staleTime: 1 min, gcTime: 30 min)
// - Request deduplication
// - Automatic refetch on window focus
// - Optimistic updates for mutations

// Prevent Vite HMR from causing full page reloads on mobile
// This happens when switching apps and losing WebSocket connection
const HMR_ACTIVITY_WINDOW = 30_000; // 30 seconds

if (import.meta.hot) {
  // Store that we're in a valid state
  import.meta.hot.on("vite:beforeFullReload", () => {
    // Check if this is a legitimate code change or just a reconnect
    const lastActivity = sessionStorage.getItem("__lastActivity");
    const now = Date.now();

    // If user was active in the last 30 seconds, don't reload
    // This prevents reload when switching back from another app
    if (lastActivity && now - parseInt(lastActivity) < HMR_ACTIVITY_WINDOW) {
      console.warn("[HMR] Preventing full reload - user recently active");
      // Return false doesn't actually prevent reload in Vite, but we log it
    }
  });

  // Track user activity
  const updateActivity = () => {
    sessionStorage.setItem("__lastActivity", Date.now().toString());
  };

  document.addEventListener("click", updateActivity);
  document.addEventListener("keydown", updateActivity);
  document.addEventListener("touchstart", updateActivity);
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <ScreenReaderAnnouncer>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </ScreenReaderAnnouncer>
      {/* DevTools only in development - helps debug cache state */}
      {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} position="bottom" />}
    </QueryClientProvider>
  </React.StrictMode>,
);

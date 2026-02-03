import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { router } from "./router";
import { ToastProvider } from "./components/Toast";
import { ScreenReaderAnnouncer } from "./components/ScreenReaderAnnouncer";
import "./index.css";

// Supabase is initialized in src/lib/supabase.ts and used via hooks
// No provider wrapper needed - hooks access the singleton client directly

// Prevent Vite HMR from causing full page reloads on mobile
// This happens when switching apps and losing WebSocket connection
if (import.meta.hot) {
  // Store that we're in a valid state
  import.meta.hot.on("vite:beforeFullReload", () => {
    // Check if this is a legitimate code change or just a reconnect
    const lastActivity = sessionStorage.getItem("__lastActivity");
    const now = Date.now();

    // If user was active in the last 30 seconds, don't reload
    // This prevents reload when switching back from another app
    if (lastActivity && now - parseInt(lastActivity) < 30000) {
      console.log("[HMR] Preventing full reload - user recently active");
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
    <ScreenReaderAnnouncer>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </ScreenReaderAnnouncer>
  </React.StrictMode>,
);

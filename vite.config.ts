import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    host: "0.0.0.0", // Allow LAN access
    hmr: {
      // Increase timeout for mobile/slow connections
      timeout: 60000,
      // Overlay for errors only
      overlay: true,
    },
    // Watch options to reduce unnecessary reloads
    watch: {
      // Use polling for better compatibility
      usePolling: false,
      // Ignore node_modules
      ignored: ["**/node_modules/**", "**/.git/**"],
    },
  },
  // Disable full page reload on HMR failure (keeps state on mobile)
  // This prevents the page from reloading when switching apps
  optimizeDeps: {
    // Pre-bundle these for faster cold start
    include: ["react", "react-dom", "react-router-dom", "zustand"],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // Split TipTap into its own chunk (loaded on demand)
          tiptap: [
            "@tiptap/react",
            "@tiptap/starter-kit",
            "@tiptap/extension-placeholder",
            "@tiptap/extension-link",
            "@tiptap/extension-task-list",
            "@tiptap/extension-task-item",
          ],
          // Split Supabase into its own chunk
          supabase: ["@supabase/supabase-js"],
          // Split react-markdown
          markdown: ["react-markdown"],
        },
      },
    },
  },
});

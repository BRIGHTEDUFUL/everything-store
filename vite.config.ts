// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
// Set Lovable preview host for local dev so CDN assets (/ __l5e / assets-v1 / ...) resolve
process.env.LOVABLE_PREVIEW_HOST =
  process.env.LOVABLE_PREVIEW_HOST || "da1eaa2a-493a-4d4c-aebf-338b6c36d890.lovableproject.com";

import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    server: {
      proxy: {
        "/__l5e": {
          target: "https://da1eaa2a-493a-4d4c-aebf-338b6c36d890.lovableproject.com",
          changeOrigin: true,
          secure: true,
        },
      },
    },
  },
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Modes:
 *  - `vite` (dev): local harness at http://localhost:5173 (no SharePoint needed)
 *  - `vite build --mode bundle`: ONE self-contained ES module (React included) written to
 *    ./bundle/, which the SPFx web part imports. No external URLs, fonts or CDNs.
 *  - `vite build --mode site`: static site in ./dist-site (optional standalone hosting)
 */
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  define: mode === 'bundle' ? { 'process.env.NODE_ENV': JSON.stringify('production') } : {},
  build:
    mode === 'bundle'
      ? {
          outDir: 'bundle',
          emptyOutDir: false,
          copyPublicDir: false,
          sourcemap: false,
          lib: { entry: 'src/mount.tsx', formats: ['es'], fileName: () => 'accesspoint-studio.js' },
          rollupOptions: { output: { inlineDynamicImports: true } },
        }
      : { outDir: 'dist-site' },
  test: { environment: 'jsdom' },
}));

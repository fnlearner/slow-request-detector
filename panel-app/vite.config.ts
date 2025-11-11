import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    cssCodeSplit: true, // restore separate CSS file
    rollupOptions: {
      input: 'src/main.tsx',
      output: {
        entryFileNames: 'panel.bundle.js',
        assetFileNames: (chunkInfo) => {
          if (chunkInfo.name && /\.css$/.test(chunkInfo.name)) return 'panel.css';
          return 'assets/[name].[hash][extname]';
        }
      }
    }
  }
});

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-motion': ['motion', 'gsap', '@gsap/react'],
          'vendor-pdf': ['jspdf', 'jspdf-autotable'],
          'vendor-data': ['papaparse', 'marked', 'dompurify', 'lucide-react', 'canvas-confetti'],
        },
      },
    },
  },
});

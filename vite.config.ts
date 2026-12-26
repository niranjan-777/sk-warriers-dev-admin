import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backend = env.VITE_BACKEND_URL || 'http://localhost:3001';

  return {
    base: './',
    plugins: [react()],
    server: {
      port: 5174,
      host: true,
      proxy: {
        '/api': backend,
        '/uploads': backend,
      },
    },
    build: {
      target: 'es2020',
      outDir: 'dist',
      rollupOptions: {
        output: {
          manualChunks: {
            three: ['three'],
            r3f: ['@react-three/fiber', '@react-three/drei'],
          },
        },
      },
    },
  };
});

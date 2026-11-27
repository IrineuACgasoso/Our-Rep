import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Config só de testes, separada de vite.config.js para não misturar com o build de produção.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{js,jsx}'],
    setupFiles: ['tests/setup.js'],
    restoreMocks: true,
    // Variáveis fictícias: src/firebase/firebase.js lê import.meta.env, mas nos testes o
    // módulo é sempre mockado — nenhum teste fala com o Firebase real.
    env: {
      VITE_FIREBASE_API_KEY: 'test',
      VITE_FIREBASE_DATABASE_URL: 'https://test.firebaseio.test',
      VITE_FIREBASE_PROJECT_ID: 'test',
    },
  },
});

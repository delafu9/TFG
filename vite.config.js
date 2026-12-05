import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { crearMiddlewareGeminiDev } from './server/devGeminiMiddleware.js';

const geminiDevProxyPlugin = () => ({
  name: 'gemini-dev-proxy',
  configureServer(server) {
    const env = loadEnv(server.config.mode, process.cwd(), '');
    const middleware = crearMiddlewareGeminiDev({
      geminiApiKey: env.GEMINI_API_KEY,
      firebaseProjectId: env.VITE_FIREBASE_PROJECT_ID
    });
    server.middlewares.use(middleware);
  }
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), geminiDevProxyPlugin()],
});

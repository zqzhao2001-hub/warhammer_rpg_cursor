import { defineConfig, loadEnv, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  const proxy: Record<string, string | ProxyOptions> = {};

  const mountProxy = (path: string, endpoint: string) => {
    if (!endpoint) return;
    try {
      const u = new URL(endpoint);
      proxy[path] = {
        target: `${u.protocol}//${u.host}`,
        changeOrigin: true,
        rewrite: () => u.pathname + u.search,
        secure: false,
      };
    } catch {
      // 无效 URL 忽略
    }
  };

  mountProxy('/proxy-ai', env.VITE_AI_ENDPOINT);
  mountProxy('/proxy-ai-2', env.VITE_AI_ENDPOINT_2);
  mountProxy('/proxy-ai-3', env.VITE_AI_ENDPOINT_3);

  return {
    plugins: [react()],
    server: { proxy },
  };
});

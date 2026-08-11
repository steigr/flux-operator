import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'

// The application is served under a URL path prefix chosen at runtime, so the
// build must not bake one in: asset URLs are emitted relative to index.html and
// resolved by the <base> element the server injects when serving it. The dev
// server serves the application at the root and does the same injection here,
// which keeps relative asset URLs resolving from any route depth.
const devBasePath = () => ({
  name: 'dev-base-path',
  apply: 'serve',
  transformIndexHtml: html => html.replace('<head>',
    '<head>\n    <base href="/" />\n    <script>window.__BASE_PATH__ = "";</script>'),
})

export default defineConfig(() => {
  const useMockData = process.env.VITE_USE_MOCK_DATA === 'true'

  return {
    base: './',
    plugins: [preact(), devBasePath()],
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './vitest.setup.js',
      env: {
        MODE: 'test',
        VITE_USE_MOCK_DATA: 'false'
      }
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      assetsDir: 'assets',
      rollupOptions: {
        output: {
          manualChunks: undefined,
        },
      },
    },
    // API proxy for development server (disabled when using mock data)
    server: useMockData ? {} : {
      proxy: {
        '/api': {
          target: 'http://localhost:9080',
          changeOrigin: true,
        },
      },
    },
  }
})

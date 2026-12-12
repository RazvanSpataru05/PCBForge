import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { buildHtaccess, META_POLICY, SECURITY_HEADERS } from './security-headers.js'

export { CONTENT_SECURITY_POLICY } from './security-headers.js'

function contentSecurityPolicy() {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml() {
      return [{
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: META_POLICY },
        injectTo: 'head-prepend',
      }]
    },
  }
}

function apacheConfig() {
  return {
    name: 'apache-htaccess',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: '.htaccess', source: buildHtaccess() })
    },
  }
}

export default defineConfig({
  plugins: [react(), contentSecurityPolicy(), apacheConfig()],
  server: {
    proxy: {
      '/api': {
        target: process.env.API_TARGET ?? 'https://localhost:7090',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  preview: {
    headers: SECURITY_HEADERS,
  },
})

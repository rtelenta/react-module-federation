import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { federation } from '@module-federation/vite'

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'cart',
      filename: 'remoteEntry.js',
      exposes: {
        './CartApp': './src/CartApp.tsx',
        './mockHandlers': './src/mocks/handlers.ts',
      },
      remotes: {
        sharedState: {
          type: 'module',
          name: 'sharedState',
          entry: 'http://localhost:5003/remoteEntry.js',
        },
      },
      shared: {
        react: { singleton: true },
        'react-dom': { singleton: true },
      },
    }),
  ],
  build: {
    target: 'esnext',
    modulePreload: false,
  },
  server: {
    port: 5002,
    origin: 'http://localhost:5002',
    cors: true,
  },
  preview: {
    port: 5002,
  },
})

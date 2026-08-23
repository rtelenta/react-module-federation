import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { federation } from '@module-federation/vite'

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'products',
      filename: 'remoteEntry.js',
      exposes: {
        './ProductsApp': './src/ProductsApp.tsx',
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
    port: 5001,
    origin: 'http://localhost:5001',
    cors: true,
  },
  preview: {
    port: 5001,
  },
})

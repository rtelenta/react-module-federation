import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { federation } from '@module-federation/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    federation({
      name: 'shell',
      remotes: {
        products: {
          type: 'module',
          name: 'products',
          entry: 'http://localhost:5001/remoteEntry.js',
        },
        cart: {
          type: 'module',
          name: 'cart',
          entry: 'http://localhost:5002/remoteEntry.js',
        },
        sharedState: {
          type: 'module',
          name: 'sharedState',
          entry: 'http://localhost:5003/remoteEntry.js',
        },
      },
      dts: {
        consumeTypes: {
          remoteTypeUrls: {
            products: {
              alias: 'products',
              zip: 'http://localhost:5001/@mf-types.zip',
              api: 'http://localhost:5001/@mf-types.d.ts',
            },
            cart: {
              alias: 'cart',
              zip: 'http://localhost:5002/@mf-types.zip',
              api: 'http://localhost:5002/@mf-types.d.ts',
            },
            sharedState: {
              alias: 'sharedState',
              zip: 'http://localhost:5003/@mf-types.zip',
              api: 'http://localhost:5003/@mf-types.d.ts',
            },
          },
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
  },
  server: {
    port: 5000,
    origin: 'http://localhost:5000',
    cors: true,
  },
  preview: {
    port: 5000,
  },
})

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { federation } from '@module-federation/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    federation({
      name: 'products',
      filename: 'remoteEntry.js',
      exposes: {
        './ProductsApp': './src/ProductsApp.tsx',
      },
      remotes: {
        sharedState: {
          type: 'module',
          name: 'sharedState',
          entry: 'http://localhost:5003/remoteEntry.js',
        },
      },
      dts: {
        generateTypes: {
          tsConfigPath: './tsconfig.json',
        },
        consumeTypes: {
          remoteTypeUrls: {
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

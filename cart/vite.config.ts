import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { federation } from '@module-federation/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    federation({
      name: 'cart',
      filename: 'remoteEntry.js',
      exposes: {
        './CartApp': './src/CartApp.tsx',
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
    port: 5002,
    origin: 'http://localhost:5002',
    cors: true,
  },
  preview: {
    port: 5002,
  },
})

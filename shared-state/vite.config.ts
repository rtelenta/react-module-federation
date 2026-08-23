import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { federation } from '@module-federation/vite'

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'sharedState',
      filename: 'remoteEntry.js',
      exposes: {
        './store': './src/store.ts',
        './types': './src/types.ts',
      },
      dts: {
        generateTypes: {
          tsConfigPath: './tsconfig.json',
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
    port: 5003,
    origin: 'http://localhost:5003',
    cors: true,
  },
  preview: {
    port: 5003,
  },
})

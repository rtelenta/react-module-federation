import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import ProductsApp from './ProductsApp'
import { ensureMockingStarted } from './mocks/browser'

ensureMockingStarted()
  .catch((err) => console.error('Failed to start mocking', err))
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <ProductsApp />
      </StrictMode>
    )
  })

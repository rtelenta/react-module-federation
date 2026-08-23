import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import ProductsApp from './ProductsApp'
import { ensureMockingStarted } from './mocks/browser'

ensureMockingStarted().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ProductsApp />
    </StrictMode>
  )
})

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import CartApp from './CartApp'
import { ensureMockingStarted } from './mocks/browser'

ensureMockingStarted().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <CartApp />
    </StrictMode>
  )
})

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ensureMockingStarted } from './mocks/bootstrap'

ensureMockingStarted()
  .catch((err) => console.error('Failed to start mocking', err))
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>
    )
  })

import type { HttpHandler } from 'msw'

async function loadHandlers(
  importer: () => Promise<{ handlers: HttpHandler[] }>
): Promise<HttpHandler[]> {
  try {
    const mod = await importer()
    return mod.handlers
  } catch (error) {
    console.error('Failed to load mock handlers from a remote', error)
    return []
  }
}

export async function ensureMockingStarted(): Promise<void> {
  if (!import.meta.env.DEV) return
  const { setupWorker } = await import('msw/browser')
  const [productsHandlers, cartHandlers] = await Promise.all([
    loadHandlers(() => import('products/mockHandlers')),
    loadHandlers(() => import('cart/mockHandlers')),
  ])
  const worker = setupWorker(...productsHandlers, ...cartHandlers)
  await worker.start({ onUnhandledRequest: 'bypass' })
}

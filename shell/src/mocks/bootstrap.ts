export async function ensureMockingStarted(): Promise<void> {
  if (!import.meta.env.DEV) return
  const [{ setupWorker }, { handlers: productsHandlers }, { handlers: cartHandlers }] =
    await Promise.all([
      import('msw/browser'),
      import('products/mockHandlers'),
      import('cart/mockHandlers'),
    ])
  const worker = setupWorker(...productsHandlers, ...cartHandlers)
  await worker.start({ onUnhandledRequest: 'bypass' })
}

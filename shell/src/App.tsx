import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Suspense, lazy } from 'react'
import { Spinner } from '@heroui/react'
import Header from './Header'
import RemoteBoundary from './RemoteBoundary'

const ProductsApp = lazy(() => import('products/ProductsApp'))
const CartApp = lazy(() => import('cart/CartApp'))

function RemoteLoading() {
  return (
    <div className="flex justify-center py-16">
      <Spinner size="lg" />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-background text-foreground">
        <Header />
        <main className="mx-auto max-w-5xl px-6 py-8">
          <Routes>
            <Route
              path="/"
              element={
                <RemoteBoundary name="Products">
                  <Suspense fallback={<RemoteLoading />}>
                    <ProductsApp />
                  </Suspense>
                </RemoteBoundary>
              }
            />
            <Route
              path="/cart"
              element={
                <RemoteBoundary name="Cart">
                  <Suspense fallback={<RemoteLoading />}>
                    <CartApp />
                  </Suspense>
                </RemoteBoundary>
              }
            />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}

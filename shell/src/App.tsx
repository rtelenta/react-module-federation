import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import { Suspense, lazy } from 'react'
import Header from './Header'
import RemoteBoundary from './RemoteBoundary'
import './App.css'

const ProductsApp = lazy(() => import('products/ProductsApp'))
const CartApp = lazy(() => import('cart/CartApp'))

export default function App() {
  return (
    <BrowserRouter>
      <Header />
      <nav className="shell-nav">
        <Link to="/">Products</Link>
        <Link to="/cart">Cart</Link>
      </nav>
      <main>
        <Routes>
          <Route
            path="/"
            element={
              <RemoteBoundary name="Products">
                <Suspense fallback={<p>Loading products…</p>}>
                  <ProductsApp />
                </Suspense>
              </RemoteBoundary>
            }
          />
          <Route
            path="/cart"
            element={
              <RemoteBoundary name="Cart">
                <Suspense fallback={<p>Loading cart…</p>}>
                  <CartApp />
                </Suspense>
              </RemoteBoundary>
            }
          />
        </Routes>
      </main>
    </BrowserRouter>
  )
}

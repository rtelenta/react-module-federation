import { useEffect, useState } from 'react'
import { useCartStore } from 'sharedState/store'
import type { Product } from 'sharedState/types'
import { ensureMockingStarted } from './mocks/browser'
import './ProductsApp.css'

export default function ProductsApp() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const addItem = useCartStore((state) => state.addItem)

  useEffect(() => {
    ensureMockingStarted()
      .then(() => fetch('http://localhost:5001/api/products'))
      .then((res) => res.json())
      .then((data: Product[]) => setProducts(data))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <p>Loading products…</p>

  return (
    <div className="products-app">
      <h2>Products</h2>
      <div className="products-grid">
        {products.map((product) => (
          <div key={product.id} className="product-card">
            <span className="product-emoji">{product.emoji}</span>
            <h3>{product.name}</h3>
            <p>${product.price.toFixed(2)}</p>
            <button onClick={() => addItem(product)}>Add to cart</button>
          </div>
        ))}
      </div>
    </div>
  )
}

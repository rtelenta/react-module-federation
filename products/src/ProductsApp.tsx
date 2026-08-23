import { useEffect, useState } from 'react'
import { useCartStore } from 'sharedState/store'
import type { Product } from 'sharedState/types'
import './ProductsApp.css'

export default function ProductsApp() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const addItem = useCartStore((state) => state.addItem)

  useEffect(() => {
    fetch('http://localhost:5004/api/products')
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load products (status ${res.status})`)
        return res.json()
      })
      .then((data: Product[]) => setProducts(data))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load products.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <p>Loading products…</p>

  return (
    <div className="products-app">
      <h2>Products</h2>
      {error && <p role="alert">{error}</p>}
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

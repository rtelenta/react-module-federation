import { useEffect, useState } from 'react'
import { Alert, Button, Card, Spinner } from '@heroui/react'
import { ShoppingCart } from 'lucide-react'
import { useCartStore } from 'sharedState/store'
import type { Product } from 'sharedState/types'
import './index.css'

export default function ProductsApp() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const addItem = useCartStore((state) => state.addItem)

  useEffect(() => {
    fetch('http://localhost:4004/api/products')
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load products (status ${res.status})`)
        return res.json()
      })
      .then((data: Product[]) => setProducts(data))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load products.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div>
      <h2 className="mb-6 text-2xl font-semibold">Products</h2>
      {error && (
        <Alert status="danger" className="mb-6">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{error}</Alert.Title>
          </Alert.Content>
        </Alert>
      )}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
        {products.map((product) => (
          <Card key={product.id} className="flex flex-col items-center gap-2 p-4 text-center">
            <span className="text-4xl">{product.emoji}</span>
            <Card.Header className="items-center text-center">
              <Card.Title>{product.name}</Card.Title>
              <Card.Description>${product.price.toFixed(2)}</Card.Description>
            </Card.Header>
            <Card.Footer className="justify-center">
              <Button size="sm" onPress={() => addItem(product)}>
                <ShoppingCart className="size-4" />
                Add to cart
              </Button>
            </Card.Footer>
          </Card>
        ))}
      </div>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { Alert, Button, Card, Spinner } from '@heroui/react'
import { Check, ShoppingCart } from 'lucide-react'
import { useCartStore } from 'sharedState/store'
import type { Product } from 'sharedState/types'
import './index.css'

export default function ProductsApp() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [justAddedId, setJustAddedId] = useState<string | null>(null)
  const addItem = useCartStore((state) => state.addItem)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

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

  useEffect(() => () => clearTimeout(timeoutRef.current), [])

  function handleAddToCart(product: Product) {
    addItem(product)
    setJustAddedId(product.id)
    clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => setJustAddedId(null), 1200)
  }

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
        {products.map((product) => {
          const justAdded = justAddedId === product.id
          return (
            <Card key={product.id} className="flex flex-col items-center gap-2 p-4 text-center">
              <span className="text-4xl">{product.emoji}</span>
              <Card.Header className="items-center text-center">
                <Card.Title>{product.name}</Card.Title>
                <p className="text-lg font-bold text-foreground">${product.price.toFixed(2)}</p>
              </Card.Header>
              <Card.Footer className="justify-center">
                <Button
                  size="sm"
                  className="w-36 transition-colors"
                  variant={justAdded ? 'secondary' : 'primary'}
                  onPress={() => handleAddToCart(product)}
                >
                  {justAdded ? (
                    <>
                      <Check className="size-4 text-success" />
                      Added
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="size-4" />
                      Add to cart
                    </>
                  )}
                </Button>
              </Card.Footer>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

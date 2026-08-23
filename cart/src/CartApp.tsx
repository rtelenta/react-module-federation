import { useState } from 'react'
import { useCartStore } from 'sharedState/store'
import { Alert, Button, Card, NumberField } from '@heroui/react'
import { CheckCircle2, ShoppingBag, Trash2 } from 'lucide-react'
import './index.css'

type Confirmation = { orderId: string; itemCount: number; total: number }

export default function CartApp() {
  const items = useCartStore((state) => state.items)
  const removeItem = useCartStore((state) => state.removeItem)
  const updateQty = useCartStore((state) => state.updateQty)
  const clear = useCartStore((state) => state.clear)
  const totalPrice = useCartStore((state) => state.totalPrice())
  const totalCount = useCartStore((state) => state.totalCount())
  const [checkingOut, setCheckingOut] = useState(false)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)

  async function handleCheckout() {
    setCheckingOut(true)
    setCheckoutError(null)
    try {
      const res = await fetch('http://localhost:4004/api/checkout', { method: 'POST' })
      if (!res.ok) {
        throw new Error(`Checkout failed with status ${res.status}`)
      }
      const data = (await res.json()) as { orderId: string; status: string }
      setConfirmation({ orderId: data.orderId, itemCount: totalCount, total: totalPrice })
      clear()
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : 'Checkout failed.')
    } finally {
      setCheckingOut(false)
    }
  }

  if (confirmation) {
    return (
      <Card className="mx-auto flex max-w-md flex-col items-center gap-3 p-8 text-center">
        <CheckCircle2 className="size-12 text-success" />
        <Card.Header className="items-center text-center">
          <Card.Title>Order confirmed!</Card.Title>
          <Card.Description>
            Thanks for your purchase — {confirmation.itemCount} item
            {confirmation.itemCount === 1 ? '' : 's'}, ${confirmation.total.toFixed(2)} total.
          </Card.Description>
        </Card.Header>
        <p className="rounded-full bg-foreground/5 px-3 py-1 text-xs text-foreground/50">
          Order #{confirmation.orderId}
        </p>
        <Card.Footer>
          <Button onPress={() => window.location.assign('/')}>Continue shopping</Button>
        </Card.Footer>
      </Card>
    )
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center text-foreground/60">
        <ShoppingBag className="size-10" />
        <p>Your cart is empty.</p>
        <Button variant="secondary" size="sm" onPress={() => window.location.assign('/')}>
          Browse products
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h2 className="mb-6 text-2xl font-semibold">Cart</h2>
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li
            key={item.productId}
            className="flex items-center justify-between gap-4 border-b border-foreground/10 pb-3"
          >
            <span className="flex-1 font-medium">{item.name}</span>
            <NumberField
              minValue={1}
              value={item.qty}
              onChange={(value) => value && updateQty(item.productId, value)}
              className="w-32"
            >
              <NumberField.Group>
                <NumberField.DecrementButton />
                <NumberField.Input className="w-10 text-center" />
                <NumberField.IncrementButton />
              </NumberField.Group>
            </NumberField>
            <span className="w-16 text-right">${(item.price * item.qty).toFixed(2)}</span>
            <Button
              isIconOnly
              aria-label={`Remove ${item.name}`}
              variant="ghost"
              size="sm"
              onPress={() => removeItem(item.productId)}
            >
              <Trash2 className="size-4" />
            </Button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-center justify-between text-lg font-semibold">
        <span>Total</span>
        <span>${totalPrice.toFixed(2)}</span>
      </div>
      {checkoutError && (
        <Alert status="danger" className="mt-4">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{checkoutError}</Alert.Title>
          </Alert.Content>
        </Alert>
      )}
      <Button className="mt-4 w-full" isPending={checkingOut} onPress={handleCheckout}>
        {checkingOut ? 'Placing order…' : 'Checkout'}
      </Button>
    </div>
  )
}

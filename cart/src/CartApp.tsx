import { useEffect, useState } from 'react'
import { useCartStore } from 'sharedState/store'
import { ensureMockingStarted } from './mocks/browser'
import './CartApp.css'

export default function CartApp() {
  const items = useCartStore((state) => state.items)
  const removeItem = useCartStore((state) => state.removeItem)
  const updateQty = useCartStore((state) => state.updateQty)
  const clear = useCartStore((state) => state.clear)
  const totalPrice = useCartStore((state) => state.totalPrice())
  const [checkingOut, setCheckingOut] = useState(false)
  const [confirmation, setConfirmation] = useState<string | null>(null)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)

  useEffect(() => {
    ensureMockingStarted()
  }, [])

  async function handleCheckout() {
    setCheckingOut(true)
    setCheckoutError(null)
    try {
      await ensureMockingStarted()
      const res = await fetch('http://localhost:5002/api/checkout', { method: 'POST' })
      if (!res.ok) {
        throw new Error(`Checkout failed with status ${res.status}`)
      }
      const data = await res.json()
      setConfirmation(`Order ${data.orderId} confirmed!`)
      clear()
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : 'Checkout failed.')
    } finally {
      setCheckingOut(false)
    }
  }

  if (items.length === 0) {
    return (
      <div className="cart-app">
        <h2>Cart</h2>
        {confirmation ? <p>{confirmation}</p> : <p>Your cart is empty.</p>}
      </div>
    )
  }

  return (
    <div className="cart-app">
      <h2>Cart</h2>
      <ul className="cart-items">
        {items.map((item) => (
          <li key={item.productId}>
            <span>{item.name}</span>
            <input
              type="number"
              min={1}
              value={item.qty}
              onChange={(e) => updateQty(item.productId, Number(e.target.value))}
            />
            <span>${(item.price * item.qty).toFixed(2)}</span>
            <button onClick={() => removeItem(item.productId)}>Remove</button>
          </li>
        ))}
      </ul>
      <p>Total: ${totalPrice.toFixed(2)}</p>
      {checkoutError && <p role="alert">{checkoutError}</p>}
      <button onClick={handleCheckout} disabled={checkingOut}>
        {checkingOut ? 'Placing order…' : 'Checkout'}
      </button>
    </div>
  )
}

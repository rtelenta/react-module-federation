import { useCartStore } from 'sharedState/store'

export default function Header() {
  const totalCount = useCartStore((state) => state.totalCount())

  return (
    <header className="shell-header">
      <h1>🛍️ Shop</h1>
      <span className="cart-badge">Cart: {totalCount}</span>
    </header>
  )
}

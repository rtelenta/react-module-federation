import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Badge, Button, Popover } from '@heroui/react'
import { ShoppingCart } from 'lucide-react'
import { useCartStore } from 'sharedState/store'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `text-sm font-medium no-underline transition-colors ${
    isActive ? 'text-foreground' : 'text-foreground/60 hover:text-foreground'
  }`

export default function Header() {
  const items = useCartStore((state) => state.items)
  const totalCount = useCartStore((state) => state.totalCount())
  const totalPrice = useCartStore((state) => state.totalPrice())
  const [isOpen, setIsOpen] = useState(false)
  const [bump, setBump] = useState(false)
  const navigate = useNavigate()
  const prevCountRef = useRef(totalCount)

  useEffect(() => {
    if (totalCount > prevCountRef.current) {
      setBump(true)
      const timeout = setTimeout(() => setBump(false), 400)
      prevCountRef.current = totalCount
      return () => clearTimeout(timeout)
    }
    prevCountRef.current = totalCount
  }, [totalCount])

  return (
    <header className="flex items-center justify-between border-b border-foreground/10 px-6 py-4">
      <Link to="/" className="text-xl font-semibold no-underline text-foreground">
        🛍️ Shop
      </Link>

      <nav className="flex items-center gap-6">
        <NavLink to="/" end className={navLinkClass}>
          Products
        </NavLink>
        <NavLink to="/cart" className={navLinkClass}>
          Cart
        </NavLink>

        <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
          <Popover.Trigger>
            <Badge.Anchor className={bump ? 'animate-cart-bump' : ''}>
              <Button
                isIconOnly
                aria-label="Open cart"
                variant="secondary"
                className={bump ? 'ring-2 ring-success' : ''}
              >
                <ShoppingCart className="size-5" />
              </Button>
              {totalCount > 0 && (
                <Badge color="danger" size="sm" placement="top-right">
                  {totalCount}
                </Badge>
              )}
            </Badge.Anchor>
          </Popover.Trigger>
          <Popover.Content placement="bottom" offset={10}>
            <Popover.Dialog className="w-72">
              <Popover.Arrow />
              <Popover.Heading>Your cart</Popover.Heading>
              {items.length === 0 ? (
                <p className="mt-2 text-sm text-foreground/60">Your cart is empty.</p>
              ) : (
                <>
                  <ul className="mt-2 flex max-h-60 flex-col gap-2 overflow-y-auto">
                    {items.map((item) => (
                      <li
                        key={item.productId}
                        className="flex items-center justify-between text-sm"
                      >
                        <span>
                          {item.name} <span className="text-foreground/50">×{item.qty}</span>
                        </span>
                        <span>${(item.price * item.qty).toFixed(2)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 flex items-center justify-between border-t border-foreground/10 pt-3 text-sm font-semibold">
                    <span>Total</span>
                    <span>${totalPrice.toFixed(2)}</span>
                  </div>
                  <Button
                    className="mt-3 w-full"
                    onPress={() => {
                      setIsOpen(false)
                      navigate('/cart')
                    }}
                  >
                    Go to cart
                  </Button>
                </>
              )}
            </Popover.Dialog>
          </Popover.Content>
        </Popover>
      </nav>
    </header>
  )
}

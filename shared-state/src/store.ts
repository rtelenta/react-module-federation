import { create } from 'zustand'
import type { CartItem, Product } from './types'

type CartState = {
  items: CartItem[]
  addItem: (product: Product) => void
  removeItem: (productId: string) => void
  updateQty: (productId: string, qty: number) => void
  clear: () => void
  totalCount: () => number
  totalPrice: () => number
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  addItem: (product) =>
    set((state) => {
      const existing = state.items.find((item) => item.productId === product.id)
      if (existing) {
        return {
          items: state.items.map((item) =>
            item.productId === product.id ? { ...item, qty: item.qty + 1 } : item
          ),
        }
      }
      return {
        items: [
          ...state.items,
          { productId: product.id, name: product.name, price: product.price, qty: 1 },
        ],
      }
    }),
  removeItem: (productId) =>
    set((state) => ({ items: state.items.filter((item) => item.productId !== productId) })),
  updateQty: (productId, qty) =>
    set((state) => ({
      items: state.items.map((item) => (item.productId === productId ? { ...item, qty } : item)),
    })),
  clear: () => set({ items: [] }),
  totalCount: () => get().items.reduce((sum, item) => sum + item.qty, 0),
  totalPrice: () => get().items.reduce((sum, item) => sum + item.qty * item.price, 0),
}))

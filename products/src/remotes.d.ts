declare module 'sharedState/types' {
  export type Product = {
    id: string
    name: string
    price: number
    emoji: string
  }

  export type CartItem = {
    productId: string
    name: string
    price: number
    qty: number
  }
}

declare module 'sharedState/store' {
  import type { CartItem, Product } from 'sharedState/types'

  type CartState = {
    items: CartItem[]
    addItem: (product: Product) => void
    removeItem: (productId: string) => void
    updateQty: (productId: string, qty: number) => void
    clear: () => void
    totalCount: () => number
    totalPrice: () => number
  }

  export const useCartStore: {
    (): CartState
    <T>(selector: (state: CartState) => T): T
    getState: () => CartState
    subscribe: (listener: (state: CartState, prevState: CartState) => void) => () => void
  }
}

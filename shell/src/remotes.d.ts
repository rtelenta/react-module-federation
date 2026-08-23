declare module 'products/ProductsApp' {
  import type { ComponentType } from 'react'
  const ProductsApp: ComponentType
  export default ProductsApp
}

declare module 'cart/CartApp' {
  import type { ComponentType } from 'react'
  const CartApp: ComponentType
  export default CartApp
}

declare module 'products/mockHandlers' {
  import type { HttpHandler } from 'msw'
  export const handlers: HttpHandler[]
}

declare module 'cart/mockHandlers' {
  import type { HttpHandler } from 'msw'
  export const handlers: HttpHandler[]
}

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

export type Product = {
  id: string
  name: string
  price: number
  emoji: string
}

export type CheckoutResponse = {
  orderId: string
  status: 'confirmed'
}

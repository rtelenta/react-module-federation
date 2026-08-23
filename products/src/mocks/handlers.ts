import { http, HttpResponse } from 'msw'
import type { Product } from 'sharedState/types'

const products: Product[] = [
  { id: 'p1', name: 'Wireless Headphones', price: 59.99, emoji: '🎧' },
  { id: 'p2', name: 'Mechanical Keyboard', price: 89.99, emoji: '⌨️' },
  { id: 'p3', name: 'Coffee Mug', price: 12.5, emoji: '☕' },
  { id: 'p4', name: 'Desk Lamp', price: 24.0, emoji: '💡' },
  { id: 'p5', name: 'Backpack', price: 45.0, emoji: '🎒' },
  { id: 'p6', name: 'Sunglasses', price: 18.75, emoji: '🕶️' },
]

export const handlers = [
  http.get('http://localhost:5001/api/products', () => {
    return HttpResponse.json(products)
  }),
]

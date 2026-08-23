import { http, HttpResponse, delay } from 'msw'

export const handlers = [
  http.post('http://localhost:5002/api/checkout', async () => {
    await delay(500)
    return HttpResponse.json({ orderId: crypto.randomUUID(), status: 'confirmed' })
  }),
]

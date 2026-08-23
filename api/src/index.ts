import express from 'express'
import cors from 'cors'
import { products } from './data'
import type { CheckoutResponse } from './types'

const PORT = 5004

const app = express()

app.use(
  cors({
    origin: [
      'http://localhost:5000',
      'http://localhost:5001',
      'http://localhost:5002',
      'http://localhost:5003',
    ],
  })
)
app.use(express.json())

app.get('/api/products', (_req, res) => {
  res.json(products)
})

app.post('/api/checkout', (_req, res) => {
  setTimeout(() => {
    const body: CheckoutResponse = { orderId: crypto.randomUUID(), status: 'confirmed' }
    res.json(body)
  }, 500)
})

app.listen(PORT, () => {
  console.log(`api listening on http://localhost:${PORT}`)
})

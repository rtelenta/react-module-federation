# Microfrontends Example (Module Federation) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a 4-app (shell, products, cart, shared-state) Vite + React + TypeScript example demonstrating Module Federation microfrontends with cross-app shared state (Zustand) and mocked APIs (MSW).

**Architecture:** Four fully independent apps (own `package.json`/`node_modules` each, no workspace). `shared-state` exposes a Zustand cart store via Module Federation; `products` and `cart` each consume that store as a remote and expose one top-level component; `shell` hosts a router and mounts `products`/`cart` as federated remotes, reading the same store for a live header cart count.

**Tech Stack:** Vite, React 19, TypeScript, `@module-federation/vite`, Zustand, MSW (`msw`), `react-router-dom` (shell only), `concurrently` (root only).

**Spec:** [docs/superpowers/specs/2026-08-22-microfrontends-example-design.md](../specs/2026-08-22-microfrontends-example-design.md)

## Global Constraints

- No monorepo/workspace tooling — each app has its own `package.json` and is `pnpm install`-able standalone.
- No automated test suite — verification per task is `pnpm build` (tsc + vite build) succeeding, plus a final end-to-end manual browser check.
- No SSR/SSG, no auth, no CI/CD.
- Package manager is pnpm for every install/run.
- Any nested `.git` folder created by scaffolding tools inside an app directory must be deleted immediately after scaffolding — this repo has exactly one root-level `.git`.
- Ports: `shell` 5000, `products` 5001, `cart` 5002, `shared-state` 5003.
- `react`, `react-dom` are federation `shared: { singleton: true }` in every app that has a federation config. `zustand` is a real dependency of `shared-state` only (it owns the only code that literally imports `zustand`) and is not declared in any other app's federation `shared` block.
- Every remote app (`shared-state`, `products`, `cart`) sets `build: { target: 'esnext', modulePreload: false }` and `server: { port, origin: 'http://localhost:<port>', cors: true }`, plus `preview: { port }`.
- All commands below assume the working directory is the repo root (`/home/renzo/projects/react-module-federation`) unless a step says otherwise.

---

### Task 1: Root project scaffolding

**Files:**
- Create: `package.json` (root)
- Create: `.gitignore` (root)
- Create: `README.md` (root, stub — filled in fully in Task 6)

**Interfaces:**
- Produces: root `pnpm dev` script that later tasks' apps are wired into (Task 6 finalizes it once all four app folders exist).

- [ ] **Step 1: Create root `package.json`**

```json
{
  "name": "react-module-federation-demo",
  "private": true,
  "version": "1.0.0",
  "description": "Example: microfrontends with Vite Module Federation, shared state, and mocked APIs.",
  "scripts": {
    "dev": "concurrently -n shared-state,products,cart,shell -c blue,green,yellow,magenta \"pnpm --dir shared-state dev\" \"pnpm --dir products dev\" \"pnpm --dir cart dev\" \"pnpm --dir shell dev\""
  },
  "devDependencies": {
    "concurrently": "^9.0.0"
  }
}
```

- [ ] **Step 2: Create root `.gitignore`**

```
node_modules
dist
.DS_Store
*.local
```

- [ ] **Step 3: Create a stub root `README.md`**

```markdown
# Module Federation Microfrontends Example

Work in progress — full documentation added once all apps are built.
```

- [ ] **Step 4: Install root devDependencies**

Run: `pnpm install`
Expected: creates root `node_modules/` and `pnpm-lock.yaml`, no errors.

- [ ] **Step 5: Commit**

```bash
git add package.json .gitignore README.md pnpm-lock.yaml
git commit -m "chore: scaffold root project (dev orchestration only, not a workspace)

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 2: `shared-state` app — Zustand store exposed via Module Federation

**Files:**
- Create: `shared-state/` (scaffolded via `create-vite`, template `react-ts`)
- Create: `shared-state/src/types.ts`
- Create: `shared-state/src/store.ts`
- Modify: `shared-state/src/App.tsx`
- Modify: `shared-state/vite.config.ts`
- Modify: `shared-state/package.json`

**Interfaces:**
- Produces: `Product` and `CartItem` types (`shared-state/src/types.ts`), and `useCartStore` (`shared-state/src/store.ts`) with shape:
  ```ts
  type CartState = {
    items: CartItem[]
    addItem: (product: Product) => void
    removeItem: (productId: string) => void
    updateQty: (productId: string, qty: number) => void
    clear: () => void
    totalCount: () => number
    totalPrice: () => number
  }
  ```
  Exposed via federation as `sharedState/types` and `sharedState/store`, served from `http://localhost:5003/remoteEntry.js`.

- [ ] **Step 1: Scaffold with create-vite**

Run: `pnpm create vite@latest shared-state -- --template react-ts`
Expected: `shared-state/` created with the standard Vite React+TS template files.

- [ ] **Step 2: Remove any nested `.git` from the scaffold**

Run: `rm -rf shared-state/.git`
Expected: no `.git` directory remains under `shared-state/`.

- [ ] **Step 3: Install base dependencies and add federation + zustand**

Run:
```bash
cd shared-state
pnpm install
pnpm add zustand
pnpm add -D @module-federation/vite
cd ..
```
Expected: all installs succeed, `shared-state/package.json` now lists `zustand` under `dependencies` and `@module-federation/vite` under `devDependencies`.

- [ ] **Step 4: Write `shared-state/src/types.ts`**

```ts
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
```

- [ ] **Step 5: Write `shared-state/src/store.ts`**

```ts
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
```

- [ ] **Step 6: Replace `shared-state/src/App.tsx` with a minimal status page**

```tsx
export default function App() {
  return (
    <div style={{ fontFamily: 'sans-serif', padding: '2rem' }}>
      <h1>shared-state remote</h1>
      <p>
        This app has no UI of its own — it exposes <code>sharedState/store</code> and{' '}
        <code>sharedState/types</code> for other microfrontends to consume via Module
        Federation.
      </p>
    </div>
  )
}
```

- [ ] **Step 7: Write `shared-state/vite.config.ts`**

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { federation } from '@module-federation/vite'

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'sharedState',
      filename: 'remoteEntry.js',
      exposes: {
        './store': './src/store.ts',
        './types': './src/types.ts',
      },
      shared: {
        react: { singleton: true },
        'react-dom': { singleton: true },
      },
    }),
  ],
  build: {
    target: 'esnext',
    modulePreload: false,
  },
  server: {
    port: 5003,
    origin: 'http://localhost:5003',
    cors: true,
  },
  preview: {
    port: 5003,
  },
})
```

- [ ] **Step 8: Build to verify it compiles**

Run: `cd shared-state && pnpm build && cd ..`
Expected: build succeeds, `shared-state/dist/remoteEntry.js` exists.

Run: `ls shared-state/dist/remoteEntry.js`
Expected: file listed (no "No such file" error).

- [ ] **Step 9: Commit**

```bash
git add shared-state
git commit -m "feat: add shared-state remote exposing Zustand cart store

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 3: `products` app — remote exposing `ProductsApp`, consumes `sharedState`

**Files:**
- Create: `products/` (scaffolded via `create-vite`)
- Create: `products/src/remotes.d.ts`
- Create: `products/src/mocks/handlers.ts`
- Create: `products/src/mocks/browser.ts`
- Create: `products/src/ProductsApp.tsx`
- Create: `products/src/ProductsApp.css`
- Modify: `products/src/main.tsx`
- Modify: `products/vite.config.ts`
- Delete: `products/src/App.tsx`, `products/src/App.css` (unused — `main.tsx` renders `ProductsApp` directly)

**Interfaces:**
- Consumes: `useCartStore` from `sharedState/store` (shape defined in Task 2), `Product`/`CartItem` from `sharedState/types` (declared locally via ambient `.d.ts` — see Task 2's Interfaces block for the exact shape to replicate).
- Produces: default-exported `ProductsApp` component, exposed via federation as `products/ProductsApp`, served from `http://localhost:5001/remoteEntry.js`. Also produces `ensureMockingStarted(): Promise<void>` from `products/src/mocks/browser.ts`, used only within this app.

- [ ] **Step 1: Scaffold with create-vite**

Run: `pnpm create vite@latest products -- --template react-ts`
Expected: `products/` created with the standard Vite React+TS template files.

- [ ] **Step 2: Remove any nested `.git` from the scaffold**

Run: `rm -rf products/.git`
Expected: no `.git` directory remains under `products/`.

- [ ] **Step 3: Install base dependencies, add federation + msw**

Run:
```bash
cd products
pnpm install
pnpm add msw
pnpm add -D @module-federation/vite
cd ..
```
Expected: installs succeed; `products/package.json` lists `msw` under `dependencies`, `@module-federation/vite` under `devDependencies`.

- [ ] **Step 4: Generate the MSW service worker script**

Run: `cd products && pnpm dlx msw init public --save && cd ..`
Expected: `products/public/mockServiceWorker.js` created; `products/package.json` gains a `"msw": { "workerDirectory": [...] }` field.

- [ ] **Step 5: Write `products/src/remotes.d.ts`**

```ts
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
```

- [ ] **Step 6: Write `products/src/mocks/handlers.ts`**

```ts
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
```

- [ ] **Step 7: Write `products/src/mocks/browser.ts`**

```ts
import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'

export const worker = setupWorker(...handlers)

let started: Promise<void> | null = null

export function ensureMockingStarted(): Promise<void> {
  if (!import.meta.env.DEV) return Promise.resolve()
  if (!started) {
    started = worker
      .start({
        onUnhandledRequest: 'bypass',
        serviceWorker: { url: 'http://localhost:5001/mockServiceWorker.js' },
      })
      .then(() => undefined)
  }
  return started
}
```

- [ ] **Step 8: Delete the unused scaffold files**

Run: `rm -f products/src/App.tsx products/src/App.css`

- [ ] **Step 9: Write `products/src/ProductsApp.css`**

```css
.products-app {
  font-family: sans-serif;
  padding: 1.5rem;
}

.products-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 1rem;
}

.product-card {
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 1rem;
  text-align: center;
}

.product-emoji {
  font-size: 2.5rem;
  display: block;
}

.product-card button {
  margin-top: 0.5rem;
  cursor: pointer;
}
```

- [ ] **Step 10: Write `products/src/ProductsApp.tsx`**

```tsx
import { useEffect, useState } from 'react'
import { useCartStore } from 'sharedState/store'
import type { Product } from 'sharedState/types'
import { ensureMockingStarted } from './mocks/browser'
import './ProductsApp.css'

export default function ProductsApp() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const addItem = useCartStore((state) => state.addItem)

  useEffect(() => {
    ensureMockingStarted()
      .then(() => fetch('http://localhost:5001/api/products'))
      .then((res) => res.json())
      .then((data: Product[]) => setProducts(data))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <p>Loading products…</p>

  return (
    <div className="products-app">
      <h2>Products</h2>
      <div className="products-grid">
        {products.map((product) => (
          <div key={product.id} className="product-card">
            <span className="product-emoji">{product.emoji}</span>
            <h3>{product.name}</h3>
            <p>${product.price.toFixed(2)}</p>
            <button onClick={() => addItem(product)}>Add to cart</button>
          </div>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 11: Replace `products/src/main.tsx`**

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import ProductsApp from './ProductsApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ProductsApp />
  </StrictMode>
)
```

- [ ] **Step 12: Write `products/vite.config.ts`**

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { federation } from '@module-federation/vite'

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'products',
      filename: 'remoteEntry.js',
      exposes: {
        './ProductsApp': './src/ProductsApp.tsx',
      },
      remotes: {
        sharedState: {
          type: 'module',
          name: 'sharedState',
          entry: 'http://localhost:5003/remoteEntry.js',
        },
      },
      shared: {
        react: { singleton: true },
        'react-dom': { singleton: true },
      },
    }),
  ],
  build: {
    target: 'esnext',
    modulePreload: false,
  },
  server: {
    port: 5001,
    origin: 'http://localhost:5001',
    cors: true,
  },
  preview: {
    port: 5001,
  },
})
```

- [ ] **Step 13: Build to verify it compiles**

Run: `cd products && pnpm build && cd ..`
Expected: build succeeds, `products/dist/remoteEntry.js` exists.

- [ ] **Step 14: Standalone smoke test**

Run: `cd products && pnpm preview & sleep 2 && curl -s http://localhost:5001/api/products; kill %1; cd ..`

Note: this only proves the server serves the app shell — MSW runs in-browser, so `curl` against `/api/products` is expected to 404/fail here (no browser, no service worker). The real check is opening `http://localhost:5001` in a browser and confirming the product grid renders. Do that manually now:

Run: `cd products && pnpm preview` (leave running), open `http://localhost:5001` in a browser.
Expected: page shows 6 product cards with emoji, name, price, and an "Add to cart" button. Stop the preview server (Ctrl+C) when confirmed.

- [ ] **Step 15: Commit**

```bash
git add products
git commit -m "feat: add products remote (MSW-mocked product list, consumes sharedState)

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 4: `cart` app — remote exposing `CartApp`, consumes `sharedState`

**Files:**
- Create: `cart/` (scaffolded via `create-vite`)
- Create: `cart/src/remotes.d.ts`
- Create: `cart/src/mocks/handlers.ts`
- Create: `cart/src/mocks/browser.ts`
- Create: `cart/src/CartApp.tsx`
- Create: `cart/src/CartApp.css`
- Modify: `cart/src/main.tsx`
- Modify: `cart/vite.config.ts`
- Delete: `cart/src/App.tsx`, `cart/src/App.css`

**Interfaces:**
- Consumes: `useCartStore` from `sharedState/store`, `Product`/`CartItem` from `sharedState/types` (same ambient shape as Task 3, Step 5 — copy verbatim, this is intentional duplication since these are independent apps).
- Produces: default-exported `CartApp` component, exposed via federation as `cart/CartApp`, served from `http://localhost:5002/remoteEntry.js`.

- [ ] **Step 1: Scaffold with create-vite**

Run: `pnpm create vite@latest cart -- --template react-ts`

- [ ] **Step 2: Remove any nested `.git` from the scaffold**

Run: `rm -rf cart/.git`

- [ ] **Step 3: Install base dependencies, add federation + msw**

Run:
```bash
cd cart
pnpm install
pnpm add msw
pnpm add -D @module-federation/vite
cd ..
```

- [ ] **Step 4: Generate the MSW service worker script**

Run: `cd cart && pnpm dlx msw init public --save && cd ..`
Expected: `cart/public/mockServiceWorker.js` created.

- [ ] **Step 5: Write `cart/src/remotes.d.ts`**

```ts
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
```

- [ ] **Step 6: Write `cart/src/mocks/handlers.ts`**

```ts
import { http, HttpResponse, delay } from 'msw'

export const handlers = [
  http.post('http://localhost:5002/api/checkout', async () => {
    await delay(500)
    return HttpResponse.json({ orderId: crypto.randomUUID(), status: 'confirmed' })
  }),
]
```

- [ ] **Step 7: Write `cart/src/mocks/browser.ts`**

```ts
import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'

export const worker = setupWorker(...handlers)

let started: Promise<void> | null = null

export function ensureMockingStarted(): Promise<void> {
  if (!import.meta.env.DEV) return Promise.resolve()
  if (!started) {
    started = worker
      .start({
        onUnhandledRequest: 'bypass',
        serviceWorker: { url: 'http://localhost:5002/mockServiceWorker.js' },
      })
      .then(() => undefined)
  }
  return started
}
```

- [ ] **Step 8: Delete the unused scaffold files**

Run: `rm -f cart/src/App.tsx cart/src/App.css`

- [ ] **Step 9: Write `cart/src/CartApp.css`**

```css
.cart-app {
  font-family: sans-serif;
  padding: 1.5rem;
}

.cart-items {
  list-style: none;
  padding: 0;
}

.cart-items li {
  display: flex;
  align-items: center;
  gap: 1rem;
  border-bottom: 1px solid #eee;
  padding: 0.5rem 0;
}

.cart-items input[type='number'] {
  width: 3.5rem;
}

.cart-app button {
  cursor: pointer;
}
```

- [ ] **Step 10: Write `cart/src/CartApp.tsx`**

```tsx
import { useState } from 'react'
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

  async function handleCheckout() {
    setCheckingOut(true)
    await ensureMockingStarted()
    const res = await fetch('http://localhost:5002/api/checkout', { method: 'POST' })
    const data = await res.json()
    setConfirmation(`Order ${data.orderId} confirmed!`)
    clear()
    setCheckingOut(false)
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
      <button onClick={handleCheckout} disabled={checkingOut}>
        {checkingOut ? 'Placing order…' : 'Checkout'}
      </button>
    </div>
  )
}
```

- [ ] **Step 11: Replace `cart/src/main.tsx`**

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import CartApp from './CartApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CartApp />
  </StrictMode>
)
```

- [ ] **Step 12: Write `cart/vite.config.ts`**

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { federation } from '@module-federation/vite'

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'cart',
      filename: 'remoteEntry.js',
      exposes: {
        './CartApp': './src/CartApp.tsx',
      },
      remotes: {
        sharedState: {
          type: 'module',
          name: 'sharedState',
          entry: 'http://localhost:5003/remoteEntry.js',
        },
      },
      shared: {
        react: { singleton: true },
        'react-dom': { singleton: true },
      },
    }),
  ],
  build: {
    target: 'esnext',
    modulePreload: false,
  },
  server: {
    port: 5002,
    origin: 'http://localhost:5002',
    cors: true,
  },
  preview: {
    port: 5002,
  },
})
```

- [ ] **Step 13: Build to verify it compiles**

Run: `cd cart && pnpm build && cd ..`
Expected: build succeeds, `cart/dist/remoteEntry.js` exists.

- [ ] **Step 14: Standalone smoke test**

Run: `cd cart && pnpm preview` (leave running), open `http://localhost:5002` in a browser.
Expected: page shows "Your cart is empty." (no shared state has been populated yet — this is expected standalone). Stop the preview server (Ctrl+C) when confirmed.

- [ ] **Step 15: Commit**

```bash
git add cart
git commit -m "feat: add cart remote (MSW-mocked checkout, consumes sharedState)

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 5: `shell` app — host with routing, mounts `products` and `cart`

**Files:**
- Create: `shell/` (scaffolded via `create-vite`)
- Create: `shell/src/remotes.d.ts`
- Create: `shell/src/RemoteBoundary.tsx`
- Create: `shell/src/Header.tsx`
- Create: `shell/src/App.css`
- Modify: `shell/src/App.tsx`
- Modify: `shell/src/main.tsx`
- Modify: `shell/vite.config.ts`
- Delete: `shell/src/App.css` (scaffold default, replaced by the new one above)

**Interfaces:**
- Consumes: `products/ProductsApp` (default export, `ComponentType`) from `http://localhost:5001/remoteEntry.js`; `cart/CartApp` (default export, `ComponentType`) from `http://localhost:5002/remoteEntry.js`; `useCartStore` from `sharedState/store` (same shape as Task 3/4).
- Produces: nothing consumed by other apps — shell is host-only.

- [ ] **Step 1: Scaffold with create-vite**

Run: `pnpm create vite@latest shell -- --template react-ts`

- [ ] **Step 2: Remove any nested `.git` from the scaffold**

Run: `rm -rf shell/.git`

- [ ] **Step 3: Install base dependencies, add federation + react-router-dom**

Run:
```bash
cd shell
pnpm install
pnpm add react-router-dom
pnpm add -D @module-federation/vite
cd ..
```

- [ ] **Step 4: Write `shell/src/remotes.d.ts`**

```ts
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
```

- [ ] **Step 5: Write `shell/src/RemoteBoundary.tsx`**

```tsx
import { Component, type ReactNode } from 'react'

type Props = { name: string; children: ReactNode }
type State = { hasError: boolean }

export default class RemoteBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: unknown) {
    console.error(`Failed to load remote "${this.props.name}"`, error)
  }

  render() {
    if (this.state.hasError) {
      return (
        <p role="alert">
          Couldn't load the {this.props.name} microfrontend. Is it running?
        </p>
      )
    }
    return this.props.children
  }
}
```

- [ ] **Step 6: Write `shell/src/Header.tsx`**

```tsx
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
```

- [ ] **Step 7: Write `shell/src/App.css`**

```css
body {
  margin: 0;
  font-family: sans-serif;
}

.shell-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.5rem;
  background: #222;
  color: #fff;
}

.cart-badge {
  font-weight: bold;
}

.shell-nav {
  display: flex;
  gap: 1rem;
  padding: 0.75rem 1.5rem;
  background: #f5f5f5;
}

.shell-nav a {
  text-decoration: none;
  color: #222;
  font-weight: 600;
}
```

- [ ] **Step 8: Replace `shell/src/App.tsx`**

```tsx
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import { Suspense, lazy } from 'react'
import Header from './Header'
import RemoteBoundary from './RemoteBoundary'
import './App.css'

const ProductsApp = lazy(() => import('products/ProductsApp'))
const CartApp = lazy(() => import('cart/CartApp'))

export default function App() {
  return (
    <BrowserRouter>
      <Header />
      <nav className="shell-nav">
        <Link to="/">Products</Link>
        <Link to="/cart">Cart</Link>
      </nav>
      <main>
        <Routes>
          <Route
            path="/"
            element={
              <RemoteBoundary name="Products">
                <Suspense fallback={<p>Loading products…</p>}>
                  <ProductsApp />
                </Suspense>
              </RemoteBoundary>
            }
          />
          <Route
            path="/cart"
            element={
              <RemoteBoundary name="Cart">
                <Suspense fallback={<p>Loading cart…</p>}>
                  <CartApp />
                </Suspense>
              </RemoteBoundary>
            }
          />
        </Routes>
      </main>
    </BrowserRouter>
  )
}
```

- [ ] **Step 9: Replace `shell/src/main.tsx`**

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
```

- [ ] **Step 10: Write `shell/vite.config.ts`**

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { federation } from '@module-federation/vite'

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'shell',
      remotes: {
        products: {
          type: 'module',
          name: 'products',
          entry: 'http://localhost:5001/remoteEntry.js',
        },
        cart: {
          type: 'module',
          name: 'cart',
          entry: 'http://localhost:5002/remoteEntry.js',
        },
        sharedState: {
          type: 'module',
          name: 'sharedState',
          entry: 'http://localhost:5003/remoteEntry.js',
        },
      },
      shared: {
        react: { singleton: true },
        'react-dom': { singleton: true },
      },
    }),
  ],
  build: {
    target: 'esnext',
  },
  server: {
    port: 5000,
    origin: 'http://localhost:5000',
    cors: true,
  },
  preview: {
    port: 5000,
  },
})
```

- [ ] **Step 11: Build to verify it compiles**

Run: `cd shell && pnpm build && cd ..`
Expected: build succeeds.

- [ ] **Step 12: Commit**

```bash
git add shell
git commit -m "feat: add shell host app (routing, header, mounts products/cart remotes)

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 6: End-to-end wiring, README, and full manual verification

**Files:**
- Modify: `README.md` (root)

**Interfaces:**
- Consumes: nothing new — this task only runs and verifies the system built in Tasks 1–5.

- [ ] **Step 1: Install every app's dependencies fresh (proves standalone installability)**

Run:
```bash
for d in shared-state products cart shell; do (cd "$d" && pnpm install); done
```
Expected: all four succeed independently with no cross-app resolution errors.

- [ ] **Step 2: Start all four dev servers**

Run: `pnpm dev` (from repo root)
Expected: `concurrently` starts all four `vite dev` servers; console shows each app ready on its port (5000, 5001, 5002, 5003) with no federation/module-resolution errors in any of the four logs.

- [ ] **Step 3: Manually verify the end-to-end flow in a browser**

With `pnpm dev` still running:
1. Open `http://localhost:5000/`.
   Expected: shell header ("🛍️ Shop", "Cart: 0"), nav links, and the Products grid (6 items) all render.
2. Click "Add to cart" on two different products.
   Expected: header's "Cart: N" updates immediately (no page reload) — this proves the store instance is genuinely shared, not polled.
3. Click "Cart" in the nav.
   Expected: `/cart` shows the same two items with correct quantities and a running total.
4. Click "Checkout".
   Expected: after a short delay, a confirmation message with an order id appears, the cart list empties, and going back to `/` then checking the header shows "Cart: 0".
5. Stop the `products` dev server only (Ctrl+C in its process, or `kill` the port-5001 process) and reload `http://localhost:5000/`.
   Expected: the Products route shows the `RemoteBoundary` fallback text ("Couldn't load the Products microfrontend...") instead of a blank page or a crash; the Cart route still works.

Restart `pnpm dev` afterward if further steps are needed.

- [ ] **Step 4: Write the final root `README.md`**

```markdown
# Module Federation Microfrontends Example

A frontend-only example of microfrontends built with **Vite + React +
TypeScript + Module Federation**. Three independently-runnable
microfrontends (`products`, `cart`) composed at runtime by a `shell`
host, sharing live state via a federated Zustand store (`shared-state`).
APIs are mocked with MSW — there is no backend.

This project intentionally is **not a monorepo**. Each app below has
its own `package.json`, its own `node_modules`, and its own dev
server — in a real organization each would live in its own repository
and be deployed independently. The root `package.json` only exists as
a local convenience to start all four dev servers together.

## Apps

| App | Port | Role |
|---|---|---|
| `shared-state` | 5003 | Exposes a Zustand cart store (`sharedState/store`) via Module Federation. No UI of its own. |
| `products` | 5001 | Exposes `products/ProductsApp`. Fetches a mocked product list (MSW) and adds items to the shared cart store. |
| `cart` | 5002 | Exposes `cart/CartApp`. Reads/mutates the shared cart store and calls a mocked checkout endpoint (MSW). |
| `shell` | 5000 | Host app. Routes `/` → Products, `/cart` → Cart, and shows a persistent header with a live cart count. |

## Running it

From the repo root:

```bash
pnpm install   # root-level, only installs `concurrently`
pnpm dev       # starts all four apps together via concurrently
```

Then open http://localhost:5000.

Each app can also be run completely on its own — e.g.:

```bash
cd products
pnpm install
pnpm dev
```

Opening `http://localhost:5001` directly shows the Products
microfrontend standalone (it still talks to `shared-state`, since that
remote must also be running).

## How state sharing works

`shared-state` exposes a Zustand store as a federated module. Because
`react`, `react-dom` are configured as federation `shared: { singleton:
true }` dependencies across all four apps, and the store module itself
is only ever loaded once (from `shared-state`'s own bundle) no matter
how many apps import it, every consumer (`products`, `cart`, `shell`)
gets the exact same running store instance. Adding an item in
`products` re-renders `shell`'s header and `cart`'s item list
instantly — no events, no polling, no prop drilling across the
federation boundary.

## How the mocked APIs work

Each of `products` and `cart` owns its own MSW handlers and its own
`mockServiceWorker.js`, pinned to its own origin (`localhost:5001` /
`localhost:5002`) — even when their component is running embedded
inside the shell page (`localhost:5000`). This mirrors how each
microfrontend would call its own real backend in production; only the
network layer is faked.

## What's deliberately out of scope

No SSR/SSG, no automated test suite, no CI/CD, no auth, no shared
design system between apps — kept minimal on purpose for a reference
example.
```

- [ ] **Step 5: Commit**

```bash
git add README.md
git commit -m "docs: write full README covering architecture, running, and state sharing

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

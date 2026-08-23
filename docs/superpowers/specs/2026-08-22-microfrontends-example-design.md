# Microfrontends Example (Module Federation) — Design Spec

Date: 2026-08-22

## Purpose

A learning/reference example demonstrating how microfrontends work with
Vite Module Federation: independent apps, each deployable on its own,
composed at runtime by a shell, sharing state across app boundaries.
Frontend-only, mocked APIs, no backend, no SSR/SSG.

Explicitly **not** a monorepo: each app is a standalone project with its
own `package.json`, dependencies, and dev server, to mirror how this
would be split across separate repos in a real org. A minimal root-level
script exists purely as a local convenience to start all four dev
servers together — it does not hoist or share dependencies.

## Success criteria

- `pnpm install` succeeds independently inside each of the 4 app folders.
- Running the root dev script starts all 4 apps and:
  - Loading the shell at `http://localhost:5000/` shows the Products
    microfrontend (fetched via a mocked API) and a persistent header
    with a live cart count.
  - Clicking "Add to cart" on a product immediately updates the header
    count (proves shared state — same store instance across apps, not
    polling).
  - Navigating to `/cart` shows the Cart microfrontend rendering the
    same items added from Products.
  - Clicking "Checkout" in Cart calls a mocked `POST /api/checkout`,
    clears the cart, and the header count resets to 0.
- Stopping/removing the `cart` or `products` app folder does not break
  the ability to `pnpm install`/build the others independently (no
  hidden cross-app import outside of the federation remote URLs).

## Apps

| App | Port | Role | Exposes | Consumes (remotes) |
|---|---|---|---|---|
| `shared-state` | 5003 | Remote | `./store`, `./types` | — |
| `products` | 5001 | Remote | `./ProductsApp` | `sharedState` |
| `cart` | 5002 | Remote | `./CartApp` | `sharedState` |
| `shell` | 5000 | Host | — | `products`, `cart`, `sharedState` |

Import graph is acyclic: `shell → {products, cart, sharedState}`,
`products → sharedState`, `cart → sharedState`.

## Tech stack

- Vite + React + TypeScript in every app.
- Module Federation via `@module-federation/vite` (chosen over
  `@originjs/vite-plugin-federation` for better native `vite dev` / HMR
  support — this needs validating during implementation; see Risks).
- State sharing: Zustand store (`useCartStore`) defined in
  `shared-state` and exposed as a federated module. `react`,
  `react-dom`, and `zustand` are configured as **singletons** in every
  app's federation `shared` config so all apps resolve to the same
  running store instance — genuine cross-microfrontend reactivity, not
  events or polling.
- Routing: `react-router` lives only in `shell`. `products` mounts at
  `/`, `cart` mounts at `/cart`.
- Mocked APIs: MSW (Mock Service Worker), one independent worker setup
  per app that needs it (`products`, `cart`) — not shared, since each
  app would talk to its own backend in a real deployment.
- Dev orchestration: a root `package.json` (not a workspace) with a
  `pnpm dev` script using `concurrently` to start all 4 apps' dev
  servers together. Root `package.json` has no `dependencies` shared
  with the apps beyond `concurrently` itself as a devDependency.

## Shared state contract (`shared-state`)

```ts
// shared-state/src/types.ts
export type Product = { id: string; name: string; price: number; emoji: string }
export type CartItem = { productId: string; name: string; price: number; qty: number }

// shared-state/src/store.ts
type CartState = {
  items: CartItem[]
  addItem: (product: Product) => void
  removeItem: (productId: string) => void
  updateQty: (productId: string, qty: number) => void
  clear: () => void
  totalCount: () => number
  totalPrice: () => number
}
export const useCartStore: /* zustand store */
```

`addItem` increments `qty` if the product is already in the cart rather
than duplicating a row.

## Mocked APIs (MSW)

- `products/src/mocks/handlers.ts`: `GET /api/products` → returns a
  hardcoded array of 6 `Product` records (id, name, price, emoji as a
  stand-in for an image).
- `cart/src/mocks/handlers.ts`: `POST /api/checkout` → simulated
  ~500ms delay, returns `{ orderId: string, status: 'confirmed' }`.
  On success the Cart app calls `useCartStore.getState().clear()`.
- Each worker starts in `main.tsx` gated by `import.meta.env.DEV`,
  using `msw/browser`'s `setupWorker`. Standard MSW browser
  `mockServiceWorker.js` is generated per app via `npx msw init`.

## Folder structure

```
react-module-federation/
  package.json                 # root convenience script only, not a workspace
  README.md                    # architecture explanation + how to run
  docs/superpowers/specs/...   # this file
  shared-state/
    src/{main.tsx, App.tsx, store.ts, types.ts}
    index.html, vite.config.ts, package.json, tsconfig.json
  products/
    src/{main.tsx, App.tsx, ProductsApp.tsx, mocks/{handlers.ts,browser.ts}}
    src/remotes.d.ts           # ambient types for the sharedState remote
    index.html, vite.config.ts, package.json, tsconfig.json
  cart/
    src/{main.tsx, App.tsx, CartApp.tsx, mocks/{handlers.ts,browser.ts}}
    src/remotes.d.ts
    index.html, vite.config.ts, package.json, tsconfig.json
  shell/
    src/{main.tsx, App.tsx, Header.tsx}
    src/remotes.d.ts           # ambient types for products/cart/sharedState remotes
    index.html, vite.config.ts, package.json, tsconfig.json
```

Every app that consumes remotes gets a hand-written `remotes.d.ts`
ambient module declaration (e.g. `declare module 'products/ProductsApp'`)
since cross-app federated types are not auto-inferred here — kept
simple and explicit for an example project rather than introducing a
shared types-publishing pipeline.

## Error handling

- Federated remote loading failure (e.g. a remote isn't running): shell
  wraps each remote import in a `React.lazy` + `Suspense` +
  `ErrorBoundary` so one missing microfrontend shows an inline error
  message instead of blanking the whole shell.
- MSW handlers cover only the happy path — no simulated failure
  responses, since this is a demonstration project, not a resilience
  test.

## Out of scope

- No automated test suite (manual verification per Success Criteria).
- No SSR/SSG.
- No shared design system / component library between apps.
- No CI/CD, Docker, or deployment configuration.
- No auth.

## Risks / things to validate during implementation

- `@module-federation/vite` dev-server behavior is less battle-tested
  than `@originjs/vite-plugin-federation`. If HMR/dev-server federation
  proves unreliable during implementation, fall back to
  `vite build --watch` + `vite preview` per app (documented in the
  original design discussion) and note the change in the README.

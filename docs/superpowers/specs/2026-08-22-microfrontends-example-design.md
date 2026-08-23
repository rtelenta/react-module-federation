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
- Module Federation via `@module-federation/vite`'s `federation()` Vite
  plugin (chosen over `@originjs/vite-plugin-federation` for native
  `vite dev` support — confirmed via the project's own docs, which
  state `vite dev` is supported directly, no build+preview workaround
  needed). Each remote sets `build.target: 'esnext'` and
  `server: { origin, cors: true }` so emitted chunk URLs and
  cross-origin fetches resolve correctly when consumed from another
  app's origin.
- State sharing: Zustand store (`useCartStore`) defined in
  `shared-state` and exposed as a federated module. `react`,
  `react-dom`, and `zustand` are configured as **singletons** in every
  app's federation `shared` config so all apps resolve to the same
  running store instance — genuine cross-microfrontend reactivity, not
  events or polling.
- Routing: `react-router` lives only in `shell`. `products` mounts at
  `/`, `cart` mounts at `/cart`.
- Mocked APIs: MSW (Mock Service Worker). Each app's fetch calls still
  target its own owning origin, matching how it would talk to its own
  backend in a real deployment, but the *worker instance* is singular
  per document: standalone each app starts its own, while composed
  under the shell `shell/src/mocks/bootstrap.ts` is the single place
  that aggregates every remote's handlers into one `setupWorker()`
  call (see "Mocked APIs (MSW)" below for why).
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
- **Worker startup is consolidated in the shell, not per-app, when
  composed.** When `products`/`cart` run standalone, their own
  `main.tsx` calls an `ensureMockingStarted()` helper (in
  `mocks/browser.ts`) that starts a single-instance MSW worker built
  from that app's own handlers, gated by `import.meta.env.DEV`. But
  when the shell mounts `ProductsApp`/`CartApp` as federated remotes,
  only the *shell's* `main.tsx` runs — a worker bootstrapped in
  `products/main.tsx` never starts, and `products`/`cart` don't try:
  in the composed case they start no worker at all, and only expose
  their raw `handlers` array via federation (`./mockHandlers`).
  `shell/src/mocks/bootstrap.ts` is the single place that imports
  every remote's handlers, registers them all on one `setupWorker()`
  call, and is awaited in `shell/src/main.tsx` before `<App/>` renders.
  This consolidation exists because multiple independent MSW worker
  instances registered in the same document race each other per
  request — a non-matching instance's fast passthrough can beat the
  matching instance's async mocked response — so one worker per
  document was required for correctness, not just tidiness.
- **Cross-origin scoping — corrected after real-browser testing
  (Task 6):** the fetch calls use **absolute URLs back to the owning
  app's own origin** (`http://localhost:5001/api/products`, etc.) —
  each mocked "backend" is addressed by the app that owns it, matching
  how it would work with a real backend per service. The **service
  worker registration does not and cannot follow the same rule**:
  browsers enforce that `ServiceWorkerContainer.register()`'s
  scriptURL must be same-origin with the document calling it, with no
  CORS opt-out, so a worker pinned to `http://localhost:5001/mockServiceWorker.js`
  fails outright when that code executes inside the shell's document
  (origin `localhost:5000`). Each app's `mocks/browser.ts` therefore
  registers its worker with MSW's **default relative scriptURL**
  (resolved against whichever document is currently hosting the code —
  its own origin when run standalone, the shell's origin when
  embedded). This still works for interception: a service worker's
  fetch-event handler intercepts every outgoing request from pages it
  controls regardless of the request's *target* origin, so the
  already-absolute `http://localhost:500N/api/...` fetch calls are
  still caught and mocked correctly once the worker is registered.
  The consequence: **every origin that may host a page composing
  MSW-backed remotes needs its own copy of the generic
  `mockServiceWorker.js` runtime shim** — so `shell/public/` carries
  one too, alongside `products/public/` and `cart/public/`. This file
  is handler-agnostic boilerplate (identical bytes regardless of which
  app generated it), not a leak of products/cart's mock internals into
  shell.
- Standard MSW browser `mockServiceWorker.js` is generated via
  `pnpm dlx msw init public --save` in `products`, `cart`, **and
  `shell`**.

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

- `@module-federation/vite` is newer/less battle-tested than
  `@originjs/vite-plugin-federation`. If `vite dev` federation proves
  unreliable while building a given app, fall back to
  `vite build --watch` + `vite preview` for that app only and note the
  change in the README.
- Vite-scaffolding tools (`create-vite`) may initialize a nested `.git`
  folder inside each app directory. Each scaffolding task must remove
  any nested `.git` immediately after scaffolding so the whole project
  stays a single root-level git repo.

# Microfrontends Example (Module Federation) — Design Spec

Date: 2026-08-22

## Purpose

A learning/reference example demonstrating how microfrontends work with
Vite Module Federation: independent apps, each deployable on its own,
composed at runtime by a shell, sharing state across app boundaries.
No SSR/SSG. A small standalone `api` app provides real HTTP endpoints
(not mocked) backing `products`/`cart` — a minimal Express server, not
a production-grade backend, added in a later refactor that replaced
the original MSW-mocked-network approach (see "Post-launch refactor:
MSW → real api app" below).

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
| `api` | 4004 | Standalone HTTP server (not federated) | `GET /api/products`, `POST /api/checkout` | — |
| `shared-state` | 5003 | Remote | `./store`, `./types` | — |
| `products` | 5001 | Remote | `./ProductsApp` | `sharedState`; calls `api` over HTTP |
| `cart` | 5002 | Remote | `./CartApp` | `sharedState`; calls `api` over HTTP |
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
- API: a standalone Express server (`api`, port 4004, TypeScript, own
  `package.json`/dev server via `tsx watch`) providing real HTTP
  endpoints — `GET /api/products`, `POST /api/checkout` — with CORS
  enabled for every other app's origin. `products` and `cart` call it
  directly with absolute URLs, standalone or composed alike, since
  it's one shared origin rather than one-per-app. (This replaced an
  earlier MSW-based mocked-network design — see "Post-launch refactor:
  MSW → real api app" below.)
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

## The `api` app

- `api/src/data.ts`: hardcoded array of 6 `Product` records (id, name,
  price, emoji as a stand-in for an image) — the same data the earlier
  MSW handlers returned.
- `api/src/index.ts`: Express app, `GET /api/products` returns that
  array; `POST /api/checkout` simulates a ~500ms delay then returns
  `{ orderId: string, status: 'confirmed' }`. On success the Cart app
  calls `useCartStore.getState().clear()`.
- CORS is enabled for `localhost:5000`–`5003` (every other app's dev
  origin) so both standalone and shell-composed `products`/`cart` can
  call it without a proxy.
- `products`/`cart` fetch it with the same absolute URL
  (`http://localhost:4004/api/...`) whether running standalone or
  composed inside the shell — one shared origin, not one-per-app.
- `api` is not part of the Module Federation graph. It's a plain
  Express server with its own `package.json` and `tsx watch` dev
  script (port 4004), started alongside the four federated apps by the
  root `pnpm dev` script.

## Post-launch refactor: MSW → real `api` app

The original implementation (Tasks 1-9 below) used MSW (Mock Service
Worker) with a consolidated single `setupWorker()` instance in the
shell — a design that required real-browser debugging across three
iterations to get right (see the Errors/fixes trail in the plan and
ledger). A later refactor replaced MSW entirely with the standalone
`api` app described above: `products/src/mocks/`, `cart/src/mocks/`,
and `shell/src/mocks/bootstrap.ts` were deleted; the `msw` dependency
was removed from `products`, `cart`, and `shell`; the generated
`mockServiceWorker.js` files were removed from all three apps'
`public/` directories; and both `ProductsApp.tsx`'s and
`CartApp.tsx`'s fetch calls were repointed from their own origin
(`5001`/`5002`) to the shared `api` origin (`4004`). This removed an
entire category of complexity (service-worker cross-origin
registration, multi-worker-instance races) at the cost of needing a
real (if minimal) server process running during development — judged
a worthwhile trade for a reference project, since it also makes the
example's network layer look more like a real deployment.

## Post-launch refactor 2: HeroUI restyle

A second post-launch refactor replaced the original plain-CSS styling in
`shell`, `products`, and `cart` with [HeroUI](https://heroui.com) v3 +
Tailwind CSS v4 (dark theme only) + `lucide-react` icons, added
independently to each of the three apps (no shared package, consistent
with the non-monorepo constraint — Tailwind's theme tokens ship inside
`@heroui/styles` itself, so the look stays visually identical across
apps without a literal shared config file). Each app's old
`*.css`/`App.css` file was deleted in favor of Tailwind utility classes;
`index.css` now just does `@import "tailwindcss"; @import
"@heroui/styles";`. `products`/`cart` import that CSS from inside their
federation-exposed component (not only `main.tsx`), so the compiled
styles are also injected when `shell` lazy-loads them as remotes.

Notable additions: the shell header's cart icon opens a `Popover`
cart-preview dropdown (items, total, "Go to cart"); `Spinner` covers both
the products-loading and remote-federated-module-loading states; and the
checkout confirmation replaced raw `Order <uuid> confirmed!` text with a
`Card` showing a check-circle icon, an "Order confirmed!" headline, an
item-count/total summary, and the order ID as a small muted detail.

## Post-launch refactor 3: dts-generated federation types

Replaced most of the hand-written `remotes.d.ts` ambient declarations with
`@module-federation/vite`'s built-in `dts` feature: `shared-state` sets
`dts.generateTypes` in its `federation()` config; `shell`, `products`, and
`cart` set `dts.consumeTypes` (pinning `remoteTypeUrls` to each remote's own
dev-server port explicitly, rather than relying on the plugin's default
URL-discovery, which raced against the remote's type build on cold start).
Each consuming app also needed a `paths: { "*": ["./@mf-types/*"] }` entry
added to its `tsconfig.app.json` (the dts plugin does not write this itself)
and `zustand` added as a devDependency purely for type resolution, since the
generated `.d.ts` for `sharedState/store` now references zustand's real
types (`UseBoundStore<StoreApi<CartState>>`) instead of the old hand-rolled
approximation. `@mf-types/` is git-ignored in every app.

This fully replaced the hand-written declarations for `sharedState/store`
and `sharedState/types` — the part of the old `remotes.d.ts` most likely to
drift from the real store shape. It did **not** work for `products/ProductsApp`
and `cart/CartApp`: in this project's dev environment, `products` and `cart`
are each both a dts producer (they `expose`) and a dts consumer (they
consume `sharedState`), and the dts-plugin serves a combined producer/consumer
app's type archive only via an internal dev-time broker server bound to an
auto-detected network interface — which resolved to an unreachable address
here, so `shell` could never fetch their types. `shell/src/remotes.d.ts`
still hand-declares just those two component modules (trivial
`ComponentType` stubs, low staleness risk) as a fallback; their own
`generateTypes` config is left on in case a different environment's network
setup makes the broker path reachable.

## Folder structure

```
react-module-federation/
  package.json                 # root convenience script only, not a workspace
  README.md                    # architecture explanation + how to run
  docs/superpowers/specs/...   # this file
  api/
    src/{index.ts, data.ts, types.ts}
    package.json, tsconfig.json   # plain Express server, not federated
  shared-state/
    src/{main.tsx, App.tsx, store.ts, types.ts}
    index.html, vite.config.ts, package.json, tsconfig.json
  products/
    src/{main.tsx, App.tsx, ProductsApp.tsx}
    src/remotes.d.ts           # ambient types for the sharedState remote
    index.html, vite.config.ts, package.json, tsconfig.json
  cart/
    src/{main.tsx, App.tsx, CartApp.tsx}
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

# Module Federation Microfrontends Example

A frontend-only-per-microfrontend example of microfrontends built with
**Vite + React + TypeScript + Module Federation**. Two
independently-runnable microfrontends (`products`, `cart`) composed at
runtime by a `shell` host, sharing live state via a federated Zustand
store (`shared-state`, itself a third independently-runnable app,
though it has no UI of its own). A small standalone `api` app serves
real HTTP endpoints backing `products`/`cart` — a minimal Express
server, not a real production backend, but genuine HTTP rather than a
mocked network layer.

This project intentionally is **not a monorepo**. Each app below has
its own `package.json`, its own `node_modules`, and its own dev
server — in a real organization each would live in its own repository
and be deployed independently. The root `package.json` only exists as
a local convenience to start all five dev servers together.

## Apps

| App | Port | Role |
|---|---|---|
| `api` | 4004 | Standalone Express server. `GET /api/products`, `POST /api/checkout`. Backs both `products` and `cart`. |
| `shared-state` | 5003 | Exposes a Zustand cart store (`sharedState/store`) via Module Federation. No UI of its own. |
| `products` | 5001 | Exposes `products/ProductsApp`. Fetches the product list from `api` and adds items to the shared cart store. |
| `cart` | 5002 | Exposes `cart/CartApp`. Reads/mutates the shared cart store and calls `api`'s checkout endpoint. |
| `shell` | 5000 | Host app. Routes `/` → Products, `/cart` → Cart, and shows a persistent header with a live cart count. |

## Running it

Each app needs its own dependencies installed once (this is not a
workspace, so no root-level install hoists them). From the repo root:

```bash
pnpm install       # root-level, only installs `concurrently`
pnpm install:all   # installs each app's own dependencies independently
pnpm dev           # starts all five apps together via concurrently
```

Then open http://localhost:5000.

Each app can also be run completely on its own — e.g.:

```bash
cd products
pnpm install
pnpm dev
```

Opening `http://localhost:5001` directly shows the Products
microfrontend standalone (it still talks to `shared-state` and `api`,
since both must also be running).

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

## UI

`shell`, `products`, and `cart` each independently install
[HeroUI](https://heroui.com) (v3) + Tailwind CSS v4 + `lucide-react` for
icons — dark theme only, enabled via `class="dark"` on each app's
`index.html`. Tailwind's content scanning is per-app (no monorepo, so no
shared config), but the theme is visually identical since HeroUI ships
its own design tokens. `products`/`cart` import their compiled CSS from
inside their exposed component (`ProductsApp.tsx`/`CartApp.tsx`, not just
`main.tsx`) so the styles load correctly when federated into `shell`, not
only when run standalone.

- **Header cart popup**: the shell header's cart icon (with a live count
  badge) opens a `Popover` showing cart contents, total, and a "Go to
  cart" button — no route change needed to check the cart.
- **Loaders**: `Spinner` shows while `products` fetches from the API and
  while a remote federated module is still loading (`RemoteBoundary`'s
  `Suspense` fallback).
- **Checkout confirmation**: instead of raw `Order <uuid> confirmed!`
  text, a success `Card` shows a check-circle icon, an "Order confirmed!"
  headline, an order summary (item count + total), and the order ID as a
  small muted detail below — with a "Continue shopping" button.

## How the API works

`api` is a small standalone Express server (port 4004) — not mocked,
not a service worker, just a real HTTP server both `products` and
`cart` call directly:

- `GET /api/products` → the hardcoded product list
- `POST /api/checkout` → a simulated ~500ms delay, then
  `{ orderId, status: 'confirmed' }`

Both `products/src/ProductsApp.tsx` and `cart/src/CartApp.tsx` fetch
absolute URLs (`http://localhost:4004/...`) regardless of whether
they're running standalone or composed inside the shell, since `api`
is one shared origin rather than one-per-app. `api` enables CORS for
`localhost:5000`–`5003` so requests succeed from every app's origin,
standalone or embedded. There's no service worker, no per-origin
registration quirks, and no worker-instance consolidation to reason
about — it's a plain `fetch()` to a plain server.

## What's deliberately out of scope

No SSR/SSG, no automated test suite, no CI/CD, no auth, no shared
design system between apps — kept minimal on purpose for a reference
example.

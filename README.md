# Module Federation Microfrontends Example

A frontend-only example of microfrontends built with **Vite + React +
TypeScript + Module Federation**. Two independently-runnable
microfrontends (`products`, `cart`) composed at runtime by a `shell`
host, sharing live state via a federated Zustand store (`shared-state`,
itself a third independently-runnable app, though it has no UI of its
own). APIs are mocked with MSW — there is no backend.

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

Each app needs its own dependencies installed once (this is not a
workspace, so no root-level install hoists them):

```bash
for d in shared-state products cart shell; do (cd "$d" && pnpm install); done
```

Then, from the repo root:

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

Each of `products` and `cart` owns its own MSW handlers, and each
handler matches requests by an absolute fetch-target URL
(`http://localhost:5001/api/products`, `http://localhost:5002/api/checkout`).
That absolute targeting is what mirrors how each microfrontend would
call its own real backend in production; only the network layer is
faked.

The MSW *worker instance*, however, is singular per document rather
than one-per-app. When `products`/`cart` run standalone, each owns its
own single worker (started from its own `main.tsx`). But when they're
composed inside the shell, `products`/`cart` no longer start a worker
themselves at all — they only expose their raw `handlers` array via
federation (`./mockHandlers`), and `shell/src/mocks/bootstrap.ts` is
the one place that imports every remote's handlers, registers them all
on a single `setupWorker()` call, and awaits it before `shell/src/main.tsx`
renders `<App/>`. This consolidation is necessary, not just tidier:
multiple independent MSW worker instances registered in the same
document race each other on every request, and a non-matching
instance's fast passthrough can beat the matching instance's async
mocked response — so running one worker per remote inside the shell's
single document produced flaky, non-deterministic mocking.

The MSW *worker script* itself always registers relative to whichever
document is currently hosting the code — browsers reject a
service-worker registration whose script URL origin differs from the
registering document's origin. When `products`/`cart` run standalone
that's their own origin (`localhost:5001` / `localhost:5002`), but
when they run embedded as federated remotes inside the shell, the
document is `localhost:5000`. So every origin that may host a page
composing MSW-backed remotes needs its own copy of the generic,
handler-agnostic `mockServiceWorker.js` — which is why `shell/public/`
carries one too, alongside `products/public/` and `cart/public/`.

## What's deliberately out of scope

No SSR/SSG, no automated test suite, no CI/CD, no auth, no shared
design system between apps — kept minimal on purpose for a reference
example.

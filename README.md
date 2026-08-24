# 🧩 React Module Federation — Microfrontends Example

**A hands-on, runnable example of microfrontends** built with **Vite + React + TypeScript + [Module Federation](https://module-federation.io/)**. Independently-runnable apps — each with its own `package.json`, own dev server, own dependencies — composed together at **runtime** by a host shell, sharing live state across app boundaries with zero prop-drilling.

No monorepo. No shared build. No shared deploy. Just apps that agree on a contract and load each other's code over HTTP.

![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)
![Module Federation](https://img.shields.io/badge/Module%20Federation-@module--federation/vite-FF6B6B)
![Zustand](https://img.shields.io/badge/State-Zustand-2D3748)
![HeroUI](https://img.shields.io/badge/UI-HeroUI%20v3%20%2B%20Tailwind%20v4-000000)
![pnpm](https://img.shields.io/badge/package%20manager-pnpm-F69220?logo=pnpm&logoColor=white)

---

## 📸 What it looks like

| Products (`shell` hosting the `products` remote) | Cart preview popover |
|---|---|
| ![Products page](docs/screenshots/shell-products-added.png) | ![Cart popover](docs/screenshots/shell-cart-popover.png) |

| Cart page (`shell` hosting the `cart` remote) | Checkout confirmation |
|---|---|
| ![Cart page](docs/screenshots/shell-cart.png) | ![Checkout confirmed](docs/screenshots/shell-checkout-confirmed.png) |

Adding an item on the **Products** page instantly updates the header badge and the **Cart** page — even though those are two entirely separate applications, built and served independently. That live sync is the whole point of this repo.

---

## 📚 Table of contents

- [Why this exists](#-why-this-exists)
- [Architecture](#-architecture)
- [The apps](#-the-apps)
- [Quick start](#-quick-start)
- [How cross-app state sharing works](#-how-cross-app-state-sharing-works)
- [How type safety works across the federation boundary](#-how-type-safety-works-across-the-federation-boundary)
- [UI & styling](#-ui--styling)
- [The API](#-the-api)
- [Project structure](#-project-structure)
- [What's deliberately out of scope](#-whats-deliberately-out-of-scope)
- [Troubleshooting](#-troubleshooting)

---

## 🤔 Why this exists

This is a **learning/reference project**, not a production template. It exists to answer, with real running code instead of slides, the question: *"How do independently-deployable frontend apps actually share a page — and share state — at runtime?"*

Every app here could be owned by a different team, live in a different repo, ship on a different schedule, and even run its own CI/CD — and the shell would keep working as long as each app honors its published contract (`exposes` in / `remotes` out). Delete `cart`'s entire folder and `products`/`shell` still install and build fine.

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Browser
        shell["🏠 shell (host)\nport 5000\nreact-router"]
    end

    subgraph Remotes["Federated remotes (each its own Vite dev server)"]
        products["🛍️ products\nport 5001\nexposes ProductsApp"]
        cart["🛒 cart\nport 5002\nexposes CartApp"]
        sharedState["🗃️ shared-state\nport 5003\nexposes Zustand store"]
    end

    api["🔌 api\nport 4004\nExpress, plain HTTP\n(not federated)"]

    shell -- "import('products/ProductsApp')" --> products
    shell -- "import('cart/CartApp')" --> cart
    shell -- "import('sharedState/store')" --> sharedState
    products -- "import('sharedState/store')" --> sharedState
    cart -- "import('sharedState/store')" --> sharedState
    products -. "fetch GET /api/products" .-> api
    cart -. "fetch POST /api/checkout" .-> api
```

The import graph is **acyclic**: `shell → {products, cart, shared-state}`, and `products`/`cart → shared-state`. Nothing imports `shell`, and `products`/`cart` never import each other directly.

## 📦 The apps

| App | Port | Role | Exposes | Consumes (remotes) |
|---|:---:|---|---|---|
| 🏠 `shell` | `5000` | **Host** — routes `/` → Products, `/cart` → Cart, renders the persistent header + live cart badge | — | `products`, `cart`, `shared-state` |
| 🛍️ `products` | `5001` | **Remote** — product grid, fetches from `api`, adds items to the shared store | `./ProductsApp` | `shared-state` |
| 🛒 `cart` | `5002` | **Remote** — cart list, quantity editing, checkout | `./CartApp` | `shared-state` |
| 🗃️ `shared-state` | `5003` | **Remote, no UI** — federated Zustand store (the "shared brain") | `./store`, `./types` | — |
| 🔌 `api` | `4004` | **Plain Express server**, not federated | `GET /api/products`, `POST /api/checkout` | — |

Every remote can also run **completely standalone** — visiting `http://localhost:5001` directly renders the Products app on its own page, not composed into the shell.

## 🚀 Quick start

**Prerequisites:** [Node.js](https://nodejs.org/) 20+ and [pnpm](https://pnpm.io/).

```bash
# 1. Clone and enter the repo
git clone <this-repo-url>
cd react-module-federation

# 2. Install the root convenience tooling (just `concurrently`)
pnpm install

# 3. Install each app's own dependencies (NOT a workspace — no hoisting)
pnpm install:all

# 4. Start all five dev servers together
pnpm dev
```

Then open **http://localhost:5000** 🎉

<details>
<summary><strong>Running a single app standalone</strong></summary>

```bash
cd products
pnpm install
pnpm dev
```

Opening `http://localhost:5001` shows the Products microfrontend on its own — it still talks to `shared-state` (5003) and `api` (4004), so those need to be running too if you want live data and a working cart.
</details>

<details>
<summary><strong>Port reference</strong></summary>

| Port | App |
|---|---|
| 5000 | `shell` |
| 5001 | `products` |
| 5002 | `cart` |
| 5003 | `shared-state` |
| 4004 | `api` |
</details>

## 🔗 How cross-app state sharing works

`shared-state` exposes a **Zustand store** (`useCartStore`) as a federated module — a real, running JavaScript module instance, not a copy of its source.

Two things make it stay in sync across apps that never import each other's source code:

1. **`react` and `react-dom` are configured as [`singleton: true`](https://module-federation.io/) in every app's federation config.** Compatible versions get deduped to one running copy across the whole page — no duplicate React instances, no broken hooks.
2. **The store module is only ever loaded once** — from `shared-state`'s own bundle — no matter how many apps `import('sharedState/store')`. Every consumer (`shell`, `products`, `cart`) is holding a reference to the *exact same* store instance.

The result: clicking "Add to cart" in `products` re-renders `shell`'s header badge and `cart`'s item list **instantly** — no events, no polling, no context providers spanning the federation boundary.

```ts
// shared-state/src/store.ts (simplified)
export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  addItem: (product) => set((state) => { /* ... */ }),
  totalCount: () => get().items.reduce((n, i) => n + i.qty, 0),
  // ...
}))
```

```tsx
// products/src/ProductsApp.tsx — a completely separate app, same store
import { useCartStore } from 'sharedState/store'

const addItem = useCartStore((s) => s.addItem)
```

## 🧠 How type safety works across the federation boundary

TypeScript can't natively "see" into a module that's fetched over HTTP from a different Vite dev server. This project uses **[`@module-federation/vite`'s built-in `dts` feature](https://module-federation.io/)** to solve that for real, instead of hand-maintaining `.d.ts` stubs:

- `shared-state` sets `dts.generateTypes` — on every dev-server start, it runs `tsc` over its exposed files and serves the result as a downloadable type bundle.
- `shell`, `products`, and `cart` set `dts.consumeTypes`, pinning each remote's type-bundle URL explicitly and unzipping it into a git-ignored `@mf-types/` folder, resolved via a `paths` entry in `tsconfig.app.json`.

So `import { useCartStore } from 'sharedState/store'` is **type-checked against the real store's real shape** — rename a field in `shared-state`, and every consumer sees a compile error, not a silent runtime surprise. (`shell/src/remotes.d.ts` still hand-declares two trivial component-shape stubs for `products`/`cart`, documented inline — see [`docs/superpowers/specs/`](docs/superpowers/specs/) for the full story.)

## 🎨 UI & styling

Every app independently installs **[HeroUI](https://heroui.com) v3 + Tailwind CSS v4 + `lucide-react`** — dark theme only. There's no shared package (consistent with the non-monorepo design), but the look stays pixel-identical across apps because HeroUI ships its own design tokens with the package, not via a shared local config.

| Feature | Where |
|---|---|
| 🛒 **Cart preview popover** | Header cart icon → `Popover` with items, running total, "Go to cart" |
| ⏳ **Loading states** | `Spinner` while `products` fetches, and while a federated remote is still downloading |
| ✅ **Checkout confirmation** | A `Card` with a check-circle icon, order summary, and order ID — not raw text |

`products`/`cart` import their compiled CSS from *inside* their exposed component (not only `main.tsx`), so styles load correctly whether the app runs standalone or gets lazy-loaded as a remote inside `shell`.

> **Trade-off, called out honestly:** since each app ships its own Tailwind+HeroUI CSS independently, the composed shell page loads **duplicate CSS** for every remote it mounts (unlike React, which gets true singleton dedup). Fine for a reference project; a real org would solve this with a shared design-system package.

## 🔌 The API

`api` is a small **standalone Express server** (port 4004) — real HTTP, not mocked, not a service worker:

- `GET /api/products` → the hardcoded product list
- `POST /api/checkout` → ~500ms simulated delay, then `{ orderId, status: 'confirmed' }`

Both `products` and `cart` call it with the same absolute URL (`http://localhost:4004/...`) whether they're running standalone or composed inside `shell`, since `api` is **one shared origin**, not one per app. CORS is enabled for every other app's dev origin (`5000`–`5003`).

## 🗂️ Project structure

```
react-module-federation/
├── package.json              # root convenience script only — NOT a workspace
├── README.md
├── docs/
│   ├── screenshots/           # images used in this README
│   └── superpowers/specs/     # design docs — architecture decisions, trade-offs
├── api/                       # plain Express server (not federated)
│   ├── src/{index.ts, data.ts, types.ts}
│   └── package.json
├── shared-state/               # remote — federated Zustand store, no UI
│   ├── src/{store.ts, types.ts}
│   └── vite.config.ts
├── products/                   # remote — exposes ProductsApp
│   ├── src/{ProductsApp.tsx, ...}
│   └── vite.config.ts
├── cart/                       # remote — exposes CartApp
│   ├── src/{CartApp.tsx, ...}
│   └── vite.config.ts
└── shell/                      # host — routes, header, composes everything
    ├── src/{App.tsx, Header.tsx, ...}
    └── vite.config.ts
```

Each app directory is a **complete, standalone project** — its own `package.json`, `node_modules`, `tsconfig.json`, and `vite.config.ts`. In a real organization, each of these would be its own repository.

## 🚫 What's deliberately out of scope

| Not included | Why |
|---|---|
| SSR / SSG | Keeps the federation mechanics front and center |
| Automated test suite | Manual verification only — this is a reference example |
| CI/CD, Docker, deployment config | Out of scope for a local learning project |
| Auth | Would add real complexity without teaching more about federation |
| Shared design system between apps | Each app's UI stack is installed independently on purpose |

## 🛠️ Troubleshooting

<details>
<summary><strong>Shell shows an inline error instead of a remote's UI</strong></summary>

Every remote import in `shell` is wrapped in `React.lazy` + `Suspense` + an error boundary — if `products` or `cart`'s dev server isn't running, you'll see an inline error for just that section instead of a blank page. Make sure all five `pnpm dev` processes are up (`pnpm dev` from the root starts everything).
</details>

<details>
<summary><strong>Cart doesn't update in real time</strong></summary>

Confirm `shared-state` (port 5003) is running — if it never loaded, `products`/`cart`/`shell` will each be missing the singleton store reference.
</details>

<details>
<summary><strong>TypeScript can't find <code>sharedState/store</code> or similar</strong></summary>

Generated types live in a git-ignored `@mf-types/` folder per app, fetched from the corresponding remote's dev server. Make sure that remote is running, then restart the consuming app's dev server (or its TS server in your editor) to re-trigger the fetch.
</details>

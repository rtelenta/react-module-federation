// sharedState/store and sharedState/types are no longer declared here —
// @module-federation/vite's dts feature (dts.generateTypes on shared-state,
// dts.consumeTypes here) fetches those live from shared-state's own
// generated .d.ts output at dev time. See @mf-types/ (git-ignored).
//
// products/ProductsApp and cart/CartApp stay hand-declared: in this dev
// environment, dts type delivery for a remote that is *also* a consumer of
// another remote (products/cart both consume sharedState) falls back to an
// internal broker server whose auto-detected bind address isn't reachable
// here, so shell can never fetch their generated types. Both apps' own
// generateTypes config is still on (so this may Just Work in a normal
// environment/host), but shell keeps this stub as a reliable fallback for
// two component exports that essentially never change shape.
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

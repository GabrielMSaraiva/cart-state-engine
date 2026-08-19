# Cart State Engine

[![CI](https://github.com/GabrielMSaraiva/cart-state-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/GabrielMSaraiva/cart-state-engine/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-0F766E.svg)](LICENSE)

A dependency-free TypeScript state engine for shopping carts. It keeps domain rules pure, treats persisted JSON as untrusted input, and exposes a small observable store for application integration.

## Why this project exists

Cart state looks simple until persistence, corrupted browser data, quantity policies, money precision, and framework coupling appear. This project isolates those concerns behind explicit boundaries:

- **Domain:** immutable actions, selectors, and cart policies.
- **Persistence:** versioned snapshots with defensive decoding.
- **Application store:** subscriptions and persistence orchestration.
- **Adapters:** replaceable storage implementations.

No UI framework or runtime dependency required.

## Highlights

- Strict TypeScript public API and generated declarations.
- Integer minor-unit money model - no floating-point totals.
- Immutable reducer with configurable line and quantity limits.
- Safe parsing of unknown persisted data with partial recovery.
- Explicit outcomes for empty, corrupt, unsupported, and unavailable storage.
- Framework-agnostic observable store.
- 45 unit tests with enforced coverage thresholds.
- CI matrix across supported Node.js release lines.
- Zero known dependency vulnerabilities at creation time.

## Quick start

```bash
git clone https://github.com/GabrielMSaraiva/cart-state-engine.git
cd cart-state-engine
npm ci
npm run check
```

Package publication is intentionally separate from this repository's first release. Until then, build locally with `npm run build`.

## Example

```ts
import {
  createCartRepository,
  createCartStore,
  getCartTotals,
} from "@gabrielmsaraiva/cart-state-engine";

const repository = createCartRepository({
  currency: "USD",
  storage: window.localStorage,
});

const cart = createCartStore({ currency: "USD", repository });

cart.subscribe((state) => {
  console.log(getCartTotals(state));
});

cart.dispatch({
  type: "item/add",
  product: {
    id: "keyboard-01",
    name: "Mechanical Keyboard",
    unitPriceMinor: 12_900,
  },
  quantity: 2,
});
```

See [examples/basic.ts](examples/basic.ts) for a runnable in-memory example.

## Architecture

```mermaid
flowchart LR
    APP[Application] --> STORE[Observable cart store]
    STORE --> DOMAIN[Pure domain reducer]
    STORE --> REPO[Cart repository]
    REPO --> DECODER[Defensive snapshot decoder]
    REPO --> PORT[Key-value storage port]
    PORT --> BROWSER[localStorage]
    PORT --> MEMORY[Memory adapter]
```

Dependency direction always points inward. Domain code knows nothing about storage or frameworks. Persistence validates all data before it reaches the domain. Store orchestration remains synchronous and deterministic.

Detailed decisions:

- [Architecture overview](docs/architecture.md)
- [ADR 0001: Pure reducer and integer money](docs/adr/0001-pure-domain-and-integer-money.md)
- [ADR 0002: Treat persistence as untrusted input](docs/adr/0002-untrusted-persistence-boundary.md)

## Commands

| Command | Purpose |
| --- | --- |
| `npm run lint` | Run type-aware ESLint rules |
| `npm run typecheck` | Validate strict TypeScript contracts |
| `npm test` | Run unit tests once |
| `npm run coverage` | Run tests with enforced coverage thresholds |
| `npm run build` | Emit ESM JavaScript and declarations |
| `npm run check` | Run full local quality gate |

## Scope

Included:

- Cart line state and totals.
- Quantity and distinct-item policies.
- Versioned synchronous persistence.
- Storage failure containment.
- Store subscriptions.

Excluded by design:

- Product catalogs and inventory reservations.
- Discounts, taxes, shipping, and checkout.
- Server synchronization or conflict resolution.
- Authentication and payment processing.
- UI bindings.

These boundaries keep the package focused and make future integrations explicit.

## Provenance

Independent, brand-agnostic implementation. Repository contains no client names, customer data, business copy, proprietary assets, or third-party media.

## License

[MIT](LICENSE) © Gabriel Saraiva.

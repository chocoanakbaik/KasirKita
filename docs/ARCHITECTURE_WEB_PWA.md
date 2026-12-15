# KasirKita Web/PWA Architecture

**Status: active target architecture.** This document supersedes desktop architecture documents.

## Product boundary

KasirKita is a multi-tenant point-of-sale web application. The same application serves desktop browsers and mobile browsers. Installability is provided through PWA capabilities. Native Microsoft Store packaging is a later distribution layer, not a separate business application.

## Technology

- Next.js App Router and TypeScript.
- Supabase Postgres as the dedicated application database.
- Supabase Auth for identity and sessions.
- PostgreSQL Row Level Security (RLS) for tenant and outlet data isolation.
- Supabase Storage only for business assets and generated documents where required.
- Vercel for web hosting after repository ownership and project linkage are verified.
- Browser camera APIs for barcode capture on supported secure contexts.
- PWA manifest and service worker for installation and safe static asset caching.

The Supabase project must be dedicated to KasirKita. Never reuse or modify a database belonging to TCS Insight, Choco AI, TCS Laundry, or another product.

## Logical architecture

1. **Presentation:** responsive screens, forms, cart state, camera scanner, print layouts, and install experience.
2. **Application services:** server actions or route handlers validate commands, derive tenant membership, apply business rules, and coordinate operations.
3. **Domain:** money, quantities, catalog, order types, variants, add-ons, service commission, wholesale tiers, customer credit, inventory, payments, and shifts.
4. **Persistence:** PostgreSQL tables, constraints, transactions, indexes, audit events, and RLS.
5. **External capabilities:** camera, printer/browser print, PWA installation, and later platform packaging.

Client state is never authoritative for price, discount, stock, tax, commission, payment, or shift cash balance.

## Tenant model

A tenant represents one business. A tenant may have multiple outlets. Users receive access through membership records. Role and permission checks are performed server-side and reinforced by RLS. Tenant and outlet identifiers received from the browser are treated as untrusted input.

Every tenant-owned row carries a tenant ID. Outlet-level records also carry an outlet ID. Foreign keys should include tenant scope where practical so relationships cannot accidentally cross tenants. RLS policies must cover select, insert, update, and delete operations individually as appropriate.

No production table may be exposed without a reviewed RLS policy. Never ship Supabase service-role credentials to a client bundle.

## Transaction integrity

A checkout is an atomic database operation. A single transaction must validate the open shift, current product/service state, price rules, quantity precision, stock policy, discounts, customer credit limit if configured, payment allocation, and employee commission rules. It then writes the sale, sale lines, payment rows, stock movements, receivable ledger entries, commission ledger entries, and shift cash ledger entries as applicable.

Use database functions or server-side transactions for multi-table financial operations. Add an idempotency key to checkout commands to prevent duplicate sales on retries. Store immutable snapshots of item names, SKU/barcode, unit, unit price, discount, tax configuration, assigned employee, and commission basis at transaction time.

Represent IDR money as integer rupiah for amounts that do not require sub-rupiah precision. Use numeric/decimal types for measured quantities and unit prices where fractional pricing is a real business requirement. Never use JavaScript floating-point calculations as the final authority for financial records. Define rounding at the database/domain boundary and test it.

## Inventory model

Stock is represented as ledger movements, not only an editable current balance. Each movement has tenant, outlet, item, quantity delta, unit, reason, source transaction, actor, and timestamp. Current stock is derived or maintained transactionally with a reconciliation path.

Fractional goods use an explicit precision per unit or product. Prevent floating point drift by using PostgreSQL numeric values with bounded scale and matching TypeScript decimal handling. Stock deduction and sale completion are atomic.

## Business modes

All modes share tenant, outlet, user, catalog, transaction, payment, shift, reporting, and audit foundations. Mode-specific features are enabled by the tenant's business profile and must not leak irrelevant fields into unrelated workflows.

### Food and beverage

Products support categories, variants, add-ons, modifier groups, and availability. Orders support dine-in, takeaway, delivery, and configurable custom types. Quick checkout minimizes interaction steps. Kitchen tickets and cashier receipts are separate print outputs with their own status and item notes.

### Services

Catalog entries represent services rather than stock goods. Each sale line may have an assigned employee or barber. Commission rules support fixed amounts or percentages with explicit basis and effective dates. Commission accrual is written to a ledger and is not silently recalculated when rules change. Service history links customer, service, employee, and transaction.

### Retail

Products support barcode/GTIN values and alternative codes. Camera scanning uses browser permission and secure HTTPS. Manual search and hardware keyboard scanner remain fallbacks. Price tiers define quantity thresholds and effective prices. Customer credit uses a receivable ledger with due dates, payments, balance, and audit history. A credit sale is not treated as cash received.

### Fractional goods

Products define sale units, stock units, conversion factors where needed, and quantity precision. Quantities can be decimal. Unit conversions and price rounding are explicit. Every completed sale creates corresponding stock ledger movements.

## Shift closing

Shifts are first-class records. Opening records opening cash and actor. Cash in/out entries require category, amount, reason, actor, and timestamp. Completed transactions are associated with the active shift. Closing calculates expected cash from opening float, cash payments, cash refunds, and cash movements. The cashier enters counted cash. The system stores variance, close notes, actor, and a locked closing snapshot. Closed shifts cannot be edited directly; corrections require audited adjustment records and permission.

## PWA and device support

The web app is responsive and installable where supported. The service worker may cache static application assets and non-sensitive shell content. Do not cache authenticated financial API responses by default. Do not silently queue sales offline until conflict-safe ordering, idempotency, stock reservation, and synchronization semantics have been designed and tested.

Camera scanning requires a secure context and user permission. Provide manual code entry and compatible keyboard scanner fallback. Printing should support browser print and documented receipt widths. Native printer integrations require separate platform-specific verification.

## Data migration

The old desktop SQLite database is not the production data source. Any migration must:
- Read a user-selected copy of the database.
- Validate schema version and integrity.
- Preview counts and totals before import.
- Map old product and transaction records to tenant/outlet ownership.
- Preserve historical snapshots and original timestamps where possible.
- Report rejected rows without silently dropping them.
- Be idempotent or detect duplicate imports.
- Never modify the source database.
- Require a separate backup and user confirmation before final import.

## Operational safety

Use additive migrations. Avoid destructive table or column drops. Every migration must be reviewed, tested on a disposable database, and have a recovery plan. Keep production credentials out of Git. Maintain backups and document restoration procedures.

## Microsoft Store and mobile distribution

The PWA is the canonical application. A Microsoft Store package can later wrap the hosted PWA using an approved packaging route after Store policy, identity, camera, printing, and update behavior are tested. Mobile users first receive browser installation instructions and a download/install entry point; a native Android package is a separate deliverable and must not be advertised until built and signed.

## Observability and quality

Log correlation IDs and safe operational metadata. Do not log passwords, tokens, payment credentials, or full sensitive customer records. Tests must include tenant isolation, transaction rollback, concurrency, idempotency, shift reconciliation, decimal arithmetic, and business-mode acceptance scenarios.

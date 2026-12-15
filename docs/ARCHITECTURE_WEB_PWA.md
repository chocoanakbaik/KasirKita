# KasirKita Web/PWA Architecture

**Status: active implementation architecture.** This document supersedes desktop architecture documents.

## Product boundary

KasirKita is a multi-tenant point-of-sale web application for desktop and mobile browsers, installable as a PWA. The existing Python desktop source remains archived during transition and is not the active product architecture.

## Shared TCS Backend boundary

KasirKita uses the existing Supabase project **TCS Backend**. It does not create a new Supabase project. KasirKita's database objects use the `kk_` prefix in the existing `public` schema, with tenant-scoped RLS. Existing TCS Insight objects in the `insight` schema and other TCS services must not be renamed, dropped, truncated, or modified by KasirKita migrations.

All KasirKita migrations must be additive and namespaced. Do not change global PostgREST settings, shared auth configuration, extensions, shared functions, or existing TCS policies unless separately reviewed and approved. Use Supabase Auth as the identity provider, but do not assume every TCS account has a KasirKita business membership.

## Technology

- Next.js App Router and TypeScript.
- Existing TCS Backend Supabase Postgres and Supabase Auth.
- Tenant-scoped Row Level Security (RLS) for every KasirKita business record.
- Supabase Storage only for KasirKita assets and generated documents when required.
- Vercel hosting only after repository and project ownership are verified.
- Browser camera APIs for barcode capture on secure contexts.
- PWA manifest and service worker for installability and safe static asset caching.

## Logical architecture

1. Presentation: responsive screens, cart, camera scanner, print layouts, install experience.
2. Application services: server actions or route handlers validate commands, derive tenant membership, and coordinate operations.
3. Domain: money, quantities, catalog, order types, variants, add-ons, service commission, wholesale tiers, customer credit, inventory, payments, and shifts.
4. Persistence: namespaced PostgreSQL tables, constraints, transactions, indexes, audit events, and RLS.
5. External capabilities: camera, browser printing, PWA installation, and later platform packaging.

Client state is never authoritative for price, discount, stock, tax, commission, payment, or shift cash balance.

## Tenant model

A tenant represents one business and may have multiple outlets. Users receive access through explicit membership records. Role and permission checks are performed server-side and reinforced by RLS. Tenant and outlet identifiers received from the browser are untrusted.

Every tenant-owned row carries a business ID. RLS policies must cover each operation individually. Never ship Supabase service-role credentials to a client bundle.

## Transaction integrity

Checkout must become an atomic database operation. It must validate the open shift, product/service state, pricing, quantity precision, stock policy, discounts, customer credit, payment allocation, and employee commission rules before writing the sale and related ledgers. Use idempotency keys to prevent duplicate sales. Store immutable snapshots of item names, units, prices, discounts, assigned employee, and commission basis.

Represent IDR money as integer rupiah. Use PostgreSQL numeric with bounded scale for fractional quantities. Never use JavaScript floating-point calculations as the final authority for financial records.

## Business modes

All modes share tenant, outlet, user, catalog, transaction, payment, shift, reporting, and audit foundations.

### Food and beverage

Support quick checkout, dine-in, takeaway, delivery, variants, add-ons, notes, kitchen tickets, and cashier receipts.

### Services

Support service catalogues, assigned barber or employee, service history, and commission ledgers with explicit fixed or percentage rules.

### Retail

Support camera barcode scanning with manual and keyboard-scanner fallback, wholesale and retail tiers, customer credit, receivables, due dates, and payments.

### Fractional goods

Support decimal quantities, explicit units and conversions, bounded precision, and automatic stock ledger movements.

## Shift closing

Opening cash, cash in/out, sales, refunds, expected cash, counted cash, variance, close notes, actor, and locked closing snapshot must be recorded. Closed shifts cannot be silently edited. Corrections require audited adjustments and permission.

## PWA and device support

The PWA is responsive and installable where supported. Cache only static assets and non-sensitive shell content. Do not cache authenticated financial API responses. Do not queue offline sales until conflict-safe ordering, idempotency, stock reservation, and synchronization have been designed and tested.

Camera scanning requires HTTPS and user permission. Provide manual entry and compatible hardware scanner fallback. Printing should support browser print and documented receipt widths.

## Data migration

The old SQLite database is not the production data source. Any import must read a user-selected copy, validate integrity, preview counts and totals, preserve historical snapshots, report rejected rows, detect duplicates, and never modify the source.

## Operational safety

Use additive migrations with a recovery plan. KasirKita migrations may create or modify only namespaced `kk_` objects. Never modify TCS Insight or other TCS objects. Keep secrets out of Git. Maintain backups and restoration procedures.

## Microsoft Store and mobile distribution

The PWA is canonical. A Microsoft Store package may later wrap the hosted PWA after policy, identity, camera, printing, and update behavior are tested. Mobile browser installation is the first mobile delivery path; do not advertise a native Android package until built and signed.

## Current implementation status

The first KasirKita database foundation is installed in TCS Backend with namespaced tables for businesses, outlets, memberships, catalogue, products, variants, customers, employees, shifts, cash movements, orders, order items, stock movements, receivables, and audit logs. The initial web screen is a UI prototype with sample catalogue data. Authentication flows, server-side transactional checkout, complete role enforcement, reporting, scanner integration, printing, and production acceptance tests remain required before production use.

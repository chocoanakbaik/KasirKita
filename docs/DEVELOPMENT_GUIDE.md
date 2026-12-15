# KasirKita Development Guide

**This is the active development rulebook. Read it before making changes.**

## Source of truth

1. This guide controls development workflow and legacy handling.
2. [Product requirements](PRODUCT_REQUIREMENTS_WEB_PWA.md) define expected behavior.
3. [Web/PWA architecture](ARCHITECTURE_WEB_PWA.md) defines technical boundaries.
4. [Authentication specification](AUTHENTICATION_AND_ACCOUNT_MANAGEMENT.md) defines identity and authorization.
5. [Release checklist](RELEASE_CHECKLIST.md) defines release evidence.

If a legacy file conflicts with these documents, the active web/PWA documents win. Desktop Alpha and Desktop v1 documents are historical only.

## Active stack

The active application belongs in `web/` and uses Next.js App Router, TypeScript, Supabase Auth/Postgres/RLS, and PWA capabilities. Do not create new business features in the Python/Tkinter package. Keep old desktop source untouched until a separately planned archival or migration change is approved.

## Isolation and protection

- Use the dedicated KasirKita Supabase project only.
- Never point migrations at TCS Insight, Choco AI, TCS Laundry, or any unrelated database.
- Never run broad destructive SQL such as dropping schemas, truncating tables, or resetting a remote database.
- Migrations must be additive and scoped to KasirKita-owned objects.
- Keep credentials in local environment files ignored by Git or in deployment environment settings.
- Never commit service-role keys, access tokens, database passwords, or private signing keys.
- Use the GitHub account that owns this repository, `chocoanakbaik`, for repository writes.
- Deployment must use the Vercel account that owns the actual project connected to this repository. Do not infer ownership from a connector label.

## Implementation rules

- Inspect current source and tests before editing.
- Keep domain logic out of UI components.
- Validate every request on the server.
- Treat all browser input as untrusted, including tenant ID, outlet ID, user ID, item price, quantity, commission, and payment amount.
- Derive identity from the authenticated session and membership from the database.
- Enforce tenant isolation with RLS and database constraints, not only UI checks.
- Use exact monetary arithmetic and explicit decimal quantity precision.
- Keep historical transaction snapshots immutable.
- Use idempotency for checkout and other retryable financial operations.
- Use database transactions for sale, payment, stock, receivable, commission, and shift ledger changes.
- Record audit events for permission-sensitive and financial corrections.
- Avoid speculative dependencies. Pin compatible versions and keep the lockfile current.

## Testing requirements

For every feature, add tests for normal behavior, boundary values, invalid input, authorization denial, and persistence failure. For financial operations, test atomic rollback and duplicate submission behavior. For tenant-owned data, test cross-tenant access denial. For fractional quantities, test precision and rounding boundaries.

Before merging:
- Run formatter/linter and TypeScript typecheck.
- Run unit and integration tests.
- Run production build.
- Run migration tests against a disposable database.
- Record manual tests that cannot be automated.
- Update documentation and release checklist.

Never claim a command passed unless it was executed and its result was inspected.

## Documentation rules

Every new feature updates:
- Product requirements when behavior or scope changes.
- Architecture when data ownership or component boundaries change.
- User guide when visible workflows change.
- Tests and release checklist when acceptance criteria change.

Avoid duplicated contradictory instructions. Keep README short and point to canonical documents.

## Legacy rules

The old Python/Tkinter/SQLite application is a migration source only. Do not import its assumptions into the web app. Preserve the original database and installer artifacts until a data-export strategy is approved. Do not silently remove legacy files, rewrite history, or run a destructive migration.

## UI and language

User-facing copy is Indonesian-first, concise, and natural. The UI must work on small mobile screens and desktop. Touch targets should be comfortably usable, keyboard navigation must remain possible, and every form input needs a visible label and clear validation.

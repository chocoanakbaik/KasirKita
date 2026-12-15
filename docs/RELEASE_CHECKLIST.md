# KasirKita Web/PWA Release Gate

**Status: NOT READY FOR PRODUCTION.** Mark an item only after completing it and recording evidence. A green build alone is not proof of operational readiness.

## Product and tenant safety

- [ ] Four business modes have separate workflows and validated permissions.
- [ ] Tenant isolation and outlet membership are tested with at least two independent tenants.
- [ ] RLS is enabled and verified for every tenant-owned table.
- [ ] No service-role key or privileged credential exists in browser bundles.
- [ ] New Supabase project is dedicated to KasirKita and is not shared with other TCS products.
- [ ] Database migrations are versioned, repeatable, and non-destructive.
- [ ] Existing desktop data is preserved and any import process is separately tested.

## Transaction correctness

- [ ] Sales, sale lines, payments, stock movements, and shift ledger updates are atomic.
- [ ] Duplicate submissions are idempotently rejected or safely replayed.
- [ ] Server-side prices and totals are authoritative.
- [ ] Decimal quantity and unit precision are tested.
- [ ] Cash, non-cash, split payments, refunds, discounts, and rounding are tested.
- [ ] Credit sales, repayments, outstanding balances, and customer ledger are reconciled.
- [ ] Employee commissions are calculated from approved commission rules and can be audited.
- [ ] Shift opening, cash in/out, expected cash, counted cash, variance, and closing are reconciled.

## Business-mode acceptance

- [ ] Food and beverage: order type, variants, add-ons, fast checkout, kitchen ticket, cashier receipt.
- [ ] Services: service catalogue, employee assignment per line, commission rules, service history.
- [ ] Retail: camera barcode scanning, manual/keyboard fallback, wholesale tiers, customer credit.
- [ ] Fractional goods: decimal quantities, units, price precision, and automatic stock deduction.

## Web and PWA

- [ ] Responsive behavior verified on desktop, tablet, and supported mobile browsers.
- [ ] Install prompt and manifest metadata are valid.
- [ ] Offline behavior is explicitly limited to safe cached shell/assets; financial writes are never silently queued without a designed conflict-safe sync protocol.
- [ ] Camera permission denial, unavailable camera, and HTTPS requirements have tested fallbacks.
- [ ] Keyboard navigation, accessible labels, contrast, focus, and touch targets are checked.
- [ ] Printing supports configured receipt and kitchen printer layouts.
- [ ] Browser refresh, expired sessions, and multi-device access are tested.

## Security and privacy

- [ ] Authentication, authorization, RLS, input validation, and rate limiting are tested.
- [ ] Cross-tenant access attempts fail.
- [ ] Audit trail records sensitive actions.
- [ ] Privacy notice, retention policy, export, and deletion flow are reviewed.
- [ ] Logs and analytics do not expose secrets or unnecessary personal data.

## CI and deployment

- [ ] TypeScript typecheck passes.
- [ ] Lint passes.
- [ ] Unit and integration tests pass.
- [ ] Production build passes.
- [ ] Database migration dry run and rollback/recovery plan are reviewed.
- [ ] Deployment account owns the connected repository/project.
- [ ] Environment variables are configured only in the intended deployment project.
- [ ] Production smoke tests pass after deployment.
- [ ] Microsoft Store packaging and mobile distribution are treated as separate release tracks with their own verification.

## Evidence

Record commit SHA, migration version, test command and result, workflow URL, deployment URL, environment, tester, date, and unresolved issues. Never claim compatibility, completion, or test coverage without evidence.

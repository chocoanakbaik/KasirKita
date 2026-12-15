# KasirKita Product Requirements

**Status: active product scope for the web/PWA rebuild.**

## Product objective

Deliver one modern, responsive POS platform for Indonesian small businesses. The product must work from desktop and mobile browsers, be installable as a PWA on supported devices, and support future Microsoft Store packaging without maintaining a separate business logic implementation.

## Business onboarding

At setup, the owner selects a business profile. The profile activates one primary workflow and may enable shared modules. The four profiles are food and beverage, personal/vehicle services, retail, and fractional-quantity retail. The owner can configure business name, outlet, currency, timezone, receipt settings, opening hours, tax settings, and staff.

## Shared capabilities

Every business mode must have:
- Tenant and outlet management.
- Authentication, roles, permissions, and staff management.
- Product or service catalogue.
- Checkout, discounts, payment methods, receipts, and transaction history.
- Shift opening and closing.
- Cash in/out and cash reconciliation.
- Inventory ledger where stock is applicable.
- Expenses and reporting.
- Customer records where relevant.
- Audit trail for sensitive operations.
- Data export and backup/recovery plan.
- Responsive desktop and mobile UI.

## Mode A: food and beverage

Target businesses: warteg, coffee shops, beverage booths, angkringan, and similar outlets.

Requirements:
- Fast cashier interface with one-tap product selection and minimal navigation.
- Order type selection such as dine-in, takeaway, delivery, or configurable types.
- Product variants and modifier groups.
- Add-ons with configurable price and availability.
- Item notes and order notes.
- Separate kitchen ticket and cashier receipt outputs.
- Kitchen ticket status such as queued, preparing, ready, and served where the outlet enables kitchen workflow.
- Configurable table or order number.
- Quick repeat/add quantity and cart editing.
- Shift close includes all cash movements and sales for that shift.

Acceptance: a cashier can build a typical order using touch input, select order type and modifiers, send a kitchen ticket, take payment, and print a customer receipt without losing line-item detail.

## Mode B: services

Target businesses: barber, salon, car wash, motorcycle wash, and similar service providers.

Requirements:
- Catalogue items are services, not forced into product inventory.
- Examples include adult haircut, child haircut, hair treatment, wash, detailing, and configurable service names.
- Select an employee per service line or transaction.
- Support multiple employees on one transaction where configured.
- Commission rules support fixed value or percentage, with a defined calculation basis.
- Commission rule changes apply prospectively and do not rewrite accrued commission.
- Service history links customer, service, employee, time, and payment.
- Optional consumable stock may be tracked separately.
- Reports show service revenue, employee performance, and accrued commission with permission controls.

Acceptance: a transaction can contain multiple services with different assigned employees, and commission accrual is recorded exactly once with an auditable basis.

## Mode C: retail

Target businesses: grocery, cosmetics, pet shops, and general retail.

Requirements:
- Barcode field supports GTIN/EAN/UPC and store-specific codes.
- Camera scanning from supported phone browsers with explicit permission.
- Hardware scanner and manual search remain available fallbacks.
- Price tiers support retail and wholesale prices with quantity thresholds.
- Customer credit or pay-later sale records receivable balance, due date, and customer.
- Partial repayments reduce outstanding balance through a payment ledger.
- Credit transactions must distinguish sold value from money actually received.
- Low-stock alerts and stock adjustments with reasons.
- Product search by name, SKU, or barcode.

Acceptance: camera scan resolves a product, tiered pricing is selected from quantity, and a credit sale creates a receivable that can be repaid in parts and reconciled.

## Mode D: fractional quantity goods

Target businesses: LPG/water gallon agents, plastic shops, cake shops, and businesses selling by measured quantity.

Requirements:
- Product and unit configuration supports decimal quantity.
- Units may include kg, gram, liter, meter, piece, pack, or configured units.
- Optional conversion between stock unit and sale unit uses explicit factors.
- Quantity precision and rounding are defined per unit/product.
- Price calculation supports fractional quantities.
- Stock decreases automatically when a sale is completed.
- Inventory ledger records the exact decimal quantity and source sale.
- Validation prevents zero, negative, excessive precision, and stock below configured policy.

Acceptance: a sale for a fractional quantity produces a correct amount and exact inventory movement with no floating point drift.

## Shift management for every mode

Requirements:
- Cashier opens a shift with opening cash.
- Only one active shift per cashier and outlet unless owner configuration explicitly permits multiple tills.
- Cash sales and cash refunds attach to the active shift.
- Cash in/out requires amount, category, reason, actor, and timestamp.
- Closing calculates expected cash and compares it with counted cash.
- Variance is displayed and requires a note or approval according to permission settings.
- Shift close snapshot includes opening float, cash sales, refunds, cash in/out, expected cash, counted cash, variance, payment summary, transaction count, and responsible cashier.
- Closed shifts are immutable except audited correction entries.
- Managers can review shift history and export reports.

## Quality and non-functional requirements

- Tenant isolation is mandatory.
- Server/database is authoritative for money, stock, commission, receivables, and shift totals.
- All critical multi-record operations are atomic and idempotent.
- Currency arithmetic is exact.
- Decimal quantity arithmetic uses bounded decimal precision.
- UI supports mobile touch and desktop keyboard.
- Camera permission denial has a usable fallback.
- No sensitive financial response is cached by the service worker by default.
- Accessibility includes semantic labels, keyboard support, contrast, focus indicators, and usable touch targets.
- Documentation must distinguish implemented, tested, and planned features.

## Release gates

The product is not production-ready until all four business-mode acceptance suites, shift closing, tenant RLS, payment reconciliation, backup/recovery, mobile and desktop smoke tests, and security review pass.

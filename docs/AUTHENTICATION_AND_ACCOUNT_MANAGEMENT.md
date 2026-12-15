# KasirKita Authentication and Account Management

**Status: active requirements for the web/PWA product.**

## Identity model

- Supabase Auth manages user identity and sessions.
- KasirKita application profiles and memberships map authenticated identities to tenants and outlets.
- A user may belong to more than one business only through explicit membership records.
- Tenant ownership, outlet membership, and staff role are separate concepts.
- Never use email address, display name, or client-provided tenant ID as authorization proof.
- Do not collect NIK unless a separately approved legal/business requirement makes it necessary.

## Roles and permissions

The initial permission model includes business owner, manager, cashier, inventory operator, and service employee. Permission checks must be enforced on the server and in database RLS policies. Hiding a button is not authorization.

Sensitive operations require explicit permissions: staff management, price overrides, stock adjustments, refunds, expense approval, cash drawer adjustments, shift closing, report export, and tenant settings.

An employee assigned to a service transaction may be eligible for a commission, but must not gain access to payroll or other employee records unless separately authorized.

## Tenant and outlet isolation

Every business-owned operational record must be scoped to a tenant. Outlet-scoped records must also carry an outlet identifier. Policies must validate membership and permission against the authenticated user. A user must not be able to read, create, update, or delete another tenant's records by changing request payloads or URL parameters.

Use restrictive RLS policies where appropriate and test cross-tenant denial cases. Privileged service credentials must never be shipped to the browser.

## Account lifecycle

- First owner enrollment creates a tenant and owner membership through a trusted server-side flow.
- Staff accounts are invited or created by an authorized owner or manager.
- Disabling membership revokes application access without deleting historical transactions.
- Password reset uses Supabase Auth's supported recovery flow.
- Session expiration and sign-out must be handled consistently across devices.
- Account deletion and tenant deletion must have explicit retention and export policies.

## Audit and security

Record security-sensitive actions with actor, tenant, outlet when applicable, action, target record, timestamp, and safe metadata. Never log passwords, access tokens, payment credentials, or secret keys.

Rate-limit authentication and sensitive mutations. Use server-side validation, database constraints, RLS, and automated tests together.

## Required tests

- Unauthenticated access is denied.
- A user cannot access a tenant without membership.
- A user cannot escalate their own role.
- A cashier cannot perform owner-only actions.
- A disabled membership loses access.
- Cross-tenant reads and writes are denied.
- Outlet-scoped access is restricted to assigned outlets.
- Session refresh and logout behave correctly.
- Audit records are created for sensitive actions.

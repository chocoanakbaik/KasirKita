# KasirKita: TCS Register Central Identity

## Source of truth

TCS Register is the only identity provider for KasirKita. KasirKita must not create a second password store or an independent account system.

Issuer:
`https://cvfuviuqukqockiahtca.supabase.co/auth/v1`

OIDC discovery:
`https://cvfuviuqukqockiahtca.supabase.co/auth/v1/.well-known/openid-configuration`

JWKS:
`https://cvfuviuqukqockiahtca.supabase.co/auth/v1/.well-known/jwks.json`

The TCS Register access token is signed asymmetrically (ES256). The token subject is the central TCS Auth user UUID and the issuer is checked by restrictive RLS policies.

## Project separation

- TCS Register owns passwords, sessions, account profiles, account status, and product memberships.
- TCS Backend owns KasirKita business data and tenant records.
- The browser uses a dedicated TCS Account client for login and a KasirKita data client for business data.
- The data client forwards the current TCS Register access token through Supabase's `accessToken` callback. No service-role key is exposed to the browser.

## Login and registration

The browser never signs up or signs in directly against a product-specific Auth project.

KasirKita server routes call the official TCS Register Edge Functions using the server-only `TCS_ACCOUNT_PORTAL_SIGNING_SECRET`. Requests include a timestamp, UUID nonce, SHA-256 body hash, and HMAC-SHA256 signature. The central functions enforce request freshness, replay protection, rate limits, account status, registration proof-of-work, and breached-password checks.

A successful KasirKita login requests the `kasirkita` product membership. If no membership exists, TCS Register provisions an active `FREE` membership without overwriting an existing plan or a suspended/expired membership.

## Dynamic identity synchronization

The `kk-sync-tcs-identity` Edge Function validates the central access token by calling TCS Register Auth, reads the user's current profile and `kasirkita` product membership, and writes a private identity reference through the service-role-only `kk_sync_tcs_identity` RPC.

Synchronization runs after login, on initial session restoration, on token refresh, on account updates, on route entry, and every four minutes while the app remains open.

The private identity reference stores only the central user UUID, TCS Account ID, username, display name, account status, product membership status, plan, expiry, and sync timestamp. It stores no password or local credential.

## Database authorization

Every `kk_*` table has RLS. Restrictive policies require the exact TCS Register issuer. Tenant policies then verify the current central user UUID, active TCS account status, active KasirKita membership, membership expiry, business membership, and role.

Identity references live in the non-exposed `private` schema. Only the backend Edge Function's service role can synchronize them. The browser cannot read or write that table or execute the identity sync RPC.

## Required project configuration

TCS Backend must register TCS Register as a Custom OIDC third-party auth integration using the issuer above. This requires a Supabase fine-grained Management API token with `auth_config_read` and `auth_config_write` permissions. Do not commit that token or place it in any `NEXT_PUBLIC_*` variable.

The integration is not complete until the TCS Backend third-party auth configuration is present and a real TCS Account session has passed an end-to-end RLS test.

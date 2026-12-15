# KasirKita Web

Next.js PWA client. The app uses the existing TCS Backend Supabase project. KasirKita records are isolated with the `kk_` table namespace and tenant-scoped row-level security.

## Local development

```bash
cd web
npm install
cp .env.example .env.local
npm run dev
```

Set the public Supabase URL and anon key from the existing TCS Backend project. Never put service-role keys in browser variables.

The current screen is a UI foundation with sample catalogue data. Do not treat demo checkout as persisted financial activity until authenticated server actions and transactional database functions are connected and tested.

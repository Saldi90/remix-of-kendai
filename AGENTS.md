# KendAI application architecture
- Use native Supabase Auth, PostgREST and Storage with the owner-controlled project identified in src/integrations/supabase/project.ts.
- Keep service-role credentials, encryption master key and provider secrets server-only, outside Git and VITE_ variables.
- Preserve existing SQL schema contracts, role checks, row ownership and RLS. Never promote a user from editable metadata.
- Use direct provider API requests; apply owner-approved HTTPS allowlist, bounded response/timeouts and no redirect. Never debit paid wallet until verified settlement is implemented.
- Use standard Vite/TanStack Start/Nitro. Generated router and Supabase schema types must match code and verified database; no force pushes.

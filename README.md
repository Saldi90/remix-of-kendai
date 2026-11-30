# KendAI

Academic AI workspace. GitHub is the source repository.

## Independent AI configuration

See [standalone Supabase setup](docs/standalone-supabase.md) and [SQL schema](sql/standalone-ai-config.sql). AI settings and encrypted provider credentials can use a dedicated Supabase project. Keep server secrets outside Git.

## Development

Install dependencies with the existing package manager, configure .env.example variables securely, and run npm run dev. The current app still uses its existing Auth/database and build adapter until the migration is verified. Do not replace production credentials without backup and testing.

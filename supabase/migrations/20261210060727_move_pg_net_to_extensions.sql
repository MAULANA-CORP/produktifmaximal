/*
# Move pg_net extension to the extensions schema

1. Changes
- Reinstalls `pg_net` in the `extensions` schema instead of `public` (security linter recommendation).
  pg_net functions still live in the `net` schema, so `net.http_post(...)` calls are unchanged.

2. Notes
- pg_net was installed minutes ago and only holds a transient HTTP request queue; no user data is affected.
*/

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace WHERE e.extname = 'pg_net' AND n.nspname = 'public') THEN
    DROP EXTENSION pg_net;
  END IF;
END $$;

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

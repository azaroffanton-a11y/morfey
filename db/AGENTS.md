# Production database

- The production schema is `db/migrations`, applied once each by `bun db/apply.ts` as the owner role; the application's login role is a member of `authenticated`, owns nothing and names the verified account per transaction in `request.account`, which `auth.uid()` reads. A schema change goes to Lovable Cloud and to a new file in `db/migrations` together. Why: the VM's own PostgreSQL and the preview must run the same routines and row security.

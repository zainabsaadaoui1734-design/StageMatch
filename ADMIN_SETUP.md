# StageMatch admin patch

## Files

Copy this patch into the root of the extracted `StageMatch-redesign-v11` folder and merge the folders. Replace `js/app.js` and `js/supabase-stagematch.js` when asked. Keep your existing `js/supabase-config.js`; it contains your project URL and publishable key.

## Supabase

Your StageMatch account has already been created and confirmed. In the Supabase dashboard, open **SQL Editor → New query**, paste `supabase/migrations/003_admin_dashboard.sql`, and run it once. The migration grants admin rights to the creator account ID recorded during this setup, adds admin-only policies, and exposes only the data needed by the admin page. It does not use a secret/service-role key in the browser.

## Open the admin page

Keep the local server running. Sign in to StageMatch with the creator account, then open `http://localhost:8000/admin.html`. The page should show accounts, organizations, offers, applications, and a short-lived link to an attached private CV. Adding an organization creates a company profile without a separate company login. Publishing an offer makes it visible in the student area.

If the SQL editor reports an error, stop and share the exact error text. Do not rerun `001_initial_schema.sql` or `002_private_cv_storage.sql`.

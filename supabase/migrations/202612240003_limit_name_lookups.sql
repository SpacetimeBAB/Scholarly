-- Only Scholarly's server may look a paper up by @name, so its limit on tries can't be skipped.
-- Run after 202612240002, and only once SUPABASE_SERVICE_ROLE_KEY is set where the site runs and the
-- code that uses it is deployed. Otherwise @name links stop loading.
-- To undo: grant execute on function public.get_shared_profile_by_handle(text) to anon, authenticated;
revoke execute on function public.get_shared_profile_by_handle(text) from public, anon, authenticated;
grant execute on function public.get_shared_profile_by_handle(text) to service_role;

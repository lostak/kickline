// Online play. Fill these in once the free Supabase project exists (Project settings → API).
// The anon key is public by design: row-level security in supabase/migrations decides access.
// Never put the service_role key here.
export const SUPABASE_URL = '';
export const SUPABASE_ANON_KEY = '';
export const online = () => !!(SUPABASE_URL && SUPABASE_ANON_KEY);

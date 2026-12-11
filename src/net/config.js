// Online play. Fill these in once the free Supabase project exists (Project settings → API).
// The anon key is public by design: row-level security in supabase/migrations decides access.
// Never put the service_role key here.
export const SUPABASE_URL = 'https://whgqvirfdxwnpljnfqnk.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndoZ3F2aXJmZHh3bnBsam5mcW5rIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5OTA2MTMsImV4cCI6MjExMjU2NjYxM30.5aGGmHV4B7Rf48n2eXBR26jPmK-NVl40SsehaXU1_qc';
// Sign-in providers switched on in the Supabase project (Authentication → Providers).
export const GOOGLE_AUTH = false;
export const online = () => !!(SUPABASE_URL && SUPABASE_ANON_KEY);

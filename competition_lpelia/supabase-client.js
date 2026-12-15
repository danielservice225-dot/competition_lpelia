// Configuration publique du client Supabase.
// La clé publishable est conçue pour être utilisée dans le navigateur.
// Ne jamais placer ici une clé secret ou service_role.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm";

const SUPABASE_URL = "https://yackvbjwwcvhfkahouhl.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_uoUPy11g2KoVN82xF6DeRA_iWoW3gg1";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

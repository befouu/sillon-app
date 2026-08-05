import { createClient } from '@supabase/supabase-js';

function clean(value) {
  if (!value) return value;
  return value.trim().replace(/^['"]|['"]$/g, '');
}

// Tolère un copier-coller de l'URL REST/Auth (ex. https://xxx.supabase.co/rest/v1/)
// en ne gardant que https://xxx.supabase.co, seule partie dont supabase-js a besoin.
function normalizeSupabaseUrl(value) {
  if (!value) return value;
  try {
    return new URL(value).origin;
  } catch (e) {
    return value;
  }
}

const supabaseUrl = normalizeSupabaseUrl(clean(import.meta.env.VITE_SUPABASE_URL));
const supabaseAnonKey = clean(import.meta.env.VITE_SUPABASE_ANON_KEY);

export let configError = null;

if (!supabaseUrl || !supabaseAnonKey) {
  configError = 'Configuration manquante : VITE_SUPABASE_URL et/ou VITE_SUPABASE_ANON_KEY ne sont pas définies.';
} else if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(supabaseUrl)) {
  configError = `VITE_SUPABASE_URL ne ressemble pas à une URL Supabase valide (reçu : "${supabaseUrl}"). Elle doit ressembler exactement à https://xxxxxxxx.supabase.co (Supabase > Settings > API > Project URL).`;
}

if (configError) {
  console.error('[Sillon]', configError);
}

// Les valeurs de secours évitent que createClient() ne plante immédiatement quand la
// configuration est absente ; l'app affiche alors configError sur l'écran de connexion
// au lieu d'un écran blanc.
export const supabase = createClient(supabaseUrl || 'https://placeholder.supabase.co', supabaseAnonKey || 'placeholder-key');

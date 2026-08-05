import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY manquantes. Vérifie ton fichier .env (local) ou les variables d\u2019environnement du déploiement.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

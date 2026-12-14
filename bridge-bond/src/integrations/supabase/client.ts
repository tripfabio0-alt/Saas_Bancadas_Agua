import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase credentials not found in environment variables.');
}

const rawClient = createClient(supabaseUrl || '', supabaseAnonKey || '');

// Expõe compatibilidade para .table() chamando .from()
(rawClient as any).table = (relation: string) => rawClient.from(relation);

export const supabase = rawClient as SupabaseClient<any, 'public', any> & {
  table: (relation: string) => ReturnType<SupabaseClient['from']>;
};

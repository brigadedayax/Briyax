import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Kunci "publishable/anon" memang aman ditaruh di aplikasi. Keamanan data dijaga oleh aturan RLS di Supabase.
export const supabase = createClient(
  'https://gyonwutdbuemoyfnghta.supabase.co',
  'sb_publishable_2IhcYvU-rt992mh32gXXXg_OjCVCa9-',
  { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } }
);

// Nomor WhatsApp dijadikan ID akun (email tiruan), contoh 081234567890@briyax.app
export function normalisasiNomor(s) {
  let p = (s || '').replace(/[\s\-().+]/g, '');
  if (p.startsWith('62')) p = '0' + p.slice(2);
  return p;
}
export const nomorValid = (p) => /^08\d{8,12}$/.test(p);
export const emailDariNomor = (p) => `${p}@briyax.app`;

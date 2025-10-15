import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string;

if (!url) {
  console.warn('[supabaseAdmin] NEXT_PUBLIC_SUPABASE_URL not set');
}
if (!serviceKey) {
  console.warn('[supabaseAdmin] SUPABASE_SERVICE_ROLE_KEY not set');
}

export const supabaseAdmin = createClient(url || '', serviceKey || '', {
  auth: { persistSession: false },
});


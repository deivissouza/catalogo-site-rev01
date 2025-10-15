import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

type ProductRow = {
  id?: string;
  name: string;
  sku?: string;
  supplier?: string;
  description?: string;
  unit?: string;
  price_unit?: number | null;
  price_dozen?: number | null;
  price_box?: number | null;
  min_qty?: number;
  image_url?: string | null;
  category?: string | null;
  colors?: string | null;
  enabled_box?: boolean;
  active?: boolean;
};

function toBool(v: any): boolean | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v === 'boolean') return v;
  const s = String(v).trim().toLowerCase();
  return ['1','true','yes','on','y','sim'].includes(s);
}
function toNum(v: any): number | null | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  const n = Number(String(v).replace(/\./g,'').replace(',','.'));
  return Number.isFinite(n) ? n : null;
}

function parseCSV(text: string): ProductRow[] {
  const lines = text.split(/\r?\n/).filter(l=>l.trim().length>0);
  if (lines.length === 0) return [];
  const headers = lines[0].split(',').map(h=>h.trim());
  return lines.slice(1).map(line => {
    const cols = [] as string[];
    let cur = '';
    let inQ = false;
    for (let i=0;i<line.length;i++){
      const ch = line[i];
      if (ch === '"') { inQ = !inQ; continue; }
      if (ch === ',' && !inQ) { cols.push(cur); cur=''; continue; }
      cur += ch;
    }
    cols.push(cur);
    const obj: any = {};
    headers.forEach((h, i) => obj[h] = (cols[i] ?? '').trim());
    const out: ProductRow = {
      id: obj.id || undefined,
      name: obj.name,
      sku: obj.sku || undefined,
      supplier: obj.supplier || undefined,
      description: obj.description || undefined,
      unit: obj.unit || undefined,
      price_unit: toNum(obj.price_unit) ?? null,
      price_dozen: toNum(obj.price_dozen) ?? null,
      price_box: toNum(obj.price_box) ?? null,
      min_qty: obj.min_qty ? Number(obj.min_qty) : undefined,
      image_url: obj.image_url || undefined,
      category: obj.category || undefined,
      colors: obj.colors || undefined,
      enabled_box: toBool(obj.enabled_box),
      active: toBool(obj.active),
    };
    return out;
  });
}

export async function POST(req: NextRequest) {
  const guardToken = process.env.IMPORT_TOKEN;
  if (!guardToken) {
    return NextResponse.json({ error: 'IMPORT_TOKEN not configured' }, { status: 500 });
  }
  const hdr = req.headers.get('x-import-token') || req.headers.get('authorization')?.replace(/^Bearer\s+/i,'');
  if (hdr !== guardToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: 'Service role not configured' }, { status: 500 });
  }

  let items: ProductRow[] = [];
  const ctype = req.headers.get('content-type') || '';
  try {
    if (ctype.includes('text/csv')) {
      const text = await req.text();
      items = parseCSV(text);
    } else {
      const body = await req.json();
      if (Array.isArray(body)) items = body as ProductRow[];
      else if (Array.isArray(body.items)) items = body.items as ProductRow[];
      else return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }
  } catch (e: any) {
    return NextResponse.json({ error: 'Parse error', details: e?.message }, { status: 400 });
  }

  if (!items.length) return NextResponse.json({ ok: true, count: 0 });

  // sanitize/normalize
  items = items.map((p) => ({
    ...p,
    name: p.name?.toString().trim(),
    unit: (p.unit || 'un').toString(),
    enabled_box: p.enabled_box ?? true,
    active: p.active ?? true,
  }));

  // Prefer upsert by id when provided; otherwise insert
  const toUpsert = items.filter(i => i.id);
  const toInsert = items.filter(i => !i.id);

  const results: any = { upserted: 0, inserted: 0 };
  if (toUpsert.length) {
    const { error } = await supabaseAdmin.from('products').upsert(toUpsert, { onConflict: 'id' });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    results.upserted = toUpsert.length;
  }
  if (toInsert.length) {
    const { error } = await supabaseAdmin.from('products').insert(toInsert);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    results.inserted = toInsert.length;
  }

  return NextResponse.json({ ok: true, ...results });
}


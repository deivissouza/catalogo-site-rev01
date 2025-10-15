"use client";
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { ProductCard, type Product } from '@/components/ProductCard';

const currency = (n?: number | null) => {
  if (!n || isNaN(n)) return 'R$ 0,00';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
};

export default function OrcamentoPage() {
  const [products, setProducts] = useState<Product[]>([] as any);
  const [query, setQuery] = useState('');
  const [accent, setAccent] = useState('#E7B100');
  const [brand, setBrand] = useState('Sua Marca');
  const [contact, setContact] = useState('WhatsApp: (00) 99999-9999 • comercial@empresa.com');
  const [selected, setSelected] = useState<Record<string, number>>(() => {
    if (typeof window !== 'undefined') {
      try { return JSON.parse(sessionStorage.getItem('orcamento-selected') || '{}'); } catch {}
    }
    return {};
  });

  useEffect(() => {
    sessionStorage.setItem('orcamento-selected', JSON.stringify(selected));
  }, [selected]);

  useEffect(() => {
    (async () => {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
        // fallback local items (no supabase env)
        setProducts([
          { id: '1', name: 'Membrana ATACADO', sku: 'M-001', supplier: 'Casanova', description: 'Estojo rígido e ventilado para prótese dentária. Cores sortidas. Material PP atóxico.', unit: 'un', price_unit: 1, price_dozen: 12, price_box: null, min_qty: 6, image_url: null, category: 'Higiene', colors: 'Preto, Branco, Azul', enabled_box: true },
        ] as any);
        return;
      }
      const { data } = await supabase.from('products').select('*').eq('active', true).order('name');
      setProducts((data as any) || []);
      const { data: settings } = await supabase.from('settings').select('*').single();
      if (settings) {
        setAccent(settings.accent || '#E7B100');
        setBrand(settings.brand || 'Sua Marca');
        setContact(settings.contact || contact);
      }
    })();
  }, []);

  const filtered = useMemo(() => products.filter(p => {
    const q = query.toLowerCase();
    return !q || [p.name, p.sku, p.supplier, p.category].some(v => (v || '').toLowerCase().includes(q));
  }), [products, query]);

  const total = useMemo(() => {
    return filtered.reduce((sum, p) => {
      const qty = selected[p.id] || 0;
      if (!qty) return sum;
      const u = p.price_unit || 0;
      const d = p.price_dozen || 0;
      if (u > 0 && d > 0 && qty >= 12) {
        const dozens = Math.floor(qty / 12);
        const rest = qty % 12;
        return sum + dozens * d + rest * u;
      }
      return sum + qty * u;
    }, 0);
  }, [filtered, selected]);

  const sendWhatsApp = () => {
    const items = filtered.filter(p => (selected[p.id] || 0) > 0);
    if (!items.length) return;
    const linhas = items.map(p => `• ${p.name} — ${selected[p.id]} un — ${currency(
      (() => { const u = p.price_unit || 0, d = p.price_dozen || 0, qty = selected[p.id] || 0; if (u > 0 && d > 0 && qty >= 12) { const dz = Math.floor(qty/12), r = qty%12; return dz*d + r*u } return qty*u })()
    )}`).join('%0A');
    const msg = `Olá! Quero cotar:%0A${linhas}%0ATotal: ${currency(total)}%0A${brand}`;
    const tel = (process.env.NEXT_PUBLIC_WPP || '55SEUNUMEROAQUI').replace(/[^0-9]/g, '');
    window.open(`https://wa.me/${tel}?text=${msg}`, '_blank');
  };

  return (
    <main className="min-h-screen">
      <div className="max-w-6xl mx-auto p-4 sm:p-8">
        <div className="no-print mb-4 flex flex-wrap gap-2 items-end">
          <div className="flex-1 min-w-64">
            <label className="text-xs block mb-1 text-gray-600">Buscar</label>
            <input className="w-full border rounded-lg px-3 py-2" value={query} onChange={e=>setQuery(e.target.value)} placeholder="nome, SKU, fornecedor, categoria" />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="text-sm">Total: <span className="font-semibold">{currency(total)}</span></div>
            <button onClick={sendWhatsApp} className="px-3 py-2 rounded-lg text-white bg-green-600 hover:bg-green-700">Falar com o atendente (WhatsApp)</button>
          </div>
        </div>

        <div className="page p-4 sm:p-8 bg-white rounded-2xl border-2">
          <div className="mb-4 sm:mb-6 flex items-center justify-between">
            <div>
              <div className="text-xl font-bold">{brand}</div>
              <div className="text-xs text-gray-500 mt-0.5">Orçamento</div>
            </div>
            <div className="flex flex-col items-end">
              <div className="h-3 w-40 rounded-full" style={{ background: accent }} />
              <div className="text-xs text-gray-500 mt-1 text-right">{contact}</div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {filtered.map(p => (
              <div key={p.id}>
                <ProductCard p={p} accent={accent} />
                <div className="no-print mt-2 flex items-center gap-3">
                  <button className="px-2 py-1 border rounded-md" onClick={()=>setSelected(s=>({...s,[p.id]:(s[p.id]||0)+1}))}>+ adicionar</button>
                  <button className="px-2 py-1 border rounded-md" onClick={()=>setSelected(s=>{const q=(s[p.id]||0)-1; const n={...s,[p.id]:Math.max(0,q)}; if(n[p.id]===0) delete n[p.id]; return n;})}>remover</button>
                  <span className="text-sm">Qtd: <strong>{selected[p.id] || 0}</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}


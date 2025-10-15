"use client";
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

type ProductInput = {
  id?: string;
  name: string;
  sku: string;
  supplier: string;
  description: string;
  unit: string;
  price_unit: number | null;
  price_dozen: number | null;
  price_box: number | null;
  min_qty: number;
  image_url: string | null;
  category: string | null;
  colors: string | null;
  enabled_box: boolean;
  active: boolean;
};

const empty: ProductInput = {
  name: '', sku: '', supplier: '', description: '', unit: 'un',
  price_unit: null, price_dozen: null, price_box: null, min_qty: 1,
  image_url: null, category: '', colors: 'Preto, Branco, Azul', enabled_box: true, active: true,
};

export default function AdminPage() {
  const [session, setSession] = useState<any>(null);
  const [products, setProducts] = useState<ProductInput[]>([]);
  const [form, setForm] = useState<ProductInput>(empty);
  const [brand, setBrand] = useState('Sua Marca');
  const [subtitle, setSubtitle] = useState('Atacado: Unitário • Dúzia • Caixa');
  const [accent, setAccent] = useState('#E7B100');
  const [contact, setContact] = useState('WhatsApp: (00) 99999-9999 • comercial@empresa.com');
  const [uploading, setUploading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string>('');

  useEffect(() => {
    (async () => {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return; // fallback local
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (!session) return;
      const { data } = await supabase.from('products').select('*').order('created_at', { ascending: false });
      setProducts((data as any) || []);
      const { data: settings } = await supabase.from('settings').select('*').single();
      if (settings) {
        setBrand(settings.brand || brand);
        setSubtitle(settings.subtitle || subtitle);
        setAccent(settings.accent || accent);
        setContact(settings.contact || contact);
      }
    })();
  }, []);

  const signIn = async () => {
    const email = prompt('E-mail:');
    const password = prompt('Senha:');
    if (!email || !password) return;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) alert(error.message); else location.reload();
  };
  const signOut = async () => { await supabase.auth.signOut(); location.reload(); };

  const saveProduct = async () => {
    const payload = { ...form } as any;
    if (!payload.name) return alert('Nome obrigatório');
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
      setProducts(p => [{ ...payload, id: String(Date.now()) }, ...p]); setForm(empty); return;
    }
    if (payload.id) {
      const { error } = await supabase.from('products').update(payload).eq('id', payload.id);
      if (error) return alert(error.message);
    } else {
      const { error } = await supabase.from('products').insert(payload);
      if (error) return alert(error.message);
    }
    location.reload();
  };

  const saveSettings = async () => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    const { error } = await supabase.from('settings').upsert({ id: 1, brand, subtitle, accent, contact });
    if (error) alert(error.message); else alert('Configurações salvas');
  };

  const handleImageUpload = async (file: File) => {
    try {
      setUploading(true);
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
        alert('Configure o Supabase para fazer upload.');
        return;
      }
      const bucket = 'products';
      const ext = file.name.split('.').pop();
      const path = `images/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
      const { error: upErr } = await supabase.storage.from(bucket).upload(path, file, { cacheControl: '3600', upsert: false, contentType: file.type });
      if (upErr) throw upErr;
      const { data } = supabase.storage.from(bucket).getPublicUrl(path);
      const publicUrl = data.publicUrl;
      setForm(f => ({ ...f, image_url: publicUrl }));
    } catch (e: any) {
      alert(e?.message || 'Falha no upload');
    } finally {
      setUploading(false);
    }
  };

  const parseCSV = (text: string): ProductInput[] => {
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (!lines.length) return [];
    const headers = lines[0].split(',').map(h => h.trim());
    const parseNum = (v: string) => {
      if (!v) return null;
      const n = Number(v.replace(/\./g,'').replace(',','.'));
      return Number.isFinite(n) ? n : null;
    };
    const parseBool = (v: string) => {
      if (!v) return undefined as unknown as boolean;
      const s = v.trim().toLowerCase();
      return ['1','true','yes','on','y','sim'].includes(s);
    };
    return lines.slice(1).map(line => {
      const cols: string[] = [];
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
      headers.forEach((h,i)=> obj[h] = (cols[i] ?? '').trim());
      const out: ProductInput = {
        name: obj.name,
        sku: obj.sku || '',
        supplier: obj.supplier || '',
        description: obj.description || '',
        unit: obj.unit || 'un',
        price_unit: parseNum(obj.price_unit),
        price_dozen: parseNum(obj.price_dozen),
        price_box: parseNum(obj.price_box),
        min_qty: obj.min_qty ? Number(obj.min_qty) : 1,
        image_url: obj.image_url || null,
        category: obj.category || '',
        colors: obj.colors || 'Preto, Branco, Azul',
        enabled_box: parseBool(obj.enabled_box) ?? true,
        active: parseBool(obj.active) ?? true,
      };
      return out;
    });
  };

  const importCSV = async (file: File) => {
    try {
      setImporting(true);
      const text = await file.text();
      const rows = parseCSV(text).filter(r => r.name);
      if (!rows.length) { setImportResult('Nenhum item válido'); return; }
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
        setProducts(prev => [...rows, ...prev]);
        setImportResult(`Importados (local): ${rows.length}`);
        return;
      }
      const { error } = await supabase.from('products').upsert(rows);
      if (error) throw error;
      setImportResult(`Importados: ${rows.length}`);
      location.reload();
    } catch (e: any) {
      setImportResult(e?.message || 'Falha ao importar');
    } finally {
      setImporting(false);
    }
  };

  if (!session && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return (
      <main className="min-h-screen grid place-items-center p-6">
        <div className="bg-white p-6 rounded-xl border-2 max-w-sm w-full">
          <h1 className="text-lg font-semibold mb-4">Admin</h1>
          <p className="text-sm text-gray-600 mb-4">Faça login para gerenciar o catálogo.</p>
          <button className="w-full px-4 py-2 rounded-lg bg-black text-white" onClick={signIn}>Entrar</button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen p-4 sm:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="no-print mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Admin</h1>
          {session && <button className="px-3 py-2 rounded-lg bg-gray-200" onClick={signOut}>Sair</button>}
        </div>

        <div className="bg-white border-2 rounded-2xl p-4 sm:p-6 mb-6">
          <h2 className="font-semibold mb-3">Configurações</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><label className="text-xs">Marca</label><input className="w-full border rounded-md px-2 py-2" value={brand} onChange={e=>setBrand(e.target.value)} /></div>
            <div><label className="text-xs">Subtítulo</label><input className="w-full border rounded-md px-2 py-2" value={subtitle} onChange={e=>setSubtitle(e.target.value)} /></div>
            <div><label className="text-xs">Contato</label><input className="w-full border rounded-md px-2 py-2" value={contact} onChange={e=>setContact(e.target.value)} /></div>
            <div><label className="text-xs">Cor</label><input type="color" className="w-full border rounded-md h-10" value={accent} onChange={e=>setAccent(e.target.value)} /></div>
          </div>
          <div className="mt-3"><button className="px-3 py-2 rounded-lg bg-black text-white" onClick={saveSettings}>Salvar</button></div>
        </div>

        <div className="bg-white border-2 rounded-2xl p-4 sm:p-6 mb-6">
          <h2 className="font-semibold mb-3">Novo produto</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><label className="text-xs">Nome</label><input className="w-full border rounded-md px-2 py-2" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} /></div>
            <div><label className="text-xs">Categoria</label><input className="w-full border rounded-md px-2 py-2" value={form.category||''} onChange={e=>setForm(f=>({...f,category:e.target.value}))} /></div>
            <div className="sm:col-span-2"><label className="text-xs">Descrição</label><textarea className="w-full border rounded-md px-2 py-2 min-h-24" value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} /></div>
            <div><label className="text-xs">Cores</label><input className="w-full border rounded-md px-2 py-2" value={form.colors||''} onChange={e=>setForm(f=>({...f,colors:e.target.value}))} /></div>
            <div><label className="text-xs">SKU</label><input className="w-full border rounded-md px-2 py-2" value={form.sku} onChange={e=>setForm(f=>({...f,sku:e.target.value}))} /></div>
            <div><label className="text-xs">Fornecedor</label><input className="w-full border rounded-md px-2 py-2" value={form.supplier} onChange={e=>setForm(f=>({...f,supplier:e.target.value}))} /></div>
            <div><label className="text-xs">Unitário</label><input className="w-full border rounded-md px-2 py-2" value={form.price_unit??''} onChange={e=>setForm(f=>({...f,price_unit: Number(e.target.value||0)}))} /></div>
            <div><label className="text-xs">Dúzia</label><input className="w-full border rounded-md px-2 py-2" value={form.price_dozen??''} onChange={e=>setForm(f=>({...f,price_dozen: Number(e.target.value||0)}))} /></div>
            <div><label className="text-xs">Caixa</label><input className="w-full border rounded-md px-2 py-2" value={form.price_box??''} onChange={e=>setForm(f=>({...f,price_box: Number(e.target.value||0)}))} /></div>
            <div><label className="text-xs">Mínimo</label><input className="w-full border rounded-md px-2 py-2" value={form.min_qty} onChange={e=>setForm(f=>({...f,min_qty: Number(e.target.value||1)}))} /></div>
            <div>
              <label className="text-xs block">URL da Imagem</label>
              <input className="w-full border rounded-md px-2 py-2 mb-2" value={form.image_url??''} onChange={e=>setForm(f=>({...f,image_url:e.target.value}))} />
              <div className="flex items-center gap-2">
                <input type="file" accept="image/*" onChange={(e)=>{ const f=e.target.files?.[0]; if(f) handleImageUpload(f); }} />
                {uploading && <span className="text-xs text-gray-500">Enviando...</span>}
              </div>
              {form.image_url && (
                <div className="mt-2">
                  <img src={form.image_url} alt="Prévia" className="w-32 h-32 object-cover rounded border" />
                </div>
              )}
            </div>
            <div className="flex items-center gap-2"><input type="checkbox" checked={form.enabled_box} onChange={e=>setForm(f=>({...f,enabled_box:e.target.checked}))} /><span className="text-sm">Exibir preço Caixa</span></div>
            <div className="flex items-center gap-2"><input type="checkbox" checked={form.active} onChange={e=>setForm(f=>({...f,active:e.target.checked}))} /><span className="text-sm">Ativo</span></div>
          </div>
          <div className="mt-3"><button className="px-3 py-2 rounded-lg bg-black text-white" onClick={saveProduct}>Salvar produto</button></div>
        </div>

        <div className="bg-white border-2 rounded-2xl p-4 sm:p-6">
          <h2 className="font-semibold mb-3">Produtos</h2>
          <div className="no-print mb-4 flex items-center gap-3">
            <label className="text-sm">Importar CSV</label>
            <input type="file" accept=".csv,text/csv" onChange={(e)=>{ const f=e.target.files?.[0]; if(f) importCSV(f); }} />
            {importing && <span className="text-xs text-gray-500">Importando...</span>}
            {importResult && <span className="text-xs text-gray-600">{importResult}</span>}
            <a href="/example.csv" download className="ml-auto px-3 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 border">Baixar modelo CSV</a>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {products.map(p => (
              <div key={p.id} className="border rounded-xl p-3">
                <div className="font-semibold">{p.name}</div>
                <div className="text-xs text-gray-500">{p.category}</div>
                <div className="mt-2 flex items-center gap-2">
                  <button className="px-2 py-1 border rounded-md" onClick={()=>setForm(p)}>Editar</button>
                  <button className="px-2 py-1 border rounded-md" onClick={async()=>{ if(confirm('Remover?')){ await supabase.from('products').delete().eq('id', p.id); location.reload();}}}>Excluir</button>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </main>
  );
}

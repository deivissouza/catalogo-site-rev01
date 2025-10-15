import Image from 'next/image';

export type Product = {
  id: string;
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
};

const currency = (n?: number | null) => {
  if (!n || isNaN(n)) return '-';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
};

export function ProductCard({ p, accent = '#E7B100' }: { p: Product; accent?: string }) {
  const u = p.price_unit ?? 0;
  const d = p.price_dozen ?? 0;
  const off = u > 0 && d > 0 ? Math.max(0, 1 - d / (u * 12)) : 0;
  const offPct = off > 0 ? Math.round(off * 100) : 0;
  const showBox = p.enabled_box !== false;

  return (
    <div className="border-2 rounded-2xl p-4 product-card bg-white">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="font-semibold text-lg leading-tight pr-2 truncate">{p.name || 'Produto'}</div>
        <div className="flex items-center gap-2">
          <span className="text-xs px-2 py-1 rounded-full text-white font-medium whitespace-nowrap" style={{ background: accent }}>ATACADO</span>
          {offPct > 0 && (
            <span className="text-xs leading-none px-2 py-0.5 rounded-full bg-green-100 text-green-700 border border-green-300 whitespace-nowrap">−{offPct}% na dúzia</span>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {p.image_url ? (
          <Image src={p.image_url} alt={p.name} width={400} height={400} className="w-full aspect-square object-cover rounded-lg bg-gray-100 border-2" />
        ) : (
          <div className="w-full aspect-square rounded-lg bg-gray-100 border-2 border-dashed grid place-items-center text-gray-400 text-sm">Sem imagem</div>
        )}
        <div className="flex flex-col gap-2">
          <div className="text-xs text-gray-600 whitespace-pre-wrap leading-relaxed">{p.description || 'Sem descrição'}</div>
          {p.colors && (
            <div className="text-xs text-gray-700">
              {p.colors.split(',').map(c => (
                <span key={c.trim()} className="px-2 py-0.5 bg-gray-100 border rounded-full mr-1 inline-block">{c.trim()}</span>
              ))}
            </div>
          )}
          <div className={`grid ${showBox ? 'grid-cols-3' : 'grid-cols-2'} gap-2`}>
            <div className="rounded-lg border-2 p-2 text-center bg-white price-box">
              <div className="price-label">Unit</div>
              <div className="price-value">{currency(p.price_unit)}</div>
            </div>
            <div className="rounded-lg border-2 p-2 text-center bg-white price-box">
              <div className="price-label">Dúzia</div>
              <div className="price-value">{currency(p.price_dozen)}</div>
            </div>
            {showBox && (
              <div className="rounded-lg border-2 p-2 text-center bg-white price-box">
                <div className="price-label">Caixa</div>
                <div className="price-value">{currency(p.price_box)}</div>
              </div>
            )}
          </div>
          <div className="text-[10px] text-gray-500">
            {p.sku && <span>SKU: {p.sku}</span>}
            {p.sku && p.supplier && <span> • </span>}
            {p.supplier && <span>Forn: {p.supplier}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}


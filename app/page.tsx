import Link from 'next/link';

export default function Home() {
  return (
    <main className="min-h-screen">
      <div className="max-w-5xl mx-auto p-6 sm:p-10">
        <div className="page min-h-[70vh] p-6 sm:p-10 flex flex-col justify-between bg-white rounded-2xl border-2">
          <div>
            <div className="text-4xl font-bold tracking-tight mb-2">Seu Logotipo</div>
            <div className="text-base text-gray-500">Catálogo de Produtos — Atacado</div>
          </div>
          <div className="grid grid-cols-3 gap-4 my-8 sm:my-12">
            {[1, 0.8, 0.6, 0.6, 0.4, 0.2].map((opacity, i) => (
              <div key={i} className="h-24 rounded-2xl" style={{ background: '#E7B100', opacity }} />
            ))}
          </div>
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-500">Condições especiais para revendedores</div>
            <div className="flex gap-3">
              <Link className="px-4 py-2 rounded-lg bg-black text-white" href="/orcamento">Gerar Orçamento</Link>
              <Link className="px-4 py-2 rounded-lg bg-gray-200" href="/admin">Admin</Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}


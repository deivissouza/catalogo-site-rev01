# Catálogo / Orçamento (Next.js + Supabase)

## Rotas
- `/` capa + links
- `/orcamento` público (sem login): selecionar itens, quantidades, total + WhatsApp
- `/admin` protegido (Supabase Auth): CRUD de produtos e configurações

## Variáveis de ambiente
Crie `.env.local` na raiz com:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
NEXT_PUBLIC_WPP=55DDXXXXXXXXX
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # apenas no servidor (Vercel), NUNCA exponha
IMPORT_TOKEN=chave-secreta-import  # token para proteger a rota /api/import
```

## Banco de dados (SQL)
Execute no Supabase (SQL Editor):

```
-- Tabela de produtos
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sku text,
  supplier text,
  description text,
  unit text default 'un',
  price_unit numeric,
  price_dozen numeric,
  price_box numeric,
  min_qty int default 1,
  image_url text,
  category text,
  colors text,
  enabled_box boolean default true,
  active boolean default true,
  created_at timestamptz default now()
);

-- Configurações gerais (uma linha)
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  brand text,
  subtitle text,
  accent text,
  contact text
);
insert into public.settings (id) values (1)
  on conflict (id) do nothing;

-- Habilitar RLS
alter table public.products enable row level security;
alter table public.settings enable row level security;

-- Políticas (leitura pública)
create policy products_select on public.products for select using (true);
create policy settings_select on public.settings for select using (true);

-- Políticas (inserir/alterar/apagar somente usuários autenticados)
create policy products_write on public.products
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy settings_write on public.settings
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
```

### Storage (imagens)
1. Crie um bucket público chamado `products` em Storage.
2. Habilite política pública de leitura (ou use URLs assinadas se preferir).
3. O admin faz upload para `products/images/...` e salva a URL pública em `image_url`.

## Rodar local
```
npm i
npm run dev
```

## Deploy (Vercel)
- Importar o projeto na Vercel
- Setar `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_WPP`, `SUPABASE_SERVICE_ROLE_KEY` (apenas server) e `IMPORT_TOKEN` nos Environment Variables
- Deploy

## Importação em massa (server-side)
Rota protegida: `POST /api/import`
- Headers: `x-import-token: $IMPORT_TOKEN`
- Conteúdo: `application/json` com `{ items: Product[] }` ou `text/csv`

Exemplo (JSON):
```
curl -X POST https://seu-site.vercel.app/api/import \
  -H "x-import-token: $IMPORT_TOKEN" \
  -H "content-type: application/json" \
  -d '{"items":[{"name":"Produto A","sku":"A-1","price_unit":6.5,"price_dozen":69,"category":"Higiene","enabled_box":true}]}'
```

### CSV de exemplo
- `public/example.csv`
- Cabeçalhos: `name, sku, supplier, description, unit, price_unit, price_dozen, price_box, min_qty, image_url, category, colors, enabled_box, active`

## Aliases de importação
- Usamos `@/*` como alias do projeto.
- Arquivo: `tsconfig.json` com:
```
"baseUrl": ".",
"paths": { "@/*": ["./*"] }
```

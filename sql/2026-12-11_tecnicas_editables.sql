-- ═══════════════════════════════════════════════════════════════════════════
-- LAS TÉCNICAS DE LA SESIÓN, EDITABLES  ·  11/12/2026
--
-- Hasta hoy las 110 técnicas de terapia manual, IASTM, estiramientos
-- asistidos y relajación vivían en un archivo de código: cada cambio de Manu
-- pasaba por mí, que es exactamente lo contrario de poder delegar.
--
-- Esta tabla las hace suyas. El archivo queda como semilla y como respaldo:
-- si la tabla está vacía o no se puede leer, el sistema sigue andando con el
-- catálogo del código. Nada se rompe mientras tanto.
--
-- Es ADITIVA: crea una tabla nueva y no toca ninguna de las que ya existen.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.fisio_tecnicas (
  id          text primary key,
  region      text not null,
  bloque      text not null check (bloque in ('preparacion','estiramientos','relajacion')),
  tipo        text not null default 'manual' check (tipo in ('manual','iastm','estiramiento','relajacion')),
  nombre      text not null,
  -- Cómo se aplica. Es lo que hace que la técnica la pueda dar alguien que no
  -- evaluó al paciente: sin esto la fila es un nombre suelto.
  como        text not null default '',
  estructura  text not null default '',
  -- En qué fases clínicas corresponde. El IASTM no lleva 'proteccion':
  -- instrumentar un tejido agudo lo irrita.
  fases       jsonb not null default '["proteccion","carga_progresiva","retorno_funcion"]'::jsonb,
  orden       integer not null default 0,
  -- Apagar en lugar de borrar: una técnica ya usada en planes viejos tiene
  -- que poder seguir leyéndose aunque Manu la saque del menú.
  activa      boolean not null default true,
  origen      text not null default 'catalogo' check (origen in ('catalogo','propia')),
  updated_at  timestamptz not null default now()
);

create index if not exists fisio_tecnicas_region_bloque_idx
  on public.fisio_tecnicas (region, bloque, orden);

alter table public.fisio_tecnicas enable row level security;

drop policy if exists fisio_tecnicas_rw on public.fisio_tecnicas;
create policy fisio_tecnicas_rw on public.fisio_tecnicas
  for all to authenticated using (true) with check (true);

-- ═══════════════════════════════════════════════════════════════════════════
-- LOS PROTOCOLOS DE REHABILITACIÓN, EDITABLES
-- 11/12/2026
--
-- Manu: "Hace este paso porque es el que me permite acelerar el trabajo de
-- planificación y sistematizar los protocolos para que el día de mañana pueda
-- delegar."
--
-- Es aditiva: crea UNA tabla nueva y no toca ni una fila de lo que ya existe.
-- Si la corrés dos veces no pasa nada (if not exists).
--
-- Lo único que hay que entender de acá:
--   · `duracion_semanas` es la duración TOTAL del programa. Es lo único que
--     puede tener evidencia de un ensayo, porque los ensayos prueban
--     programas completos.
--   · El reparto entre fases (`fases[].semanas`) es criterio del centro
--     SIEMPRE. No hay ningún ensayo que pruebe que la fase 1 dura 4 semanas y
--     la 2 dura 8. Por eso la app lo etiqueta CC aunque alguien escriba otra
--     cosa en la fila.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.fisio_protocolos (
  id                 text primary key,
  nombre             text not null,
  -- Las regiones donde se ofrece este protocolo, ej: ["hombro"]
  regiones           jsonb not null,
  -- Lo que se busca en el tejido que el fisio escribió en la evaluación.
  -- Se guarda como texto y la app lo compila al leerlo. Si está mal escrito,
  -- ese protocolo se descarta con el motivo a la vista y los demás siguen
  -- andando: no se cae la pantalla.
  patron             text not null,
  duracion_semanas   integer not null,
  duracion_evidencia text not null default 'CC',
  primera_linea      text not null default '',
  ojo                text not null default '',
  -- [{fase, semanas, objetivo, criterios:[{que,metrica,operador,umbral,evidencia,ref}]}]
  fases              jsonb not null default '[]'::jsonb,
  orden              integer not null default 0,
  activo             boolean not null default true,
  origen             text not null default 'catalogo'
                     check (origen in ('catalogo','propio')),
  updated_at         timestamptz not null default now()
);

create index if not exists fisio_protocolos_orden_idx
  on public.fisio_protocolos (orden);

alter table public.fisio_protocolos enable row level security;

drop policy if exists fisio_protocolos_rw on public.fisio_protocolos;
create policy fisio_protocolos_rw on public.fisio_protocolos
  for all to authenticated using (true) with check (true);

-- Después de correr esto: entrá a Fisio → Base de protocolos y tocá el botón
-- de cargar los del código. Son 14 y quedan editables desde ahí.

-- ============================================================
-- RAG sobre la tabla `programas`
-- ============================================================
-- Guarda un embedding (vector de 384 números) por cada programa para
-- poder buscar programas por SIGNIFICADO y no solo por palabras exactas.
--
-- Los vectores viven en una tabla aparte (programas_embeddings) y no como
-- columna de `programas`, para que las consultas que ya existen sobre
-- `programas` no se pongan lentas ni devuelvan 384 números de más.
--
-- Los vectores los genera backend/scripts/rag_indexar_programas.js con el
-- modelo paraphrase-multilingual-MiniLM-L12-v2 (384 dimensiones, entiende
-- español, corre local y gratis).
-- ============================================================

create extension if not exists vector with schema extensions;

create table if not exists public.programas_embeddings (
    programa_id uuid primary key references public.programas(id) on delete cascade,
    -- Texto exacto que se convirtió en vector (sirve para depurar y para
    -- saber si el programa cambió y hay que volver a indexarlo)
    contenido   text not null,
    embedding   extensions.vector(384) not null,
    modelo      text not null,
    updated_at  timestamptz not null default now()
);

comment on table public.programas_embeddings is
  'RAG: un embedding por programa para búsqueda semántica (ver docs/rag_programas.md)';

-- Índice HNSW con distancia coseno: búsqueda rápida aunque haya miles de programas
create index if not exists programas_embeddings_hnsw
    on public.programas_embeddings
    using hnsw (embedding extensions.vector_cosine_ops);

-- Solo el backend (service_role) lee y escribe: misma regla que el resto
-- de tablas de public (ver el bloque RLS al final de backend/setup_database.sql)
alter table public.programas_embeddings enable row level security;
revoke all on public.programas_embeddings from anon, authenticated;
drop policy if exists "solo_service_role" on public.programas_embeddings;
create policy "solo_service_role" on public.programas_embeddings
    for all to service_role using (true) with check (true);

-- ------------------------------------------------------------
-- match_programas: devuelve los programas activos más parecidos
-- a la pregunta, con su similitud (1 = idéntico, 0 = nada que ver)
-- ------------------------------------------------------------
create or replace function public.match_programas(
    query_embedding extensions.vector(384),
    match_count     int   default 5,
    umbral          float default 0.2
)
returns table (
    id                 uuid,
    nombre             varchar,
    tipo               varchar,
    area_academica     varchar,
    duracion           varchar,
    modalidad          varchar,
    descripcion        text,
    requisitos         text,
    costo_matricula    integer,
    institucion        varchar,
    ciudad             varchar,
    similitud          float
)
language sql
stable
set search_path = public, extensions
as $$
    select
        p.id,
        p.nombre,
        p.tipo,
        p.area_academica,
        p.duracion,
        p.modalidad,
        p.descripcion,
        p.requisitos,
        p.costo_matricula,
        i.nombre  as institucion,
        i.ciudad,
        1 - (e.embedding <=> query_embedding) as similitud
    from public.programas_embeddings e
    join public.programas p on p.id = e.programa_id
    left join public.instituciones i on i.id = p.institucion_id
    where p.activo = true
      and 1 - (e.embedding <=> query_embedding) >= umbral
    order by e.embedding <=> query_embedding
    limit least(match_count, 20);
$$;

revoke all on function public.match_programas(extensions.vector, int, float) from public, anon, authenticated;
grant execute on function public.match_programas(extensions.vector, int, float) to service_role;

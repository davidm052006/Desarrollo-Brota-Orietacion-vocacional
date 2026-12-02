-- ============================================================
-- RAG sobre `programas`: cambio de modelo de embeddings a bge-m3
-- ============================================================
-- La migración 20261129000000_rag_programas.sql usaba vectores de 384
-- números (MiniLM). Ahora los genera bge-m3 con Ollama, que da 1024.
-- Los vectores viejos no sirven con el modelo nuevo: se borran y
-- `pnpm rag:indexar` los vuelve a calcular.
-- ============================================================

truncate public.programas_embeddings;

drop index if exists public.programas_embeddings_hnsw;

alter table public.programas_embeddings
    alter column embedding type extensions.vector(1024);

create index programas_embeddings_hnsw
    on public.programas_embeddings
    using hnsw (embedding extensions.vector_cosine_ops);

-- La firma cambia (vector(1024)), así que se borra la función vieja
drop function if exists public.match_programas(extensions.vector, int, float);

create function public.match_programas(
    query_embedding extensions.vector(1024),
    match_count     int   default 3,
    umbral          float default 0.3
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

-- ============================================================
-- RAG sobre `programas`: búsqueda HÍBRIDA (embeddings + filtros SQL)
-- ============================================================
-- Una sola consulta combina:
--   - WHERE normal de SQL: modalidad, tipo, ciudad y costo máximo
--   - ORDER BY por similitud de embeddings (qué tan parecido es el significado)
-- Ejemplo: "algo de tecnología virtual en Medellín" filtra
--   modalidad = 'Virtual' AND ciudad = 'Medellín' y ordena por "tecnología".
--
-- Los filtros que la IA puede usar están en backend/src/rag/config.js
-- (lista blanca). Nunca se ejecuta SQL escrito por la IA: solo se pasan
-- valores como parámetros a esta función.
-- ============================================================

drop function if exists public.match_programas(extensions.vector, int, float);

create function public.match_programas(
    query_embedding  extensions.vector(1024),
    match_count      int     default 3,
    umbral           float   default 0.3,
    filtro_modalidad text    default null,
    filtro_tipo      text    default null,
    filtro_ciudad    text    default null,
    costo_maximo     integer default null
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
      -- Filtros SQL (null = no filtrar por esa columna)
      and (filtro_modalidad is null or p.modalidad = filtro_modalidad)
      and (filtro_tipo      is null or p.tipo      = filtro_tipo)
      and (filtro_ciudad    is null or i.ciudad    = filtro_ciudad)
      and (costo_maximo     is null or p.costo_matricula <= costo_maximo)
      -- Filtro por significado (embeddings)
      and 1 - (e.embedding <=> query_embedding) >= umbral
    order by e.embedding <=> query_embedding
    limit least(match_count, 20);
$$;

revoke all on function public.match_programas(extensions.vector, int, float, text, text, text, integer) from public, anon, authenticated;
grant execute on function public.match_programas(extensions.vector, int, float, text, text, text, integer) to service_role;

-- ------------------------------------------------------------
-- rag_valores_filtros: valores reales que existen en la BD para cada
-- filtro. La IA solo puede elegir entre estos (si no, no filtra).
-- ------------------------------------------------------------
create or replace function public.rag_valores_filtros()
returns jsonb
language sql
stable
set search_path = public
as $$
    select jsonb_build_object(
        'modalidad', coalesce((select jsonb_agg(distinct p.modalidad order by p.modalidad)
                               from programas p where p.activo and p.modalidad is not null), '[]'),
        'tipo',      coalesce((select jsonb_agg(distinct p.tipo order by p.tipo)
                               from programas p where p.activo and p.tipo is not null), '[]'),
        'ciudad',    coalesce((select jsonb_agg(distinct i.ciudad order by i.ciudad)
                               from programas p join instituciones i on i.id = p.institucion_id
                               where p.activo and i.ciudad is not null), '[]')
    );
$$;

revoke all on function public.rag_valores_filtros() from public, anon, authenticated;
grant execute on function public.rag_valores_filtros() to service_role;

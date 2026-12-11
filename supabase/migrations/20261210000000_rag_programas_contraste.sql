-- ============================================================
-- RAG sobre `programas`: umbral por CONTRASTE además de similitud
-- ============================================================
-- Problema: con bge-m3 una pregunta sin relación ("quiero ser piloto",
-- "quiero estudiar arquitectura") saca 0.40–0.50 con TODOS los programas,
-- lo mismo que una pregunta buena ("quiero cuidar enfermos" = 0.43).
-- Ningún umbral fijo de similitud separa las dos.
--
-- Lo que sí las separa: en una pregunta buena UN programa se despega del
-- resto; en una sin relación todos quedan casi iguales.
--   contraste = similitud del programa - mediana de la similitud de
--               TODOS los programas activos con esa pregunta
-- La mediana se calcula antes de los filtros SQL, así un filtro de ciudad
-- o modalidad no cambia qué tan "destacado" es un programa.
--
-- Un programa se devuelve solo si cumple las dos condiciones:
--   similitud >= umbral   y   contraste >= contraste_minimo
-- Los valores están en backend/src/rag/config.js.
-- ============================================================

drop function if exists public.match_programas(extensions.vector, int, float, text, text, text, integer);

create function public.match_programas(
    query_embedding  extensions.vector(1024),
    match_count      int     default 3,
    umbral           float   default 0.4,
    filtro_modalidad text    default null,
    filtro_tipo      text    default null,
    filtro_ciudad    text    default null,
    costo_maximo     integer default null,
    contraste_minimo float   default 0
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
    similitud          float,
    contraste          float
)
language sql
stable
set search_path = public, extensions
as $$
    with puntajes as (
        -- Similitud de la pregunta con cada programa activo
        select e.programa_id,
               1 - (e.embedding <=> query_embedding) as similitud
        from public.programas_embeddings e
        join public.programas p on p.id = e.programa_id
        where p.activo = true
    ),
    referencia as (
        -- Qué tan parecida es la pregunta a "un programa cualquiera"
        select percentile_cont(0.5) within group (order by similitud) as mediana
        from puntajes
    )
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
        s.similitud,
        s.similitud - r.mediana as contraste
    from puntajes s
    cross join referencia r
    join public.programas p on p.id = s.programa_id
    left join public.instituciones i on i.id = p.institucion_id
    where (filtro_modalidad is null or p.modalidad = filtro_modalidad)
      and (filtro_tipo      is null or p.tipo      = filtro_tipo)
      and (filtro_ciudad    is null or i.ciudad    = filtro_ciudad)
      and (costo_maximo     is null or p.costo_matricula <= costo_maximo)
      -- Filtro por significado (embeddings): parecido y además destacado
      and s.similitud >= umbral
      and s.similitud - r.mediana >= contraste_minimo
    order by s.similitud desc
    limit least(match_count, 20);
$$;

revoke all on function public.match_programas(extensions.vector, int, float, text, text, text, integer, float) from public, anon, authenticated;
grant execute on function public.match_programas(extensions.vector, int, float, text, text, text, integer, float) to service_role;

-- ------------------------------------------------------------
-- rag_valores_filtros: además devuelve
--   hay_costos: si algún programa tiene costo guardado. Los que trae la
--               sincronización con datos.gov.co (SNIES) no tienen costo;
--               sin esto, "algo gratis" devolvería siempre una lista vacía.
--   areas:      áreas de los programas INDEXADOS (los que el RAG puede
--               recomendar), para decir "las áreas que sí tenemos son..."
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
                               where p.activo and i.ciudad is not null), '[]'),
        'hay_costos', exists (select 1 from programas p where p.activo and p.costo_matricula is not null),
        'areas',     coalesce((select jsonb_agg(distinct p.area_academica order by p.area_academica)
                               from programas p join programas_embeddings e on e.programa_id = p.id
                               where p.activo and p.area_academica is not null), '[]')
    );
$$;

revoke all on function public.rag_valores_filtros() from public, anon, authenticated;
grant execute on function public.rag_valores_filtros() to service_role;

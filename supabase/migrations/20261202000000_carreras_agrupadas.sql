-- ============================================================
-- Carreras agrupadas (observación 2 de la evaluación del 25 nov)
-- ============================================================
-- Problema: la tabla `programas` tiene una fila por cada pareja
-- carrera–institución. Con ~13 300 programas del MEN, el catálogo
-- mostraba muchas tarjetas de "Derecho" seguidas.
--
-- Solución: agrupar por nombre normalizado (sin tildes, mayúsculas ni
-- espacios de más). PostgREST no hace GROUP BY, así que se exponen dos
-- funciones que el backend llama con supabase.rpc():
--   listar_carreras   → una fila por carrera, con cuántas instituciones la ofrecen
--   opciones_carrera  → las instituciones de una carrera, con filtros
--
-- La misma normalización está en backend/src/utils/nombreCarrera.js
-- (el algoritmo de recomendación la usa para no repetir carreras).
-- ============================================================

create or replace function public.normalizar_nombre_carrera(nombre text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select regexp_replace(
    lower(translate(
      btrim(coalesce(nombre, '')),
      'ÁÀÂÄÉÈÊËÍÌÎÏÓÒÔÖÚÙÛÜÑÇáàâäéèêëíìîïóòôöúùûüñç',
      'AAAAEEEEIIIIOOOOUUUUNCaaaaeeeeiiiioooouuuunc'
    )),
    '\s+', ' ', 'g'
  );
$$;

comment on function public.normalizar_nombre_carrera(text) is
  'Clave para agrupar programas de distintas instituciones: "Ingeniería  de Sistemas" → "ingenieria de sistemas".';

-- Índice por la clave: lo usan el GROUP BY de listar_carreras y el WHERE de opciones_carrera.
create index if not exists idx_programas_nombre_normalizado
  on public.programas (public.normalizar_nombre_carrera(nombre))
  where activo and area_academica is not null;


-- ── listar_carreras ─────────────────────────────────────────
-- Una fila por carrera. `total_carreras` repite en cada fila el total
-- (sin paginar) para que el backend arme la paginación con una sola consulta.
-- Orden: primero las que ofrecen más instituciones, luego por nombre.
create or replace function public.listar_carreras(
  p_area     text    default null,
  p_busqueda text    default null,
  p_offset   integer default 0,
  p_limite   integer default 24
)
returns table (
  clave               text,
  nombre              text,
  area_academica      text,
  total_instituciones bigint,
  total_programas     bigint,
  total_ciudades      bigint,
  modalidades         text[],
  tipos               text[],
  costo_minimo        integer,
  total_carreras      bigint
)
language sql
stable
set search_path = public
as $$
  with base as (
    select
      normalizar_nombre_carrera(p.nombre) as clave,
      p.nombre,
      p.area_academica,
      p.institucion_id,
      p.modalidad,
      p.tipo,
      p.costo_matricula,
      i.ciudad
    from programas p
    left join instituciones i on i.id = p.institucion_id
    where p.activo
      and p.area_academica is not null
      and (p_area is null or p_area in ('', 'todos') or p.area_academica = p_area)
      -- strpos en vez de LIKE: un "%" o "_" escrito por el usuario no actúa como comodín.
      and (
        p_busqueda is null
        or btrim(p_busqueda) = ''
        or strpos(normalizar_nombre_carrera(p.nombre), normalizar_nombre_carrera(p_busqueda)) > 0
      )
  ),
  agrupado as (
    select
      b.clave,
      -- La forma de escribir el nombre que más se repite ("Derecho" y no "DERECHO").
      mode() within group (order by btrim(b.nombre))::text    as nombre,
      mode() within group (order by b.area_academica)::text   as area_academica,
      count(distinct b.institucion_id)                        as total_instituciones,
      count(*)                                                as total_programas,
      count(distinct b.ciudad)                                as total_ciudades,
      coalesce(array_agg(distinct b.modalidad::text) filter (where b.modalidad is not null), '{}') as modalidades,
      coalesce(array_agg(distinct b.tipo::text)      filter (where b.tipo is not null), '{}')      as tipos,
      min(b.costo_matricula)                                  as costo_minimo
    from base b
    where b.clave <> ''
    group by b.clave
  )
  select a.*, count(*) over () as total_carreras
  from agrupado a
  order by a.total_instituciones desc, a.clave
  offset greatest(coalesce(p_offset, 0), 0)
  limit least(greatest(coalesce(p_limite, 24), 1), 100);
$$;


-- ── opciones_carrera ────────────────────────────────────────
-- Las instituciones que ofrecen una carrera. Devuelve `instituciones`
-- como objeto JSON, igual que el embed de PostgREST de GET /api/programas,
-- para que el frontend reutilice el detalle y el comparador.
create or replace function public.opciones_carrera(
  p_clave     text,
  p_ciudad    text default null,
  p_modalidad text default null
)
returns table (
  id              uuid,
  nombre          text,
  tipo            text,
  area_academica  text,
  duracion        text,
  modalidad       text,
  costo_matricula integer,
  instituciones   jsonb
)
language sql
stable
set search_path = public
as $$
  select
    p.id,
    btrim(p.nombre)::text as nombre,
    p.tipo::text,
    p.area_academica::text,
    p.duracion::text,
    p.modalidad::text,
    p.costo_matricula,
    case when i.id is null then null else jsonb_build_object(
      'nombre', i.nombre, 'tipo', i.tipo, 'ciudad', i.ciudad,
      'departamento', i.departamento, 'telefono', i.telefono,
      'email', i.email, 'sitio_web', i.sitio_web
    ) end as instituciones
  from programas p
  left join instituciones i on i.id = p.institucion_id
  where p.activo
    and p.area_academica is not null
    and normalizar_nombre_carrera(p.nombre) = normalizar_nombre_carrera(p_clave)
    and (p_ciudad is null or btrim(p_ciudad) = '' or i.ciudad = p_ciudad)
    and (p_modalidad is null or btrim(p_modalidad) = '' or p.modalidad = p_modalidad)
  order by i.ciudad nulls last, i.nombre nulls last, p.modalidad
  limit 500;
$$;


-- El catálogo es público (igual que la política "Todos pueden ver programas activos").
revoke all on function public.listar_carreras(text, text, integer, integer) from public;
revoke all on function public.opciones_carrera(text, text, text) from public;
grant execute on function public.normalizar_nombre_carrera(text) to anon, authenticated, service_role;
grant execute on function public.listar_carreras(text, text, integer, integer) to anon, authenticated, service_role;
grant execute on function public.opciones_carrera(text, text, text) to anon, authenticated, service_role;

-- Ejecutar contra una base local con las migraciones aplicadas:
-- psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rag_documentos_aislamiento.sql
-- Todo se revierte al terminar; no modifica los datos de la demo.
BEGIN;

INSERT INTO public.instituciones (nombre) VALUES ('RAG prueba A') RETURNING id AS institucion_a \gset
INSERT INTO public.instituciones (nombre) VALUES ('RAG prueba B') RETURNING id AS institucion_b \gset
INSERT INTO auth.users (id) VALUES (gen_random_uuid()) RETURNING id AS usuario_a \gset
INSERT INTO auth.users (id) VALUES (gen_random_uuid()) RETURNING id AS usuario_b \gset
INSERT INTO auth.users (id) VALUES (gen_random_uuid()) RETURNING id AS usuario_sin_vinculo \gset

INSERT INTO public.perfiles_usuario (user_id, nombre, apellido, rol, institucion_id)
VALUES (:'usuario_a', 'Prueba', 'A', 'institucion', :'institucion_a'),
       (:'usuario_b', 'Prueba', 'B', 'institucion', :'institucion_b');

INSERT INTO public.programas (institucion_id, nombre)
VALUES (:'institucion_a', 'Programa A') RETURNING id AS programa_a \gset

INSERT INTO public.rag_documentos
  (institucion_id, tipo_fuente, contenido, embedding, modelo_embedding, contenido_hash)
VALUES
  (:'institucion_a', 'institucion', 'Ficha A',
   array_fill(1.0::real, array[1536])::extensions.vector,
   'modelo-prueba-1536', repeat('a', 64)),
  (:'institucion_b', 'institucion', 'Ficha B',
   array_fill(1.0::real, array[1536])::extensions.vector,
   'modelo-prueba-1536', repeat('b', 64));

-- Una fuente de programa no puede declararse como perteneciente a otra entidad.
DO $$
BEGIN
  BEGIN
    INSERT INTO public.rag_documentos
      (institucion_id, programa_id, tipo_fuente, contenido, modelo_embedding, contenido_hash)
    SELECT i.id, p.id, 'programa', 'Fuente cruzada', 'modelo-prueba-1536', repeat('c', 64)
    FROM public.instituciones i, public.programas p
    WHERE i.nombre = 'RAG prueba B' AND p.nombre = 'Programa A';
    RAISE EXCEPTION 'Se aceptó un programa de otra institución';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END;
$$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', :'usuario_a', true);
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.rag_documentos;
  IF n <> 1 THEN RAISE EXCEPTION 'A ve % documentos en vez de 1', n; END IF;
  SELECT count(*) INTO n FROM public.buscar_rag_documentos(
    array_fill(1.0::real, array[1536])::extensions.vector,
    (SELECT id FROM public.instituciones WHERE nombre = 'RAG prueba B'),
    'modelo-prueba-1536'
  );
  IF n <> 0 THEN RAISE EXCEPTION 'A recuperó % documentos de B', n; END IF;
  SELECT count(*) INTO n FROM public.buscar_rag_documentos(
    array_fill(1.0::real, array[1536])::extensions.vector,
    (SELECT id FROM public.instituciones WHERE nombre = 'RAG prueba A'),
    'otro-modelo-1536'
  );
  IF n <> 0 THEN RAISE EXCEPTION 'A recuperó % vectores de otro modelo', n; END IF;
END;
$$;

SELECT set_config('request.jwt.claim.sub', :'usuario_b', true);
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.rag_documentos;
  IF n <> 1 THEN RAISE EXCEPTION 'B ve % documentos en vez de 1', n; END IF;
  SELECT count(*) INTO n FROM public.buscar_rag_documentos(
    array_fill(1.0::real, array[1536])::extensions.vector,
    (SELECT id FROM public.instituciones WHERE nombre = 'RAG prueba B'),
    'modelo-prueba-1536'
  );
  IF n <> 1 THEN RAISE EXCEPTION 'B recuperó % documentos propios en vez de 1', n; END IF;
END;
$$;

SELECT set_config('request.jwt.claim.sub', :'usuario_sin_vinculo', true);
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.rag_documentos;
  IF n <> 0 THEN RAISE EXCEPTION 'Cuenta desvinculada ve % documentos', n; END IF;
  SELECT count(*) INTO n FROM public.buscar_rag_documentos(
    array_fill(1.0::real, array[1536])::extensions.vector,
    (SELECT id FROM public.instituciones WHERE nombre = 'RAG prueba A'),
    'modelo-prueba-1536'
  );
  IF n <> 0 THEN RAISE EXCEPTION 'Cuenta desvinculada recuperó % documentos', n; END IF;
END;
$$;

RESET ROLE;
INSERT INTO public.rag_documentos
  (institucion_id, programa_id, tipo_fuente, contenido, modelo_embedding, contenido_hash)
VALUES (:'institucion_a', :'programa_a', 'programa', 'Programa A',
        'modelo-prueba-1536', repeat('d', 64));
DELETE FROM public.programas WHERE id = :'programa_a';
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.rag_documentos WHERE tipo_fuente = 'programa'
             AND contenido = 'Programa A') THEN
    RAISE EXCEPTION 'El documento del programa eliminado sigue indexado';
  END IF;
END;
$$;

ROLLBACK;

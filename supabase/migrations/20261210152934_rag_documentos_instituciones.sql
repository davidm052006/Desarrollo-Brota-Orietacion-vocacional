-- Contrato RAG: indexador y API deben usar el mismo modelo de embeddings de
-- 1536 dimensiones. modelo_embedding permite descartar vectores de otro modelo.
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

-- La clave compuesta impide asociar un documento de programa a otra institución.
ALTER TABLE public.programas
  ADD CONSTRAINT programas_id_institucion_id_key UNIQUE (id, institucion_id);

CREATE TABLE public.rag_documentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institucion_id uuid NOT NULL REFERENCES public.instituciones(id) ON DELETE CASCADE,
  programa_id uuid,
  tipo_fuente text NOT NULL CHECK (tipo_fuente IN ('institucion', 'programa')),
  fragmento integer NOT NULL DEFAULT 0 CHECK (fragmento >= 0),
  contenido text NOT NULL CHECK (length(btrim(contenido)) > 0),
  embedding extensions.vector(1536),
  modelo_embedding text NOT NULL CHECK (length(btrim(modelo_embedding)) > 0),
  contenido_hash text NOT NULL CHECK (contenido_hash ~ '^[0-9a-f]{64}$'),
  url_fuente text,
  creado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rag_documentos_fuente_check CHECK (
    (tipo_fuente = 'institucion' AND programa_id IS NULL)
    OR (tipo_fuente = 'programa' AND programa_id IS NOT NULL)
  ),
  CONSTRAINT rag_documentos_programa_institucion_fkey
    FOREIGN KEY (programa_id, institucion_id)
    REFERENCES public.programas(id, institucion_id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX rag_documentos_institucion_fragmento_key
  ON public.rag_documentos (institucion_id, fragmento)
  WHERE tipo_fuente = 'institucion';
CREATE UNIQUE INDEX rag_documentos_programa_fragmento_key
  ON public.rag_documentos (programa_id, fragmento)
  WHERE tipo_fuente = 'programa';
CREATE INDEX rag_documentos_institucion_modelo_idx
  ON public.rag_documentos (institucion_id, modelo_embedding);
CREATE INDEX rag_documentos_embedding_hnsw_idx
  ON public.rag_documentos USING hnsw (embedding extensions.vector_cosine_ops)
  WHERE embedding IS NOT NULL;

ALTER TABLE public.rag_documentos ENABLE ROW LEVEL SECURITY;

-- La relación se lee de la base, nunca de metadatos editables del JWT.
CREATE POLICY rag_documentos_lectura_institucion
  ON public.rag_documentos FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.perfiles_usuario AS perfil
    WHERE perfil.user_id = (SELECT auth.uid())
      AND perfil.rol = 'institucion'
      AND perfil.institucion_id = rag_documentos.institucion_id
  ));

REVOKE ALL ON public.rag_documentos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.rag_documentos TO authenticated;
GRANT ALL ON public.rag_documentos TO service_role;

-- SECURITY INVOKER conserva RLS. El backend llama con service_role y pasa
-- req.institucionId, obtenido por verificarInstitucion; usuarios directos
-- solo pueden recuperar filas permitidas por la política anterior.
CREATE FUNCTION public.buscar_rag_documentos(
  p_embedding extensions.vector(1536),
  p_institucion_id uuid,
  p_modelo_embedding text,
  p_limite integer DEFAULT 5,
  p_similitud_minima double precision DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  institucion_id uuid,
  programa_id uuid,
  tipo_fuente text,
  fragmento integer,
  contenido text,
  url_fuente text,
  similitud double precision
)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT d.id, d.institucion_id, d.programa_id, d.tipo_fuente,
         d.fragmento, d.contenido, d.url_fuente,
         (1 - (d.embedding OPERATOR(extensions.<=>) p_embedding))::double precision AS similitud
  FROM public.rag_documentos AS d
  WHERE p_embedding IS NOT NULL
    AND p_institucion_id IS NOT NULL
    AND p_modelo_embedding IS NOT NULL
    AND length(btrim(p_modelo_embedding)) > 0
    AND p_limite BETWEEN 1 AND 20
    AND p_similitud_minima BETWEEN -1 AND 1
    AND d.institucion_id = p_institucion_id
    AND d.modelo_embedding = p_modelo_embedding
    AND d.embedding IS NOT NULL
    AND (1 - (d.embedding OPERATOR(extensions.<=>) p_embedding)) >= p_similitud_minima
  ORDER BY d.embedding OPERATOR(extensions.<=>) p_embedding, d.id
  LIMIT p_limite;
$$;

REVOKE ALL ON FUNCTION public.buscar_rag_documentos(
  extensions.vector, uuid, text, integer, double precision
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buscar_rag_documentos(
  extensions.vector, uuid, text, integer, double precision
) TO authenticated, service_role;

# RAG sobre la tabla `programas`

Actividad: *"Realizar para 1 tabla del proyecto 1 RAG"*.

## Qué es

**RAG (Retrieval-Augmented Generation)** es una forma de usar un modelo de IA para que responda con **datos de nuestra base de datos** en lugar de inventar. Tiene tres pasos:

| Paso | Qué hace | Dónde está |
|---|---|---|
| 1. Indexar | Cada programa se convierte en texto y luego en un **embedding**: un vector de 384 números que representa su significado | `backend/scripts/rag_indexar_programas.js` → tabla `programas_embeddings` |
| 2. Recuperar | La pregunta también se convierte en vector y se buscan los programas más parecidos (similitud coseno) | función SQL `match_programas` |
| 3. Generar | Claude recibe esos programas y la pregunta, y responde **solo** con esa información | `backend/src/rag/ragProgramas.js` |

```
"quiero cuidar enfermos" ──► vector ──► match_programas ──► [Medicina, Auxiliar de Enfermería]
                                                                  │
                                              Claude ◄── pregunta + programas recuperados
                                                │
                                                ▼
                          "Te pueden servir Medicina (Instituto Demo) y Auxiliar de Enfermería..."
```

### Por qué la tabla `programas`

Es la tabla con más texto útil para un estudiante: `nombre`, `descripcion`, `requisitos`, `area_academica`, `modalidad`, `duracion` y `costo_matricula`, más la institución y la ciudad (unidas con un JOIN a `instituciones`). Con una búsqueda normal (`ilike`), *"quiero cuidar enfermos"* no encuentra nada, porque ninguna fila tiene esas palabras. Con embeddings sí encuentra *Medicina* y *Auxiliar de Enfermería*, porque la búsqueda es por significado.

## Decisiones

- **Tabla aparte (`programas_embeddings`)** en vez de una columna nueva en `programas`: así las consultas que ya existen no cargan los 384 números de cada fila. Si se borra un programa, su embedding se borra solo (`on delete cascade`).
- **Embeddings locales y gratis**: se usa el modelo `paraphrase-multilingual-MiniLM-L12-v2`, que entiende español y corre en Node con `@huggingface/transformers`. No necesita API key. Se probó contra `multilingual-e5-small`: los dos aciertan, pero MiniLM separa mejor lo relevante de lo que no lo es, y eso permite usar un umbral.
- **pgvector + índice HNSW**: la búsqueda sigue siendo rápida aunque se sincronicen miles de programas del MEN.
- **Seguridad**: RLS activo y sin políticas en `programas_embeddings`, y `match_programas` solo se puede ejecutar como `service_role`. Solo el backend puede usarlos.
- **Indexación incremental**: el script guarda el texto que convirtió en vector y solo recalcula los programas cuyo texto cambió.

## Cómo correrlo (local)

```bash
# 1. Supabase local (Docker abierto). Aplica la migración 20261129000000_rag_programas.sql
npx supabase start
npx supabase migration up

# 2. (Opcional) 10 programas ficticios más para que la demo se vea mejor
docker exec -i supabase_db_brota-demo psql -U postgres < backend/scripts/rag_datos_demo.sql

# 3. Indexar (la primera vez descarga el modelo, ~120 MB, a ~/.cache/brota-rag)
cd backend
pnpm rag:indexar

# 4. Preguntar
pnpm rag:preguntar "quiero cuidar enfermos"
pnpm rag:preguntar "quiero cuidar enfermos" --solo-busqueda   # sin Claude
```

Para que Claude redacte la respuesta (paso 3), agrega `ANTHROPIC_API_KEY=...` en `backend/.env`. Sin la clave, el script muestra solo los programas recuperados (pasos 1 y 2).

> **Ojo con la nube:** `backend/.env` puede apuntar a la Supabase en la nube del equipo. Antes de aplicar la migración allá, coordínenlo con el equipo.

## Evidencia (búsqueda local, 12 programas)

Resultados reales de `pnpm rag:preguntar ... --solo-busqueda` (umbral 0.2):

| Pregunta | Programas recuperados (similitud) |
|---|---|
| quiero cuidar enfermos | Medicina 0.50 · Auxiliar de Enfermería 0.38 · Técnico en Cocina 0.26 · Psicología 0.26 |
| me gusta programar y hacer apps desde la casa | **Tecnólogo en Análisis y Desarrollo de Software (Virtual)** 0.37 · Diseño Gráfico 0.26 · Ingeniería de Software 0.26 · … |
| me gusta dibujar y hacer publicidad | Diseño Gráfico 0.43 · Ingeniería de Software 0.23 |
| quiero ser veterinario | Auxiliar de Enfermería 0.28 · Medicina 0.27 ← *no hay veterinaria* |

El último caso muestra para qué sirve el paso 3: la búsqueda siempre trae "lo más parecido", aunque no sirva. Claude recibe la instrucción de decir que ningún programa responde la pregunta en vez de recomendar Medicina para ser veterinario.

## Pruebas

`backend/tests/rag/ragProgramas.test.js` (8 pruebas, sin red): simula el modelo de embeddings, Supabase y Claude, y verifica qué se envía en cada paso.

```bash
cd backend
npx jest tests/rag
```

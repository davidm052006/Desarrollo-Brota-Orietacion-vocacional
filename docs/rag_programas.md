# RAG híbrido sobre la tabla `programas`

Actividad: *"Realizar para 1 tabla del proyecto 1 RAG"*.

![Diagrama del RAG de Brota sobre la tabla programas](rag_programas_diagrama.svg)

## Qué es

**RAG (Retrieval-Augmented Generation)** es una forma de usar un modelo de IA para que responda con **datos de nuestra base de datos** en lugar de inventar. Este RAG es **híbrido**: en una misma consulta SQL combina la búsqueda por **significado** (embeddings) con **filtros SQL** normales (modalidad, tipo, ciudad y costo).

| Paso | Qué hace | Dónde está |
|---|---|---|
| 1. Indexar (una vez) | Cada programa se convierte en texto y luego en un **embedding** con **bge-m3**: un vector de 1024 números que representa su significado | `backend/scripts/rag_indexar_programas.js` → tabla `programas_embeddings` |
| 2a. Pregunta → vector | La pregunta se convierte en vector con bge-m3 | `backend/src/rag/embeddings.js` |
| 2b. Pregunta → filtros SQL | llama3.2:3b lee la pregunta y devuelve JSON con los filtros que pide (*"virtual"*, *"en Medellín"*, *"gratis"*...). Se valida contra los valores reales de la BD | `backend/src/rag/filtrosSql.js` |
| 2c. Recuperar | **Una sola consulta**: `WHERE` con los filtros + `ORDER BY` similitud coseno, top 3 | función SQL `match_programas` |
| 3. Generar | **llama3.2:3b** redacta la respuesta **solo** con esos programas y cita la fuente: `[1]`, `[2]`, `[3]` | `backend/src/rag/ragProgramas.js` |

Todo corre **en el computador, gratis y sin claves**: los modelos los sirve [Ollama](https://ollama.com), y los vectores se guardan en PostgreSQL con **pgvector** (Supabase).

### Por qué híbrido

Cada técnica sola se queda corta:

| Pregunta | Solo SQL (`ilike`) | Solo embeddings | Híbrido |
|---|---|---|---|
| *"quiero trabajar en una finca"* | ❌ ningún programa tiene esas palabras | ✅ Producción Agrícola | ✅ Producción Agrícola |
| *"algo de tecnología virtual"* | ❌ | ⚠️ trae primero Ingeniería de Software, que es **presencial** | ✅ solo programas **virtuales**, ordenados por "tecnología" |
| *"programas técnicos gratis en Medellín para trabajar en el campo"* | ⚠️ filtra, pero no entiende "campo" | ⚠️ entiende "campo", pero no garantiza ciudad ni costo | ✅ `ciudad = 'Medellín' AND costo <= 0 AND tipo = 'Técnico'`, ordenado por "campo" |

Los embeddings entienden el **tema**; el SQL garantiza las **condiciones exactas**.

## Configuración única

Todo lo que define el RAG vive en **`backend/src/rag/config.js`**:

```js
embeddings: { modelo: 'bge-m3', dimensiones: 1024 },
busqueda:   { funcion: 'match_programas', cantidad: 3, umbral: 0.3 },
filtrosSql: {
  modalidad:    { parametro: 'filtro_modalidad', columna: 'p.modalidad',       operador: '=' },
  tipo:         { parametro: 'filtro_tipo',      columna: 'p.tipo',            operador: '=' },
  ciudad:       { parametro: 'filtro_ciudad',    columna: 'i.ciudad',          operador: '=' },
  costo_maximo: { parametro: 'costo_maximo',     columna: 'p.costo_matricula', operador: '<=' },
},
extractor:  { modelo: 'llama3.2:3b', temperatura: 0 },
generador:  { ollama: 'llama3.2:3b', claude: 'claude-opus-5-5', temperatura: 0.2 },
```

Para cambiar de modelo, el top-k o el umbral, solo se toca este archivo.

## Cómo se convierten las preguntas en filtros SQL (sin riesgo de inyección)

1. La función SQL `rag_valores_filtros()` devuelve los **valores reales** de la BD (p. ej. `modalidad: ["Distancia", "Presencial", "Virtual"]`). Así funciona igual con los datos de prueba y con los del MEN, que usan otros nombres (`A distancia`, `Técnica`...).
2. llama3.2:3b responde en **JSON con un esquema** cuyas únicas opciones son esos valores o `null`.
3. **Reglas fijas**: si la pregunta nombra literalmente un valor (también en plural: *"técnicos"*, *"virtuales"*), se aplica aunque el modelo se lo salte.
4. Todo se **valida otra vez** contra la lista blanca y se pasa como **parámetro** a `match_programas`. La IA **nunca escribe SQL**: el SQL es fijo y vive en la migración. Un valor como `x'; DROP TABLE programas; --` simplemente se descarta (hay una prueba para eso).

## Decisiones

- **Tabla aparte (`programas_embeddings`)** en vez de una columna nueva en `programas`, para que las consultas existentes no carguen 1024 números por fila. `on delete cascade` borra el embedding si se borra el programa.
- **bge-m3**: multilingüe, entiende bien el español. La primera versión usaba MiniLM (384); la migración `20261130000000_rag_programas_bge_m3.sql` hizo el cambio.
- **Top 3 con umbral bajo (0.3)**: los puntajes de bge-m3 quedan muy juntos (0.33–0.66), así que se traen siempre los 3 mejores y el modelo que redacta decide cuáles sirven.
- **llama3.2:3b** (2 GB) corre en un PC normal. Temperatura 0 para extraer filtros y 0.2 para redactar.
- **Claude opcional**: con `ANTHROPIC_API_KEY` en `backend/.env`, redacta Claude en vez de llama3.2:3b (mejor calidad, de pago).
- **Seguridad**: RLS con la política `solo_service_role` y funciones ejecutables solo por `service_role`.
- **Indexación incremental**: cada embedding guarda el SHA-256 del texto indexado en `hash_contenido`; solo se recalculan los programas cuyo texto o modelo cambió.

### Actualización del índice

La lógica compartida está en `backend/src/rag/indexadorProgramas.js`. La CLI `pnpm rag:indexar` la usa para indexar todos los programas activos y omitir los que ya tienen el mismo hash y modelo. `pnpm rag:indexar -- --todo` fuerza el recálculo completo.

Cuando una institución edita o desactiva uno de sus programas, el endpoint `PATCH /api/institucion/programas/:id` espera a que se actualice o elimine su embedding antes de responder. Si falla la indexación, el programa ya guardado no se revierte: la API informa que la indexación quedó pendiente.

Después de una sincronización MEN exitosa, el backend programa el reindexado completo en segundo plano, sin hacer esperar a la respuesta HTTP. Si el backend se detiene durante ese trabajo o el indexador registra un error, se puede recuperar ejecutando `pnpm rag:indexar` con Supabase local y Ollama configurados.

## Cómo correrlo (local)

```bash
# 0. Una sola vez: instalar Ollama y descargar los modelos (~3 GB)
winget install Ollama.Ollama
ollama pull bge-m3
ollama pull llama3.2:3b

# 1. Supabase local (Docker abierto) con las migraciones del RAG
npx supabase start -x storage-api,imgproxy,studio,edge-runtime,logflare,vector,mailpit
npx supabase migration up

# 2. (Opcional) 10 programas ficticios más para la demo
docker exec -i supabase_db_brota-demo psql -U postgres < backend/scripts/rag_datos_demo.sql

# 3. Indexar
cd backend
pnpm rag:indexar

# 4. Preguntar
pnpm rag:preguntar "programas técnicos gratis en Medellín para trabajar en el campo"
pnpm rag:preguntar "..." --solo-busqueda   # muestra filtros SQL y programas, sin redactar
pnpm rag:preguntar "..." --sin-filtros     # solo embeddings, para comparar
```

En VS Code también se puede ejecutar con **F5** usando la configuración "RAG: preguntar" (archivo local `.vscode/launch.json`).

> **Ojo con la nube:** `backend/.env` puede apuntar a la Supabase en la nube del equipo. Antes de aplicar las migraciones allá, coordínenlo con el equipo.

## Evidencia (local, 12 programas, 30 nov 2026)

Salidas reales de `pnpm rag:preguntar`:

**"programas técnicos gratis en Medellín para trabajar en el campo"** (3 filtros SQL + embeddings)
```
Filtros SQL: i.ciudad = 'Medellín' AND p.costo_matricula <= 0 AND p.tipo = 'Técnico'

[1] 0.63  Técnico en Producción Agrícola · Centro Técnico Demo, Medellín (Distancia, Técnico)
[2] 0.56  Técnico en Cocina · Centro Técnico Demo, Medellín (Presencial, Técnico)
[3] 0.53  Auxiliar de Enfermería · Centro Técnico Demo, Medellín (Presencial, Técnico)

Respuesta (llama3.2:3b, 16.9 s):
Para trabajar en el campo, te recomiendo el programa [1] Técnico en Producción Agrícola del
Centro Técnico Demo (Medellín). Este programa es gratuito y te capacita en el manejo de
cultivos, suelos, riego y cosechas. Es ideal para trabajar en fincas y proyectos del campo.
```

**"quiero estudiar desde mi casa algo de números"** ("desde mi casa" → Virtual)
```
Filtros SQL: p.modalidad = 'Virtual'

[1] 0.45  Tecnólogo en Gestión Contable y Financiera · Centro Técnico Demo, Medellín (Virtual, Tecnológico)
[2] 0.43  Tecnólogo en Análisis y Desarrollo de Software · Centro Técnico Demo, Medellín (Virtual, Tecnológico)

Respuesta (llama3.2:3b, 22.5 s):
Para estudiar algo de números desde tu casa, te recomiendo el programa [1] Tecnólogo en
Gestión Contable y Financiera de la Institución Centro Técnico Demo (Medellín). Este programa
te enseña contabilidad, impuestos, nómina y finanzas para pequeñas y medianas empresas, todo
desde la comodidad de tu hogar.
```

**"carreras de pregrado en Bogotá de menos de 6 millones"** (solo `--solo-busqueda`)
```
Filtros SQL: i.ciudad = 'Bogotá' AND p.costo_matricula <= 6000000 AND p.tipo = 'Pregrado'

[1] 0.55  Diseño Gráfico · Instituto Demo Bogotá, Bogotá (Presencial, Pregrado)
[2] 0.54  Ingeniería de Software · Instituto Demo Bogotá, Bogotá (Presencial, Pregrado)
[3] 0.51  Licenciatura en Música · Instituto Demo Bogotá, Bogotá (Presencial, Pregrado)
```
(Medicina, Psicología y Derecho cuestan más de 6 millones y el `WHERE` los deja fuera.)

**"quiero ser veterinario"** (no hay ese programa)
```
Filtros SQL: (sin filtros: solo embeddings)

Respuesta (llama3.2:3b, 9.4 s):
Lo siento, pero no hay un programa específico para Veterinaria en la lista proporcionada. [...]
```

### Limitaciones observadas

- llama3.2:3b es un modelo pequeño: por sí solo se saltaba palabras directas (*"virtual"*, *"técnicos"*, *"pregrado"*). Por eso se agregaron las reglas fijas.
- Con preguntas sin programa (*"quiero ser piloto"*) a veces sugiere algo poco relacionado. Con Claude esto mejora.
- Cada respuesta tarda entre 10 y 25 segundos en un PC sin tarjeta gráfica dedicada (extraer filtros + redactar).
- Con los ~14 000 programas del MEN y filtros muy estrictos, el índice HNSW puede devolver menos de 3 resultados. pgvector 0.8 lo resuelve con `SET hnsw.iterative_scan = 'strict_order'`, pero Supabase no deja fijarlo dentro de la función: habría que activarlo en la conexión o en la base de datos.

## Pruebas

`backend/tests/rag/` (29 pruebas, sin red): simulan Ollama, Supabase y Claude.

- `ragProgramas.test.js`: qué se envía en cada paso, que filtros y vector van en **la misma** llamada a `match_programas`, y qué modelo redacta.
- `filtrosSql.test.js`: lista blanca, plurales, que *"tecnología"* no active el tipo *Tecnológico*, descarte de valores maliciosos y la parte `WHERE` que se muestra.

```bash
cd backend
npx jest tests/rag
```

# Guía de estudio y presentación · RAG sobre `programas`

Complemento de [`rag_programas.md`](rag_programas.md), que tiene la parte técnica. Esta guía sirve para **entender** el RAG, **presentarlo** y **responder preguntas** sobre él.

---

## 1. El RAG en un minuto

Un modelo de lenguaje (LLM) como llama3.2 sabe hablar, pero **no conoce nuestra base de datos**. Si le preguntamos *"¿qué programas gratis hay en Medellín?"*, se inventa la respuesta.

**RAG = Retrieval-Augmented Generation** = *generación aumentada con recuperación*. Es como un **examen a libro abierto**:

1. **Recuperar (Retrieval):** antes de responder, buscamos en la tabla `programas` los 3 programas más relacionados con la pregunta.
2. **Aumentar (Augmented):** pegamos esos 3 programas dentro del mensaje que recibe el modelo.
3. **Generar (Generation):** el modelo redacta la respuesta **solo** con esos programas y dice de cuál sacó cada dato: `[1]`, `[2]`, `[3]`.

Lo que hace especial al nuestro: es **híbrido**. La búsqueda del paso 1 combina dos cosas en **una sola consulta SQL**:
- **Embeddings** → entienden el *tema* ("trabajar en el campo" ≈ "Producción Agrícola").
- **Filtros SQL** → garantizan *condiciones exactas* (ciudad = Medellín, costo = 0, tipo = Técnico).

---

## 2. Glosario (lo que hay que poder explicar)

| Término | Explicación corta | Dónde aparece |
|---|---|---|
| **Embedding** | Convertir un texto en una lista de números que representa su **significado**. | `embeddings.js` |
| **Vector** | Esa lista de números. Con bge-m3 son **1024**. | columna `embedding vector(1024)` |
| **Dimensiones** | Cuántos números tiene el vector. Tiene que coincidir entre el modelo y la tabla. | `config.js` → `dimensiones: 1024` |
| **bge-m3** | Modelo de embeddings multilingüe (entiende bien el español), 1,2 GB. | `ollama pull bge-m3` |
| **Similitud coseno** | Qué tan parecida es la *dirección* de dos vectores: 1 = mismo significado, 0 = nada que ver. | `1 - (e.embedding <=> query_embedding)` |
| **`<=>`** | Operador de pgvector que calcula la **distancia** coseno (distancia = 1 − similitud). | `match_programas` |
| **pgvector** | Extensión de PostgreSQL para guardar vectores y buscarlos por cercanía. | migración `20261129000000` |
| **Índice HNSW** | Índice de pgvector que acelera la búsqueda de vectores cercanos (aproximada, muy rápida). | migración `20261130000000` |
| **Top-k** | Cuántos resultados se traen. Usamos **k = 3**. | `config.js` → `cantidad: 3` |
| **Umbral** | Similitud mínima para aceptar un programa. Usamos **0.3**. | `config.js` → `umbral: 0.3` |
| **LLM** | Modelo de lenguaje que genera texto. Usamos **llama3.2:3b** (3 mil millones de parámetros, 2 GB). | `config.js` → `generador` |
| **Ollama** | Programa que corre modelos de IA **en el propio PC**, gratis y sin clave. Expone una API en `localhost:11434`. | `llamarOllama()` |
| **Prompt / system prompt** | Instrucciones que se le dan al modelo. El *system prompt* son las reglas fijas ("usa ÚNICAMENTE los programas…"). | `INSTRUCCIONES` en `ragProgramas.js` |
| **Contexto** | Los programas recuperados, pegados en el mensaje dentro de `<programas>…</programas>`. | `armarContexto()` |
| **Temperatura** | Cuánta "creatividad" tiene el modelo. 0 = siempre lo mismo; más alto = más variado. Usamos 0 para filtros y 0.2 para redactar. | `config.js` |
| **Alucinación** | Cuando el modelo inventa datos. El RAG la reduce porque el modelo responde con datos reales. | — |
| **Salida estructurada (JSON schema)** | Le damos al modelo un esquema y él responde **solo** con JSON válido para ese esquema. | `esquemaFiltros()` |
| **Lista blanca** | Solo se aceptan valores que existen en la BD; lo demás se descarta. | `validarFiltros()` |
| **RLS / `service_role`** | Seguridad de Supabase: solo el backend (con la clave `service_role`) puede leer los embeddings y llamar las funciones. | migraciones |

---

## 3. Recorrido de una pregunta real

Pregunta: **"programas técnicos gratis en Medellín para trabajar en el campo"**. Salida real de `pnpm rag:demo` (6 dic 2026, 12 programas de prueba):

**Paso 0 · Antes (una sola vez):** `pnpm rag:indexar` convirtió cada programa en un vector y lo guardó en `programas_embeddings`. Así la búsqueda no tiene que recalcular nada.

**Paso 1a · Pregunta → vector:**
```
La pregunta ahora es una lista de 1024 números: [-0.0692, -0.0111, -0.0352, -0.0153, 0.0116, ...]
```

**Paso 1b · Pregunta → filtros:** llama3.2 lee la pregunta y devuelve JSON. Solo puede elegir valores que existen en la BD.
```
JSON validado: {"ciudad":"Medellín","costo_maximo":0,"tipo":"Técnico"}
Parte WHERE:   i.ciudad = 'Medellín' AND p.costo_matricula <= 0 AND p.tipo = 'Técnico'
```

**Paso 2 · Recuperar (híbrido):** una sola llamada a `match_programas` con el vector **y** los filtros.
```
Con filtros (HÍBRIDO):
  [1] 0.63  Técnico en Producción Agrícola   · Medellín · Distancia · Técnico · $0
  [2] 0.56  Técnico en Cocina                · Medellín · Presencial · Técnico · $0
  [3] 0.53  Auxiliar de Enfermería           · Medellín · Presencial · Técnico · $0

SOLO embeddings (sin WHERE):
  [1] 0.63  Técnico en Producción Agrícola
  [2] 0.57  Tecnólogo en Análisis y Desarrollo de Software   ← es Tecnológico, no Técnico
  [3] 0.56  Técnico en Cocina
```

**Paso 3 · Generar:** el modelo recibe las reglas y los 3 programas, y responde:
> Para trabajar en el campo, te recomiendo el programa [1] Técnico en Producción Agrícola de la Institución Centro Técnico Demo (Medellín). Este programa es gratuito y te brinda formación en manejo de cultivos, suelos, riego y cosechas. Requiere que tengas aprobado el noveno grado.

Fíjate en que **solo recomendó el [1]**: Cocina y Enfermería pasaron los filtros, pero no sirven para "el campo", y la regla *"recomienda solo los que de verdad sirven"* hizo que los ignorara.

Otro ejemplo bueno para mostrar el híbrido: **"algo de tecnología virtual"**. Solo con embeddings, el primero es *Ingeniería de Software*, que es **presencial**. Con el filtro `p.modalidad = 'Virtual'` desaparece.

---

## 4. Leer el código en orden

| # | Archivo | Qué mirar |
|---|---|---|
| 1 | `backend/src/rag/config.js` | Todo lo configurable: modelos, top-k, umbral, filtros permitidos. |
| 2 | `supabase/migrations/20261129000000_rag_programas.sql` | La tabla `programas_embeddings`, pgvector, RLS. |
| 3 | `supabase/migrations/20261130000000_rag_programas_bge_m3.sql` | Cambio a vectores de 1024 e índice HNSW. |
| 4 | `supabase/migrations/20261130000001_rag_programas_filtros_sql.sql` | `match_programas`: el `WHERE` + `ORDER BY <=>` (el corazón del híbrido). |
| 5 | `backend/src/rag/embeddings.js` | `generarEmbeddings()`, `textoPrograma()` (qué texto se vuelve vector). |
| 6 | `backend/scripts/rag_indexar_programas.js` | Indexación incremental: solo recalcula lo que cambió. |
| 7 | `backend/src/rag/filtrosSql.js` | Pregunta → JSON → lista blanca → parámetros. |
| 8 | `backend/src/rag/ragProgramas.js` | `buscarProgramas()`, `armarContexto()`, `INSTRUCCIONES`, `redactar()`, `preguntar()`. |
| 9 | `backend/scripts/rag_demo.js` | Los mismos pasos, uno por uno, imprimiendo todo. |
| 10 | `backend/tests/rag/*.test.js` | 31 pruebas: qué se manda en cada paso, inyección SQL, plurales. |

---

## 5. Guión para presentar (5–7 minutos)

### Antes de la clase (15 min antes)

```powershell
# 1. Abrir Docker Desktop y esperar a que diga "Engine running"
# 2. Supabase local (desde Documentacion_Brota/)
npx supabase start -x storage-api,imgproxy,studio,edge-runtime,logflare,vector,mailpit
npx supabase status     # copiar API URL y SERVICE_ROLE_KEY

# 3. Apuntar el backend a la base LOCAL solo en esta terminal
#    (backend/.env apunta a la nube del equipo; estas variables mandan sobre el .env)
cd backend
$env:SUPABASE_URL = "http://127.0.0.1:55321"
$env:SUPABASE_SERVICE_KEY = "<SERVICE_ROLE_KEY que mostró supabase status>"

# 4. Calentar los modelos (la primera llamada siempre tarda más)
pnpm rag:indexar
pnpm rag:preguntar "hola" --solo-busqueda
```

La demo misma dice en el paso 0 si está en la base **LOCAL** o en la **NUBE**: revisa que diga LOCAL.

### Durante la presentación

| Min | Qué decir | Qué mostrar |
|---|---|---|
| 0–1 | El problema: un LLM no conoce nuestros programas y se inventa la respuesta. La solución es el RAG, como un examen a libro abierto. | `docs/rag_programas_diagrama.svg` |
| 1–2 | Por qué híbrido: los embeddings entienden el tema y el SQL asegura las condiciones exactas. | Tabla "Por qué híbrido" de `rag_programas.md` |
| 2–5 | Demo en vivo, paso por paso (Enter entre pasos). | `pnpm rag:demo` |
| 5–6 | Seguridad: la IA nunca escribe SQL; lista blanca y parámetros. | `filtrosSql.js` → `validarFiltros()` |
| 6–7 | Pruebas y limitaciones. | `npx jest tests/rag` y la sección 7 de esta guía |

Preguntas de respaldo si sobra tiempo:
```powershell
pnpm rag:demo "algo de tecnología virtual"               # el mejor ejemplo del híbrido
pnpm rag:demo "quiero estudiar desde mi casa algo de números"
pnpm rag:demo "quiero ser veterinario"                    # no hay programa: no inventa
```

Si algo falla en vivo, muestra las salidas reales de la sección "Evidencia" de `rag_programas.md`.

---

## 6. Preguntas que puede hacer el instructor

**¿Por qué no basta con un `LIKE` en SQL?**
`LIKE` busca palabras exactas. "trabajar en una finca" no comparte palabras con "Producción Agrícola", pero sus embeddings sí quedan cerca.

**¿Y por qué no solo embeddings?**
Porque no garantizan condiciones exactas. Con "algo de tecnología virtual", solo embeddings trae primero un programa **presencial**. El filtro SQL lo saca.

**¿Qué es exactamente un embedding?**
Un vector de 1024 números que calcula bge-m3. Textos con significado parecido dan vectores que apuntan en direcciones parecidas, y eso se mide con la similitud coseno.

**¿Por qué una tabla aparte para los vectores?**
Para que las consultas normales de `programas` (la app, la API) no carguen 1024 números por fila. Con `on delete cascade`, si se borra un programa, se borra su vector.

**¿Qué pasa si se agrega o se cambia un programa?**
Se corre `pnpm rag:indexar` otra vez. Es incremental: compara el texto guardado y solo recalcula los que cambiaron.

**¿La IA puede hacer una inyección SQL?**
No. La IA no escribe SQL: solo elige valores de una lista que sale de la BD (`rag_valores_filtros()`). Cada valor se valida otra vez en `validarFiltros()` y se pasa como **parámetro** a una función SQL fija. Hay una prueba con `x'; DROP TABLE programas; --`.

**¿Por qué top 3 y umbral 0.3?**
Con bge-m3 los puntajes quedan muy juntos (0.33–0.66), así que un umbral alto dejaba preguntas sin resultados. Se traen los 3 mejores y el modelo decide cuáles sirven. Se cambia en `config.js`.

**¿Por qué Ollama y no ChatGPT o Claude?**
Corre en el PC, es gratis y no necesita clave ni internet. Si hay `ANTHROPIC_API_KEY`, el código usa Claude para redactar (mejor calidad, de pago) sin cambiar nada más.

**¿Por qué temperatura 0 y 0.2?**
Para extraer filtros queremos siempre el mismo resultado (0). Para redactar, un poco de variedad en las palabras, pero pegado a los datos (0.2).

**¿Cómo evitan que invente?**
Tres cosas: (1) el system prompt dice "usa ÚNICAMENTE los programas de `<programas>`"; (2) si no hay programas, el contexto dice "(ninguno coincide)"; (3) tiene que citar `[n]`, así se puede verificar de dónde sale cada dato.

**¿Cómo lo probaron?**
31 pruebas automáticas (`npx jest tests/rag`) que simulan Ollama y Supabase, más las salidas reales documentadas en `rag_programas.md`.

**¿Por qué tarda 15–35 segundos?**
El PC no tiene tarjeta gráfica dedicada y el modelo corre en el procesador. La búsqueda SQL tarda casi 0 s; el tiempo se va en llama3.2 (extraer filtros y redactar).

---

## 7. Limitaciones (decirlas suma puntos)

- **Modelo pequeño:** llama3.2:3b a veces se salta palabras directas (por eso hay reglas fijas) o pone mal una cita (en una prueba escribió "[2]" al lado del nombre de la institución). Con Claude esto mejora.
- **Velocidad:** 15–35 s por respuesta sin GPU.
- **Datos de prueba:** la demo usa 12 programas. Con los ~14 000 del MEN y filtros muy estrictos, el índice HNSW puede devolver menos de 3 (se arregla con `hnsw.iterative_scan`, que Supabase no deja fijar dentro de la función).
- **Solo consola:** todavía no hay endpoint ni pantalla en la app.
- **No está en la nube:** las migraciones solo están aplicadas en la Supabase local.

---

## 8. Ejercicios para practicar

1. En `config.js`, cambia `umbral` a `0.6` y corre `pnpm rag:demo "quiero ser veterinario"`. ¿Qué pasa con los resultados?
2. Cambia `cantidad` a `5`. ¿El modelo recomienda más programas o sigue eligiendo los que sirven?
3. Compara `pnpm rag:preguntar "carreras de pregrado en Bogotá de menos de 6 millones" --solo-busqueda` con y sin `--sin-filtros`. ¿Qué programas se cuelan sin filtros?
4. Pregunta algo que no tiene programa ("quiero ser piloto"). ¿Inventa? ¿Qué regla del system prompt lo evita?
5. Lee `filtrosSql.test.js` y encuentra la prueba de inyección SQL. Explica por qué pasa.

(Recuerda devolver `config.js` a como estaba: `git checkout backend/src/rag/config.js`.)

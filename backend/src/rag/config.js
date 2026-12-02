// ============================================================
// RAG · Configuración única
// Todo lo que define el RAG de `programas` vive aquí: los modelos de
// embeddings y de texto, cómo se busca y qué filtros SQL puede usar.
// ============================================================

module.exports = {
  // Servidor local de Ollama (sirve bge-m3 y llama3.2:3b)
  ollama: {
    url: process.env.OLLAMA_URL || 'http://127.0.0.1:11434',
  },

  // Paso 1: texto -> vector
  embeddings: {
    modelo: 'bge-m3',
    dimensiones: 1024, // debe coincidir con vector(1024) en la migración
  },

  // Paso 2: búsqueda híbrida en PostgreSQL (función match_programas)
  busqueda: {
    funcion: 'match_programas',
    cantidad: 3, // top 3
    umbral: 0.3, // similitud mínima (0 a 1)
  },

  // Filtros SQL que se combinan con los embeddings en la MISMA consulta.
  // Es una lista blanca: la IA solo elige VALORES; el SQL es fijo y vive
  // en la migración. Así nunca se ejecuta SQL escrito por la IA.
  //   clave        -> nombre del filtro en la pregunta
  //   parametro    -> parámetro de match_programas
  //   columna      -> columna real (solo para mostrar la consulta)
  //   operador     -> '=' (valor de la lista) o '<=' (número)
  filtrosSql: {
    modalidad: { parametro: 'filtro_modalidad', columna: 'p.modalidad', operador: '=' },
    tipo: { parametro: 'filtro_tipo', columna: 'p.tipo', operador: '=' },
    ciudad: { parametro: 'filtro_ciudad', columna: 'i.ciudad', operador: '=' },
    costo_maximo: { parametro: 'costo_maximo', columna: 'p.costo_matricula', operador: '<=' },
  },

  // Función SQL que devuelve los valores reales de cada filtro
  valoresFiltros: { funcion: 'rag_valores_filtros' },

  // Modelo que convierte la pregunta en filtros SQL (salida JSON)
  extractor: {
    modelo: 'llama3.2:3b',
    temperatura: 0,
  },

  // Paso 3: quién redacta la respuesta
  generador: {
    ollama: 'llama3.2:3b', // por defecto, local y gratis
    claude: 'claude-opus-5-5', // si hay ANTHROPIC_API_KEY
    temperatura: 0.2,
    maxPalabras: 120,
  },
};

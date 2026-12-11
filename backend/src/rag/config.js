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

  // Qué se indexa (pnpm rag:indexar). Brota orienta a estudiantes de
  // colegio: los posgrados del SNIES (~6.600 de 14.600) no se indexan, así
  // nunca se recomiendan.
  indexar: {
    excluirTipos: ['Posgrado'],
  },

  // La sincronización con datos.gov.co guarda el área como código. Para el
  // embedding se usa un texto legible (mejor significado). Valores que no
  // estén aquí (p. ej. los datos demo) se usan tal cual.
  areasLegibles: {
    administrativo: 'Administración y gestión',
    negocios: 'Negocios, economía y contaduría',
    tecnologia: 'Tecnología e ingeniería',
    salud: 'Salud',
    juridico: 'Derecho y ciencias jurídicas',
    ambiental: 'Ambiente, agro, veterinaria e ingenierías de la tierra',
    educacion: 'Educación y docencia',
    social: 'Ciencias sociales y psicología',
    ciencias: 'Ciencias básicas',
    diseño: 'Diseño y arquitectura',
    comunicacion: 'Comunicación y periodismo',
    humanidades: 'Humanidades',
    arte: 'Artes',
    deporte: 'Deporte y educación física',
  },

  // Paso 2: búsqueda híbrida en PostgreSQL (función match_programas)
  busqueda: {
    funcion: 'match_programas',
    cantidad: 3, // top 3
    // Un programa se devuelve solo si cumple LAS DOS condiciones.
    // Calibrado con bge-m3 sobre el catálogo REAL (sincronización SNIES,
    // 8.001 programas sin posgrados) con 23 preguntas de carrera:
    //
    // umbral: similitud mínima (0 a 1). La más baja de una pregunta buena
    // fue 0.373 ("quiero construir puentes" -> Tecnólogo en Construcción).
    umbral: 0.35,
    // contraste: cuánto se despega el programa de la mediana de todos los
    // programas para esa pregunta. Buenas: ≥ 0.10 en su mejor programa.
    //
    // Con miles de programas SIEMPRE hay uno parecido ("recomiéndame una
    // película" -> Cine = 0.39/+0.10), así que las preguntas que no son
    // sobre estudiar NO se filtran aquí: las detecta el extractor con
    // `sobre_estudios` (filtrosSql.js). Estos umbrales son la red de
    // seguridad para lo muy lejano.
    contrasteMinimo: 0.08,
  },

  // Filtros SQL que se combinan con los embeddings en la MISMA consulta.
  // Es una lista blanca: la IA solo elige VALORES; el SQL es fijo y vive
  // en la migración. Así nunca se ejecuta SQL escrito por la IA.
  //   clave        -> nombre del filtro en la pregunta
  //   parametro    -> parámetro de match_programas
  //   columna      -> columna real (solo para mostrar la consulta)
  //   operador     -> '=' (valor de la lista) o '<=' (número)
  //   sinonimos    -> otras formas de pedir un valor. Lo que proponga el modelo
  //                   solo se usa si la pregunta dice el valor o un sinónimo:
  //                   así no filtra por algo que el estudiante no pidió.
  //   avisarSiNoExiste -> si la pregunta pide un valor que NO está en la BD
  //                       (p. ej. "en Cali"), se responde que no hay programas
  //                       en vez de ignorar el filtro y recomendar otra ciudad.
  filtrosSql: {
    modalidad: {
      parametro: 'filtro_modalidad',
      columna: 'p.modalidad',
      operador: '=',
      sinonimos: {
        Virtual: ['en linea', 'online', 'desde mi casa', 'desde casa', 'remoto', 'remota', 'por internet'],
        Presencial: ['en persona', 'ir a clases', 'ir a clase'],
        'A distancia': ['distancia'],
      },
    },
    tipo: {
      parametro: 'filtro_tipo',
      columna: 'p.tipo',
      operador: '=',
      // Cubre los valores reales (sincronización SNIES) y los de los datos demo
      sinonimos: {
        Universidad: ['universitario', 'universitaria', 'pregrado', 'carrera profesional', 'profesional'],
        Pregrado: ['universidad', 'universitario', 'universitaria', 'carrera profesional', 'profesional'],
        Técnica: ['tecnico', 'tecnica'],
        Técnico: ['tecnico', 'tecnica'],
        Tecnológica: ['tecnologo', 'tecnologa', 'tecnologico'],
        Tecnológico: ['tecnologo', 'tecnologa', 'tecnologica'],
      },
    },
    ciudad: {
      parametro: 'filtro_ciudad',
      columna: 'i.ciudad',
      operador: '=',
      avisarSiNoExiste: true,
      // Partes del nombre oficial que nadie escribe: "Bogotá D.C." se pide
      // como "Bogotá", "Cartagena de Indias" como "Cartagena".
      sufijosIgnorados: ['d c', 'de indias', 'distrito capital'],
    },
    costo_maximo: {
      parametro: 'costo_maximo',
      columna: 'p.costo_matricula',
      operador: '<=',
      // El costo del modelo solo se usa si la pregunta habla de plata.
      // Si ningún programa tiene costo guardado (los del SNIES no traen
      // costo), se responde eso en vez de devolver una lista vacía.
      palabras: ['gratis', 'gratuito', 'gratuita', 'sin pagar', 'sin costo', 'barato', 'barata',
        'economico', 'economica', 'pesos', 'mil', 'millon', 'millones', 'costo', 'precio', 'pagar'],
    },
  },

  // Función SQL que devuelve los valores reales de cada filtro
  valoresFiltros: { funcion: 'rag_valores_filtros' },

  // Modelo que convierte la pregunta en filtros SQL (salida JSON)
  extractor: {
    modelo: 'llama3.2:3b',
    temperatura: 0,
    // Si la pregunta dice alguna de estas, es sobre estudios aunque el
    // modelo diga que no (llama3.2:3b a veces marca "me gusta la música"
    // como fuera de tema).
    palabrasDeEstudio: ['estudiar', 'estudio', 'carrera', 'programa', 'profesion', 'universidad',
      'tecnico', 'tecnologo', 'quiero ser', 'me gusta', 'me gustan', 'me interesa', 'me interesan',
      'trabajar en', 'trabajar con', 'aprender', 'curso', 'licenciatura', 'ingenieria'],
  },

  // Paso 3: quién redacta la respuesta
  generador: {
    ollama: 'llama3.2:3b', // por defecto, local y gratis
    claude: 'claude-opus-5-5', // si hay ANTHROPIC_API_KEY
    temperatura: 0.2,
    maxPalabras: 120,
    // Si la búsqueda no trae programas, se responde esto sin llamar al
    // modelo: así no puede inventar ni recomendar programas que no sirven.
    // Se le agregan las áreas que sí hay (p. ej. "veterinaria" no está).
    sinResultados: 'Por ahora no tenemos programas de eso guardados en Brota, '
      + 'así que no te puedo recomendar uno.',
    // Si la pregunta no es para elegir qué estudiar ("qué hora es")
    fueraDeTema: 'Soy el orientador de Brota: solo te puedo ayudar a encontrar programas para estudiar. '
      + 'Cuéntame qué te gusta o qué quieres estudiar y te recomiendo opciones.',
  },
};

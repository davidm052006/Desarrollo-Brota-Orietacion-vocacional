// ============================================================
// RAG · Embeddings
// Convierte texto en un vector de 1024 números que representa su
// significado. Textos parecidos ("cuidar enfermos" y "Auxiliar de
// Enfermería") quedan con vectores cercanos.
//
// Usa el modelo bge-m3 servido por Ollama: corre LOCAL, gratis y sin
// API key. Antes de usarlo:
//   ollama pull bge-m3
// ============================================================
const config = require('./config');

const MODELO = config.embeddings.modelo;
const DIMENSIONES = config.embeddings.dimensiones;

function urlOllama() {
  return process.env.OLLAMA_URL || config.ollama.url;
}

/**
 * Llama a la API local de Ollama y explica el error en español si
 * Ollama no está abierto o falta descargar el modelo.
 */
async function llamarOllama(ruta, cuerpo) {
  let respuesta;
  try {
    respuesta = await fetch(`${urlOllama()}${ruta}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
    });
  } catch {
    throw new Error(`No se pudo conectar con Ollama en ${urlOllama()}. ¿Está abierto?`);
  }
  if (!respuesta.ok) {
    const detalle = await respuesta.text();
    if (respuesta.status === 404) {
      throw new Error(`Ollama no tiene el modelo "${cuerpo.model}". Descárgalo con: ollama pull ${cuerpo.model}`);
    }
    throw new Error(`Ollama respondió ${respuesta.status}: ${detalle}`);
  }
  return respuesta.json();
}

/**
 * Convierte una lista de textos en vectores normalizados (longitud 1),
 * así la similitud coseno es simplemente el producto punto.
 * @param {string[]} textos
 * @returns {Promise<number[][]>}
 */
async function generarEmbeddings(textos) {
  const { embeddings } = await llamarOllama('/api/embed', { model: MODELO, input: textos });
  return embeddings;
}

/** Formato que entiende pgvector: '[0.1,0.2,...]' */
function aVectorPg(vector) {
  return `[${vector.join(',')}]`;
}

/** Código de área de la sincronización ("juridico") -> texto legible. */
function areaLegible(area) {
  return config.areasLegibles[area] ?? area;
}

/**
 * Arma el texto que representa a un programa. Es lo que se convierte en
 * vector, así que incluye todo lo que un estudiante podría preguntar.
 */
function textoPrograma(p) {
  const partes = [
    `Programa: ${p.nombre}`,
    p.tipo && `Tipo: ${p.tipo}`,
    p.area_academica && `Área: ${areaLegible(p.area_academica)}`,
    p.modalidad && `Modalidad: ${p.modalidad}`,
    p.duracion && `Duración: ${p.duracion}`,
    p.instituciones?.nombre && `Institución: ${p.instituciones.nombre}`,
    p.instituciones?.ciudad && `Ciudad: ${p.instituciones.ciudad}`,
    p.descripcion && `Descripción: ${p.descripcion}`,
    p.requisitos && `Requisitos: ${p.requisitos}`,
  ];
  return partes.filter(Boolean).join('. ');
}

module.exports = {
  MODELO, DIMENSIONES, generarEmbeddings, aVectorPg, textoPrograma, areaLegible, llamarOllama,
};

// ============================================================
// RAG · Embeddings
// Convierte texto en un vector de 384 números que representa su
// significado. Textos parecidos ("cuidar enfermos" y "Auxiliar de
// Enfermería") quedan con vectores cercanos.
//
// El modelo corre LOCAL (sin API key y gratis). La primera vez se
// descarga (~120 MB) a ~/.cache/brota-rag; después queda en caché.
// La caché va fuera del proyecto porque onnxruntime en Windows no abre
// el modelo desde rutas de OneDrive con espacios.
// ============================================================
const os = require('os');
const path = require('path');

const MODELO = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';
const DIMENSIONES = 384;

let extractorPromesa = null;

/** Carga el modelo una sola vez y lo reutiliza. */
function obtenerExtractor() {
  if (!extractorPromesa) {
    extractorPromesa = (async () => {
      // La librería es ESM: se importa dinámicamente desde CommonJS
      const { pipeline, env } = await import('@huggingface/transformers');
      env.cacheDir = process.env.RAG_CACHE_DIR || path.join(os.homedir(), '.cache', 'brota-rag');
      return pipeline('feature-extraction', MODELO, { dtype: 'q8' });
    })();
  }
  return extractorPromesa;
}

/**
 * Convierte una lista de textos en vectores normalizados (longitud 1),
 * así la similitud coseno es simplemente el producto punto.
 * @param {string[]} textos
 * @returns {Promise<number[][]>}
 */
async function generarEmbeddings(textos) {
  const extractor = await obtenerExtractor();
  const salida = await extractor(textos, { pooling: 'mean', normalize: true });
  return salida.tolist();
}

/** Formato que entiende pgvector: '[0.1,0.2,...]' */
function aVectorPg(vector) {
  return `[${vector.join(',')}]`;
}

/**
 * Arma el texto que representa a un programa. Es lo que se convierte en
 * vector, así que incluye todo lo que un estudiante podría preguntar.
 */
function textoPrograma(p) {
  const partes = [
    `Programa: ${p.nombre}`,
    p.tipo && `Tipo: ${p.tipo}`,
    p.area_academica && `Área: ${p.area_academica}`,
    p.modalidad && `Modalidad: ${p.modalidad}`,
    p.duracion && `Duración: ${p.duracion}`,
    p.instituciones?.nombre && `Institución: ${p.instituciones.nombre}`,
    p.instituciones?.ciudad && `Ciudad: ${p.instituciones.ciudad}`,
    p.descripcion && `Descripción: ${p.descripcion}`,
    p.requisitos && `Requisitos: ${p.requisitos}`,
  ];
  return partes.filter(Boolean).join('. ');
}

module.exports = { MODELO, DIMENSIONES, generarEmbeddings, aVectorPg, textoPrograma };

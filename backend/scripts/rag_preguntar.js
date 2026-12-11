'use strict';
// ============================================================
// RAG · Hacer una pregunta sobre los programas
//
// Uso (desde backend/):
//   pnpm rag:preguntar "algo de tecnología virtual en Medellín"
//   pnpm rag:preguntar "..." --detalle         (además de la respuesta, muestra
//                                               los filtros SQL y los programas)
//   pnpm rag:preguntar "..." --solo-busqueda   (sin redactar: muestra los
//                                               filtros SQL y los programas)
//   pnpm rag:preguntar "..." --sin-filtros     (solo embeddings, sin WHERE)
//
// Necesita Ollama abierto con bge-m3 y llama3.2:3b descargados.
// Si hay ANTHROPIC_API_KEY en backend/.env, redacta Claude en vez de llama.
// ============================================================
require('dotenv').config();
const Anthropic = require('@anthropic-ai/sdk');
const { buscarProgramas, preguntar } = require('../src/rag/ragProgramas');
const { extraerFiltros, describirFiltros } = require('../src/rag/filtrosSql');

function imprimirProgramas(programas) {
  if (programas.length === 0) {
    console.log('  (ningún programa cumple los filtros y el umbral de similitud)');
    return;
  }
  programas.forEach((p, i) => {
    const donde = [p.institucion, p.ciudad].filter(Boolean).join(', ');
    const extra = [p.modalidad, p.tipo].filter(Boolean).join(', ');
    console.log(`  [${i + 1}] ${p.similitud.toFixed(2)} (+${p.contraste.toFixed(2)})  ${p.nombre}${donde ? ` · ${donde}` : ''}${extra ? ` (${extra})` : ''}`);
  });
}

async function main() {
  const args = process.argv.slice(2);
  const soloBusqueda = args.includes('--solo-busqueda');
  const sinFiltros = args.includes('--sin-filtros');
  const detalle = args.includes('--detalle');
  const pregunta = args.filter((a) => !a.startsWith('--')).join(' ').trim();

  if (!pregunta) {
    console.log('Uso: pnpm rag:preguntar "tu pregunta" [--detalle] [--solo-busqueda] [--sin-filtros]');
    process.exit(1);
  }

  console.log(`\nPregunta: ${pregunta}\n`);
  const t0 = Date.now();

  if (soloBusqueda) {
    const filtros = sinFiltros ? {} : await extraerFiltros(pregunta);
    console.log(`Filtros SQL: ${describirFiltros(filtros)}\n`);
    console.log('Programas recuperados (similitud y contraste):');
    imprimirProgramas(await buscarProgramas(pregunta, { filtros }));
    return;
  }

  const { respuesta, programas, filtros, modelo } = await preguntar(pregunta, { sinFiltros });
  // Por defecto, una sola respuesta: los programas ya van dentro de ella.
  // Con --detalle se ve también qué filtros y programas usó la búsqueda.
  if (detalle) {
    console.log(`Filtros SQL: ${describirFiltros(filtros)}\n`);
    console.log('Programas recuperados (similitud y contraste):');
    imprimirProgramas(programas);
    console.log('');
  }
  console.log(`Respuesta (${modelo}, ${((Date.now() - t0) / 1000).toFixed(1)} s):\n${respuesta}\n`);
}

main().catch((err) => {
  if (err instanceof Anthropic.AuthenticationError) {
    console.error('Error: la ANTHROPIC_API_KEY no es válida.');
  } else if (err instanceof Anthropic.RateLimitError) {
    console.error('Error: límite de uso de la API, intenta en un momento.');
  } else if (err instanceof Anthropic.APIError) {
    console.error(`Error de la API (${err.status}):`, err.message);
  } else {
    console.error('Error:', err.message);
  }
  process.exit(1);
});

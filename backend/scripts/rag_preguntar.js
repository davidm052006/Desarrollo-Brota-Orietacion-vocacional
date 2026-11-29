'use strict';
// ============================================================
// RAG · Hacer una pregunta sobre los programas
//
// Uso (desde backend/):
//   pnpm rag:preguntar "quiero estudiar algo de salud en Medellín"
//   pnpm rag:preguntar "..." --solo-busqueda   (sin Claude: solo muestra
//                                               qué programas recupera)
//
// Sin ANTHROPIC_API_KEY en backend/.env hace solo la búsqueda.
// ============================================================
require('dotenv').config();
const Anthropic = require('@anthropic-ai/sdk');
const { buscarProgramas, preguntar } = require('../src/rag/ragProgramas');

function imprimirProgramas(programas) {
  if (programas.length === 0) {
    console.log('  (ningún programa supera el umbral de similitud)');
    return;
  }
  for (const p of programas) {
    const donde = [p.institucion, p.ciudad].filter(Boolean).join(', ');
    console.log(`  ${p.similitud.toFixed(2)}  ${p.nombre}${donde ? ` · ${donde}` : ''}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const soloBusqueda = args.includes('--solo-busqueda') || !process.env.ANTHROPIC_API_KEY;
  const pregunta = args.filter((a) => !a.startsWith('--')).join(' ').trim();

  if (!pregunta) {
    console.log('Uso: pnpm rag:preguntar "tu pregunta" [--solo-busqueda]');
    process.exit(1);
  }

  console.log(`\nPregunta: ${pregunta}\n`);

  if (soloBusqueda) {
    if (!process.env.ANTHROPIC_API_KEY) {
      console.log('(Sin ANTHROPIC_API_KEY: se muestra solo la recuperación)\n');
    }
    console.log('Programas recuperados (similitud):');
    imprimirProgramas(await buscarProgramas(pregunta));
    return;
  }

  const { respuesta, programas } = await preguntar(pregunta);
  console.log('Programas recuperados (similitud):');
  imprimirProgramas(programas);
  console.log(`\nRespuesta:\n${respuesta}\n`);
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

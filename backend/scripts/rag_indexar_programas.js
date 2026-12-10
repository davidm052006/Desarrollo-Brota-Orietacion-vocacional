'use strict';
require('dotenv').config();
const { indexarTodosProgramas } = require('../src/rag/indexadorProgramas');

function main() {
  return indexarTodosProgramas({ recalcularTodo: process.argv.includes('--todo') });
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Error:', err.message);
    process.exit(1);
  });
}

module.exports = { main };
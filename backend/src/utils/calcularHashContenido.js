const { createHash } = require('node:crypto');

function calcularHashContenido(texto) {
  return createHash('sha256')
    .update(texto, 'utf8')
    .digest('hex');
}

module.exports = { calcularHashContenido };
const sleep = require('./sleep');

const ESPERAS_MS = [1000, 2000];

async function reintentar(operacion, esperar = sleep) {
  for (let intento = 1; intento <= 3; intento += 1) {
    try {
      return await operacion();
    } catch (error) {
      if (intento === 3) {
        throw error;
      }

      await esperar(ESPERAS_MS[intento - 1]);
    }
  }
}

module.exports = reintentar;
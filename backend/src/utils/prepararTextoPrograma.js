function prepararTextoPrograma(programa, institucion) {
  const campos = [
    ['Institución', institucion?.nombre],
    ['Programa', programa?.nombre],
    ['Tipo', programa?.tipo],
    ['Área académica', programa?.area_academica],
    ['Duración', programa?.duracion],
    ['Modalidad', programa?.modalidad],
    ['Descripción', programa?.descripcion],
    ['Requisitos', programa?.requisitos],
    ['Costo de matrícula', programa?.costo_matricula],
  ];

  return campos
    .filter(([, valor]) => valor !== null && valor !== undefined && String(valor).trim() !== '')
    .map(([etiqueta, valor]) => `${etiqueta}: ${String(valor).trim()}`)
    .join('\n');
}

module.exports = { prepararTextoPrograma };
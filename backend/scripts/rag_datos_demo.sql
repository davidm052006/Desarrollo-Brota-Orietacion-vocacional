-- ============================================================
-- RAG · Programas de demostración (SOLO para la Supabase LOCAL)
-- El seed trae 2 programas; con 12 la búsqueda se ve mejor en la demo.
-- Datos ficticios. Se pueden cargar varias veces (ON CONFLICT DO NOTHING).
--
--   docker exec -i supabase_db_brota-demo psql -U postgres < backend/scripts/rag_datos_demo.sql
-- ============================================================

INSERT INTO public.programas
  (id, institucion_id, nombre, tipo, area_academica, duracion, modalidad, descripcion, requisitos, costo_matricula, categoria, activo)
VALUES
  ('41000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'Medicina', 'Pregrado', 'Salud', '12 semestres', 'Presencial',
   'Formación de médicos generales para diagnosticar, tratar y prevenir enfermedades en hospitales y centros de salud.', 'Prueba Saber 11 con puntaje alto en ciencias naturales.', 9500000, 'salud', true),
  ('41000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 'Tecnólogo en Gestión Contable y Financiera', 'Tecnológico', 'Economía y administración', '6 semestres', 'Virtual',
   'Contabilidad, impuestos, nómina y finanzas para pequeñas y medianas empresas. Clases en línea.', 'Título de bachiller.', 1200000, 'economia', true),
  ('41000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 'Licenciatura en Música', 'Pregrado', 'Bellas artes', '10 semestres', 'Presencial',
   'Formación de docentes de música: interpretación instrumental, canto, composición y pedagogía musical.', 'Prueba de aptitud musical.', 4800000, 'artes', true),
  ('41000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000002', 'Técnico en Producción Agrícola', 'Técnico', 'Agronomía', '3 semestres', 'Distancia',
   'Manejo de cultivos, suelos, riego y cosechas para trabajar en fincas y proyectos del campo.', 'Noveno grado aprobado.', 0, 'agro', true),
  ('41000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000002', 'Tecnólogo en Análisis y Desarrollo de Software', 'Tecnológico', 'Tecnología', '6 semestres', 'Virtual',
   'Programación de aplicaciones web y móviles, bases de datos y pruebas de software.', 'Título de bachiller.', 0, 'tecnologia', true),
  ('41000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000001', 'Psicología', 'Pregrado', 'Ciencias sociales', '10 semestres', 'Presencial',
   'Estudio del comportamiento humano, salud mental, orientación y acompañamiento a personas y comunidades.', 'Entrevista de admisión.', 6200000, 'sociales', true),
  ('41000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000001', 'Derecho', 'Pregrado', 'Ciencias sociales', '10 semestres', 'Presencial',
   'Formación de abogados en leyes, justicia, contratos y defensa de los derechos de las personas.', 'Prueba Saber 11.', 7000000, 'sociales', true),
  ('41000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000002', 'Técnico en Cocina', 'Técnico', 'Gastronomía', '2 semestres', 'Presencial',
   'Preparación de alimentos, panadería, cocina colombiana e internacional y manejo higiénico de cocinas.', 'Noveno grado aprobado.', 0, 'gastronomia', true),
  ('41000000-0000-4000-8000-000000000009', '30000000-0000-4000-8000-000000000001', 'Diseño Gráfico', 'Pregrado', 'Bellas artes', '8 semestres', 'Presencial',
   'Ilustración, diseño de marcas, publicidad, animación y diseño digital para redes sociales.', 'Portafolio de dibujos.', 5100000, 'artes', true),
  ('41000000-0000-4000-8000-000000000010', '30000000-0000-4000-8000-000000000002', 'Tecnólogo en Gestión Ambiental', 'Tecnológico', 'Ciencias naturales', '6 semestres', 'Presencial',
   'Cuidado del medio ambiente, manejo de residuos, reciclaje y protección de ríos y bosques.', 'Título de bachiller.', 0, 'ambiental', true)
ON CONFLICT (id) DO NOTHING;

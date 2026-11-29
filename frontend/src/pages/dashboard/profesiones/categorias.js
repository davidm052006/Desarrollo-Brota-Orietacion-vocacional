// Categorías (áreas académicas) y modalidades del catálogo de Profesiones.
// ── Categorías ────────────────────────────────────────────────────────────────
export const CATEGORIAS = [
  {
    key: 'todos',
    emoji: '✨',
    label: 'Todos',
    tint: 'var(--primary-soft)',
    color: 'var(--primary-deep)',
  },
  {
    key: 'tecnologia',
    emoji: '💻',
    icono: '/icons/icon-categoria-tecnologia.svg',
    label: 'Tecnología',
    tint: 'var(--primary-soft)',
    color: 'var(--primary-deep)',
  },
  {
    key: 'salud',
    emoji: '🩺',
    icono: '/icons/icon-categoria-salud.svg',
    label: 'Salud',
    tint: 'var(--primary-soft)',
    color: 'var(--primary-deep)',
  },
  {
    key: 'ciencias',
    emoji: '🔬',
    icono: '/icons/icon-categoria-ciencias.svg',
    label: 'Ciencias',
    tint: 'var(--primary-soft)',
    color: 'var(--primary-deep)',
  },
  {
    key: 'diseño',
    emoji: '🎨',
    label: 'Diseño',
    tint: 'var(--accent-soft)',
    color: 'var(--accent)',
  },
  {
    key: 'arte',
    emoji: '🎭',
    icono: '/icons/icon-categoria-arte.svg',
    label: 'Arte',
    tint: 'var(--accent-soft)',
    color: 'var(--accent)',
  },
  {
    key: 'educacion',
    emoji: '🎓',
    label: 'Educación',
    tint: 'var(--primary-soft)',
    color: 'var(--primary-deep)',
  },
  {
    key: 'social',
    emoji: '🤝',
    label: 'Ciencias Sociales',
    tint: 'var(--primary-soft)',
    color: 'var(--primary-deep)',
  },
  {
    key: 'comunicacion',
    emoji: '📡',
    label: 'Comunicación',
    tint: 'var(--accent-soft)',
    color: 'var(--accent)',
  },
  {
    key: 'juridico',
    emoji: '⚖️',
    label: 'Derecho',
    tint: 'var(--accent-soft)',
    color: 'var(--accent)',
  },
  {
    key: 'negocios',
    emoji: '📈',
    icono: '/icons/icon-negocios.svg',
    label: 'Negocios',
    tint: 'var(--accent-soft)',
    color: 'var(--accent)',
  },
  {
    key: 'administrativo',
    emoji: '🏛️',
    label: 'Administración',
    tint: 'var(--accent-soft)',
    color: 'var(--accent)',
  },
  {
    key: 'humanidades',
    emoji: '📖',
    label: 'Humanidades',
    tint: 'var(--accent-soft)',
    color: 'var(--accent)',
  },
  {
    key: 'ambiental',
    emoji: '🌱',
    label: 'Ambiental',
    tint: 'var(--primary-soft)',
    color: 'var(--primary-deep)',
  },
  {
    key: 'deporte',
    emoji: '⚽',
    label: 'Deportes',
    tint: 'var(--primary-soft)',
    color: 'var(--primary-deep)',
  },
];

export const CAT_MAP = Object.fromEntries(
  CATEGORIAS.map((c) => [c.key, c])
);

export const MODALIDADES = ['Presencial', 'A distancia', 'Virtual'];

const MODULES = [
  { key: 'usuarios', label: 'Usuarios' },
  { key: 'oportunidades', label: 'Oportunidades' },
  { key: 'convocatorias', label: 'Convocatorias' },
  { key: 'instituciones', label: 'Instituciones' },
  { key: 'cuestionarios', label: 'Cuestionarios' },
  { key: 'preguntas', label: 'Preguntas' },
  { key: 'preguntas_comunidad', label: 'Preguntas comunidad' },
  { key: 'contactos', label: 'Solicitudes' },
  { key: 'analiticas', label: 'Analíticas' },
  { key: 'configuracion', label: 'Configuración' },
];

export default function ModulesNav({ active, onChange }) {
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {MODULES.map(({ key, label }) => {
        const isActive = active === key;
        return (
          <button
            key={key}
            onClick={() => onChange(key)}
            style={{
              display: 'flex', alignItems: 'center', gap: 7,
              padding: '10px 16px', borderRadius: 11, fontSize: 13,
              fontWeight: isActive ? 700 : 600, cursor: 'pointer',
              border: isActive ? 'none' : '1px solid var(--line)',
              background: isActive ? 'var(--primary)' : 'var(--surface)',
              color: isActive ? 'var(--primary-ink)' : 'var(--ink-soft)',
              fontFamily: 'inherit', whiteSpace: 'nowrap',
              transition: 'background .15s, color .15s',
            }}
          >
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

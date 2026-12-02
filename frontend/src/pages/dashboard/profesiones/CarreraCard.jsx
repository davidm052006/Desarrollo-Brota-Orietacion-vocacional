import { CAT_MAP } from './categorias';

// ── Tarjeta de carrera ────────────────────────────────────────────────────────
// Una tarjeta por carrera, no por institución (observación 2 de la evaluación
// del 25 nov). Al hacer clic se abre ModalOpcionesCarrera con las instituciones.
export default function CarreraCard({ carrera, onAbrir }) {
  const cat = CAT_MAP[carrera.area_academica] ?? CAT_MAP.todos;
  const instituciones = carrera.total_instituciones ?? 0;
  const ciudades = carrera.total_ciudades ?? 0;

  return (
    <button
      type="button"
      onClick={() => onAbrir(carrera)}
      aria-label={`${carrera.nombre}: ver ${instituciones} ${instituciones === 1 ? 'institución' : 'instituciones'}`}
      className="carrera-card"
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--line)',
        borderRadius: 16,
        padding: 16,
        boxShadow: 'var(--shadow)',
        display: 'flex',
        flexDirection: 'column',
        gap: 9,
        cursor: 'pointer',
        textAlign: 'left',
        font: 'inherit',
        color: 'inherit',
        transition: 'box-shadow .15s, transform .15s',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = 'var(--shadow-md)';
        e.currentTarget.style.transform = 'translateY(-2px)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = 'var(--shadow)';
        e.currentTarget.style.transform = '';
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            background: cat.tint,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 17,
            flexShrink: 0,
          }}
        >
          {cat.icono ? <img src={cat.icono} alt="" style={{ width: 20, height: 20 }} /> : cat.emoji}
        </div>

        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: cat.color,
            background: cat.tint,
            padding: '3px 10px',
            borderRadius: 999,
          }}
        >
          {cat.label}
        </span>
      </div>

      <div
        className="font-display"
        style={{
          fontWeight: 700,
          fontSize: 15,
          lineHeight: 1.2,
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}
      >
        {carrera.nombre}
      </div>

      <div style={{ fontSize: 12, color: 'var(--ink-soft)', display: 'flex', alignItems: 'center', gap: 6 }}>
        <img src="/icons/icon-instituciones.svg" alt="" style={{ width: 13, height: 13, flexShrink: 0 }} />
        <span>
          <b style={{ color: 'var(--ink)' }}>
            {instituciones.toLocaleString('es-CO')} {instituciones === 1 ? 'institución' : 'instituciones'}
          </b>
          {ciudades > 0 && ` · ${ciudades} ${ciudades === 1 ? 'ciudad' : 'ciudades'}`}
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 6,
          marginTop: 3,
          paddingTop: 11,
          borderTop: '1px solid var(--line)',
          alignItems: 'center',
        }}
      >
        {(carrera.modalidades ?? []).map((m) => (
          <span
            key={m}
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: 'var(--ink-soft)',
              background: 'var(--surface-2)',
              padding: '2px 8px',
              borderRadius: 999,
            }}
          >
            {m}
          </span>
        ))}
        <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 700, color: 'var(--primary)' }}>
          Ver opciones →
        </span>
      </div>
    </button>
  );
}

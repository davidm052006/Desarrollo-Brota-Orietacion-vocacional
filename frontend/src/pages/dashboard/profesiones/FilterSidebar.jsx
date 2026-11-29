import { CATEGORIAS, MODALIDADES } from './categorias';

// ── Sidebar de filtros ────────────────────────────────────────────────────────
export default function FilterSidebar({
  categoriaActiva,
  onCategoriaChange,
  modalidad,
  onModalidadChange,
  stats,
  onLimpiar,
}) {
  const conteo = (key) => {
    if (key === 'todos') {
      return stats.total;
    }

    const c =
      stats.areas?.find((a) => a.area === key)?.count ?? 0;

    return c >= 1000
      ? `${(c / 1000).toFixed(1)}k`
      : c || '';
  };

  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--line)',
        borderRadius: 20,
        padding: 20,
        boxShadow: 'var(--shadow)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div
          className="font-display"
          style={{
            fontWeight: 800,
            fontSize: 16,
          }}
        >
          Filtros
        </div>

        <button
          onClick={onLimpiar}
          style={{
            fontSize: 12,
            color: 'var(--primary)',
            fontWeight: 700,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Limpiar
        </button>
      </div>

      <div
        style={{
          fontSize: 11,
          fontWeight: 700,
          color: 'var(--ink-soft)',
          textTransform: 'uppercase',
          letterSpacing: '.5px',
          margin: '18px 0 10px',
        }}
      >
        Área de conocimiento
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
        }}
      >
        {CATEGORIAS.map(
          ({ key, emoji, icono, label }) => {
            const active = categoriaActiva === key;

            return (
              <button
                key={key}
                onClick={() => onCategoriaChange(key)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '9px 11px',
                  borderRadius: 10,
                  fontSize: 12.5,
                  fontWeight: active ? 700 : 600,
                  cursor: 'pointer',
                  border: 'none',
                  textAlign: 'left',
                  background: active
                    ? 'var(--primary-soft)'
                    : 'transparent',
                  color: active
                    ? 'var(--primary-deep)'
                    : 'var(--ink-soft)',
                }}
              >
                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 9,
                  }}
                >
                  {icono ? (
                    <img
                      src={icono}
                      alt=""
                      style={{
                        width: 16,
                        height: 16,
                      }}
                    />
                  ) : (
                    emoji
                  )}

                  {label}
                </span>

                <span
                  style={{
                    opacity: 0.65,
                    fontWeight: 600,
                  }}
                >
                  {conteo(key)}
                </span>
              </button>
            );
          }
        )}
      </div>

      <div
        style={{
          fontSize: 11,
          fontWeight: 700,
          color: 'var(--ink-soft)',
          textTransform: 'uppercase',
          letterSpacing: '.5px',
          margin: '18px 0 10px',
        }}
      >
        Modalidad
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 7,
        }}
      >
        {[null, ...MODALIDADES].map((m) => {
          const active = modalidad === m;

          return (
            <button
              key={m ?? 'todas'}
              onClick={() => onModalidadChange(m)}
              style={{
                fontSize: 12,
                fontWeight: active ? 700 : 600,
                padding: '7px 13px',
                borderRadius: 999,
                border: 'none',
                cursor: 'pointer',
                background: active
                  ? 'var(--primary)'
                  : 'var(--surface-2)',
                color: active
                  ? 'var(--primary-ink)'
                  : 'var(--ink-soft)',
              }}
            >
              {m ?? 'Todas'}
            </button>
          );
        })}
      </div>
    </div>
  );
}

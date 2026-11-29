import { CAT_MAP } from './categorias';

// ── Tarjeta de programa ───────────────────────────────────────────────────────
export default function ProgramaCard({
  programa,
  seleccionado,
  onToggleComparar,
  comparaBloqueado,
  onAbrirDetalle,
}) {
  const cat =
    CAT_MAP[programa.area_academica] ?? CAT_MAP.todos;

  const inst = programa.instituciones;

  return (
    <div
      onClick={() => onAbrirDetalle(programa)}
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--line)',
        borderRadius: 16,
        padding: 16,
        boxShadow: 'var(--shadow)',
        display: 'flex',
        flexDirection: 'column',
        gap: 9,
        position: 'relative',
        cursor: 'pointer',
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
      {/* Row: icon + badge + checkbox comparar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 9,
        }}
      >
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
          {cat.icono ? (
            <img
              src={cat.icono}
              alt=""
              style={{
                width: 20,
                height: 20,
              }}
            />
          ) : (
            cat.emoji
          )}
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

        {/* Checkbox comparar */}
        <label
          onClick={(e) => e.stopPropagation()}
          style={{
            marginLeft: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 11,
            fontWeight: 600,
            color: 'var(--ink-soft)',
            cursor: comparaBloqueado
              ? 'not-allowed'
              : 'pointer',
            opacity: comparaBloqueado ? 0.45 : 1,
          }}
        >
          <input
            type="checkbox"
            checked={seleccionado}
            disabled={comparaBloqueado}
            onChange={() => onToggleComparar(programa)}
            style={{
              cursor: comparaBloqueado
                ? 'not-allowed'
                : 'pointer',
            }}
          />

          Comparar
        </label>
      </div>

      {/* Título */}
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
        {programa.nombre}
      </div>

      {/* Institución */}
      {inst && (
        <div
          style={{
            fontSize: 12,
            color: 'var(--ink-soft)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <img
            src="/icons/icon-instituciones.svg"
            alt=""
            style={{
              width: 13,
              height: 13,
              flexShrink: 0,
            }}
          />

          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {inst.nombre}
          </span>
        </div>
      )}

      {/* Chips */}
      <div
        style={{
          display: 'flex',
          gap: 8,
          marginTop: 3,
          paddingTop: 11,
          borderTop: '1px solid var(--line)',
        }}
      >
        {programa.modalidad && (
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: 'var(--ink-soft)',
            }}
          >
            📍 {programa.modalidad}
          </span>
        )}

        {programa.duracion && (
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: 'var(--ink-soft)',
            }}
          >
            ⏱ {programa.duracion}
          </span>
        )}
      </div>
    </div>
  );
}

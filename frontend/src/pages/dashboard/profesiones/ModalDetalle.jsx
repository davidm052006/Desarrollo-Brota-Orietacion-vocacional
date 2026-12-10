import { CAT_MAP } from './categorias';

// ── Dato del modal detalle ────────────────────────────────────────────────────
function DetalleDato({ etiqueta, valor }) {
  return (
    <div
      style={{
        background: 'var(--surface-2)',
        borderRadius: 12,
        padding: '12px 14px',
      }}
    >
      <div
        style={{
          fontSize: 10,
          fontWeight: 700,
          color: 'var(--ink-soft)',
          marginBottom: 5,
        }}
      >
        {etiqueta}
      </div>

      <div
        style={{
          fontSize: 13,
          fontWeight: 600,
          color: 'var(--ink)',
        }}
      >
        {valor || 'No disponible'}
      </div>
    </div>
  );
}

// ── Modal detalle de programa ─────────────────────────────────────────────────
export default function ModalDetalle({
  programa,
  onCerrar,
}) {
  if (!programa) return null;

  const cat =
    CAT_MAP[programa.area_academica] ??
    CAT_MAP.todos;

  const inst = programa.instituciones;

  const costo = programa.costo_matricula
    ? programa.costo_matricula.toLocaleString(
        'es-CO',
        {
          style: 'currency',
          currency: 'COP',
          maximumFractionDigits: 0,
        }
      )
    : 'No disponible';

  return (
    <div
      onClick={onCerrar}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 110,
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--surface)',
          borderRadius: 20,
          width: '100%',
          maxWidth: 700,
          maxHeight: '85vh',
          overflowY: 'auto',
          boxShadow: '0 20px 60px rgba(0,0,0,.25)',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '22px 24px',
            borderBottom:
              '1px solid var(--line)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 16,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 12,
                background: cat.tint,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 21,
                flexShrink: 0,
              }}
            >
              {cat.icono ? (
                <img
                  src={cat.icono}
                  alt=""
                  style={{
                    width: 25,
                    height: 25,
                  }}
                />
              ) : (
                cat.emoji
              )}
            </div>

            <div>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: cat.color,
                  background: cat.tint,
                  padding: '4px 10px',
                  borderRadius: 999,
                  display: 'inline-block',
                  marginBottom: 6,
                }}
              >
                {cat.label}
              </div>

              <h2
                className="font-display"
                style={{
                  margin: 0,
                  fontSize: 20,
                  fontWeight: 800,
                  lineHeight: 1.25,
                }}
              >
                {programa.nombre}
              </h2>
            </div>
          </div>

          <button
            onClick={onCerrar}
            style={{
              background: 'var(--surface-2)',
              border: 'none',
              borderRadius: 10,
              width: 34,
              height: 34,
              cursor: 'pointer',
              fontSize: 22,
              color: 'var(--ink-soft)',
              flexShrink: 0,
            }}
            aria-label="Cerrar"
          >
            ×
          </button>
        </div>

        {/* Contenido */}
        <div
          style={{
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
          }}
        >
          {/* Institución */}
          {inst && (
            <div
              style={{
                background: 'var(--surface-2)',
                borderRadius: 14,
                padding: 16,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: 'var(--ink-soft)',
                  textTransform: 'uppercase',
                  marginBottom: 7,
                }}
              >
                Institución
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 14,
                  fontWeight: 700,
                }}
              >
                <img
                  src="/icons/icon-instituciones.svg"
                  alt=""
                  style={{
                    width: 18,
                    height: 18,
                  }}
                />

                {inst.nombre}
              </div>

              {inst.ciudad && (
                <div
                  style={{
                    marginTop: 6,
                    fontSize: 12,
                    color: 'var(--ink-soft)',
                  }}
                >
                  📍 {inst.ciudad}
                </div>
              )}

              {inst.tipo && (
                <div
                  style={{
                    marginTop: 4,
                    fontSize: 12,
                    color: 'var(--ink-soft)',
                  }}
                >
                  🏛️ {inst.tipo}
                </div>
              )}

              {inst.telefono && (
                <div
                  style={{
                    marginTop: 4,
                    fontSize: 12,
                    color: 'var(--ink-soft)',
                  }}
                >
                  📞{' '}
                  <a
                    href={`tel:${inst.telefono}`}
                    style={{ color: 'inherit' }}
                  >
                    {inst.telefono}
                  </a>
                </div>
              )}

              {inst.email && (
                <div
                  style={{
                    marginTop: 4,
                    fontSize: 12,
                    color: 'var(--ink-soft)',
                  }}
                >
                  ✉️{' '}
                  <a
                    href={`mailto:${inst.email}`}
                    style={{ color: 'inherit' }}
                  >
                    {inst.email}
                  </a>
                </div>
              )}

              {inst.sitio_web && (
                <div
                  style={{
                    marginTop: 4,
                    fontSize: 12,
                    color: 'var(--ink-soft)',
                  }}
                >
                  🌐{' '}
                  <a
                    href={inst.sitio_web}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: 'inherit' }}
                  >
                    {inst.sitio_web}
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Información del programa */}
          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: 'var(--ink-soft)',
                textTransform: 'uppercase',
                letterSpacing: '.5px',
                marginBottom: 10,
              }}
            >
              Información del programa
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  '1fr 1fr',
                gap: 10,
              }}
            >
              <DetalleDato
                etiqueta="Área académica"
                valor={
                  programa.area_academica
                }
              />

              <DetalleDato
                etiqueta="Tipo de programa"
                valor={programa.tipo}
              />

              <DetalleDato
                etiqueta="Modalidad"
                valor={programa.modalidad}
              />

              <DetalleDato
                etiqueta="Duración"
                valor={programa.duracion}
              />

              <DetalleDato
                etiqueta="Costo de matrícula"
                valor={costo}
              />
            </div>
          </div>

          {/* Información adicional */}
          {(programa.descripcion ||
            programa.snies ||
            programa.codigo_snies) && (
            <div
              style={{
                borderTop:
                  '1px solid var(--line)',
                paddingTop: 18,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: 'var(--ink-soft)',
                  textTransform:
                    'uppercase',
                  letterSpacing: '.5px',
                  marginBottom: 10,
                }}
              >
                Información adicional
              </div>

              {programa.descripcion && (
                <p
                  style={{
                    margin: '0 0 10px',
                    fontSize: 13,
                    lineHeight: 1.6,
                    color: 'var(--ink-soft)',
                  }}
                >
                  {programa.descripcion}
                </p>
              )}

              {(programa.snies ||
                programa.codigo_snies) && (
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--ink-soft)',
                  }}
                >
                  <strong>SNIES:</strong>{' '}
                  {programa.snies ??
                    programa.codigo_snies}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '16px 24px',
            borderTop:
              '1px solid var(--line)',
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <button
            onClick={onCerrar}
            style={{
              padding: '10px 20px',
              borderRadius: 12,
              border: 'none',
              background: 'var(--primary)',
              color: 'var(--primary-ink)',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

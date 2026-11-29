// ── Modal comparador ──────────────────────────────────────────────────────────
export default function ModalComparador({
  programas,
  onCerrar,
  onQuitar,
}) {
  const FILAS = [
    {
      label: 'Institución',
      render: (p) =>
        p.instituciones?.nombre ?? '—',
    },
    {
      label: 'Ciudad',
      render: (p) =>
        p.instituciones?.ciudad ?? '—',
    },
    {
      label: 'Tipo institución',
      render: (p) =>
        p.instituciones?.tipo ?? '—',
    },
    {
      label: 'Área académica',
      render: (p) =>
        p.area_academica ?? '—',
    },
    {
      label: 'Tipo de programa',
      render: (p) =>
        p.tipo ?? '—',
    },
    {
      label: 'Modalidad',
      render: (p) =>
        p.modalidad ?? '—',
    },
    {
      label: 'Duración',
      render: (p) =>
        p.duracion ?? '—',
    },
    {
      label: 'Costo matrícula',
      render: (p) =>
        p.costo_matricula
          ? p.costo_matricula.toLocaleString(
              'es-CO',
              {
                style: 'currency',
                currency: 'COP',
                maximumFractionDigits: 0,
              }
            )
          : 'No disponible',
    },
  ];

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
        zIndex: 100,
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--surface)',
          borderRadius: 20,
          padding: 24,
          maxWidth: 900,
          width: '100%',
          maxHeight: '85vh',
          overflow: 'auto',
          boxShadow: '0 20px 60px rgba(0,0,0,.25)',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 18,
          }}
        >
          <div
            className="font-display"
            style={{
              fontWeight: 800,
              fontSize: 19,
            }}
          >
            Comparar programas
          </div>

          <button
            onClick={onCerrar}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: 24,
              lineHeight: 1,
              color: 'var(--ink-soft)',
            }}
          >
            ×
          </button>
        </div>

        {/* Tabla comparativa */}
        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
            }}
          >
            <thead>
              <tr>
                <th
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    fontSize: 11,
                    color: 'var(--ink-soft)',
                    width: 150,
                  }}
                />

                {programas.map((p) => (
                  <th
                    key={p.id}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      minWidth: 200,
                      borderBottom:
                        '2px solid var(--line)',
                      verticalAlign: 'top',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent:
                          'space-between',
                        alignItems: 'flex-start',
                        gap: 8,
                      }}
                    >
                      <div
                        className="font-display"
                        style={{
                          fontWeight: 700,
                          fontSize: 13.5,
                          lineHeight: 1.3,
                        }}
                      >
                        {p.nombre}
                      </div>

                      <button
                        onClick={() =>
                          onQuitar(p.id)
                        }
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: 16,
                          color: 'var(--ink-soft)',
                          flexShrink: 0,
                          lineHeight: 1,
                        }}
                        aria-label={`Quitar ${p.nombre}`}
                      >
                        ×
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {FILAS.map((fila) => (
                <tr key={fila.label}>
                  <td
                    style={{
                      padding: '10px 12px',
                      fontSize: 12,
                      fontWeight: 700,
                      color: 'var(--ink-soft)',
                      borderBottom:
                        '1px solid var(--line)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {fila.label}
                  </td>

                  {programas.map((p) => (
                    <td
                      key={p.id}
                      style={{
                        padding: '10px 12px',
                        fontSize: 13,
                        color: 'var(--ink)',
                        borderBottom:
                          '1px solid var(--line)',
                      }}
                    >
                      {fila.render(p)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

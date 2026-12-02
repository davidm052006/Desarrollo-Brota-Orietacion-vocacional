import { useState, useEffect, useCallback, useRef } from 'react';
import DashboardLayout from '../../components/Layout/DashboardLayout';
import {
  obtenerCarreras,
  obtenerEstadisticas,
} from '../../services/programasService';
import { CAT_MAP } from './profesiones/categorias';
import SkeletonCard from './profesiones/SkeletonCard';
import CarreraCard from './profesiones/CarreraCard';
import ModalOpcionesCarrera from './profesiones/ModalOpcionesCarrera';
import FilterSidebar from './profesiones/FilterSidebar';
import ModalComparador from './profesiones/ModalComparador';
import ModalDetalle from './profesiones/ModalDetalle';

// Los componentes de esta página (tarjeta, filtros, modales) están en ./profesiones/.
//
// Observación 2 de la evaluación (25 nov): se lista una tarjeta por carrera
// ("Derecho · 48 instituciones"), no una por cada pareja carrera–institución.
// Al abrir una carrera se ven sus instituciones (ModalOpcionesCarrera), y desde
// ahí el detalle y el comparador de siempre.

// En la barra de comparación todos pueden ser la misma carrera, así que se
// muestra también la institución: "Derecho · Universidad de Córdoba".
const etiquetaComparacion = (p) =>
  p.instituciones?.nombre ? `${p.nombre} · ${p.instituciones.nombre}` : p.nombre;

// ── Componente principal ──────────────────────────────────────────────────────
export default function Profesiones() {
  const [categoriaActiva, setCategoriaActiva] =
    useState('todos');

  const [busqueda, setBusqueda] =
    useState('');

  const [modalidad, setModalidad] =
    useState(null);

  const [carreras, setCarreras] =
    useState([]);

  const [stats, setStats] = useState({
    total: 0,
    areas: [],
  });

  const [cargando, setCargando] =
    useState(true);

  const [cargandoMas, setCargandoMas] =
    useState(false);

  const [total, setTotal] =
    useState(0);

  const [totalPages, setTotalPages] =
    useState(1);

  const [paginaActual, setPaginaActual] =
    useState(1);

  const debounceRef = useRef(null);

  // ── RF5: Comparador ────────────────────────────────────────────────────────
  const [seleccionados, setSeleccionados] =
    useState([]);

  const [mostrarComparador, setMostrarComparador] =
    useState(false);

  // ── Carrera abierta (instituciones que la ofrecen) ─────────────────────────
  const [carreraAbierta, setCarreraAbierta] =
    useState(null);

  // ── RF4: Detalle del programa ───────────────────────────────────────────────
  const [programaDetalle, setProgramaDetalle] =
    useState(null);

  // ── Comparar programa ──────────────────────────────────────────────────────
  const toggleComparar = (programa) => {
    setSeleccionados((prev) => {
      const yaEsta = prev.some(
        (p) => p.id === programa.id
      );

      if (yaEsta) {
        return prev.filter(
          (p) => p.id !== programa.id
        );
      }

      if (prev.length >= 3) {
        return prev;
      }

      return [...prev, programa];
    });
  };

  const quitarSeleccionado = (id) => {
    setSeleccionados((prev) =>
      prev.filter((p) => p.id !== id)
    );
  };

  const limpiarSeleccionados = () =>
    setSeleccionados([]);

  // ── Estadísticas ───────────────────────────────────────────────────────────
  useEffect(() => {
    obtenerEstadisticas().then((res) => {
      if (res.success) {
        setStats(res);
      }
    });
  }, []);

  // ── Cargar carreras ─────────────────────────────────────────────────────────
  const cargarCarreras = useCallback(
    async (
      area,
      search,
      page,
      append = false
    ) => {
      if (!append) {
        setCargando(true);
      } else {
        setCargandoMas(true);
      }

      const res = await obtenerCarreras({
        area,
        search,
        page,
        limit: 24,
      });

      if (res.success) {
        setCarreras((prev) =>
          append
            ? [...prev, ...res.data]
            : res.data
        );

        setTotal(res.total);
        setTotalPages(res.totalPages);
      }

      setCargando(false);
      setCargandoMas(false);
    },
    []
  );

  // ── Efecto búsqueda / categoría ────────────────────────────────────────────
  useEffect(() => {
    clearTimeout(debounceRef.current);

    const delay = busqueda ? 350 : 0;

    debounceRef.current = setTimeout(() => {
      cargarCarreras(
        categoriaActiva,
        busqueda,
        1,
        false
      );
    }, delay);

    return () =>
      clearTimeout(debounceRef.current);
  }, [
    categoriaActiva,
    busqueda,
    cargarCarreras,
  ]);

  // ── Cargar más ──────────────────────────────────────────────────────────────
  const handleCargarMas = () => {
    const next = paginaActual + 1;

    setPaginaActual(next);

    cargarCarreras(
      categoriaActiva,
      busqueda,
      next,
      true
    );
  };

  // ── Limpiar filtros ─────────────────────────────────────────────────────────
  const handleLimpiar = () => {
    setPaginaActual(1);
    setBusqueda('');
    setCategoriaActiva('todos');
    setModalidad(null);
  };

  const handleBusquedaChange = (value) => {
    setPaginaActual(1);
    setBusqueda(value);
  };

  const handleCategoriaChange = (key) => {
    setPaginaActual(1);
    setBusqueda('');
    setCategoriaActiva(key);
  };

  const catActual =
    CAT_MAP[categoriaActiva];

  // ── Filtro modalidad: carreras que se ofrecen en esa modalidad ─────────────
  const carrerasFiltradas = modalidad
    ? carreras.filter((c) =>
        (c.modalidades ?? []).includes(modalidad)
      )
    : carreras;

  return (
    <DashboardLayout>
      <div
        style={{
          padding: '24px 28px',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        {/* ── Hero banner ────────────────────────────────────────────────────── */}
        <div
          style={{
            background:
              'linear-gradient(120deg, var(--primary-deep), var(--primary))',
            borderRadius: 22,
            padding: '24px 28px',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent:
              'space-between',
            gap: 24,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              flex: 1,
              zIndex: 1,
            }}
          >
            <div
              className="font-display"
              style={{
                fontWeight: 800,
                fontSize: 25,
              }}
            >
              Explora tu futuro profesional
            </div>

            <div
              style={{
                fontSize: 13.5,
                opacity: 0.92,
                marginTop: 4,
              }}
            >
              Programas registrados en el SNIES ·
              🇨🇴 Todo el país
            </div>

            {/* Search */}
            <div
              style={{
                background: 'var(--surface)',
                borderRadius: 14,
                padding: '13px 18px',
                marginTop: 16,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                maxWidth: 560,
                boxShadow:
                  '0 8px 20px rgba(0,0,0,.15)',
              }}
            >
              <span
                style={{
                  fontSize: 17,
                }}
              >
                🔍
              </span>

              <input
                type="text"
                value={busqueda}
                onChange={(e) =>
                  handleBusquedaChange(e.target.value)
                }
                placeholder="Buscar carrera…"
                style={{
                  flex: 1,
                  border: 'none',
                  outline: 'none',
                  fontSize: 14,
                  color: 'var(--ink)',
                  background:
                    'transparent',
                  fontFamily: 'inherit',
                }}
              />

              {busqueda && (
                <button
                  onClick={() =>
                    handleBusquedaChange('')
                  }
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: 18,
                    color: '#8A8B82',
                    lineHeight: 1,
                  }}
                >
                  ×
                </button>
              )}
            </div>
          </div>

          {/* Counter */}
          {stats.total > 0 && (
            <div
              style={{
                textAlign: 'center',
                zIndex: 1,
                flexShrink: 0,
              }}
            >
              <div
                className="font-display"
                style={{
                  fontWeight: 800,
                  fontSize: 40,
                  lineHeight: 1,
                }}
              >
                {stats.total.toLocaleString(
                  'es-CO'
                )}
              </div>

              <div
                style={{
                  fontSize: 12,
                  opacity: 0.92,
                }}
              >
                programas disponibles
              </div>
            </div>
          )}

          {/* Decoración */}
          <svg
            width="160"
            height="160"
            viewBox="0 0 32 32"
            fill="none"
            style={{
              position: 'absolute',
              right: 180,
              bottom: -40,
              opacity: 0.12,
            }}
          >
            <path
              d="M16 31 V13"
              stroke="#fff"
              strokeWidth="2.6"
            />

            <path
              d="M16 17 C16 9 8 6 3 6.5 C3 15 9 18 16 18 Z"
              fill="#fff"
            />

            <path
              d="M16 15 C16 7 24 4 29 5 C28 14 23 17 16 17 Z"
              fill="#fff"
            />
          </svg>
        </div>

        {/* ── Grid resultados + sidebar ──────────────────────────────────────── */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              '1fr 280px',
            gap: 20,
          }}
        >
          {/* Resultados */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 13,
            }}
          >
            {/* Sub-header */}
            {!cargando && (
              <div
                style={{
                  fontSize: 13,
                  color: 'var(--ink-soft)',
                }}
              >
                <b
                  style={{
                    color: 'var(--ink)',
                  }}
                >
                  {total.toLocaleString(
                    'es-CO'
                  )}{' '}
                  {total === 1 ? 'carrera' : 'carreras'}
                </b>{' '}
                en{' '}
                {catActual?.label ??
                  'todas las áreas'}
                {busqueda
                  ? ` · "${busqueda}"`
                  : ''}
              </div>
            )}

            {/* Grid cards */}
            {cargando ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    '1fr 1fr',
                  gap: 14,
                }}
              >
                {Array.from({
                  length: 8,
                }).map((_, i) => (
                  <SkeletonCard
                    key={i}
                  />
                ))}
              </div>
            ) : carrerasFiltradas.length ===
              0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '60px 0',
                  color:
                    'var(--ink-soft)',
                }}
              >
                <div
                  style={{
                    fontSize: 40,
                    marginBottom: 12,
                  }}
                >
                  🔍
                </div>

                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 600,
                  }}
                >
                  No hay carreras que
                  coincidan.
                </div>

                <button
                  onClick={
                    handleLimpiar
                  }
                  style={{
                    marginTop: 12,
                    fontSize: 13,
                    color:
                      'var(--primary)',
                    fontWeight: 700,
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  Limpiar filtros
                </button>
              </div>
            ) : (
              <>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns:
                      '1fr 1fr',
                    gap: 14,
                    alignContent:
                      'start',
                  }}
                >
                  {carrerasFiltradas.map(
                    (c) => (
                      <CarreraCard
                        key={c.clave}
                        carrera={c}
                        onAbrir={
                          setCarreraAbierta
                        }
                      />
                    )
                  )}
                </div>

                {/* Cargar más */}
                {paginaActual <
                  totalPages && (
                  <div
                    style={{
                      marginTop: 12,
                      display: 'flex',
                      flexDirection:
                        'column',
                      alignItems:
                        'center',
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 12,
                        color:
                          'var(--ink-soft)',
                      }}
                    >
                      Mostrando{' '}
                      {carreras.length.toLocaleString(
                        'es-CO'
                      )}{' '}
                      de{' '}
                      {total.toLocaleString(
                        'es-CO'
                      )}
                    </div>

                    <button
                      onClick={
                        handleCargarMas
                      }
                      disabled={
                        cargandoMas
                      }
                      style={{
                        padding:
                          '11px 24px',
                        fontSize: 13,
                        fontWeight: 700,
                        borderRadius: 13,
                        border:
                          '1px solid var(--line)',
                        background:
                          'var(--surface)',
                        color:
                          'var(--ink)',
                        cursor:
                          cargandoMas
                            ? 'not-allowed'
                            : 'pointer',
                        opacity:
                          cargandoMas
                            ? 0.6
                            : 1,
                      }}
                    >
                      {cargandoMas
                        ? 'Cargando…'
                        : 'Cargar más carreras ↓'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Sidebar */}
          <FilterSidebar
            categoriaActiva={
              categoriaActiva
            }
            onCategoriaChange={(key) => {
              handleCategoriaChange(key);
            }}
            modalidad={modalidad}
            onModalidadChange={
              setModalidad
            }
            stats={stats}
            onLimpiar={
              handleLimpiar
            }
          />
        </div>

        {/* ── Footer informativo ────────────────────────────────────────────── */}
        <div
          style={{
            background:
              'var(--primary-soft)',
            border:
              '1px solid var(--line)',
            borderRadius: 18,
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span
            style={{
              fontSize: 22,
              flexShrink: 0,
            }}
          >
            🇨🇴
          </span>

          <div>
            <div
              style={{
                fontSize: 13,
                fontWeight: 700,
                color:
                  'var(--primary-deep)',
              }}
            >
              Datos oficiales del
              Ministerio de Educación
              Nacional
            </div>

            <div
              style={{
                fontSize: 12,
                color:
                  'var(--ink-soft)',
                marginTop: 2,
              }}
            >
              Programas activos del SNIES ·
              fuente: datos.gov.co ·
              licencia CC-BY-SA 4.0
            </div>
          </div>
        </div>
      </div>

      {/* ── RF5: Barra flotante de comparación ──────────────────────────────── */}
      {seleccionados.length > 0 && (
        <div
          style={{
            position: 'fixed',
            bottom: 20,
            left: '50%',
            transform:
              'translateX(-50%)',
            background:
              'var(--surface)',
            border:
              '1px solid var(--line)',
            borderRadius: 18,
            boxShadow:
              '0 12px 32px rgba(0,0,0,.18)',
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            zIndex: 50,
            maxWidth: '90vw',
          }}
        >
          {/* Chips */}
          <div
            style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              maxWidth: 420,
            }}
          >
            {seleccionados.map((p) => (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  alignItems:
                    'center',
                  gap: 6,
                  background:
                    'var(--primary-soft)',
                  color:
                    'var(--primary-deep)',
                  borderRadius: 999,
                  padding:
                    '5px 6px 5px 12px',
                  fontSize: 12,
                  fontWeight: 600,
                  maxWidth: 240,
                }}
              >
                <span
                  style={{
                    overflow:
                      'hidden',
                    textOverflow:
                      'ellipsis',
                    whiteSpace:
                      'nowrap',
                  }}
                >
                  {etiquetaComparacion(p)}
                </span>

                <button
                  onClick={() =>
                    quitarSeleccionado(
                      p.id
                    )
                  }
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: 15,
                    lineHeight: 1,
                    color:
                      'var(--primary-deep)',
                    padding: 0,
                    display: 'flex',
                  }}
                  aria-label={`Quitar ${etiquetaComparacion(p)} de la comparación`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <div
            style={{
              width: 1,
              height: 28,
              background:
                'var(--line)',
              flexShrink: 0,
            }}
          />

          {/* Acciones */}
          <div
            style={{
              display: 'flex',
              alignItems:
                'center',
              gap: 10,
              flexShrink: 0,
            }}
          >
            <span
              style={{
                fontSize: 12,
                color:
                  'var(--ink-soft)',
                fontWeight: 600,
              }}
            >
              {seleccionados.length}/3
            </span>

            <button
              onClick={
                limpiarSeleccionados
              }
              style={{
                fontSize: 12,
                fontWeight: 700,
                color:
                  'var(--ink-soft)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Limpiar
            </button>

            <button
              onClick={() =>
                setMostrarComparador(
                  true
                )
              }
              disabled={
                seleccionados.length <
                2
              }
              style={{
                padding:
                  '10px 20px',
                fontSize: 13,
                fontWeight: 700,
                borderRadius: 12,
                border: 'none',
                background:
                  seleccionados.length <
                  2
                    ? 'var(--surface-2)'
                    : 'var(--primary)',
                color:
                  seleccionados.length <
                  2
                    ? 'var(--ink-soft)'
                    : 'var(--primary-ink)',
                cursor:
                  seleccionados.length <
                  2
                    ? 'not-allowed'
                    : 'pointer',
              }}
            >
              Comparar (
              {seleccionados.length})
            </button>
          </div>
        </div>
      )}

      {/* ── Instituciones de la carrera abierta ─────────────────────────────── */}
      {carreraAbierta && (
        <ModalOpcionesCarrera
          carrera={carreraAbierta}
          onCerrar={() =>
            setCarreraAbierta(null)
          }
          onVerDetalle={
            setProgramaDetalle
          }
          onToggleComparar={
            toggleComparar
          }
          seleccionados={
            seleccionados
          }
        />
      )}

      {/* ── RF5: Modal comparador ────────────────────────────────────────────── */}
      {mostrarComparador && (
        <ModalComparador
          programas={
            seleccionados
          }
          onCerrar={() =>
            setMostrarComparador(
              false
            )
          }
          onQuitar={(id) => {
            quitarSeleccionado(
              id
            );

            if (
              seleccionados.length -
                1 <
              2
            ) {
              setMostrarComparador(
                false
              );
            }
          }}
        />
      )}

      {/* ── RF4: Modal detalle de programa ──────────────────────────────────── */}
      {programaDetalle && (
        <ModalDetalle
          programa={
            programaDetalle
          }
          onCerrar={() =>
            setProgramaDetalle(
              null
            )
          }
        />
      )}
    </DashboardLayout>
  );
}
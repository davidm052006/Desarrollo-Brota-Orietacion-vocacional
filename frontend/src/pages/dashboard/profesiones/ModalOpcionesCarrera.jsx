import { useEffect, useMemo, useState } from 'react';
import { obtenerOpcionesCarrera } from '../../../services/programasService';
import { normalizarNombreCarrera } from '../../../utils/nombreCarrera';
import { CAT_MAP } from './categorias';

const selectStyle = {
  padding: '8px 10px',
  fontSize: 12.5,
  borderRadius: 10,
  border: '1px solid var(--line)',
  background: 'var(--surface)',
  color: 'var(--ink)',
  fontFamily: 'inherit',
};

// ── Instituciones que ofrecen una carrera ─────────────────────────────────────
// Se abre desde CarreraCard (Profesiones) y desde el detalle de una
// recomendación (TestResult). Trae todas las opciones una vez y filtra por
// ciudad y modalidad en el navegador: una carrera tiene a lo sumo unas
// decenas de instituciones.
//
// Props:
//   carrera          { clave?, nombre, area_academica? }
//   onCerrar         () => void
//   onVerDetalle     (programa) => void            opcional
//   onToggleComparar (programa) => void            opcional: sin él no hay "Comparar"
//   seleccionados    [{ id }]                      programas marcados para comparar
export default function ModalOpcionesCarrera({
  carrera,
  onCerrar,
  onVerDetalle,
  onToggleComparar,
  seleccionados = [],
}) {
  const clave = carrera.clave ?? normalizarNombreCarrera(carrera.nombre);
  const [opciones, setOpciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [ciudad, setCiudad] = useState('');
  const [modalidad, setModalidad] = useState('');

  useEffect(() => {
    // El panel se monta de nuevo para cada carrera, así que `cargando` ya
    // empieza en true y no hace falta reiniciarlo aquí.
    let cancelado = false;
    obtenerOpcionesCarrera(clave).then((res) => {
      if (cancelado) return;
      if (res.success) setOpciones(res.data ?? []);
      else setError(res.error || 'No se pudieron cargar las instituciones');
      setCargando(false);
    });
    return () => { cancelado = true; };
  }, [clave]);

  const ciudades = useMemo(
    () => [...new Set(opciones.map((o) => o.instituciones?.ciudad).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')),
    [opciones],
  );
  const modalidades = useMemo(
    () => [...new Set(opciones.map((o) => o.modalidad).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')),
    [opciones],
  );

  const filtradas = opciones.filter((o) =>
    (!ciudad || o.instituciones?.ciudad === ciudad) && (!modalidad || o.modalidad === modalidad));

  const cat = CAT_MAP[carrera.area_academica ?? opciones[0]?.area_academica] ?? CAT_MAP.todos;
  const comparaLleno = seleccionados.length >= 3;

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
        zIndex: 105,
        padding: 20,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="opciones-carrera-titulo"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--surface)',
          borderRadius: 20,
          width: '100%',
          maxWidth: 720,
          maxHeight: '85vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 60px rgba(0,0,0,.25)',
        }}
      >
        {/* Encabezado */}
        <div style={{ padding: '20px 24px 14px', borderBottom: '1px solid var(--line)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
            <div>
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
              <h2
                id="opciones-carrera-titulo"
                className="font-display"
                style={{ fontWeight: 800, fontSize: 20, margin: '8px 0 2px' }}
              >
                {carrera.nombre}
              </h2>
              <div style={{ fontSize: 12.5, color: 'var(--ink-soft)' }}>
                {cargando
                  ? 'Buscando instituciones…'
                  : `${filtradas.length} de ${opciones.length} ${opciones.length === 1 ? 'opción' : 'opciones'}`}
              </div>
            </div>
            <button
              onClick={onCerrar}
              aria-label="Cerrar"
              style={{
                background: 'var(--surface-2)',
                border: 'none',
                borderRadius: 10,
                width: 32,
                height: 32,
                cursor: 'pointer',
                fontSize: 18,
                color: 'var(--ink-soft)',
                flexShrink: 0,
              }}
            >
              ×
            </button>
          </div>

          {opciones.length > 1 && (
            <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11, fontWeight: 700, color: 'var(--ink-soft)' }}>
                Ciudad
                <select value={ciudad} onChange={(e) => setCiudad(e.target.value)} style={selectStyle}>
                  <option value="">Todas las ciudades</option>
                  {ciudades.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11, fontWeight: 700, color: 'var(--ink-soft)' }}>
                Modalidad
                <select value={modalidad} onChange={(e) => setModalidad(e.target.value)} style={selectStyle}>
                  <option value="">Todas las modalidades</option>
                  {modalidades.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>
            </div>
          )}
        </div>

        {/* Lista */}
        <div style={{ overflowY: 'auto', padding: '8px 24px 20px' }}>
          {cargando && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 8 }}>
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse" style={{ height: 58, borderRadius: 12, background: 'var(--surface-2)' }} />
              ))}
            </div>
          )}

          {!cargando && error && (
            <p style={{ fontSize: 13, color: 'var(--ink-soft)', textAlign: 'center', padding: '24px 0' }}>
              No pudimos cargar las instituciones en este momento.
            </p>
          )}

          {!cargando && !error && filtradas.length === 0 && (
            <div style={{ fontSize: 13, color: 'var(--ink-soft)', textAlign: 'center', padding: '24px 0' }}>
              {opciones.length === 0 ? 'No hay instituciones activas para esta carrera.' : 'Ninguna opción coincide con esos filtros.'}
              {opciones.length > 0 && (
                <div>
                  <button
                    onClick={() => { setCiudad(''); setModalidad(''); }}
                    style={{ marginTop: 8, fontSize: 13, fontWeight: 700, color: 'var(--primary)', background: 'none', border: 'none', cursor: 'pointer' }}
                  >
                    Quitar filtros
                  </button>
                </div>
              )}
            </div>
          )}

          {!cargando && !error && filtradas.length > 0 && (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {filtradas.map((o) => {
                const inst = o.instituciones;
                const marcado = seleccionados.some((s) => s.id === o.id);
                const bloqueado = comparaLleno && !marcado;
                return (
                  <li
                    key={o.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '12px 0',
                      borderBottom: '1px solid var(--line)',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ink)' }}>
                        {inst?.nombre ?? 'Institución sin registrar'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--ink-soft)', marginTop: 2 }}>
                        {[inst?.ciudad, o.modalidad, o.duracion, o.tipo].filter(Boolean).join(' · ')}
                      </div>
                    </div>

                    {onToggleComparar && (
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 5,
                          fontSize: 11.5,
                          fontWeight: 600,
                          color: 'var(--ink-soft)',
                          cursor: bloqueado ? 'not-allowed' : 'pointer',
                          opacity: bloqueado ? 0.45 : 1,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={marcado}
                          disabled={bloqueado}
                          onChange={() => onToggleComparar(o)}
                          aria-label={`Comparar ${inst?.nombre ?? o.nombre}`}
                        />
                        Comparar
                      </label>
                    )}

                    {onVerDetalle && (
                      <button
                        onClick={() => onVerDetalle(o)}
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          padding: '7px 12px',
                          borderRadius: 10,
                          border: '1px solid var(--line)',
                          background: 'var(--surface)',
                          color: 'var(--primary)',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        Ver detalle
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

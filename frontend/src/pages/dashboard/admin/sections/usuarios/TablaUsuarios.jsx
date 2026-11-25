import { formatFecha } from '../../components/formatFecha';
import { ROL_COLORS } from './constants';

// true si bloqueado_hasta existe y todavía no pasó (mismo criterio que
// ModalPermisosUsuario.jsx — si cambia acá, cambiar allá también).
function estaBloqueado(usuario) {
  return !!usuario.bloqueado_hasta && new Date(usuario.bloqueado_hasta) > new Date();
}

function ActionIcon({ kind }) {
  const paths = {
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4Z" /></>,
    view: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.5" /></>,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
    delete: <><path d="M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7" /><path d="M10 11v6m4-6v6" /></>,
  };
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[kind]}</svg>;
}

// Tabla de usuarios + paginación. Recibe todo por props: no sabe de dónde
// vienen los datos ni qué pasa cuando se hace click en editar/ver/eliminar/permisos.
export default function TablaUsuarios({ usuarios, meta, loading, pagina, setPagina, onEditar, onVer, onEliminar, onPermisos }) {
  return (
    <>
      <div className="overflow-x-auto">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary" />
          </div>
        ) : usuarios.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <img src="/icons/icon-comunidad.svg" alt="" className="w-8 h-8 mb-2" />
            <p className="text-sm">No se encontraron usuarios</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="text-left border-b border-gray-100">
                <th className="px-5 py-3 text-xs font-medium text-gray-500">Nombre</th>
                <th className="px-5 py-3 text-xs font-medium text-gray-500">Ciudad</th>
                <th className="px-5 py-3 text-xs font-medium text-gray-500">Nivel educativo</th>
                <th className="px-5 py-3 text-xs font-medium text-gray-500">Rol</th>
                <th className="px-5 py-3 text-xs font-medium text-gray-500">Registro</th>
                <th className="px-5 py-3 text-xs font-medium text-gray-500">Estado</th>
                <th className="px-5 py-3 text-xs font-medium text-gray-500">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map(u => (
                <tr key={u.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-3.5 text-sm font-medium text-gray-900">{u.nombre} {u.apellido}</td>
                  <td className="px-5 py-3.5 text-sm text-gray-500">{u.ciudad || '—'}</td>
                  <td className="px-5 py-3.5 text-sm text-gray-500">{u.nivel_educativo || '—'}</td>
                  <td className="px-5 py-3.5">
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${ROL_COLORS[u.rol] || 'bg-gray-100 text-gray-600'}`}>
                      {u.rol}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-sm text-gray-500">{formatFecha(u.created_at)}</td>
                  <td className="px-5 py-3.5">
                    {estaBloqueado(u) && (
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-red-100 text-red-700 whitespace-nowrap">
                        Bloqueado hasta {formatFecha(u.bloqueado_hasta)}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => onEditar(u)}
                        className="p-1.5 text-[var(--ink-soft)] hover:bg-[var(--surface-2)] rounded-lg transition-colors" title="Editar" aria-label="Editar"><ActionIcon kind="edit" /></button>
                      <button onClick={() => onVer(u)}
                        className="p-1.5 text-[var(--ink-soft)] hover:bg-[var(--surface-2)] rounded-lg transition-colors" title="Ver detalle" aria-label="Ver detalle"><ActionIcon kind="view" /></button>
                      <button onClick={() => onPermisos(u)}
                        className="p-1.5 text-[var(--ink-soft)] hover:bg-[var(--surface-2)] rounded-lg transition-colors" title="Permisos / bloqueo" aria-label="Permisos / bloqueo"><ActionIcon kind="lock" /></button>
                      <button onClick={() => onEliminar(u)}
                        className="p-1.5 text-[var(--ink-soft)] hover:bg-[var(--surface-2)] rounded-lg transition-colors" title="Eliminar" aria-label="Eliminar"><ActionIcon kind="delete" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {!loading && meta.total > 0 && (
        <div className="flex items-center justify-between px-5 py-3">
          <p className="text-sm text-gray-400">
            Página {meta.pagina} de {meta.totalPaginas} — {meta.total.toLocaleString('es-CO')} usuarios
          </p>
          <div className="flex items-center gap-1">
            <button onClick={() => setPagina(p => Math.max(1, p - 1))} disabled={pagina === 1}
              className="px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
              ‹ Anterior
            </button>
            {Array.from({ length: Math.min(5, meta.totalPaginas) }, (_, i) => {
              const n = Math.max(1, Math.min(pagina - 2, meta.totalPaginas - 4)) + i;
              return (
                <button key={n} onClick={() => setPagina(n)}
                  className={`w-8 h-8 text-sm rounded-lg transition-colors ${pagina === n ? 'bg-primary text-white font-semibold' : 'text-gray-500 hover:bg-gray-100'}`}>
                  {n}
                </button>
              );
            })}
            <button onClick={() => setPagina(p => Math.min(meta.totalPaginas, p + 1))} disabled={pagina === meta.totalPaginas}
              className="px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
              Siguiente ›
            </button>
          </div>
        </div>
      )}
    </>
  );
}

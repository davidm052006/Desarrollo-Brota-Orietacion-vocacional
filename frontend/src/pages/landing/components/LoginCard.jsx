import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import AuthCardShell from './AuthCardShell';

// ── Íconos de línea (mismo trazo que /public/icons) ──────────────────────────
// Usan currentColor para tomar el color del campo y verse bien en modo oscuro.
const trazo = {
  width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none',
  stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
  'aria-hidden': true,
};

const IconoCorreo = () => (
  <svg {...trazo}><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></svg>
);
const IconoCandado = () => (
  <svg {...trazo}><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></svg>
);
const IconoOjo = () => (
  <svg {...trazo}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></svg>
);
const IconoOjoTachado = () => (
  <svg {...trazo}>
    <path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.6 6.6C3.9 8.3 2.5 12 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.4-1.1" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /><path d="m3 3 18 18" />
  </svg>
);

// ── Campo con etiqueta fija, ícono y foco visible ────────────────────────────
// El estilo de foco (.campo-auth:focus-within) está en index.css.
function Campo({
  etiqueta, placeholder, value, onChange, error, icono,
  type = 'text', autoComplete, accion,
}) {
  const id = useId();
  const [mostrar, setMostrar] = useState(false);
  const esClave = type === 'password';
  const idError = `${id}-error`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
        <label htmlFor={id} style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink)' }}>
          {etiqueta}
        </label>
        {accion}
      </div>

      <div className={`campo-auth${error ? ' campo-auth--error' : ''}`}>
        <span style={{ display: 'flex', color: 'var(--ink-soft)', flexShrink: 0 }}>{icono}</span>
        <input
          id={id}
          type={esClave && !mostrar ? 'password' : esClave ? 'text' : type}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? idError : undefined}
          style={{
            flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent',
            fontSize: 14, color: 'var(--ink)', fontFamily: 'inherit', padding: '13px 0',
          }}
        />
        {esClave && (
          <button
            type="button"
            onClick={() => setMostrar((m) => !m)}
            aria-label={mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            aria-pressed={mostrar}
            style={{
              display: 'flex', background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--ink-soft)', padding: 4, borderRadius: 8, flexShrink: 0,
            }}
          >
            {mostrar ? <IconoOjoTachado /> : <IconoOjo />}
          </button>
        )}
      </div>

      {error && (
        <p id={idError} style={{ color: '#d93636', fontSize: 12, margin: 0 }}>{error}</p>
      )}
    </div>
  );
}

const enlaceStyle = {
  background: 'none', border: 'none', cursor: 'pointer', padding: 0,
  color: 'var(--primary)', fontWeight: 700, fontSize: 12.5, fontFamily: 'inherit',
};

function LoginCard({
  email, password, validationErrors, error, loading,
  onEmailChange, onPasswordChange, onSubmit,
  onSwitchToSignup, onSwitchToForgotPassword,
}) {
  return (
    <AuthCardShell title="Accede a tu cuenta" description="Qué bueno verte de nuevo.">
      {error && (
        <div role="alert" style={{
          background: 'var(--accent-soft)', border: '1px solid var(--accent)',
          color: 'var(--accent)', borderRadius: 12, padding: '12px 16px', fontSize: 13,
        }}>
          {error}
        </div>
      )}

      <form onSubmit={onSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Campo
          etiqueta="Correo electrónico"
          placeholder="tu@correo.com"
          type="email"
          autoComplete="email"
          icono={<IconoCorreo />}
          value={email}
          onChange={onEmailChange}
          error={validationErrors.email}
        />
        <Campo
          etiqueta="Contraseña"
          placeholder="Tu contraseña"
          type="password"
          autoComplete="current-password"
          icono={<IconoCandado />}
          value={password}
          onChange={onPasswordChange}
          error={validationErrors.password}
          accion={(
            <button type="button" onClick={onSwitchToForgotPassword} style={enlaceStyle}>
              ¿Olvidaste tu contraseña?
            </button>
          )}
        />
        <button
          type="submit"
          disabled={loading}
          aria-busy={loading || undefined}
          className="boton-auth"
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
            background: 'var(--primary)', color: 'var(--primary-ink)',
            fontWeight: 800, fontSize: 15, fontFamily: 'inherit',
            padding: 14, borderRadius: 13, border: 'none',
            cursor: loading ? 'progress' : 'pointer',
            boxShadow: '0 8px 20px var(--primary-glow)',
            opacity: loading ? 0.75 : 1, marginTop: 4,
          }}
        >
          {loading && (
            <span
              className="animate-spin"
              aria-hidden="true"
              style={{
                width: 16, height: 16, borderRadius: '50%',
                border: '2px solid currentColor', borderTopColor: 'transparent',
              }}
            />
          )}
          {loading ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>

      <p style={{ fontSize: 13, color: 'var(--ink-soft)', textAlign: 'center', margin: 0 }}>
        ¿Aún no eres parte?{' '}
        <button type="button" onClick={onSwitchToSignup} style={{ ...enlaceStyle, fontSize: 13 }}>
          Regístrate
        </button>
      </p>

      {/* Las cuentas institución no son de auto-registro (evita que alguien
          se registre suplantando una institución real) — este botón manda a
          un formulario de solicitud que revisa un admin, no crea la cuenta. */}
      <div style={{
        marginTop: 4, paddingTop: 14, borderTop: '1px solid var(--line)',
        textAlign: 'center',
      }}>
        <Link
          to="/contacto?asunto=institucion"
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            fontSize: 12.5, fontWeight: 700, color: 'var(--ink-soft)', textDecoration: 'none',
          }}
        >
          <img src="/icons/icon-instituciones.svg" alt="" style={{ width: 14, height: 14 }} />
          ¿Eres una institución? Solicita acceso →
        </Link>
      </div>
    </AuthCardShell>
  );
}

export default LoginCard;

import { useNavigate, Link } from 'react-router-dom';
import { useDarkMode } from '../../hooks/useDarkMode';

const NAV_LINKS = [
  { label: 'Cómo funciona', href: '#como-funciona' },
  { label: 'Beneficios',    href: '#beneficios'    },
  { label: 'Acompañamiento', href: '#testimonios' },
  { label: 'FAQ',           href: '#faq'           },
];

const PASOS = [
  { num: '01', icon: '/icons/icon-buscar.svg',
    titulo: 'Explora quién eres',
    desc: 'Responde actividades diseñadas para conocer tus intereses, habilidades y motivaciones.' },
  { num: '02', icon: '/icons/icon-profesiones.svg',
    titulo: 'Descubre opciones',
    desc: 'Te mostramos carreras y áreas que realmente van contigo.' },
  { num: '03', icon: '/icons/icon-ruta.svg',
    titulo: 'Elige tu mejor paso',
    desc: 'Recibe recomendaciones personalizadas para tomar decisiones con confianza.' },
];

const BENEFITS = [
  { icon: '/icons/icon-ruta.svg', titulo: 'Sin presión, a tu ritmo', desc: 'Tú decides cuándo y cómo avanzar.' },
  { icon: '/icons/icon-confirmar.svg', titulo: 'Resultados que entiendes', desc: 'Recomendaciones basadas en tus intereses.' },
  { icon: '/icons/icon-comunidad.svg', titulo: 'Diseñado para jóvenes', desc: 'Lenguaje claro para explorar tus opciones.' },
  { icon: '/icons/icon-seguridad.svg', titulo: 'Tu espacio personal', desc: 'Consulta tus resultados desde tu cuenta.' },
];

// ─── Navbar ──────────────────────────────────────────────────────────────────

function Navbar({ dark, toggleDark }) {
  const navigate = useNavigate();

  return (
    <header className="brota-landing-nav" style={{
      position: 'sticky', top: 0, zIndex: 50,
      background: 'var(--bg)',
      borderBottom: '1px solid var(--line)',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 40px', height: 64,
    }}>
      {/* Logo */}
      <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 9, textDecoration: 'none' }}>
        <img src="/logo-brota.png" alt="Brota" style={{ height: 28, width: 'auto' }} />
        <span className="font-display" style={{ fontWeight: 700, fontSize: 20, color: 'var(--ink)', letterSpacing: '-0.5px' }}>
          BROTA
        </span>
      </Link>

      {/* Links desktop */}
      <nav className="brota-landing-links" style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
        {NAV_LINKS.map(({ label, href }) => (
          <a key={label} href={href} style={{
            fontSize: 13.5, fontWeight: 600, color: 'var(--ink-soft)',
            textDecoration: 'none', transition: 'color .15s',
          }}
            onMouseEnter={e => e.target.style.color = 'var(--ink)'}
            onMouseLeave={e => e.target.style.color = 'var(--ink-soft)'}
          >{label}</a>
        ))}

        <button
          onClick={toggleDark}
          style={{
            minWidth: 60, height: 36, borderRadius: 10, padding: '0 10px',
            background: 'var(--surface-2)', border: 'none',
            cursor: 'pointer', fontSize: 12, fontWeight: 600, display: 'flex',
            alignItems: 'center', justifyContent: 'center',
          }}
          title={dark ? 'Modo claro' : 'Modo oscuro'}
        >
          {dark ? 'Claro' : 'Oscuro'}
        </button>

        <button
          onClick={() => navigate('/login')}
          style={{
            background: 'var(--primary)', color: 'var(--primary-ink)',
            padding: '10px 20px', borderRadius: 10,
            fontWeight: 700, fontSize: 13.5,
            border: 'none', cursor: 'pointer',
          }}
        >
          Empezar ahora
        </button>
      </nav>
    </header>
  );
}

// ─── Hero ────────────────────────────────────────────────────────────────────

function Hero() {
  const navigate = useNavigate();

  return (
    <section className="brota-landing-hero" style={{ display: 'grid', gridTemplateColumns: '1.05fr 1fr', gap: 48, alignItems: 'center', padding: '72px 40px 80px' }}>
      <div>
        <p style={{ color: 'var(--primary-deep)', fontSize: 13, fontWeight: 600, marginBottom: 20 }}>Orientación vocacional para estudiantes en Colombia</p>
        <h1 className="font-display" style={{ fontWeight: 700, fontSize: 62, lineHeight: 1.04, letterSpacing: '-.03em', color: 'var(--ink)', maxWidth: 660 }}>
          Descubre quién quieres ser
        </h1>
        <p style={{ fontSize: 18, color: 'var(--ink-soft)', marginTop: 24, maxWidth: 510, lineHeight: 1.55 }}>
          Explora tus intereses, conoce programas de estudio y encuentra un próximo paso que tenga sentido para ti.
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 32 }}>
          <button
            onClick={() => navigate('/login')}
            style={{
              background: 'var(--primary)', color: 'var(--primary-ink)',
              padding: '14px 24px', borderRadius: 10,
              fontWeight: 600, fontSize: 15, border: 'none', cursor: 'pointer',
            }}
          >
            Empieza gratis
          </button>
          <a href="#como-funciona" style={{ fontWeight: 600, fontSize: 15, color: 'var(--ink)', textDecoration: 'none' }}>
            Cómo funciona →
          </a>
        </div>
      </div>

      <div className="brota-result-preview" aria-label="Ejemplo de resultado vocacional">
        <div className="brota-preview-topline"><span>Un vistazo a tus intereses</span><span>Vista de ejemplo</span></div>
        <div className="brota-preview-body">
          <span className="brota-preview-eyebrow">Tu punto de partida</span>
          <h2 className="font-display">Explora lo que te mueve</h2>
          <p>El test organiza tus intereses para que puedas comparar caminos de estudio con más claridad.</p>
          <div className="brota-interest-list">
            {[
              { label: 'Tecnología', width: '84%' },
              { label: 'Salud', width: '64%' },
              { label: 'Arte', width: '42%' },
            ].map(({ label, width }) => (
              <div className="brota-interest-row" key={label}>
                <span>{label}</span><div><span style={{ width }} /></div>
              </div>
            ))}
          </div>
          <div className="brota-preview-note"><img src="/icons/icon-ruta.svg" alt="" /> Intereses, programas y rutas en un solo lugar</div>
        </div>
      </div>
    </section>
  );
}

// ─── Trust bar ───────────────────────────────────────────────────────────────

function TrustBar() {
  return (
    <div className="brota-trust-bar" style={{
      background: 'var(--surface)', padding: '18px 40px', borderTop: '1px solid var(--line)', borderBottom: '1px solid var(--line)',
      display: 'flex', justifyContent: 'space-between', gap: 16,
      fontSize: 13, fontWeight: 500, color: 'var(--ink-soft)',
    }}>
      <span>Gratuito para estudiantes</span>
      <span>Explora tus intereses</span>
      <span>Conoce programas académicos</span>
      <span>Encuentra rutas para seguir</span>
    </div>
  );
}

// ─── 3 pasos ─────────────────────────────────────────────────────────────────

function ComoFunciona() {
  return (
    <section id="como-funciona" className="brota-landing-section" style={{ padding: '80px 40px 40px' }}>
      <div className="font-display" style={{ fontWeight: 700, fontSize: 32, color: 'var(--ink)' }}>
        Tu camino en 3 pasos
      </div>
      <div className="brota-steps-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginTop: 32 }}>
        {PASOS.map(({ num, icon, titulo, desc }) => (
          <div key={num} style={{
            background: 'var(--surface)', border: '1px solid var(--line)',
            borderRadius: 16, padding: 24,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{
                color: 'var(--primary-deep)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: "'Bricolage Grotesque',sans-serif", fontWeight: 700, fontSize: 13,
              }}>{num}</span>
              <img src={icon} alt="" style={{ width: 20, height: 20, opacity: .7 }} />
            </div>
            <div className="font-display" style={{ fontWeight: 600, fontSize: 18, marginTop: 24, color: 'var(--ink)' }}>{titulo}</div>
            <div style={{ fontSize: 14, color: 'var(--ink-soft)', marginTop: 8, lineHeight: 1.5 }}>{desc}</div>
          </div>
        ))}
      </div>
      <Link to="/saber-mas" style={{ display: 'inline-block', marginTop: 24, color: 'var(--primary)', fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>
        Conoce el proceso completo →
      </Link>
    </section>
  );
}

// ─── Beneficios ───────────────────────────────────────────────────────────────

function Beneficios() {
  return (
    <section id="beneficios" className="brota-landing-section" style={{ padding: '40px 40px 80px' }}>
      <div className="font-display" style={{
        fontWeight: 700, fontSize: 32, lineHeight: 1.2, color: 'var(--ink)',
      }}>
        No se trata de elegir "bien".<br />
        Se trata de elegir lo <span style={{ color: 'var(--primary)' }}>tuyo.</span>
      </div>
      <div className="brota-benefits-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginTop: 32 }}>
        {BENEFITS.map(({ icon, titulo, desc }) => (
          <div key={titulo} style={{
            background: 'var(--surface)', border: '1px solid var(--line)',
            borderRadius: 16, padding: 24,
          }}>
            <img src={icon} alt="" style={{ width: 20, height: 20, opacity: .7 }} />
            <div style={{ fontWeight: 600, fontSize: 15, marginTop: 20, color: 'var(--ink)' }}>{titulo}</div>
            <div style={{ fontSize: 13, color: 'var(--ink-soft)', marginTop: 8, lineHeight: 1.5 }}>{desc}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

// ─── Testimonio ───────────────────────────────────────────────────────────────

function Testimonial() {
  return (
    <section id="testimonios" className="brota-landing-section" style={{ padding: '0 40px 80px' }}>
      <div style={{
        background: 'var(--surface-2)', borderRadius: 16, padding: '32px 40px',
        display: 'flex', alignItems: 'center', gap: 20,
        position: 'relative', overflow: 'hidden',
      }}>
        <div style={{ flex: 1 }}>
          <div style={{ color: 'var(--primary-deep)', fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Acompañamiento</div>
          <div className="font-display" style={{ fontWeight: 600, fontSize: 24, lineHeight: 1.3, color: 'var(--ink)' }}>
            Tu camino no termina en un resultado
          </div>
          <p style={{ color: 'var(--ink-soft)', fontSize: 14, lineHeight: 1.6, maxWidth: 580, marginTop: 12 }}>
            Después del test puedes explorar profesiones, revisar rutas formativas y conversar en la comunidad.
          </p>
        </div>
        <svg width="90" height="90" viewBox="0 0 32 32" fill="none" style={{ opacity: .5, flexShrink: 0 }}>
          <path d="M16 31 V13" stroke="var(--primary)" strokeWidth="2.6"/>
          <path d="M16 17 C16 9 8 6 3 6.5 C3 15 9 18 16 18 Z" fill="var(--primary)"/>
        </svg>
      </div>
    </section>
  );
}

// ─── CTA final ───────────────────────────────────────────────────────────────

function FooterCTA() {
  const navigate = useNavigate();

  return (
    <section style={{ padding: '0 40px 40px' }}>
      <div style={{
        background: 'var(--primary-fill)',
        borderRadius: 16, padding: 48, textAlign: 'center', color: '#fff',
        position: 'relative', overflow: 'hidden',
      }}>
        <div className="font-display" style={{ fontWeight: 700, fontSize: 30 }}>
          Tu futuro empieza con un brote.
        </div>
        <div style={{ fontSize: 15, opacity: .92, marginTop: 10 }}>
          Explora. Descúbrete. Decide con confianza.
        </div>
        <button
          onClick={() => navigate('/login')}
          style={{
            display: 'inline-block', background: '#fff', color: 'var(--primary-fill)',
            padding: '14px 28px', borderRadius: 10,
            fontWeight: 700, fontSize: 15, marginTop: 24,
            border: 'none', cursor: 'pointer',
          }}
        >
          Empezar ahora →
        </button>
        <svg width="150" height="150" viewBox="0 0 32 32" fill="none"
          style={{ position: 'absolute', left: '5%', bottom: -30, opacity: .2, pointerEvents: 'none' }}>
          <path d="M16 31 V13" stroke="#fff" strokeWidth="2.6"/>
          <path d="M16 17 C16 9 8 6 3 6.5 C3 15 9 18 16 18 Z" fill="#fff"/>
          <path d="M16 15 C16 7 24 4 29 5 C28 14 23 17 16 17 Z" fill="#fff"/>
        </svg>
      </div>
    </section>
  );
}

// ─── Footer ──────────────────────────────────────────────────────────────────

function Footer() {
  return (
    <footer className="brota-landing-footer" style={{
      borderTop: '1px solid var(--line)', padding: '24px 40px',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      fontSize: 13, color: 'var(--ink-soft)',
    }}>
      <span className="font-display" style={{ fontWeight: 700, fontSize: 16, color: 'var(--ink)' }}>BROTA</span>
      <div style={{ display: 'flex', gap: 26, fontWeight: 600 }}>
        {[
          { label: 'Servicios', to: '/servicios' },
          { label: 'Contacto',  to: '/contacto'  },
          { label: 'Términos',  to: '/terminos'  },
          { label: 'Privacidad', to: '/privacidad'},
        ].map(({ label, to }) => (
          <Link key={label} to={to} style={{ color: 'var(--ink-soft)', textDecoration: 'none' }}>{label}</Link>
        ))}
      </div>
      <span>Orientación vocacional para elegir con claridad</span>
    </footer>
  );
}

// ─── Página completa ─────────────────────────────────────────────────────────

export default function LandingPage() {
  const [dark, toggleDark] = useDarkMode();

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--ink)' }}>
      <Navbar dark={dark} toggleDark={toggleDark} />
      <Hero />
      <TrustBar />
      <ComoFunciona />
      <Beneficios />
      <Testimonial />
      <FooterCTA />
      <Footer />
    </div>
  );
}

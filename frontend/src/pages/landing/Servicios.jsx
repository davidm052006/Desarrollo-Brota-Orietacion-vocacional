import { useNavigate } from 'react-router-dom';
import LoginNavbar from './components/LoginNavbar';
import { useDarkMode } from '../../hooks/useDarkMode';

const servicios = [
  { icon: 'icon-perfil.svg', titulo: 'Descubre tus intereses', detalle: 'Responde preguntas sobre lo que disfrutas, tus habilidades y lo que esperas de tu futuro.', puntos: ['Intereses y fortalezas', 'Tu contexto y disponibilidad', 'Un perfil para seguir explorando'] },
  { icon: 'icon-profesiones.svg', titulo: 'Explora profesiones', detalle: 'Conoce áreas profesionales y opciones de formación relacionadas con tu perfil.', puntos: ['Carreras universitarias', 'Programas técnicos y tecnológicos', 'Otras rutas de aprendizaje'] },
  { icon: 'icon-instituciones.svg', titulo: 'Conoce instituciones', detalle: 'Encuentra información sobre instituciones y programas educativos en Colombia.', puntos: ['Oferta académica', 'Ubicación y contacto', 'Opciones para comparar'] },
  { icon: 'icon-recursos.svg', titulo: 'Prepárate para decidir', detalle: 'Consulta recursos y oportunidades mientras defines tu siguiente paso.', puntos: ['Recursos de orientación', 'Fechas e inscripciones', 'Consejos para avanzar'] },
];

const pasos = [
  ['01', 'Responde', 'Cuéntanos qué te interesa y qué se te da bien.'],
  ['02', 'Conoce tu perfil', 'Revisa tus resultados y las áreas que puedes explorar.'],
  ['03', 'Explora opciones', 'Consulta profesiones, programas y recursos.'],
  ['04', 'Da el siguiente paso', 'Elige las oportunidades que quieres investigar.'],
];

export default function Servicios() {
  const navigate = useNavigate();
  const [dark, toggleDark] = useDarkMode();
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <button onClick={toggleDark} title={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'} className="fixed top-4 right-4 z-50 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--ink)]">{dark ? 'Claro' : 'Oscuro'}</button>
      <LoginNavbar />
      <main>
        <section className="border-b border-[var(--line)] px-6 pb-16 pt-28"><div className="mx-auto max-w-6xl">
          <p className="mb-4 text-sm font-semibold text-[var(--primary)]">Lo que puedes hacer en Brota</p>
          <h1 className="max-w-3xl text-4xl font-semibold leading-tight md:text-5xl">Orientación para elegir tu próximo paso.</h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--ink-soft)]">Desde conocer tus intereses hasta explorar opciones educativas en Colombia. Avanza a tu ritmo y vuelve a la información cuando la necesites.</p>
          <div className="mt-8 flex flex-wrap gap-3"><button onClick={() => navigate('/login')} className="rounded-xl bg-[var(--primary-fill)] px-5 py-3 text-sm font-semibold text-white transition-colors hover:opacity-90">Comenzar mi orientación</button><button onClick={() => navigate('/saber-mas')} className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-5 py-3 text-sm font-semibold transition-colors hover:bg-[var(--primary-soft)]">Cómo funciona</button></div>
        </div></section>
        <section className="mx-auto max-w-6xl px-6 py-16"><div className="mb-8 max-w-2xl"><p className="mb-2 text-sm font-semibold text-[var(--primary)]">Servicios</p><h2 className="text-2xl font-semibold md:text-3xl">Un lugar para explorar tus posibilidades</h2></div>
          <div className="grid gap-4 md:grid-cols-2">{servicios.map((servicio) => <article key={servicio.titulo} className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6"><img src={`/icons/${servicio.icon}`} alt="" className="mb-5 h-10 w-10" /><h3 className="text-lg font-semibold">{servicio.titulo}</h3><p className="mt-2 text-sm leading-relaxed text-[var(--ink-soft)]">{servicio.detalle}</p><ul className="mt-5 space-y-2 border-t border-[var(--line)] pt-5 text-sm">{servicio.puntos.map((punto) => <li key={punto} className="flex items-center gap-3"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--primary)]" />{punto}</li>)}</ul></article>)}</div>
        </section>
        <section className="border-y border-[var(--line)] bg-[var(--surface-2)] px-6 py-16"><div className="mx-auto max-w-6xl"><p className="mb-2 text-sm font-semibold text-[var(--primary)]">Tu recorrido</p><h2 className="mb-8 text-2xl font-semibold md:text-3xl">Cuatro pasos para empezar</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{pasos.map(([numero, titulo, detalle]) => <div key={numero} className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5"><span className="text-sm font-semibold text-[var(--primary)]">{numero}</span><h3 className="mt-5 font-semibold">{titulo}</h3><p className="mt-2 text-sm leading-relaxed text-[var(--ink-soft)]">{detalle}</p></div>)}</div></div></section>
        <section className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-5 px-6 py-16 md:flex-row md:items-center"><div><h2 className="text-2xl font-semibold">Empieza por conocerte mejor</h2><p className="mt-2 text-sm text-[var(--ink-soft)]">Tu camino puede cambiar. Brota te ayuda a explorar con más claridad.</p></div><button onClick={() => navigate('/login')} className="rounded-xl bg-[var(--primary-fill)] px-5 py-3 text-sm font-semibold text-white transition-colors hover:opacity-90">Comenzar ahora</button></section>
      </main>
    </div>
  );
}

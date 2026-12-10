import { useNavigate } from 'react-router-dom';
import LoginNavbar from './components/LoginNavbar';
import { useDarkMode } from '../../hooks/useDarkMode';

const pasos = [
  { numero: '01', titulo: 'Responde a tu ritmo', detalle: 'El cuestionario pregunta por tus intereses, habilidades y preferencias. No hay respuestas correctas.', icono: 'icon-perfil.svg' },
  { numero: '02', titulo: 'Conoce tus resultados', detalle: 'Revisa qué áreas destacan en tu perfil y cómo se relacionan con lo que te gusta hacer.', icono: 'icon-categoria-ciencias.svg' },
  { numero: '03', titulo: 'Explora posibilidades', detalle: 'Mira profesiones, programas y recursos para investigar las opciones que te llaman la atención.', icono: 'icon-profesiones.svg' },
  { numero: '04', titulo: 'Elige tu siguiente paso', detalle: 'Guarda ideas, consulta información y vuelve cuando quieras seguir explorando.', icono: 'icon-ruta.svg' },
];

const dimensiones = [
  ['Intereses', 'Actividades y temas que disfrutas.'],
  ['Creatividad', 'Formas de generar y desarrollar ideas.'],
  ['Pensamiento analítico', 'Cómo observas y resuelves problemas.'],
  ['Comunicación', 'Cómo expresas ideas y conectas con otras personas.'],
  ['Liderazgo', 'Cómo tomas la iniciativa y colaboras.'],
];

const ejemplo = [
  ['Creatividad', 82],
  ['Pensamiento analítico', 74],
  ['Comunicación', 61],
];

export default function SaberMas() {
  const navigate = useNavigate();
  const [dark, toggleDark] = useDarkMode();
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <button onClick={toggleDark} title={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'} className="fixed top-4 right-4 z-50 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--ink)]">{dark ? 'Claro' : 'Oscuro'}</button>
      <LoginNavbar />
      <main>
        <section className="border-b border-[var(--line)] px-6 pb-16 pt-28"><div className="mx-auto max-w-6xl">
          <button onClick={() => navigate('/servicios')} className="mb-7 text-sm font-semibold text-[var(--primary)] hover:underline">← Volver a servicios</button>
          <div className="grid items-center gap-10 lg:grid-cols-2"><div><p className="mb-4 text-sm font-semibold text-[var(--primary)]">Cómo funciona</p><h1 className="text-4xl font-semibold leading-tight md:text-5xl">Una forma de conocerte y explorar lo que sigue.</h1><p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--ink-soft)]">Brota te acompaña desde las primeras preguntas hasta las opciones educativas que vale la pena investigar. Tus resultados son un punto de partida para decidir con más información.</p><button onClick={() => navigate('/login')} className="mt-8 rounded-xl bg-[var(--primary-fill)] px-5 py-3 text-sm font-semibold text-white transition-colors hover:opacity-90">Comenzar mi orientación</button></div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6" aria-label="Ejemplo de perfil vocacional"><p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">Ejemplo ilustrativo</p><h2 className="mt-2 text-xl font-semibold">Tus áreas de interés</h2><p className="mt-1 text-sm text-[var(--ink-soft)]">Así podría verse una parte de tu perfil.</p><div className="mt-7 space-y-5">{ejemplo.map(([nombre, valor]) => <div key={nombre}><div className="mb-2 flex justify-between text-sm"><span>{nombre}</span><span className="font-semibold">{valor}%</span></div><div className="h-2 rounded-full bg-[var(--surface-2)]"><div className="h-2 rounded-full bg-[var(--primary)]" style={{ width: `${valor}%` }} /></div></div>)}</div><p className="mt-7 border-t border-[var(--line)] pt-4 text-xs text-[var(--ink-soft)]">Cada persona obtiene un resultado diferente.</p></div>
          </div>
        </div></section>
        <section className="mx-auto max-w-6xl px-6 py-16"><p className="mb-2 text-sm font-semibold text-[var(--primary)]">El proceso</p><h2 className="mb-8 text-2xl font-semibold md:text-3xl">Del cuestionario a tus opciones</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{pasos.map((paso) => <article key={paso.numero} className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5"><div className="flex items-start justify-between"><span className="text-sm font-semibold text-[var(--primary)]">{paso.numero}</span><img src={`/icons/${paso.icono}`} alt="" className="h-8 w-8" /></div><h3 className="mt-5 font-semibold">{paso.titulo}</h3><p className="mt-2 text-sm leading-relaxed text-[var(--ink-soft)]">{paso.detalle}</p></article>)}</div></section>
        <section className="border-y border-[var(--line)] bg-[var(--surface-2)] px-6 py-16"><div className="mx-auto max-w-6xl"><p className="mb-2 text-sm font-semibold text-[var(--primary)]">Tu perfil</p><h2 className="max-w-2xl text-2xl font-semibold md:text-3xl">Explora distintas partes de lo que te interesa</h2><p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--ink-soft)]">Las preguntas te ayudan a mirar tus preferencias desde varias perspectivas. Ninguna dimensión te define por sí sola.</p><div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{dimensiones.map(([titulo, detalle]) => <div key={titulo} className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5"><h3 className="font-semibold">{titulo}</h3><p className="mt-2 text-sm text-[var(--ink-soft)]">{detalle}</p></div>)}</div></div></section>
        <section className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 py-16 md:flex-row md:items-center"><div><h2 className="text-2xl font-semibold">Tu siguiente paso empieza aquí</h2><p className="mt-2 text-sm text-[var(--ink-soft)]">Toma el cuestionario y descubre qué opciones quieres investigar.</p></div><button onClick={() => navigate('/login')} className="rounded-xl bg-[var(--primary-fill)] px-5 py-3 text-sm font-semibold text-white transition-colors hover:opacity-90">Comenzar ahora</button></section>
      </main>
    </div>
  );
}

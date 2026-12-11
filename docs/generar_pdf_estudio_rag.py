# -*- coding: utf-8 -*-
"""Genera el PDF de estudio por bloques del RAG de Brota.

Uso: python generar_pdf.py <carpeta_repo> <salida.pdf>
Los fragmentos de código se leen de los archivos reales del repo.
"""
import re
import sys
from datetime import date
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    KeepTogether, PageBreak, Paragraph, Preformatted, SimpleDocTemplate,
    Spacer, Table, TableStyle,
)

REPO = Path(sys.argv[1])
SALIDA = Path(sys.argv[2])
BACK = REPO / 'backend'

# ---------- Fuentes (Unicode completo: tildes, flechas, ≥) ----------
F = 'C:/Windows/Fonts/'
pdfmetrics.registerFont(TTFont('Arial', F + 'arial.ttf'))
pdfmetrics.registerFont(TTFont('Arial-B', F + 'arialbd.ttf'))
pdfmetrics.registerFont(TTFont('Arial-I', F + 'ariali.ttf'))
pdfmetrics.registerFont(TTFont('Mono', F + 'consola.ttf'))
pdfmetrics.registerFont(TTFont('Mono-B', F + 'consolab.ttf'))
pdfmetrics.registerFontFamily('Arial', normal='Arial', bold='Arial-B', italic='Arial-I', boldItalic='Arial-B')

VERDE = colors.HexColor('#2E7D4F')
VERDE_CLARO = colors.HexColor('#E8F3EC')
NARANJA = colors.HexColor('#C2571A')
NARANJA_CLARO = colors.HexColor('#FDF0E6')
GRIS = colors.HexColor('#555555')
FONDO_CODIGO = colors.HexColor('#F4F4F2')

E = {
    'titulo': ParagraphStyle('titulo', fontName='Arial-B', fontSize=24, leading=30, textColor=VERDE, alignment=TA_CENTER),
    'subtitulo': ParagraphStyle('subtitulo', fontName='Arial', fontSize=12, leading=16, textColor=GRIS, alignment=TA_CENTER),
    'h1': ParagraphStyle('h1', fontName='Arial-B', fontSize=17, leading=22, textColor=VERDE, spaceBefore=4, spaceAfter=6),
    'h2': ParagraphStyle('h2', fontName='Arial-B', fontSize=12.5, leading=16, textColor=colors.black, spaceBefore=10, spaceAfter=4),
    'p': ParagraphStyle('p', fontName='Arial', fontSize=10, leading=14, spaceAfter=5),
    'li': ParagraphStyle('li', fontName='Arial', fontSize=10, leading=14, leftIndent=12, bulletIndent=2, spaceAfter=2),
    'archivo': ParagraphStyle('archivo', fontName='Mono', fontSize=8.5, leading=11, textColor=GRIS, spaceAfter=2),
    'codigo': ParagraphStyle('codigo', fontName='Mono', fontSize=7.6, leading=9.6),
    'celda': ParagraphStyle('celda', fontName='Arial', fontSize=9, leading=12),
    'celdaB': ParagraphStyle('celdaB', fontName='Arial-B', fontSize=9, leading=12, textColor=colors.white),
    'nota': ParagraphStyle('nota', fontName='Arial', fontSize=9.5, leading=13),
}


def P(texto, estilo='p'):
    return Paragraph(texto, E[estilo])


def lista(items):
    return [Paragraph(t, E['li'], bulletText='•') for t in items]


def c(t):
    """Código en línea dentro de un párrafo."""
    return f'<font name="Mono" size="9" color="#9A3412">{t}</font>'


def caja(flowables, fondo, borde):
    t = Table([[flowables]], colWidths=[170 * mm])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), fondo),
        ('LINEBEFORE', (0, 0), (0, -1), 3, borde),
        ('LEFTPADDING', (0, 0), (-1, -1), 8), ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 6), ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]))
    return t


def cambio_hoy(texto):
    return caja([P(f'<font color="#C2571A"><b>CAMBIÓ HOY.</b></font> {texto}', 'nota')], NARANJA_CLARO, NARANJA)


def idea(texto):
    return caja([P(f'<font color="#2E7D4F"><b>Idea clave.</b></font> {texto}', 'nota')], VERDE_CLARO, VERDE)


# ---------- Fragmentos de código tomados del archivo real ----------
ANCHO = 104  # caracteres que caben en una línea a 7.6 pt


def partir(linea):
    if len(linea) <= ANCHO:
        return [linea]
    sangria = len(linea) - len(linea.lstrip()) + 4
    trozos, resto = [], linea
    while len(resto) > ANCHO:
        corte = resto.rfind(' ', 0, ANCHO)
        if corte <= sangria:
            corte = ANCHO
        trozos.append(resto[:corte])
        resto = ' ' * sangria + resto[corte:].lstrip()
    trozos.append(resto)
    return trozos


def leer(ruta):
    return (REPO / ruta).read_text(encoding='utf-8').splitlines()


def fragmento(ruta, inicio, fin=None, incluir_fin=True):
    """Líneas desde la que contiene `inicio` hasta la que cumple `fin`.
    `fin`: regex; por defecto, la primera línea '}' o '};' en columna 0."""
    lineas = leer(ruta)
    i = next(n for n, l in enumerate(lineas) if inicio in l)
    patron = re.compile(fin or r'^\}\)?;?\s*$|^\$\$;\s*$|^`;\s*$')
    j = next(n for n in range(i + 1, len(lineas)) if patron.search(lineas[n]))
    return lineas[i:j + 1] if incluir_fin else lineas[i:j], i + 1


def codigo(ruta, inicio, fin=None, incluir_fin=True, omitir=None):
    lineas, n0 = fragmento(ruta, inicio, fin, incluir_fin)
    if omitir:
        lineas = [l for l in lineas if not re.search(omitir, l)]
    texto = []
    for k, l in enumerate(lineas):
        for m, parte in enumerate(partir(l.replace('\t', '  '))):
            num = f'{n0 + k:>4} ' if m == 0 else '     '
            texto.append(num + parte)
    pre = Preformatted('\n'.join(texto), E['codigo'])
    t = Table([[pre]], colWidths=[170 * mm])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), FONDO_CODIGO),
        ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor('#DDDDDA')),
        ('LEFTPADDING', (0, 0), (-1, -1), 6), ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
    ]))
    return [P(f'{ruta}  ·  línea {n0}', 'archivo'), t, Spacer(1, 6)]


def tabla(filas, anchos, cabecera=True):
    datos = [[Paragraph(str(x), E['celdaB' if (cabecera and r == 0) else 'celda']) for x in fila]
             for r, fila in enumerate(filas)]
    t = Table(datos, colWidths=[a * mm for a in anchos], repeatRows=1 if cabecera else 0)
    estilo = [
        ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#CCCCCC')),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 5), ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]
    if cabecera:
        estilo.append(('BACKGROUND', (0, 0), (-1, 0), VERDE))
    t.setStyle(TableStyle(estilo))
    return t


def repaso(preguntas):
    """Preguntas de autoevaluación con su respuesta."""
    out = [P('Preguntas de repaso', 'h2')]
    for i, (q, r) in enumerate(preguntas, 1):
        out.append(KeepTogether([
            P(f'<b>{i}. {q}</b>', 'p'),
            P(f'<font color="#555555">Respuesta: {r}</font>', 'li'),
        ]))
    return out


def bloque(numero, titulo, objetivo):
    return [P(f'Bloque {numero} · {titulo}', 'h1'), P(f'<i>{objetivo}</i>', 'p'), Spacer(1, 2)]


RAG = 'backend/src/rag/'
SQL = 'supabase/migrations/20261210000000_rag_programas_contraste.sql'
SCRIPT = 'backend/scripts/rag_preguntar.js'

h = []

# ================= PORTADA =================
h += [Spacer(1, 50 * mm), P('RAG de Brota', 'titulo'), Spacer(1, 4),
      P('Guía de estudio por bloques del código', 'subtitulo'), Spacer(1, 3),
      P(f'Rama feat/rag-programas · código al {date.today().strftime("%d/%m/%Y")}', 'subtitulo'),
      Spacer(1, 25 * mm)]
h.append(caja([
    P('<b>Cómo usar esta guía</b>', 'p'),
    *lista([
        'Estudia <b>un bloque por sesión</b>. Cada bloque tiene: qué hace, el código real (con su número de línea), '
        'la explicación y preguntas de repaso con respuesta.',
        'Los recuadros <font color="#C2571A"><b>naranja</b></font> marcan lo que <b>cambió hoy</b> (11 dic): '
        'son los puntos que más te pueden preguntar.',
        'Los recuadros <font color="#2E7D4F"><b>verdes</b></font> son las ideas que tienes que poder explicar sin mirar.',
        'Tapa la respuesta de cada pregunta de repaso e intenta responder antes de leerla.',
    ]),
], VERDE_CLARO, VERDE))
h.append(PageBreak())

# ================= MAPA =================
h += [P('Mapa general: los 3 pasos del RAG', 'h1'),
      P('RAG significa <b>generación aumentada con recuperación</b>: antes de que el modelo responda, se buscan en la '
        'base de datos los programas que sirven y se le entregan. Es un examen a libro abierto: el modelo solo puede '
        'usar lo que le pasamos.')]
h.append(tabla([
    ['Paso', 'Qué pasa', 'Archivo', 'Bloque'],
    ['0. Configuración', 'Modelos, top-k, umbrales y filtros permitidos', 'config.js', '1'],
    ['1a. Pregunta → vector', 'bge-m3 convierte el texto en 1024 números', 'embeddings.js', '2'],
    ['1b. Pregunta → filtros', 'llama3.2:3b saca ciudad, modalidad, tipo, costo; reglas fijas los validan', 'filtrosSql.js', '3'],
    ['2. Recuperar', 'Una sola consulta SQL: WHERE con filtros + similitud + contraste', 'migración SQL + buscarProgramas', '4 y 5'],
    ['3a. Aumentar', 'Los programas se pegan en el mensaje dentro de &lt;programas&gt;', 'armarContexto + INSTRUCCIONES', '6'],
    ['3b. Generar y controlar', 'El modelo redacta; el código revisa citas, completa o usa respaldo', 'redactar, respuestaAnclada', '7'],
    ['Todo junto', 'Orquesta los pasos y los casos especiales', 'preguntar()', '8'],
    ['Probarlo', 'Script de consola', 'rag_preguntar.js', '9'],
], [34, 66, 46, 24]))
h.append(Spacer(1, 8))
h.append(P('Resumen de lo que cambió hoy', 'h2'))
h.append(tabla([
    ['Commit', 'Problema que se vio', 'Arreglo'],
    ['707a890', 'La consola mostraba la lista de programas y luego la respuesta: parecía doble. Además llama cruzó los '
     'números ([1] con el programa 2) y el control no lo vio.',
     'Una sola respuesta (lista solo con --detalle). El control corta frases también en saltos de línea y cada [n] '
     'debe estar junto a SU nombre.'],
    ['e46a582', 'llama reordenaba los programas.', 'Regla: mismo orden, sin renumerar.'],
    ['3067849', '"me gusta dibujar" daba 1 sola opción aunque la búsqueda trajo 3.',
     'Regla: presentar TODOS. Si se salta alguno, el código lo agrega ("Otras opciones que encontré").'],
    ['9b3d9c3', '"sistemas virtuales": confundía la modalidad con el tema e inventaba una frase de cierre.',
     'Reglas de modalidad y sin frase de resumen; formato fijo de una línea por programa.'],
], [20, 75, 75]))
h.append(Spacer(1, 6))
h.append(P('Fuera del código: Supabase local no arrancaba porque la base guardada tenía otra versión de collation. '
           'Se reindexó y se ejecutó <i>ALTER DATABASE … REFRESH COLLATION VERSION</i> (ver anexo).', 'nota'))
h.append(PageBreak())

# ================= BLOQUE 1: config =================
h += bloque(1, 'Configuración (config.js)', 'Todo lo que define el RAG está en un solo archivo. Si te preguntan '
            '"¿dónde se cambia el top-k o el umbral?", la respuesta siempre es config.js.')
h += codigo(RAG + 'config.js', '// Paso 2: búsqueda híbrida', r'^  \},\s*$')
h += [P('Explicación', 'h2'), *lista([
    f'{c("cantidad: 3")} es el <b>top-k</b>: se devuelven como máximo 3 programas.',
    f'{c("umbral: 0.35")} es la <b>similitud mínima</b> (0 a 1). Se calibró con 23 preguntas reales: la pregunta buena '
    'con menor similitud dio 0.373.',
    f'{c("contrasteMinimo: 0.08")}: cuánto se tiene que <b>despegar</b> un programa de la mediana de todos. Con miles '
    'de programas siempre hay alguno "parecido"; el contraste dice si de verdad destaca.',
])]
h += codigo(RAG + 'config.js', '  filtrosSql: {', r'^    tipo: \{', incluir_fin=False)
h += [*lista([
    'Los filtros son una <b>lista blanca</b>: la IA solo elige <i>valores</i>; el SQL está escrito a mano en la migración. '
    'Nunca se ejecuta SQL que escriba la IA (evita inyección SQL).',
    f'{c("sinonimos")}: "online", "desde casa"… cuentan como Virtual. Un filtro que proponga el modelo solo se acepta '
    'si la pregunta dice el valor o un sinónimo.',
]), idea('config.js separa <b>qué</b> hace el RAG (valores) de <b>cómo</b> lo hace (código). Cambiar el top-k o '
         'el umbral no exige tocar la lógica.')]
h += repaso([
    ('¿Qué pasa si subo el umbral a 0.6?', 'Casi ninguna pregunta pasaría: con bge-m3 las buenas están entre 0.37 y 0.7. '
     'Saldría a menudo "no tenemos programas de eso".'),
    ('¿Por qué se necesitan dos umbrales (similitud y contraste)?', 'Porque una pregunta sin relación puede dar 0.40–0.50 '
     'con TODOS los programas. La similitud sola no la separa; el contraste sí, porque en una buena un programa se despega del resto.'),
    ('¿Por qué no se indexan posgrados?', 'Brota orienta a estudiantes de colegio; un posgrado no les sirve. Son ~6.600 de 14.600.'),
])
h.append(PageBreak())

# ================= BLOQUE 2: embeddings =================
h += bloque(2, 'Embeddings (embeddings.js)', 'Cómo un texto se vuelve una lista de números que representa su significado.')
h += codigo(RAG + 'embeddings.js', 'async function generarEmbeddings')
h += codigo(RAG + 'embeddings.js', 'function textoPrograma')
h += [P('Explicación', 'h2'), *lista([
    f'{c("generarEmbeddings")} manda los textos a Ollama ({c("/api/embed")}) con el modelo <b>bge-m3</b> y recibe un '
    'vector de <b>1024</b> números por texto. Corre local, gratis y sin clave.',
    f'{c("textoPrograma")} arma el texto que representa a cada programa al indexar: nombre, tipo, área legible, '
    'modalidad, institución, ciudad, descripción. Ese texto es el que se compara con la pregunta.',
    f'{c("areaLegible")} cambia códigos como "juridico" por "Derecho y ciencias jurídicas": un texto legible da un mejor embedding.',
    f'{c("llamarOllama")} explica en español si Ollama está cerrado o falta un modelo ({c("ollama pull …")}).',
]), idea('Textos con significado parecido quedan con vectores cercanos: "cuidar enfermos" queda cerca de '
         '"Auxiliar de Enfermería" aunque no compartan palabras. Eso es lo que la búsqueda por palabras no logra.')]
h += repaso([
    ('¿Por qué 1024?', 'Es el tamaño de vector de bge-m3; la columna de la tabla es vector(1024) y tienen que coincidir.'),
    ('¿Qué se convierte en vector: el programa o la pregunta?', 'Los dos. Los programas una vez al indexar (pnpm rag:indexar); '
     'la pregunta en cada consulta.'),
    ('Si cambio de modelo de embeddings, ¿qué hay que hacer?', 'Cambiar dimensiones si es distinto, ajustar la migración y '
     'volver a indexar todos los programas: vectores de modelos distintos no se pueden comparar.'),
])
h.append(PageBreak())

# ================= BLOQUE 3: filtros =================
h += bloque(3, 'Filtros SQL desde la pregunta (filtrosSql.js)', 'Cómo "algo virtual en Medellín" se convierte en '
            'modalidad = Virtual y ciudad = Medellín, sin dejar que el modelo invente filtros.')
h += codigo(RAG + 'filtrosSql.js', 'async function analizarPregunta')
h += [P('Explicación paso a paso', 'h2'), *lista([
    f'{c("obtenerValores()")} trae de la BD los valores reales (modalidades, tipos, ciudades, áreas, hay_costos). Se guardan en caché.',
    'llama3.2:3b recibe un <b>esquema JSON</b> cuyas opciones son esos valores; con temperatura 0 responde solo JSON.',
    f'{c("validarFiltros")} compara sin tildes ni mayúsculas contra la lista blanca: "bogota" = "Bogotá D.C.".',
    f'{c("respaldadoPorPregunta")} borra filtros que nadie pidió (el modelo a veces pone Virtual en "trabajar en el campo").',
    f'{c("filtrosPorPalabras")}: si la pregunta dice literalmente "virtual" o "técnico", se usa aunque el modelo lo haya olvidado.',
    f'{c("filtrosNoDisponibles")}: si pide "Cali" y no hay programas allí, se responde eso en vez de ignorar la ciudad.',
    'Si pidió precio pero la BD no tiene costos (el SNIES no los trae), se quita el filtro y se agrega un aviso.',
    f'{c("fueraDeTema")}: "recomiéndame una película" no es sobre estudiar → respuesta fija sin buscar.',
]), idea('El modelo <b>propone</b>, el código <b>decide</b>. Cada valor que sale del modelo se valida contra la BD '
         'y contra las palabras de la pregunta.')]
h += repaso([
    ('¿Por qué no dejar que el modelo escriba el WHERE?', 'Podría escribir SQL peligroso o inválido. Solo elige valores '
     'de una lista; el SQL es fijo.'),
    ('"Quiero enfermería en Bogotá" → ¿qué filtro sale?', "ciudad = 'Bogotá D.C.' (se reconoce aunque falte \"D.C.\")."),
    ('¿Qué pasa con "algo gratis"?', 'Los programas del SNIES no tienen costo guardado: se quita el filtro y se avisa '
     '"todavía no tenemos los costos de matrícula".'),
])
h.append(PageBreak())

# ================= BLOQUE 4: SQL =================
h += bloque(4, 'La búsqueda híbrida en SQL (match_programas)', 'El corazón de la recuperación: filtros exactos y '
            'significado en UNA sola consulta de PostgreSQL con pgvector.')
h += codigo(SQL, '    with puntajes as (', r'^\$\$;')
h += [P('Explicación', 'h2'), *lista([
    f'{c("puntajes")}: similitud de la pregunta con cada programa activo. {c("&lt;=&gt;")} es la distancia coseno de '
    'pgvector; similitud = 1 − distancia.',
    f'{c("referencia")}: la <b>mediana</b> de esas similitudes = qué tan parecida es la pregunta a "un programa cualquiera". '
    'Se calcula antes de los filtros, así un filtro de ciudad no cambia qué tan destacado es un programa.',
    f'{c("WHERE")}: cada filtro es {c("(filtro is null or columna = filtro)")}: si no se pidió, no filtra.',
    'Se exigen las dos condiciones de significado: similitud ≥ umbral y contraste ≥ contraste_minimo.',
    f'{c("ORDER BY similitud DESC")} + {c("LIMIT")}: los más parecidos primero.',
]), idea('<b>Híbrido</b> = condiciones exactas (WHERE) + parecido de significado (embeddings) en la misma consulta. '
         'Los filtros garantizan "Bogotá"; los embeddings garantizan "enfermería".')]
h += repaso([
    ('¿Qué es el contraste y por qué existe?', 'Similitud del programa menos la mediana de todos. Separa preguntas '
     'buenas (un programa destaca) de preguntas sin relación (todos quedan casi iguales).'),
    ('¿Quién puede ejecutar match_programas?', 'Solo service_role (el backend); se revoca a anon y authenticated.'),
])
h.append(PageBreak())

# ================= BLOQUE 5: buscarProgramas =================
h += bloque(5, 'Recuperar desde Node (buscarProgramas)', 'Cómo el backend llama a la función SQL y limpia los repetidos del SNIES.')
h += codigo(RAG + 'ragProgramas.js', 'async function buscarProgramas')
h += [P('Explicación', 'h2'), *lista([
    'Calcula el vector de la pregunta (o reutiliza uno ya calculado, lo usa rag:demo).',
    'Llama a ' + c("supabase.rpc('match_programas', …)") + ' con el vector, el umbral, el contraste y los filtros.',
    f'Pide {c("cantidad * 5")} porque el SNIES repite filas (mismo programa e institución en varias sedes o registros).',
    'Quita repetidos con la clave nombre|institución y se queda con los 3 primeros.',
]), idea('Por esa limpieza, Remington aparece una sola vez aunque en la BD tenga Ingeniero de Sistemas Virtual, '
         'Presencial y A distancia. Con el filtro Virtual solo entra la fila Virtual.')]
h += repaso([
    ('¿Por qué no pedir solo 3 a la BD?', 'Si dos de los tres fueran el mismo programa repetido, quedarían menos de 3 opciones distintas.'),
])
h.append(PageBreak())

# ================= BLOQUE 6: contexto + instrucciones =================
h += bloque(6, 'Aumentar: contexto e instrucciones', 'Qué ve exactamente el modelo: las reglas (system prompt) y '
            'los programas pegados en el mensaje.')
h += codigo(RAG + 'ragProgramas.js', 'function armarContexto')
h += [P('Ejemplo de lo que recibe el modelo:', 'p')]
h.append(Preformatted('<programas>\n<programa numero="1">\nNombre: Ingeniero de Sistemas\n'
                      'Institución: CORPORACION UNIVERSITARIA REMINGTON (Medellín)\nTipo: Universidad\n'
                      'Modalidad: Virtual\nDuración: 9 semestres\n'
                      'Descripción: Ingeniería de sistemas telemática y afines · Universitaria\n</programa>\n'
                      '...\n</programas>\n\nPregunta del estudiante: algo de sistemas virtual', E['codigo']))
h.append(Spacer(1, 6))
h += codigo(RAG + 'ragProgramas.js', 'const INSTRUCCIONES', r'`;\s*$')
h.append(cambio_hoy('Se agregaron las reglas de las líneas "Presenta TODOS…", "La modalidad … es la forma de estudiar…", '
                    '"No cierres con una frase de resumen…", "No copies los campos…" con el <b>formato de una línea</b>, '
                    'y "mismo orden… No los reordenes ni los renumeres". Antes había una regla "recomienda solo los que '
                    'sirven; ignora los demás", que hacía que llama dejara 1 sola opción.'))
h.append(Spacer(1, 4))
h.append(cambio_hoy('Se probó poner una línea "Cita: [n]" dentro de cada programa del contexto, pero llama3.2:3b '
                    'empezó a <b>copiar los bloques de datos tal cual</b>. Se quitó y se reemplazó por el formato '
                    f'explícito {c("[1] Nombre — Institución (Ciudad), modalidad …: descripción")}. Lección: a un modelo '
                    'pequeño le funciona mejor un <b>ejemplo de salida</b> que más campos en la entrada.'))
h += repaso([
    ('¿Por qué los programas van entre etiquetas &lt;programas&gt;?', 'Para separar claramente los datos de las '
     'instrucciones; las reglas dicen "usa ÚNICAMENTE lo que está en &lt;programas&gt;".'),
    ('¿Por qué "Virtual" es modalidad y no tema?', 'Porque llama escribió "sistemas virtuales", que suena a una carrera '
     'distinta. Virtual es <i>cómo</i> se estudia, no <i>qué</i>.'),
    ('¿Qué hace la temperatura 0.2?', 'Respuestas poco creativas, pegadas a los datos: menos invento.'),
])
h.append(PageBreak())

# ================= BLOQUE 7: control =================
h += bloque(7, 'Generar y controlar la respuesta', 'El modelo redacta, pero el código no le cree: revisa cada cita y, '
            'si algo falla, usa una respuesta armada con los datos de la BD.')
h += codigo(RAG + 'ragProgramas.js', 'async function redactar(')
h += [P('Los cuatro caminos de redactar()', 'h2')]
h.append(tabla([
    ['Situación', 'Qué responde', 'Etiqueta en consola'],
    ['No hay programas', 'Texto fijo + áreas disponibles, sin llamar al modelo', 'respuesta fija (sin modelo)'],
    ['Respuesta no anclada (cita mal, niega, inventa precios)', 'Lista armada con la BD (respuestaDeRespaldo)', 'llama3.2:3b → respaldo'],
    ['Anclada pero se saltó programas', 'La del modelo + "Otras opciones que encontré"', 'llama3.2:3b'],
    ['Anclada y completa', 'La del modelo tal cual', 'llama3.2:3b'],
], [62, 70, 38]))
h.append(Spacer(1, 6))
h += codigo(RAG + 'ragProgramas.js', 'function respuestaAnclada')
h.append(cambio_hoy('Antes la respuesta se cortaba en frases solo con <b>. ! ?</b>. Una lista con viñetas no lleva '
                    'punto, así que las 3 líneas quedaban en una sola "frase" que contenía los 3 nombres: cualquier '
                    '[n] parecía correcto. Ahora se corta también en cada <b>salto de línea</b>.'))
h += codigo(RAG + 'ragProgramas.js', 'function masCercanos')
h.append(cambio_hoy(f'{c("masCercanos")} es nuevo. Para cada [n] mira el texto justo antes y justo después de la cita '
                    'y busca qué nombre de programa queda <b>más cerca</b>. Si el más cercano no es el programa n, la '
                    'respuesta se rechaza. Así se detectó el caso real "[1] Tecnico Profesional en Cocina" cuando el [1] '
                    'era "Profesional en Gastronomia y Cocina". Si varios programas tienen el mismo nombre (3 × '
                    '"Ingeniero de Sistemas"), empatan y cualquiera vale.'))
h += codigo(RAG + 'ragProgramas.js', 'function completarOmitidos')
h.append(cambio_hoy(f'{c("completarOmitidos")} es nuevo: busca qué [n] no citó el modelo y los agrega al final con '
                    f'los datos de la BD (usa {c("lineaPrograma")}, que también usa el respaldo). El estudiante siempre '
                    've las 3 opciones.'))
h.append(Spacer(1, 4))
h.append(idea('<b>Defensa en capas</b>: (1) instrucciones que piden no inventar, (2) control automático de la '
              'respuesta, (3) respaldo con datos reales. Un modelo de 3B parámetros se equivoca; el sistema no.'))
h += repaso([
    ('Da un ejemplo de respuesta que NO pasa el control.', '"Te recomiendo Enfermería en la Universidad de Antioquia [1]" '
     'cuando [1] es otra institución/programa; o "Lo siento, no hay programas. Sin embargo [1]…"; o hablar de "gratis" '
     'cuando ningún programa trae costo.'),
    ('¿Por qué no se rechaza directamente una respuesta incompleta?', 'Porque lo que sí dijo está bien citado; tirarla '
     'sería perder una buena redacción. Se completa con los datos reales.'),
    ('¿Qué pasa si hay ANTHROPIC_API_KEY?', 'Redacta Claude en vez de llama; el mismo control se aplica igual.'),
])
h.append(PageBreak())

# ================= BLOQUE 8: preguntar =================
h += bloque(8, 'Todo junto: preguntar()', 'La función que usa la API y el script. Une los bloques 3, 5, 6 y 7.')
h += codigo(RAG + 'ragProgramas.js', 'async function preguntar')
h += [P('Orden de decisión', 'h2'), *lista([
    '<b>1.</b> Analiza la pregunta (filtros, no disponibles, avisos, fuera de tema).',
    '<b>2.</b> ¿Fuera de tema? → texto fijo "Soy el orientador de Brota…". No busca.',
    '<b>3.</b> ¿Pidió algo que no existe (ciudad sin programas)? → "No hay programas con ciudad Cali…". No busca.',
    '<b>4.</b> Busca (bloque 5) y redacta (bloque 7).',
    '<b>5.</b> Antepone los avisos (p. ej. "no tenemos costos guardados").',
])]
h += repaso([
    ('¿"recomiéndame una película" llega a la base de datos?', 'A la búsqueda de programas no: se corta en el paso 2. '
     'Sí consulta rag_valores_filtros para analizar la pregunta.'),
    ('¿Para qué sirve la opción sinFiltros?', 'Para comparar: busca solo con embeddings, sin WHERE (lo usa la demo).'),
])
h.append(PageBreak())

# ================= BLOQUE 9: script =================
h += bloque(9, 'Probarlo en consola (rag_preguntar.js)', 'Cómo correr el RAG y qué muestra cada opción.')
h += codigo(SCRIPT, '  const { respuesta, programas, filtros, modelo }', r'^\}\s*$')
h.append(cambio_hoy(f'Antes siempre se imprimían los filtros y la lista de programas <b>y además</b> la respuesta, que '
                    f'repetía los mismos programas: parecía una respuesta doble. Ahora sale solo la respuesta; '
                    f'{c("--detalle")} muestra también filtros y programas recuperados.'))
h.append(Spacer(1, 4))
h.append(tabla([
    ['Comando (desde backend/)', 'Qué muestra'],
    ['pnpm rag:preguntar "quiero estudiar cocina"', 'Solo la respuesta final'],
    ['… --detalle', 'Filtros SQL, programas con similitud y contraste, y la respuesta'],
    ['… --solo-busqueda', 'Filtros y programas, sin llamar al modelo que redacta'],
    ['… --sin-filtros', 'Busca solo con embeddings (sin WHERE)'],
    ['pnpm rag:demo', 'Demo explicada paso a paso'],
], [80, 90]))
h.append(PageBreak())

# ================= BLOQUE 10: casos reales =================
h += [P('Bloque 10 · Casos reales de hoy', 'h1'),
      P('Resultados obtenidos con Supabase local y llama3.2:3b después de los cambios. Sirven como ejemplos para la presentación.')]
h.append(tabla([
    ['Pregunta', 'Filtros', 'Qué respondió', 'Por qué'],
    ['recomiéndame una película', '—', 'Texto fijo: "solo te puedo ayudar a encontrar programas…"', 'fueraDeTema (bloque 3)'],
    ['quiero estudiar enfermería en Bogotá', "ciudad = 'Bogotá D.C.'", '3 × Enfermera(o): Fund. Ciencias de la Salud, Libre, El Bosque',
     '"Bogotá" reconocida sin "D.C."'],
    ['quiero estudiar cocina', '—', 'Colegiatura [1], UNITECNAR [2], ECCI [3] en orden',
     'Antes llama cruzaba números; ahora el control lo detecta y llama sigue el orden'],
    ['me gusta dibujar', '—', '3 diseñadores (Bellas Artes, Luis Amigó, Pascual Bravo)', 'Antes salía 1; ahora presenta todos o se completan'],
    ['algo de sistemas virtual', "modalidad = 'Virtual'", '3 × Ingeniero de Sistemas, "modalidad Virtual"',
     'Antes decía "sistemas virtuales" e inventaba un cierre'],
], [38, 30, 56, 46]))
h.append(Spacer(1, 8))
h.append(P('Verificado en la base', 'h2'))
h += lista([
    'Remington, U. de Antioquia y Compensar <b>sí</b> tienen Ingeniero de Sistemas en modalidad Virtual (además de otras modalidades).',
    'La descripción guardada de Diseñador Interactivo (Bellas Artes) es "Artes plásticas visuales y afines · Universitaria".',
    'Las descripciones del SNIES son cortas (área · nivel): por eso las respuestas son sobrias. Es correcto: el modelo no debe agregar detalles que no están.',
])
h.append(PageBreak())

# ================= ANEXO =================
h += [P('Anexo · Levantar el entorno', 'h1')]
h.append(tabla([
    ['Pieza', 'Cómo se abre', 'Cómo se comprueba'],
    ['Ollama', 'Abrir la app Ollama', 'ollama list → bge-m3 y llama3.2:3b'],
    ['Docker', 'Abrir Docker Desktop', 'docker ps'],
    ['Supabase local', 'supabase start (en la raíz del repo)', 'API en http://127.0.0.1:55321'],
], [32, 64, 74]))
h.append(Spacer(1, 6))
h += [P('Si Supabase no arranca por "collation version mismatch"', 'h2'),
      P('Pasa cuando la imagen de Postgres cambia la versión de la librería de idioma. Los datos no se pierden:')]
h.append(Preformatted(
    'supabase start -x storage-api\n'
    'docker exec supabase_db_brota-demo psql -U postgres -d postgres \\\n'
    '  -c "REINDEX DATABASE postgres;" -c "ALTER DATABASE postgres REFRESH COLLATION VERSION;"\n'
    '# repetir con _supabase; template1 con -U supabase_admin (PGPASSWORD=postgres)\n'
    'supabase stop ; supabase start', E['codigo']))
h.append(Spacer(1, 6))
h.append(P('Ojo: si el script se corre sin las variables SUPABASE_URL y SUPABASE_SERVICE_KEY del entorno local, usa la '
           'URL de la nube que está en backend/.env.', 'nota'))


def pie(canvas, doc):
    canvas.saveState()
    canvas.setFont('Arial', 8)
    canvas.setFillColor(GRIS)
    canvas.drawString(20 * mm, 10 * mm, 'RAG de Brota · guía de estudio por bloques')
    canvas.drawRightString(190 * mm, 10 * mm, f'{doc.page}')
    canvas.restoreState()


doc = SimpleDocTemplate(str(SALIDA), pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm,
                        topMargin=18 * mm, bottomMargin=18 * mm,
                        title='RAG de Brota · guía de estudio por bloques', author='Brota')
doc.build(h, onFirstPage=lambda cv, d: None, onLaterPages=pie)
print('OK', SALIDA)

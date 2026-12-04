// ═══════════════════════════════════════════════════════════════════════════
// EL RAZONADOR CLÍNICO
// ═══════════════════════════════════════════════════════════════════════════
// LO QUE FALTABA, MEDIDO EL 27/11/2026
// La clínica tenía dos módulos de IA y el trabajo clínico no era el de ninguno:
//
//   · AIAnalisisEvaluacion — recibe la evaluación completa y bien serializada,
//     pero su pregunta es "sugerí dónde ubicar a la persona dentro del Método
//     Activa Integra": clasifica en restaura/activa/potencia/rinde. Eso es
//     negocio.
//   · AIGeneradorProtocolo — recibía TRES campos (EVA, diagnóstico, objetivos)
//     y devolvía 5-8 ejercicios. Un armador de sesión suelta, que además
//     recibía la fase de NEGOCIO en lugar de la fase clínica y no veía ni uno
//     de los 170 ejercicios de la biblioteca de rehab.
//
// Entre los dos no había nadie que razonara el caso: nadie interpretaba los
// hallazgos, nadie rankeaba hipótesis, nadie decidía si había que confirmar
// antes de programar, nadie definía qué medir para pasar de fase. Manu lo dijo
// así: "la IA no genera planes ni sesiones claras en función de la lesión
// cargada, los criterios de avance no están bien establecidos y no los
// contempla la programación, y el PDF no brinda información suficiente".
// El PDF era pobre porque no tenía qué imprimir.
//
// CÓMO FUNCIONA ESTA CAPA — DOS PASOS, NO UNO
// Decisión de Manu (27/11): primero el análisis, él lo valida o lo corrige, y
// recién entonces se construyen las fases y las sesiones. El motivo es el que
// él mismo escribió en su documento de referencia: la hipótesis todavía no
// está cerrada. Si la IA genera 12 semanas de una sola pasada sobre una
// hipótesis equivocada, son 12 semanas de plan equivocado.
//
//   PASO 1 · promptAnalisisClinico → interpretación, hipótesis rankeadas,
//            qué no dejar pasar, Fase 0 si hace falta, ejes de criterio,
//            qué falta en la evaluación.
//   PASO 2 · promptPlanRehab → fases, sesiones y criterios, SOBRE EL ANÁLISIS
//            YA VALIDADO por él.
import { TESTS_ESP } from "./fisioMedidas.js";
import { REGIONES, REHAB_DB, FASES_REHAB } from "./rehabDB.js";
import { METRICAS, EJES, DIRECCION_ESCALA } from "./fisioCriterios.js";

// Las fases clínicas de rehabilitación. NO son las del Método Activa Integra.
// Manu fue explícito: "criterios de avance de fases (no del método activa
// integra) sino el de rehabilitación".
export const FASES_CLINICAS = [
  { k: 'proteccion',       label: 'Protección',          prot: 'aguda',
    objetivo: 'Bajar irritabilidad sin generar descondicionamiento' },
  { k: 'carga_progresiva', label: 'Carga progresiva',    prot: 'subaguda',
    objetivo: 'Recuperar capacidad de carga del tejido' },
  { k: 'retorno_funcion',  label: 'Retorno a la función', prot: 'cronica',
    objetivo: 'Integrar la carga en las demandas reales de la persona' },
];

// ─── Las pruebas de las regiones evaluadas, con su valor diagnóstico ───────
// Esto es lo que permite rankear hipótesis en serio. Una prueba con 97% de
// sensibilidad y 22% de especificidad (ULTT) sirve para NO descartar; una con
// 96% de especificidad (Apprehension) sirve para confirmar. Sin estos números
// la IA pone "probabilidad alta" porque suena bien.
// Van también las pruebas NO HECHAS, porque son la mitad de la información:
// decirle a la IA qué podría haberse medido y no se midió es lo que le permite
// proponer una batería de confirmación en lugar de inventar certezas.
export function tablaPruebas(regiones = [], testsEsp = {}) {
  const L = [];
  regiones.forEach(rk => {
    const tests = TESTS_ESP[rk] || [];
    if (!tests.length) return;
    L.push(`── ${(REGIONES[rk]?.label || rk).toUpperCase()} ──`);
    tests.forEach(t => {
      const res = ['Derecho', 'Izquierdo'].map(lado => {
        const r = testsEsp[`${rk}::${t.n}_${lado}`] ?? testsEsp[`${t.n}_${lado}`];
        return r ? `${lado[0]}:${r}` : null;
      }).filter(Boolean);
      const nota = testsEsp[`${rk}::${t.n}_nota`] ?? testsEsp[`${t.n}_nota`];
      L.push(
        `${t.n} — ${res.length ? res.join(' ') : 'NO SE HIZO'}` +
        ` · indica: ${t.indica}` +
        ` · estructura: ${t.estructura || '—'}` +
        ` · sens ${t.sens || '?'} / esp ${t.esp || '?'}` +
        (nota ? ` · nota del clínico: "${nota}"` : '')
      );
    });
    L.push('');
  });
  return L.join('\n');
}

// ─── La biblioteca de rehab, para que prescriba de lo que existe ───────────
// Decisión de Manu: solo de la biblioteca, y que avise qué le faltó. Es la
// misma regla que ya usa el lado del gym con sus 434 ejercicios, y es la razón
// por la que el plan de sala sale aplicable y el clínico no: el gym manda su
// catálogo y la clínica mandaba cero.
export function tablaBiblioteca(regiones = []) {
  const L = [];
  const regs = regiones.length ? regiones : Object.keys(REHAB_DB);
  regs.forEach(rk => {
    const porFase = REHAB_DB[rk];
    if (!porFase) return;
    L.push(`── ${(REGIONES[rk]?.label || rk).toUpperCase()} (region="${rk}") ──`);
    Object.entries(porFase).forEach(([faseProt, ejs]) => {
      L.push(`  [${faseProt}] ${FASES_REHAB[faseProt]?.sub || ''}`);
      (ejs || []).forEach(e => L.push(`    ${e.id} | ${e.nombre} | ${e.param || ''}`));
    });
    L.push('');
  });
  return L.join('\n');
}

export function contarBiblioteca(regiones = []) {
  const regs = regiones.length ? regiones : Object.keys(REHAB_DB);
  return regs.reduce((n, rk) =>
    n + Object.values(REHAB_DB[rk] || {}).reduce((m, a) => m + (a || []).length, 0), 0);
}

// ─── Las reglas que valen para los dos pasos ───────────────────────────────
const REGLAS_COMUNES = `
REGLAS QUE NO SE NEGOCIAN
1. NO recalcules ningún número del bloque de hechos. Ya están verificados por
   el sistema. Si un dato tuyo difiere, manda el bloque.
2. "sin medir" / "NO SE HIZO" significa MEDICIÓN PENDIENTE, nunca mal
   resultado. No lo trates como déficit, no lo uses para justificar una fase
   más baja y no lo cuentes como criterio incumplido.
3. Esto es una HIPÓTESIS DE TRABAJO fisioterapéutica, no un diagnóstico
   médico. Decilo. Si hay algo que exige evaluación médica antes de tratar,
   ponelo en "no_dejar_pasar" y no lo escondas en una precaución.
4. El valor diagnóstico de cada prueba está en la tabla: usalo. Una prueba con
   especificidad baja (ej. 22%) NO confirma nada aunque sea positiva — sirve
   para no descartar. Una con especificidad alta (ej. 96%) sí pesa. No digas
   "probabilidad alta" sin apoyarla en qué prueba y con qué especificidad.
5. Escribí para un fisioterapeuta. Nada de rodeos ni de "se recomienda
   consultar a un profesional": el que lee ES el profesional.`;

// ═══════════════════════════════════════════════════════════════════════════
// PASO 1 — EL ANÁLISIS
// ═══════════════════════════════════════════════════════════════════════════
export function promptAnalisisClinico({
  resumenDeterminista = '', regiones = [], testsEsp = {},
  historial = [], ctxReglasTexto = '', faseRehabActual = '',
}) {
  const ejes = Object.entries(EJES).map(([k, v]) => `"${k}" (${v.label})`).join(', ');
  const metricasAuto = Object.entries(METRICAS).filter(([, m]) => m.auto)
    .map(([k, m]) => `"${k}": ${m.label} — necesita ${m.pide}`).join('\n  ');
  const metricasManual = Object.entries(METRICAS).filter(([, m]) => !m.auto)
    .map(([k, m]) => `"${k}": ${m.label}`).join('\n  ');

  return `Sos el fisioterapeuta de referencia de FisioActiva Colonia y tenés que razonar este caso antes de programar nada. No armes todavía el plan de ejercicios: eso es el paso siguiente, y recién después de que el clínico valide tu análisis.

${'='.repeat(70)}
HECHOS YA CALCULADOS POR EL SISTEMA — SON DEFINITIVOS
${'='.repeat(70)}
${resumenDeterminista}
${'='.repeat(70)}

PRUEBAS ESPECIALES DISPONIBLES, SU RESULTADO Y SU VALOR DIAGNÓSTICO
(las que dicen NO SE HIZO son las que podrías pedir para confirmar)
${tablaPruebas(regiones, testsEsp)}

FASE CLÍNICA DE REHABILITACIÓN REGISTRADA HOY: ${faseRehabActual || 'no registrada'}
(protección / carga progresiva / retorno a la función — NO es la fase del
Método Activa Integra, que es clasificación de negocio y acá no se usa)
${historial.length ? `\nSESIONES PREVIAS:\n${historial.map(h => '· ' + h).join('\n')}` : ''}
${ctxReglasTexto}${REGLAS_COMUNES}

QUÉ TENÉS QUE PRODUCIR
Un razonamiento clínico, no un listado. Concretamente:

· Interpretá los hallazgos por sistema o región, diciendo qué leés en ellos.
· Rankeá las hipótesis. Puede haber una o varias, y pueden convivir. Para cada
  una: qué la sostiene, qué la debilita, y cómo se confirmaría. La probabilidad
  tiene que estar apoyada en pruebas con su especificidad, no en intuición.
· Si hay algo que NO se puede dejar pasar antes de tratar (banderas rojas,
  dolor que sugiere origen no musculoesquelético, síntomas neurológicos
  progresivos), decilo primero y con qué derivar.
· FASE 0 — proponé una fase de confirmación clínica SOLO SI las señales la
  justifican: hipótesis que compiten, dolor regional amplio, banderas neurales,
  o hallazgos que no cierran entre sí. Si el caso es claro, poné
  "fase0": null y arrancá directo: no metas una fase de confirmación por
  prolijidad, porque cuesta sesiones de las que el paciente contrató.
· Proponé los EJES DE CRITERIO de avance de fase para ESTE caso. Vos elegís
  cuáles aplican —un caso con componente neural no se mide con los mismos ejes
  que un esguince— pero cada criterio tiene que venir con umbral concreto y
  medible, porque el sistema los evalúa solo contra la evaluación guardada.
· Decí qué le falta a la evaluación para poder sostener o descartar tus
  hipótesis.

Respondé ÚNICAMENTE con este JSON:
{
  "lectura_global": "la formulación del caso en 3-5 líneas, como se la contarías a un colega: qué cuadro es, qué lo explica, y qué queda abierto",
  "interpretacion": [
    {
      "sistema": "nombre de la región o el sistema (ej: Hombro, Componente neural, Complejo codo-muñeca-mano)",
      "hallazgos": ["el hallazgo concreto, con su número o su resultado"],
      "lectura": "qué significan juntos esos hallazgos, 2-3 líneas. Acá es donde decís si una prueba positiva alcanza para afirmar algo o no, y por qué"
    }
  ],
  "hipotesis": [
    {
      "n": 1,
      "titulo": "la hipótesis en una línea",
      "probabilidad": "alta" | "moderada-alta" | "moderada" | "baja",
      "fundamento": "por qué esa probabilidad, nombrando las pruebas y su especificidad",
      "a_favor": ["qué la sostiene"],
      "en_contra": ["qué la debilita o qué falta para sostenerla"],
      "como_confirmar": ["qué prueba o medición la confirmaría o la descartaría"]
    }
  ],
  "no_dejar_pasar": [
    {
      "que": "qué hay que descartar o vigilar",
      "por_que": "en qué dato de la evaluación te apoyás",
      "derivar_si": "con qué signos se deriva y a quién"
    }
  ],
  "fase0": null,
  "criterios_propuestos": [
    {
      "eje": uno de: ${ejes},
      "que": "qué se mide, en palabras, como se va a leer en el informe del paciente",
      "metrica": "una de las de abajo",
      "ref": "según lo que pida la métrica",
      "region": "clave de región",
      "lado": "derecho" | "izquierdo" | "bilateral" | null,
      "operador": ">=" | "<=" | "==" | "negativo",
      "umbral": número,
      "porque": "por qué ESTE criterio en ESTE caso, 1 línea",
      "obligatorio": true
    }
  ],
  "faltantes_evaluacion": [
    { "que": "qué medir o registrar", "por_que": "qué hipótesis permite sostener o descartar" }
  ],
  "advertencia": "la salvedad de que es una hipótesis de trabajo y qué queda sin cerrar"
}

Si proponés Fase 0, "fase0" tiene esta forma en lugar de null:
{
  "necesaria": true,
  "por_que": "qué señal concreta la justifica",
  "sesiones": 1 o 2,
  "bateria": [ { "area": "Cervical", "pruebas": ["nombre de la prueba"] } ],
  "que_decide": "qué vas a saber después de esta fase que hoy no sabés"
}

MÉTRICAS QUE EL SISTEMA EVALÚA SOLO (preferí estas: son las exigibles)
  ${metricasAuto}

MÉTRICAS QUE TIENE QUE CONFIRMAR EL CLÍNICO A MANO (usalas solo cuando no hay
forma de medirlo con lo que la evaluación guarda)
  ${metricasManual}

DIRECCIÓN DE LAS ESCALAS — si invertís el operador, el criterio pide lo
contrario de lo que buscás:
  ${Object.entries(DIRECCION_ESCALA).map(([k, v]) => `${k}: ${v}`).join(' · ')}

Entre 2 y 6 criterios. Cada uno con umbral real: un criterio sin umbral no se
puede exigir y el sistema lo marca como pendiente para siempre.

EL UMBRAL SE PONE MIRANDO EL VALOR DE HOY, que está en el bloque de hechos.
Si la prensión del lado afectado está al 67% del sano, pedir ≥90% para salir
de la PRIMERA fase es poner una meta de alta como si fuera un escalón: nadie
la cumple y el paciente queda trabado. Escaloná: el umbral de cada fase tiene
que ser alcanzable desde donde la persona está hoy, y el de la última fase es
el del alta. Si la métrica figura como "sin medir", no inventes un umbral
sobre ella: pedí la medición en "faltantes_evaluacion".`;
}

// ═══════════════════════════════════════════════════════════════════════════
// PASO 2 — ENRIQUECER EL PLAN QUE YA ARMÓ EL MOTOR
// ═══════════════════════════════════════════════════════════════════════════
// LO QUE ESTABA MAL EN MI PRIMERA VERSIÓN (corregido el 04/12/2026)
// La primera versión le pedía a la IA que inventara el plan entero: fases,
// semanas, cantidad de sesiones. Eso era construir al lado del motor que ya
// existe, no encima de él. Y además lo guardaba en `propuesta_ia`, una
// columna que la pantalla de planes NO LEE, así que el programa quedaba
// invisible: Manu lo reportó como "no había quedado funcionando bien" y tenía
// razón — en una semana se guardaron cero programas y no hubo un solo error.
//
// LO QUE HACE AHORA
// El motor determinista decide lo que sabe decidir con fundamento biológico:
// el horizonte según el tejido, el reparto de fases, el techo de EVA de cada
// fase, la dosis por tercio y el tope de sesiones contratadas. Eso no se
// toca: son plazos de curación, no opiniones.
//
// La IA aporta lo que el motor no puede: elegir QUÉ ejercicios de la
// biblioteca van en cada fase de cada región para ESTE caso, y convertir los
// criterios de salida —que hoy son frases sueltas— en criterios medibles con
// umbral. El resultado se funde dentro de `fases_detalle`, que es lo que la
// pantalla de planes ya dibuja y deja editar.
// ─── UNA REGIÓN POR LLAMADA ────────────────────────────────────────────────
// MEDIDO EL 04/12/2026 EN EL NAVEGADOR DE MANU
// La primera versión mandaba TODO junto: la biblioteca entera de todas las
// regiones, 8000 tokens de salida, y un modelo que razona antes de contestar.
// Resultado: 87 segundos con una rueda girando y ni un cartel. Manu lo
// reportó como "la IA no responde", y tenía toda la razón desde su lado: 87
// segundos sin señal es indistinguible de estar colgado.
//
// Ahora `soloRegion` acota el pedido a una región: el prompt baja a una
// fracción, la respuesta llega en una fracción del tiempo, y la pantalla
// puede mostrar "región 1 de 2" en lugar de no mostrar nada. El trabajo total
// es parecido, pero deja de ser un bloque opaco.
export function promptEnriquecerPlan({
  plan, analisis = null, resumenDeterminista = '', regiones = [],
  ctxReglasTexto = '', ocupacion = '', deporte = '', objetivoPaciente = '',
  soloRegion = null,
}) {
  const a = analisis || {};
  const detalle = (plan?.fases_detalle || [])
    .filter(d => !soloRegion || d.region === soloRegion)
    .map(d => {
    const fases = (d.fases || []).map(f =>
      `    · fase "${f.fase}" (${f.label}) — semanas ${f.semanaDesde} a ${f.semanaHasta} (${f.semanas} sem)\n` +
      `      objetivo: ${f.objetivo || '—'}\n` +
      `      ejercicios que puso el motor desde el catálogo: ${(f.ejercicios || []).map(e => e.nombre).join(', ') || '(ninguno)'}\n` +
      `      criterios de salida actuales, como frases: ${(f.criterios || []).join(' | ') || '(ninguno)'}`
    ).join('\n');
    return `  REGIÓN "${d.region}"${d.tejido ? ` · tejido: ${d.tejido}` : ''}` +
           `${d.eva != null ? ` · EVA ${d.eva}/10` : ''}${d.romPct != null ? ` · ROM ${d.romPct}%` : ''}\n` +
           `  objetivo declarado: ${d.objetivo || '—'}\n${fases}`;
  }).join('\n\n');

  const hip = (a.hipotesis || []).map(h =>
    `${h.n}. [${h.probabilidad}] ${h.titulo} — ${h.fundamento}`).join('\n');

  return `${soloRegion ? `TRABAJÁS SOLO SOBRE LA REGIÓN "${soloRegion}". Las demás regiones de este paciente las resuelve otra llamada: no las menciones ni las incluyas en tu respuesta.\n\n` : ''}El plan de rehabilitación de este paciente YA ESTÁ ARMADO por el motor clínico: el horizonte, las semanas, el reparto de fases y el presupuesto de sesiones ya están decididos según el tejido evaluado. Tu trabajo NO es rehacerlo.

Tu trabajo es DOS cosas, y solo esas dos:
  A) elegir qué ejercicios de la biblioteca van en cada fase de cada región, para ESTE caso
  B) convertir los criterios de salida de cada fase, que hoy son frases sueltas, en criterios MEDIBLES con umbral

${'='.repeat(70)}
EL PLAN QUE YA EXISTE — NO CAMBIES SEMANAS, FASES NI CANTIDADES
${'='.repeat(70)}
${plan?.nombre || ''} · ${plan?.semanas || '?'} semanas · ${plan?.sesiones_presupuestadas || '?'} sesiones presupuestadas

${detalle || '(sin detalle de fases)'}
${'='.repeat(70)}

${a.lectura_global ? `ANÁLISIS CLÍNICO YA VALIDADO POR EL FISIOTERAPEUTA
LECTURA GLOBAL: ${a.lectura_global}
${hip ? `HIPÓTESIS:\n${hip}` : ''}
${(a.no_dejar_pasar || []).length ? `NO DEJAR PASAR: ${a.no_dejar_pasar.map(x => x.que).join(' · ')}` : ''}
${'='.repeat(70)}
` : ''}
HECHOS DEL PACIENTE
${resumenDeterminista}

CONTEXTO PARA LA ÚLTIMA FASE
Ocupación: ${ocupacion || 'no registrada'}
Deporte / actividad: ${deporte || 'no registrado'}
Objetivo del paciente: ${objetivoPaciente || 'no registrado'}
Si la ocupación es parte del problema, también es parte del objetivo: la fase de retorno a la función tiene que entrenar esas demandas y no ejercicio terapéutico genérico.

${'='.repeat(70)}
BIBLIOTECA DE EJERCICIOS DE REHABILITACIÓN — ELEGÍ SOLO DE ACÁ
${'='.repeat(70)}
${tablaBiblioteca(soloRegion ? [soloRegion] : regiones)}
${'='.repeat(70)}

REGLA DE LA BIBLIOTECA (no negociable)
Cada ejercicio que elijas tiene que llevar el "id" exacto de la lista. Si el
protocolo necesita algo que NO está, NO lo inventes: ponelo en
"faltan_en_biblioteca". Un plan con ejercicios inventados no se puede ejecutar
en sala, porque el fisio abre la ficha y no hay nada.
${ctxReglasTexto}${REGLAS_COMUNES}

Respondé ÚNICAMENTE con este JSON:
{
  "por_region": [
    {
      "region": "la clave de región, igual a la de arriba",
      "fases": [
        {
          "fase": "proteccion" | "carga_progresiva" | "retorno_funcion",
          "ejercicios": [
            { "id": "el id EXACTO de la biblioteca", "param": "series×reps · descanso · RPE o hold", "nota": "el ajuste para ESTE paciente, o vacío" }
          ],
          "criterios": [
            {
              "eje": "dolor" | "neural" | "rom" | "fuerza" | "funcion" | "carga" | "clinico",
              "que": "qué se mide, en palabras, como se lee en el informe del paciente",
              "metrica": "una de las de abajo",
              "ref": "según lo que pida la métrica",
              "lado": "derecho" | "izquierdo" | "bilateral" | null,
              "operador": ">=" | "<=" | "==" | "negativo",
              "umbral": número,
              "porque": "por qué ESTE criterio en ESTE caso, 1 línea",
              "obligatorio": true
            }
          ],
          "porque_estos_ejercicios": "1-2 líneas: qué buscás en esta fase de esta región"
        }
      ]
    }
  ],
  "faltan_en_biblioteca": [ { "nombre": "...", "para_que": "...", "region": "...", "fase": "..." } ],
  "educacion_paciente": ["qué tiene que entender el paciente, en lenguaje de paciente"],
  "dosis_fuera_de_sesion": "qué hace entre sesiones, y qué exposición tiene que bajar",
  "razonamiento": "por qué estas elecciones y no otras, 3-4 líneas apoyadas en el análisis"
}

MÉTRICAS QUE EL SISTEMA EVALÚA SOLO (preferí estas: son las exigibles)
  ${Object.entries(METRICAS).filter(([, m]) => m.auto)
     .map(([k, m]) => `"${k}": ${m.label} — necesita ${m.pide}`).join('\n  ')}

MÉTRICAS QUE CONFIRMA EL CLÍNICO A MANO (solo cuando no hay forma de medirlo)
  ${Object.entries(METRICAS).filter(([, m]) => !m.auto)
     .map(([k, m]) => `"${k}": ${m.label}`).join('\n  ')}

DIRECCIÓN DE LAS ESCALAS — con el operador invertido el criterio pide lo
contrario de lo que buscás:
  ${Object.entries(DIRECCION_ESCALA).map(([k, v]) => `${k}: ${v}`).join(' · ')}

Entre 2 y 4 criterios por fase, y entre 4 y 8 ejercicios por fase. Cada
criterio con umbral real: uno sin umbral no se puede exigir y el sistema lo
marca pendiente para siempre.

UNA FASE DE PROTECCIÓN NO ES UNA FASE DE CARGA CON MENOS PESO. En protección
se baja la irritabilidad sin descondicionar: isométricos, movilidad, control.
En carga progresiva se recupera capacidad del tejido. En retorno a la función
se entrena la demanda real de la persona. Elegí en consecuencia.`;
}

// ─── Fundir la salida de la IA dentro del plan del motor ───────────────────
// EL ERROR QUE ESTO EVITA (04/12/2026)
// Mi primera versión guardaba el programa en `propuesta_ia`, una columna que
// la pantalla de planes no lee. El programa quedaba guardado e invisible: el
// peor resultado posible, porque parece que funcionó.
// Esto escribe adentro de `fases_detalle`, que es lo que esa pantalla ya
// dibuja y deja editar, y respeta la forma que el motor ya usa para que la
// grilla, el puente con el gimnasio y el PDF sigan andando sin cambios.
export function fusionarPlanConIA(plan, salida, regiones = [], soloRegion = null) {
  if (!plan || !salida) return { plan, cambios: 0, fantasmas: [], avisos: ['Sin salida de la IA: el plan queda como lo armó el motor'] };

  const validos = new Set();
  (regiones.length ? regiones : Object.keys(REHAB_DB)).forEach(rk =>
    Object.values(REHAB_DB[rk] || {}).forEach(arr => (arr || []).forEach(e => validos.add(e.id))));

  const fantasmas = [];
  const avisos = [];
  let cambios = 0;

  const porRegion = new Map((salida.por_region || []).map(r => [r.region, r]));
  const fases_detalle = (plan.fases_detalle || []).map(d => {
    const ia = porRegion.get(d.region);
    if (!ia) {
      // `soloRegion` quiere decir que esta llamada cubría UNA región a
      // propósito: las demás las resuelve otra llamada, así que callar es lo
      // correcto. Avisar acá llenaría la pantalla de advertencias falsas.
      if (!soloRegion) avisos.push(`La IA no devolvió nada para ${d.region}: esa región queda con lo del motor`);
      return d;
    }
    const porFase = new Map((ia.fases || []).map(f => [f.fase, f]));
    return {
      ...d,
      fases: (d.fases || []).map(f => {
        const fia = porFase.get(f.fase);
        if (!fia) { avisos.push(`Sin propuesta para ${d.region} en fase ${f.fase}`); return f; }

        // Los ejercicios: solo los que existen de verdad.
        const ejercicios = (fia.ejercicios || []).map(e => {
          if (!validos.has(e.id)) { fantasmas.push({ id: e.id, region: d.region, fase: f.fase }); return null; }
          const cat = ejercicioDeBiblioteca(e.id);
          return {
            id: e.id, nombre: cat?.nombre || e.id, origen: 'ia',
            fase: f.fase, region: d.region,
            param: e.param || cat?.param || '',
            notas: e.nota || '',
          };
        }).filter(Boolean);

        // Si no sobrevivió ninguno, se deja lo del motor antes que una fase
        // vacía: una fase sin ejercicios no se puede dar en sala.
        if (!ejercicios.length) {
          avisos.push(`${d.region} / ${f.fase}: ningún ejercicio de la IA era válido, queda lo del catálogo`);
          return { ...f, criterios_ia: fia.criterios || [], porque: fia.porque_estos_ejercicios || '' };
        }
        cambios++;
        return {
          ...f,
          ejercicios,
          // Las frases del motor se conservan en `criterios_texto`: son el
          // respaldo legible si alguien borra los criterios medibles, y es lo
          // que la pantalla venía mostrando.
          criterios_texto: f.criterios || [],
          criterios: fia.criterios || [],
          porque: fia.porque_estos_ejercicios || '',
        };
      }),
    };
  });

  return {
    plan: {
      ...plan, fases_detalle,
      educacion_paciente: salida.educacion_paciente || [],
      dosis_fuera_de_sesion: salida.dosis_fuera_de_sesion || '',
      faltan_en_biblioteca: salida.faltan_en_biblioteca || [],
      notas: [plan.notas, salida.razonamiento].filter(Boolean).join('\n\n'),
    },
    cambios, fantasmas, avisos,
  };
}

// ─── Control de lo que devuelve la IA en el paso 2 ─────────────────────────
// La regla de la biblioteca hay que verificarla, no confiarla: si la IA
// devuelve un id que no existe, el plan se abre en sala con un ejercicio
// fantasma y el fisio queda mirando una línea vacía con un paciente adelante.
export function validarPlanContraBiblioteca(plan, regiones = []) {
  const validos = new Set();
  (regiones.length ? regiones : Object.keys(REHAB_DB)).forEach(rk =>
    Object.values(REHAB_DB[rk] || {}).forEach(arr =>
      (arr || []).forEach(e => validos.add(e.id))));

  const fantasmas = [];
  let total = 0;
  (plan?.fases || []).forEach(f =>
    (f.sesiones_detalle || []).forEach(s =>
      (s.bloques || []).forEach(b =>
        (b.ejercicios || []).forEach(e => {
          total++;
          if (!validos.has(e.id)) fantasmas.push({ id: e.id, fase: f.k, sesion: s.n });
        }))));

  return {
    ok: fantasmas.length === 0,
    total, fantasmas,
    mensaje: fantasmas.length
      ? `${fantasmas.length} de ${total} ejercicios no existen en la biblioteca: ${fantasmas.map(f => f.id).join(', ')}. Regenerá el plan.`
      : `Los ${total} ejercicios existen en la biblioteca.`,
  };
}

// ─── El nombre de un ejercicio a partir de su id ───────────────────────────
// El programa guarda ids (que son lo que se valida contra la biblioteca) pero
// la pantalla y el PDF tienen que mostrar nombres: un fisio no lee "rc_a01".
// Se arma un índice una sola vez y no en cada render, porque esto se llama una
// vez por ejercicio por sesión por fase y son cientos de llamadas.
const INDICE_EJ = (() => {
  const m = new Map();
  Object.entries(REHAB_DB).forEach(([rk, porFase]) =>
    Object.entries(porFase || {}).forEach(([fase, arr]) =>
      (arr || []).forEach(e => m.set(e.id, { ...e, region: rk, fase }))));
  return m;
})();

export const ejercicioDeBiblioteca = (id) => INDICE_EJ.get(id) || null;

export const nombreDeEjercicio = (id) => {
  const e = INDICE_EJ.get(id);
  // Si el id no existe, se dice: así el fantasma se ve en pantalla en lugar de
  // aparecer como una línea en blanco que nadie entiende.
  return e ? e.nombre : `⚠ ${id} (no está en la biblioteca)`;
};

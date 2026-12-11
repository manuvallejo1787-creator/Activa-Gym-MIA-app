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
import { METRICAS, EJES, DIRECCION_ESCALA, medicionesQuePide } from "./fisioCriterios.js";
import { ESTRATEGIA, ORDEN_ESTRATEGIA, esEstrategia, esNegocio, etiqueta, claveCatalogo } from "./fases.js";
import { DOSIS_FASE } from "./planClinicoMotor.js";
// Los bloques de la sesión y el catálogo de técnicas: la IA tiene que saber
// que una sesión son bloques en orden y qué técnica hay disponible en cada
// uno. Sin esto devolvía una lista plana de ejercicios, que es de lo que se
// quejó Manu.
import { BLOQUES, BLOQUE, catalogoParaPrompt, tecnicaPorId, bloqueDeEjercicio } from "./bloquesSesion.js";
// EL PROTOCOLO MANDA EL ESQUELETO (11/12/2026). Manu lo eligió así: fases,
// duraciones, criterios de pase y qué bloques van los pone el protocolo; el
// razonador elige el contenido adentro y, si quiere apartarse, lo justifica y
// queda anotado.
import { protocoloPara, esqueletoDe, desviosDelProtocolo } from "./protocolos.js";

// Las fases clínicas de rehabilitación. NO son las del Método Activa Integra.
// Manu fue explícito: "criterios de avance de fases (no del método activa
// integra) sino el de rehabilitación".
// Esta era la CUARTA lista de las mismas tres fases. Ahora se arma desde
// fases.js: la clave, la etiqueta y la clave de catálogo salen de allá, y acá
// solo queda el objetivo clínico de cada una, que es lo propio de este módulo.
const OBJETIVO_DE_FASE = {
  proteccion:       'Bajar irritabilidad sin generar descondicionamiento',
  carga_progresiva: 'Recuperar capacidad de carga del tejido',
  retorno_funcion:  'Integrar la carga en las demandas reales de la persona',
};
export const FASES_CLINICAS = ORDEN_ESTRATEGIA.map(k => ({
  k, label: ESTRATEGIA[k].label, prot: claveCatalogo(k), objetivo: OBJETIVO_DE_FASE[k],
}));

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

// ─── LO QUE EL SISTEMA YA RESOLVIÓ POR REGIÓN ─────────────────────────────
// Esto es nuevo (08/12) y es la mitad del arreglo. Antes el razonador recibía
// UNA fase para toda la evaluación, y encima derivada de la fase comercial.
// Ahora recibe, por región, el tejido, hace cuánto empezó, en qué fase está
// ese tejido y qué estrategia propone — más el motivo cuando el clínico se
// apartó de la propuesta. La IA no tiene que deducir nada de esto: ya está
// decidido con fundamento biológico, y su trabajo empieza después.
export function tablaRegiones(porRegion = []) {
  if (!porRegion.length) return '(sin regiones resueltas)';
  return porRegion.map(r => {
    const L = [`── ${(r.label || r.region).toUpperCase()} ──`];
    L.push(r.tejido
      ? `Tejido / hipótesis de trabajo: ${r.tejido}`
      : `Tejido / hipótesis de trabajo: TODAVÍA NO HAY. El clínico no se decidió por una. PROPONÉ VOS cuál es la más probable para esta región, con qué la sostiene, y qué test la confirmaría.`);
    if (r.plazo) L.push(`Plazo biológico de ese tejido: ${r.plazo.semanas[0]} a ${r.plazo.semanas[1]} semanas — ${r.plazo.nota}`);
    L.push(`Hace cuánto empezó: ${r.rangoLabel || 'no se sabe'}`);
    L.push(`Fase de tejido: ${r.faseTejidoLabel || 'sin determinar'}${r.motivoFase ? ` (${r.motivoFase})` : ''}`);
    if (r.faseAmbigua) L.push('⚠ La fase cae en el borde de dos: confirmala o pedí el dato que falta.');
    if (r.estrategia) {
      L.push(`ESTRATEGIA QUE RIGE: ${r.estrategiaLabel}${r.desacoplada ? ' — LA FIJÓ EL CLÍNICO, apartándose de la propuesta' : ' (propuesta por la fase de tejido)'}`);
      if (r.desacoplada && r.motivoDesacople) L.push(`Motivo escrito por el clínico: "${r.motivoDesacople}"`);
    } else {
      L.push(`ESTRATEGIA: sin fijar — ${r.aviso || 'faltan datos'}`);
    }
    return L.join('\n');
  }).join('\n\n');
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
  historial = [], ctxReglasTexto = '', porRegion = [],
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

${'='.repeat(70)}
LO QUE EL SISTEMA YA RESOLVIÓ POR REGIÓN — NO LO VUELVAS A DEDUCIR
${'='.repeat(70)}
${tablaRegiones(porRegion)}
${'='.repeat(70)}

${(() => {
  // ─── EL PROTOCOLO DEL CENTRO (11/12/2026) ──────────────────────────────
  // Manu eligió que el protocolo mande el ESQUELETO: fases, duraciones,
  // criterios de pase y qué bloques van. El razonador elige el contenido
  // adentro y, si se aparta, lo justifica y queda anotado.
  const conProtocolo = (porRegion || []).map(r => {
    const { protocolo, motivo } = protocoloPara(r.region, r.tejido);
    if (!protocolo) {
      return `REGIÓN ${String(r.region).toUpperCase()}: SIN PROTOCOLO CARGADO.\n${motivo}\nArmá vos las fases, y explicá por qué cada una dura lo que dura.`;
    }
    const e = esqueletoDe(protocolo);
    return `REGIÓN ${String(r.region).toUpperCase()} — PROTOCOLO: ${e.nombre}
Duración total del programa: ${e.duracionTotal} semanas · ${e.duracionEvidencia.nivel.label}
Primera línea según la evidencia: ${e.primeraLinea}
${e.fases.map(f => `  · ${f.label} — ${f.semanas} semanas (ORIENTATIVAS) — ${f.objetivo}
      criterios de pase: ${f.criterios.map(c => `${c.que} ${c.operador} ${c.umbral} [${c.evidenciaEtiqueta.nivel.label}]`).join(' · ')}`).join('\n')}
OJO: ${e.ojo}`;
  }).join('\n\n');

  return `${'='.repeat(70)}
EL PROTOCOLO DEL CENTRO — ESTE ES EL ESQUELETO QUE TENÉS QUE DESARROLLAR
${'='.repeat(70)}
${conProtocolo}

CÓMO SE USA
Las semanas de cada fase son ORIENTATIVAS: sirven para presupuestar sesiones.
La fase NO se cierra porque pasaron las semanas, se cierra cuando se cumplen
sus criterios medidos. Ningún ensayo prueba cuánto dura cada fase; lo que los
ensayos prueban son programas completos. Por eso la duración total puede
tener respaldo y el reparto entre fases es criterio clínico, siempre.

PODÉS APARTARTE DEL PROTOCOLO, PERO TENÉS QUE DECIR POR QUÉ.
· Cambiás la duración de una fase → "porque_cambia_la_duracion".
· Cambiás o sacás criterios de pase → "porque_cambian_los_criterios".
· Agregás o sacás una fase → "porque".
Un desvío justificado se acepta y queda registrado con el plan. Uno sin
justificar le aparece al fisioterapeuta marcado como tal.
QUITAR CRITERIOS DE PASE ES EL DESVÍO MÁS PELIGROSO: deja la fase
cerrándose por calendario, y eso le da el alta a un tejido que no está listo.
${'='.repeat(70)}
`;
})()}

Cada región tiene SU tejido, SU tiempo de evolución y SU estrategia. Un mismo
paciente puede estar en protección de una región y en carga progresiva de otra
al mismo tiempo: eso no es un error, es lo que pasa en la camilla.

Las estrategias son: ${ORDEN_ESTRATEGIA.map(k => `"${k}" (${ESTRATEGIA[k].label})`).join(', ')}.
NO existen "restaura", "activa", "potencia" ni "rinde" en este razonamiento:
son clasificación comercial del Método Activa Integra y acá no se usan. Si las
nombrás, la respuesta se descarta.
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
· Decí qué le falta a la evaluación para poder sostener o descartar tus
  hipótesis.
· Y después, UNA PROPUESTA DE PLAN. Esto es nuevo y es la mitad de tu trabajo:
  para cada región, desde qué estrategia arranca y qué fases vienen después,
  con el objetivo de cada una en una línea medible, cuántas semanas estimás, y
  QUÉ HAY QUE MEDIR PARA PASAR A LA SIGUIENTE.
  Los criterios van ADENTRO de su fase, no en una lista aparte. Esa es la
  regla que hace que la reevaluación periódica sea exactamente lo que los
  criterios de esa fase necesitan, sin una segunda lista que mantener.
  Vos elegís qué ejes aplican —un caso con componente neural no se mide con
  los mismos ejes que un esguince— pero cada criterio tiene que venir con
  umbral concreto, porque el sistema los evalúa solo contra la evaluación
  guardada.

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
  "propuesta_plan": {
    "regiones": [
      {
        "region": "clave de la región, igual a la de arriba",
        "para_el_paciente": {
          "que_encontramos": "2 o 3 líneas EN SEGUNDA PERSONA explicándole a la persona qué le pasa, en el idioma con el que ella lo contaría. Sin nombres de diagnóstico, sin porcentajes, sin probabilidades, sin la palabra hipótesis. Si todavía no sabés qué es, decí qué SÍ sabés: qué movimiento le duele, qué lo empeora, qué lo calma",
          "como_empezamos": "1 o 2 líneas: qué vamos a hacer primero y por qué, en sus palabras"
        },
        "fase_partida": una de: ${ORDEN_ESTRATEGIA.map(k => `"${k}"`).join(' | ')},
        "coincide_con_la_estrategia_que_rige": true | false,
        "por_que_me_aparto": "solo si pusiste false: qué hallazgo lo justifica. Si pusiste true, dejalo en null",
        "fases": [
          {
            "fase": una de: ${ORDEN_ESTRATEGIA.map(k => `"${k}"`).join(' | ')},
            "objetivo": "una línea, medible, como se la decís al paciente",
            "semanas_estimadas": número,
            "porque_cambia_la_duracion": "SÓLO si te apartás de las semanas del protocolo: por qué, 1 línea",
          "porque_cambian_los_criterios": "SÓLO si cambiás o sacás criterios de pase del protocolo: por qué, 1 línea",
          "no_hacer": ["las contraindicaciones de ESTE caso en ESTA fase, no las generales"],
            "criterios": [
              {
                "eje": uno de: ${ejes},
                "que": "qué se mide, en palabras, como se va a leer en el informe del paciente",
                "metrica": "una de las de abajo",
                "ref": "según lo que pida la métrica",
                "region": "clave de región",
                "lado": "derecho" | "izquierdo" | "bilateral" | null,
                "operador": ">=" | "<=" | "==" | "negativo",
                "umbral": número,
                "porque": "por qué ESTE criterio en ESTA fase de ESTE caso, 1 línea",
                "obligatorio": true
              }
            ]
          }
        ]
      }
    ],
    "orden_de_prioridad": "qué región se trabaja primero y por qué, en 1-2 líneas",
    "duracion_total_semanas": número
  },
  "faltantes_evaluacion": [
    { "que": "qué medir o registrar",
      "por_que": "a cuál de TUS hipótesis de arriba sostiene o descarta, nombrándola, o de qué criterio de avance va a salir",
      "region": "para qué región de las evaluadas" }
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

Entre 2 y 5 criterios POR FASE. Cada uno con umbral real: un criterio sin
umbral no se puede exigir y el sistema lo marca como pendiente para siempre.

La PRIMERA fase de cada región tiene que ser la estrategia que ya rige para
esa región (está en el bloque de arriba). Apartarte de eso solo con
"coincide_con_la_estrategia_que_rige": false y el motivo escrito. Las fases
siguientes van en orden: ${ORDEN_ESTRATEGIA.join(' → ')}. No se saltean, y no
se repite una fase ya pasada.

Cubrí TODAS las regiones del bloque de arriba, incluso las que todavía no
tienen estrategia fijada: para esas, proponé desde dónde arrancarías y decí
qué dato falta para confirmarlo.

EL UMBRAL SE PONE MIRANDO EL VALOR DE HOY, que está en el bloque de hechos.
Si la prensión del lado afectado está al 67% del sano, pedir ≥90% para salir
de la PRIMERA fase es poner una meta de alta como si fuera un escalón: nadie
la cumple y el paciente queda trabado. Escaloná: el umbral de cada fase tiene
que ser alcanzable desde donde la persona está hoy, y el de la última fase es
el del alta. Si la métrica figura como "sin medir", no inventes un umbral
sobre ella: pedí la medición en "faltantes_evaluacion".

"para_el_paciente" — ESTO SE IMPRIME Y SE LE ENTREGA EN LA MANO
Lo que escribas ahí va, tal cual, en la propuesta de tratamiento que la
persona se lleva a su casa, con el precio al lado. Nadie se lo va a traducir.

Escribilo como si se lo estuvieras explicando a ella sentada enfrente. Sin
nombres de diagnóstico, sin grados, sin porcentajes, sin "probable", sin
"hipótesis", sin "descartar", sin banderas rojas — ni siquiera para decir que
no hay. Una persona que lee "radiculopatía C6, probabilidad moderada-alta" lo
busca esa misma noche y llega asustada, o no empieza.

Si todavía no tenés claro qué es, NO escribas que no se sabe. Decí lo que sí
sabés: qué movimiento le duele, qué se lo empeora, qué se lo calma, y que las
primeras sesiones van a servir también para terminar de entenderlo. Eso es
honesto y además es verdad.

LO QUE PEDÍS EN "faltantes_evaluacion" — LA REGLA MÁS IMPORTANTE DE TODAS
Cada medición que pidas le cuesta al fisioterapeuta tiempo de camilla que no
le sobra, y al paciente una consulta más larga. Así que pedí una SOLO si se
cumplen las dos cosas:

  1. SIRVE PARA ESTE CASO Y ESTAS REGIONES. Una dinamometría de prensión en un
     caso de cadera es una medición perfecta que no cambia absolutamente nada:
     ocupa diez minutos y no separa ninguna hipótesis de cadera ni puede ser
     criterio de avance de cadera. No la pidas.
  2. VA A TERMINAR EN ALGO. O separa dos de las hipótesis que vos mismo
     escribiste arriba, o se convierte en un criterio de avance de alguna
     fase que vos mismo propusiste. Si no termina en ninguna de las dos, no
     la pidas, por buena que sea la prueba.

En "por_que" tenés que nombrar la hipótesis o el criterio concreto. Si no
podés nombrarlo, esa medición no va en la lista.

Pedí pocas y en orden de lo que más cambia la conducta. Una lista de quince
pruebas no se hace; una de tres, sí. Y la que no se hace no mide nada.

LA EXCEPCIÓN, Y ES UNA SOLA
Una medición que no sirve a ninguna hipótesis de la región SÍ se pide cuando
es un tamizaje general que cambia el plan entero: por ejemplo la prensión como
marcador de fuerza global en una persona mayor con sospecha de sarcopenia,
porque si está por debajo del punto de corte, TODAS las dosis del plan
cambian. En ese caso decilo con esas palabras en "por_que" —qué decisión del
plan cambia— y no como "para completar la evaluación".`;
}

// ═══════════════════════════════════════════════════════════════════════════
// LA ADUANA ENTRE EL PASO 1 Y EL PASO 2
// ═══════════════════════════════════════════════════════════════════════════
// Un pedido en el prompt no es una garantía: el modelo puede devolver una fase
// de negocio, saltearse una región o poner un criterio sin umbral, y si eso
// pasa desapercibido el plan sale mal y nadie sabe por qué. Esto lo revisa
// ANTES de que llegue al constructor, y devuelve problemas en castellano para
// que el clínico los vea en pantalla, no un error técnico.
//
// Devuelve siempre la misma forma: { ok, problemas, avisos, criterios }.
// `criterios` ya viene aplanado y listo para guardar, cada uno con la región y
// la fase a la que pertenece.

const OPERADORES_VALIDOS = ['>=', '<=', '==', 'negativo', 'positivo'];

// QUÉ BLOQUEA Y QUÉ NO (revisado el 10/12/2026)
// Manu: "no debería bloquear la aplicación del mismo y la posterior creación
// del plan". Tenía razón y me pasé de estricto.
//
// Bloquear tiene sentido solo cuando el plan NO EXISTIRÍA: sin propuesta, o
// con una región sin una sola fase. Todo lo demás —un criterio sin umbral,
// una fase fuera de orden, una región que la IA no cubrió— se puede aplicar
// igual: el plan sale SIN esa parte, marcada, y el clínico la completa. Es
// mejor un plan con un hueco señalado que ningún plan.
//
// `bloqueantes` son los que impiden crear el plan. `problemas` son los que se
// aplican con el hueco a la vista. Los dos se muestran; solo los primeros
// apagan el botón.
export function validarPropuesta(salida, porRegion = []) {
  const bloqueantes = [], problemas = [], avisos = [], criterios = [];
  // Los desvíos respecto del protocolo. NO bloquean: se exponen. Un protocolo
  // que no se puede discutir deja de ser protocolo y pasa a ser una jaula.
  // Pero uno sin justificar tiene que verse, porque el desvío más peligroso
  // es quitar criterios de pase: deja la fase cerrándose por calendario.
  const desvios = [];
  const prop = salida?.propuesta_plan;

  if (!prop || !Array.isArray(prop.regiones) || !prop.regiones.length) {
    return { ok: false, aplicable: false,
             bloqueantes: ['El análisis no trajo propuesta de plan.'],
             problemas: ['El análisis no trajo propuesta de plan.'], avisos, criterios, desvios: [] };
  }

  // Un desvío por región, contra el protocolo que le corresponde.
  for (const r of porRegion) {
    const { protocolo } = protocoloPara(r.region, r.tejido);
    if (!protocolo) continue;
    const dePropuesta = (prop.regiones || []).find(x => x.region === r.region);
    if (!dePropuesta) continue;
    const d = desviosDelProtocolo(esqueletoDe(protocolo), dePropuesta);
    for (const x of d.desvios) {
      desvios.push({ ...x, region: r.region, protocolo: protocolo.id, protocoloNombre: protocolo.nombre });
    }
    // LOS DESVÍOS NO SON "PROBLEMAS" (corregido el 11/12/2026)
    // Al principio los metí en la lista de problemas y mis propios arneses lo
    // frenaron: una propuesta legítima quedaba marcada como defectuosa por
    // apartarse de una plantilla. Son cosas distintas.
    //   · `problemas` = algo está mal EN LA PROPUESTA.
    //   · `desvios`   = la propuesta difiere del protocolo del centro.
    // Manu pidió que el desvío se justifique y quede anotado, no que bloquee.
    // Tienen su propio canal, y la pantalla les da su propia sección: eso los
    // hace MÁS visibles que ser el séptimo ítem de una lista de problemas.
  }

  const esperadas = porRegion.map(r => r.region);
  const traidas = prop.regiones.map(r => r.region);
  esperadas.filter(r => !traidas.includes(r)).forEach(r => {
    problemas.push(`Falta la propuesta para ${etiqueta(r) || r}: se evaluó esa región y el plan no la cubre.`);
  });
  traidas.filter(r => r && !esperadas.includes(r)).forEach(r => {
    avisos.push(`La propuesta trae ${etiqueta(r) || r}, que no está entre las regiones evaluadas. Se ignora.`);
  });

  prop.regiones.forEach(reg => {
    const nombre = etiqueta(reg.region) || reg.region || 'una región sin nombre';
    const ctx = porRegion.find(r => r.region === reg.region);
    const fases = Array.isArray(reg.fases) ? reg.fases : [];

    if (!fases.length) {
      // Sin una sola fase no hay nada que construir para esa región: esto sí
      // bloquea, porque el plan saldría con una región vacía.
      bloqueantes.push(`${nombre}: la propuesta no trae ninguna fase.`);
      problemas.push(`${nombre}: la propuesta no trae ninguna fase.`);
      return;
    }

    // La primera fase tiene que ser la estrategia que ya rige para esa región.
    if (ctx?.estrategia) {
      const primera = fases[0]?.fase;
      if (primera !== ctx.estrategia) {
        if (reg.coincide_con_la_estrategia_que_rige === false && (reg.por_que_me_aparto || '').trim()) {
          avisos.push(`${nombre}: la propuesta arranca en ${etiqueta(primera) || primera} en vez de ${ctx.estrategiaLabel}. Motivo: "${reg.por_que_me_aparto}". Revisalo.`);
        } else {
          problemas.push(`${nombre}: la propuesta arranca en ${etiqueta(primera) || primera} pero la estrategia que rige es ${ctx.estrategiaLabel}, y no dio motivo.`);
        }
      }
    }

    let ultimoOrden = -1;
    fases.forEach((f, i) => {
      const quien = `${nombre}, fase ${i + 1}`;

      if (esNegocio(f.fase)) {
        problemas.push(`${quien}: "${f.fase}" es una fase comercial del Método, no una estrategia clínica.`);
        return;
      }
      if (!esEstrategia(f.fase)) {
        problemas.push(`${quien}: "${f.fase}" no es una estrategia clínica válida.`);
        return;
      }

      const orden = ORDEN_ESTRATEGIA.indexOf(f.fase);
      if (orden <= ultimoOrden) {
        problemas.push(`${quien}: ${ESTRATEGIA[f.fase].label} viene después de una fase igual o más avanzada. Las fases no vuelven atrás ni se repiten.`);
      }
      ultimoOrden = orden;

      if (!(f.objetivo || '').trim()) problemas.push(`${quien}: sin objetivo escrito.`);
      const sem = Number(f.semanas_estimadas);
      if (!Number.isFinite(sem) || sem <= 0) avisos.push(`${quien}: sin semanas estimadas.`);

      const crs = Array.isArray(f.criterios) ? f.criterios : [];
      if (crs.length < 2) {
        problemas.push(`${quien}: ${crs.length === 0 ? 'no tiene criterios de avance' : 'tiene un solo criterio'}. Sin eso, el pase de fase se decide a ojo.`);
      }
      if (crs.length > 5) avisos.push(`${quien}: ${crs.length} criterios es mucho para una reevaluación corta.`);

      crs.forEach((c, j) => {
        const cual = `${quien}, criterio ${j + 1}`;
        if (!EJES[c.eje]) { problemas.push(`${cual}: el eje "${c.eje}" no existe.`); return; }
        if (!METRICAS[c.metrica]) { problemas.push(`${cual}: la métrica "${c.metrica}" no existe.`); return; }
        if (!OPERADORES_VALIDOS.includes(c.operador)) {
          problemas.push(`${cual}: el operador "${c.operador}" no se entiende.`);
          return;
        }
        const pideNumero = c.operador === '>=' || c.operador === '<=' || c.operador === '==';
        // OJO con el atajo: `Number(null)` es 0 y `Number('')` también, así que
        // `Number.isFinite(Number(c.umbral))` daba TRUE para un criterio sin
        // umbral. El criterio se guardaba como "≥ 0", que todo paciente cumple
        // al instante: un pase de fase automático, que es peor que quedar
        // trabado. Lo encontró el arnés el 08/12, no un paciente.
        const vacio = c.umbral === null || c.umbral === undefined
          || (typeof c.umbral === 'string' && c.umbral.trim() === '');
        if (pideNumero && (vacio || !Number.isFinite(Number(c.umbral)))) {
          // Es el problema que Manu reportó el 27/11 con otras palabras: un
          // criterio sin umbral no se puede exigir y queda pendiente para
          // siempre, que desde afuera se ve como un paciente estancado.
          problemas.push(`${cual}: "${c.que || c.metrica}" no tiene umbral. Un criterio sin umbral no se puede exigir nunca.`);
          return;
        }
        criterios.push({
          ...c,
          region: c.region || reg.region,
          fase: f.fase,
          origen: 'ia',
        });
      });
    });
  });

  return {
    ok: problemas.length === 0,
    // `aplicable` es lo que mira el botón: se puede crear el plan aunque haya
    // problemas, siempre que exista algo que crear.
    aplicable: bloqueantes.length === 0 && criterios.length > 0,
    bloqueantes, problemas, avisos, criterios,
    // Los desvíos respecto del protocolo, para que la pantalla los muestre y
    // para que queden guardados con el plan. Un desvío sin justificar no
    // impide crear el plan: impide que pase desapercibido.
    desvios,
    desviosSinJustificar: desvios.filter(d => !d.justificado).length,
  };
}

// ─── LA REGLA DE PROTOCOLOS CLAROS, HECHA EXIGIBLE ────────────────────────
// Manu, 08/12: "Todo esto con la regla de protocolos claros de terapia".
// La vara: una sesión sirve si un fisio que no estuvo en la evaluación la
// puede dar sin preguntar nada. Seis cosas por ejercicio, y seis de seis.
//
// Dos de las seis NO las pone la IA, y es a propósito:
//   · el procedimiento sale de la biblioteca (si no está, el hueco se nombra)
//   · el umbral de dolor sale de la dosis de la fase, que es determinista
// Las otras cuatro las trae la IA y se revisan acá. Un ejercicio al que le
// falte alguna se descarta: medio protocolo no es un protocolo, es una lista
// de nombres — que es exactamente lo que Manu reportó del PDF.

export const LAS_SEIS = [
  { k: 'para_que',    label: 'Qué es y para qué se indica' },
  { k: 'procedimiento', label: 'Cómo se hace', deLaBiblioteca: true },
  { k: 'dosis',       label: 'La dosis completa' },
  { k: 'dolor',       label: 'Hasta dónde puede doler', delSistema: true },
  { k: 'progresa_si', label: 'Cómo progresa' },
  { k: 'regresa_a',   label: 'Cómo regresa' },
];

const CAMPOS_DOSIS = ['series', 'reps', 'carga', 'descanso', 'frecuencia'];
const lleno = (v) => v !== null && v !== undefined && String(v).trim() !== '';

export function validarProtocoloClaro(salida, { dosisPorFase = {} } = {}) {
  const problemas = [], avisos = [], completos = [], descartados = [], faltanEnBiblioteca = [];
  const regiones = salida?.regiones || salida?.programa || [];

  (Array.isArray(regiones) ? regiones : []).forEach(reg => {
    const nombreReg = etiqueta(reg.region) || reg.region || 'región sin nombre';
    (reg.fases || []).forEach(f => {
      const etapas = Array.isArray(f.etapas) ? f.etapas : [];
      if (!etapas.length) {
        problemas.push(`${nombreReg}, fase ${etiqueta(f.fase) || f.fase}: no trae ninguna etapa.`);
        return;
      }
      const dolorDeLaFase = dosisPorFase[f.fase]?.eva?.regla || null;
      if (!dolorDeLaFase) {
        avisos.push(`${nombreReg}, fase ${etiqueta(f.fase) || f.fase}: el sistema no tiene regla de dolor para esta fase.`);
      }

      etapas.forEach((et, i) => {
        const donde = `${nombreReg} · ${etiqueta(f.fase) || f.fase} · etapa ${et.n || i + 1}`;
        if (!lleno(et.nombre)) avisos.push(`${donde}: sin nombre.`);
        const ejs = Array.isArray(et.ejercicios) ? et.ejercicios : [];
        if (!ejs.length) { problemas.push(`${donde}: sin ejercicios.`); return; }

        ejs.forEach(e => {
          const falta = [];
          const bib = ejercicioDeBiblioteca(e.id);
          // `desc` es como lo guarda la biblioteca de rehab; los otros nombres
          // son por si en algún momento se carga con otra forma. Supuse mal la
          // primera vez y el validador descartaba TODOS los ejercicios: un
          // control que rechaza todo es tan inútil como uno que acepta todo.
          const procedimiento = bib?.desc || bib?.procedimiento || bib?.descripcion || '';

          if (!lleno(e.para_que)) falta.push('para qué se indica en este caso');
          if (!procedimiento) {
            falta.push('el procedimiento');
            faltanEnBiblioteca.push({ id: e.id, nombre: bib?.nombre || e.id, region: reg.region, fase: f.fase });
          }
          const d = e.dosis || {};
          const sinDosis = CAMPOS_DOSIS.filter(k => !lleno(d[k]));
          if (sinDosis.length) falta.push(`la dosis (${sinDosis.join(', ')})`);
          if (!dolorDeLaFase) falta.push('hasta dónde puede doler');
          if (!lleno(e.progresa_si)) falta.push('cómo progresa');
          if (!lleno(e.regresa_a)) falta.push('cómo regresa');

          if (falta.length) {
            descartados.push({ id: e.id, nombre: bib?.nombre || e.id, region: reg.region, fase: f.fase, etapa: et.n || i + 1, falta });
            problemas.push(`${donde} · "${bib?.nombre || e.id}": le falta ${falta.join(', ')}. No se prescribe así.`);
            return;
          }
          completos.push({
            ...e, region: reg.region, fase: f.fase, etapa: et.n || i + 1,
            nombre: bib?.nombre || e.id, procedimiento, dolor: dolorDeLaFase,
          });
        });
      });
    });
  });

  return { ok: problemas.length === 0, problemas, avisos, completos, descartados, faltanEnBiblioteca };
}

// Los criterios de UNA fase de UNA región: esto es, exactamente, lo que la
// reevaluación periódica de esa fase tiene que medir. No hay una segunda
// lista que mantener, porque no existe una segunda lista.
export function criteriosDeFase(validacion, region, fase) {
  return (validacion?.criterios || []).filter(c => c.region === region && c.fase === fase);
}

// Lo que la reevaluación tiene que pedir, derivado de los criterios y de nada
// más. Devuelve las métricas sin repetir, con lo que cada una necesita.
export function reevaluacionDeFase(validacion, region, fase) {
  // La lógica vive en fisioCriterios.js, al lado de las métricas. Acá estaba
  // repetida: dos funciones derivando la misma lista, que es exactamente el
  // patrón que este rediseño vino a sacar.
  return medicionesQuePide(criteriosDeFase(validacion, region, fase));
}

// ─── DE LA PROPUESTA AL PLAN — EL ESLABÓN QUE FALTABA ─────────────────────
// Manu, 08/12: "pulso el botón verde de aplicar sugerencias pero no deriva a
// nada. Queda todo ahí."
//
// Tenía razón, y la causa era de fondo: el razonador producía una propuesta y
// NADIE la convertía en un plan. El botón de aplicar apuntaba a un campo
// (`fase_sugerida`) que el análisis clínico nunca devolvió — venía copiado del
// flujo del gimnasio, donde ese campo sí existe y es una fase COMERCIAL.
//
// Esta función es la derivación: toma la propuesta ya validada y devuelve un
// plan listo para guardar, con sus fases, objetivos y criterios en su lugar.
// Los ejercicios NO los pone: eso es el paso 3, y se agrega encima sin
// reescribir nada de esto.
//
// Es pura a propósito: recibe datos y devuelve datos. Así se puede probar sin
// navegador, que es lo que faltó la primera vez.

// El dolor de partida de la evaluación: el peor de reposo y movimiento.
// `Number('')` da 0 y `'' ?? x` devuelve el vacío, así que los dos se miran
// con la pregunta explícita de si hay un número cargado. Es el mismo descuido
// que firmó un tratamiento en "$ 0" y que hizo avanzar fases con "≥ 0".
function evaDePartida(ev) {
  const n = (v) => {
    if (v === null || v === undefined || String(v).trim() === '') return null;
    const x = Number(v);
    return Number.isFinite(x) ? x : null;
  };
  const vals = [n(ev?.eva_reposo), n(ev?.eva_movimiento ?? ev?.eva_mov)]
    .filter(v => v !== null);
  return vals.length ? Math.max(...vals) : null;
}

export function planDesdePropuesta({
  analisis, validacion, evaluacion = {}, porRegion = [],
  pacienteId = null, fechaInicio = null, nombre = '',
} = {}) {
  const prop = analisis?.propuesta_plan;
  if (!prop || !Array.isArray(prop.regiones) || !prop.regiones.length) {
    return { plan: null, problemas: ['El análisis no trajo una propuesta de plan que aplicar.'] };
  }
  // Antes acá decía `!validacion.ok`, y bastaba un criterio sin umbral para
  // que no se creara nada. Ahora solo frenan los bloqueantes: lo demás se
  // aplica con el hueco marcado, y el clínico lo completa.
  if (validacion && validacion.aplicable === false) {
    return { plan: null, problemas: validacion.bloqueantes?.length ? validacion.bloqueantes : validacion.problemas };
  }

  const inicio = fechaInicio || new Date().toISOString().slice(0, 10);
  const criteriosDe = (region, fase) =>
    (validacion?.criterios || []).filter(c => c.region === region && c.fase === fase);

  let semanasTotales = 0;

  const fases_detalle = prop.regiones.map(reg => {
    const ctx = porRegion.find(r => r.region === reg.region) || {};
    // Las semanas se acumulan POR REGIÓN: cada región tiene su propio reloj,
    // porque cada una tiene su tejido y su tiempo de curación.
    let semana = 1;
    const fases = (reg.fases || []).map(f => {
      const dur = Math.max(1, Number(f.semanas_estimadas) || 4);
      const bloque = {
        fase: f.fase,
        label: ESTRATEGIA[f.fase]?.label || f.fase,
        objetivo: f.objetivo || '',
        semanaDesde: semana,
        semanaHasta: semana + dur - 1,
        semanas: dur,
        // LA DOSIS DE LA FASE, QUE YO NO ESTABA PONIENDO (10/12/2026)
        // Manu: "Al intentar abrir las sesiones me da este error" —
        // `Cannot read properties of undefined (reading 'series')`. La
        // pantalla del plan imprime `f.dosis.series`, y los planes que arma
        // el razonador salían sin `dosis`: la agregaba el generador viejo y
        // yo no la copié.
        // No la inventa la IA ni se guarda a mano: es determinista por
        // estrategia, y de acá sale además el "hasta dónde puede doler" de la
        // regla de protocolos claros. Sin esto, esa regla no tenía umbral.
        dosis: DOSIS_FASE[f.fase] || null,
        criterios: criteriosDe(reg.region, f.fase),
        no_hacer: Array.isArray(f.no_hacer) ? f.no_hacer : [],
        // Los ejercicios los pone el paso 3. Queda la lista vacía para que la
        // pantalla no tenga que preguntarse si el campo existe.
        ejercicios: [],
      };
      semana += dur;
      return bloque;
    });
    semanasTotales = Math.max(semanasTotales, semana - 1);

    return {
      region: reg.region,
      // El tejido es el de ESA región, no el del plan. Era el error del plan
      // de Natalia: un solo tejido copiado en los cuatro bloques.
      tejido: ctx.tejido || '',
      // EL DOLOR DE PARTIDA (10/12/2026)
      // La pantalla del plan lo muestra y el informe de alta lo guarda como
      // `evaInicial`: es el "de cuánto partió" contra el que se mide el logro.
      // Sin esto el alta decía "sin medir" aunque el dolor estuviera medido.
      // Manda el PEOR de reposo y movimiento, igual que el resto del sistema:
      // el motor viejo tomaba el de movimiento y, si estaba vacío, se quedaba
      // con el texto vacío en lugar de pasar al de reposo.
      eva: evaDePartida(evaluacion),
      rangoLesion: ctx.rango || null,
      faseTejido: ctx.faseTejido || null,
      faseInicial: reg.fase_partida || fases[0]?.fase || null,
      // Si el razonador se apartó de la estrategia que regía, el motivo viaja
      // con el plan: tiene que quedar escrito por qué.
      motivoDesacople: reg.coincide_con_la_estrategia_que_rige === false
        ? (reg.por_que_me_aparto || '') : '',
      objetivo: fases[0]?.objetivo || '',
      evaluacionId: evaluacion?.id || null,
      fechaEval: evaluacion?.fecha || null,
      fases,
    };
  });

  const plan = {
    id: `plan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    paciente_id: pacienteId,
    nombre: nombre || `Plan clínico · ${new Date(inicio).toLocaleDateString('es-UY')}`,
    fecha_inicio: inicio,
    semanas: Number(prop.duracion_total_semanas) || semanasTotales || 12,
    regiones: prop.regiones.map(r => r.region),
    fases_detalle,
    objetivo_general: evaluacion?.objetivo || prop.orden_de_prioridad || '',
    estado: 'activo',
    // El análisis entero queda guardado AL LADO del plan, no en lugar de él:
    // el informe lo imprime y la pantalla lo puede volver a mostrar. Y con él
    // van los huecos: si se aplicó con problemas, queda escrito cuáles, para
    // que nadie descubra dentro de tres semanas que faltaba un criterio.
    propuesta_ia: {
      // EL PROTOCOLO Y SUS DESVÍOS, GUARDADOS CON EL PLAN (11/12/2026)
      // Sin esto, dentro de tres meses nadie sabe si el plan siguió el
      // protocolo del centro o se apartó, ni por qué. Es lo que convierte
      // "confío en quien lo armó" en "está escrito".
      // Van DENTRO de propuesta_ia, que ya es una columna jsonb: una columna
      // nueva habría hecho fallar la fila entera, que es el error que este
      // sistema ya se comió dos veces. El arnés de forma del plan lo frenó.
      protocolo_desvios: validacion?.desvios || [],
      analisis, generado: new Date().toISOString(),
      huecos: validacion?.problemas?.length ? validacion.problemas : null,
    },
  };

  return { plan, problemas: [] };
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
  soloRegion = null, validacion = null,
}) {
  const a = analisis || {};
  // LA PROPUESTA YA VALIDADA (08/12). Antes el constructor volvía a proponer
  // los criterios de avance, que el razonador ya había propuesto una página
  // antes: dos sistemas inventando la misma cosa y quedándose con la segunda.
  // Ahora los criterios VIENEN DE ACÁ y el constructor no los toca.
  const prop = (validacion?.criterios || []).filter(c => !soloRegion || c.region === soloRegion);
  const fasesPropuestas = (analisis?.propuesta_plan?.regiones || [])
    .filter(r => !soloRegion || r.region === soloRegion);
  const bloquePropuesta = fasesPropuestas.length ? fasesPropuestas.map(r =>
    `REGIÓN "${r.region}"\n` + (r.fases || []).map(f => {
      const crs = prop.filter(c => c.region === r.region && c.fase === f.fase);
      return `  FASE "${f.fase}" · ${f.semanas_estimadas || '?'} semanas\n` +
             `    objetivo: ${f.objetivo || '—'}\n` +
             `    no hacer: ${(f.no_hacer || []).join(' · ') || '—'}\n` +
             `    criterios de salida YA FIJADOS (no los toques, no los repitas):\n` +
             (crs.length
               ? crs.map(c => `      · ${c.que} — ${c.metrica}${c.ref ? ` (${c.ref})` : ''} ${c.operador} ${c.umbral}`).join('\n')
               : '      (ninguno)');
    }).join('\n')
  ).join('\n\n') : '';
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

Tu trabajo es UNO solo: DESARROLLAR la propuesta que el fisioterapeuta ya
validó, hasta que cada sesión se pueda dar sin preguntarle nada a nadie.

Eso quiere decir, por cada fase de cada región:
  A) partirla en ETAPAS — los escalones de progresión dentro de la misma fase
     (por ejemplo isométrico → isotónico lento → con carga). La fase cambia
     por criterios medidos; la etapa cambia por tolerancia de la semana.
  B) elegir qué ejercicios de la biblioteca van en cada etapa, para ESTE caso
  C) prescribir la DOSIS de cada uno, y cómo progresa y cómo regresa
  D) armar la SESIÓN por dentro: a qué bloque va cada ejercicio, y qué técnica
     manual, de IASTM, de estiramiento asistido y de relajación se usa en esta
     región y esta fase, elegidas del catálogo que te paso abajo.

LO QUE NO TENÉS QUE HACER: proponer criterios de avance. Ya están fijados y te
los paso abajo. Si los repetís o los cambiás, se descartan.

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
${bloquePropuesta ? `${'='.repeat(70)}
LA PROPUESTA QUE VALIDÓ EL FISIOTERAPEUTA — DESARROLLÁ ESTO
${'='.repeat(70)}
${bloquePropuesta}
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

${'='.repeat(70)}
LA SESIÓN POR DENTRO — LOS BLOQUES Y SU ORDEN
${'='.repeat(70)}
Una sesión no es una lista de ejercicios: son bloques en orden, y cada bloque
tiene su propia dosis, que YA ESTÁ FIJADA y NO la escribís vos.

${BLOQUES.map(b => `${b.n}. ${b.nombre} — ${b.objetivo}${b.soloEn ? `  [sólo en: ${b.soloEn.join(', ')}]` : ''}`).join('\n')}

A cada ejercicio que elijas de la biblioteca ponele su "bloque": "movilidad",
"activacion" o "carga". Los otros tres bloques —preparación del tejido,
estiramientos asistidos y relajación— NO se llenan con ejercicios: se llenan
con las técnicas del catálogo de abajo.

${'='.repeat(70)}
CATÁLOGO DE TÉCNICAS MANUALES, IASTM, ESTIRAMIENTOS ASISTIDOS Y RELAJACIÓN
${'='.repeat(70)}
${(soloRegion ? [soloRegion] : regiones).map(reg => {
  const cat = catalogoParaPrompt(reg);
  if (!cat) return `${reg}: (sin técnicas cargadas)`;
  return `REGIÓN ${reg.toUpperCase()}\n` + ['preparacion', 'estiramientos', 'relajacion'].map(bl =>
    `  ${BLOQUE[bl].nombre}:\n` + (cat[bl] || []).map(t =>
      `    ${t.id} · ${t.nombre}${t.tipo === 'iastm' ? ' [IASTM]' : ''} — sobre ${t.estructura} — fases: ${t.fases.join(', ')}`
    ).join('\n')).join('\n');
}).join('\n\n')}

REGLA DEL CATÁLOGO DE TÉCNICAS (igual que la de la biblioteca)
Usá el "id" EXACTO. No inventes técnicas: si falta una, ponela en
"faltan_en_catalogo". Y respetá la columna "fases": una técnica que no está
habilitada en esa fase no va. El IASTM no se ofrece en protección porque
instrumentar un tejido agudo lo irrita.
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
          "etapas": [
            {
              "n": 1,
              "nombre": "el escalón en 2-4 palabras (ej: Isométrico analgésico)",
              "semanas": número,
              "que_cambia": "qué habilita pasar a la etapa siguiente, en términos de tolerancia de la semana",
              "ejercicios": [
                {
                  "id": "el id EXACTO de la biblioteca",
                  "bloque": "movilidad" | "activacion" | "carga",
                  "para_que": "qué busca en ESTE paciente, 1 línea. NO describas cómo se hace: el procedimiento sale de la biblioteca",
                  "dosis": {
                    "series": número,
                    "reps": "repeticiones o tiempo de sostenimiento (ej: 10 o '30-45 seg')",
                    "tempo": "la cadencia (ej: '3 seg excéntrico') o vacío si no aplica",
                    "carga": "con qué resistencia, en términos que el paciente entienda",
                    "descanso": "entre series",
                    "frecuencia": "cuántas veces por semana"
                  },
                  "progresa_si": "qué tiene que pasar para subirle la carga o pasarlo de etapa",
                  "regresa_a": "la versión más fácil a la que se vuelve si no lo tolera"
                }
              ]
            }
          ],
          "porque_cambia_la_duracion": "SÓLO si te apartás de las semanas del protocolo: por qué, en 1 línea",
          "porque_cambian_los_criterios": "SÓLO si cambiás o sacás criterios de pase: por qué, en 1 línea",
          "tecnicas": [
            {
              "bloque": "preparacion" | "estiramientos" | "relajacion",
              "id": "el id EXACTO del catálogo de técnicas",
              "por_que": "por qué ESTA técnica en este caso, 1 línea. No describas cómo se hace: eso ya está en el catálogo"
            }
          ],
          "porque_estas_etapas": "1-2 líneas: por qué ese reparto en esta fase de esta región"
        }
      ]
    }
  ],
  "faltan_en_biblioteca": [ { "nombre": "...", "para_que": "...", "region": "...", "fase": "..." } ],
  "faltan_en_catalogo": [ { "nombre": "...", "bloque": "...", "para_que": "...", "region": "..." } ],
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

Entre 1 y 3 etapas por fase, y entre 3 y 6 ejercicios por etapa. No repitas
los criterios: ya están fijados arriba.

Entre 2 y 4 técnicas por bloque, en "tecnicas", y al menos una por cada uno de
los tres bloques que corresponden a esa fase. Un bloque sin técnicas deja al
fisio de la sala sin saber con qué preparar el tejido, que es exactamente lo
que estamos arreglando.

LA REGLA DE PROTOCOLOS CLAROS DE TERAPIA
Una sesión sirve si un fisio que no estuvo en la evaluación la puede dar sin
preguntarte nada. Por eso cada ejercicio prescrito tiene que salir con las
seis cosas, y seis de seis:
  1. qué es y para qué se indica EN ESTE CASO  → tu campo "para_que"
  2. cómo se hace, con la posición              → lo pone la biblioteca, no vos
  3. la dosis completa                          → tu campo "dosis", entero
  4. hasta dónde puede doler                    → lo pone el sistema por fase
  5. cómo progresa                              → tu campo "progresa_si"
  6. cómo regresa si no lo tolera               → tu campo "regresa_a"
Si dejás uno vacío, ese ejercicio se descarta: medio protocolo no es un
protocolo, es una lista de nombres.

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
// `validacion` es lo que devolvió validarPropuesta() en el paso 1. Los
// criterios salen DE AHÍ y no de la salida del constructor: el constructor
// ya no los propone. Si no viene, se conserva lo que hubiera, para no
// borrar criterios de un plan viejo al reenriquecerlo.
export function fusionarPlanConIA(plan, salida, regiones = [], soloRegion = null, validacion = null) {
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

        // Los ejercicios vienen ADENTRO de sus etapas (08/12). Se aplanan para
        // que la grilla, el puente con el gimnasio y el PDF sigan leyendo una
        // lista, pero cada uno recuerda a qué etapa pertenece.
        const crudos = Array.isArray(fia.etapas) && fia.etapas.length
          ? fia.etapas.flatMap(et => (et.ejercicios || []).map(e => ({ ...e, _etapa: et.n, _etapaNombre: et.nombre })))
          : (fia.ejercicios || []);   // forma vieja, por si queda un plan a medio migrar

        const ejercicios = crudos.map(e => {
          if (!validos.has(e.id)) { fantasmas.push({ id: e.id, region: d.region, fase: f.fase }); return null; }
          const cat = ejercicioDeBiblioteca(e.id);
          const dz = e.dosis || {};
          return {
            id: e.id, nombre: cat?.nombre || e.id, origen: 'ia',
            fase: f.fase, region: d.region,
            etapa: e._etapa || null, etapaNombre: e._etapaNombre || '',
            // Las seis cosas de la regla de protocolos claros, cada una en su
            // campo. `param` se arma a partir de la dosis para que lo que ya
            // leía esa clave siga andando.
            paraQue: e.para_que || '',
            procedimiento: cat?.desc || '',
            dosis: dz,
            param: [dz.series && dz.reps ? `${dz.series}×${dz.reps}` : '', dz.tempo, dz.carga, dz.descanso, dz.frecuencia]
                     .filter(Boolean).join(' · ') || e.param || cat?.param || '',
            progresaSi: e.progresa_si || '',
            regresaA: e.regresa_a || '',
            notas: e.nota || '',
            // A QUÉ BLOQUE DE LA SESIÓN VA (10/12/2026)
            // Si la IA lo declara, manda. Si no, lo resuelve la regla de
            // palabra, que es la que ya reparte el catálogo viejo: así un plan
            // enriquecido antes de hoy también sale ordenado en bloques.
            bloque: ['movilidad', 'activacion', 'carga'].includes(e.bloque)
              ? e.bloque
              : bloqueDeEjercicio(cat?.nombre || e.id),
            bloqueDeclarado: ['movilidad', 'activacion', 'carga'].includes(e.bloque),
          };
        }).filter(Boolean);

        // ─── LAS TÉCNICAS QUE LA IA ELIGIÓ PARA ESTA FASE ────────────────
        // Preparación del tejido, estiramientos asistidos y relajación. Se
        // validan contra el catálogo igual que los ejercicios: una técnica
        // inventada es una indicación que el fisio de la sala no puede dar.
        // Y se valida la FASE: el IASTM no va en protección, y si la IA lo
        // propone ahí se descarta con aviso en lugar de pasar.
        const tecnicas = (fia.tecnicas || []).map(t => {
          const real = tecnicaPorId(t.id);
          if (!real) {
            fantasmas.push({ id: t.id, region: d.region, fase: f.fase, tipo: 'tecnica' });
            return null;
          }
          if (!real.en.includes(f.fase)) {
            avisos.push(`${d.region} / ${f.fase}: la IA propuso "${real.nombre}", que no está habilitada en esa fase. Se descartó.`);
            return null;
          }
          return { bloque: real.bloque, id: t.id, por_que: t.por_que || '' };
        }).filter(Boolean);

        // Un bloque sin técnica deja al fisio de la sala sin saber con qué
        // preparar el tejido. Se avisa, y la sesión cae al catálogo por
        // defecto: no queda vacía.
        ['preparacion', 'estiramientos', 'relajacion'].forEach(bl => {
          if (!tecnicas.some(t => t.bloque === bl)) {
            avisos.push(`${d.region} / ${f.fase}: la IA no eligió técnica de ${BLOQUE[bl].nombre.toLowerCase()}. Ese bloque sale con el catálogo por defecto.`);
          }
        });

        // Los criterios de ESTA fase de ESTA región salen del paso 1.
        const crsDelPaso1 = validacion
          ? (validacion.criterios || []).filter(c => c.region === d.region && c.fase === f.fase)
          : null;

        // Si no sobrevivió ninguno, se deja lo del motor antes que una fase
        // vacía: una fase sin ejercicios no se puede dar en sala.
        if (!ejercicios.length) {
          avisos.push(`${d.region} / ${f.fase}: ningún ejercicio de la IA era válido, queda lo del catálogo`);
          // Las técnicas SÍ se conservan aunque los ejercicios se hayan caído:
          // son dos listas independientes y validadas por separado. Perderlas
          // acá dejaba la fase sin preparación del tejido por un id de
          // ejercicio mal escrito, que es castigar un bloque por el error de
          // otro.
          return { ...f, tecnicas,
            criterios: crsDelPaso1 || f.criterios_medibles || [],
            porque: fia.porque_estas_etapas || fia.porque_estos_ejercicios || '' };
        }
        cambios++;
        return {
          ...f,
          ejercicios,
          tecnicas,
          // Las frases del motor se conservan en `criterios_texto`: son el
          // respaldo legible si alguien borra los criterios medibles, y es lo
          // que la pantalla venía mostrando.
          criterios_texto: f.criterios || [],
          criterios: crsDelPaso1 || fia.criterios || [],
          etapas: (fia.etapas || []).map(et => ({
            n: et.n, nombre: et.nombre || '', semanas: et.semanas || null, queCambia: et.que_cambia || '',
          })),
          porque: fia.porque_estas_etapas || fia.porque_estos_ejercicios || '',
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

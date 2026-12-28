// ═══════════════════════════════════════════════════════════════════════════
// cargas.js — DE DÓNDE SALE EL PESO EN KILOS
//
// Manu, 16/12: "sacarle los kilos a la IA" y después "corregirlos por el
// factor medido y por su propia historia de pesos y repeticiones, hasta que se
// cargue un nuevo test con los nuevos parámetros sumado a su historia".
//
// ─── LA REGLA QUE ORDENA TODO ─────────────────────────────────────────────
// UN MODELO DE LENGUAJE NO ESCRIBE NÚMEROS EN KILOS. El peso es aritmética:
// sale de lo que la persona levantó o de un 1RM corregido, nunca de una
// estimación redactada. La IA elige el ejercicio y escribe la indicación; el
// kilo lo pone este archivo.
//
// ─── LO QUE SE MIDIÓ EL 16/12, SOBRE 8.060 REGISTROS REALES ───────────────
// Cruzando el peso que cada socio ejecutó contra el 1RM del test que ancla ese
// ejercicio, el %1RM medido NO bajaba con las repeticiones: se quedaba plano
// cerca del 90-100%. Una mediana de 101% a 10-12 repeticiones es imposible, así
// que el denominador estaba mal.
//
// La causa, medida y no supuesta: de los 518 tests, el 74% se hizo a 10
// repeticiones o más y el 39% a 15 o más. Epley extrapolado desde una serie de
// 15 o 25 repeticiones subestima, y mucho.
//
// Partido por la calidad del test, el factor por el que hay que multiplicar el
// 1RM estimado para que el %1RM medido coincida con la tabla:
//
//   test de ≤6 reps    68 pares   factor 1,04   (0,89 – 1,77)
//   test de 7-10 reps  139 pares  factor 1,27   (0,94 – 1,90)
//   test de 11+ reps   236 pares  factor 1,38   (1,07 – 2,27)
//
// LA DISPERSIÓN ES EL DATO MÁS IMPORTANTE DE ESA TABLA. El recorrido
// intercuartil es enorme: aplicar sólo el factor se equivocaría feo en la mitad
// de los casos. Por eso el factor NUNCA es la única entrada.
//
// ─── EL PISO QUE NO ES UNA ESTIMACIÓN ─────────────────────────────────────
// Si el socio completó 12 repeticiones con 60 kg, su 1RM NO ES MENOR que lo
// que esa serie implica. Eso no es una estimación: es un piso observado. Por
// eso la historia le gana al test cuando es más alta, y por eso el %1RM salía
// en 100%: el 1RM del test estaba por debajo de lo que la persona ya había
// demostrado.
// ═══════════════════════════════════════════════════════════════════════════

// Las reglas de transferencia son las que traducen un NOMBRE de ejercicio a un
// patrón. Acá se usan para que un test propio del gimnasio (ct1, ct2, ct3)
// pueda anclar un patrón igual que uno estándar. transferencia.js no importa
// nada, así que no hay ciclo.
import { resolverTransferencia } from './transferencia.js';

// ── CONFIANZA DE UN TEST, POR LAS REPETICIONES CON QUE SE HIZO ────────────
// ─── LOS FACTORES, REMEDIDOS EL 28/12 ─────────────────────────────────────
//
// POR QUÉ SE VOLVIERON A MEDIR. Manu, 28/12, sobre Fernanda San Martin: el
// motor le prescribía 72,5 kg en el Súper Squat habiendo demostrado 50 kg × 15.
// La sospecha era que el factor corregía de más cuando no hay historia con qué
// reconciliarlo. Propuse un techo —no pasar del 1RM sin corregir— y lo medí
// antes de escribirlo: habría cambiado el 83% de las prescripciones con un
// recorte mediano del 27%, en 74 de los 75 socios. Eso no es una salvaguarda,
// es apagar la corrección entera. La propuesta se descartó.
//
// LO QUE SÍ APARECIÓ AL MEDIR. Cruzando los 8.664 registros de ejecución con
// peso contra el 1RM crudo del test que ancla cada ejercicio —4.481 pares
// comparables, el mismo estadístico del 16/12— el factor que hace coincidir el
// %1RM medido con la tabla NO es el que estaba en el código:
//
//   banda del test        medido 28/12   estaba   n      recorrido intercuartil
//   ≤6 reps  (alta)           1,11        1,04    536    0,86 – 1,79
//   7-10 rep (media)          1,09        1,27    1371   0,85 – 1,60
//   11+ reps (baja)           1,25        1,38    2574   0,99 – 1,98
//
// O sea que en las dos bandas que cubren el 90% de los tests el código
// prescribía POR ENCIMA de lo que los socios levantan de verdad: 17% de más en
// la banda media y 10% en la baja. Medido como desvío de la tabla, eran 11 y 7
// puntos porcentuales de 1RM.
//
// POR QUÉ CAMBIÓ RESPECTO DEL 16/12: aquella medición no veía los tests
// propios del gimnasio, porque el motor tampoco los veía (se arregló hoy). Los
// anclajes que salen de un test propio necesitan menos corrección —1,01 en la
// banda baja contra 1,30 de los estándar— porque la división por su coeficiente
// ya los sube. Al entrar 359 pares nuevos, la mediana se movió.
//
// ALTA Y MEDIA QUEDAN CASI IGUALES (1,11 y 1,09) y no están ordenadas de menor
// a mayor como uno esperaría. Con estos recorridos intercuartiles no son
// distinguibles: la lectura honesta es que un test de hasta 10 repeticiones
// necesita ~1,10 y uno de 11 o más ~1,25. Se dejan los tres valores medidos sin
// alisarlos, porque alisarlos sería inventar una tendencia que el dato no da.
//
// Y LA DISPERSIÓN SIGUE SIENDO EL DATO MÁS IMPORTANTE. El recorrido
// intercuartil va de 0,85 a 2,00: el factor solo se equivoca en la mitad de los
// casos. Lo que lo vuelve usable es la reconciliación con la historia del
// socio, no el factor.
export const CONFIANZA = {
  alta:  { k: 'alta',  label: 'alta',          factor: 1.11, maxReps: 6,
           porque: 'Test de 6 repeticiones o menos: la banda donde el 1RM estimado es más confiable.' },
  media: { k: 'media', label: 'media',         factor: 1.09, maxReps: 10,
           porque: 'Test de 7 a 10 repeticiones. Se corrige poco, pero conviene repetirlo con menos repeticiones para apoyar mejor el 1RM.' },
  baja:  { k: 'baja',  label: 'baja',          factor: 1.25, maxReps: Infinity,
           porque: 'Test de más de 10 repeticiones. El 1RM sale alrededor de 25% bajo. Se corrige de forma provisoria y se reemplaza apenas haya un test de 10 repeticiones o menos.' },
};

/** La banda de confianza de un test según sus repeticiones. */
export function confianzaDeTest(reps) {
  const r = Number(reps) || 0;
  if (r <= 0) return null;
  if (r <= CONFIANZA.alta.maxReps) return CONFIANZA.alta;
  if (r <= CONFIANZA.media.maxReps) return CONFIANZA.media;
  return CONFIANZA.baja;
}

// Epley. Se usa en los dos sentidos: para estimar un 1RM desde una serie, y
// para estimar el peso de una serie desde un 1RM.
export const epley = (peso, reps) => {
  const p = Number(peso), r = Number(reps);
  if (!(p > 0) || !(r > 0)) return null;
  return p * (1 + r / 30);
};
export const pesoDesde1rm = (rm1, reps) => {
  const r = Number(reps), m = Number(rm1);
  if (!(m > 0) || !(r > 0)) return null;
  return m / (1 + r / 30);
};

// ── 1) EL TEST, CORREGIDO ──────────────────────────────────────────────────
/** Devuelve el 1RM utilizable de un test, con su confianza y el porqué.
 *  Nunca devuelve un número pelado: siempre dice de dónde salió. */
export function e1rmDeTest(test) {
  if (!test) return null;
  const reps = Number(test.reps_realizadas) || 0;
  const conf = confianzaDeTest(reps);

  // SIN REPETICIONES NO SE PUEDE SABER CUÁNTO CORREGIR, PERO EL 1RM SIGUE
  // SIRVIENDO. Devolver nada acá dejaba al motor sin ancla y el peso salía en
  // blanco: lo cazó qa/potencia.mjs el 16/12, donde las filas de prueba no
  // traen `reps_realizadas`. En la base todas las filas la tienen, así que
  // esto es el borde, no el caso común — pero perder el ancla entera es peor
  // que usarla sin corregir.
  if (!conf) {
    const real0 = Number(test.rm1_real) || 0;
    const crudo0 = real0 > 0 ? real0 : (Number(test.rm1_calculado) || 0);
    if (!(crudo0 > 0)) return null;
    return { kg: crudo0, confianza: CONFIANZA.media, factor: 1, reps: 0,
      fuente: 'test', crudo: crudo0,
      porque: 'El test no registra con cuántas repeticiones se hizo, así que no se puede saber cuánto corregirlo. Se usa tal como está.' };
  }

  // Un 1RM medido de verdad (rm1_real) no se corrige: no es una estimación.
  // Ojo: en esta base rm1_real guarda 0 en lugar de vacío, así que el 0 hay
  // que tratarlo como ausencia.
  const real = Number(test.rm1_real) || 0;
  if (real > 0) {
    return { kg: real, confianza: CONFIANZA.alta, factor: 1, reps,
      fuente: 'test', crudo: real,
      porque: 'Es un 1RM levantado y registrado como real, no estimado con fórmula.' };
  }

  const crudo = Number(test.rm1_calculado) || epley(test.peso_levantado, reps);
  if (!(crudo > 0)) return null;
  return { kg: crudo * conf.factor, confianza: conf, factor: conf.factor, reps,
    fuente: 'test', crudo, porque: conf.porque };
}

// ── 2) EL PISO QUE DA LA PROPIA HISTORIA ──────────────────────────────────
/** El 1RM que la historia del socio DEMUESTRA que tiene como mínimo.
 *  No es una estimación: es un piso. Si completó esa serie, no puede tener
 *  menos. Por eso se toma el máximo y no el promedio.
 *
 *  `registros` son filas de ejecución: { peso_real, reps_real, fecha }. */
export function e1rmDeHistoria(registros = [], { desde = null } = {}) {
  let mejor = null;
  for (const r of registros || []) {
    const peso = Number(r.peso_real) || 0;
    // reps_real es texto y puede venir como "12", "10-12" o "12 (RIR 2)".
    const reps = Number(String(r.reps_real ?? '').match(/\d+/)?.[0]) || 0;
    if (!(peso > 0) || !(reps > 0)) continue;
    if (desde && r.fecha && r.fecha < desde) continue;
    const est = epley(peso, reps);
    if (est && (!mejor || est > mejor.kg)) {
      mejor = { kg: est, peso, reps, fecha: r.fecha || null };
    }
  }
  if (!mejor) return null;
  return {
    kg: mejor.kg, confianza: CONFIANZA.alta, factor: 1, fuente: 'historia',
    crudo: mejor.kg, serie: mejor,
    porque: `Completó ${mejor.reps} repeticiones con ${mejor.peso} kg${mejor.fecha ? ' el ' + mejor.fecha : ''}. Eso no es una estimación: su 1RM no puede ser menor que lo que esa serie implica.`,
  };
}

// ── 2b) EL TEST QUE ANCLA UN PATRÓN, INCLUIDOS LOS PROPIOS DEL GIMNASIO ────
//
// EL AGUJERO QUE TAPA ESTO. Manu, 28/12, sobre Fernanda San Martin: "se testeó
// ese mismo ejercicio y ni así me da el peso sugerido validado por el test".
// Era cierto y no era el modelo de carga: el motor buscaba el test con
// `test_id === 'squat'` y el de Fernanda está guardado como `ct1`, que es el
// hueco de test a medida. Nunca coincidía, así que caía a la estimación
// conservadora o a nada.
//
// EL TAMAÑO DEL AGUJERO, MEDIDO EL 28/12 SOBRE LA BASE: 72 de los 539 tests son
// propios, y los tiene 42 de los 75 socios con test. Diecisiete socios NO
// tienen test estándar de sentadilla y sí uno propio: para ellos TODO el tren
// inferior estaba sin ancla. No era un caso raro: es más de la mitad del
// padrón.
//
// CÓMO SE RESUELVE, SIN INVENTAR UN MAPA NUEVO. El nombre del test propio viaja
// en la misma fila (`test_nombre`), así que se lo pasa por las mismas reglas de
// transferencia que ya resuelven cualquier ejercicio. "Sentadillas Súper Squat"
// resuelve a (squat, coef 1,00); "Jalón al pecho prono" a (pull_ups, 0,75).
// Verificado el 28/12 contra los 30 nombres distintos de test propio que hay en
// la base: los 30 resuelven. Ninguno queda afuera.
//
// LA DIVISIÓN Y SU RIESGO. Para llevar el test propio a la unidad del test
// estándar hay que DIVIDIR por su coeficiente, y dividir amplifica el error:
// un jalón de 40 kg se convierte en una dominada de 53. Por eso:
//   · coeficiente 1 → el test propio ES el patrón, sin conversión. Confianza intacta.
//   · coeficiente ≠ 1 → se usa, pero baja un escalón de confianza.
//   · un test estándar del mismo patrón SIEMPRE le gana a uno propio.
// Y el caso más común cancela la división sola: cuando el ejercicio que se
// prescribe es el mismo que el testeado, el coeficiente entra y sale, y el
// número que queda es exactamente el que se midió.
export const TESTS_ESTANDAR = ['squat', 'deadlift', 'bench', 'press_mil', 'hip_thrust', 'pull_ups', 'remo_apoyo'];
export const esTestEstandar = (id) => TESTS_ESTANDAR.includes(String(id || ''));

/** El mejor test del socio para anclar un patrón, mirando también los propios.
 *  `kg` viene en la unidad del test ESTÁNDAR, lista para multiplicar por el
 *  coeficiente del ejercicio que se va a prescribir. */
export function anclaParaTest({ tests = [], testId = null } = {}) {
  if (!testId || !Array.isArray(tests) || !tests.length) return null;

  const candidatos = [];
  for (const t of tests) {
    if (!t) continue;

    // 1) El test estándar del propio patrón: medida directa, sin conversión.
    if (t.test_id === testId) {
      const e = e1rmDeTest(t);
      if (e && e.kg > 0) {
        candidatos.push({ test: t, e1rm: e, kg: e.kg, coefTest: 1, via: 'directo', rango: 0 });
      }
      continue;
    }

    // Otro test estándar no opina sobre este patrón.
    if (esTestEstandar(t.test_id)) continue;

    // 2) Un test propio cuyo nombre cae en este mismo patrón.
    const tr = resolverTransferencia(t.test_nombre || '');
    if (!tr || tr.testId !== testId) continue;
    if (!(tr.coef > 0) || tr.modo === 'corporal') continue;

    const e = e1rmDeTest(t);
    if (!e || !(e.kg > 0)) continue;

    candidatos.push({
      test: t, e1rm: e, kg: e.kg / tr.coef, coefTest: tr.coef, via: 'propio',
      rango: tr.coef === 1 ? 1 : 2,
      nombrePropio: t.test_nombre || null,
      notaTransferencia: tr.nota || null,
      // Dividir por un coeficiente distinto de 1 amplifica el error: se baja un
      // escalón de confianza respecto del que traía el test por sus reps.
      confianza: tr.coef === 1 ? e.confianza : bajarConfianza(e.confianza),
    });
  }

  if (!candidatos.length) return null;
  candidatos.sort((a, b) => a.rango - b.rango || new Date(b.test.fecha || 0) - new Date(a.test.fecha || 0));

  const g = candidatos[0];
  return {
    ...g,
    confianza: g.confianza || g.e1rm.confianza,
    porque: g.via === 'directo'
      ? g.e1rm.porque
      : `El ancla sale de un test propio del gimnasio: ${g.nombrePropio}${g.coefTest === 1
          ? ', que es el mismo patrón, así que entra sin conversión.'
          : ` (coeficiente ${g.coefTest}${g.notaTransferencia ? ' — ' + g.notaTransferencia : ''}), convertido al patrón. La conversión agranda el error, por eso baja la confianza.`} ${g.e1rm.porque}`,
  };
}

/** Un escalón menos de confianza. Nunca sube. */
function bajarConfianza(c) {
  if (!c) return CONFIANZA.baja;
  if (c.k === 'alta') return CONFIANZA.media;
  return CONFIANZA.baja;
}

/** El id estándar que gobierna un test, sea estándar o propio del gimnasio.
 *  Sin esto, los controles que dependen del patrón (¿conviene testear?) no
 *  pueden opinar sobre un test propio — y la mayoría de los de pierna lo son. */
export function testEstandarDe(testId, nombre) {
  if (esTestEstandar(testId)) return testId;
  const tr = resolverTransferencia(nombre || '');
  return tr && tr.testId ? tr.testId : null;
}

// ── 3) LA RECONCILIACIÓN ───────────────────────────────────────────────────
/** El 1RM con el que se prescribe, reconciliando el test corregido con el piso
 *  que da la propia historia. Gana el más alto, porque:
 *    · si la historia es más alta, el test quedó corto y ya está demostrado;
 *    · si el test es más alto, es el único dato que mira más allá de lo que la
 *      persona viene haciendo.
 *  Devuelve también de dónde salió, para poder mostrarlo y auditarlo. */
export function e1rmPara({ test = null, historia = [], coeficiente = 1 } = {}) {
  const delTest = e1rmDeTest(test);
  const deHistoria = e1rmDeHistoria(historia);

  if (!delTest && !deHistoria) {
    return { kg: null, fuente: 'ninguna', confianza: null,
      porque: 'No hay ni test de fuerza ni historia de cargas para este ejercicio. Sin eso no se puede calcular un peso: hay que medir algo antes.' };
  }

  let ganador, descartado;
  if (!deHistoria) { ganador = delTest; }
  else if (!delTest) { ganador = deHistoria; }
  else if (deHistoria.kg >= delTest.kg) { ganador = deHistoria; descartado = delTest; }
  else { ganador = delTest; descartado = deHistoria; }

  // El coeficiente de transferencia lleva el 1RM del test al ejercicio que se
  // va a prescribir. La historia ya es de ESE ejercicio, así que no se corrige.
  const kg = ganador.fuente === 'test' ? ganador.kg * (coeficiente || 1) : ganador.kg;

  return {
    kg,
    fuente: ganador.fuente,
    confianza: ganador.confianza,
    porque: ganador.porque,
    coeficiente: ganador.fuente === 'test' ? (coeficiente || 1) : 1,
    alternativa: descartado
      ? { fuente: descartado.fuente, kg: descartado.fuente === 'test' ? descartado.kg * (coeficiente || 1) : descartado.kg }
      : null,
    // Si el test quedó por debajo de lo que la persona ya levanta, hay que
    // volver a testear: el número viejo ya no informa nada.
    convieneRetestear: Boolean(
      delTest && deHistoria && deHistoria.kg > delTest.kg * 1.05) ||
      Boolean(delTest && delTest.confianza.k !== 'alta'),
  };
}

// ── 4) EL KILO QUE VA EN LA PLANILLA ──────────────────────────────────────
// La tabla de %1RM por repeticiones que ya usaba el sistema. El dato del 16/12
// la respalda: con un test de 6 repeticiones o menos, el %1RM medido coincide
// (87% contra 87%, 69% contra 66%, 64% contra 60%).
const PCT_POR_REPS = {
  1: 100, 2: 97, 3: 93, 4: 90, 5: 87, 6: 85, 7: 83, 8: 80, 9: 77, 10: 75,
  11: 73, 12: 70, 13: 68, 14: 66, 15: 65, 16: 64, 17: 63, 18: 62, 19: 61,
  20: 60, 22: 57, 25: 55, 30: 50,
};

export function pctDe1rm(reps) {
  const r = Math.round(Number(reps) || 0);
  if (r < 1) return null;
  if (PCT_POR_REPS[r]) return PCT_POR_REPS[r];
  const claves = Object.keys(PCT_POR_REPS).map(Number).sort((a, b) => a - b);
  if (r > claves[claves.length - 1]) return 45;
  for (let i = 0; i < claves.length - 1; i++) {
    if (r >= claves[i] && r <= claves[i + 1]) {
      const t = (r - claves[i]) / (claves[i + 1] - claves[i]);
      return Math.round(PCT_POR_REPS[claves[i]] * (1 - t) + PCT_POR_REPS[claves[i + 1]] * t);
    }
  }
  return null;
}

/** Redondea al incremento real de la sala. Prescribir 43,7 kg no sirve: no hay
 *  cómo armarlo. */
export function redondear(kg, paso = 2.5) {
  if (!(kg > 0)) return null;
  const p = paso > 0 ? paso : 2.5;
  return Math.round(kg / p) * p;
}

/** EL PESO PARA UNA SERIE. Es la única función que la pantalla y el pedido a la
 *  IA necesitan: devuelve los kilos, de dónde salieron y qué tan confiable es.
 *  Si no se puede calcular, devuelve kg null CON el motivo, nunca un número
 *  inventado. */
export function pesoParaSerie({ test = null, historia = [], coeficiente = 1, reps, paso = 2.5 } = {}) {
  const base = e1rmPara({ test, historia, coeficiente });
  const pct = pctDe1rm(reps);
  if (!base.kg || !pct) {
    return { kg: null, porque: base.porque || 'Faltan las repeticiones para poder calcular el peso.',
      fuente: base.fuente, confianza: base.confianza, convieneRetestear: base.convieneRetestear };
  }
  const bruto = base.kg * pct / 100;
  return {
    kg: redondear(bruto, paso),
    bruto,
    pct,
    e1rm: Math.round(base.kg * 10) / 10,
    fuente: base.fuente,
    confianza: base.confianza,
    porque: base.porque,
    convieneRetestear: base.convieneRetestear,
    enPalabras: `${redondear(bruto, paso)} kg — ${pct}% de ${Math.round(base.kg)} kg, que sale de ${base.fuente === 'historia' ? 'lo que ya levantó' : 'su test de fuerza'}.`,
  };
}

// ── 5) CUÁNDO NO HAY QUE TESTEAR ──────────────────────────────────────────
// Manu, 16/12: "agregar una opción de no realizar test ni pedirlo cuando hay
// gestos técnicos que no son buenos, la prioridad debe ser mejorarlos no
// testear sobre ellos".
//
// Esto es criterio clínico puro y por eso vale más que cualquier factor de
// corrección: un 1RM medido sobre un patrón que la persona no ejecuta bien no
// mide fuerza, mide hasta dónde aguanta la compensación. Y además la carga el
// riesgo de lesión donde ya hay un déficit.
//
// `calidad` son las filas del screening de calidad de movimiento:
// { patron, valor }. Los valores que frenan el test son los que dicen que no
// puede ejecutarlo o que lo ejecuta con compensación marcada.
// Qué patrón del screening gobierna cada test de fuerza. Sin este mapa la
// pregunta "¿conviene testear?" no se puede contestar: una compensación en la
// sentadilla no dice nada sobre un press militar.
//
// OJO, Y ES UN HUECO REAL: el screening de calidad de movimiento mide seis
// patrones y NINGUNO es de tren superior. Así que para banca, press militar,
// remo y dominadas este control no puede opinar — y lo dice, en lugar de dar
// un visto bueno que no tiene con qué respaldar.
export const PATRON_DEL_TEST = {
  squat:       { patrones: ['Sentadilla', 'Sentadilla a una pierna'], tren: 'inferior' },
  deadlift:    { patrones: ['Bisagra de cadera', 'Dead bug'],         tren: 'inferior' },
  hip_thrust:  { patrones: ['Bisagra de cadera'],                     tren: 'inferior' },
  bench:       { patrones: [],                                        tren: 'superior' },
  press_mil:   { patrones: [],                                        tren: 'superior' },
  remo_apoyo:  { patrones: [],                                        tren: 'superior' },
  pull_ups:    { patrones: [],                                        tren: 'superior' },
};

// Lo que FRENA un test, por gravedad.
const NO_PUEDE = /no puede realizarlo/i;                       // bloquea
const COMPENSA = /compensaciones marcadas|inestabilidad marcada|pierde neutro lumbar|inestable bilateral|falla bilateral/i;  // advierte

// Umbral de asimetría en el alcance anterior del Y-Balance. Es el mismo que ya
// usa calcYBalance para marcar `simetrico`, y el habitual en la literatura de
// riesgo de lesión. No lo invento acá: lo tomo del que el sistema ya aplicaba.
export const ASIMETRIA_CM = 4;

/** ¿Conviene aplicarle este test de fuerza a esta persona hoy?
 *
 *  Manu, 16/12: "la pantalla de fuerza no puede permitir aplicar un test a
 *  alguien que tiene compensaciones marcadas o asimetrías grandes para el
 *  mismo. O al menos debe sugerir no hacerlo hasta no corregir la técnica."
 *
 *  Devuelve { testear, nivel, motivo, queHacerEnLugar, señales }.
 *    nivel 'bloquea'  → no puede ejecutar el patrón. No se testea.
 *    nivel 'advierte' → compensación marcada o asimetría grande. Se desaconseja
 *                       y hay que confirmarlo a propósito.
 *    nivel 'ok'       → adelante.
 *
 *  Un test de fuerza máxima sobre un patrón que no se ejecuta bien NO MIDE
 *  FUERZA: mide hasta dónde aguanta la compensación, y pone la carga máxima
 *  justo donde ya hay un déficit. Por eso esto vale más que cualquier factor
 *  de corrección.
 */
export function convieneTestear({ testId = null, nombre = null, patron = null, calidad = [], yBalance = null } = {}) {
  const señales = [];
  // LOS TESTS PROPIOS TAMBIÉN TIENEN PATRÓN. Hasta el 28/12 esto leía
  // PATRON_DEL_TEST[testId] directo: con un test a medida (ct1, ct2, ct3) no
  // encontraba nada, devolvía "adelante" y el control no se aplicaba. Y en esta
  // base la mayoría de los tests de pierna SON propios — 17 socios no tienen
  // otro. O sea: el freno que se puso el 16/12 casi no llegaba a funcionar
  // donde más hace falta, que es la sentadilla.
  const idEfectivo = testEstandarDe(testId, nombre);
  const mapa = idEfectivo ? PATRON_DEL_TEST[idEfectivo] : null;

  // Qué patrones hay que mirar: los del test, o el que venga suelto.
  const aMirar = mapa ? mapa.patrones : (patron ? [patron] : []);

  // Sin patrón que mirar no hay nada que objetar, pero no es un visto bueno.
  if (!aMirar.length) {
    return {
      testear: true, nivel: 'ok', motivo: null, queHacerEnLugar: null, señales,
      sinCobertura: Boolean(mapa && mapa.tren === 'superior'),
      nota: mapa && mapa.tren === 'superior'
        ? 'El screening de calidad de movimiento no mide ningún patrón de tren superior, así que este control no puede opinar sobre este test. Mirá la técnica vos.'
        : null,
    };
  }

  const filas = (calidad || []).filter(c =>
    aMirar.some(p => String(c?.patron || '').toLowerCase() === String(p).toLowerCase()));

  let bloquea = null, advierte = null;
  for (const f of filas) {
    const v = String(f.valor || '');
    if (NO_PUEDE.test(v)) { bloquea = f; señales.push(`${f.patron}: ${v}`); }
    else if (COMPENSA.test(v)) { advierte = advierte || f; señales.push(`${f.patron}: ${v}`); }
  }

  // Asimetría: sólo pesa en los tests de tren inferior, que es lo que el
  // Y-Balance mide. Aplicarla a un press militar sería ruido.
  let asimetria = null;
  if (yBalance && yBalance.medido && (!mapa || mapa.tren === 'inferior')) {
    const dif = Number(yBalance.difAntCm);
    if (dif >= ASIMETRIA_CM) {
      asimetria = dif;
      señales.push(`Y-Balance: ${dif} cm de diferencia entre lados (lado corto: ${yBalance.ladoCorto || 'sin determinar'})`);
    }
  }
  // Un patrón unilateral que falla de un solo lado también es asimetría.
  const unilateral = filas.find(f => /falla (derech|izquierd)|inestable (derech|izquierd)/i.test(String(f.valor || '')));
  if (unilateral) señales.push(`${unilateral.patron}: ${unilateral.valor}`);

  if (bloquea) {
    return {
      testear: false, nivel: 'bloquea', señales,
      motivo: `El screening dice "${bloquea.valor}" en ${bloquea.patron}. No se puede medir la fuerza máxima de un patrón que la persona no ejecuta.`,
      queHacerEnLugar: `Enseñar ${bloquea.patron} antes de cargarlo. Mientras tanto, la carga sale de la propia historia del socio o de una regresión del ejercicio, no de un test.`,
    };
  }

  if (advierte || asimetria || unilateral) {
    const partes = [];
    if (advierte) partes.push(`el screening dice "${advierte.valor}" en ${advierte.patron}`);
    if (asimetria) partes.push(`hay ${asimetria} cm de asimetría entre lados en el Y-Balance, por encima del umbral de ${ASIMETRIA_CM} cm`);
    if (unilateral && !advierte) partes.push(`${unilateral.patron} falla de un solo lado (${unilateral.valor})`);
    return {
      testear: false, nivel: 'advierte', señales,
      motivo: `No conviene testear todavía: ${partes.join(' y ')}. Un test máximo acá no mide fuerza, mide hasta dónde aguanta la compensación, y pone la carga máxima justo donde está el déficit.`,
      queHacerEnLugar: 'Corregir la técnica primero y volver a testear cuando el screening deje de marcarlo. Si aun así querés hacerlo, se puede, pero queda registrado que se hizo sobre un patrón marcado.',
    };
  }

  return { testear: true, nivel: 'ok', motivo: null, queHacerEnLugar: null, señales };
}

/** Los patrones de un cliente que hoy no hay que testear, para no ofrecer el
 *  test en lugar de ofrecerlo y después negarlo. */
export function patronesSinTest(calidad = []) {
  return (calidad || [])
    .filter(c => NO_PUEDE.test(String(c?.valor || '')) || COMPENSA.test(String(c?.valor || '')))
    .map(c => ({ patron: c.patron, valor: c.valor,
      nivel: NO_PUEDE.test(String(c.valor || '')) ? 'bloquea' : 'advierte' }));
}

// ── NOTA SOBRE DÓNDE SE USA ESTO ─────────────────────────────────────────
// El kilo final NO se calcula acá: lo calcula `sugerirPeso` en
// src/planificacion.js, que ya resolvía peso corporal, ejercicios por tiempo,
// ventanas de potencia, carga por mano y transferencia entre ejercicios. Este
// archivo le provee la pieza que le faltaba: EL 1RM CORREGIDO Y RECONCILIADO.
//
// Se hizo así a propósito. Llegué a escribir acá una segunda función que
// completaba los pesos de la sesión de la IA por su cuenta, y la saqué: dos
// motores de carga terminan dando dos números distintos para el mismo
// ejercicio, y el día que no coincidan nadie sabe cuál es el bueno. Es la
// misma lección que dejó el lado de fisio con los protocolos, donde el
// razonador y el validador tuvieron que mirar el MISMO protocolo.

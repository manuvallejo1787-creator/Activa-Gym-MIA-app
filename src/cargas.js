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

// ── CONFIANZA DE UN TEST, POR LAS REPETICIONES CON QUE SE HIZO ────────────
export const CONFIANZA = {
  alta:  { k: 'alta',  label: 'alta',          factor: 1.04, maxReps: 6,
           porque: 'Test de 6 repeticiones o menos. Con este anclaje el %1RM medido coincide con la tabla (87% contra 87%).' },
  media: { k: 'media', label: 'media',         factor: 1.27, maxReps: 10,
           porque: 'Test de 7 a 10 repeticiones. El 1RM sale alrededor de 27% bajo; se corrige, pero conviene repetirlo con menos repeticiones.' },
  baja:  { k: 'baja',  label: 'baja',          factor: 1.38, maxReps: Infinity,
           porque: 'Test de más de 10 repeticiones. El 1RM sale alrededor de 38% bajo. Se corrige de forma provisoria y se reemplaza apenas haya un test de 10 repeticiones o menos.' },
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
  if (!conf) return null;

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
const NO_TESTEAR = /no puede realizarlo|compensaci[oó]n marcada|dolor al ejecutar|no lo ejecuta/i;

/** ¿Conviene pedirle un test de fuerza de este patrón a esta persona?
 *  Devuelve { testear, motivo, queHacerEnLugar }. Cuando dice que no, NO es un
 *  bloqueo administrativo: es una indicación, y por eso viene con qué hacer en
 *  su lugar. */
export function convieneTestear({ patron, calidad = [] } = {}) {
  if (!patron) return { testear: true, motivo: null, queHacerEnLugar: null };
  const fila = (calidad || []).find(c =>
    String(c?.patron || '').toLowerCase().includes(String(patron).toLowerCase()) ||
    String(patron).toLowerCase().includes(String(c?.patron || '').toLowerCase()));
  if (!fila) return { testear: true, motivo: null, queHacerEnLugar: null };
  if (NO_TESTEAR.test(String(fila.valor || ''))) {
    return {
      testear: false,
      motivo: `El screening dice "${fila.valor}" en ${fila.patron}. Un test de fuerza sobre un patrón que no se ejecuta bien no mide fuerza: mide hasta dónde aguanta la compensación, y carga el riesgo justo donde ya hay un déficit.`,
      queHacerEnLugar: `Trabajar ${fila.patron} para enseñar el patrón, y prescribir la carga por la propia historia del socio o por una regresión del ejercicio. Volver a considerar el test cuando el screening deje de marcarlo.`,
    };
  }
  return { testear: true, motivo: null, queHacerEnLugar: null };
}

/** Los patrones de un cliente que NO hay que testear hoy. Lo usa la pantalla
 *  de fuerza para no ofrecer el test, y el plan para explicar por qué la carga
 *  salió de la historia y no de un test. */
export function patronesSinTest(calidad = []) {
  return (calidad || [])
    .filter(c => NO_TESTEAR.test(String(c?.valor || '')))
    .map(c => ({ patron: c.patron, valor: c.valor }));
}

// ── 6) COMPLETAR LOS PESOS DE UNA SESIÓN QUE DEVOLVIÓ LA IA ───────────────
// El pedido le dice a la IA que no escriba kilos. Esta función es la que los
// pone, DESPUÉS, con aritmética. Si la IA igual escribió un número, se
// sobrescribe: por eso el pedido se lo avisa.
//
// `resolver` es la función que, dado el nombre de un ejercicio, devuelve
// { testId, coeficiente } — hoy la provee src/transferencia.js. Se pasa como
// parámetro para no atar este archivo a ese modelo: el día que cambie, cambia
// en un solo lugar.
/**
 * @param sesion      los bloques tal como los devolvió la IA
 * @param testsPorId  { [testId]: fila de fuerza_tests }
 * @param historiaPorEjercicio { [ejercicioId]: [filas de ejecucion_registros] }
 * @param resolver    (nombre) => { testId, coeficiente, modo }
 */
export function completarPesos({ sesion, testsPorId = {}, historiaPorEjercicio = {}, resolver, paso = 2.5 } = {}) {
  if (!sesion || !Array.isArray(sesion.blocks)) return { sesion, puestos: 0, sinPeso: [] };
  let puestos = 0;
  const sinPeso = [];

  const blocks = sesion.blocks.map(b => ({
    ...b,
    items: (b.items || b.ejercicios || []).map(it => {
      const nombre = it.nombre || it.name || '';
      const tr = resolver ? resolver(nombre) : null;
      // Un ejercicio de peso corporal no lleva kilos y eso no es una falla.
      if (tr && tr.modo === 'corporal') {
        return { ...it, peso: null, peso_porque: 'Es de peso corporal: no lleva carga externa.' };
      }
      const reps = Number(String(it.reps ?? '').match(/\d+/)?.[0]) || 0;
      const r = pesoParaSerie({
        test: tr?.testId ? testsPorId[tr.testId] : null,
        historia: historiaPorEjercicio[it.ejercicio_id || it.id] || [],
        coeficiente: tr?.coeficiente ?? tr?.coef ?? 1,
        reps, paso,
      });
      if (r.kg == null) {
        sinPeso.push({ nombre, porque: r.porque });
        return { ...it, peso: null, peso_porque: r.porque };
      }
      puestos++;
      return {
        ...it,
        peso: r.kg,
        peso_porque: r.enPalabras,
        peso_fuente: r.fuente,
        peso_confianza: r.confianza?.k || null,
        conviene_retestear: r.convieneRetestear || false,
      };
    }),
  }));

  return { sesion: { ...sesion, blocks }, puestos, sinPeso };
}

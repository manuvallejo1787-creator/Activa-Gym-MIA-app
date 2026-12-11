// ═══════════════════════════════════════════════════════════════════════════
// cuestionarios.js — LAS ESCALAS, CON SUS PREGUNTAS Y SU CUENTA
//
// Manu, 10/12: "Las encuestas tipo dash siguen sin ser las versiones
// reducidas y siguen sin aparecer las preguntas, con la cuenta automática."
//
// LO QUE HABÍA
// Nada. El DASH de la evaluación no era el completo ni el reducido: era UN
// campo numérico con el placeholder "Puntaje calculado". Es decir, el fisio
// tenía que conseguir el cuestionario en papel, pasarlo, sumar a mano,
// aplicar la fórmula a mano, y tipear el resultado. Lo mismo el KOOS —cinco
// números a mano, uno por subescala— y el LEFS. La única hecha de verdad era
// el ODI, con sus 10 secciones y su porcentaje automático.
//
// LAS VERSIONES REDUCIDAS, VERIFICADAS (10/12/2026)
// · QuickDASH: 11 ítems en lugar de los 30 del DASH. Correlación r > 0,9 con
//   el DASH completo. Institute for Work & Health, 2005.
// · KOOS-12: 12 ítems en lugar de los 42 del KOOS. Reduce la carga para el
//   paciente un 70%. Tres dominios de 4 ítems: dolor, función, calidad de
//   vida. Gandek & Ware, Osteoarthritis and Cartilage, 2019.
// · LEFS: NO tiene versión reducida validada. Son 20 ítems y 5 minutos: ya es
//   la versión corta. No se recorta nada inventando una.
// · ODI: 10 secciones ES el instrumento. No hay nada que reducir.
//
// EL TEXTO DE LAS PREGUNTAS
// Los cuestionarios son propiedad de sus autores —IWH para el QuickDASH, el
// grupo KOOS para el KOOS-12— y son gratuitos para uso clínico pero piden
// registro. La redacción EXACTA de la versión española validada es lo que
// hace que el puntaje sea comparable con la literatura.
// Lo que está acá son descriptores funcionales, en un solo lugar, para que
// Manu pegue encima la redacción oficial cuando la baje:
//   QuickDASH español → dash.iwh.on.ca (versiones de España, Chile, México)
//   KOOS-12 español   → koos.nu
// La fórmula y la estructura sí son las oficiales, y no cambian al cambiar el
// texto de los ítems.
//
// LA REGLA QUE ATRAVIESA TODO ESTE ARCHIVO
// Una pregunta sin responder NO vale cero. En el KOOS, 0 significa "ningún
// problema": contar las no respondidas como 0 devolvería una rodilla
// perfecta. En el QuickDASH, al revés, bajaría la discapacidad. Es la misma
// familia de error que esta semana firmó un tratamiento en "$ 0" y hacía
// avanzar fases con "≥ 0". Acá: se cuentan las respondidas, y si no alcanzan
// el mínimo del instrumento, NO HAY PUNTAJE — se dice cuántas faltan.

// ─── Las escalas de respuesta ──────────────────────────────────────────────
// Cada instrumento tiene la suya, y el orden importa: en el QuickDASH 1 es
// "sin dificultad" y 5 "incapaz"; en el KOOS 0 es "ninguno" y 4 "extremo".
export const ESCALA = {
  quickdash_dificultad: { min: 1, max: 5, opciones: [
    { v: 1, label: 'Sin dificultad' }, { v: 2, label: 'Dificultad leve' },
    { v: 3, label: 'Dificultad moderada' }, { v: 4, label: 'Dificultad severa' },
    { v: 5, label: 'Incapaz de hacerlo' }] },
  quickdash_sintoma: { min: 1, max: 5, opciones: [
    { v: 1, label: 'Ninguno' }, { v: 2, label: 'Leve' }, { v: 3, label: 'Moderado' },
    { v: 4, label: 'Severo' }, { v: 5, label: 'Extremo' }] },
  quickdash_interferencia: { min: 1, max: 5, opciones: [
    { v: 1, label: 'Para nada' }, { v: 2, label: 'Un poco' }, { v: 3, label: 'Moderadamente' },
    { v: 4, label: 'Bastante' }, { v: 5, label: 'Muchísimo' }] },
  koos: { min: 0, max: 4, opciones: [
    { v: 0, label: 'Ninguno' }, { v: 1, label: 'Leve' }, { v: 2, label: 'Moderado' },
    { v: 3, label: 'Severo' }, { v: 4, label: 'Extremo' }] },
  lefs: { min: 0, max: 4, opciones: [
    { v: 0, label: 'Incapaz' }, { v: 1, label: 'Mucha dificultad' },
    { v: 2, label: 'Dificultad moderada' }, { v: 3, label: 'Poca dificultad' },
    { v: 4, label: 'Sin dificultad' }] },
  odi: { min: 0, max: 5, opciones: [
    { v: 0, label: '0 · sin limitación' }, { v: 1, label: '1' }, { v: 2, label: '2' },
    { v: 3, label: '3' }, { v: 4, label: '4' }, { v: 5, label: '5 · máxima limitación' }] },
};

// ─── Los instrumentos ──────────────────────────────────────────────────────
export const CUESTIONARIOS = {

  // ── QuickDASH ───────────────────────────────────────────────────────────
  // 11 ítems. Fórmula oficial: ([suma de n respuestas / n] − 1) × 25.
  // Hacen falta al menos 10 de 11: con dos sin responder el instrumento NO se
  // puntúa, y eso es una regla del instrumento, no una elección nuestra.
  quickdash: {
    clave: 'quickdash',
    nombre: 'QuickDASH — Función del miembro superior',
    version: 'Versión reducida de 11 ítems (el DASH completo tiene 30)',
    regiones: ['hombro', 'codo', 'muneca', 'esc'],
    direccion: 'mas_alto_peor',
    rango: [0, 100],
    minRespuestas: 10,
    tiempo: '2–3 min',
    consigna: 'Sobre la ÚLTIMA SEMANA. Si no hizo una actividad, estimar la dificultad que habría tenido.',
    // MCID: la literatura no coincide, y conviene saberlo antes de decirle a
    // un paciente que mejoró. Inglés: 8–12 según algunas series, ~15,9 en
    // otras. La validación española reporta MCID95% = 20 puntos.
    mcid: { valor: 15.9, rango: [8, 20],
      nota: 'La literatura no coincide: 8–12 en algunas series, ~15,9 en otras, y 20 en la validación española (MCID95%). Por debajo de 8 puntos el cambio no se distingue del error de medición.' },
    referencia: 'Beaton DE et al. J Bone Joint Surg Am. 2005;87(5):1038-46. Validación española: Hervás MT et al.',
    fuenteTexto: 'dash.iwh.on.ca — versiones en español de España, Chile, México y Puerto Rico',
    interpretar: (s) => s <= 20 ? { k: 'casi_normal', label: 'Casi normal', color: '#16A34A' }
      : s <= 40 ? { k: 'leve', label: 'Discapacidad leve', color: '#65A30D' }
      : s <= 60 ? { k: 'moderada', label: 'Discapacidad moderada', color: '#D97706' }
      : { k: 'severa', label: 'Discapacidad severa', color: '#DC2626' },
    items: [
      { id: 'qd1', escala: 'quickdash_dificultad', texto: 'Abrir un frasco nuevo o muy apretado' },
      { id: 'qd2', escala: 'quickdash_dificultad', texto: 'Hacer tareas domésticas pesadas (lavar paredes, lavar pisos)' },
      { id: 'qd3', escala: 'quickdash_dificultad', texto: 'Llevar una bolsa de compras o un portafolio' },
      { id: 'qd4', escala: 'quickdash_dificultad', texto: 'Lavarse la espalda' },
      { id: 'qd5', escala: 'quickdash_dificultad', texto: 'Usar un cuchillo para cortar comida' },
      { id: 'qd6', escala: 'quickdash_dificultad', texto: 'Actividades recreativas con fuerza o impacto en el brazo, hombro o mano (tenis, martillar, golf)' },
      { id: 'qd7', escala: 'quickdash_interferencia', texto: 'En la última semana, cuánto interfirió el problema del brazo, hombro o mano con sus actividades sociales habituales (familia, amigos, vecinos, grupos)' },
      { id: 'qd8', escala: 'quickdash_interferencia', texto: 'En la última semana, cuánto se vio limitado en su trabajo u otras actividades diarias habituales por el problema del brazo, hombro o mano' },
      { id: 'qd9', escala: 'quickdash_sintoma', texto: 'Dolor en el brazo, hombro o mano' },
      { id: 'qd10', escala: 'quickdash_sintoma', texto: 'Hormigueo o sensación de pinchazos en el brazo, hombro o mano' },
      { id: 'qd11', escala: 'quickdash_dificultad', texto: 'Dificultad para dormir por el dolor en el brazo, hombro o mano' },
    ],
  },

  // ── KOOS-12 ─────────────────────────────────────────────────────────────
  // 12 ítems en tres dominios de 4. Cada ítem 0–4. Cada dominio y el resumen
  // se transforman a 0–100 donde 100 = sin problemas: es la convención del
  // KOOS, al revés del QuickDASH. Un dominio se puntúa con al menos la mitad
  // de sus ítems respondidos (regla del instrumento).
  koos12: {
    clave: 'koos12',
    nombre: 'KOOS-12 — Rodilla',
    version: 'Versión reducida de 12 ítems (el KOOS completo tiene 42)',
    regiones: ['rodilla'],
    direccion: 'mas_alto_mejor',
    rango: [0, 100],
    minPorDominio: 2,     // la mitad de los 4 ítems de cada dominio
    tiempo: '3 min',
    consigna: 'Sobre la ÚLTIMA SEMANA, pensando en la rodilla afectada.',
    mcid: { valor: 10, rango: [8, 10],
      nota: 'MCID habitual del KOOS: 8 a 10 puntos por dominio.' },
    referencia: 'Gandek B, Ware JE. Osteoarthritis Cartilage. 2019;27(5):762-770.',
    fuenteTexto: 'koos.nu — versión en español',
    dominios: {
      dolor:   { label: 'Dolor', items: ['k1', 'k2', 'k3', 'k4'] },
      funcion: { label: 'Función', items: ['k5', 'k6', 'k7', 'k8'] },
      calidad: { label: 'Calidad de vida', items: ['k9', 'k10', 'k11', 'k12'] },
    },
    interpretar: (s) => s >= 75 ? { k: 'buena', label: 'Buena función', color: '#16A34A' }
      : s >= 50 ? { k: 'moderada', label: 'Función moderada', color: '#D97706' }
      : { k: 'comprometida', label: 'Función comprometida', color: '#DC2626' },
    items: [
      { id: 'k1',  escala: 'koos', dominio: 'dolor',   texto: 'Dolor al girar o pivotear sobre la rodilla' },
      { id: 'k2',  escala: 'koos', dominio: 'dolor',   texto: 'Dolor al estirar la rodilla completamente' },
      { id: 'k3',  escala: 'koos', dominio: 'dolor',   texto: 'Dolor al subir o bajar escaleras' },
      { id: 'k4',  escala: 'koos', dominio: 'dolor',   texto: 'Dolor al estar de pie' },
      { id: 'k5',  escala: 'koos', dominio: 'funcion', texto: 'Dificultad para levantarse de estar sentado' },
      { id: 'k6',  escala: 'koos', dominio: 'funcion', texto: 'Dificultad para agacharse al piso o recoger algo' },
      { id: 'k7',  escala: 'koos', dominio: 'funcion', texto: 'Dificultad para entrar o salir del auto' },
      { id: 'k8',  escala: 'koos', dominio: 'funcion', texto: 'Dificultad para correr' },
      { id: 'k9',  escala: 'koos', dominio: 'calidad', texto: 'Con qué frecuencia es consciente del problema de su rodilla' },
      { id: 'k10', escala: 'koos', dominio: 'calidad', texto: 'Ha modificado su forma de vida para evitar actividades que dañen la rodilla' },
      { id: 'k11', escala: 'koos', dominio: 'calidad', texto: 'Cuánta falta de confianza le genera su rodilla' },
      { id: 'k12', escala: 'koos', dominio: 'calidad', texto: 'En general, cuánta dificultad tiene con su rodilla' },
    ],
  },

  // ── LEFS ────────────────────────────────────────────────────────────────
  // 20 ítems × 4 = 80. NO tiene versión reducida validada: ya es la corta.
  lefs: {
    clave: 'lefs',
    nombre: 'LEFS — Función del miembro inferior',
    version: '20 ítems. No existe versión reducida validada: ésta ya es la corta.',
    regiones: ['rodilla', 'tobillo', 'cadera'],
    direccion: 'mas_alto_mejor',
    rango: [0, 80],
    minRespuestas: 18,
    tiempo: '5 min',
    consigna: 'Cuánta dificultad tendría HOY para hacer cada actividad, por su problema del miembro inferior.',
    mcid: { valor: 9, rango: [9, 9], nota: 'MCID del LEFS: 9 puntos sobre 80.' },
    referencia: 'Binkley JM et al. Phys Ther. 1999;79(4):371-83.',
    fuenteTexto: 'Versión española validada: Cruz-Díaz D et al.',
    interpretar: (s) => s >= 60 ? { k: 'minima', label: 'Discapacidad mínima', color: '#16A34A' }
      : s >= 40 ? { k: 'moderada', label: 'Discapacidad moderada', color: '#D97706' }
      : { k: 'severa', label: 'Discapacidad severa', color: '#DC2626' },
    items: [
      'Cualquier actividad de su trabajo, tarea doméstica o estudio habitual',
      'Sus pasatiempos, actividades recreativas o deportivas',
      'Entrar o salir de la bañera',
      'Caminar entre habitaciones',
      'Ponerse los zapatos o las medias',
      'Agacharse en cuclillas',
      'Levantar un objeto del piso, como una bolsa de compras',
      'Hacer actividades livianas en la casa',
      'Hacer actividades pesadas en la casa',
      'Entrar o salir del auto',
      'Caminar dos cuadras',
      'Caminar un kilómetro y medio',
      'Subir o bajar diez escalones (un piso)',
      'Estar de pie una hora',
      'Estar sentado una hora',
      'Correr en terreno plano',
      'Correr en terreno irregular',
      'Girar o cambiar de dirección mientras corre',
      'Saltar',
      'Darse vuelta en la cama',
    ].map((texto, i) => ({ id: 'lf' + (i + 1), escala: 'lefs', texto })),
  },

  // ── ODI ─────────────────────────────────────────────────────────────────
  // 10 secciones × 5. Ya estaba en la evaluación y andaba: se trae acá para
  // que las cuatro escalas se carguen, se cuenten y se guarden igual, en
  // lugar de tener una bien hecha y tres a mano.
  odi: {
    clave: 'odi',
    nombre: 'ODI — Índice de discapacidad de Oswestry',
    version: '10 secciones. Es el instrumento completo: no hay versión reducida.',
    regiones: ['lumbar', 'columna'],
    direccion: 'mas_alto_peor',
    rango: [0, 100],
    minRespuestas: 9,
    tiempo: '5 min',
    consigna: 'Elegir UNA opción por sección, la que describa mejor su situación HOY.',
    mcid: { valor: 10, rango: [10, 12], nota: 'MCID del ODI: 10 a 12 puntos porcentuales.' },
    referencia: 'Fairbank JC, Pynsent PB. Spine. 2000;25(22):2940-52.',
    fuenteTexto: 'Versión española validada: Flórez García MT et al.',
    interpretar: (s) => s <= 20 ? { k: 'minima', label: 'Discapacidad mínima', color: '#16A34A' }
      : s <= 40 ? { k: 'moderada', label: 'Discapacidad moderada', color: '#65A30D' }
      : s <= 60 ? { k: 'severa', label: 'Discapacidad severa', color: '#D97706' }
      : s <= 80 ? { k: 'muy_severa', label: 'Discapacidad muy severa', color: '#DC2626' }
      : { k: 'postrado', label: 'Postrado o exagerando', color: '#991B1B' },
    items: ['Intensidad del dolor', 'Cuidado personal', 'Levantar peso', 'Caminar',
      'Estar sentado', 'Estar de pie', 'Dormir', 'Vida sexual', 'Vida social', 'Viajar']
      .map((texto, i) => ({ id: 'odi' + (i + 1), escala: 'odi', texto })),
  },
};

// Qué escalas corresponden a una región. Antes esto era un `includes` escrito
// a mano en la pantalla, y por eso el DASH aparecía en hombro pero el LEFS en
// ninguna parte.
export function cuestionariosDe(region) {
  if (!region) return [];
  return Object.values(CUESTIONARIOS).filter(c => c.regiones.includes(region));
}

// ─── LA CUENTA ─────────────────────────────────────────────────────────────
// Devuelve siempre la misma forma, y NUNCA un puntaje que no se pueda
// sostener. Si faltan respuestas, `score` es null y `faltan` dice cuántas.
//
// `respuestas` es un objeto { idDelItem: valor }. Un valor ausente, vacío o
// no numérico es una pregunta SIN RESPONDER, no un cero.
export function puntuar(clave, respuestas = {}) {
  const c = CUESTIONARIOS[clave];
  if (!c) return { score: null, valido: false, motivo: `No existe el cuestionario "${clave}".` };

  // La lectura de un valor. Acá vive la regla: vacío no es cero.
  const leer = (id) => {
    const v = respuestas?.[id];
    if (v === null || v === undefined || String(v).trim() === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  const vals = c.items.map(it => ({ id: it.id, dominio: it.dominio, v: leer(it.id) }));
  const resp = vals.filter(x => x.v !== null);
  const total = c.items.length;
  const faltan = total - resp.length;

  const base = {
    clave, nombre: c.nombre, direccion: c.direccion, rango: c.rango,
    total, respondidas: resp.length, faltan,
    sinResponder: vals.filter(x => x.v === null).map(x => x.id),
    mcid: c.mcid,
  };

  // ── KOOS-12: tres dominios, cada uno con su propio mínimo ──────────────
  if (clave === 'koos12') {
    const dominios = {};
    let sumaDom = 0, domsOk = 0;
    for (const [k, d] of Object.entries(c.dominios)) {
      const propios = resp.filter(x => d.items.includes(x.id));
      if (propios.length < c.minPorDominio) {
        dominios[k] = { label: d.label, score: null, respondidas: propios.length,
          total: d.items.length,
          motivo: `Hacen falta al menos ${c.minPorDominio} de ${d.items.length} respuestas.` };
        continue;
      }
      // 0 = ningún problema, 4 = extremo → se invierte para que 100 sea bueno.
      const media = propios.reduce((s, x) => s + x.v, 0) / propios.length;
      const sc = Math.round(100 - media * 25);
      dominios[k] = { label: d.label, score: sc, respondidas: propios.length, total: d.items.length };
      sumaDom += sc; domsOk++;
    }
    // El resumen sólo existe si los TRES dominios se pudieron puntuar: un
    // promedio de dos dominios no es el "impacto global" del instrumento.
    const score = domsOk === 3 ? Math.round(sumaDom / 3) : null;
    return {
      ...base, dominios, score,
      valido: score !== null,
      motivo: score !== null ? null
        : `Faltan respuestas: el resumen necesita los tres dominios puntuables (${domsOk} de 3 lo están).`,
      interpretacion: score !== null ? c.interpretar(score) : null,
    };
  }

  // ── Los de un solo puntaje ─────────────────────────────────────────────
  if (resp.length < c.minRespuestas) {
    return { ...base, score: null, valido: false, interpretacion: null,
      motivo: `Hacen falta al menos ${c.minRespuestas} de ${total} respuestas para calcular el puntaje. ` +
        `Hay ${resp.length}: faltan ${c.minRespuestas - resp.length}.` };
  }

  const suma = resp.reduce((s, x) => s + x.v, 0);
  let score;
  if (clave === 'quickdash') {
    // Fórmula oficial: ([suma / n] − 1) × 25. NO es una suma simple.
    score = Math.round(((suma / resp.length) - 1) * 25 * 10) / 10;
  } else if (clave === 'odi') {
    // Porcentaje sobre las secciones RESPONDIDAS, que es la regla cuando el
    // paciente deja una en blanco (por ejemplo, vida sexual).
    score = Math.round((suma / (resp.length * 5)) * 100);
  } else if (clave === 'lefs') {
    // Suma directa sobre 80. Si falta una respuesta se prorratea, para no
    // castigar el puntaje por una pregunta que el paciente no contestó.
    score = Math.round((suma / (resp.length * 4)) * c.rango[1]);
  } else {
    score = suma;
  }

  return { ...base, score, valido: true, interpretacion: c.interpretar(score), motivo: null };
}

// ─── COMPARAR DOS TOMAS ────────────────────────────────────────────────────
// Lo que convierte un número en una decisión: ¿el cambio supera el error de
// medición del instrumento? Sin esto, "bajó 4 puntos" se lee como mejoría
// cuando puede ser ruido.
export function compararTomas(clave, antes, ahora) {
  const a = puntuar(clave, antes), b = puntuar(clave, ahora);
  if (!a.valido || !b.valido) {
    return { hay: false, motivo: !a.valido ? `La toma anterior no se puede puntuar: ${a.motivo}` : `La toma actual no se puede puntuar: ${b.motivo}` };
  }
  const c = CUESTIONARIOS[clave];
  const delta = Math.round((b.score - a.score) * 10) / 10;
  // Mejorar es bajar o subir según el instrumento. Confundirlo es decirle a
  // un paciente con la rodilla peor que mejoró.
  const mejoro = c.direccion === 'mas_alto_peor' ? delta < 0 : delta > 0;
  const magnitud = Math.abs(delta);
  const piso = c.mcid?.rango?.[0] ?? c.mcid?.valor ?? 0;
  const techo = c.mcid?.valor ?? piso;

  return {
    hay: true, antes: a.score, ahora: b.score, delta, mejoro,
    supera: magnitud >= techo,
    dudoso: magnitud >= piso && magnitud < techo,
    ruido: magnitud < piso,
    mcid: c.mcid,
    veredicto: magnitud < piso
      ? `Cambió ${magnitud} punto(s), por debajo del umbral del instrumento (${piso}): no se distingue del error de medición.`
      : magnitud < techo
        ? `Cambió ${magnitud} punto(s) — ${mejoro ? 'a favor' : 'en contra'}. Está en la zona dudosa del instrumento (${piso}–${techo}): es un cambio real para algunas series y ruido para otras.`
        : `Cambió ${magnitud} punto(s) — ${mejoro ? 'mejoró' : 'empeoró'} por encima del umbral clínico (${techo}): es un cambio que importa.`,
  };
}

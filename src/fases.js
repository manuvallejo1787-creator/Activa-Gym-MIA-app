// ═══════════════════════════════════════════════════════════════════════════
// fases.js — EL VOCABULARIO ÚNICO DE FASES
//
// QUÉ RESUELVE
// Antes de este archivo había tres vocabularios de fase vivos al mismo tiempo
// y cinco traducciones entre ellos repartidas en nueve archivos. Cada función
// nueva tenía que elegir cuál usaba y traducir al otro. Eso produjo el error
// de fondo que se veía desde afuera: al generador de protocolos le llegaba
// `restaura` —una categoría COMERCIAL— donde esperaba `proteccion`, y el
// catálogo de ejercicios nunca devolvía nada para esa clave.
//
// LA REGLA
// Los tres vocabularios siguen existiendo porque describen cosas distintas,
// pero se relacionan en UN SOLO lugar: este archivo. Nadie más traduce.
//
//   1) TEJIDO     — dónde está el tejido en su curación. Lo fija el motor,
//                   desde el tejido sospechado y la fecha de lesión.
//   2) ESTRATEGIA — qué busca la intervención ahora. Lo fija el clínico, con
//                   la propuesta del eje de tejido como punto de partida.
//   3) NEGOCIO    — dónde ubica el Método Activa Integra al cliente. NO entra
//                   al razonamiento clínico. Ver `exigirEstrategia`.
//
// POR QUÉ SE CONSERVAN DOS EJES CLÍNICOS Y NO UNO
// El tiempo del tejido y la estrategia correlacionan pero no son idénticos:
// un tendón crónico puede necesitar protección si está irritado. Colapsarlos
// en un solo eje obliga a mentir en uno de los dos. Por eso el tejido PROPONE
// la estrategia y el clínico puede desacoplarlos dejando el motivo escrito.
// ═══════════════════════════════════════════════════════════════════════════

// ─── 1) EJE DE TEJIDO ──────────────────────────────────────────────────────
// Fases de reparación tisular. Son las de siempre: inflamatoria,
// proliferativa y de remodelación.
export const TEJIDO = {
  aguda: {
    k: 'aguda', label: 'Aguda',
    descripcion: 'Fase inflamatoria. El objetivo es controlar síntomas y proteger el tejido.',
  },
  subaguda: {
    k: 'subaguda', label: 'Subaguda',
    descripcion: 'Fase proliferativa. El tejido tolera carga creciente y la necesita para organizarse.',
  },
  cronica: {
    k: 'cronica', label: 'Crónica',
    descripcion: 'Fase de remodelación. La carga específica es el estímulo principal.',
  },
};

// ─── 2) EJE DE ESTRATEGIA ──────────────────────────────────────────────────
export const ESTRATEGIA = {
  proteccion: {
    k: 'proteccion', label: 'Protección',
    descripcion: 'Analgesia y descarga. No se busca adaptación, se busca tolerancia.',
  },
  carga_progresiva: {
    k: 'carga_progresiva', label: 'Carga progresiva',
    descripcion: 'Reintroducir carga y restaurar control motor.',
  },
  retorno_funcion: {
    k: 'retorno_funcion', label: 'Retorno a la función',
    descripcion: 'Capacidad del gesto objetivo, sin compensaciones ni dolor residual.',
  },
};

// ─── 3) EJE DE NEGOCIO ─────────────────────────────────────────────────────
// Está acá solo para poder RECONOCERLO y rechazarlo donde no corresponde.
// Ninguna función clínica de este archivo lo acepta como entrada.
export const NEGOCIO = {
  restaura: { k: 'restaura', label: 'Restaura' },
  activa:   { k: 'activa',   label: 'Activa' },
  potencia: { k: 'potencia', label: 'Potencia' },
  rinde:    { k: 'rinde',    label: 'Rinde' },
};

export const esTejido     = (v) => Object.prototype.hasOwnProperty.call(TEJIDO, v);
export const esEstrategia = (v) => Object.prototype.hasOwnProperty.call(ESTRATEGIA, v);
export const esNegocio    = (v) => Object.prototype.hasOwnProperty.call(NEGOCIO, v);

// ─── LA GUARDA ─────────────────────────────────────────────────────────────
// Esta función existe para que el error de hoy no se pueda repetir en
// silencio. Si a una función clínica le llega una fase de negocio, antes
// devolvía vacío sin avisar durante meses. Ahora avisa en el momento.
export function exigirEstrategia(valor, donde = 'una función clínica') {
  if (esEstrategia(valor)) return valor;
  if (esNegocio(valor)) {
    throw new Error(
      `Se le pasó la fase de negocio "${valor}" a ${donde}, que espera una ` +
      `estrategia clínica (${Object.keys(ESTRATEGIA).join(', ')}). ` +
      `La fase de negocio no decide nada clínico: traducila con ` +
      `resolverEstrategia() a partir del eje de tejido, no con un mapa directo.`
    );
  }
  throw new Error(
    `"${valor}" no es una estrategia clínica válida en ${donde}. ` +
    `Esperaba una de: ${Object.keys(ESTRATEGIA).join(', ')}.`
  );
}

// ─── PLAZOS BIOLÓGICOS POR TEJIDO ──────────────────────────────────────────
// Rangos orientativos de reparación / remodelación tisular. NO son garantías
// clínicas: son el piso biológico por debajo del cual un plan no es realista.
// Vivían en planClinicoMotor.js; se mudaron acá porque son conocimiento del
// eje de tejido y los necesitan tanto el motor como el razonador. Se MOVIERON,
// no se copiaron: planClinicoMotor.js los importa de este archivo.
export const PLAZOS_TEJIDO = [
  { re: /tendin|tendón|tendon|epicondil|epitrocle|aquiles|rotulian|supraespinoso|manguito/i,
    semanas: [12, 24], horizonte: 'largo',
    nota: 'Tejido tendinoso: la remodelación del colágeno requiere carga progresiva sostenida. 12 semanas es el piso, no la meta.' },
  { re: /post[- ]?quir|cirug|operad|reconstru|ligamentoplast|lca|menisc/i,
    semanas: [24, 48], horizonte: 'largo',
    nota: 'Post-quirúrgico: el plazo lo fija el protocolo del cirujano y la maduración del injerto, no la evolución sintomática.' },
  { re: /cartílag|cartilag|condral|condropat|artrosis|artros/i,
    semanas: [12, 24], horizonte: 'largo',
    nota: 'Cartílago: capacidad de reparación muy limitada. El objetivo es tolerancia a la carga, no curación estructural.' },
  { re: /ligament|esguince|inestabil/i,
    semanas: [6, 12], horizonte: 'medio',
    nota: 'Ligamento: reparación en 6-12 semanas según grado. La propiocepción se trabaja desde el inicio.' },
  { re: /radiculopat|neuropat|nervio|neural|compresión radicular|ciátic|ciatic|túnel|tunel/i,
    semanas: [8, 16], horizonte: 'medio',
    nota: 'Tejido nervioso: la regeneración axonal avanza ~1 mm/día. Si hay déficit motor, el plazo se alarga.' },
  { re: /muscul|desgarro|contractura|distensión|distension|elongaci/i,
    semanas: [3, 6], horizonte: 'medio',
    nota: 'Músculo: buena vascularización, reparación en 3-6 semanas según grado. Retorno guiado por criterios, no por calendario.' },
  { re: /bursi|sinovi|capsuli|inflamat/i,
    semanas: [4, 8], horizonte: 'medio',
    nota: 'Proceso inflamatorio: el control de síntomas es rápido, pero hay que resolver la causa mecánica o recidiva.' },
  { re: /fractur|óse|ose|estrés|estres/i,
    semanas: [8, 16], horizonte: 'medio',
    nota: 'Hueso: consolidación en 6-12 semanas; la carga progresiva posterior suma varias semanas más.' },
  { re: /fasci|plantar/i,
    semanas: [8, 16], horizonte: 'medio',
    nota: 'Fascia: respuesta lenta a la carga. Los plazos cortos suelen terminar en recidiva.' },
];

// Devuelve el plazo del tejido sospechado, o null si el texto no matchea
// ninguno. null significa "no sé", nunca un valor por defecto silencioso.
export function plazoDeTejido(tejidoTexto) {
  const t = (tejidoTexto || '').trim();
  if (!t) return null;
  return PLAZOS_TEJIDO.find(p => p.re.test(t)) || null;
}

// ─── FASE DE TEJIDO, DESDE LA FECHA DE LESIÓN ──────────────────────────────
// Ventanas:
//   aguda     — primera semana (fase inflamatoria)
//   subaguda  — desde la semana 1 hasta el PISO de reparación de ese tejido
//   crónica   — a partir de ahí (remodelación)
//
// El piso de reparación sale del propio tejido, no de un número fijo: a las
// 8 semanas un desgarro muscular está remodelando y un tendón todavía está
// reparando. Un umbral único trataría a los dos igual, que es justamente el
// error que este archivo viene a sacar del sistema. Sin tejido reconocido,
// el piso es 6 semanas.
export const PISO_SUBAGUDA_POR_DEFECTO = 6;

export function faseTejido({ tejido = '', fechaLesion = null, hoy = new Date() } = {}) {
  // Si el clínico escribió "crónica" o "crónico" en el tejido, le creemos a
  // él antes que al calendario: suele significar que el cuadro viene de mucho
  // antes de la fecha que figura cargada.
  if (/crónic|cronic/i.test(tejido || '')) {
    return { fase: 'cronica', semanas: null, motivo: 'el tejido se describió como crónico' };
  }

  if (!fechaLesion) {
    // Un dato que no está es "pendiente", nunca un valor por defecto. Si acá
    // devolviéramos 'subaguda' para que no quede vacío, todo el plan saldría
    // construido sobre una invención.
    return { fase: null, semanas: null, motivo: 'falta la fecha de lesión' };
  }

  const inicio = new Date(fechaLesion);
  if (Number.isNaN(inicio.getTime())) {
    return { fase: null, semanas: null, motivo: 'la fecha de lesión no es válida' };
  }

  const dias = Math.floor((hoy - inicio) / 86400000);
  if (dias < 0) {
    return { fase: null, semanas: null, motivo: 'la fecha de lesión está en el futuro' };
  }
  const semanas = dias / 7;

  const plazo = plazoDeTejido(tejido);
  const pisoSubaguda = plazo ? plazo.semanas[0] : PISO_SUBAGUDA_POR_DEFECTO;

  if (semanas < 1) {
    return { fase: 'aguda', semanas, motivo: 'primera semana desde la lesión' };
  }
  if (semanas < pisoSubaguda) {
    return {
      fase: 'subaguda', semanas,
      motivo: plazo
        ? `semana ${semanas.toFixed(1)}, dentro del plazo de reparación de ese tejido (${plazo.semanas[0]} a ${plazo.semanas[1]} semanas)`
        : `semana ${semanas.toFixed(1)}, sin tejido reconocido: se usa el piso general de ${PISO_SUBAGUDA_POR_DEFECTO} semanas`,
    };
  }
  return {
    fase: 'cronica', semanas,
    motivo: `semana ${semanas.toFixed(1)}, pasado el plazo de reparación${plazo ? ` de ese tejido (${plazo.semanas[0]} semanas)` : ''}`,
  };
}

// ─── LA FASE DE TEJIDO DESDE UN RANGO, NO DESDE UNA FECHA ──────────────────
// Decisión de Manu, 08/12: la fecha de lesión se pregunta por rangos, porque
// es lo que un paciente contesta sin inventar. Ninguna de las 17 evaluaciones
// cargadas tenía fecha, y una fecha inventada es peor que ninguna: el sistema
// la trata como un dato.
export const RANGOS_LESION = [
  { k: 'menos_1_semana', label: 'Menos de 1 semana', semanas: [0, 1] },
  { k: '1_a_6_semanas',  label: 'Entre 1 y 6 semanas', semanas: [1, 6] },
  { k: '1_a_3_meses',    label: 'Entre 1 y 3 meses', semanas: [4, 13] },
  { k: 'mas_3_meses',    label: 'Más de 3 meses', semanas: [13, 52] },
  { k: 'no_se',          label: 'No sé / no lo puede precisar', semanas: null },
];

export const esRangoLesion = (v) => RANGOS_LESION.some(r => r.k === v);
export const rangoLabel = (v) => RANGOS_LESION.find(r => r.k === v)?.label || '';

// Un rango puede caer entero dentro de una fase, o pisar el borde. Cuando lo
// pisa, la fase es ambigua — y eso se dice, no se resuelve tirando una moneda.
// Es la misma regla que el resto del sistema: un dato que no alcanza para
// afirmar algo se marca, no se completa.
export function faseTejidoDesdeRango({ tejido = '', rango = null } = {}) {
  if (/crónic|cronic/i.test(tejido || '')) {
    return { fase: 'cronica', ambigua: false, motivo: 'el tejido se describió como crónico' };
  }
  if (!rango || rango === 'no_se') {
    return { fase: null, ambigua: false, motivo: 'no se sabe hace cuánto empezó' };
  }
  const r = RANGOS_LESION.find(x => x.k === rango);
  if (!r || !r.semanas) {
    return { fase: null, ambigua: false, motivo: 'no se sabe hace cuánto empezó' };
  }

  const plazo = plazoDeTejido(tejido);
  const piso = plazo ? plazo.semanas[0] : PISO_SUBAGUDA_POR_DEFECTO;
  const faseDe = (sem) => (sem < 1 ? 'aguda' : sem < piso ? 'subaguda' : 'cronica');

  const [desde, hasta] = r.semanas;
  // El borde superior del rango se mira "por dentro": un rango de 1 a 6
  // semanas con piso 6 es subaguda entera, no medio crónica.
  const a = faseDe(desde), b = faseDe(Math.max(desde, hasta - 0.01));

  if (a === b) {
    return {
      fase: a, ambigua: false,
      motivo: `${r.label.toLowerCase()}${plazo ? `, con el plazo de ese tejido (${plazo.semanas[0]} a ${plazo.semanas[1]} semanas)` : ''}`,
    };
  }
  return {
    fase: a, ambigua: true,
    motivo: `${r.label.toLowerCase()} cae justo en el borde: con ese tejido podría ser ${TEJIDO[a].label.toLowerCase()} o ${TEJIDO[b].label.toLowerCase()}. Confirmalo vos.`,
  };
}

// ─── LA RELACIÓN ENTRE LOS DOS EJES ────────────────────────────────────────
// Esta es la única traducción tejido → estrategia del sistema. Es una
// PROPUESTA, no una atadura.
export const ESTRATEGIA_PROPUESTA = {
  aguda: 'proteccion',
  subaguda: 'carga_progresiva',
  cronica: 'retorno_funcion',
};

export function estrategiaPropuesta(faseDeTejido) {
  return ESTRATEGIA_PROPUESTA[faseDeTejido] || null;
}

// Resuelve qué estrategia rige, respetando la decisión del clínico y
// exigiéndole el motivo cuando se aparta de la propuesta.
//
// Devuelve siempre la misma forma, para que ninguna pantalla tenga que
// adivinar si hay desacople o no:
//   { estrategia, propuesta, desacoplada, motivo, faltaMotivo, aviso }
export function resolverEstrategia({ faseDeTejido = null, elegida = null, motivo = '' } = {}) {
  const propuesta = estrategiaPropuesta(faseDeTejido);

  // Nadie eligió nada: rige la propuesta. Si tampoco hay fase de tejido,
  // no hay estrategia — y eso se dice, no se rellena.
  if (!elegida) {
    return {
      estrategia: propuesta,
      propuesta,
      desacoplada: false,
      motivo: '',
      faltaMotivo: false,
      aviso: propuesta ? null : 'No se puede proponer una estrategia sin la fase de tejido.',
    };
  }

  if (!esEstrategia(elegida)) {
    // Acá es donde entraba `restaura` y nadie se enteraba.
    exigirEstrategia(elegida, 'resolverEstrategia');
  }

  const desacoplada = Boolean(propuesta) && elegida !== propuesta;
  const motivoLimpio = (motivo || '').trim();

  return {
    estrategia: elegida,
    propuesta,
    desacoplada,
    motivo: motivoLimpio,
    faltaMotivo: desacoplada && !motivoLimpio,
    aviso: desacoplada && !motivoLimpio
      ? `La estrategia elegida (${ESTRATEGIA[elegida].label}) no es la que propone la fase ${faseDeTejido} (${ESTRATEGIA[propuesta].label}). Escribí el motivo: viaja al razonador y al informe.`
      : null,
  };
}

// ─── EL ALIAS DEL CATÁLOGO ─────────────────────────────────────────────────
// PROT_SESION y los protocolos guardados usan las palabras del eje de tejido
// (aguda/subaguda/cronica) como claves, pero su contenido es ESTRATEGIA: el
// bloque "aguda" del catálogo son ejercicios de protección. Es un alias de
// formato de datos heredado, no una traducción conceptual.
//
// Está acá, en una sola función, y en ningún otro lado. Cuando se migren las
// claves del catálogo, se cambia esta función y nada más.
const ALIAS_CATALOGO = {
  proteccion: 'aguda',
  carga_progresiva: 'subaguda',
  retorno_funcion: 'cronica',
};

export function claveCatalogo(estrategia) {
  exigirEstrategia(estrategia, 'claveCatalogo');
  return ALIAS_CATALOGO[estrategia];
}

// ─── LA VERSIÓN QUE NO TUMBA LA PANTALLA ───────────────────────────────────
// `exigirEstrategia` lanza error, que es lo correcto en el motor y en los
// arneses: ahí un valor malo tiene que frenar todo. Pero en una pantalla, un
// error lanzado mientras se dibuja deja la app en blanco — ya pasó el 27/11
// y no se puede repetir por un dato viejo mal guardado.
//
// Para las pantallas, entonces, esto: nunca lanza, nunca traduce por su
// cuenta, y cuando el valor no sirve devuelve `estrategia: null` con el
// motivo escrito, para que la pantalla muestre el aviso en vez de inventar
// una lista de ejercicios que no corresponde.
export function normalizarEstrategia(valor) {
  if (esEstrategia(valor)) {
    return { estrategia: valor, clave: ALIAS_CATALOGO[valor], origen: 'ok', aviso: null };
  }
  if (esNegocio(valor)) {
    return {
      estrategia: null, clave: null, origen: 'negocio',
      aviso: `Este plan tiene guardada la fase comercial "${etiqueta(valor)}" donde va una estrategia clínica. ` +
             `No se traduce sola: abrí la evaluación y fijá la estrategia (protección, carga progresiva o retorno a la función).`,
    };
  }
  return {
    estrategia: null, clave: null, origen: valor ? 'desconocido' : 'vacio',
    aviso: valor
      ? `"${valor}" no es una estrategia clínica válida.`
      : 'Todavía no hay estrategia clínica fijada para este plan.',
  };
}

// ─── ETIQUETAS ─────────────────────────────────────────────────────────────
// Para que ninguna pantalla vuelva a escribir "Carga progresiva" a mano.
export function etiqueta(valor) {
  return (TEJIDO[valor] || ESTRATEGIA[valor] || NEGOCIO[valor] || {}).label || valor || '';
}

export const ORDEN_ESTRATEGIA = ['proteccion', 'carga_progresiva', 'retorno_funcion'];
export const ORDEN_TEJIDO = ['aguda', 'subaguda', 'cronica'];

// Avanzar una estrategia. Devuelve null en la última: no hay nada después de
// retorno a la función dentro de la clínica — lo que sigue es el gym.
export function siguienteEstrategia(estrategia) {
  const i = ORDEN_ESTRATEGIA.indexOf(estrategia);
  if (i < 0 || i === ORDEN_ESTRATEGIA.length - 1) return null;
  return ORDEN_ESTRATEGIA[i + 1];
}

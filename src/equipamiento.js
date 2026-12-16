// ═══════════════════════════════════════════════════════════════════════════
// equipamiento.js — QUÉ TIENE EL GYM, Y QUÉ EJERCICIOS SE PUEDEN HACER
//
// Manu, 16/12: "quiero agregar a la base de datos una plantilla editable de
// las máquinas disponibles para que la IA quede actualizada si mañana se
// agrega algo".
//
// ─── EL PROBLEMA QUE RESUELVE ─────────────────────────────────────────────
// El catálogo de 443 ejercicios guarda el equipamiento como texto libre, y
// había 163 escrituras distintas para unas 44 cosas reales: conviven
// "Mancuernas", "Mancuerna", "Mancuernas " con espacio al final,
// "Mancuernas, kettlebell", "Mancuernas/KB" y "Barra o mancuernas". Con eso
// NI EL MOTOR NI LA IA PODÍAN SABER si el gym tenía algo, y por eso aparecían
// ejercicios con trineo, slackline y bastones nórdicos.
//
// Este archivo NO toca el catálogo: lo interpreta. El texto libre queda como
// está —443 filas sin migrar— y acá se traduce a una lista cerrada.
//
// ─── LAS DOS COSAS QUE EL TEXTO LIBRE MEZCLA ──────────────────────────────
// Separarlas cambia el resultado:
//   · la COMA significa Y: "Banco, mancuernas" necesita las dos cosas.
//   · la BARRA y la "o" significan ALTERNATIVA: "Mancuernas o barra" se puede
//     hacer con cualquiera de las dos.
// Si se tratan igual, un ejercicio que se puede hacer de dos maneras queda
// marcado como imposible por faltar una. Ese era el error a evitar.
// ═══════════════════════════════════════════════════════════════════════════

// Lo que no es equipamiento del gym: siempre está disponible.
const SIEMPRE = new Set([
  'ninguno', 'suelo', 'pared', 'espacio abierto', 'espacio con pendiente',
  'variable', 'partner', 'ninguno + partner', 'outdoor',
  'peso corporal', 'corporal', 'autocarga', 'sin equipo', 'nada',
]);

// Cada entrada: nombre canónico y las formas con que aparece escrito en el
// catálogo. El orden importa: gana la primera que coincide, así que lo
// específico va antes que lo general ("prensa hack" antes que "prensa").
const CANON = [
  ['Barra y discos', ['barra y discos', 'barra', 'barra w', 'barra romana', 'barra + lastre', 'trap bar', 'barra de dominadas', 'lastre']],
  ['Rack / jaula', ['rack', 'jaula']],
  ['Banco plano', ['banco', 'banco plano']],
  ['Banco inclinado', ['banco inclinado']],
  ['Banco declinado', ['banco declinado']],
  ['Banco Scott / predicador', ['banco scott', 'banco predicador', 'predicador']],
  ['Banco romano', ['banco romano']],
  ['Mancuernas', ['mancuerna', 'mancuernas']],
  ['Kettlebells', ['kettlebell', 'kettlebells', 'kb']],
  ['Discos sueltos', ['disco', 'discos']],
  ['Poleas / dorsalera', ['polea', 'poleas', 'polea alta', 'polea baja', 'dorsalera', 'cables cruzados', 'cable', 'cables', 'maquina de remo en polea', 'maquina de remo a caballo']],
  ['Accesorios de polea (estribo, soga, manillar, tobillera)', ['estribo', 'estribos', 'soga', 'cuerda', 'manillar', 'tobillera']],
  ['Prensa 45°', ['prensa de piernas a 45º', 'prensa 45º', 'prensa 45°', 'prensa de piernas']],
  ['Prensa Hack', ['prensa hack']],
  ['Super Squat', ['super squat', 'supersquat']],
  ['Sillón de cuádriceps', ['sillon de cuadriceps', 'maquina extension', 'maquina de extension', 'maquina o cable']],
  ['Camilla / sillón de femoral', ['maquina camilla curl femoral', 'maquina femorales acostado', 'maquina sillon de femorales', 'camilla femoral']],
  ['Remo a caballo (máquina)', ['maquina remo a caballo']],
  ['Máquina de aducción de cadera', ['maquina aduccion de cadera', 'maquina aduccion']],
  ['Máquina de abducción de cadera', ['maquina abduccion', 'maquina de abduccion', 'maquina']],
  ['Máquina de gemelos', ['maquina gemelo', 'maquina de gemelos']],
  ['Paralelas', ['paralelas']],
  ['Landmine', ['landmine']],
  ['Bandas elásticas', ['banda', 'bandas', 'banda elastica', 'superband', 'miniband', 'partner o banda']],
  ['TRX', ['trx']],
  ['Fitball', ['fitball', 'pelota', 'balon']],
  ['BOSU / disco de equilibrio', ['bosu', 'disco de equilibrio', 'disco inestable', 'tabla de freeman', 'tabla de freeman/bosu']],
  ['Balón medicinal / wall ball / slam ball', ['balon medicinal', 'wall ball', 'slam ball', 'sandbag']],
  ['Foam roller', ['foam roller']],
  ['Cajón / escalón / step', ['cajon', 'cajon bajo', 'cajon pliometrico', 'escalon', 'step', 'rampa/cajon inclinado', 'rampa', 'silla', 'silla/banco', 'escalera']],
  ['Bastón / palo', ['baston', 'palo', 'bastones nordicos']],
  ['Rueda abdominal', ['rueda abdominal']],
  ['Battle ropes / cuerda de trepa', ['battle ropes', 'cuerda de trepa']],
  ['Trineo / prowler', ['trineo', 'trineo de arrastre', 'trineo/prowler', 'prowler', 'llanta grande']],
  ['Cinta de correr', ['cinta']],
  ['Bicicleta estática', ['bicicleta estatica', 'bicicleta estatica/outdoor']],
  ['Escaladora / stepmill', ['stepmill', 'versaclimber', 'versaclimber o escaladora', 'escaladora']],
  ['Assault bike', ['assault bike']],
  ['Máquina de remo (rowing)', ['rowing machine']],
  ['Colchoneta / bloque de pilates', ['colchoneta', 'esterilla', 'bloque de pilates', 'bloque pilates']],
  ['Conos / vallas / escalera de coordinación', ['conos', 'vallas bajas', 'escalera de coordinacion']],
  ['Slackline', ['slackline']],
  ['Puntero láser', ['puntero laser en cabeza', 'puntero laser']],
  ['Marco / poste / sujeción', ['marco/poste', 'marco', 'poste', 'sujecion', 'banco/sujecion']],
];

export const EQUIPAMIENTOS = CANON.map(([nombre]) => nombre);

// Lo que Manu confirmó el 16/12 revisando la planilla: 36 sí, 8 no.
// Esto es la SEMILLA. Una vez que la tabla de la base tenga filas, manda ella.
const NO_TIENE = new Set([
  'Trineo / prowler',
  'Máquina de remo (rowing)',
  'Escaladora / stepmill',
  'Paralelas',
  'Banco romano',
  'Assault bike',
  'Puntero láser',
  'Slackline',
]);

export function filasDesdeElCodigo() {
  return CANON.map(([nombre], i) => ({
    id: idDe(nombre),
    nombre,
    disponible: !NO_TIENE.has(nombre),
    notas: '',
    orden: i,
    origen: 'catalogo',
  }));
}

export const idDe = (nombre) => 'eq_' + pelar(nombre)
  .replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);

function pelar(s) {
  return String(s || '').toLowerCase().trim()
    .normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// ═══════════════════════════════════════════════════════════════════════════
// EL RELEVO: LA BASE MANDA, EL CÓDIGO ES EL RESPALDO
// ═══════════════════════════════════════════════════════════════════════════
// Mismo criterio que con las técnicas y los protocolos de la clínica. Si la
// tabla todavía no existe o no se puede leer, se sigue con lo que Manu
// confirmó el 16/12: el gym no se queda sin poder armar un plan por eso.
let _equipamiento = null;
let _origen = 'codigo';

export function equipamientoVigente() { return _equipamiento || filasDesdeElCodigo(); }
export function origenDelEquipamiento() { return _origen; }

export function usarEquipamiento(filas) {
  if (!filas || !filas.length) {
    _equipamiento = null; _origen = 'codigo';
    return { origen: 'codigo', equipamientos: CANON.length };
  }
  _equipamiento = filas;
  _origen = 'base';
  return { origen: 'base', equipamientos: filas.length };
}

/** Los nombres de lo que el gym tiene hoy. */
export function disponibles() {
  return new Set(equipamientoVigente().filter(e => e.disponible).map(e => e.nombre));
}

// ═══════════════════════════════════════════════════════════════════════════
// DE TEXTO LIBRE A REQUISITOS
// ═══════════════════════════════════════════════════════════════════════════

/** Devuelve una lista de GRUPOS. Cada grupo es un conjunto de alternativas:
 *  alcanza con tener UNA. Los grupos entre sí son todos obligatorios. */
export function requisitosDe(textoEquipo) {
  const t = pelar(textoEquipo);
  if (!t) return { grupos: [], sinReconocer: [] };
  const grupos = [];
  const sinReconocer = [];
  for (const parte of t.split(/,| y (?=\w)|\+/)) {
    const p = parte.trim();
    if (!p) continue;
    const alternativas = p.split(/\/| o (?=\w)/).map(a => a.trim()).filter(Boolean);
    const canon = new Set();
    let libre = false;
    for (const a of alternativas) {
      const c = canonizar(a);
      if (c === 'LIBRE') libre = true;
      else if (c) canon.add(c);
      else {
        sinReconocer.push(a);
        // UNA ALTERNATIVA QUE NO ENTENDEMOS NO BLOQUEA EL GRUPO. Si el texto
        // dice "Mancuernas o <algo que no reconocemos>", no podemos descartar
        // que ese algo esté en la sala, así que el ejercicio pasa y queda
        // avisado. Bloquear por ignorancia haría perder ejercicios que sí se
        // pueden hacer, que es peor que el problema que vinimos a resolver.
        libre = true;
      }
    }
    // Si una de las alternativas no necesita nada del gym, el grupo entero
    // está cubierto: "Mancuernas o peso corporal" se puede hacer siempre.
    if (libre) continue;
    if (canon.size) grupos.push([...canon]);
  }
  return { grupos, sinReconocer };
}

function canonizar(pieza) {
  const p = pieza.trim();
  if (!p) return null;
  if (SIEMPRE.has(p)) return 'LIBRE';
  for (const [nombre, formas] of CANON) {
    if (formas.includes(p)) return nombre;
  }
  for (const [nombre, formas] of CANON) {
    for (const f of formas) {
      // \b no funciona con acentos en todos los motores, así que se mira el
      // borde a mano.
      const i = p.indexOf(f);
      if (i < 0) continue;
      const antes = i === 0 || !/[a-z0-9]/.test(p[i - 1]);
      const despues = i + f.length >= p.length || !/[a-z0-9]/.test(p[i + f.length]);
      if (antes && despues) return nombre;
    }
  }
  return null;
}

/** ¿Se puede hacer este ejercicio en el gym hoy?
 *  Devuelve { posible, falta } — `falta` son los grupos que no se pueden
 *  cubrir, en palabras, para poder decírselo a quien da la sesión. */
export function ejercicioPosible(ejercicio, hay = null) {
  const tengo = hay || disponibles();
  const { grupos, sinReconocer } = requisitosDe(ejercicio?.equipo);
  const falta = [];
  for (const grupo of grupos) {
    if (!grupo.some(eq => tengo.has(eq))) falta.push(grupo.join(' o '));
  }
  // Un texto que no se reconoce NO bloquea el ejercicio: se avisa y se deja
  // pasar. Bloquear por algo que no entendimos sería peor que el problema
  // original — perderíamos ejercicios que sí se pueden hacer.
  return { posible: falta.length === 0, falta, sinReconocer };
}

/** Filtra una lista de ejercicios dejando sólo los que se pueden hacer.
 *  Devuelve también los descartados con el motivo, porque un ejercicio que
 *  desaparece en silencio es imposible de auditar. */
export function soloPosibles(ejercicios = [], hay = null) {
  const tengo = hay || disponibles();
  const posibles = [];
  const descartados = [];
  for (const e of ejercicios) {
    const r = ejercicioPosible(e, tengo);
    if (r.posible) posibles.push(e);
    else descartados.push({ id: e.id, nombre: e.nombre, falta: r.falta });
  }
  return { posibles, descartados };
}

/** Cuántos ejercicios dependen de cada equipamiento. Lo usa la pantalla para
 *  que Manu vea qué se lleva puesto si apaga algo. */
export function impactoDe(ejercicios = []) {
  const cuenta = {};
  for (const e of ejercicios) {
    const { grupos } = requisitosDe(e.equipo);
    for (const grupo of grupos) {
      for (const eq of grupo) {
        cuenta[eq] = cuenta[eq] || { usan: 0, sinAlternativa: 0 };
        cuenta[eq].usan++;
        if (grupo.length === 1) cuenta[eq].sinAlternativa++;
      }
    }
  }
  return cuenta;
}

// ═══════════════════════════════════════════════════════════════════════════
// tratamiento.js — EL RECORRIDO LINEAL DE UN PACIENTE
//
// QUÉ RESUELVE
// Manu, 10/12: "Entras a clientes, seleccionas el cliente. Ahí ves todo su
// historial, cada tratamiento en orden cronológico, arriba el activo o último
// finalizado. Entras en su último ingreso y a partir de ahí podés ver su
// evaluación, análisis, plan y sesiones. Pudiendo acceder a cada sesión
// individualmente y llevarla a cabo. (…) Necesito que tenga un orden lineal
// para que sea más simple."
//
// LAS DOS DEFINICIONES QUE LO ORDENAN TODO (decididas por él el 10/12)
//   · UN PLAN CLÍNICO ES UN TRATAMIENTO. Cada plan es un ingreso, con su
//     evaluación, su análisis, sus sesiones y su alta. Es lo que la base ya
//     guarda, así que no hay nada que migrar.
//   · LAS SESIONES SE AGENDAN Y DESPUÉS SE CONFIRMAN. La grilla propone la
//     fecha según la frecuencia de la fase; al darla, se confirma o se
//     corrige con la fecha real.
//
// POR QUÉ ESTO ES UN MÓDULO Y NO ESTÁ EN LA PANTALLA
// Todo lo de acá son datos que entran y datos que salen: qué sesión toca, si
// está vencida, qué ejercicios lleva, si cae en una reevaluación. Se puede
// probar sin navegador. Las pantallas que lo usan quedan tontas a propósito.

import { ESTRATEGIA } from './fases.js';
import { etiquetaRegion } from './fisioMedidas.js';
import { medicionesQuePide } from './fisioCriterios.js';
import { faseVigente } from './altaClinica.js';

const dia = 86400000;
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const sumarDias = (fecha, n) => iso(new Date(fecha).getTime() + n * dia);

// ─── EL HISTORIAL: UN TRATAMIENTO POR PLAN, EL ACTIVO ARRIBA ──────────────
export const ESTADO_TRATAMIENTO = {
  activo:    { k: 'activo',    label: 'En curso',   color: '#15803D' },
  vencido:   { k: 'vencido',   label: 'Sin cerrar', color: '#B45309',
               nota: 'Pasó la fecha de fin y nadie le dio el alta. El sistema lo sigue tratando como activo.' },
  alta:      { k: 'alta',      label: 'Alta',       color: '#6B7280' },
  suspendido:{ k: 'suspendido',label: 'Suspendido', color: '#B91C1C' },
};

export function tratamientosDe(planes = [], { sesiones = [], hoy = iso(new Date()) } = {}) {
  return (planes || []).filter(Boolean).map(plan => {
    const ses = (sesiones || []).filter(s => s.plan_clinico_id === plan.id);
    const fin = plan.fecha_inicio && plan.semanas
      ? sumarDias(plan.fecha_inicio, Number(plan.semanas) * 7)
      : null;

    // "Sin cerrar" NO es un estado que alguien eligió: es un plan que venció y
    // nadie cerró. Distinguirlo de "en curso" importa, porque todo el resto
    // del sistema —el pase a Activa, la vuelta del gimnasio, la reevaluación—
    // lee `activo` y trata a los dos igual. Fue justo el caso de Natalia.
    let estado = plan.estado || 'activo';
    if (estado === 'activo' && fin && fin < hoy) estado = 'vencido';

    const regiones = (plan.fases_detalle || []).map(d => d.region).filter(Boolean);
    const ultima = ses.length ? ses.map(s => s.fecha).filter(Boolean).sort().at(-1) : null;

    return {
      plan,
      id: plan.id,
      nombre: plan.nombre || 'Plan clínico',
      desde: plan.fecha_inicio || null,
      hasta: fin,
      semanas: Number(plan.semanas) || null,
      regiones,
      regionesLabel: regiones.map(r => etiquetaRegion(r)).join(' · '),
      // El tejido de cada región, que es lo que distingue un tratamiento de
      // otro cuando el paciente vuelve por lo mismo meses después.
      tejidos: (plan.fases_detalle || []).map(d => d.tejido).filter(Boolean),
      estado,
      estadoMeta: ESTADO_TRATAMIENTO[estado] || ESTADO_TRATAMIENTO.activo,
      sesionesHechas: ses.length,
      sesionesPlanificadas: (plan.sesiones_plan || []).length,
      ultimaSesion: ultima,
      tieneAnalisis: !!plan.propuesta_ia?.analisis,
      evaluacionId: (plan.fases_detalle || [])[0]?.evaluacionId || null,
    };
  }).sort((a, b) => {
    // El activo o el último finalizado, arriba. Después, por fecha de inicio.
    const peso = (t) => (t.estado === 'activo' ? 0 : t.estado === 'vencido' ? 1 : 2);
    const d = peso(a) - peso(b);
    if (d !== 0) return d;
    return String(b.desde || '').localeCompare(String(a.desde || ''));
  });
}

// ─── LA AGENDA: QUÉ SESIÓN TOCA, CUÁNDO, Y CUÁL YA SE DIO ─────────────────
export const ESTADO_SESION = {
  hecha:     { k: 'hecha',     label: 'Hecha',      color: '#15803D' },
  hoy:       { k: 'hoy',       label: 'Es hoy',     color: '#0F766E' },
  pendiente: { k: 'pendiente', label: 'Pendiente',  color: '#6B7280' },
  vencida:   { k: 'vencida',   label: 'Se pasó',    color: '#B45309' },
};

// La fecha prevista sale de la semana del plan y de cuántas sesiones hay esa
// semana: se reparten de lunes a viernes con la mayor separación posible, que
// es como se agenda en la realidad y no dos días seguidos.
const DIAS_POR_CANTIDAD = { 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5] };

export function fechaPrevista(plan, sesion, indiceEnSemana, totalEnSemana) {
  if (!plan?.fecha_inicio || !sesion?.semana) return null;
  const lunes = sumarDias(plan.fecha_inicio, (sesion.semana - 1) * 7);
  const patron = DIAS_POR_CANTIDAD[Math.min(totalEnSemana, 5)] || DIAS_POR_CANTIDAD[2];
  const offset = (patron[indiceEnSemana] ?? patron.at(-1)) - 1;
  return sumarDias(lunes, offset);
}

export function agendaDelPlan(plan, sesionesHechas = [], { hoy = iso(new Date()) } = {}) {
  const grilla = plan?.sesiones_plan || [];
  if (!grilla.length) return { sesiones: [], aviso: 'Este plan todavía no tiene la grilla de sesiones generada.' };

  // Cuántas sesiones hay por semana, para repartir las fechas.
  const porSemana = new Map();
  grilla.forEach(s => porSemana.set(s.semana, (porSemana.get(s.semana) || 0) + 1));
  const vistasEnSemana = new Map();

  const hechas = (sesionesHechas || []).filter(s => s && s.plan_clinico_id === plan.id);

  const sesiones = grilla.map(s => {
    const i = vistasEnSemana.get(s.semana) || 0;
    vistasEnSemana.set(s.semana, i + 1);
    const prevista = fechaPrevista(plan, s, i, porSemana.get(s.semana) || 1);

    // Se aparea por número de sesión del plan, que es lo que la sesión guarda.
    const hecha = hechas.find(h => Number(h.sesion_plan_n) === Number(s.n)) || null;

    const estado = hecha ? 'hecha'
      : (prevista && prevista === hoy) ? 'hoy'
      : (prevista && prevista < hoy) ? 'vencida'
      : 'pendiente';

    return {
      n: s.n, semana: s.semana, fase: s.fase,
      faseLabel: ESTRATEGIA[s.fase]?.label || s.fase,
      tercio: s.tercio || null,
      regiones: s.regiones || [],
      ejercicios: s.ejercicios || [],
      evaRango: s.evaRango || s.eva || null,
      frecuencia: s.frecuencia || '',
      fechaPrevista: prevista,
      fechaReal: hecha?.fecha || null,
      // Si la dio otro día, se ve: el desvío entre lo agendado y lo real es
      // información clínica, no un detalle administrativo.
      desvioDias: (hecha?.fecha && prevista)
        ? Math.round((new Date(hecha.fecha) - new Date(prevista)) / dia) : null,
      estado,
      estadoMeta: ESTADO_SESION[estado],
      sesionId: hecha?.id || null,
      evaInicio: hecha?.eva_inicio ?? null,
      evaFin: hecha?.eva_fin ?? null,
      notas: hecha?.notas || '',
      neural: hecha?.neural || null,
      hechos: leerLista(hecha?.ejercicios_realizados),
    };
  });

  const siguiente = sesiones.find(s => s.estado !== 'hecha') || null;
  const vencidas = sesiones.filter(s => s.estado === 'vencida').length;

  return {
    sesiones, siguiente, vencidas,
    hechas: sesiones.filter(s => s.estado === 'hecha').length,
    total: sesiones.length,
    aviso: vencidas
      ? `${vencidas} sesión(es) con fecha pasada sin registrar. Si se dieron, marcalas con su fecha real; si no, corré la agenda.`
      : null,
  };
}

// ─── LO QUE HACE FALTA PARA DAR UNA SESIÓN ────────────────────────────────
// Todo lo que la pantalla de ejecución necesita, resuelto acá: los ejercicios
// con su dosis, hasta dónde puede doler, y —si esa sesión cae en una
// reevaluación— qué hay que medir, derivado de los criterios de la fase.
//
// La reevaluación NO tiene lista propia. Es el recorte de la evaluación que
// los criterios de esa fase necesitan. Si cambia un criterio, cambia sola.
export function sesionParaEjecutar(plan, n, sesionesHechas = [], { hoy = iso(new Date()) } = {}) {
  const agenda = agendaDelPlan(plan, sesionesHechas, { hoy });
  const s = agenda.sesiones.find(x => Number(x.n) === Number(n));
  if (!s) return null;

  // ¿Cae en una reevaluación? Sí cuando es la ÚLTIMA sesión de una fase en
  // alguna región: es el momento en que hay que decidir si se avanza.
  const reevaluaciones = [];
  (plan.fases_detalle || []).forEach(d => {
    const f = faseVigente(d, plan.fecha_inicio, s.fechaPrevista || hoy);
    if (!f) return;
    const ultimaDeLaFase = !agenda.sesiones.some(
      o => o.n > s.n && o.semana <= (f.semanaHasta || 0) && o.fase === f.fase);
    const mediciones = medicionesQuePide(f.criterios || []);
    if (ultimaDeLaFase && mediciones.length) {
      reevaluaciones.push({
        region: d.region, regionLabel: etiquetaRegion(d.region),
        fase: f.fase, faseLabel: ESTRATEGIA[f.fase]?.label || f.fase,
        criterios: f.criterios || [], mediciones,
      });
    }
  });

  return {
    ...s,
    plan: { id: plan.id, nombre: plan.nombre, fechaInicio: plan.fecha_inicio },
    esReevaluacion: reevaluaciones.length > 0,
    reevaluaciones,
    // La fecha que se propone al abrirla: la real si ya se dio, si no la de
    // hoy — porque lo normal es registrarla el día que se da.
    fechaSugerida: s.fechaReal || hoy,
  };
}

// ─── LO QUE SE GUARDA AL DARLA ────────────────────────────────────────────
// Devuelve la fila lista para `sesiones_clinicas`. Pura: la pantalla junta lo
// que el fisio cargó y esto lo convierte, sin que nadie arme el objeto a mano
// en medio de un onClick.
//
// LAS COLUMNAS REALES DE LA TABLA, LEÍDAS DE LA BASE EL 10/12/2026
// Esta lista no es documentación: el arnés la compara contra lo que esta
// función devuelve. Una columna inventada hace que PostgREST rechace la FILA
// ENTERA, no el campo: así estuvo semanas sin guardarse la grilla de sesiones,
// en silencio, por una sola columna que no existía.
// La primera versión de esta función escribía `resuelto`, que no existe acá.
export const COLUMNAS_SESION = [
  'id', 'paciente_id', 'fecha', 'numero_sesion', 'fase', 'eva_inicio', 'eva_fin',
  'objetivo_sesion', 'ejercicios_realizados', 'respuesta', 'criterios_avance',
  'avance_fase', 'notas', 'proxima_sesion', 'created_at', 'criterios_lista',
  'ejercicios_lista', 'region', 'regiones_secundarias', 'plan_clinico_id',
  'semana_plan', 'sesion_plan_n', 'neural',
];

// `ejercicios_lista`, `ejercicios_realizados` y `criterios_avance` son columnas
// de TEXTO, no jsonb. La pantalla vieja guardaba ahí una lista en prosa
// ("Isométrico cuádriceps · Elevación pierna extendida"), linda para leer e
// inservible para comparar lo prescrito con lo hecho. Y nadie la leía: hasta
// hoy esa información se escribía y moría ahí.
// Se guarda JSON dentro del texto, igual que ya hace `ejercicios_lista`, y se
// lee con esto. Las filas viejas, en prosa, no parsean: quedan como "sin
// registro detallado", que es exactamente lo que son.
export function leerLista(v) {
  if (Array.isArray(v)) return v;
  if (typeof v !== 'string' || !v.trim()) return null;
  try { const x = JSON.parse(v); return Array.isArray(x) ? x : null; } catch { return null; }
}
export function filaDeSesion({
  plan, sesion, pacienteId, fecha, evaInicio = null, evaFin = null,
  realizados = [], notas = '', mediciones = {}, sesionId = null,
  // Irradiación, parestesias y pérdida de fuerza. `fisioCriterios` los compara
  // contra la sesión anterior para resolver el eje neural; es jsonb de verdad
  // en la tabla, así que va como objeto y no como texto.
  neural = null,
  // Lo que la sesión puso EN PANTALLA, que desde el 10/12 no son sólo los
  // ejercicios del catálogo: son los items de los seis bloques, técnicas
  // manuales e IASTM incluidos. Si no se pasa, se cae a los ejercicios del
  // plan, que es lo que había antes.
  prescritos: prescritosDePantalla = null,
} = {}) {
  if (!plan?.id || !sesion) return { fila: null, problemas: ['Falta el plan o la sesión.'] };
  const problemas = [];
  if (!fecha) problemas.push('Falta la fecha en que se dio la sesión.');
  if (!pacienteId) problemas.push('Falta el paciente.');
  if (problemas.length) return { fila: null, problemas };

  const prescritos = Array.isArray(prescritosDePantalla) && prescritosDePantalla.length
    ? prescritosDePantalla
    : (sesion.ejercicios || []).filter(e => e.activo !== false);
  const hechos = prescritos.filter(e => realizados.includes(e.id));

  return {
    fila: {
      id: sesionId || `ses_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      paciente_id: pacienteId,
      plan_clinico_id: plan.id,
      sesion_plan_n: sesion.n,
      semana_plan: sesion.semana,
      fecha,
      region: sesion.regiones?.[0]?.region || null,
      regiones_secundarias: (sesion.regiones || []).slice(1).map(r => r.region),
      fase: sesion.fase,
      objetivo_sesion: sesion.regiones?.[0]?.label || '',
      eva_inicio: evaInicio === '' ? null : evaInicio,
      eva_fin: evaFin === '' ? null : evaFin,
      // Los dos lados de la misma pregunta: qué se prescribió y qué se hizo.
      // Guardar solo lo hecho pierde la diferencia, que es el dato clínico.
      // Las dos van como JSON dentro de una columna de texto (ver `leerLista`).
      ejercicios_lista: JSON.stringify(
        prescritos.map(e => ({ id: e.id, nombre: e.nombre, param: e.param || '' }))),
      ejercicios_realizados: JSON.stringify(hechos.map(e => e.id)),
      notas,
      // Lo medido en la reevaluación de esa sesión, si la hubo.
      criterios_avance: Object.keys(mediciones).length ? JSON.stringify(mediciones) : null,
      // La sesión queda numerada también en la cuenta vieja, que es la que
      // mira la línea de tiempo del paciente y el informe de alta.
      numero_sesion: sesion.n,
      neural: neural || null,
    },
    problemas: [],
    // Para que la pantalla pueda decirlo sin recalcular.
    resumen: `${hechos.length} de ${prescritos.length} ejercicios`,
  };
}

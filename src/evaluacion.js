// ═══════════════════════════════════════════════════════════════════════════
// evaluacion.js — LA FORMA DE LA EVALUACIÓN: UN BLOQUE GENERAL Y UNO POR REGIÓN
//
// QUÉ RESUELVE
// Manu, 08/12: "La evaluación debe ser más concreta y específica sobre la o
// las regiones seleccionadas a evaluar."
//
// Hoy la pantalla muestra todo para todos: elegís hombro y te sigue pidiendo
// rodilla. Lo que no corresponde queda vacío, y vacío no significa normal —
// pero el plan termina armado como si lo significara.
//
// LA DECISIÓN QUE MÁS CAMBIA, Y ES DE ÉL
// Un tejido POR REGIÓN, no uno por plan. El caso de Natalia tenía cervical,
// codo, hombro y muñeca con el mismo tejido copiado, y no era un error de
// carga: eran cuatro regiones reales con un solo campo donde escribirlas.
//
// La consecuencia es grande y buena: si cada región tiene su tejido, cada
// región tiene su fase de tejido y por lo tanto SU PROPIA ESTRATEGIA. Un
// paciente puede estar en protección de hombro y en carga progresiva de
// muñeca al mismo tiempo, que es lo que pasa en la camilla.
//
// NO HACE FALTA MIGRACIÓN
// `fisio_evaluaciones.data` ya es jsonb y el resumen clínico ya lee
// `ev.tejidos[region]`. Lo que faltaba era que la pantalla lo preguntara por
// separado y que alguien definiera la forma. Eso es este archivo.
// ═══════════════════════════════════════════════════════════════════════════

import { REGIONES_LIST, ROM_NORMS, TESTS_ESP } from './fisioMedidas.js';
import {
  RANGOS_LESION, esRangoLesion, rangoLabel,
  faseTejidoDesdeRango, resolverEstrategia, estrategiaPropuesta,
  plazoDeTejido, TEJIDO, ESTRATEGIA, etiqueta,
} from './fases.js';

export { RANGOS_LESION, rangoLabel };

// ─── LOS TRES ESTADOS DE UN DATO ───────────────────────────────────────────
// Es la regla que sostiene todo lo demás: un campo vacío es PENDIENTE, no es
// normal. Si se pierde acá, se pierde en todo el recorrido — los criterios de
// avance devuelven "falta medir" justamente porque este archivo lo distingue.
export const ESTADO = {
  medido:    { k: 'medido',    label: 'Medido',     color: '#16A34A' },
  pendiente: { k: 'pendiente', label: 'Sin medir',  color: '#D97706' },
  no_aplica: { k: 'no_aplica', label: 'No aplica',  color: '#9CA3AF' },
};

export function estadoDeDato(valor, aplica = true) {
  if (!aplica) return 'no_aplica';
  if (valor === null || valor === undefined) return 'pendiente';
  if (typeof valor === 'string' && valor.trim() === '') return 'pendiente';
  if (Array.isArray(valor) && valor.length === 0) return 'pendiente';
  if (typeof valor === 'object' && !Array.isArray(valor)) {
    const vals = Object.values(valor);
    if (!vals.length) return 'pendiente';
    const alguno = vals.some(v => v === true || v === false || (v !== null && v !== undefined && String(v).trim() !== ''));
    return alguno ? 'medido' : 'pendiente';
  }
  return 'medido';
}

// ─── BLOQUE GENERAL — SE PREGUNTA UNA SOLA VEZ ─────────────────────────────
// Ocho campos y ninguno más. Todo lo que no depende de qué región se evalúa.
export const BLOQUE_GENERAL = [
  { k: 'motivo',           label: 'Motivo de consulta',            tipo: 'texto',   obligatorio: true },
  { k: 'objetivo',         label: 'Qué dejó de poder hacer',       tipo: 'texto',   obligatorio: true },
  { k: 'eva_reposo',       label: 'Dolor en reposo',               tipo: 'eva' },
  { k: 'eva_nocturno',     label: 'Dolor nocturno',                tipo: 'eva',
    ayuda: 'El que más decide en hombro: si lo despierta, la fase es de protección aunque el resto dé bien.' },
  { k: 'eva_movimiento',   label: 'Dolor en actividad',            tipo: 'eva' },
  { k: 'dn4',              label: 'DN4 — tamizaje de dolor neuropático', tipo: 'dn4',
    ayuda: '4 o más de 7 sugiere componente neuropático.' },
  { k: 'redFlags',         label: 'Banderas rojas',                tipo: 'banderas' },
  { k: 'medicacion',       label: 'Medicación',                    tipo: 'texto' },
  { k: 'ocupacion',        label: 'Ocupación',                     tipo: 'texto',
    ayuda: 'Rehabilitar una hora contra ocho horas de la misma exposición es perder.' },
  { k: 'deporte',          label: 'Deporte o actividad',           tipo: 'texto' },
  { k: 'historialLesional', label: 'Historial lesional',           tipo: 'texto' },
];

// ─── BLOQUE POR REGIÓN — UNO POR CADA REGIÓN ELEGIDA, Y SOLO ESA ───────────
// Lo que cambia según la región sale de los catálogos que ya existen: las
// normas de rango y las pruebas especiales. No se duplica nada acá.
export function bloqueDeRegion(region) {
  const meta = REGIONES_LIST.find(r => r.k === region) || null;
  return {
    region,
    label: meta?.label || region,
    emoji: meta?.emoji || '',
    color: meta?.color || '#6B7280',
    // Lo propio de esta región, y de ninguna otra.
    campos: [
      { k: 'tejido', label: 'Tejido o hipótesis para ESTA región', tipo: 'texto', obligatorio: true,
        ayuda: 'Cada región tiene el suyo. De acá sale el plazo biológico y la fase de esta región.' },
      { k: 'rangoLesion', label: '¿Hace cuánto empezó en esta región?', tipo: 'rango',
        opciones: RANGOS_LESION,
        ayuda: '"No sé" es una respuesta válida: sin esto no se propone estrategia y la fijás vos.' },
    ],
    rom: ROM_NORMS[region] || [],
    tests: TESTS_ESP[region] || [],
  };
}

// Las regiones elegidas en una evaluación, sin repetidos y sin inventar.
export function regionesDe(ev) {
  const regs = Array.isArray(ev?.regiones) && ev.regiones.length
    ? ev.regiones
    : (ev?.region ? [ev.region] : []);
  return [...new Set(regs.filter(Boolean))];
}

// ─── LO PROPIO DE UNA REGIÓN, RESUELTO ─────────────────────────────────────
// Devuelve siempre la misma forma, para que ninguna pantalla tenga que
// adivinar si falta un dato o si hubo desacople.
export function resolverRegion(ev, region) {
  const tejido = (ev?.tejidos?.[region]) || (region === ev?.region ? ev?.tejidoSospechado : '') || '';
  const rango  = (ev?.rangosLesion?.[region]) || null;

  const t = faseTejidoDesdeRango({ tejido, rango });
  const elegida = ev?.estrategias?.[region] || null;
  const motivo  = ev?.motivosDesacople?.[region] || '';
  const est = resolverEstrategia({ faseDeTejido: t.fase, elegida, motivo });

  const faltan = [];
  if (!tejido) faltan.push('el tejido o la hipótesis');
  if (!esRangoLesion(rango)) faltan.push('hace cuánto empezó');

  return {
    region,
    label: REGIONES_LIST.find(r => r.k === region)?.label || region,
    tejido,
    plazo: plazoDeTejido(tejido),
    rango,
    rangoLabel: rangoLabel(rango),
    faseTejido: t.fase,
    faseTejidoLabel: t.fase ? TEJIDO[t.fase].label : null,
    faseAmbigua: t.ambigua,
    motivoFase: t.motivo,
    estrategia: est.estrategia,
    estrategiaLabel: est.estrategia ? ESTRATEGIA[est.estrategia].label : null,
    propuesta: est.propuesta,
    desacoplada: est.desacoplada,
    motivoDesacople: est.motivo,
    faltaMotivo: est.faltaMotivo,
    faltan,
    // Una sola frase que la pantalla puede mostrar tal cual.
    // El orden importa: si falta un dato, decir QUÉ falta es más útil que
    // decir que no se puede proponer nada. Lo segundo el clínico ya lo ve.
    aviso: (faltan.length
        ? `Para proponer una estrategia falta ${faltan.join(' y ')}.`
        : null)
      || est.aviso
      || (t.ambigua ? t.motivo : null),
  };
}

export function resolverTodasLasRegiones(ev) {
  return regionesDe(ev).map(r => resolverRegion(ev, r));
}

// ─── ¿ESTÁ LISTA PARA RAZONAR? ─────────────────────────────────────────────
// La etapa 2 no puede empezar con una evaluación a medias, pero tampoco puede
// exigir que esté todo: el razonador justamente sirve para decir qué falta.
// La línea está en que cada región elegida tenga al menos su tejido.
// CORREGIDO EL 10/12/2026
// Antes esto exigía un tejido por región para dejar correr el análisis, y era
// un error de diseño: el razonador sirve JUSTAMENTE cuando el clínico todavía
// no tiene la hipótesis. Exigirle que la escriba antes de poder pensar es
// pedirle la respuesta para darle la pregunta.
//
// Ahora bloquean solo las dos cosas sin las cuales no hay nada que razonar:
// una región elegida y el motivo de consulta. La falta de tejido pasa a ser
// un AVISO que viaja al prompt: la IA sabe en qué regiones no hay hipótesis
// todavía y propone una, que es su trabajo.
export function listaParaRazonar(ev) {
  const regs = resolverTodasLasRegiones(ev);
  if (!regs.length) {
    return { lista: false, faltan: ['elegir al menos una región'], avisos: [] };
  }
  const faltan = [], avisos = [];
  if (!(ev?.motivo || '').trim()) faltan.push('el motivo de consulta');
  regs.forEach(r => {
    // Sin motivo escrito, un desacople de estrategia sí bloquea: es una
    // decisión clínica que tiene que quedar fundamentada antes de usarse.
    if (r.faltaMotivo) faltan.push(`el motivo del desacople en ${r.label.toLowerCase()}`);
    if (!r.tejido) avisos.push(`${r.label}: sin hipótesis todavía — el análisis va a proponer una.`);
    else if (!r.rango) avisos.push(`${r.label}: falta hace cuánto empezó, así que no se propone estrategia.`);
  });
  return { lista: faltan.length === 0, faltan, avisos };
}

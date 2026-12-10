// qa/formaDelPlan.mjs — LOS DOS GENERADORES DE PLAN TIENEN QUE DAR LA MISMA FORMA
//
// ═══════════════════════════════════════════════════════════════════════════
// POR QUÉ EXISTE ESTE ARNÉS (10/12/2026)
// En una hora, Manu vio la app en blanco dos veces, por el mismo motivo de
// fondo: la pantalla lee un campo que el plan no trae.
//
//   · "Cannot read properties of undefined (reading 'map')"    → veredicto.detalle
//   · "Cannot read properties of undefined (reading 'series')" → f.dosis.series
//
// Hay DOS generadores de plan: `generarPlanClinico` —el motor de siempre— y
// `planDesdePropuesta` —el que escribí para que el razonador derive el plan—.
// La pantalla es UNA SOLA y fue escrita contra la forma del primero. Cada
// campo que el segundo no copia es una pantalla en blanco esperando que
// alguien abra ese plan.
//
// Este arnés compara las dos formas. No mira los valores: mira que no falte
// ningún campo. Es el control que me faltaba las dos veces.
import { generarPlanClinico, DOSIS_FASE } from '../src/planClinicoMotor.js';
import { planDesdePropuesta, validarPropuesta } from '../src/fisioRazonamiento.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

const CTX = [{ region: 'hombro', label: 'Hombro', tejido: 'Tendinopatía del supraespinoso',
  rango: 'mas_3_meses', rangoLabel: 'Más de 3 meses', faseTejido: 'cronica',
  estrategia: 'proteccion', estrategiaLabel: 'Protección' }];

const crit = (x = {}) => ({ eje: 'dolor', que: 'Dolor nocturno', metrica: 'eva', ref: 'nocturno',
  operador: '<=', umbral: 2, obligatorio: true, ...x });

const ANALISIS = { propuesta_plan: { regiones: [{
  region: 'hombro', fase_partida: 'proteccion', coincide_con_la_estrategia_que_rige: true,
  fases: [
    { fase: 'proteccion', objetivo: 'Dormir sin dolor', semanas_estimadas: 4,
      no_hacer: ['Elevación sobre 90°'], criterios: [crit(), crit({ que: 'Dolor en reposo', ref: 'reposo', umbral: 3 })] },
    { fase: 'carga_progresiva', objetivo: 'Volver a cargar', semanas_estimadas: 6,
      no_hacer: [], criterios: [crit({ eje: 'rom', metrica: 'rom_pct', ref: null, operador: '>=', umbral: 80, que: 'Movilidad' }), crit()] },
  ],
}], duracion_total_semanas: 10 } };

console.log('\n1. Las dos formas de plan, lado a lado');
let viejo = null;
try {
  viejo = generarPlanClinico({
    paciente: { id: 'pac1', nombre: 'Prueba' },
    evaluaciones: [{ id: 'ev1', fecha: '2026-12-01', region: 'hombro', regiones: ['hombro'],
                     tejidos: { hombro: 'Tendinopatía del supraespinoso' }, eva_reposo: '5' }],
    regiones: ['hombro'], semanas: 12, fechaInicio: '2026-12-01',
    genId: (p) => `${p}_x`,
  });
} catch (e) { console.log('  (el motor viejo necesita más contexto: ' + e.message.slice(0, 70) + ')'); }

const { plan: nuevo } = planDesdePropuesta({
  analisis: ANALISIS, validacion: validarPropuesta(ANALISIS, CTX),
  porRegion: CTX, pacienteId: 'pac1', fechaInicio: '2026-12-01',
  evaluacion: { id: 'ev1', fecha: '2026-12-01', objetivo: 'Dormir', eva_reposo: '7', eva_movimiento: '' },
});
ok(nuevo !== null, 'el razonador deriva un plan');

// LO QUE NO SE COPIA, Y POR QUÉ (10/12/2026)
// El motor viejo guardaba seis campos que el razonador no traía. Antes de
// copiarlos busqué quién los lee. Tres los lee alguien y tres no los lee
// nadie: son restos del motor viejo. Copiarlos "por si acaso" habría sido
// agregar campos muertos al plan, que es exactamente el parche sobre parche
// que estamos sacando.
const MUERTOS = {
  romPct: 'nadie lo lee: ni pantalla, ni PDF, ni alta, ni la grilla',
  sugerencia: 'ídem; el razonador ya escribe el objetivo y el por qué',
  'fase.badge': 'la pantalla lo saca de FASES_CLINICAS, no del plan',
  'fase.color': 'ídem',
  'fase.emoji': 'ídem',
};
if (planViejoTiene()) {
  const kd = (o) => Object.keys(o || {}).sort();
  const pv = viejo?.plan || viejo;
  const faltanRegion = kd(pv.fases_detalle[0]).filter(k => !(k in nuevo.fases_detalle[0]));
  const sinExplicar = faltanRegion.filter(k => !(k in MUERTOS));
  ok(sinExplicar.length === 0,
    `cada campo del motor viejo que el nuevo no trae está declarado muerto a propósito (sin explicar: ${sinExplicar.join(', ') || 'ninguno'})`);

  const fv = pv.fases_detalle[0].fases?.[0];
  if (fv) {
    const faltanFase = kd(fv).filter(k => !(k in nuevo.fases_detalle[0].fases[0]));
    const sinExpl2 = faltanFase.filter(k => !(`fase.${k}` in MUERTOS));
    ok(sinExpl2.length === 0,
      `y lo mismo fase por fase (sin explicar: ${sinExpl2.join(', ') || 'ninguno'})`);
  }
} else {
  console.log('  (sin plan viejo con el que comparar: se controlan los campos uno por uno abajo)');
}
function planViejoTiene() {
  const pv = viejo?.plan || viejo;
  return Boolean(pv?.fases_detalle?.length);
}

console.log('\n2. Los campos que la pantalla lee SÍ o SÍ');
{
  // Sacados de PlanClinico.jsx leyendo qué imprime de cada fase. Cada uno de
  // estos, ausente, es una pantalla en blanco al abrir ese plan.
  const d = nuevo.fases_detalle[0];
  const f = d.fases[0];

  ['region', 'tejido', 'fases', 'faseInicial', 'eva'].forEach(k =>
    ok(k in d, `el bloque de región trae "${k}"`));

  // EL DOLOR DE PARTIDA. La pantalla lo muestra y el alta lo guarda como
  // `evaInicial`: sin él, el informe dice "sin medir" con el dato cargado.
  ok(d.eva === 7,
    'el dolor de partida es el PEOR de reposo y movimiento, y un movimiento vacío no lo borra');

  ['fase', 'label', 'objetivo', 'semanaDesde', 'semanaHasta', 'semanas', 'criterios', 'ejercicios', 'dosis']
    .forEach(k => ok(k in f, `la fase trae "${k}"`));

  // EL QUE TIRÓ LA APP.
  ok(f.dosis !== null && f.dosis !== undefined,
    'LA DOSIS DE FASE NO ES NULA: `f.dosis.series` es lo que rompió la pantalla el 10/12');
  ['series', 'reps', 'carga', 'frecuencia', 'descanso', 'intencion'].forEach(k =>
    ok(k in (f.dosis || {}), `  y trae "${k}", que la pantalla imprime`));
  ok(f.dosis.eva?.regla, 'y el umbral de dolor de la fase, que la regla de protocolos claros necesita');
  ok(f.dosis === DOSIS_FASE[f.fase],
    'y sale de DOSIS_FASE, determinista por estrategia: no la inventa la IA ni se tipea a mano');

  ok(Array.isArray(f.ejercicios), '"ejercicios" es una lista aunque esté vacía: el paso 3 la llena después');
  ok(f.semanaHasta >= f.semanaDesde, 'las semanas de la fase son coherentes');
  const f2 = nuevo.fases_detalle[0].fases[1];
  ok(f2.semanaDesde === f.semanaHasta + 1, 'y las fases se encadenan sin huecos ni solapes');
  ok(f2.dosis !== f.dosis, 'cada fase trae la dosis de SU estrategia, no la de la primera');
}

console.log('\n3. Las columnas que la base espera');
{
  // Si falta una, el guardado falla entero (lo aprendimos con consultas_por_fase).
  const COLUMNAS = ['id', 'paciente_id', 'nombre', 'fecha_inicio', 'semanas', 'regiones',
                    'fases_detalle', 'objetivo_general', 'estado', 'propuesta_ia'];
  COLUMNAS.forEach(c => ok(c in nuevo, `el plan trae la columna "${c}"`));
  const sobran = Object.keys(nuevo).filter(k => !COLUMNAS.includes(k) &&
    !['sesiones_plan', 'sesiones_presupuestadas', 'matriz', 'hitos', 'notas', 'horizonte', 'protocolos', 'consultas_por_fase'].includes(k));
  ok(sobran.length === 0,
    `y ninguna columna inventada (sobran: ${sobran.join(', ') || 'ninguna'}) — una columna que no existe hace fallar la fila ENTERA`);
}

console.log(fallos === 0 ? '\n✅ forma del plan: todo pasa\n' : `\n❌ forma del plan: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

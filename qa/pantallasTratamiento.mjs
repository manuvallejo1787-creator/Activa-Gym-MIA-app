// qa/pantallasTratamiento.mjs — LAS PANTALLAS DEL RECORRIDO, DIBUJADAS DE VERDAD
//
// ═══════════════════════════════════════════════════════════════════════════
// POR QUÉ EXISTE ESTE ARNÉS (10/12/2026)
// El 10/12 la app quedó en blanco dos veces en una hora. Las dos veces por una
// pantalla que leía un campo que el dato no traía: `veredicto.detalle` y
// `f.dosis.series`. Y las dos veces NINGÚN control lo vio antes que Manu.
//
// El arranque en navegador real tampoco lo habría visto, y eso lo comprobé:
// sin sesión de Supabase no hay pacientes, sin pacientes no hay plan, y los
// clics caen todos en la pantalla de login. El panel que rompía no se dibuja
// nunca.
//
// Así que este arnés DIBUJA las pantallas, con un paciente, un tratamiento,
// un plan con fases y una grilla de sesiones armados a mano. Si una pantalla
// lee un campo que no existe, revienta acá y no en el celular de Manu.
//
// Se compila el JSX con esbuild y se dibuja con react-dom/server: no hace
// falta navegador, así que entra en el análisis de salud sin costo.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { renderToString } from 'react-dom/server';
import React from 'react';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

// ── Compilar el módulo de pantallas a algo que node pueda importar ─────────
// El compilado va DENTRO del proyecto, no en /tmp: desde afuera node no
// encuentra `react` y el arnés falla por el andamio, no por la pantalla.
const dir = 'node_modules/.cache/qa-pantallas';
mkdirSync(dir, { recursive: true });
const salida = join(dir, 'Tratamiento.mjs');
execFileSync('node_modules/.bin/esbuild', [
  'src/Tratamiento.jsx', '--bundle', '--format=esm', '--jsx=automatic',
  '--external:react', '--external:react-dom', '--log-level=error',
  '--outfile=' + salida,
]);
const { HistorialTratamientos, TratamientoAbierto, EjecutarSesion } = await import('../' + salida);

// ── Los datos de prueba, con la forma que la base guarda de verdad ────────
const PACIENTE = { id: 'pac1', nombre: 'Natalia', apellido: 'Prueba', region: 'hombro' };

const DOSIS = { series: 3, reps: '10-12', carga: 'isométrico submáximo',
  frecuencia: '2 veces por día', descanso: '60 s', intencion: 'controlada',
  eva: { max: 3, techo: 4, regla: 'No pasar de 3/10 durante el trabajo' } };

const crit = { eje: 'dolor', que: 'Dolor nocturno', metrica: 'eva', ref: 'nocturno',
  operador: '<=', umbral: 2, obligatorio: true, region: 'hombro', fase: 'proteccion' };

const PLAN = () => ({
  id: 'p1', paciente_id: 'pac1', nombre: 'Plan clínico 8 semanas',
  fecha_inicio: '2026-12-01', semanas: 8, estado: 'activo',
  regiones: ['hombro'],
  propuesta_ia: { analisis: {
    sintesis: 'Tendinopatía del supraespinoso con dolor nocturno.',
    hipotesis: [{ hipotesis: 'Tendinopatía del supraespinoso', probabilidad: 'alta',
      a_favor: 'Jobe positivo, dolor nocturno', en_contra: 'ROM casi completo' }],
    banderas: ['Si aparece pérdida de fuerza, reevaluar.'],
  } },
  fases_detalle: [{
    region: 'hombro', tejido: 'Tendinopatía del supraespinoso', eva: 7,
    rangoLesion: 'mas_3_meses', faseTejido: 'cronica', faseInicial: 'proteccion',
    motivoDesacople: '', objetivo: 'Dormir sin dolor',
    evaluacionId: 'ev1', fechaEval: '2026-12-01',
    fases: [
      { fase: 'proteccion', label: 'Protección', objetivo: 'Dormir sin dolor',
        semanaDesde: 1, semanaHasta: 4, semanas: 4, dosis: DOSIS,
        criterios: [crit], no_hacer: ['Elevación sobre 90°'],
        ejercicios: [{ id: 'e1', nombre: 'Isométrico rotadores', param: '5x30 s', activo: true },
                     { id: 'e2', nombre: 'Pendular', param: '2 min', activo: true }] },
      { fase: 'carga_progresiva', label: 'Carga progresiva', objetivo: 'Volver a cargar',
        semanaDesde: 5, semanaHasta: 8, semanas: 4, dosis: DOSIS,
        criterios: [], no_hacer: [], ejercicios: [] },
    ],
  }],
  sesiones_plan: [
    { n: 1, semana: 1, fase: 'proteccion', regiones: [{ region: 'hombro', label: 'Hombro' }],
      ejercicios: [{ id: 'e1', nombre: 'Isométrico rotadores', param: '5x30 s', activo: true },
                   { id: 'e2', nombre: 'Pendular', param: '2 min', activo: true }],
      evaRango: { max: 3 }, frecuencia: '2 por semana' },
    { n: 2, semana: 1, fase: 'proteccion', regiones: [{ region: 'hombro', label: 'Hombro' }],
      ejercicios: [{ id: 'e1', nombre: 'Isométrico rotadores', param: '5x30 s', activo: true }],
      evaRango: { max: 3 }, frecuencia: '2 por semana' },
  ],
});

// Una sesión ya dada, guardada como la guarda la tabla: JSON dentro de texto.
const SESIONES = [{
  id: 'ses1', paciente_id: 'pac1', plan_clinico_id: 'p1', sesion_plan_n: 1,
  semana_plan: 1, fecha: '2026-12-02', fase: 'proteccion',
  eva_inicio: 6, eva_fin: 4, notas: 'Toleró bien.',
  ejercicios_lista: JSON.stringify([{ id: 'e1', nombre: 'Isométrico rotadores', param: '5x30 s' }]),
  ejercicios_realizados: JSON.stringify(['e1']),
}];

const tratDe = (planes, sesiones) => {
  // Se usa el MISMO motor que la pantalla, para no inventar una forma de
  // tratamiento que la pantalla no vaya a recibir nunca.
  const html = renderToString(React.createElement(HistorialTratamientos, {
    paciente: PACIENTE, planes, sesiones, onAbrir: () => {}, onNuevaEvaluacion: () => {},
  }));
  return limpio(html);
};

// React parte el texto en pedazos cuando se interpola un número y mete
// separadores de comentario entre ellos: "pasar de <!-- -->3<!-- -->/10". Se
// limpian, para buscar la frase como la lee una persona en la pantalla.
const limpio = (h) => h.replace(/<!--\s*-->/g, '');

const dibujar = (Comp, props) => {
  try { return { html: limpio(renderToString(React.createElement(Comp, props))), error: null }; }
  catch (e) { return { html: '', error: e }; }
};

console.log('\n1. El historial de tratamientos');
{
  const html = tratDe([PLAN()], SESIONES);
  ok(html.includes('Hombro'), 'dibuja la región tratada');
  ok(html.includes('En curso'), 'y el estado del tratamiento');
  ok(/1\/2/.test(html), 'con las sesiones hechas sobre el total: 1 de 2');
  ok(html.includes('Abrir'), 'y el botón para entrar');

  // Sin tratamientos no queda en blanco: explica cómo empieza uno.
  const vacio = tratDe([], []);
  ok(vacio.includes('Todavía no hay tratamientos') && vacio.includes('Evaluar'),
    'sin tratamientos explica cómo se empieza, en lugar de no mostrar nada');

  // Un plan vencido y sin alta: el caso de Natalia.
  const viejo = { ...PLAN(), fecha_inicio: '2026-09-01', semanas: 8 };
  const hv = tratDe([viejo], SESIONES);
  ok(hv.includes('Sin cerrar'),
    'un plan que venció sin alta se ve como "Sin cerrar" y no como "En curso"');
}

console.log('\n2. El tratamiento abierto — los cuatro pasos');
{
  const trats = [{ plan: PLAN(), id: 'p1', nombre: 'Plan clínico 8 semanas',
    desde: '2026-12-01', hasta: '2027-01-26', semanas: 8, regiones: ['hombro'],
    regionesLabel: 'Hombro', tejidos: ['Tendinopatía del supraespinoso'],
    estado: 'activo', estadoMeta: { label: 'En curso', color: '#15803D' },
    sesionesHechas: 1, sesionesPlanificadas: 2, ultimaSesion: '2026-12-02',
    tieneAnalisis: true, evaluacionId: 'ev1' }];

  const EV = [{ id: 'ev1', fecha: '2026-12-01', tipo: 'inicial', objetivo: 'Dormir sin dolor',
    evaluador: 'Lic. Prueba', eva_reposo: '7', eva_movimiento: '' }];

  const props = { tratamiento: trats[0], paciente: PACIENTE, evaluaciones: EV,
    sesiones: SESIONES, onVolver: () => {}, onAbrirSesion: () => {},
    onVerEvaluacion: () => {}, onAbrirPlan: () => {}, onEvaluar: () => {} };

  const { html, error } = dibujar(TratamientoAbierto, props);
  ok(!error, 'se dibuja sin romper' + (error ? ': ' + error.message : ''));
  ok(html.includes('Evaluación') && html.includes('Análisis') &&
     html.includes('Plan') && html.includes('Sesiones'),
    'con los cuatro pasos siempre a la vista');
  // Abre en Sesiones, que es donde va el fisio que vuelve a mitad de tratamiento.
  ok(html.includes('Es la que toca'),
    'abre en las sesiones y marca la que toca, que es a lo que se entra a hacer');
  ok(html.includes('02/12/2026'), 'y la fecha real en que se dio la sesión 1');

  // LOS CUATRO PASOS, UNO POR UNO. La pantalla abre en el 4; si sólo se
  // dibuja así, los pasos 1, 2 y 3 no se dibujan NUNCA en el control, y el
  // arnés diría que todo anda sin haber mirado tres cuartos de la pantalla.
  // Es el mismo error que ya me comí tres veces con otros arneses.
  const PASO_NOMBRE = { 1: 'Evaluación', 2: 'Análisis', 3: 'Plan', 4: 'Sesiones' };
  for (const n of [1, 2, 3, 4]) {
    const rr = dibujar(TratamientoAbierto, { ...props, pasoInicial: n });
    ok(!rr.error, `el paso ${n} (${PASO_NOMBRE[n]}) se dibuja` + (rr.error ? ': ' + rr.error.message : ''));
  }
  // Y el paso 3 muestra de verdad la dosis, que es el campo que rompió.
  const p3 = dibujar(TratamientoAbierto, { ...props, pasoInicial: 3 });
  ok(/3 series/.test(p3.html) && /2 veces por día/.test(p3.html),
    'el paso del plan imprime la dosis de la fase: series, repeticiones y frecuencia');

  // EL CONTROL DE FONDO: un plan sin dosis NO debe dejar la pantalla en
  // blanco. Es el bug que Manu vio hoy, reproducido contra la pantalla real,
  // en el paso donde la dosis se dibuja.
  const sinDosis = PLAN();
  sinDosis.fases_detalle[0].fases = sinDosis.fases_detalle[0].fases.map(f => {
    const { dosis, ...resto } = f; return resto;
  });
  const r2 = dibujar(TratamientoAbierto, {
    ...props, pasoInicial: 3, tratamiento: { ...trats[0], plan: sinDosis } });
  ok(!r2.error,
    'UN PLAN SIN DOSIS NO TIRA LA PANTALLA' + (r2.error ? ': ' + r2.error.message : ''));
  ok(/no tiene dosis cargada/.test(r2.html),
    'y lo dice en palabras, con cómo arreglarlo, en lugar de quedar en blanco');

  // Y un plan sin fases, sin análisis y sin grilla: los cuatro pasos vacíos.
  const pelado = { ...PLAN(), fases_detalle: [], sesiones_plan: [], propuesta_ia: null };
  for (const n of [1, 2, 3, 4]) {
    const r3 = dibujar(TratamientoAbierto, {
      ...props, pasoInicial: n, tratamiento: { ...trats[0], plan: pelado },
      evaluaciones: [], sesiones: [] });
    ok(!r3.error, `vacío, el paso ${n} tampoco rompe` + (r3.error ? ': ' + r3.error.message : ''));
    ok(r3.html.length > 400, `  y dibuja una explicación en lugar de nada (paso ${n})`);
  }
}

console.log('\n3. La sesión que se está dando');
{
  const trat = { plan: PLAN(), id: 'p1' };
  const base = { tratamiento: trat, paciente: PACIENTE, sesiones: SESIONES,
    onVolver: () => {}, saveSesion: async () => {} };

  // La sesión 2, que no se dio todavía.
  const r = dibujar(EjecutarSesion, { ...base, n: 2 });
  ok(!r.error, 'se dibuja sin romper' + (r.error ? ': ' + r.error.message : ''));
  ok(r.html.includes('Isométrico rotadores'), 'con el ejercicio prescrito');
  ok(r.html.includes('Registrar que se dio'), 'y el botón para registrarla');
  ok(r.html.includes('no debería pasar de 3/10'),
    'y el techo de dolor de la fase, que sale de la dosis: es la regla de protocolos claros en la mano del fisio');

  // La sesión 1, que ya se dio: se abre para CORREGIR, no para duplicar.
  const r1 = dibujar(EjecutarSesion, { ...base, n: 1 });
  ok(!r1.error, 'una sesión ya dada se puede reabrir');
  ok(r1.html.includes('Corregir el registro'),
    'y dice que se está corrigiendo, en lugar de ofrecer registrarla dos veces');
  ok(r1.html.includes('☑'),
    'con el ejercicio que se hizo ya marcado: lo guardado se vuelve a leer');

  // EL EJE NEURAL. La pantalla vieja de sesiones era su ÚNICO lugar de carga,
  // y `fisioCriterios` compara el neural de una sesión contra el de la
  // anterior para decidir el pase de fase: es el criterio 2 del documento de
  // Manu, el que él marca como "especialmente importante". Al borrar esa
  // pantalla, esto se habría vuelto imposible de cumplir, en silencio.
  ok(r.html.includes('Síntomas neurales'),
    'LA SESIÓN PERMITE CARGAR LOS SÍNTOMAS NEURALES: sin esto, borrar la pantalla vieja mataba el criterio de pase de fase');
  ok(/pase de fase/.test(r.html),
    'y explica que con una sola sesión cargada el criterio queda pendiente, en lugar de darlo por bueno');

  // ─── LA SESIÓN DETALLADA, EN PANTALLA (10/12/2026) ─────────────────────
  // Manu: "ejercicios vagos y sueltos (…) necesito una sesión detallada, con
  // cada etapa, ejercicios y series/reps/tiempos". Esto controla que los
  // bloques estén DIBUJADOS, no sólo calculados.
  ok(/La sesión, paso por paso/.test(r.html), 'la sesión se presenta paso por paso');
  ['Preparación del tejido', 'Movilidad activa y pasiva', 'Isométricos y activación',
   'Estiramientos asistidos', 'Relajación del tejido'].forEach(b =>
    ok(r.html.includes(b), `  con el bloque "${b}" en pantalla`));
  ok(!r.html.includes('Carga progresiva</div>') || !/4\. Carga progresiva/.test(r.html),
    '  y SIN el bloque de carga, porque esta sesión está en protección');

  // La dosis de cada bloque, que es el reclamo concreto: series/reps/tiempos.
  ok(/Dosis de este bloque/.test(r.html), '  cada bloque con su propia dosis');
  ok(/8 a 12 min/.test(r.html), '  la preparación del tejido en minutos');
  ok(/30 a 45 s sostenidos/.test(r.html), '  el isométrico en segundos sostenidos');
  ok(/20 a 30 s por sostén/.test(r.html), '  y el estiramiento en sostenes');
  // Tres unidades distintas en la misma pantalla: antes era una sola dosis
  // para toda la sesión, la de la fase.
  const unidades = ['min', 'sostenidos', 'por sostén', 'repeticiones']
    .filter(u => r.html.includes(u));
  ok(unidades.length >= 3,
    `  TRES UNIDADES DISTINTAS en la misma sesión (${unidades.length}): antes era una sola para todo`);

  // Terapia manual e IASTM, que no existían en el sistema.
  ok(/Movilización glenohumeral/.test(r.html),
    '  y la terapia manual, con su técnica nombrada: no existía en el sistema');
  ok(/Sobre:/.test(r.html), '  sobre qué estructura se aplica');
  ok(/Decúbito lateral|Supino|Prono/.test(r.html),
    '  y CÓMO se aplica, que es la diferencia entre un nombre suelto y una indicación');

  // El total de items marcables tiene que ser mayor que los ejercicios
  // sueltos que había antes.
  const marcas = (r.html.match(/☐|☑/g) || []).length;
  ok(marcas >= 8,
    `  y ${marcas} items marcables por separado, contra los 1-2 ejercicios sueltos de antes`);

  // Una sesión que no existe: ni pantalla en blanco ni objeto a medias.
  const r9 = dibujar(EjecutarSesion, { ...base, n: 99 });
  ok(!r9.error && r9.html.includes('no existe'),
    'una sesión que no existe se explica en palabras');

  // Una sesión de un plan sin grilla.
  const r0 = dibujar(EjecutarSesion, {
    ...base, tratamiento: { plan: { ...PLAN(), sesiones_plan: [] } }, n: 1 });
  ok(!r0.error, 'y un plan sin grilla tampoco rompe');
}

console.log(fallos === 0 ? '\n✅ pantallas del tratamiento: todo pasa\n'
  : `\n❌ pantallas del tratamiento: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

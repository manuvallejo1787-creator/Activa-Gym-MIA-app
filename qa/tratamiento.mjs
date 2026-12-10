// qa/tratamiento.mjs — EL RECORRIDO LINEAL
//
// ═══════════════════════════════════════════════════════════════════════════
// LO QUE PIDIÓ MANU (10/12/2026)
// "Entras a clientes, seleccionas el cliente. Ahí ves todo su historial, cada
// tratamiento en orden cronológico, arriba el activo o último finalizado.
// Entras en su último ingreso y a partir de ahí podés ver su evaluación,
// análisis, plan y sesiones. Pudiendo acceder a cada sesión individualmente y
// llevarla a cabo. (…) Necesito que tenga un orden lineal."
//
// LOS DOS CONTROLES QUE MÁS IMPORTAN:
//
//   PUNTO 2 — que un plan VENCIDO no se confunda con uno en curso. Todo el
//   resto del sistema lee `estado = activo` y trata igual a los dos. Fue
//   exactamente el caso de Natalia: plan terminado el 1/12, última sesión el
//   17/11, y el sistema la daba por en tratamiento.
//
//   PUNTO 5 — que la sesión guarde LO PRESCRITO y LO HECHO, no solo lo hecho.
//   La diferencia entre las dos listas es el dato clínico: si se saltearon
//   tres ejercicios, eso explica por qué el criterio no avanzó.
import {
  tratamientosDe, ESTADO_TRATAMIENTO,
  agendaDelPlan, fechaPrevista, ESTADO_SESION,
  sesionParaEjecutar, filaDeSesion, COLUMNAS_SESION, leerLista,
} from '../src/tratamiento.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

const HOY = '2026-12-10';

const crit = (x = {}) => ({ eje: 'dolor', que: 'Dolor nocturno', metrica: 'eva', ref: 'nocturno',
  operador: '<=', umbral: 2, obligatorio: true, ...x });

const ej = (id, nombre) => ({ id, nombre, param: '3×12 · Banda roja', activo: true });

const PLAN = (x = {}) => ({
  id: 'p1', paciente_id: 'pac1', nombre: 'Plan clínico · hombro',
  fecha_inicio: '2026-12-01', semanas: 4, estado: 'activo',
  fases_detalle: [{
    region: 'hombro', tejido: 'Tendinopatía del supraespinoso',
    fases: [{ fase: 'proteccion', label: 'Protección', semanaDesde: 1, semanaHasta: 2,
              objetivo: 'Dormir sin dolor', criterios: [crit()] },
            { fase: 'carga_progresiva', label: 'Carga progresiva', semanaDesde: 3, semanaHasta: 4,
              objetivo: 'Volver a cargar', criterios: [crit({ eje: 'rom', metrica: 'rom_pct', ref: null, operador: '>=', umbral: 80, que: 'Movilidad' })] }],
  }],
  sesiones_plan: [
    { n: 1, semana: 1, fase: 'proteccion', regiones: [{ region: 'hombro', label: 'Hombro', fase: 'proteccion' }], ejercicios: [ej('e1', 'Isométrico en neutro'), ej('e2', 'Pendular')] },
    { n: 2, semana: 1, fase: 'proteccion', regiones: [{ region: 'hombro', label: 'Hombro', fase: 'proteccion' }], ejercicios: [ej('e1', 'Isométrico en neutro')] },
    { n: 3, semana: 2, fase: 'proteccion', regiones: [{ region: 'hombro', label: 'Hombro', fase: 'proteccion' }], ejercicios: [ej('e1', 'Isométrico en neutro')] },
    { n: 4, semana: 3, fase: 'carga_progresiva', regiones: [{ region: 'hombro', label: 'Hombro', fase: 'carga_progresiva' }], ejercicios: [ej('e3', 'Rotación externa con banda')] },
  ],
  ...x,
});

console.log('\n1. El historial: el activo arriba, en orden');
{
  const planes = [
    PLAN({ id: 'viejo', fecha_inicio: '2025-03-01', semanas: 8, estado: 'alta', nombre: 'Lumbalgia 2025' }),
    PLAN({ id: 'activo', fecha_inicio: '2026-12-01', nombre: 'Hombro 2026' }),
    PLAN({ id: 'medio', fecha_inicio: '2026-02-01', semanas: 6, estado: 'alta', nombre: 'Rodilla 2026' }),
  ];
  const t = tratamientosDe(planes, { hoy: HOY });
  ok(t.length === 3, 'un tratamiento por plan: un plan = un ingreso');
  ok(t[0].id === 'activo', 'el activo va primero');
  ok(t[1].id === 'medio' && t[2].id === 'viejo', 'y los cerrados por fecha, del más nuevo al más viejo');
  ok(t[0].regionesLabel === 'Hombro', 'cada uno dice sus regiones: ' + t[0].regionesLabel);
  ok(t[0].tejidos[0] === 'Tendinopatía del supraespinoso',
    'y su tejido, que es lo que distingue un ingreso de otro cuando vuelve por lo mismo');
  ok(t[0].hasta === '2026-12-29', 'con fecha de fin calculada: ' + t[0].hasta);
  ok(tratamientosDe([]).length === 0, 'sin planes, historial vacío y no explota');
}

console.log('\n2. LO QUE MÁS IMPORTA — un plan vencido no es un plan en curso');
{
  // El caso real de Natalia: terminó el 1/12, nadie le dio el alta, y todo el
  // sistema la seguía tratando como paciente en tratamiento.
  const natalia = PLAN({ id: 'nat', fecha_inicio: '2026-09-08', semanas: 12, estado: 'activo' });
  const [t] = tratamientosDe([natalia], { hoy: HOY });
  ok(t.estado === 'vencido', 'un plan cuya fecha de fin ya pasó NO figura como "en curso"');
  ok(t.estadoMeta.label === 'Sin cerrar', 'se llama "Sin cerrar", que es lo que es: ' + t.estadoMeta.label);
  ok(/nadie le dio el alta/.test(t.estadoMeta.nota), 'y dice por qué importa la distinción');

  const enCurso = tratamientosDe([PLAN({ fecha_inicio: '2026-12-01', semanas: 4 })], { hoy: HOY })[0];
  ok(enCurso.estado === 'activo', 'uno que todavía corre sí figura en curso');

  const conAlta = tratamientosDe([PLAN({ fecha_inicio: '2026-01-01', semanas: 4, estado: 'alta' })], { hoy: HOY })[0];
  ok(conAlta.estado === 'alta', 'y uno con alta queda con alta, no se reclasifica');

  // El vencido se ordena después del activo pero antes de los cerrados.
  const orden = tratamientosDe([
    PLAN({ id: 'a', fecha_inicio: '2026-01-01', semanas: 4, estado: 'alta' }),
    PLAN({ id: 'v', fecha_inicio: '2026-09-01', semanas: 4 }),
    PLAN({ id: 'c', fecha_inicio: '2026-12-01', semanas: 8 }),
  ], { hoy: HOY }).map(x => x.id);
  ok(orden.join() === 'c,v,a', 'orden: en curso, sin cerrar, cerrados — ' + orden.join(' › '));
}

console.log('\n3. La agenda: fecha prevista, y las que se pasaron');
{
  const a = agendaDelPlan(PLAN(), [], { hoy: HOY });
  ok(a.sesiones.length === 4, 'una entrada por sesión de la grilla');
  ok(a.sesiones[0].fechaPrevista === '2026-12-01', 'la 1 cae el lunes de la semana 1: ' + a.sesiones[0].fechaPrevista);
  ok(a.sesiones[1].fechaPrevista === '2026-12-04',
    'y la 2 de esa misma semana, el jueves — se reparten, no dos días seguidos: ' + a.sesiones[1].fechaPrevista);
  ok(a.sesiones[3].fechaPrevista === '2026-12-15', 'la de la semana 3 cae en su lunes: ' + a.sesiones[3].fechaPrevista);

  ok(a.sesiones.filter(s => s.estado === 'vencida').length === 3, '3 sesiones con fecha pasada sin registrar');
  ok(a.vencidas === 3 && /sin registrar/.test(a.aviso), 'y la agenda lo avisa: ' + a.aviso);
  ok(a.siguiente.n === 1, 'la siguiente a dar es la 1');

  ok(agendaDelPlan(PLAN({ sesiones_plan: [] }), []).aviso.includes('grilla'),
    'sin grilla generada lo dice en castellano, no devuelve una lista vacía muda');
}

console.log('\n4. Lo que ya se dio queda apareado, con su desvío');
{
  const hechas = [
    { id: 's1', plan_clinico_id: 'p1', sesion_plan_n: 1, fecha: '2026-12-02', eva_inicio: 6, eva_fin: 4, ejercicios_realizados: ['e1'], notas: 'Toleró bien' },
  ];
  const a = agendaDelPlan(PLAN(), hechas, { hoy: HOY });
  const s1 = a.sesiones[0];
  ok(s1.estado === 'hecha', 'la sesión 1 figura hecha');
  ok(s1.fechaReal === '2026-12-02', 'con su fecha real');
  ok(s1.desvioDias === 1, 'y el desvío contra la agendada: ' + s1.desvioDias + ' día');
  ok(s1.evaInicio === 6 && s1.evaFin === 4, 'con los dos EVA, que alimentan el criterio de tolerancia');
  ok(s1.hechos.length === 1, 'y qué ejercicios se hicieron');
  ok(a.hechas === 1 && a.siguiente.n === 2, 'la siguiente pasa a ser la 2');

  // Una sesión de OTRO plan no se aparea con este.
  const otroPlan = agendaDelPlan(PLAN(), [{ ...hechas[0], plan_clinico_id: 'otro' }], { hoy: HOY });
  ok(otroPlan.hechas === 0, 'una sesión de otro plan no se cuenta acá');
}

console.log('\n5. Dar la sesión: qué lleva y qué se guarda');
{
  const s = sesionParaEjecutar(PLAN(), 1, [], { hoy: HOY });
  ok(s !== null, 'la sesión 1 se puede abrir');
  ok(s.ejercicios.length === 2, 'con sus 2 ejercicios prescritos');
  ok(s.fechaSugerida === HOY, 'y la fecha de hoy propuesta, que es cuando se registra');
  ok(sesionParaEjecutar(PLAN(), 99, []) === null, 'una sesión que no existe devuelve null, no un objeto a medias');

  const { fila, problemas, resumen } = filaDeSesion({
    plan: PLAN(), sesion: s, pacienteId: 'pac1', fecha: HOY,
    evaInicio: 5, evaFin: 3, realizados: ['e1'], notas: 'El pendular le molestó.',
  });
  ok(!problemas.length && fila, 'la fila se arma');
  ok(fila.sesion_plan_n === 1 && fila.semana_plan === 1, 'atada a su número de sesión y su semana del plan');
  ok(fila.plan_clinico_id === 'p1' && fila.paciente_id === 'pac1', 'y a su plan y su paciente');

  // ─── EL CONTROL QUE FALTABA: LA FILA CONTRA LA TABLA REAL ───────────────
  // Esta función estaba "probada" y escribía una columna que no existe
  // (`resuelto`). PostgREST rechaza la FILA ENTERA por una columna inventada:
  // la sesión no se habría guardado nunca, en silencio, igual que la grilla.
  // Las columnas se leyeron de la base el 10/12/2026.
  {
    const inventadas = Object.keys(fila).filter(k => !COLUMNAS_SESION.includes(k));
    ok(inventadas.length === 0,
      `NINGUNA COLUMNA INVENTADA (sobran: ${inventadas.join(', ') || 'ninguna'}) — una sola hace fallar la fila entera`);
  }

  // EL CONTROL: se guardan las DOS listas. Van como JSON dentro de columnas de
  // TEXTO, que es lo que la tabla tiene; antes se mandaba el array crudo.
  const prescritos = leerLista(fila.ejercicios_lista);
  const realizados = leerLista(fila.ejercicios_realizados);
  ok(typeof fila.ejercicios_lista === 'string' && prescritos,
    'las listas viajan como texto, que es el tipo real de la columna, y se vuelven a leer');
  ok(prescritos.length === 2, 'guarda los 2 ejercicios PRESCRITOS');
  ok(realizados.length === 1, 'y el 1 que efectivamente se hizo');
  ok(prescritos.length !== realizados.length,
    'LA DIFERENCIA ENTRE LAS DOS ES EL DATO CLÍNICO: si se saltearon ejercicios, eso explica por qué el criterio no avanzó');
  ok(leerLista('Isométrico cuádriceps · Elevación pierna extendida') === null,
    'y una fila vieja, escrita en prosa, se lee como "sin registro detallado" en lugar de romper');
  ok(fila.numero_sesion === 1, 'la sesión queda numerada en la cuenta vieja, que es la que mira la línea de tiempo');

  // EL EJE NEURAL VIAJA COMO OBJETO. La columna `neural` sí es jsonb, al
  // contrario de las listas: `fisioCriterios` lee `s.neural.irradiacion`
  // directo, así que mandarlo como texto lo habría dejado inservible.
  {
    const conNeural = filaDeSesion({
      plan: PLAN(), sesion: s, pacienteId: 'pac1', fecha: HOY,
      neural: { irradiacion: 'hasta_codo', parestesias: true, perdida_fuerza: false },
    });
    ok(conNeural.fila.neural?.irradiacion === 'hasta_codo',
      'los síntomas neurales van como objeto, que es cómo los lee el motor de criterios');
    const sinNeural = filaDeSesion({ plan: PLAN(), sesion: s, pacienteId: 'pac1', fecha: HOY });
    ok(sinNeural.fila.neural === null,
      'y sin cargar quedan en null: el criterio queda PENDIENTE, nunca "estable por defecto"');
  }
  ok(resumen === '1 de 2 ejercicios', 'y el resumen ya viene armado: ' + resumen);
  ok(fila.eva_inicio === 5 && fila.eva_fin === 3, 'con los dos EVA');
  ok(fila.notas.includes('pendular'), 'y la nota libre');

  const sinFecha = filaDeSesion({ plan: PLAN(), sesion: s, pacienteId: 'pac1' });
  ok(sinFecha.fila === null && /fecha/.test(sinFecha.problemas[0]), 'sin fecha no se guarda y se dice: ' + sinFecha.problemas[0]);
  ok(filaDeSesion({}).problemas.length > 0, 'y sin plan tampoco explota');

  const vacios = filaDeSesion({ plan: PLAN(), sesion: s, pacienteId: 'pac1', fecha: HOY, evaInicio: '', evaFin: '' });
  ok(vacios.fila.eva_inicio === null, 'un EVA sin cargar se guarda como null, no como cero — cero es un hallazgo');
}

console.log('\n6. La reevaluación cae en la última sesión de la fase');
{
  // La sesión 3 es la última de protección: ahí hay que decidir si se avanza.
  const s3 = sesionParaEjecutar(PLAN(), 3, [], { hoy: '2026-12-08' });
  ok(s3.esReevaluacion === true, 'la última sesión de la fase ES una reevaluación');
  ok(s3.reevaluaciones[0].mediciones.length === 1,
    `y pide ${s3.reevaluaciones[0].mediciones.length} medición, derivada de los criterios de esa fase`);
  ok(/Dolor nocturno|EVA/i.test(s3.reevaluaciones[0].mediciones[0].label),
    'exactamente la que el criterio necesita: ' + s3.reevaluaciones[0].mediciones[0].label);
  ok(s3.reevaluaciones[0].faseLabel === 'Protección', 'sabiendo de qué fase se trata');

  const s1 = sesionParaEjecutar(PLAN(), 1, [], { hoy: '2026-12-01' });
  ok(s1.esReevaluacion === false, 'una sesión del medio de la fase NO es reevaluación: no se mide todas las veces');

  // Y lo que se mide ahí se guarda con la sesión.
  const { fila } = filaDeSesion({
    plan: PLAN(), sesion: s3, pacienteId: 'pac1', fecha: '2026-12-08',
    realizados: ['e1'], mediciones: { eva_nocturno: '1' },
  });
  // También como texto: la columna es de texto, igual que las dos listas.
  ok(JSON.parse(fila.criterios_avance || '{}').eva_nocturno === '1',
    'lo medido en la reevaluación viaja con la sesión');
  const { fila: sinMed } = filaDeSesion({ plan: PLAN(), sesion: s1, pacienteId: 'pac1', fecha: HOY, realizados: [] });
  ok(sinMed.criterios_avance === null, 'y en una sesión común queda en null, no en un objeto vacío');
}

console.log(fallos === 0 ? '\n✅ recorrido lineal: todo pasa\n' : `\n❌ recorrido lineal: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

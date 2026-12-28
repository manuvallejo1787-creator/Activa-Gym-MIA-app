// qa/hoy.mjs — la bandeja de Hoy y el resumen diario del riel
//
// POR QUÉ EXISTE
// `construirHoy` decide qué ve el centro al abrir la app y no tenía ni una
// prueba. Es la función con más reglas del sistema —unas veinte— y ya se le
// escapó en silencio el bug de los ítems de nivel "mantenimiento", que se
// descartaban al armar el retorno: TODOS los avisos previos al vencimiento
// nunca llegaban a la pantalla y nadie se dio cuenta porque la bandeja seguía
// mostrando cosas.
//
// El 30/10 se le conectó el riel, y eso trajo el riesgo concreto de duplicar:
// el disparador crea una incidencia por cada molestia reportada, así que la
// misma molestia podía salir dos veces —reporte crudo e incidencia con
// conducta— con dos lugares distintos donde cerrarla.
import { construirHoy, resumenRiel } from '../src/hoy.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };
const HOY = '2026-10-30';

const cli = (id, nombre, extra = {}) => ({ id, nombre, apellido: 'Prueba', activo: true, ...extra });
const inc = (id, estado, extra = {}) => ({
  id, gym_client_id: 'c1', zona: 'rodilla_izq', naturaleza: 'articular',
  origen: 'feedback', fecha: '2026-10-28', estado, ...extra,
});
const rep = (extra = {}) => ({
  id: 'f1', gym_client_id: 'c1', fecha: '2026-10-28', dolor: 5,
  dolor_zona: 'rodilla_izq', rpe_sesion: 7, ...extra,
});
// `gym` mínimo: sin plan ni screening para que no se disparen las otras reglas.
const GYM = [cli('c1', 'Maicol'), cli('c2', 'Ana')];
const B = (o = {}) => construirHoy({ gym: GYM, hoy: HOY, ...o });

console.log('\n1. Las incidencias del riel llegan a la bandeja');
{
  const H = B({ incidencias: [inc('i1', 'valoracion_pendiente')] });
  const it = H.visibles.find(x => x.key === 'riel:i1');
  ok(!!it, 'una valoración pendiente aparece en la bandeja');
  ok(it?.sev === 'critico', 'y es crítica: el patrón está bloqueado hasta que haya veredicto');
  ok(/Maicol/.test(it?.titulo || ''), 'con nombre y apellido, no con el id del cliente');
  ok(/Rodilla izq/.test(it?.titulo || ''), 'y la zona traducida, no "rodilla_izq"');
  ok(it?.estado === 'valoracion_pendiente', 'lleva el estado adentro: el resumen filtra por eso y no por el icono');
  ok(it?.accion?.tab === 'sala', 'y un botón que lleva a donde se resuelve');
}
{
  const H = B({ incidencias: [inc('i2', 'valoracion_hecha')] });
  ok(H.visibles.some(x => x.key === 'riel:i2' && x.sev === 'critico'),
    'una valorada sin rutear también es crítica: hay veredicto y el patrón sigue frenado');
}
{
  const H = B({ incidencias: [inc('i3', 'abierta', { naturaleza: 'nerviosa' })] });
  const it = H.visibles.find(x => x.key === 'riel:i3');
  ok(/nerviosa/.test(it?.porQue || ''), 'una nerviosa sin conducta explica que va directo a escalón 3');
}
{
  const H = B({ incidencias: [inc('i4', 'resuelta')] });
  ok(!H.visibles.some(x => x.key === 'riel:i4') && !H.ocultos.some(x => x.key === 'riel:i4'),
    'una resuelta no genera aviso');
}
{
  // El estado heredado tiene su propio aviso, armado desde la vista de Hoy.
  // Si el riel lo emitiera también habría dos renglones para una revisión.
  const H = B({ incidencias: [inc('i5', 'seguimiento', { fecha_revision: '2026-10-01' })] });
  ok(!H.visibles.some(x => x.key === 'riel:i5'),
    'seguimiento NO lo emite el riel: ya lo emite `incid_revision` desde la vista');
}
{
  const H = B({ gym: [cli('c1', 'Maicol', { activo: false }), cli('c2', 'Ana')],
    incidencias: [inc('i6', 'valoracion_pendiente')] });
  ok(!H.visibles.some(x => x.key === 'riel:i6'), 'un cliente de baja no genera avisos: no está entrenando');
}

console.log('\n2. El riel absorbe el reporte crudo que lo originó');
{
  const H = B({ reportes: [rep()], incidencias: [inc('i1', 'valoracion_pendiente')] });
  const todos = [...H.visibles, ...H.ocultos];
  ok(!todos.some(x => x.key === 'dolor_reporte:f1'),
    'el reporte no sale aparte: el aviso del riel es el que tiene escalón y conducta');
  ok(todos.some(x => x.key === 'riel:i1'), 'y el del riel sí sale');
}
{
  // Un reporte POSTERIOR a la última fecha de la incidencia es información
  // nueva que el disparador no alcanzó a rutear. Esconderlo sería perder el dato.
  const H = B({ reportes: [rep({ fecha: '2026-10-30' })], incidencias: [inc('i1', 'valoracion_pendiente')] });
  ok([...H.visibles, ...H.ocultos].some(x => x.key === 'dolor_reporte:f1'),
    'un reporte posterior a la incidencia sí se ve: es un dato que el riel todavía no tomó');
}
{
  const H = B({ reportes: [rep({ dolor_zona: 'lumbar' })], incidencias: [inc('i1', 'valoracion_pendiente')] });
  ok([...H.visibles, ...H.ocultos].some(x => x.key === 'dolor_reporte:f1'),
    'otra zona no queda absorbida: atender la rodilla no tapa los lumbares');
}
{
  const H = B({ reportes: [rep()], incidencias: [inc('i1', 'resuelta')] });
  ok([...H.visibles, ...H.ocultos].some(x => x.key === 'dolor_reporte:f1'),
    'con la incidencia cerrada, un reporte nuevo vuelve a contar');
}

console.log('\n3. La línea de base: callar es su función, vencer es un aviso');
{
  const H = B({ reportes: [rep()],
    incidencias: [inc('i1', 'linea_base', { revision_vence: '2026-12-01' })] });
  const todos = [...H.visibles, ...H.ocultos];
  ok(!todos.some(x => x.key === 'dolor_reporte:f1'),
    'con línea de base vigente, la molestia reportada no grita: ya se decidió que es su normal');
  ok(!todos.some(x => x.key === 'base_vencida:i1'), 'y no hay aviso de revalorar');
  ok(H.riel.cronicos.length === 1, 'pero se cuenta como crónico en silencio');
  ok(H.grupos.some(g => g.key === 'g_cronicos'),
    'y aparece en un renglón agrupado: marcar una línea de base no puede sentirse como perder el dato');
}
{
  const H = B({ incidencias: [inc('i1', 'linea_base', { revision_vence: '2026-10-01' })] });
  const it = [...H.visibles, ...H.ocultos].find(x => x.key === 'base_vencida:i1');
  ok(!!it, 'vencida la revisión, la línea de base vuelve a pedir acción');
  ok(/29 días/.test(it?.detalle || ''), 'y dice hace cuántos días, no solo que venció');
  ok(H.riel.cronicos.length === 0, 'y deja de contarse como silenciada');
}

console.log('\n4. El contador del riel y el resumen que sale de la app');
{
  const H = B({ incidencias: [
    inc('i1', 'valoracion_pendiente'),
    inc('i2', 'valoracion_hecha', { gym_client_id: 'c2', zona: 'lumbar' }),
    inc('i3', 'abierta', { gym_client_id: 'c2', zona: 'hombro_der' }),
    inc('i4', 'linea_base', { gym_client_id: 'c2', zona: 'tobillo_izq', revision_vence: '2026-10-20' }),
    inc('i5', 'en_sala', { gym_client_id: 'c2', zona: 'codo_izq' }),
  ] });
  ok(H.riel.pendientes === 4, 'cuenta las cuatro que piden acción y no el ajuste en sala');
  const txt = resumenRiel(H, { centro: 'Activa' });
  ok(/^\*Riel — /.test(txt), 'el resumen arranca con la fecha y el centro');
  ok(/\*Valoraciones pendientes\* \(1\)/.test(txt), 'lista las valoraciones pendientes con su conteo');
  ok(/\*Valoradas, falta rutear\* \(1\)/.test(txt), 'y las que faltan rutear');
  ok(/\*Crónicos a revalorar\* \(1\)/.test(txt), 'y los crónicos vencidos');
  ok(!/Ajuste en sala/.test(txt), 'el ajuste en sala NO va al resumen: no hay nada que hacer hoy con eso');
  ok(txt.split('\n').every(l => l.length < 200), 'ningún renglón es ilegible en un celular');
}
{
  const txt = resumenRiel(B({ incidencias: [] }));
  ok(/Sin valoraciones pendientes/.test(txt),
    'sin nada pendiente el resumen lo dice: un resumen vacío que no se puede mandar no sirve de constancia');
}
{
  // Postergar un aviso lo saca de la bandeja Y del resumen. Si siguiera en el
  // resumen, postergar no haría nada para quien lo recibe.
  const H = B({ incidencias: [inc('i1', 'valoracion_pendiente')],
    descartes: [{ item_key: 'riel:i1', estado: 'descartado', hasta: '2026-11-30' }] });
  ok(H.riel.pendientes === 0, 'un aviso postergado no entra al resumen');
}

console.log('\n5. El puente clínica-gimnasio en la bandeja');
const pf = (o = {}) => ({ gym_client_id: 'c1', nombre: 'Maicol Prueba', fase_gym: 'activa',
  fase_clinica: 'activa', fecha_eval: '2026-10-29', region: 'hombro',
  planes_activos: 1, incidencia_abierta: false, ...o });
{
  // Un alta con plan corriendo: pide confirmación y NO es crítico.
  const H = B({ puente: [pf({ fase_clinica: 'potencia' })] });
  const it = [...H.visibles, ...H.ocultos].find(x => x.key === 'puente_confirmar:c1');
  ok(!!it, 'un alta de clínica aparece en la bandeja');
  ok(it?.sev === 'atencion', 'como atención y no como crítico: esperar retiene a alguien, no lo lastima');
  ok(it?.puente?.accion === 'confirmar', 'lleva la decisión adentro para que el botón sepa qué hacer');
  ok(/RESTAURA|ACTIVA|POTENCIA/.test(it?.detalle || ''), 'el detalle muestra las dos fases');
  ok(H.clinica.confirmar.length === 1 && H.clinica.pendientes === 1, 'y entra al resumen de clínica');
}
{
  // Una bajada con plan corriendo: CRÍTICO, porque el patrón todavía no está
  // bloqueado y el cliente puede cargarlo hoy.
  const H = B({ puente: [pf({ fase_gym: 'potencia', fase_clinica: 'restaura' })] });
  const it = H.visibles.find(x => x.key === 'puente_bloquear:c1');
  ok(!!it, 'una bajada con plan corriendo aparece');
  ok(it?.sev === 'critico', 'y SÍ es crítica: el patrón no está bloqueado todavía');
  ok(/hombro/.test(it?.titulo || ''), 'nombrando la zona');
  ok(/resto del plan sigue igual/.test(it?.porQue || ''),
    'y el porqué dice que el resto del plan no se toca');
}
{
  const H = B({ puente: [pf({ fase_gym: 'potencia', fase_clinica: 'restaura', incidencia_abierta: true })] });
  ok(![...H.visibles, ...H.ocultos].some(x => x.key.startsWith('puente_')),
    'con la incidencia ya abierta no se avisa de nuevo: el patrón está tomado');
}
{
  const H = B({ puente: [pf()] });
  ok(![...H.visibles, ...H.ocultos].some(x => x.key.startsWith('puente_')),
    'fases iguales: ningún aviso');
  ok(H.clinica.pendientes === 0, 'y el resumen de clínica queda vacío');
}
{
  const H = B({ puente: [pf({ fase_clinica: 'fase_inventada' })] });
  ok([...H.visibles, ...H.ocultos].some(x => x.key === 'puente_revisar:c1'),
    'una fase que no se reconoce se avisa en lugar de ignorarse');
}
{
  // Lo que la app hizo sola tiene que quedar a la vista unos días.
  const hoyISO = HOY;
  const H = B({ cambiosFase: [{ id: 'fh1', gym_client_id: 'c1', fase_de: 'activa',
    fase_a: 'restaura', direccion: 'baja', origen: 'clinica_automatico',
    fecha: hoyISO + 'T10:00:00Z', nota: 'Bajada automática.' }] });
  const it = [...H.visibles, ...H.ocultos, ...H.proximos].find(x => x.key === 'fase_auto:fh1');
  ok(!!it, 'una bajada automática se informa: si no, la app cambia una fase y nadie se entera');
  ok(/bajó a Maicol/.test(it?.titulo || ''), 'con el nombre del cliente');
  ok(/constancia/.test(it?.porQue || ''), 'y aclara que es para que quede constancia, no para hacer algo');
}
{
  const viejo = '2026-10-01T10:00:00Z';
  const H = B({ cambiosFase: [{ id: 'fh2', gym_client_id: 'c1', fase_de: 'activa',
    fase_a: 'restaura', origen: 'clinica_automatico', fecha: viejo }] });
  ok(![...H.visibles, ...H.ocultos, ...H.proximos].some(x => x.key === 'fase_auto:fh2'),
    'pasada una semana deja de mostrarse: no es un aviso permanente');
}
{
  const H = B({ cambiosFase: [{ id: 'fh3', gym_client_id: 'c1', fase_de: 'restaura',
    fase_a: 'activa', origen: 'confirmacion', fecha: HOY + 'T10:00:00Z' }] });
  ok(![...H.visibles, ...H.ocultos, ...H.proximos].some(x => x.key === 'fase_auto:fh3'),
    'una confirmación a mano NO se informa: la hizo una persona y ya lo sabe');
}

console.log('\n6. Pacientes de la clínica sin vincular');
{
  const H = B({ sueltos: [{ paciente_id: 'p1', nombre: 'Maicol Prueba', fase_clinica: 'activa' }] });
  const g = H.grupos.find(x => x.key === 'g_vincular');
  ok(!!g, 'un paciente con cliente del mismo nombre se ofrece para vincular');
  ok(g?.vinculos?.length === 1 && g.vinculos[0].clienteId === 'c1', 'con el par resuelto');
  ok(/puente entero corre sobre ese vínculo/.test(g?.porQue || ''),
    'y explica por qué importa: sin vínculo no llega nada');
}
{
  const H = B({ sueltos: [{ paciente_id: 'p9', nombre: 'Nadie Coincide' }] });
  ok(H.grupos.some(x => x.key === 'g_sin_par'), 'uno sin par va a su propio renglón');
  ok(!H.grupos.some(x => x.key === 'g_vincular'), 'y no al de vincular');
}

console.log('\n7. La bandeja sin riel sigue funcionando igual');
{
  const H = B({ reportes: [rep()] });
  ok([...H.visibles, ...H.ocultos].some(x => x.key === 'dolor_reporte:f1'),
    'sin incidencias, el reporte crudo es el único aviso de la molestia');
  ok(H.riel.pendientes === 0 && H.riel.cronicos.length === 0, 'y el resumen del riel queda vacío sin romperse');
}
// ─────────────────────────────────────────────────────────────────────────
// EL AVISO DE RENOVACIÓN DE PLAN
//
// Manu, 28/12: "Cada vez que un cliente llegue a 8 o 10 semanas de realizado el
// plan. Debe aparecer en la pestaña hoy que hay que renovarle el plan".
//
// Lo que esta parte cuida, en orden de lo que cuesta si falla:
//
// 1. QUE AVISE AUNQUE EL PLAN NO TENGA FECHA DE FIN. Es el caso de los 25
//    planes DUP de la base: el aviso de "plan vencido" nunca les llegaba.
// 2. QUE NO SE CONVIERTA EN UNA PARED. Medido el 28/12: hoy entrarían 37. Si
//    entran como 37 renglones se llevan los 9 lugares visibles y la bandeja
//    deja de servir — que es el modo conocido en que una bandeja se abandona.
// 3. QUE EL TOTAL SE VEA IGUAL. Esconder la cola es peor que mostrarla: el
//    renglón agrupado tiene que decir cuántos son.
// 4. QUE LOS UMBRALES SEAN CONFIGURABLES. 8 semanas contradice la duración
//    nominal de 60 de los 82 planes activos, así que el número va a cambiar.
console.log('\nX. El aviso de renovación de plan');
{
  const conPlan = (id, nombre, inicio, extra = {}) =>
    cli(id, nombre, { plan_ultimo_inicio: inicio, plan_ultimo_nombre: 'Plan ' + nombre, planes_activos: 1, ...extra });

  // 2026-10-30 menos 8 semanas = 2026-09-04; menos 10 = 2026-08-21.
  {
    const H = B({ gym: [conPlan('c1', 'Maicol', '2026-10-20')] });
    ok(!H.visibles.some(x => String(x.key).startsWith('plan_renovar')),
      'un plan de 1 semana no pide renovación');
  }
  {
    const H = B({ gym: [conPlan('c1', 'Maicol', '2026-09-01')] });
    const it = [...H.visibles, ...H.ocultos].find(x => String(x.key).startsWith('plan_renovar'));
    ok(!!it, 'a las 8 semanas sí aparece');
    ok(/Maicol/.test(it?.titulo || ''), 'con nombre, porque es uno solo');
    ok(it?.accion?.tab === 'constructor', 'y el botón lleva directo a armar el siguiente');
  }
  {
    // Sin fecha de fin: el aviso viejo de "plan vencido" no puede verlo.
    const H = B({ gym: [conPlan('c1', 'Maicol', '2026-08-01', { plan_vence: null })] });
    const it = [...H.visibles, ...H.ocultos].find(x => x.key === 'plan_renovar:c1');
    ok(!!it, 'un plan sin fecha de fin igual avisa: es el caso de los 25 planes DUP');
    ok(/sin fecha de fin/.test(it?.detalle || ''), 'y el detalle dice que no tiene fecha de fin cargada');
    ok(!H.visibles.some(x => x.key === 'plan_vencido:c1'),
      'y el aviso viejo de plan vencido, en efecto, no dispara para ese caso');
  }
  {
    // Doce socios con el plan vencido: no pueden entrar como doce renglones.
    const muchos = Array.from({ length: 12 }, (_, i) => conPlan('c' + i, 'Socio' + i, '2026-07-15'));
    const H = B({ gym: muchos });
    const individuales = [...H.visibles, ...H.ocultos].filter(x => /^plan_renovar:/.test(x.key));
    const resto = [...H.visibles, ...H.ocultos].find(x => x.key === 'plan_renovar_resto');
    ok(individuales.length === 5, 'sólo los 5 más viejos van con nombre y botón');
    ok(!!resto, 'y el resto entra en un solo renglón');
    ok(resto && /7/.test(resto.titulo), 'que dice cuántos son los otros, sin esconder la cola');
    ok(resto && resto.lista.length === 7, 'y trae la lista completa detrás de "ver quiénes"');
  }
  {
    // Los umbrales se cambian sin tocar código.
    const H = B({ gym: [conPlan('c1', 'Maicol', '2026-09-20')],
      config: { renov_plan_semanas: 5, renov_plan_vencido_semanas: 7 } });
    ok([...H.visibles, ...H.ocultos].some(x => String(x.key).startsWith('plan_renovar')),
      'con el umbral en 5 semanas, un plan de 5 semanas ya avisa');
    const H2 = B({ gym: [conPlan('c1', 'Maicol', '2026-09-20')],
      config: { renov_plan_semanas: 20 } });
    ok(!H2.visibles.some(x => String(x.key).startsWith('plan_renovar')),
      'y con el umbral en 20 no avisa: el número manda desde la configuración');
  }
  {
    // Un socio dado de baja no pide plan nuevo.
    const H = B({ gym: [conPlan('c1', 'Maicol', '2026-07-15', { activo: false })] });
    ok(!H.visibles.some(x => String(x.key).startsWith('plan_renovar')),
      'un socio dado de baja no aparece para renovar');
  }
}

{
  const H = construirHoy({ hoy: HOY });
  ok(H.todoAlDia === true, 'sin ningún dato la bandeja dice que no hay nada, no se cae');
  ok(resumenRiel(H) !== '', 'y el resumen se puede generar igual');
  ok(resumenRiel(null) === '', 'un resumen sin bandeja devuelve vacío en lugar de explotar');
}

console.log(fallos === 0 ? '\n✅ hoy.js: todo pasa\n' : `\n❌ hoy.js: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

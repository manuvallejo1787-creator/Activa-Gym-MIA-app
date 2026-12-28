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
// EL TECHO DE 8 SEMANAS POR PLAN
//
// Manu, 28/12: "Idealmente no quiero que un mismo plan se vaya más de 8
// semanas. Si una periodización pide cambio antes es aceptable pero no después.
// Las fases de una periodización no necesariamente coinciden con las 8 semanas
// estipuladas, pero una misma rutina debería cambiarse con cada fase de
// periodización, por eso está impuesto la entrega de 8 semanas".
//
// O sea que son DOS reglas y no una: el cambio de fase manda, y 8 semanas es el
// techo que nunca se pasa. Su cadencia real venía en 12 semanas.
//
// Lo que esta parte cuida, en orden de lo que cuesta si falla:
//
// 1. QUE EL AVISO LLEGUE ANTES DEL TECHO. Escribir el plan lleva tiempo: un
//    aviso que entra a las 8 semanas llega tarde por definición.
// 2. QUE AVISE AUNQUE EL PLAN NO TENGA FECHA DE FIN NI FASES. Es el caso de los
//    25 planes DUP de la base —rotación semanal, sin fase que avisar y sin
//    fecha de fin cargada—: ahí el techo es la única regla que queda.
// 3. QUE NO DUPLIQUE AL AVISO DE CAMBIO DE FASE. Si la fase ya está pidiendo la
//    rutina nueva, un segundo renglón diciendo lo mismo es ruido, y el ruido es
//    cómo una bandeja deja de abrirse.
// 4. QUE NO SE CONVIERTA EN UNA PARED. Medido el 28/12: 37 socios ya pasaron el
//    techo. Si entran como 37 renglones se llevan los 9 lugares visibles.
// 5. QUE EL TOTAL SE VEA IGUAL. Esconder la cola es peor que mostrarla.
console.log('\nX. El techo de 8 semanas por plan');
{
  const conPlan = (id, nombre, inicio, extra = {}) =>
    cli(id, nombre, { plan_ultimo_inicio: inicio, plan_ultimo_nombre: 'Plan ' + nombre, planes_activos: 1, ...extra });
  const todos = (H) => [...H.visibles, ...H.ocultos, ...H.proximos];
  const renov = (H) => todos(H).filter(x => String(x.key).startsWith('plan_renovar'));
  // 2026-10-30: 8 semanas atrás = 2026-09-04; el aviso previo abre 7 días antes,
  // o sea desde los 49 días = 2026-09-11.

  {
    const H = B({ gym: [conPlan('c1', 'Maicol', '2026-10-20')] });
    ok(renov(H).length === 0, 'un plan de una semana no pide nada');
  }
  {
    const H = B({ gym: [conPlan('c1', 'Maicol', '2026-09-10')] });
    const it = renov(H)[0];
    ok(!!it, 'a los 50 días ya avisa, seis antes de tocar el techo');
    ok(/llega a las 8 semanas/.test(it?.titulo || ''), 'y dice cuándo llega al techo, no que ya se pasó');
    ok(it?.sev === 'manten', 'con prioridad baja: todavía hay tiempo de escribirlo');
    ok(it?.accion?.tab === 'constructor', 'y el botón lleva directo a armar el siguiente');
  }
  {
    const H = B({ gym: [conPlan('c1', 'Maicol', '2026-09-01')] });
    const it = renov(H)[0];
    ok(it?.key === 'plan_renovar:c1', 'pasadas las 8 semanas el aviso pasa a ser individual');
    ok(it?.sev === 'atencion', 'y sube de prioridad: el techo ya se pasó');
    ok(/8 semanas y ya lo pasó|techo es 8 semanas/.test(it?.porQue || ''), 'y el porqué nombra el techo');
  }
  {
    // El caso que ningún aviso miraba: rotativa, sin fases y sin fecha de fin.
    const H = B({ gym: [conPlan('c1', 'Maicol', '2026-08-01', { plan_vence: null, periodizacion: 'dup' })] });
    const it = todos(H).find(x => x.key === 'plan_renovar:c1');
    ok(!!it, 'un plan DUP sin fase ni fecha de fin igual avisa: es el caso de los 25 DUP de la base');
    ok(/sin fecha de fin/.test(it?.detalle || ''), 'y el detalle dice que no tiene fecha de fin cargada');
    ok(!todos(H).some(x => x.key === 'plan_vencido:c1'),
      'y el aviso viejo de plan vencido, en efecto, no dispara para ese caso');
  }
  {
    // La regla primaria es la fase. Si ya está avisando, el techo se calla.
    // Lineal con el ciclo arrancado hace 9 semanas: la fase 5–9 cierra ahora.
    // Lineal arrancado el 1/9: al 30/10 va por la semana 9, y la fase 5–9 cierra
    // en 4 días. El plan tiene los mismos 59 días, o sea que el techo también
    // dispararía. Los dos a la vez es exactamente el caso a desduplicar.
    const H = B({ gym: [conPlan('c1', 'Maicol', '2026-09-01',
      { periodizacion: 'lineal', ciclo_inicio: '2026-09-01' })] });
    ok(todos(H).some(x => x.key === 'fin_fase:c1'), 'el aviso de cambio de fase dispara');
    ok(!todos(H).some(x => x.key === 'plan_renovar:c1'),
      'y el del techo se calla: los dos piden lo mismo y un renglón alcanza');
  }
  {
    // Doce socios pasados del techo: no pueden entrar como doce renglones.
    const muchos = Array.from({ length: 12 }, (_, i) => conPlan('c' + i, 'Socio' + i, '2026-07-15'));
    const H = B({ gym: muchos });
    const individuales = todos(H).filter(x => /^plan_renovar:/.test(x.key));
    const resto = todos(H).find(x => x.key === 'plan_renovar_resto');
    ok(individuales.length === 5, 'sólo los 5 más atrasados van con nombre y botón');
    ok(!!resto, 'y el resto entra en un solo renglón');
    ok(resto && /7/.test(resto.titulo), 'que dice cuántos son los otros, sin esconder la cola');
    ok(resto && resto.lista.length === 7, 'y trae la lista completa detrás de "ver quiénes"');
  }
  {
    // El techo se cambia sin tocar código.
    const H = B({ gym: [conPlan('c1', 'Maicol', '2026-09-20')], config: { renov_plan_semanas: 5 } });
    ok(renov(H).length > 0, 'con el techo en 5 semanas, un plan de 5 semanas ya está pasado');
    const H2 = B({ gym: [conPlan('c1', 'Maicol', '2026-09-20')], config: { renov_plan_semanas: 20 } });
    ok(renov(H2).length === 0, 'y con el techo en 20 no avisa: el número manda desde la configuración');
  }
  {
    const H = B({ gym: [conPlan('c1', 'Maicol', '2026-07-15', { activo: false })] });
    ok(renov(H).length === 0, 'un socio dado de baja no aparece para renovar');
  }
}

{
  const H = construirHoy({ hoy: HOY });
  ok(H.todoAlDia === true, 'sin ningún dato la bandeja dice que no hay nada, no se cae');
  ok(resumenRiel(H) !== '', 'y el resumen se puede generar igual');
  ok(resumenRiel(null) === '', 'un resumen sin bandeja devuelve vacío en lugar de explotar');
}

// ─────────────────────────────────────────────────────────────────────────
// EVALUADO Y SIN PLAN: QUE SE LEA LA COLA SIN QUE TAPE LA BANDEJA
//
// Medido el 28/12: siguen siendo 27 socios, los mismos 75 días después del
// 14/10, y NINGUNO tuvo nunca un plan. Como cada uno entraba con su renglón
// crítico, y los críticos se muestran todos, ocupaban los 24 primeros lugares:
// el aviso de techo de plan caía en el puesto 25.
//
// Lo que esta parte cuida:
// 1. QUE LOS MÁS VIEJOS SIGAN CON NOMBRE Y BOTÓN. Son los que más plata tienen
//    en riesgo: de los que quedaron sin plan, el 40% se dio de baja.
// 2. QUE EL TOTAL NO SE ESCONDA. El renglón agrupado sigue siendo crítico y
//    dice cuántos son, y cuántos tienen test de fuerza y cuántos no.
// 3. QUE UNA FECHA EN EL FUTURO NO SAQUE A NADIE DE LA COLA. Elmer Lemos tenía
//    la evaluación fechada en 2027 por un error de tipeo y había desaparecido
//    de la bandeja entera.
console.log('\nY. Evaluado y sin plan');
{
  const sinPlan = (id, nombre, fecha, extra = {}) =>
    cli(id, nombre, { screening_fecha: fecha, planes_activos: 0, ...extra });
  const todos = (H) => [...H.visibles, ...H.ocultos, ...H.proximos];

  {
    const H = B({ gym: [sinPlan('c1', 'Maicol', '2026-10-29')] });
    ok(!todos(H).some(x => String(x.key).startsWith('sin_plan')),
      'recién evaluado ayer no entra: hay margen razonable para armarlo');
  }
  {
    const H = B({ gym: [sinPlan('c1', 'Maicol', '2026-09-01')] });
    const it = todos(H).find(x => x.key === 'sin_plan:c1');
    ok(!!it && it.sev === 'critico', 'a los 59 días es crítico y va con nombre');
    ok(it?.accion?.tab === 'session', 'con el botón de armar el plan');
  }
  {
    // Doce sin plan: cinco con nombre y el resto en un renglón que igual se ve.
    const muchos = Array.from({ length: 12 }, (_, i) =>
      sinPlan('c' + i, 'Socio' + i, '2026-08-0' + ((i % 8) + 1),
        i < 4 ? { test_ultimo: '2026-09-15' } : {}));
    const H = B({ gym: muchos });
    const individuales = todos(H).filter(x => /^sin_plan:/.test(x.key));
    const resto = todos(H).find(x => x.key === 'sin_plan_resto');
    ok(individuales.length === 5, 'sólo los 5 más viejos van con nombre y botón');
    ok(!!resto, 'y el resto entra en un solo renglón');
    ok(resto?.sev === 'critico', 'que sigue siendo crítico: se agrupa para leer, no para bajarle la gravedad');
    ok(H.visibles.some(x => x.key === 'sin_plan_resto'), 'y por eso se ve, no queda detrás de "ver todo"');
    ok(resto && /7/.test(resto.titulo), 'dice cuántos son los otros');
    ok(resto && /con test de fuerza/.test(resto.detalle), 'y cuántos tienen test y cuántos no');
    ok(resto && resto.lista.length === 7, 'con la lista completa detrás');
    ok(resto && resto.lista.every(x => /con test|SIN test/.test(x.nombre)),
      'y cada uno dice si tiene test, que es lo que decide si el plan sale con ancla o con estimación');
  }
  {
    // La bandeja tiene que poder leerse: con 12 sin plan, otros avisos entran.
    const muchos = Array.from({ length: 12 }, (_, i) => sinPlan('c' + i, 'Socio' + i, '2026-08-01'));
    const H = B({ gym: muchos });
    const crit = H.visibles.filter(x => x.sev === 'critico');
    ok(crit.length <= 6, `los críticos de esta regla no pasan de 6 renglones (son ${crit.length})`);
  }
  {
    // Fecha en el futuro: el socio no puede desaparecer.
    const H = B({ gym: [sinPlan('c1', 'Maicol', '2027-11-24')] });
    const it = todos(H).find(x => x.key === 'eval_futura:c1');
    ok(!!it, 'una evaluación fechada en el futuro aparece como error de fecha');
    ok(/futuro/.test(it?.titulo || ''), 'y dice qué pasa, no lo esconde');
    ok(!todos(H).some(x => x.key === 'sin_plan:c1'),
      'y no se cuenta como pendiente de plan hasta que la fecha esté bien');
  }
}

console.log(fallos === 0 ? '\n✅ hoy.js: todo pasa\n' : `\n❌ hoy.js: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

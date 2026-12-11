// qa/protocolos.mjs — EL PROGRAMA POR REGIÓN Y TEJIDO
//
// Manu eligió que el protocolo mande el ESQUELETO —fases, duraciones,
// criterios y bloques— y que el razonador elija el contenido adentro,
// justificando cualquier desvío.
//
// Lo que se controla acá es, sobre todo, UNA COSA:
//   LOS ENSAYOS PRUEBAN PROGRAMAS TOTALES, NO DURACIONES DE FASE.
// Un sistema que avanza de fase por calendario le da el alta a un tendón que
// no está listo. Por eso las semanas de fase tienen que estar etiquetadas
// como criterio clínico, y el pase tiene que decidirse por criterios medidos.
import {
  PROTOCOLOS, protocoloPara, protocoloPorId, esqueletoDe, desviosDelProtocolo,
} from '../src/protocolos.js';
import { FUENTES, etiquetar } from '../src/evidencia.js';
import { ESTRATEGIA } from '../src/fases.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

console.log('\n1. Los protocolos están y son coherentes');
{
  console.log(`     (${PROTOCOLOS.length} protocolos cargados)`);
  ok(PROTOCOLOS.length >= 14, `hay al menos 14 protocolos (hay ${PROTOCOLOS.length})`);
  ok(new Set(PROTOCOLOS.map(p => p.id)).size === PROTOCOLOS.length, 'sin ids repetidos');

  for (const p of PROTOCOLOS) {
    ok(p.regiones.length > 0 && p.re instanceof RegExp, `${p.id}: declara región y qué tejido reconoce`);
    ok(p.fases.length >= 2, `  con al menos 2 fases`);
    ok(p.fases.every(f => ESTRATEGIA[f.fase]), `  y todas las fases son clínicas, no comerciales`);
    ok(p.fases.every(f => (f.criterios || []).length > 0),
      `  cada fase con criterios de pase: una fase sin criterios se cierra por calendario`);
    ok(!!p.ojo && p.ojo.length > 40, `  y con su advertencia clínica`);
    ok(!!p.primeraLinea, `  y qué dice la evidencia que es primera línea`);
    // Toda fuente nombrada tiene que existir: una cita que nadie puede
    // seguir es un número sin fuente con mejor disfraz.
    const fuentes = [p.duracionTotal.evidencia, ...p.fases.flatMap(f => [f.evidenciaSemanas, ...f.criterios.map(c => c.evidencia)])];
    const inexistentes = fuentes.filter(f => f && f !== 'CC' && f !== 'CONS' && !FUENTES[f]);
    ok(inexistentes.length === 0, `  y todas sus fuentes están cargadas (faltan: ${inexistentes.join(', ') || 'ninguna'})`);
  }
}

console.log('\n2. LAS SEMANAS DE FASE SON CRITERIO CLÍNICO, SIEMPRE');
{
  // Es el hallazgo que ordena todo el archivo: los ensayos prueban programas
  // totales de 8-12 semanas, no cuánto dura cada fase.
  const conEvidenciaFalsa = PROTOCOLOS.flatMap(p =>
    p.fases.filter(f => f.evidenciaSemanas !== 'CC').map(f => `${p.id}/${f.fase}`));
  ok(conEvidenciaFalsa.length === 0,
    `NINGUNA duración de fase se presenta como respaldada (${conEvidenciaFalsa.join(', ') || 'ninguna lo hace'})`);

  const e = esqueletoDe(PROTOCOLOS[0]);
  ok(e.fases.every(f => f.semanasEvidencia.nivel.k === 'CC'),
    'y el esqueleto las etiqueta como criterio del centro');
  ok(/NO se cierra porque pasaron las semanas/.test(e.comoSeUsa),
    'EL ESQUELETO DICE EXPLÍCITAMENTE que la fase se cierra por criterios, no por calendario');
  ok(/orientación para presupuestar/.test(e.comoSeUsa),
    'y para qué sirven entonces las semanas: presupuestar sesiones');
}

console.log('\n3. La duración total sí puede tener respaldo');
{
  const conFuente = PROTOCOLOS.filter(p => p.duracionTotal.evidencia !== 'CC');
  console.log(`     (${conFuente.length} de ${PROTOCOLOS.length} duraciones totales con fuente publicada)`);
  ok(conFuente.length >= 10, `al menos 10 duraciones totales se apoyan en una fuente (hay ${conFuente.length})`);
  // Y las que no la tienen lo dicen: lumbalgia y radiculopatía, donde la
  // investigación encontró que no hay fases ni duraciones con respaldo.
  const sinFuente = PROTOCOLOS.filter(p => p.duracionTotal.evidencia === 'CC').map(p => p.id);
  ok(sinFuente.includes('lumbar_inespecifica'),
    'y la lumbalgia inespecífica se declara SIN respaldo de duración, que es lo que encontró la evidencia');
  const lumbar = PROTOCOLOS.find(p => p.id === 'lumbar_inespecifica');
  ok(/convenciones para clasificar, NO criterios de progresión/i.test(lumbar.ojo),
    '  y avisa que "aguda, subaguda, crónica" son convenciones de clasificación, no criterios de pase');
}

console.log('\n4. Encontrar el protocolo de un caso');
{
  const casos = [
    ['hombro', 'Tendinopatía del supraespinoso', 'hombro_manguito'],
    ['hombro', 'Capsulitis adhesiva', 'hombro_capsulitis'],
    ['codo', 'Epicondilitis lateral', 'codo_epicondilalgia'],
    ['rodilla', 'Reconstrucción de LCA con injerto', 'rodilla_lca'],
    ['rodilla', 'Tendinopatía rotuliana', 'rodilla_rotuliana'],
    ['rodilla', 'Artrosis de rodilla', 'rodilla_artrosis'],
    ['tobillo', 'Esguince de ligamento peroneoastragalino', 'tobillo_esguince'],
    ['tobillo', 'Tendinopatía del Aquiles', 'tobillo_aquiles'],
    ['tobillo', 'Fascitis plantar', 'tobillo_fascia'],
    ['cadera', 'Tendinopatía glútea', 'cadera_glutea'],
    ['lumbar', 'Lumbalgia mecánica inespecífica', 'lumbar_inespecifica'],
    ['lumbar', 'Radiculopatía L5 por hernia', 'lumbar_radiculopatia'],
    ['cervical', 'Cervicalgia mecánica', 'cervical_mecanica'],
  ];
  for (const [reg, tej, esperado] of casos) {
    const r = protocoloPara(reg, tej);
    ok(r.protocolo?.id === esperado,
      `${reg} + "${tej}" → ${r.protocolo?.id || 'ninguno'}`);
  }

  // EL ORDEN IMPORTA: en rodilla, "reconstrucción de LCA" no puede caer en
  // artrosis ni en tendinopatía. Aplicar el protocolo equivocado es peor que
  // no tener ninguno.
  ok(protocoloPara('rodilla', 'Post-quirúrgico de LCA').protocolo?.id === 'rodilla_lca',
    'un post-quirúrgico de rodilla NO cae en el protocolo de tendinopatía');
  ok(protocoloPara('lumbar', 'Ciática por hernia discal').protocolo?.id === 'lumbar_radiculopatia',
    'y una ciática NO cae en el de lumbalgia inespecífica: el programa es otro');
}

console.log('\n5. Cuando no hay protocolo, se dice por qué');
{
  const sinTejido = protocoloPara('hombro', '');
  ok(!sinTejido.protocolo && /tipo de tejido/i.test(sinTejido.motivo),
    'sin tejido cargado NO se elige protocolo, y se explica por qué hace falta');
  ok(/no es el de un esguince ni el de un post-quirúrgico/i.test(sinTejido.motivo),
    '  con la razón concreta: el programa depende del tejido');

  const raro = protocoloPara('hombro', 'algo que nadie escribió nunca');
  ok(!raro.protocolo && raro.candidatos?.length > 0,
    'un tejido que ningún protocolo reconoce ofrece los de esa región para elegir a mano');
  ok(/dejá que el razonador arme el plan sin protocolo/i.test(raro.motivo),
    '  y deja la salida de armar el plan sin protocolo, en lugar de bloquear');

  // Se busca sola la región que todavía no tiene protocolo, en lugar de
  // nombrar una: si mañana se cargan los de escápula, esta prueba no se queda
  // afirmando algo que dejó de ser cierto —que fue lo que pasó con la muñeca
  // cuando se cargaron sus tres protocolos el 11/12.
  const REGIONES = ['cervical', 'hombro', 'esc', 'codo', 'muneca', 'columna', 'lumbar', 'cadera', 'rodilla', 'tobillo'];
  const descubiertas = REGIONES.filter(r => !PROTOCOLOS.some(p => p.regiones.includes(r)));
  if (descubiertas.length) {
    const sinRegion = protocoloPara(descubiertas[0], 'cualquier tejido');
    ok(!sinRegion.protocolo && /Todavía no hay protocolos/i.test(sinRegion.motivo),
      `una región sin protocolos lo dice, y aclara que el plan se arma igual (falta: ${descubiertas.join(', ')})`);
  } else {
    ok(true, 'todas las regiones tienen al menos un protocolo cargado');
  }

  // NUNCA un protocolo "parecido".
  ok(protocoloPara('hombro', 'Fractura de húmero').protocolo === null,
    'Y NUNCA DEVUELVE UNO PARECIDO: aplicar el de tendinopatía a una fractura sería peor que no tener ninguno');
}

console.log('\n6. El esqueleto que el protocolo impone');
{
  const p = protocoloPorId('rodilla_lca');
  const e = esqueletoDe(p);
  ok(e.coherente, `las fases de ${p.id} suman su duración total (${e.sumaFases} de ${e.duracionTotal})`);
  for (const pr of PROTOCOLOS) {
    const es = esqueletoDe(pr);
    ok(es.coherente, `${pr.id}: las fases suman la duración total (${es.sumaFases}/${es.duracionTotal})`);
  }
  ok(e.duracionEvidencia.fuente && /Grindem/.test(e.duracionEvidencia.fuente.cita),
    'y la duración total del LCA nombra la cohorte que la respalda');
  ok(e.fases.every(f => f.criterios.every(c => c.evidenciaEtiqueta)),
    'cada criterio de pase llega etiquetado');

  // El caso donde la evidencia es más fuerte, y su advertencia.
  const rtd = e.fases.find(f => f.fase === 'retorno_funcion');
  ok(rtd.criterios.some(c => c.evidencia === 'grindem_2016'),
    'el retorno al deporte post-LCA se apoya en la cohorte, no en criterio del centro');
  ok(/SOBRESTIMA/i.test(p.ojo), 'Y AVISA que el índice de simetría sobrestima la función');
  ok(/9 meses/.test(p.ojo), 'y que el plazo manda tanto como la batería');
}

console.log('\n7. Apartarse del protocolo: se expone, no se bloquea');
{
  const e = esqueletoDe(protocoloPorId('hombro_manguito'));

  // Una propuesta que respeta el esqueleto.
  const igual = { fases: e.fases.map(f => ({ fase: f.fase, semanas: f.semanas, criterios: f.criterios })) };
  ok(!desviosDelProtocolo(e, igual).hay, 'una propuesta que respeta el protocolo no genera desvíos');

  // Una que cambia una duración sin explicar.
  const cambia = { fases: e.fases.map((f, i) => ({ fase: f.fase, semanas: i === 0 ? f.semanas + 5 : f.semanas, criterios: f.criterios })) };
  const d1 = desviosDelProtocolo(e, cambia);
  ok(d1.hay && d1.sinJustificar === 1, 'cambiar una duración sin justificar queda marcado como desvío sin justificar');
  ok(/el protocolo prevé/.test(d1.desvios[0].que), '  diciendo qué preveía el protocolo y qué propone');

  // La misma, justificada.
  const justificada = { fases: e.fases.map((f, i) => ({ fase: f.fase, semanas: i === 0 ? f.semanas + 5 : f.semanas,
    criterios: f.criterios, porque_cambia_la_duracion: 'Paciente con diabetes y tendón muy reactivo: la fase de protección necesita más tiempo.' })) };
  const d2 = desviosDelProtocolo(e, justificada);
  ok(d2.hay && d2.sinJustificar === 0,
    'LA MISMA, JUSTIFICADA, SIGUE SIENDO UN DESVÍO PERO QUEDA JUSTIFICADO: el protocolo se discute, no es una jaula');
  ok(d2.desvios[0].porQue?.includes('diabetes'), '  y la justificación queda registrada');

  // Saltearse una fase entera.
  const salteada = { fases: e.fases.slice(1).map(f => ({ fase: f.fase, semanas: f.semanas, criterios: f.criterios })) };
  const d3 = desviosDelProtocolo(e, salteada);
  ok(d3.desvios.some(x => x.tipo === 'fase_ausente'), 'saltearse una fase entera se detecta');

  // Quitar criterios de pase: es el desvío más peligroso, porque deja la
  // fase cerrándose por calendario.
  const sinCrit = { fases: e.fases.map(f => ({ fase: f.fase, semanas: f.semanas, criterios: [] })) };
  const d4 = desviosDelProtocolo(e, sinCrit);
  ok(d4.desvios.filter(x => x.tipo === 'criterios').length === e.fases.length,
    'QUITAR LOS CRITERIOS DE PASE SE DETECTA EN TODAS LAS FASES: sin criterios, la fase se cierra por calendario');
}

console.log('\n8. Una fase comercial no entra');
{
  // El bug de noviembre: una fase de negocio donde iba una clínica.
  for (const p of PROTOCOLOS) {
    ok(p.fases.every(f => !['restaura', 'activa', 'potencia', 'rinde'].includes(f.fase)),
      `${p.id}: ninguna fase comercial`);
  }
  let tiro = false;
  try { esqueletoDe({ ...PROTOCOLOS[0], fases: [{ fase: 'restaura', semanas: 4, objetivo: 'x', criterios: [] }] }); }
  catch { tiro = true; }
  ok(tiro, 'y el esqueleto revienta si alguien carga una fase comercial, en lugar de aceptarla');
}

console.log('\n9. Ningún mensaje sale roto');
{
  // "[object Object]" apareció CUATRO veces esta semana, en cuatro lugares
  // distintos. Es lo que pasa cuando se interpola un objeto donde va un
  // texto. Acá se barren TODOS los mensajes que el protocolo puede producir.
  const textos = [];
  for (const p of PROTOCOLOS) {
    const e = esqueletoDe(p);
    textos.push(e.nombre, e.comoSeUsa, e.primeraLinea, e.ojo);
    e.fases.forEach(f => { textos.push(f.label, f.objetivo); f.criterios.forEach(c => textos.push(c.que)); });
    // Y los mensajes de desvío, que son los que se rompieron.
    const d = desviosDelProtocolo(e, { fases: [
      { fase: e.fases[0].fase, semanas: e.fases[0].semanas + 9, criterios: [] },
      { fase: 'retorno_funcion', semanas: 2, criterios: [] },
    ] });
    d.desvios.forEach(x => textos.push(x.que));
  }
  const rotos = textos.filter(t => /\[object Object\]|undefined|NaN/.test(String(t)));
  ok(rotos.length === 0,
    `NINGUNO de los ${textos.length} mensajes sale con "[object Object]", "undefined" ni "NaN" (rotos: ${rotos.length})`);
  ok(textos.every(t => t && String(t).trim().length > 0), 'y ninguno sale vacío');
  // El caso concreto que se rompió: el nombre de la fase en el desvío.
  const e0 = esqueletoDe(PROTOCOLOS[0]);
  const d0 = desviosDelProtocolo(e0, { fases: [{ fase: e0.fases[0].fase, semanas: e0.fases[0].semanas + 9, criterios: e0.fases[0].criterios }] });
  ok(/Protección|Carga|Retorno/.test(d0.desvios[0].que),
    'EL DESVÍO NOMBRA LA FASE EN CASTELLANO, no el objeto de la fase');
}

console.log(fallos === 0 ? '\n✅ protocolos: todo pasa\n' : `\n❌ protocolos: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

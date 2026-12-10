// qa/evaluacion.mjs — LA EVALUACIÓN POR REGIÓN
//
// ═══════════════════════════════════════════════════════════════════════════
// LO QUE MANU PIDIÓ EL 08/12/2026
// "La evaluación debe ser más concreta y específica sobre la o las regiones
// seleccionadas a evaluar."
//
// Y la decisión que tomó esa misma noche, mirando el plan de Natalia: un
// TEJIDO POR REGIÓN, no uno por plan. Las cuatro regiones de Natalia eran
// reales; el tejido se repitió porque había un solo campo donde escribirlo.
//
// EL CONTROL QUE MÁS IMPORTA, EN EL PUNTO 3:
// que dos regiones del MISMO paciente puedan terminar en estrategias
// distintas. Si eso no pasa, el tejido por región no sirvió de nada y
// seguimos teniendo una sola fase disfrazada.
//
// EL SEGUNDO, EN EL PUNTO 5: que un rango de lesión que cae justo en el borde
// de dos fases se marque como ambiguo en vez de resolverse solo. Es la misma
// regla de siempre: lo que no alcanza para afirmar algo se dice, no se
// completa.
import { mideParaEstasRegiones, MEDICIONES_POR_REGION } from '../src/fisioMedidas.js';
import {
  ESTADO, estadoDeDato, BLOQUE_GENERAL, bloqueDeRegion, regionesDe,
  resolverRegion, resolverTodasLasRegiones, listaParaRazonar,
  RANGOS_LESION, rangoLabel,
} from '../src/evaluacion.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

// ─── EL CASO REAL DE NATALIA ───────────────────────────────────────────────
// Cuatro regiones, cada una con su tejido y su tiempo de evolución. Es el
// caso del documento clínico que trajo Manu: mujer de 60, tendinopatía
// calcificada de supraespinoso con componente neural cervicobraquial y
// sobrecarga distal por cocina y costura.
const NATALIA = {
  region: 'hombro',
  regiones: ['hombro', 'cervical', 'codo', 'muneca'],
  motivo: 'Dolor de hombro derecho que no la deja dormir, con hormigueo hasta la mano.',
  objetivo: 'Volver a coser y cocinar sin dolor.',
  ocupacion: 'Cocina y costura, 8 h por día',
  eva_reposo: '4', eva_nocturno: '7', eva_movimiento: '7',
  tejidos: {
    hombro:   'Tendinopatía calcificada del supraespinoso',
    cervical: 'Radiculopatía cervical C6',
    codo:     'Sobrecarga de extensores, epicondilalgia',
    muneca:   'Sobrecarga de flexores por gesto repetitivo',
  },
  rangosLesion: {
    hombro:   'mas_3_meses',
    cervical: '1_a_3_meses',
    codo:     '1_a_6_semanas',
    muneca:   'menos_1_semana',
  },
};

console.log('\n1. Un bloque general, y uno por cada región elegida');
{
  ok(regionesDe(NATALIA).length === 4, 'las cuatro regiones de Natalia se reconocen');
  ok(regionesDe({ region: 'hombro' }).length === 1, 'con una sola región, una sola');
  ok(regionesDe({}).length === 0, 'sin regiones, ninguna — no inventa "lumbar" por defecto');
  ok(regionesDe({ regiones: ['hombro', 'hombro', 'codo'] }).length === 2, 'no repite una región elegida dos veces');

  const b = bloqueDeRegion('hombro');
  ok(b.rom.length > 0, `el bloque de hombro trae sus ${b.rom.length} movimientos con su norma`);
  ok(b.tests.length > 0, `y sus ${b.tests.length} pruebas especiales`);
  ok(b.campos.some(c => c.k === 'tejido'), 'y pide el tejido DE ESA región');
  ok(b.campos.some(c => c.k === 'rangoLesion'), 'y hace cuánto empezó EN ESA región');

  // "Flexión" existe en hombro y en rodilla, y está bien que exista en las
  // dos: es el mismo nombre para movimientos distintos. Lo que tiene que
  // pasar es que las LISTAS no sean la misma, y que lo propio de cada región
  // aparezca solo en la suya.
  const rodilla = bloqueDeRegion('rodilla');
  const movHombro = b.rom.map(r => r.mov);
  const movRodilla = rodilla.rom.map(r => r.mov);
  ok(movHombro.join() !== movRodilla.join(), 'hombro y rodilla piden movimientos distintos');
  ok(movHombro.some(m => /abduc/i.test(m)) && !movRodilla.some(m => /abduc/i.test(m)),
    'la abducción se pide en hombro y no en rodilla');
  ok(b.tests.join() !== rodilla.tests.join(), 'y pruebas especiales distintas');
  ok(bloqueDeRegion('hombro').tests.length !== bloqueDeRegion('lumbar').tests.length
     || bloqueDeRegion('hombro').tests.join() !== bloqueDeRegion('lumbar').tests.join(),
    'eligiendo hombro no aparece una sola prueba de lumbar');

  ok(BLOQUE_GENERAL.some(c => c.k === 'eva_nocturno'), 'el dolor nocturno entró al bloque general');
  ok(BLOQUE_GENERAL.some(c => c.k === 'ocupacion'), 'y la ocupación, que cambia la hipótesis y no solo el plan');
  ok(!BLOQUE_GENERAL.some(c => c.k === 'tejido'),
    'el tejido NO está en el bloque general: ahí estaba el error de Natalia');
}

console.log('\n2. Los tres estados — un campo vacío es PENDIENTE, no es normal');
{
  ok(Object.keys(ESTADO).length === 3, 'hay tres estados y no dos');
  ok(estadoDeDato('120') === 'medido', 'un valor cargado está medido');
  ok(estadoDeDato(0) === 'medido', 'un CERO está medido: EVA 0 es un hallazgo, no un campo vacío');
  ok(estadoDeDato('') === 'pendiente', 'un texto vacío está pendiente');
  ok(estadoDeDato(null) === 'pendiente', 'null está pendiente');
  ok(estadoDeDato(undefined) === 'pendiente', 'sin cargar está pendiente');
  ok(estadoDeDato({}) === 'pendiente', 'un objeto sin nada adentro está pendiente');
  ok(estadoDeDato({ calor: false }) === 'medido', 'pero un false explícito está MEDIDO: alguien lo miró y no estaba');
  ok(estadoDeDato([]) === 'pendiente', 'una lista vacía está pendiente');
  ok(estadoDeDato('120', false) === 'no_aplica', 'y lo que no corresponde a la región es "no aplica", distinto de pendiente');
}

console.log('\n3. LO QUE MÁS IMPORTA — dos regiones del mismo paciente, estrategias distintas');
{
  const r = resolverTodasLasRegiones(NATALIA);
  ok(r.length === 4, 'se resuelven las cuatro regiones');

  const porRegion = Object.fromEntries(r.map(x => [x.region, x]));
  console.log('      ' + r.map(x => `${x.label}: ${x.faseTejidoLabel} → ${x.estrategiaLabel}`).join('  ·  '));

  ok(porRegion.muneca.faseTejido === 'aguda', 'muñeca, menos de 1 semana → aguda');
  ok(porRegion.muneca.estrategia === 'proteccion', 'y por lo tanto protección');
  ok(porRegion.hombro.faseTejido === 'cronica', 'hombro, más de 3 meses con tendinopatía → crónica');
  ok(porRegion.hombro.estrategia === 'retorno_funcion', 'y por lo tanto retorno a la función');

  const estrategias = new Set(r.map(x => x.estrategia));
  ok(estrategias.size > 1,
    `LA PRUEBA: el mismo paciente quedó en ${estrategias.size} estrategias distintas a la vez. Antes había una sola para todo el plan`);

  // Y el plazo del tejido se aplica POR REGIÓN, no uno para todos.
  ok(porRegion.hombro.plazo?.semanas[0] === 12, 'el hombro usa el plazo tendinoso (12 semanas)');
  ok(porRegion.cervical.plazo?.semanas[0] === 8, 'el cervical usa el plazo del tejido nervioso (8 semanas)');
  ok(porRegion.hombro.plazo.semanas[0] !== porRegion.cervical.plazo.semanas[0],
    'dos regiones del mismo paciente con plazos biológicos distintos, que es la realidad');
}

console.log('\n4. Sin tejido o sin rango no se propone nada, y se dice qué falta');
{
  const vacia = resolverRegion({ regiones: ['rodilla'] }, 'rodilla');
  ok(vacia.estrategia === null, 'sin tejido ni rango no hay estrategia');
  ok(vacia.faltan.length === 2, 'y faltan las dos cosas');
  ok(/tejido/.test(vacia.aviso) && /cuánto/.test(vacia.aviso), 'el aviso nombra las dos: ' + vacia.aviso);

  const sinRango = resolverRegion({ regiones: ['rodilla'], tejidos: { rodilla: 'Lesión meniscal' } }, 'rodilla');
  ok(sinRango.estrategia === null, 'con tejido pero sin rango tampoco se propone');
  ok(sinRango.plazo !== null, 'aunque el plazo del tejido ya se reconoce');

  const noSe = resolverRegion({
    regiones: ['rodilla'], tejidos: { rodilla: 'Lesión meniscal' }, rangosLesion: { rodilla: 'no_se' },
  }, 'rodilla');
  ok(noSe.faseTejido === null, '"no sé" es una respuesta válida y deja la fase sin determinar');
  ok(!/error|inválid/i.test(noSe.aviso || ''), 'y no se trata como un error del clínico');
}

console.log('\n5. Un rango que cae en el borde se marca ambiguo, no se resuelve solo');
{
  // Ligamento: piso 6 semanas. El rango "1 a 6 semanas" entra justo.
  const justo = resolverRegion({
    regiones: ['tobillo'], tejidos: { tobillo: 'Esguince de ligamento lateral externo' },
    rangosLesion: { tobillo: '1_a_6_semanas' },
  }, 'tobillo');
  ok(justo.faseTejido === 'subaguda' && !justo.faseAmbigua,
    'un rango que entra entero en una fase no es ambiguo');

  // Músculo: piso 3 semanas. El rango "1 a 6 semanas" lo pisa.
  const borde = resolverRegion({
    regiones: ['cadera'], tejidos: { cadera: 'Desgarro muscular del recto anterior' },
    rangosLesion: { cadera: '1_a_6_semanas' },
  }, 'cadera');
  ok(borde.faseAmbigua === true, 'un rango que pisa el borde de dos fases SE MARCA como ambiguo');
  ok(/podría ser/i.test(borde.aviso || ''), 'y el aviso ofrece las dos opciones: ' + borde.aviso);
  ok(/confirmalo vos/i.test(borde.aviso || ''), 'y deja la decisión en el clínico, no la toma solo');
  ok(borde.faseTejido !== null, 'pero igual propone la más conservadora, para no dejar la pantalla vacía');
}

console.log('\n6. El clínico puede desacoplar la estrategia por región, con motivo');
{
  // El caso que justifica conservar los dos ejes: tendón crónico irritado.
  const sinMotivo = resolverRegion({
    ...NATALIA, estrategias: { hombro: 'proteccion' },
  }, 'hombro');
  ok(sinMotivo.estrategia === 'proteccion', 'la elección del clínico manda sobre la propuesta');
  ok(sinMotivo.desacoplada === true, 'y queda marcada como desacople');
  ok(sinMotivo.faltaMotivo === true, 'sin motivo escrito lo reclama');

  const conMotivo = resolverRegion({
    ...NATALIA,
    estrategias: { hombro: 'proteccion' },
    motivosDesacople: { hombro: 'Tendón crónico pero irritado: dolor nocturno 7/10.' },
  }, 'hombro');
  ok(!conMotivo.faltaMotivo && !conMotivo.aviso, 'con motivo escrito deja de reclamar');
  ok(conMotivo.motivoDesacople.includes('nocturno'), 'y el motivo viaja entero al razonador y al informe');

  // Desacoplar una región no toca a las otras.
  const resto = resolverRegion({ ...NATALIA, estrategias: { hombro: 'proteccion' } }, 'muneca');
  ok(resto.desacoplada === false, 'desacoplar el hombro no desacopla la muñeca');
}

console.log('\n7. Cuándo puede empezar la etapa 2');
{
  const ok1 = listaParaRazonar(NATALIA);
  ok(ok1.lista === true, 'la evaluación de Natalia está lista para razonar');

  const sinRegiones = listaParaRazonar({ motivo: 'Dolor' });
  ok(!sinRegiones.lista && /región/.test(sinRegiones.faltan[0]), 'sin regiones no se puede razonar');

  // CAMBIÓ EL 10/12. Antes la falta de tejido BLOQUEABA el análisis, y era un
  // error de diseño: el razonador sirve justamente cuando el clínico todavía
  // no tiene la hipótesis. Pedirle que la escriba para dejarlo pensar es
  // pedirle la respuesta para darle la pregunta.
  const sinTejido = listaParaRazonar({ regiones: ['hombro', 'codo'], motivo: 'Dolor', tejidos: { hombro: 'Tendinopatía' } });
  ok(sinTejido.lista === true, 'sin hipótesis en una región, el análisis IGUAL puede correr');
  ok(sinTejido.avisos.some(a => /Codo/i.test(a)), 'pero avisa en cuál falta: ' + sinTejido.avisos.join(' · '));
  ok(sinTejido.avisos.some(a => /proponer|propone/i.test(a)),
    'diciendo que la IA la va a proponer, que es su trabajo');

  // Lo que SÍ sigue bloqueando: un desacople de estrategia sin motivo escrito.
  const desacopleMudo = listaParaRazonar({
    regiones: ['hombro'], motivo: 'Dolor',
    tejidos: { hombro: 'Tendinopatía' }, rangosLesion: { hombro: 'mas_3_meses' },
    estrategias: { hombro: 'proteccion' },
  });
  ok(desacopleMudo.lista === false, 'un desacople de estrategia SIN motivo escrito sí bloquea');
  ok(desacopleMudo.faltan.some(f => /desacople/.test(f)),
    'porque es una decisión clínica que tiene que quedar fundamentada: ' + desacopleMudo.faltan.join(' · '));

  const sinMotivoConsulta = listaParaRazonar({ regiones: ['hombro'], tejidos: { hombro: 'Tendinopatía' } });
  ok(!sinMotivoConsulta.lista && sinMotivoConsulta.faltan.some(f => /motivo de consulta/.test(f)),
    'y el motivo de consulta también es condición');

  // Que NO sea condición tener todo medido: para eso está el razonador.
  ok(listaParaRazonar({ regiones: ['hombro'], motivo: 'x', tejidos: { hombro: 'Tendinopatía' } }).lista === true,
    'pero no exige tener el ROM ni los tests: el razonador justamente sirve para decir qué falta');
}

console.log('\n8. Los rangos de lesión');
{
  ok(RANGOS_LESION.length === 5, 'cuatro rangos más "no sé"');
  ok(RANGOS_LESION.at(-1).k === 'no_se' && RANGOS_LESION.at(-1).semanas === null, '"no sé" no tiene semanas, y va último');
  ok(RANGOS_LESION.slice(0, 4).every(r => Array.isArray(r.semanas)), 'los otros cuatro traen su ventana en semanas');
  ok(rangoLabel('mas_3_meses') === 'Más de 3 meses', 'cada rango tiene su etiqueta para la pantalla');
  ok(rangoLabel('cualquiera') === '', 'y un valor que no existe no imprime "undefined"');
}


console.log('\n9. Cada medición se pide SOLO si sirve para esa región (10/12/2026)');
{
  // Manu: "La dinamometría de prensión está perfecta, pero ¿qué tiene que ver
  // en un caso de cadera? No tiene sentido y no sirve como criterio de avance.
  // Ocupa tiempo y no cambia nada en el caso."
  ok(mideParaEstasRegiones('dinamometria', ['hombro']) === true,
    'la dinamometría de prensión se pide en hombro');
  ok(mideParaEstasRegiones('dinamometria', ['muneca', 'codo']) === true, 'y en muñeca y codo');
  ok(mideParaEstasRegiones('dinamometria', ['cadera']) === false,
    'EL CASO DE MARIELA: en cadera NO se pide — no separa hipótesis ni puede ser criterio de avance ahí');
  ok(mideParaEstasRegiones('dinamometria', ['rodilla', 'tobillo', 'lumbar']) === false,
    'ni en rodilla, tobillo o columna lumbar');
  ok(mideParaEstasRegiones('dinamometria', ['cadera', 'hombro']) === true,
    'pero si entre las regiones evaluadas hay una de miembro superior, sí: alcanza con que sirva para una');

  ok(mideParaEstasRegiones('ybalance', ['rodilla']) === true, 'el Y-Balance sí va en rodilla');
  ok(mideParaEstasRegiones('ybalance', ['hombro']) === false, 'y no en hombro, por el mismo criterio al revés');

  ok(mideParaEstasRegiones('rom', ['cadera']) === true,
    'lo que no está en la tabla se sigue pidiendo siempre: la tabla es una excepción, no una lista blanca');
  ok(mideParaEstasRegiones('dinamometria', []) === false, 'sin regiones elegidas no se pide nada de más');

  ok(MEDICIONES_POR_REGION.dinamometria.porQueNoSirve,
    'y cada medición explica POR QUÉ no sirve, para que no parezca un capricho');
  ok(/todas las dosis/i.test(MEDICIONES_POR_REGION.dinamometria.siempreSi),
    'con la única excusa para pedirla igual: que cambie el plan entero, no la evaluación de una región');
}

console.log(fallos === 0 ? '\n✅ evaluación por región: todo pasa\n' : `\n❌ evaluación por región: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

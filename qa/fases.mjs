// qa/fases.mjs — EL VOCABULARIO ÚNICO DE FASES
//
// ═══════════════════════════════════════════════════════════════════════════
// LO QUE MANU REPORTÓ EL 08/12/2026
// "Está mal repartida, está como un parche sumado sobre otro."
// La causa medida: tres vocabularios de fase vivos y cinco traducciones entre
// ellos en nueve archivos. El síntoma clínico de eso era que al generador de
// protocolos le llegaba `restaura` —una categoría COMERCIAL— donde esperaba
// `proteccion`. `prot['restaura']` no existía, así que el catálogo de 10
// regiones × 3 fases NUNCA devolvió un ejercicio. Las sesiones salían genéricas
// y nadie veía un error.
//
// EL CONTROL QUE MÁS IMPORTA, Y ESTÁ EN EL PUNTO 2:
// que pasarle una fase de negocio a una función clínica EXPLOTE en el momento,
// en vez de devolver vacío en silencio durante meses. Un error que no avisa
// cuesta más que uno que rompe.
//
// EL SEGUNDO: que sin fecha de lesión NO se invente una fase. Un valor por
// defecto silencioso acá contamina el plan entero.
import {
  TEJIDO, ESTRATEGIA, NEGOCIO,
  esTejido, esEstrategia, esNegocio, exigirEstrategia,
  PLAZOS_TEJIDO, plazoDeTejido, faseTejido, PISO_SUBAGUDA_POR_DEFECTO,
  ESTRATEGIA_PROPUESTA, estrategiaPropuesta, resolverEstrategia,
  claveCatalogo, normalizarEstrategia, etiqueta, siguienteEstrategia,
  ORDEN_ESTRATEGIA, ORDEN_TEJIDO,
} from '../src/fases.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };
const explota = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };

// Fecha fija: estos controles no pueden cambiar de resultado según el día
// en que se corran.
const HOY = new Date('2026-12-08T12:00:00Z');
const haceSemanas = (n) => new Date(HOY.getTime() - n * 7 * 86400000).toISOString().slice(0, 10);

console.log('\n1. Los tres vocabularios existen y no se pisan');
{
  ok(Object.keys(TEJIDO).length === 3, 'el eje de tejido tiene 3 valores');
  ok(Object.keys(ESTRATEGIA).length === 3, 'el eje de estrategia tiene 3 valores');
  ok(Object.keys(NEGOCIO).length === 4, 'el eje de negocio tiene 4 valores');
  const cruce = Object.keys(TEJIDO).filter(k => esEstrategia(k) || esNegocio(k));
  ok(!cruce.length, `ninguna palabra pertenece a dos ejes a la vez (cruces: ${cruce.join(', ') || 'ninguno'})`);
  ok(Object.values(TEJIDO).every(v => v.label && v.descripcion),
    'cada fase de tejido dice qué es, para que la pantalla no lo escriba a mano');
  ok(Object.values(ESTRATEGIA).every(v => v.label && v.descripcion),
    'cada estrategia dice qué busca');
}

console.log('\n2. LA GUARDA — una fase de negocio en una función clínica explota, no devuelve vacío');
{
  const msg = explota(() => exigirEstrategia('restaura', 'el generador de protocolos'));
  ok(msg !== null, 'exigirEstrategia("restaura") lanza error en vez de seguir de largo');
  ok(/restaura/.test(msg || ''), 'el error dice cuál fue el valor que llegó');
  ok(/generador de protocolos/.test(msg || ''), 'y dice dónde llegó, para no tener que buscarlo');
  ok(/proteccion/.test(msg || ''), 'y enumera lo que esperaba');

  ok(explota(() => claveCatalogo('restaura')) !== null,
    'claveCatalogo("restaura") también explota: era exactamente el camino del error de noviembre');
  ok(explota(() => claveCatalogo('activa')) !== null, 'y con "activa" igual');

  const basura = explota(() => exigirEstrategia('cualquier_cosa', 'x'));
  ok(basura !== null && !/negocio/.test(basura), 'un valor inventado también se rechaza, con otro mensaje');

  ok(exigirEstrategia('proteccion') === 'proteccion', 'y una estrategia válida pasa sin ruido');
  ORDEN_ESTRATEGIA.forEach(e => ok(exigirEstrategia(e) === e, `  pasa "${e}"`));
}

console.log('\n3. Sin fecha de lesión NO se inventa una fase');
{
  const r = faseTejido({ tejido: 'tendinopatía supraespinoso', hoy: HOY });
  ok(r.fase === null, 'sin fecha de lesión la fase es null, no "subaguda" por defecto');
  ok(/falta la fecha/i.test(r.motivo), 'y dice por qué: ' + r.motivo);

  ok(faseTejido({ tejido: 'x', fechaLesion: 'no-es-fecha', hoy: HOY }).fase === null,
    'una fecha ilegible tampoco produce una fase inventada');
  const futuro = faseTejido({ tejido: 'x', fechaLesion: '2027-06-01', hoy: HOY });
  ok(futuro.fase === null && /futuro/i.test(futuro.motivo),
    'una fecha en el futuro se rechaza con su motivo, en vez de dar semanas negativas');
  ok(faseTejido({}).fase === null, 'sin nada, null');
}

console.log('\n4. El piso de subaguda lo pone el tejido, no un número fijo');
{
  // El punto de todo el archivo: a las 8 semanas un desgarro muscular está
  // remodelando y un tendón todavía está reparando. Un umbral único los
  // trataría igual.
  const tendon = faseTejido({ tejido: 'tendinopatía del supraespinoso', fechaLesion: haceSemanas(8), hoy: HOY });
  const musculo = faseTejido({ tejido: 'desgarro muscular isquiotibial', fechaLesion: haceSemanas(8), hoy: HOY });
  ok(tendon.fase === 'subaguda', `tendón a las 8 semanas → subaguda (dio ${tendon.fase})`);
  ok(musculo.fase === 'cronica', `músculo a las 8 semanas → crónica (dio ${musculo.fase})`);
  ok(tendon.fase !== musculo.fase,
    'el mismo tiempo da fases distintas según el tejido — que es exactamente lo que el umbral único borraba');
  ok(/12/.test(tendon.motivo), 'y el motivo cita el plazo del tejido: ' + tendon.motivo);

  ok(faseTejido({ tejido: 'tendinopatía', fechaLesion: haceSemanas(0.5), hoy: HOY }).fase === 'aguda',
    'la primera semana es aguda para cualquier tejido');
  ok(faseTejido({ tejido: 'tendinopatía', fechaLesion: haceSemanas(20), hoy: HOY }).fase === 'cronica',
    'un tendón a las 20 semanas sí es crónico');

  const sinTejido = faseTejido({ tejido: 'molestia inespecífica', fechaLesion: haceSemanas(4), hoy: HOY });
  ok(sinTejido.fase === 'subaguda', `sin tejido reconocido usa el piso general de ${PISO_SUBAGUDA_POR_DEFECTO} semanas`);
  ok(/piso general/i.test(sinTejido.motivo), 'y lo dice, para que no parezca una certeza: ' + sinTejido.motivo);

  const dicho = faseTejido({ tejido: 'tendinopatía crónica calcificada', fechaLesion: haceSemanas(2), hoy: HOY });
  ok(dicho.fase === 'cronica',
    'si el clínico escribió "crónica", le gana al calendario: el cuadro viene de antes de la fecha cargada');
}

console.log('\n5. Los plazos por tejido se movieron, no se copiaron');
{
  ok(PLAZOS_TEJIDO.length >= 9, `están los ${PLAZOS_TEJIDO.length} plazos de tejido`);
  ok(PLAZOS_TEJIDO.every(p => p.re instanceof RegExp && Array.isArray(p.semanas) && p.nota),
    'cada plazo trae su patrón, su rango de semanas y su nota clínica');
  ok(plazoDeTejido('tendinopatía calcificada del supraespinoso')?.semanas[0] === 12,
    'el caso que trajo Manu matchea el plazo tendinoso: piso 12 semanas');
  ok(plazoDeTejido('')  === null, 'sin texto, null');
  ok(plazoDeTejido('algo que no existe') === null, 'un tejido no reconocido devuelve null, no el primero de la lista');
}

console.log('\n6. El tejido PROPONE la estrategia, y el clínico la puede romper con motivo');
{
  ok(estrategiaPropuesta('aguda') === 'proteccion', 'aguda propone protección');
  ok(estrategiaPropuesta('subaguda') === 'carga_progresiva', 'subaguda propone carga progresiva');
  ok(estrategiaPropuesta('cronica') === 'retorno_funcion', 'crónica propone retorno a la función');
  ok(estrategiaPropuesta(null) === null, 'sin fase de tejido no hay propuesta');
  ok(Object.keys(ESTRATEGIA_PROPUESTA).length === 3, 'la tabla de propuesta cubre las tres y nada más');

  const libre = resolverEstrategia({ faseDeTejido: 'subaguda' });
  ok(libre.estrategia === 'carga_progresiva' && !libre.desacoplada,
    'sin elección del clínico rige la propuesta, sin marcarse como desacople');

  // El caso clínico que motivó conservar los dos ejes: tendón crónico que
  // está irritado y necesita protección.
  const desac = resolverEstrategia({ faseDeTejido: 'cronica', elegida: 'proteccion' });
  ok(desac.estrategia === 'proteccion', 'la elección del clínico manda sobre la propuesta');
  ok(desac.desacoplada === true, 'y queda marcada como desacople');
  ok(desac.faltaMotivo === true, 'sin motivo escrito, lo reclama');
  ok(/motivo/i.test(desac.aviso || ''), 'con un aviso que explica por qué hace falta');

  const conMotivo = resolverEstrategia({
    faseDeTejido: 'cronica', elegida: 'proteccion',
    motivo: 'Tendón crónico pero irritado: dolor nocturno 7/10 esta semana.',
  });
  ok(conMotivo.faltaMotivo === false && conMotivo.aviso === null, 'con motivo escrito, deja de reclamar');
  ok(conMotivo.motivo.includes('dolor nocturno'), 'y el motivo viaja entero, para el razonador y el informe');
  ok(conMotivo.desacoplada === true, 'pero sigue marcado como desacople: la decisión queda visible');

  const igual = resolverEstrategia({ faseDeTejido: 'aguda', elegida: 'proteccion' });
  ok(!igual.desacoplada && !igual.faltaMotivo,
    'elegir lo mismo que propone el tejido no es un desacople y no pide motivo');

  const sinFase = resolverEstrategia({});
  ok(sinFase.estrategia === null && /sin la fase de tejido/i.test(sinFase.aviso || ''),
    'sin fase de tejido no hay estrategia, y lo dice en vez de devolver protección');

  const forma = ['estrategia', 'propuesta', 'desacoplada', 'motivo', 'faltaMotivo', 'aviso'];
  const faltan = forma.filter(k => !(k in libre));
  ok(!faltan.length, `siempre devuelve la misma forma (faltan: ${faltan.join(', ') || 'ninguno'})`);

  ok(explota(() => resolverEstrategia({ faseDeTejido: 'aguda', elegida: 'restaura' })) !== null,
    'y si le pasan una fase de negocio como elección, explota');
}

console.log('\n7. El alias del catálogo vive en un solo lugar');
{
  ok(claveCatalogo('proteccion') === 'aguda', 'protección lee el bloque "aguda" del catálogo');
  ok(claveCatalogo('carga_progresiva') === 'subaguda', 'carga progresiva lee "subaguda"');
  ok(claveCatalogo('retorno_funcion') === 'cronica', 'retorno a la función lee "cronica"');
  const salidas = ORDEN_ESTRATEGIA.map(claveCatalogo);
  ok(new Set(salidas).size === 3, 'las tres estrategias leen bloques distintos: ninguna queda sin catálogo');
  ok(salidas.every(s => esTejido(s)), 'y las claves son las que el catálogo tiene guardadas');
}

console.log('\n7b. En pantalla la guarda avisa, no tumba la app');
{
  // El 27/11 un error lanzado durante el dibujado dejó la app en blanco en
  // producción. Un dato viejo mal guardado no puede volver a hacer eso.
  const neg = normalizarEstrategia('restaura');
  ok(neg.estrategia === null, 'una fase de negocio NO se traduce sola a una estrategia');
  ok(neg.origen === 'negocio', 'pero se reconoce qué era, para poder explicarlo');
  ok(/Restaura/.test(neg.aviso || ''), 'el aviso nombra la fase que estaba guardada');
  ok(/evaluación/i.test(neg.aviso || ''), 'y dice qué hacer, no solo que está mal');
  ok(neg.clave === null, 'y no devuelve clave de catálogo: la pantalla muestra el aviso, no ejercicios de otra fase');

  const bien = normalizarEstrategia('carga_progresiva');
  ok(bien.estrategia === 'carga_progresiva' && bien.clave === 'subaguda' && bien.aviso === null,
    'una estrategia válida pasa con su clave de catálogo y sin aviso');

  ok(normalizarEstrategia('').origen === 'vacio', 'sin valor, origen "vacio"');
  ok(normalizarEstrategia(null).estrategia === null, 'y null no rompe nada');
  ok(normalizarEstrategia('cualquiera').origen === 'desconocido', 'un valor inventado queda como desconocido');

  let tiro = false;
  try { ['restaura', '', null, 'x', 'potencia'].forEach(normalizarEstrategia); } catch { tiro = true; }
  ok(!tiro, 'normalizarEstrategia NUNCA lanza: esa es toda la diferencia con exigirEstrategia');
}

console.log('\n8. Etiquetas y orden, para que ninguna pantalla los escriba a mano');
{
  ok(etiqueta('carga_progresiva') === 'Carga progresiva', 'etiqueta de estrategia');
  ok(etiqueta('subaguda') === 'Subaguda', 'etiqueta de tejido');
  ok(etiqueta('restaura') === 'Restaura', 'etiqueta de negocio');
  ok(etiqueta('') === '' && etiqueta(null) === '', 'sin valor, string vacío y no "undefined" en pantalla');
  ok(ORDEN_TEJIDO.length === 3 && ORDEN_ESTRATEGIA.length === 3, 'los dos ejes traen su orden');

  ok(siguienteEstrategia('proteccion') === 'carga_progresiva', 'de protección se avanza a carga progresiva');
  ok(siguienteEstrategia('carga_progresiva') === 'retorno_funcion', 'y de ahí a retorno a la función');
  ok(siguienteEstrategia('retorno_funcion') === null,
    'después de retorno a la función no hay otra fase clínica: lo que sigue es el gym');
  ok(siguienteEstrategia('cualquiera') === null, 'un valor que no existe no produce una fase siguiente');
}

console.log(fallos === 0 ? '\n✅ vocabulario de fases: todo pasa\n' : `\n❌ vocabulario de fases: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

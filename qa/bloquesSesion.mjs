// qa/bloquesSesion.mjs — LA SESIÓN DETALLADA
//
// Manu, 10/12: "La generación de sesiones de ejercicios vagos y sueltos.
// Necesito que haga una sesión detallada (…) con cada etapa de la misma,
// ejercicios y series/reps/tiempos."
//
// Lo que se controla acá: que la sesión salga con sus bloques en orden, que
// cada bloque traiga su propia dosis —no la misma para todos, que era el
// problema— y que un bloque sin contenido diga POR QUÉ en lugar de quedar
// vacío.
import {
  BLOQUES, bloquesDe, DOSIS_BLOQUE, dosisDeBloque, dosisEnPalabras,
  TECNICAS, tecnicasDe, bloqueDeEjercicio, clasificarEjercicios, armarSesionDetallada,
} from '../src/bloquesSesion.js';
import { PROT_SESION } from '../src/planClinicoMotor.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

const ESTRATEGIAS = ['proteccion', 'carga_progresiva', 'retorno_funcion'];
const REGIONES = Object.keys(PROT_SESION);

console.log('\n1. Los bloques que pidió Manu, en orden');
{
  const ids = BLOQUES.map(b => b.id);
  // Su ejemplo textual: "preparación del tejido: terapia manual, IASTM;
  // movilidad activa/pasiva; isométricos; estiramientos asistidos;
  // relajación del tejido".
  ['preparacion', 'movilidad', 'activacion', 'estiramientos', 'relajacion']
    .forEach(b => ok(ids.includes(b), `existe el bloque "${b}"`));
  ok(ids.includes('carga'), 'y el de carga progresiva, que su ejemplo de fase aguda no incluía');
  ok(ids.indexOf('preparacion') < ids.indexOf('movilidad')
     && ids.indexOf('movilidad') < ids.indexOf('activacion')
     && ids.indexOf('activacion') < ids.indexOf('carga')
     && ids.indexOf('carga') < ids.indexOf('estiramientos')
     && ids.indexOf('estiramientos') < ids.indexOf('relajacion'),
    'EL ORDEN ES EL CLÍNICO: preparar, mover, activar, cargar, estirar, relajar');
  ok(BLOQUES.every(b => b.objetivo && b.nota && b.dosificaPor),
    'y cada bloque dice su objetivo, en qué unidad se dosifica, y su advertencia');
}

console.log('\n2. En protección NO hay bloque de carga');
{
  const p = bloquesDe('proteccion').map(b => b.id);
  ok(!p.includes('carga'), 'protección no trae el bloque de carga: cargar un tejido en protección es cómo se recidiva');
  ok(p.length === 5, 'quedan los cinco bloques del ejemplo de Manu');
  ESTRATEGIAS.slice(1).forEach(e =>
    ok(bloquesDe(e).map(b => b.id).includes('carga'), `${e} sí lo trae`));
  // Y no queda "vacío": se explica.
  const d = dosisDeBloque('proteccion', 'carga');
  ok(d.dosis === null && d.noCorresponde && /no corresponde/i.test(d.motivo),
    'y se informa como "no corresponde", distinto de "no lo encontré"');
}

console.log('\n3. CADA BLOQUE TIENE SU PROPIA DOSIS — el problema de fondo');
{
  // Antes la dosis era UNA para toda la sesión: 3 series de 30-45 seg, la de
  // la fase, aplicada igual a un isométrico y a una crioterapia.
  for (const e of ESTRATEGIAS) {
    const dosis = bloquesDe(e).map(b => dosisDeBloque(e, b.id).dosis).filter(Boolean);
    // La firma tiene que mirar la dosis COMPLETA. Con sólo formato y series,
    // preparación y relajación —las dos en minutos— parecían iguales siendo
    // 8-12 min una y 5-8 min la otra.
    const firmas = new Set(dosis.map(d =>
      `${d.formato}|${d.series}|${d.reps}|${d.descanso}|${d.detalle || ''}|${d.intensidad}`));
    ok(firmas.size === dosis.length,
      `${e}: los ${dosis.length} bloques tienen dosis DISTINTAS entre sí (${firmas.size} distintas)`);
    ok(dosis.every(d => d.formato && d.intensidad && d.nota),
      `  y cada una con su formato, intensidad y advertencia`);
  }

  // Las unidades son distintas según el bloque: minutos para la terapia
  // manual, segundos bajo tensión para el isométrico, sostenes para el
  // estiramiento. Esto es lo que Manu pidió con "series/reps/tiempos".
  ok(dosisDeBloque('proteccion', 'preparacion').dosis.formato === 'tiempo',
    'la preparación del tejido se dosifica en MINUTOS, no en series');
  ok(dosisDeBloque('proteccion', 'activacion').dosis.formato === 'tiempo_bajo_tension',
    'el isométrico en SEGUNDOS SOSTENIDOS');
  ok(dosisDeBloque('proteccion', 'estiramientos').dosis.formato === 'sostenes',
    'el estiramiento en SOSTENES');
  ok(dosisDeBloque('carga_progresiva', 'carga').dosis.formato === 'series_reps',
    'y la carga en series × repeticiones');

  // La progresión entre fases tiene sentido clínico.
  ok(DOSIS_BLOQUE.proteccion.activacion.series > DOSIS_BLOQUE.retorno_funcion.activacion.series,
    'el isométrico baja de series al avanzar: deja de ser el trabajo principal');
  const minutosPrep = (e) => parseInt(DOSIS_BLOQUE[e].preparacion.detalle);
  ok(minutosPrep('proteccion') > minutosPrep('carga_progresiva')
     && minutosPrep('carga_progresiva') > minutosPrep('retorno_funcion'),
    'y la terapia manual se achica fase a fase: 8 → 6 → 4 minutos');
  ok(/mal asignada/.test(DOSIS_BLOQUE.retorno_funcion.preparacion.nota),
    '  con el aviso de que si en retorno sigue necesitando 10 min, la fase está mal');

  ok(dosisEnPalabras(DOSIS_BLOQUE.carga_progresiva.carga).includes('3 series'),
    'y la dosis se escribe en una línea para la pantalla y el PDF');
}

console.log('\n4. Las técnicas que NO existían en el sistema');
{
  // Terapia manual, IASTM, estiramientos asistidos y relajación: cuatro de
  // los cinco bloques que Manu nombró no tenían una sola entrada.
  for (const r of REGIONES) {
    const t = TECNICAS[r];
    ok(!!t, `${r}: tiene técnicas cargadas`);
    if (!t) continue;
    ['preparacion', 'estiramientos', 'relajacion'].forEach(b =>
      ok((t[b] || []).length >= 3, `  ${b}: al menos 3 técnicas (tiene ${(t[b] || []).length})`));
    ok((t.preparacion || []).some(x => x.tipo === 'iastm'),
      `  y al menos una de IASTM, que Manu nombró explícitamente`);
    // Cada técnica dice cómo se aplica y sobre qué: sin eso es un nombre
    // suelto, que es de lo que se queja.
    const todas = [...(t.preparacion || []), ...(t.estiramientos || []), ...(t.relajacion || [])];
    ok(todas.every(x => x.como && x.como.length > 30 && x.estructura),
      `  y las ${todas.length} dicen CÓMO se aplican y sobre qué estructura`);
    ok(todas.every(x => Array.isArray(x.en) && x.en.length),
      `  y en qué fases corresponden`);
  }

  // El IASTM no va en tejido agudo, y eso tiene que estar respetado.
  const iastmAgudo = REGIONES.flatMap(r =>
    (TECNICAS[r]?.preparacion || []).filter(x => x.tipo === 'iastm' && x.en.includes('proteccion')));
  ok(iastmAgudo.length === 0,
    'EL IASTM NO SE OFRECE EN PROTECCIÓN: instrumentar un tejido agudo lo irrita');
}

console.log('\n5. Los ejercicios del catálogo viejo van al bloque que les toca');
{
  ok(bloqueDeEjercicio('Isométrico cuádriceps') === 'activacion', 'un isométrico → activación');
  ok(bloqueDeEjercicio('Rotación cervical activa-asistida') === 'movilidad', 'una movilidad → movilidad');
  ok(bloqueDeEjercicio('Peso muerto rumano progresivo') === 'carga', 'un peso muerto → carga');
  ok(bloqueDeEjercicio('Estiramiento trapecio superior') === 'estiramientos', 'un estiramiento → estiramientos');
  ok(bloqueDeEjercicio('Crioterapia + compresión + elevación') === 'relajacion', 'la crioterapia → relajación');
  // EL CASO QUE ENGAÑA: un excéntrico nombra un músculo y suena a
  // estiramiento, pero es carga. El orden de las reglas tiene que resolverlo.
  ok(bloqueDeEjercicio('Excéntrico extensores de muñeca') === 'carga',
    'UN EXCÉNTRICO ES CARGA, no estiramiento: el orden de las reglas lo resuelve');
  ok(bloqueDeEjercicio('Entrenamiento excéntrico manguito') === 'carga', 'y lo mismo el excéntrico de manguito');

  // Cuánto del catálogo real queda sin clasificar. No tiene que ser cero
  // —hay nombres ambiguos— pero sí tiene que estar MEDIDO y declarado.
  const todos = REGIONES.flatMap(r => Object.values(PROT_SESION[r]).flat());
  const { sinClasificar } = clasificarEjercicios(todos);
  const pct = Math.round(sinClasificar.length / todos.length * 100);
  console.log(`     (${todos.length} ejercicios del catálogo, ${sinClasificar.length} sin regla = ${pct}%)`);
  ok(pct <= 15, `al menos el 85% del catálogo se clasifica solo (quedó ${100 - pct}%)`);
  ok(clasificarEjercicios(['Cosa rara inventada']).porBloque.carga?.[0]?.clasificado === false,
    'y lo que ninguna regla reconoce queda MARCADO como sin clasificar, no escondido');
}

console.log('\n6. La sesión armada, entera');
{
  for (const r of REGIONES) {
    for (const e of ESTRATEGIAS) {
      const ejs = PROT_SESION[r][e === 'proteccion' ? 'aguda' : e === 'carga_progresiva' ? 'subaguda' : 'cronica'] || [];
      const s = armarSesionDetallada({ region: r, estrategia: e, ejercicios: ejs });
      ok(s.bloques.length === bloquesDe(e).length, `${r}/${e}: trae sus ${s.bloques.length} bloques`);
      ok(s.bloques.every(b => b.items.length || b.vacioPorque),
        `  y ningún bloque queda vacío sin explicar por qué`);
      ok(s.bloques.filter(b => b.items.length).length >= 4,
        `  con al menos 4 bloques con contenido (tiene ${s.bloques.filter(b => b.items.length).length})`);
      ok(s.minutos.min > 20 && s.minutos.max < 110,
        `  y una duración estimada razonable (${s.minutos.min}–${s.minutos.max} min)`);
    }
  }

  // El contraste con lo que había: la sesión de hombro en fase aguda eran
  // CINCO nombres sueltos, todos con la misma dosis.
  const antes = PROT_SESION.hombro.aguda.length;
  const ahora = armarSesionDetallada({ region: 'hombro', estrategia: 'proteccion',
    ejercicios: PROT_SESION.hombro.aguda });
  console.log(`     (hombro en protección: antes ${antes} nombres sueltos; ahora ${ahora.bloques.length} bloques y ${ahora.totalItems} items con dosis propia)`);
  ok(ahora.totalItems > antes, 'la sesión de hombro en protección tiene MÁS contenido que los 5 nombres de antes');
  ok(ahora.bloques.find(b => b.id === 'preparacion').items.length > 0,
    '  y ahora tiene preparación del tejido, que no existía');
  ok(ahora.bloques.find(b => b.id === 'estiramientos').items.length > 0,
    '  y estiramientos asistidos, que no existían');
  ok(ahora.bloques.find(b => b.id === 'relajacion').items.length > 0,
    '  y relajación del tejido, que no existía');
  // En protección el bloque de carga no viene "vacío": no viene. Mi primera
  // versión de este control lo buscaba en la lista y reventaba.
  ok(!ahora.bloques.some(b => b.id === 'carga'),
    '  y el bloque de carga NO ESTÁ, porque en protección no corresponde');
  // Cada item con su id, que es con lo que se marca que se hizo.
  const ids = ahora.bloques.flatMap(b => b.items.map(i => i.id));
  ok(ids.every(Boolean) && new Set(ids).size === ids.length,
    `  y los ${ids.length} items tienen id propio y único: es con lo que se marca que se hicieron`);

  // Cada item con la dosis de SU bloque, no la de la fase.
  const dosisDistintas = new Set(ahora.bloques.filter(b => b.items.length).map(b => b.dosisEnPalabras));
  ok(dosisDistintas.size === ahora.bloques.filter(b => b.items.length).length,
    '  y cada bloque con su dosis, distinta de la de los otros');
}

console.log('\n7. Una fase comercial revienta acá, no silenciosamente');
{
  // Fue el bug de noviembre: una fase de negocio donde iba una clínica
  // devolvía vacío sin avisar. Acá tiene que reventar.
  for (const mala of ['restaura', 'activa', 'potencia', 'rinde']) {
    let tiro = false;
    try { bloquesDe(mala); } catch { tiro = true; }
    ok(tiro, `"${mala}" (fase comercial) lanza error en lugar de devolver una sesión vacía`);
  }
  let tiro2 = false;
  try { armarSesionDetallada({ region: 'hombro', estrategia: 'restaura' }); } catch { tiro2 = true; }
  ok(tiro2, 'y el armador también: no arma una sesión con una fase que no es clínica');
}

console.log(fallos === 0 ? '\n✅ bloques de sesión: todo pasa\n' : `\n❌ bloques de sesión: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

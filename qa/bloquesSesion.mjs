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

  // EL TOTAL, CONTADO. En el commit del 10/12 escribí "128 técnicas" sin
  // contarlas: son 110. Un número que nadie cuenta es un número inventado, y
  // el arnés está para que no vuelva a pasar.
  {
    const todas = Object.values(TECNICAS).flatMap(bl => Object.values(bl).flat());
    const porTipo = todas.reduce((a, t) => ({ ...a, [t.tipo]: (a[t.tipo] || 0) + 1 }), {});
    console.log(`     (${todas.length} técnicas: ${Object.entries(porTipo).map(([k, v]) => `${v} ${k}`).join(', ')})`);
    ok(todas.length === 110,
      `son 110 técnicas, contadas (hay ${todas.length}) — si se agregan, se actualiza este número a mano, a propósito`);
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

console.log('\n8. La IA piensa la sesión bloque por bloque');
{
  // Manu, 10/12: "hacé este paso porque es el que me permite acelerar el
  // trabajo de planificación y sistematizar los protocolos para que el día de
  // mañana pueda delegar."
  // Antes la IA devolvía una lista plana de ejercicios y el sistema la
  // repartía por palabra. Ahora elige, además, la técnica manual, el IASTM,
  // el estiramiento asistido y la relajación de cada fase.
  const { promptEnriquecerPlan, fusionarPlanConIA } = await import('../src/fisioRazonamiento.js');

  // ── El pedido le dice qué hay y con qué id ──
  const prompt = promptEnriquecerPlan({
    plan: { nombre: 'Plan', semanas: 8, sesiones_presupuestadas: 16,
      fases_detalle: [{ region: 'hombro', tejido: 'Tendinopatía',
        fases: [{ fase: 'carga_progresiva', label: 'Carga progresiva', semanaDesde: 1, semanaHasta: 8, criterios: [] }] }] },
    analisis: { lectura_global: 'Tendinopatía crónica' }, regiones: ['hombro'],
    resumenDeterminista: 'EVA 5',
  });
  const txt = typeof prompt === 'string' ? prompt : (prompt.prompt || JSON.stringify(prompt));
  ok(/LOS BLOQUES Y SU ORDEN/.test(txt), 'el pedido le explica que la sesión son bloques en orden');
  ok(/CATÁLOGO DE TÉCNICAS/.test(txt) && /tec_hombro_preparacion_/.test(txt),
    'y le pasa el catálogo de técnicas con sus ids: sin esto no puede elegir terapia manual');
  ok(/\[IASTM\]/.test(txt), 'marcando cuáles son de IASTM');
  ok(/fases: carga_progresiva/.test(txt) || /fases: proteccion/.test(txt),
    'y en qué fases se habilita cada una');
  ok(/"bloque": "movilidad"/.test(txt), 'a cada ejercicio le pide declarar su bloque');
  ok(/NO la escribís vos/.test(txt),
    'Y LE PROHÍBE ESCRIBIR LA DOSIS DEL BLOQUE: ésa es determinista, como el resto de la regla de protocolos claros');
  ok(/faltan_en_catalogo/.test(txt),
    'y si le falta una técnica la tiene que declarar, no inventarla');

  // ── Lo que devuelve se valida contra el catálogo ──
  const plan = { id: 'p1', semanas: 8, fases_detalle: [{ region: 'hombro', tejido: 'Tendinopatía',
    fases: [{ fase: 'carga_progresiva', label: 'Carga progresiva', semanaDesde: 1, semanaHasta: 8, criterios: [] }] }] };
  const salida = { por_region: [{ region: 'hombro', fases: [{ fase: 'carga_progresiva',
    etapas: [{ n: 1, nombre: 'Carga inicial', ejercicios: [{ id: 'rh_s01', bloque: 'carga', para_que: 'x', dosis: { series: 3, reps: '10' } }] }],
    tecnicas: [
      { bloque: 'preparacion', id: 'tec_hombro_preparacion_4', por_que: 'tendinopatía crónica' },
      { bloque: 'estiramientos', id: 'tec_hombro_estiramientos_0', por_que: 'cápsula posterior rígida' },
      { bloque: 'relajacion', id: 'tec_hombro_relajacion_0', por_que: 'cerrar en descarga' },
      { bloque: 'preparacion', id: 'tec_inventada_preparacion_9', por_que: 'inventada' },
    ] }] }] };
  const r = fusionarPlanConIA(plan, salida, ['hombro']);
  const f = r.plan.fases_detalle[0].fases[0];
  ok((f.tecnicas || []).length === 3, `acepta las 3 técnicas reales (aceptó ${(f.tecnicas || []).length})`);
  ok(r.fantasmas.some(x => x.tipo === 'tecnica'),
    'Y DESCARTA LA INVENTADA, igual que hace con los ejercicios: una técnica inventada es una indicación que el fisio de la sala no puede dar');
  ok(f.ejercicios[0].bloque === 'carga' && f.ejercicios[0].bloqueDeclarado === true,
    'el ejercicio queda con el bloque que la IA declaró');

  // Un plan enriquecido ANTES de hoy no trae `bloque`: lo resuelve la regla
  // de palabra, así que también sale ordenado.
  const vieja = JSON.parse(JSON.stringify(salida));
  delete vieja.por_region[0].fases[0].etapas[0].ejercicios[0].bloque;
  const r2 = fusionarPlanConIA(plan, vieja, ['hombro']);
  const f2 = r2.plan.fases_detalle[0].fases[0];
  ok(f2.ejercicios[0].bloque && f2.ejercicios[0].bloqueDeclarado === false,
    'y un plan de antes de hoy, sin bloque declarado, lo resuelve la regla de palabra');

  // ── EL IASTM EN TEJIDO AGUDO REBOTA ──
  const plan3 = { id: 'p3', semanas: 4, fases_detalle: [{ region: 'hombro',
    fases: [{ fase: 'proteccion', semanaDesde: 1, semanaHasta: 4, criterios: [] }] }] };
  const mala = { por_region: [{ region: 'hombro', fases: [{ fase: 'proteccion',
    etapas: [{ n: 1, ejercicios: [{ id: 'rh_s01', bloque: 'carga', dosis: {} }] }],
    tecnicas: [{ bloque: 'preparacion', id: 'tec_hombro_preparacion_4', por_que: 'iastm en agudo' }] }] }] };
  const r3 = fusionarPlanConIA(plan3, mala, ['hombro']);
  ok((r3.plan.fases_detalle[0].fases[0].tecnicas || []).length === 0,
    'SI LA IA PROPONE IASTM EN PROTECCIÓN, NO PASA: instrumentar un tejido agudo lo irrita');
  ok(r3.avisos.some(a => /no está habilitada en esa fase/.test(a)),
    '  y se avisa cuál se descartó y por qué, en lugar de callarlo');

  // Un bloque sin técnica se avisa: la sesión cae al catálogo, no queda vacía.
  const sinTecnicas = JSON.parse(JSON.stringify(salida));
  sinTecnicas.por_region[0].fases[0].tecnicas = [];
  const r4 = fusionarPlanConIA(plan, sinTecnicas, ['hombro']);
  ok(r4.avisos.filter(a => /no eligió técnica/.test(a)).length === 3,
    'y si no eligió ninguna técnica, se avisa por los tres bloques');

  // ── Y lo elegido llega a la sesión ──
  const s1 = armarSesionDetallada({ region: 'hombro', estrategia: 'carga_progresiva', ejercicios: [],
    tecnicasElegidas: f.tecnicas });
  const prep = s1.bloques.find(b => b.id === 'preparacion');
  ok(prep.items.length === 1 && prep.items[0].elegidaPorIA,
    'LA SESIÓN USA LO QUE LA IA ELIGIÓ, no el catálogo por defecto');
  ok(/IASTM/.test(prep.items[0].nombre) && prep.items[0].porQue === 'tendinopatía crónica',
    '  con el por qué de ESE caso, que es lo que un fisio nuevo necesita leer');

  // Sin elección de la IA, la sesión sale igual.
  const s2 = armarSesionDetallada({ region: 'hombro', estrategia: 'carga_progresiva', ejercicios: [] });
  ok(s2.bloques.find(b => b.id === 'preparacion').items.length > 0,
    'y sin la IA la sesión sale con el catálogo: nunca queda sin preparación del tejido');
}

console.log(fallos === 0 ? '\n✅ bloques de sesión: todo pasa\n' : `\n❌ bloques de sesión: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

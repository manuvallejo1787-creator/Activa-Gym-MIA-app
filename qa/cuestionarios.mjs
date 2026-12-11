// qa/cuestionarios.mjs — LAS ESCALAS Y SU CUENTA
//
// El control central es uno: UNA PREGUNTA SIN RESPONDER NO VALE CERO.
// En el KOOS, 0 significa "ningún problema": contar las vacías como cero
// devuelve una rodilla perfecta a un paciente que no contestó nada. En el
// QuickDASH baja la discapacidad. Es la misma familia de error que esta
// semana firmó un tratamiento en "$ 0" y hacía avanzar fases con "≥ 0", y por
// eso acá se prueba primero y con el caso más crudo: cero respuestas.
import { CUESTIONARIOS, cuestionariosDe, puntuar, compararTomas, ESCALA } from '../src/cuestionarios.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

console.log('\n1. Vacío no es cero');
{
  for (const clave of Object.keys(CUESTIONARIOS)) {
    const r = puntuar(clave, {});
    ok(r.score === null && !r.valido,
      `${clave}: sin ninguna respuesta NO hay puntaje (devolvió ${r.score})`);
    ok(/falta/i.test(r.motivo || ''), `  y dice qué falta en lugar de un número`);
  }
  // El caso que más engaña: el KOOS con todo vacío daría 100 —rodilla
  // perfecta— si se contaran los vacíos como 0.
  const k = puntuar('koos12', {});
  ok(k.score !== 100, 'KOOS-12 vacío NO devuelve 100: sería una rodilla sana inventada');
  // Y con strings vacíos, que es lo que manda un formulario de verdad.
  const q = puntuar('quickdash', Object.fromEntries(CUESTIONARIOS.quickdash.items.map(i => [i.id, ''])));
  ok(q.score === null, 'y los campos en blanco del formulario tampoco cuentan como respuesta');
}

console.log('\n2. QuickDASH — 11 ítems y la fórmula oficial');
{
  const qd = CUESTIONARIOS.quickdash;
  ok(qd.items.length === 11, `tiene 11 ítems, no los 30 del DASH completo (tiene ${qd.items.length})`);
  ok(qd.items.every(i => i.texto && i.texto.length > 10), 'todos los ítems tienen su pregunta escrita');
  ok(new Set(qd.items.map(i => i.id)).size === 11, 'sin ids repetidos');

  // Todo en 1 = sin ninguna dificultad = 0. ([11/11] - 1) × 25 = 0.
  const todoUno = Object.fromEntries(qd.items.map(i => [i.id, 1]));
  ok(puntuar('quickdash', todoUno).score === 0, 'todo "sin dificultad" da 0');
  // Todo en 5 = incapaz en todo = 100. ([55/11] - 1) × 25 = 100.
  const todoCinco = Object.fromEntries(qd.items.map(i => [i.id, 5]));
  ok(puntuar('quickdash', todoCinco).score === 100, 'todo "incapaz" da 100');
  // Un caso del medio, calculado a mano: diez 3 y un 1 → suma 31, n 11.
  // ([31/11] - 1) × 25 = (2,8181 - 1) × 25 = 45,45 → 45,5
  const medio = { ...Object.fromEntries(qd.items.map(i => [i.id, 3])), qd1: 1 };
  ok(puntuar('quickdash', medio).score === 45.5,
    'y un caso intermedio coincide con la cuenta hecha a mano: 45,5');

  // NO es una suma simple. Si alguien "simplifica" la fórmula, esto falla.
  ok(puntuar('quickdash', medio).score !== 31,
    'LA FÓRMULA NO ES UNA SUMA: ([suma/n] − 1) × 25, como manda el instrumento');

  // Con 10 de 11 se puntúa; con 9 no. Es regla del instrumento.
  const diez = { ...todoUno }; delete diez.qd11;
  ok(puntuar('quickdash', diez).valido, 'con 10 de 11 respuestas se puede puntuar');
  const nueve = { ...diez }; delete nueve.qd10;
  const rn = puntuar('quickdash', nueve);
  ok(!rn.valido && rn.faltan === 2,
    'con 9 NO se puntúa, y dice que faltan 2 — es la regla del QuickDASH, no nuestra');

  // El promedio se hace sobre las RESPONDIDAS, no sobre 11.
  ok(puntuar('quickdash', diez).score === 0,
    'y el promedio va sobre las respondidas: 10 respuestas en 1 siguen dando 0, no 0 con penalización');
}

console.log('\n3. KOOS-12 — tres dominios, y 100 es BUENO');
{
  const k = CUESTIONARIOS.koos12;
  ok(k.items.length === 12, `tiene 12 ítems, no los 42 del KOOS completo (tiene ${k.items.length})`);
  ok(Object.keys(k.dominios).length === 3, 'en tres dominios');
  for (const [dk, d] of Object.entries(k.dominios)) {
    ok(d.items.length === 4, `  el dominio ${dk} tiene sus 4 ítems`);
    ok(d.items.every(id => k.items.some(i => i.id === id && i.dominio === dk)),
      `  y los 4 existen y se declaran de ese dominio`);
  }

  const todoCero = Object.fromEntries(k.items.map(i => [i.id, 0]));
  const r0 = puntuar('koos12', todoCero);
  ok(r0.score === 100, 'sin ningún problema da 100: en el KOOS más alto es MEJOR');
  const todoCuatro = Object.fromEntries(k.items.map(i => [i.id, 4]));
  ok(puntuar('koos12', todoCuatro).score === 0, 'y todo extremo da 0');

  // Dominios distintos entre sí: dolor bien, calidad de vida mal.
  const mixto = { ...todoCero, k9: 4, k10: 4, k11: 4, k12: 4 };
  const rm = puntuar('koos12', mixto);
  ok(rm.dominios.dolor.score === 100 && rm.dominios.calidad.score === 0,
    'cada dominio se puntúa solo: dolor 100 y calidad de vida 0 en el mismo paciente');
  ok(rm.score === 67, '  y el resumen es el promedio de los tres dominios (67)');

  // Un dominio con la mitad respondida se puntúa; con menos, no.
  const mitad = { k1: 0, k2: 0, k5: 0, k6: 0, k9: 0, k10: 0 };
  const rh = puntuar('koos12', mitad);
  ok(rh.dominios.dolor.score === 100, 'con 2 de 4 ítems el dominio se puntúa, como manda el KOOS');
  const flaco = { k1: 0, k5: 0, k6: 0, k9: 0, k10: 0 };
  const rf = puntuar('koos12', flaco);
  ok(rf.dominios.dolor.score === null && /al menos 2/i.test(rf.dominios.dolor.motivo || ''),
    'con 1 de 4 NO se puntúa ese dominio, y lo explica');
  ok(rf.score === null,
    'y sin los tres dominios no hay resumen: promediar dos no es el impacto global');
}

console.log('\n4. LEFS y ODI');
{
  ok(CUESTIONARIOS.lefs.items.length === 20, 'el LEFS tiene sus 20 ítems');
  ok(/no existe versión reducida/i.test(CUESTIONARIOS.lefs.version),
    'y queda dicho que NO tiene versión reducida validada, en lugar de inventarle una');
  const todoCuatro = Object.fromEntries(CUESTIONARIOS.lefs.items.map(i => [i.id, 4]));
  ok(puntuar('lefs', todoCuatro).score === 80, 'sin dificultad en nada da 80, el máximo');
  ok(puntuar('lefs', Object.fromEntries(CUESTIONARIOS.lefs.items.map(i => [i.id, 0]))).score === 0,
    'e incapaz en todo da 0');

  ok(CUESTIONARIOS.odi.items.length === 10, 'el ODI tiene sus 10 secciones');
  const odiTodo5 = Object.fromEntries(CUESTIONARIOS.odi.items.map(i => [i.id, 5]));
  ok(puntuar('odi', odiTodo5).score === 100, 'todo en 5 da 100%');
  // La sección que el paciente suele dejar en blanco: vida sexual. El
  // porcentaje va sobre las respondidas, que es la regla del ODI.
  const sinSexual = { ...odiTodo5 }; delete sinSexual.odi8;
  ok(puntuar('odi', sinSexual).score === 100,
    'y si deja "vida sexual" en blanco el % va sobre las 9 respondidas, no sobre 10');
}

console.log('\n5. Qué escala corresponde a cada región');
{
  ok(cuestionariosDe('hombro').some(c => c.clave === 'quickdash'), 'hombro → QuickDASH');
  ok(cuestionariosDe('muneca').some(c => c.clave === 'quickdash'), 'muñeca → QuickDASH');
  ok(cuestionariosDe('rodilla').some(c => c.clave === 'koos12'), 'rodilla → KOOS-12');
  ok(cuestionariosDe('rodilla').some(c => c.clave === 'lefs'), 'rodilla → también LEFS');
  // El agujero que tenía la pantalla: tobillo y cadera no ofrecían NINGUNA.
  ok(cuestionariosDe('tobillo').length > 0, 'TOBILLO ahora tiene escala: antes no ofrecía ninguna');
  ok(cuestionariosDe('cadera').length > 0, 'y CADERA también');
  ok(cuestionariosDe('lumbar').some(c => c.clave === 'odi'), 'lumbar → ODI');
  ok(cuestionariosDe(null).length === 0 && cuestionariosDe('inventada').length === 0,
    'y una región sin escalas devuelve lista vacía, no un error');
}

console.log('\n6. Comparar dos tomas: ¿el cambio importa o es ruido?');
{
  const qd = CUESTIONARIOS.quickdash;
  const todo = (v) => Object.fromEntries(qd.items.map(i => [i.id, v]));
  // De todo 5 (100) a todo 1 (0): 100 puntos de mejora.
  const c1 = compararTomas('quickdash', todo(5), todo(1));
  ok(c1.hay && c1.mejoro && c1.supera, 'una mejora grande se reconoce como mejora que importa');
  ok(c1.delta === -100, '  y el delta es negativo porque en el QuickDASH bajar es mejorar');

  // Un cambio chico: de todo 3 (50) a diez 3 y un 1 (45,5) = 4,5 puntos.
  const chico = compararTomas('quickdash', todo(3), { ...todo(3), qd1: 1 });
  ok(chico.ruido && /error de medición/.test(chico.veredicto),
    'UN CAMBIO DE 4,5 PUNTOS SE DECLARA RUIDO: por debajo del umbral del instrumento');

  // En el KOOS la dirección es la contraria. Confundirla es decirle a un
  // paciente con la rodilla peor que mejoró.
  const k = CUESTIONARIOS.koos12;
  const kt = (v) => Object.fromEntries(k.items.map(i => [i.id, v]));
  const ck = compararTomas('koos12', kt(0), kt(4));   // de 100 a 0
  ok(ck.hay && !ck.mejoro,
    'EN EL KOOS, BAJAR ES EMPEORAR: la dirección de cada instrumento se respeta');

  // Y una toma incompleta no se compara: se dice por qué.
  const inc = compararTomas('quickdash', {}, todo(1));
  ok(!inc.hay && /anterior/.test(inc.motivo), 'una toma incompleta no se compara, y dice cuál falla');
}

console.log('\n7. Que cada instrumento esté completo y sea coherente');
{
  for (const [clave, c] of Object.entries(CUESTIONARIOS)) {
    ok(['mas_alto_peor', 'mas_alto_mejor'].includes(c.direccion),
      `${clave}: declara para qué lado es mejor`);
    ok(c.referencia && /\d{4}/.test(c.referencia), `  con su referencia y año`);
    ok(c.mcid?.valor > 0, `  y su umbral de cambio clínico`);
    ok(c.fuenteTexto, `  y de dónde bajar la redacción oficial en español`);
    ok(c.items.every(i => ESCALA[i.escala]), `  y todos sus ítems usan una escala que existe`);
    // El puntaje máximo posible tiene que caer dentro del rango declarado.
    const max = Object.fromEntries(c.items.map(i => [i.id, ESCALA[i.escala].max]));
    const min = Object.fromEntries(c.items.map(i => [i.id, ESCALA[i.escala].min]));
    const rmax = puntuar(clave, max), rmin = puntuar(clave, min);
    const dentro = (s) => s === null || (s >= c.rango[0] && s <= c.rango[1]);
    ok(dentro(rmax.score) && dentro(rmin.score),
      `  y los extremos caen dentro del rango declarado ${c.rango[0]}–${c.rango[1]}`);
  }
}

console.log(fallos === 0 ? '\n✅ cuestionarios: todo pasa\n' : `\n❌ cuestionarios: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

// qa/cargas.mjs — DE DÓNDE SALE EL PESO EN KILOS
//
// Manu, 16/12: "corregirlos por el factor medido y por su propia historia de
// pesos y repeticiones, hasta que se cargue un nuevo test con los nuevos
// parámetros sumado a su historia".
//
// Lo que esta prueba cuida, en orden de lo que cuesta si falla:
//
// 1. QUE NUNCA SALGA UN NÚMERO SIN PROCEDENCIA. Un peso en kilos sin decir de
//    dónde salió es indistinguible de uno inventado, que es el problema que
//    vinimos a resolver.
// 2. QUE LA HISTORIA LE GANE AL TEST CUANDO ES MÁS ALTA. Si el socio completó
//    12 reps con 60 kg, su 1RM no puede ser menor. Era la causa de que el
//    %1RM medido diera 100%.
// 3. QUE EL FACTOR SEA EL MEDIDO Y DEPENDA DE LAS REPETICIONES DEL TEST. Un
//    test de 25 reps no puede valer lo mismo que uno de 3.
// 4. QUE NO SE PIDA UN TEST SOBRE UN PATRÓN MAL EJECUTADO.
import {
  CONFIANZA, confianzaDeTest, epley, pesoDesde1rm, e1rmDeTest, e1rmDeHistoria,
  e1rmPara, pctDe1rm, redondear, pesoParaSerie, convieneTestear, patronesSinTest, completarPesos,
} from '../src/cargas.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };
const cerca = (a, b, tol = 0.5) => Math.abs(a - b) <= tol;

console.log('\n1. La confianza sale de las repeticiones del test');
{
  ok(confianzaDeTest(3).k === 'alta', 'un test de 3 reps es de confianza alta');
  ok(confianzaDeTest(6).k === 'alta', 'y uno de 6 también: es donde el %1RM medido coincide con la tabla');
  ok(confianzaDeTest(7).k === 'media', 'uno de 7 ya es media');
  ok(confianzaDeTest(10).k === 'media', 'y uno de 10 sigue siendo media');
  ok(confianzaDeTest(11).k === 'baja', 'uno de 11 es baja');
  ok(confianzaDeTest(25).k === 'baja', 'y uno de 25 también');
  ok(confianzaDeTest(0) === null, 'sin repeticiones no hay confianza que calcular');
  // Los factores son los medidos el 16/12 sobre 8.060 registros.
  ok(CONFIANZA.alta.factor === 1.04, 'el factor de la banda alta es el medido: 1,04');
  ok(CONFIANZA.media.factor === 1.27, 'el de la media: 1,27');
  ok(CONFIANZA.baja.factor === 1.38, 'el de la baja: 1,38');
  ok(CONFIANZA.baja.factor > CONFIANZA.media.factor && CONFIANZA.media.factor > CONFIANZA.alta.factor,
    'Y EL FACTOR CRECE cuando el test es peor: cuanto más lejos extrapoló Epley, más subestimó');
}

console.log('\n2. El test se corrige según su calidad, no por igual');
{
  // Mismo peso y mismo 1RM crudo, distintas repeticiones del test.
  const bueno = e1rmDeTest({ peso_levantado: 100, reps_realizadas: 3, rm1_calculado: 110 });
  const malo = e1rmDeTest({ peso_levantado: 100, reps_realizadas: 20, rm1_calculado: 110 });
  ok(cerca(bueno.kg, 110 * 1.04), 'el test de 3 reps se corrige apenas (×1,04)');
  ok(cerca(malo.kg, 110 * 1.38), 'el de 20 reps se corrige fuerte (×1,38)');
  ok(malo.kg > bueno.kg, 'Y EL DE 20 REPS TERMINA MÁS ALTO, porque su crudo estaba más subestimado');
  ok(bueno.porque && malo.porque, 'los dos dicen por qué');
  ok(/6 repeticiones o menos/.test(bueno.porque), 'y el motivo nombra la banda');

  // Un 1RM levantado de verdad no se corrige.
  const real = e1rmDeTest({ rm1_real: 120, reps_realizadas: 1, rm1_calculado: 0 });
  ok(real.kg === 120 && real.factor === 1, 'UN 1RM REAL NO SE CORRIGE: no es una estimación');
  ok(/no estimado/.test(real.porque), 'y lo dice');

  // En esta base rm1_real guarda 0 en lugar de vacío. Ese 0 no es un 1RM.
  const conCero = e1rmDeTest({ rm1_real: 0, rm1_calculado: 80, reps_realizadas: 10 });
  ok(conCero && cerca(conCero.kg, 80 * 1.27),
    'UN rm1_real EN CERO NO SE TOMA COMO 1RM MEDIDO: en esta base el 0 significa vacío');
}

console.log('\n3. La historia es un piso, no una estimación');
{
  const h = [
    { peso_real: 60, reps_real: '12', fecha: '2026-11-01' },
    { peso_real: 70, reps_real: '8', fecha: '2026-11-15' },
    { peso_real: 50, reps_real: '15', fecha: '2026-12-01' },
  ];
  const r = e1rmDeHistoria(h);
  // Epley: 60×1.4=84, 70×1.267=88.7, 50×1.5=75 → gana 88.7
  ok(cerca(r.kg, 88.7, 0.3), 'toma la MEJOR serie, no el promedio: un piso es el máximo demostrado');
  ok(r.serie.peso === 70 && r.serie.reps === 8, 'y dice cuál fue esa serie');
  ok(/no es una estimación/.test(r.porque), 'y por qué no es una estimación');

  // reps_real es texto y viene sucio.
  const sucio = e1rmDeHistoria([{ peso_real: 60, reps_real: '10-12' }]);
  ok(sucio && cerca(sucio.kg, 60 * (1 + 10 / 30), 0.1),
    'lee las repeticiones aunque vengan como "10-12" (toma la primera, que es la conservadora)');
  const conRir = e1rmDeHistoria([{ peso_real: 60, reps_real: '12 (RIR 2)' }]);
  ok(conRir && conRir.kg > 0, 'y aunque vengan como "12 (RIR 2)"');

  ok(e1rmDeHistoria([]) === null, 'sin historia devuelve nada, no un cero');
  ok(e1rmDeHistoria([{ peso_real: 0, reps_real: '12' }]) === null,
    'y una serie sin peso no cuenta: el peso corporal no da piso de 1RM');
}

console.log('\n4. La reconciliación: gana el más alto');
{
  // El caso que explica por qué el %1RM medido daba 100%: el test quedó por
  // debajo de lo que la persona ya levanta.
  const test = { peso_levantado: 40, reps_realizadas: 15, rm1_calculado: 60 }; // → 60×1.38 = 82.8
  const historia = [{ peso_real: 80, reps_real: '10' }];                        // → 80×1.333 = 106.7
  const r = e1rmPara({ test, historia });
  ok(r.fuente === 'historia', 'SI LA HISTORIA ES MÁS ALTA, GANA LA HISTORIA');
  ok(cerca(r.kg, 106.7, 0.3), 'y el 1RM sale de la serie que completó');
  ok(r.alternativa.fuente === 'test', 'el test queda anotado como alternativa, no borrado');
  ok(r.convieneRetestear, 'Y AVISA QUE CONVIENE RETESTEAR: el test viejo ya no informa nada');

  // Al revés: un test bueno por encima de lo que viene haciendo.
  const r2 = e1rmPara({ test: { rm1_real: 150, reps_realizadas: 1 }, historia: [{ peso_real: 60, reps_real: '10' }] });
  ok(r2.fuente === 'test', 'si el test es más alto, gana el test');
  ok(!r2.convieneRetestear, 'y con un 1RM real de confianza alta no pide retestear');

  // Sin nada.
  const nada = e1rmPara({});
  ok(nada.kg === null, 'SIN TEST NI HISTORIA NO INVENTA UN NÚMERO');
  ok(/hay que medir algo antes/.test(nada.porque), 'y dice qué falta');

  // El coeficiente de transferencia se aplica al test, no a la historia: la
  // historia ya es de ESE ejercicio.
  const conCoef = e1rmPara({ test: { rm1_real: 100, reps_realizadas: 1 }, coeficiente: 0.6 });
  ok(cerca(conCoef.kg, 60), 'el coeficiente lleva el 1RM del test al ejercicio prescrito');
  const histCoef = e1rmPara({ historia: [{ peso_real: 100, reps_real: '1' }], coeficiente: 0.6 });
  ok(cerca(histCoef.kg, 103.3, 0.5), 'Y A LA HISTORIA NO SE LE APLICA: ya es de ese ejercicio');
}

console.log('\n5. El kilo que va en la planilla');
{
  ok(pctDe1rm(1) === 100 && pctDe1rm(10) === 75 && pctDe1rm(20) === 60,
    'la tabla de %1RM por repeticiones es la que el dato del 16/12 respalda');
  ok(pctDe1rm(13) > pctDe1rm(15), 'y baja al subir las repeticiones');
  ok(pctDe1rm(40) === 45, 'más allá de la tabla devuelve un piso, no null');
  ok(pctDe1rm(0) === null, 'y sin repeticiones no devuelve nada');

  ok(redondear(43.7) === 42.5 || redondear(43.7) === 45, 'redondea al incremento de la sala');
  ok(redondear(43.7, 5) % 5 === 0, 'y respeta el paso que se le pida');
  ok(redondear(0) === null, 'un peso de cero no se redondea a cero: no hay peso');

  const p = pesoParaSerie({
    test: { rm1_real: 100, reps_realizadas: 1 },
    historia: [{ peso_real: 50, reps_real: '10' }],
    reps: 10,
  });
  ok(p.kg > 0, 'devuelve kilos');
  ok(p.kg % 2.5 === 0, 'redondeados al disco');
  ok(p.fuente && p.porque, 'CON LA PROCEDENCIA ESCRITA, siempre');
  ok(p.enPalabras.includes('kg') && p.enPalabras.includes('%'),
    'y una frase lista para mostrarle a quien da la sesión');
  ok(cerca(p.kg, 75, 2.6), '75% de 100 kg para 10 repeticiones');

  const sinNada = pesoParaSerie({ reps: 10 });
  ok(sinNada.kg === null && sinNada.porque,
    'SIN DATOS DEVUELVE null CON EL MOTIVO, nunca un número');
  const sinReps = pesoParaSerie({ test: { rm1_real: 100, reps_realizadas: 1 } });
  ok(sinReps.kg === null, 'y sin repeticiones tampoco calcula');
}

console.log('\n6. No se testea sobre un patrón mal ejecutado');
{
  // Manu, 16/12: "la prioridad debe ser mejorarlos no testear sobre ellos".
  const calidad = [
    { patron: 'Sentadilla', valor: 'No puede realizarlo' },
    { patron: 'Empuje horizontal', valor: 'Correcto' },
    { patron: 'Bisagra', valor: 'Compensación marcada' },
  ];
  const s = convieneTestear({ patron: 'Sentadilla', calidad });
  ok(!s.testear, 'NO SE PIDE TEST de un patrón que no puede ejecutar');
  ok(/compensación/i.test(s.motivo), 'y el motivo explica que mediría la compensación, no la fuerza');
  ok(s.queHacerEnLugar && /enseñar/i.test(s.queHacerEnLugar),
    'Y DICE QUÉ HACER EN SU LUGAR: no es un bloqueo administrativo, es una indicación');

  ok(!convieneTestear({ patron: 'Bisagra', calidad }).testear,
    'la compensación marcada también frena el test');
  ok(convieneTestear({ patron: 'Empuje horizontal', calidad }).testear,
    'pero un patrón correcto se testea sin problema');
  ok(convieneTestear({ patron: 'Tracción vertical', calidad }).testear,
    'y un patrón que el screening no evaluó no se bloquea: no sabemos que esté mal');
  ok(convieneTestear({}).testear, 'sin patrón no bloquea nada');

  const sinTest = patronesSinTest(calidad);
  ok(sinTest.length === 2, 'lista los 2 patrones que hoy no hay que testear');
  ok(sinTest.every(p => p.patron && p.valor), 'con el patrón y lo que dijo el screening');
}

console.log('\n7. Epley va y vuelve');
{
  const rm = epley(100, 10);
  ok(cerca(rm, 133.3, 0.1), 'Epley: 100 kg × 10 reps → 133,3 kg de 1RM');
  ok(cerca(pesoDesde1rm(rm, 10), 100, 0.1), 'y el camino inverso devuelve los 100 kg');
  ok(epley(0, 10) === null && epley(100, 0) === null, 'sin peso o sin reps no devuelve número');
  ok(pesoDesde1rm(0, 10) === null, 'y tampoco al revés');
}

console.log('\n8. El caso real que motivó todo esto');
{
  // Promedio real de los tests de 15 reps en la base: 33,5 kg, 1RM 44,0.
  // Con la corrección: 44 × 1,38 = 60,7.
  const test = { peso_levantado: 33.5, reps_realizadas: 15, rm1_calculado: 44 };
  const r = e1rmDeTest(test);
  ok(cerca(r.kg, 60.7, 0.3), 'el test de 15 reps promedio pasa de 44 a 60,7 kg corregido');
  ok(r.confianza.k === 'baja', 'marcado como de confianza baja');

  // Antes: se prescribía 73% de 44 = 32 kg para 10-12 reps, cuando la persona
  // ya levantaba cerca de 44. Ahora:
  const antes = 44 * 0.70;
  const ahora = pesoParaSerie({ test, reps: 12 }).kg;
  ok(ahora > antes, `AHORA PRESCRIBE MÁS QUE ANTES (${ahora} contra ${antes.toFixed(1)} kg): el error iba para el lado liviano`);

  // Y si además tiene historia que demuestra más, la historia manda.
  const conHistoria = pesoParaSerie({ test, historia: [{ peso_real: 45, reps_real: '12' }], reps: 12 });
  ok(conHistoria.fuente === 'historia', 'y con historia que demuestra más, manda la historia');
  ok(conHistoria.kg > ahora, 'con un peso más alto todavía');
}

console.log('\n9. Completar los pesos de una sesión que devolvió la IA');
{
  const resolver = (nombre) => {
    if (/plancha|dominada/i.test(nombre)) return { modo: 'corporal', testId: null, coeficiente: 1 };
    if (/sentadilla/i.test(nombre)) return { modo: 'total', testId: 'squat', coeficiente: 1 };
    if (/press banca/i.test(nombre)) return { modo: 'total', testId: 'bench', coeficiente: 1 };
    return null;
  };
  const sesion = { blocks: [{ type: 'fuerza', items: [
    { ejercicio_id: 'f01', nombre: 'Sentadilla trasera con barra', reps: '10', peso: 999 },
    { ejercicio_id: 'f03', nombre: 'Press banca plano con barra', reps: '8' },
    { ejercicio_id: 'zm01', nombre: 'Plancha frontal', reps: '30' },
    { ejercicio_id: 'xx', nombre: 'Ejercicio sin test ni historia', reps: '10' },
  ] }] };
  const r = completarPesos({
    sesion, resolver,
    testsPorId: { squat: { rm1_real: 100, reps_realizadas: 1 }, bench: { peso_levantado: 40, reps_realizadas: 12, rm1_calculado: 56 } },
    historiaPorEjercicio: { f01: [{ peso_real: 80, reps_real: '10' }] },
  });
  const items = r.sesion.blocks[0].items;

  ok(items[0].peso !== 999, 'SOBRESCRIBE EL NÚMERO QUE HAYA ESCRITO LA IA');
  ok(items[0].peso > 0 && items[0].peso % 2.5 === 0, 'y pone uno calculado y redondeado');
  ok(items[0].peso_fuente === 'historia', 'de la historia, que para la sentadilla demuestra más que el test');
  ok(items[0].peso_porque.includes('kg'), 'con la procedencia en palabras');

  ok(items[1].peso > 0 && items[1].peso_fuente === 'test', 'el press banca sale del test corregido');
  ok(items[1].peso_confianza === 'baja', 'marcado como de confianza baja: el test fue de 12 reps');
  ok(items[1].conviene_retestear, 'y avisando que conviene retestear');

  ok(items[2].peso === null, 'LA PLANCHA NO LLEVA KILOS y eso no es una falla');
  ok(/peso corporal/i.test(items[2].peso_porque), 'y lo dice');

  ok(items[3].peso === null, 'el ejercicio sin test ni historia queda sin peso');
  ok(r.sinPeso.length === 1 && r.sinPeso[0].porque, 'y figura en la lista de los que no se pudieron calcular, con el motivo');
  ok(r.puestos === 2, 'informa cuántos pesos puso');

  // Una sesión vacía o rota no revienta.
  ok(completarPesos({ sesion: null, resolver }).puestos === 0, 'una sesión vacía no revienta');
  ok(completarPesos({ sesion: { blocks: [] }, resolver }).puestos === 0, 'ni una sin bloques');
}

console.log(fallos === 0 ? '\n✅ cargas: todo pasa\n' : `\n❌ cargas: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

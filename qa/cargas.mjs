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
  e1rmPara, pctDe1rm, redondear, pesoParaSerie, convieneTestear, patronesSinTest,
  PATRON_DEL_TEST, ASIMETRIA_CM,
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
  // Remedidos el 28/12 sobre 4.481 pares reales, con los tests propios del
  // gimnasio ya dentro del anclaje: el código tenía 1,04 / 1,27 / 1,38 y
  // prescribía por encima de lo que los socios levantan en las dos bandas que
  // cubren el 90% de los tests.
  ok(CONFIANZA.alta.factor === 1.11, 'el factor de la banda alta es el medido: 1,11');
  ok(CONFIANZA.media.factor === 1.09, 'el de la media: 1,09');
  ok(CONFIANZA.baja.factor === 1.25, 'el de la baja: 1,25');
  // No están ordenados de menor a mayor, y eso es el dato, no un error: con
  // recorridos intercuartiles de 0,85 a 2,00 las bandas alta y media no se
  // distinguen. Lo que el dato sí sostiene es que 11 repeticiones o más
  // necesitan bastante más corrección que cualquier test más corto.
  ok(CONFIANZA.baja.factor > CONFIANZA.media.factor && CONFIANZA.baja.factor > CONFIANZA.alta.factor,
    'y el de 11+ reps es el más alto de los tres, que es lo único que el dato ordena');
  // La versión anterior de esta prueba exigía que los tres crecieran en orden.
  // Al remedir el 28/12 eso dejó de ser cierto —alta 1,11 y media 1,09— y la
  // prueba falló. No se relajó para que pasara: se cambió porque el dato dice
  // otra cosa. Exigir una escalera de tres peldaños era afirmar una precisión
  // que la medición nunca tuvo.
}

console.log('\n2. El test se corrige según su calidad, no por igual');
{
  // Mismo peso y mismo 1RM crudo, distintas repeticiones del test.
  const bueno = e1rmDeTest({ peso_levantado: 100, reps_realizadas: 3, rm1_calculado: 110 });
  const malo = e1rmDeTest({ peso_levantado: 100, reps_realizadas: 20, rm1_calculado: 110 });
  ok(cerca(bueno.kg, 110 * 1.11), 'el test de 3 reps se corrige apenas (×1,11)');
  ok(cerca(malo.kg, 110 * 1.25), 'el de 20 reps se corrige más (×1,25)');
  ok(malo.kg > bueno.kg, 'Y EL DE 20 REPS TERMINA MÁS ALTO, porque su crudo estaba más subestimado');
  ok(bueno.porque && malo.porque, 'los dos dicen por qué');
  ok(/6 repeticiones o menos/.test(bueno.porque), 'y el motivo nombra la banda');

  // Un 1RM levantado de verdad no se corrige.
  const real = e1rmDeTest({ rm1_real: 120, reps_realizadas: 1, rm1_calculado: 0 });
  ok(real.kg === 120 && real.factor === 1, 'UN 1RM REAL NO SE CORRIGE: no es una estimación');
  ok(/no estimado/.test(real.porque), 'y lo dice');

  // Sin repeticiones no se puede saber cuánto corregir, pero el 1RM sigue
  // sirviendo. Devolver nada dejaba al motor sin ancla y el peso salía en
  // blanco: lo cazó qa/potencia.mjs.
  const sinReps = e1rmDeTest({ rm1_calculado: 135, rm1_real: 0 });
  ok(sinReps && sinReps.kg === 135,
    'UN TEST SIN REPETICIONES NO PIERDE EL ANCLA: se usa el 1RM sin corregir');
  ok(sinReps.factor === 1, 'sin factor, porque no se sabe cuál corresponde');
  ok(/no registra con cuántas repeticiones/.test(sinReps.porque), 'y lo dice');
  ok(e1rmDeTest({ rm1_calculado: 0, rm1_real: 0 }) === null,
    'pero un test sin 1RM ni repeticiones sí devuelve nada: no hay de dónde sacarlo');

  // En esta base rm1_real guarda 0 en lugar de vacío. Ese 0 no es un 1RM.
  const conCero = e1rmDeTest({ rm1_real: 0, rm1_calculado: 80, reps_realizadas: 10 });
  ok(conCero && cerca(conCero.kg, 80 * 1.09),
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
  const test = { peso_levantado: 40, reps_realizadas: 15, rm1_calculado: 60 }; // → 60×1.25 = 75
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

console.log('\n6. No se testea sobre un patrón mal ejecutado ni asimétrico');
{
  // Manu, 16/12: "la pantalla de fuerza no puede permitir aplicar un test a
  // alguien que tiene compensaciones marcadas o asimetrías grandes para el
  // mismo. O al menos debe sugerir no hacerlo hasta no corregir la técnica."
  const calidad = [
    { patron: 'Sentadilla', valor: 'Compensaciones marcadas', puntos: 1 },
    { patron: 'Bisagra de cadera', valor: 'Óptimo', puntos: 3 },
    { patron: 'Sentadilla a una pierna', valor: 'Inestable derecho', puntos: 2, lado: 'derecho' },
  ];
  const simetrico = { medido: true, difAntCm: 1.5, ladoCorto: 'derecho' };
  const asimetrico = { medido: true, difAntCm: 6, ladoCorto: 'izquierdo' };

  const sq = convieneTestear({ testId: 'squat', calidad, yBalance: simetrico });
  ok(sq.nivel === 'advierte', 'LA COMPENSACIÓN MARCADA DESACONSEJA el test de sentadilla');
  ok(!sq.testear, 'y lo dice como un no');
  ok(/compensación/i.test(sq.motivo), 'con el motivo: mediría la compensación, no la fuerza');
  ok(sq.queHacerEnLugar && /corregir la técnica/i.test(sq.queHacerEnLugar), 'Y QUÉ HACER EN SU LUGAR');
  ok(sq.señales.length > 0, 'con las señales concretas que lo dispararon');

  // La asimetría sola, sin compensación, también frena.
  const dl = convieneTestear({ testId: 'deadlift', calidad, yBalance: asimetrico });
  ok(dl.nivel === 'advierte', 'LA ASIMETRÍA SOLA TAMBIÉN DESACONSEJA, con la bisagra en óptimo');
  ok(/asimetría/i.test(dl.motivo) && dl.motivo.includes('6'), 'y nombra los centímetros medidos');
  ok(dl.motivo.includes(String(ASIMETRIA_CM)), 'y el umbral contra el que se compara');

  const dlOk = convieneTestear({ testId: 'deadlift', calidad, yBalance: simetrico });
  ok(dlOk.nivel === 'ok', 'con la bisagra óptima y sin asimetría, el peso muerto se testea');

  // No puede ejecutar: eso bloquea, no advierte.
  const noPuede = [{ patron: 'Sentadilla', valor: 'No puede realizarlo', puntos: 0 }];
  const bloq = convieneTestear({ testId: 'squat', calidad: noPuede, yBalance: simetrico });
  ok(bloq.nivel === 'bloquea', 'UN PATRÓN QUE NO PUEDE EJECUTAR BLOQUEA, no advierte');
  ok(/no ejecuta/i.test(bloq.motivo), 'y el motivo lo dice');

  // La asimetría del Y-Balance NO opina sobre tren superior: sería ruido.
  const pm = convieneTestear({ testId: 'press_mil', calidad, yBalance: asimetrico });
  ok(pm.nivel === 'ok', 'LA ASIMETRÍA DE PIERNAS NO FRENA UN PRESS MILITAR');
  ok(pm.sinCobertura, 'pero se marca que este control no puede opinar sobre tren superior');
  ok(/no mide ningún patrón de tren superior/.test(pm.nota || ''),
    'Y SE DICE, en lugar de dar un visto bueno que no tiene con qué respaldar');

  // Sin screening no se bloquea nada: no saber no es lo mismo que estar mal.
  const vacio = convieneTestear({ testId: 'squat', calidad: [], yBalance: null });
  ok(vacio.nivel === 'ok', 'sin screening cargado no se frena: no saber no es estar mal');

  // El mapa cubre los 7 tests que la base usa de verdad.
  ok(Object.keys(PATRON_DEL_TEST).length === 7, 'el mapa cubre los 7 tests reales');
  ok(Object.values(PATRON_DEL_TEST).every(v => v.tren === 'inferior' || v.tren === 'superior'),
    'y cada uno dice de qué tren es');

  const lista = patronesSinTest(calidad);
  ok(lista.length >= 1, 'lista los patrones que hoy no conviene testear');
  ok(lista.every(p => p.nivel === 'bloquea' || p.nivel === 'advierte'), 'cada uno con su gravedad');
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
  // Con la corrección remedida el 28/12: 44 × 1,25 = 55.
  const test = { peso_levantado: 33.5, reps_realizadas: 15, rm1_calculado: 44 };
  const r = e1rmDeTest(test);
  ok(cerca(r.kg, 55, 0.3), 'el test de 15 reps promedio pasa de 44 a 55 kg corregido');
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

console.log('\n9. El motor real: sugerirPeso con el 1RM corregido y el piso');
{
  // Esto NO prueba este archivo: prueba que el motor de carga de verdad
  // —sugerirPeso, en planificacion.js— esté usando lo de acá. Es la prueba que
  // importa, porque es el único lugar del que sale un kilo, y si el cableado
  // se corta, todo lo anterior queda decorativo.
  const { sugerirPeso } = await import('../src/planificacion.js');

  // El caso promedio de la base: test de sentadilla a 15 reps con 33,5 kg.
  const testMalo = [{ test_id: 'squat', test_nombre: 'Sentadilla trasera',
    peso_levantado: 33.5, reps_realizadas: 15, rm1_calculado: 44, rm1_real: 0,
    fecha: '2026-11-01', formula: 'epley_brzycki' }];

  const r = sugerirPeso('Sentadilla trasera con barra', testMalo, null, '10', {});
  ok(r.fuente === 'test', 'el motor ancla en el test');
  ok(r.rm1Crudo === 44, 'y reporta el 1RM crudo que traía el test');
  ok(r.factorCorreccion === 1.25, 'EL FACTOR DE LA BANDA BAJA LLEGA AL MOTOR (test de 15 reps)');
  ok(r.confianzaTest === 'baja', 'con la confianza marcada');
  ok(r.pesoSugerido > 44 * 0.75,
    `Y EL PESO SALE MÁS ALTO QUE CON EL CRUDO (${r.pesoSugerido} kg): el error iba para el lado liviano`);
  ok(/Corregido desde 44/.test(r.explicacion), 'y la explicación dice de dónde salió');
  ok(r.convieneRetestear, 'y que conviene retestear');

  // Con historia que demuestra más, la historia levanta el 1RM.
  const historia = [{ ejercicio_id: 'f01', peso_real: 80, reps_real: '10', updated_at: '2026-12-01' }];
  const r2 = sugerirPeso('Sentadilla trasera con barra', testMalo, null, '10',
    { exId: 'f01', historial: historia });
  ok(r2.pisoHistoria, 'EL PISO DE LA PROPIA HISTORIA LLEGA AL MOTOR');
  ok(r2.pisoHistoria.peso === 80 && r2.pisoHistoria.reps === 10, 'y nombra la serie que lo fijó');
  ok(r2.pesoSugerido > r.pesoSugerido, 'con un peso más alto que el del test solo');
  ok(/ya levantó/.test(r2.explicacion), 'y la explicación dice que sale de lo que ya levantó');

  // Un test bueno no se toca.
  const testBueno = [{ test_id: 'squat', test_nombre: 'Sentadilla trasera',
    peso_levantado: 100, reps_realizadas: 3, rm1_calculado: 110, rm1_real: 0,
    fecha: '2026-12-01', formula: 'epley_brzycki' }];
  const r3 = sugerirPeso('Sentadilla trasera con barra', testBueno, null, '5', {});
  ok(r3.factorCorreccion === 1.11, 'un test de 3 reps se corrige apenas');
  ok(r3.confianzaTest === 'alta', 'y queda marcado como de confianza alta');
  ok(!r3.convieneRetestear, 'y no pide retestear');

  // Lo que ya funcionaba sigue funcionando.
  ok(sugerirPeso('Plancha frontal', testBueno, null, '30 seg', {}).pesoSugerido === null,
    'un ejercicio por tiempo sigue sin llevar kilos');
  ok(sugerirPeso('Sentadilla trasera con barra', [], null, '10', {}).pesoSugerido === null ||
     sugerirPeso('Sentadilla trasera con barra', [], null, '10', {}).fuente === 'sin_base',
    'y sin test, sin historia y sin peso corporal no inventa un número');
}

console.log(fallos === 0 ? '\n✅ cargas: todo pasa\n' : `\n❌ cargas: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

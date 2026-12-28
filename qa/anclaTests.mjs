// qa/anclaTests.mjs — QUE UN TEST PROPIO DEL GIMNASIO ANCLE IGUAL QUE UNO ESTÁNDAR
//
// Manu, 28/12, sobre Fernanda San Martin: "se testeó ese mismo ejercicio y ni
// así me da el peso sugerido validado por el test".
//
// Era cierto, y no era el modelo de carga. El motor buscaba el test con
// `test_id === 'squat'`; el de Fernanda está guardado como `ct1`, que es el
// hueco de test a medida, con el nombre "Sentadillas Súper Squat". Nunca
// coincidía.
//
// EL TAMAÑO DEL AGUJERO, MEDIDO SOBRE LA BASE EL 28/12: 72 de 539 tests son
// propios, repartidos en 42 de los 75 socios con test. Diecisiete socios no
// tienen test estándar de sentadilla y sí uno propio: para ellos TODO el tren
// inferior estaba sin ancla.
//
// Lo que esta prueba cuida, en orden de lo que cuesta si falla:
//
// 1. QUE EL TEST PROPIO ANCLE. Es el caso de Fernanda y de otros 41 socios.
// 2. QUE EL CASO COMÚN DÉ EL NÚMERO EXACTO. Cuando el ejercicio que se
//    prescribe es el mismo que se testeó, el coeficiente entra y sale: el peso
//    tiene que salir del 1RM medido, sin desvío por conversión.
// 3. QUE UN TEST ESTÁNDAR LE GANE A UNO PROPIO. El estándar es medida directa;
//    el propio pasa por una división que agranda el error.
// 4. QUE LA CONFIANZA BAJE CUANDO HAY CONVERSIÓN. Un jalón convertido a
//    dominada no puede presentarse con la misma confianza que una dominada.
// 5. QUE EL FRENO DE TÉCNICA TAMBIÉN MIRE LOS TESTS PROPIOS. Es donde más hace
//    falta: la mayoría de los tests de pierna de esta base son propios.
import { anclaParaTest, esTestEstandar, testEstandarDe, convieneTestear, e1rmDeTest } from '../src/cargas.js';
import { sugerirPeso } from '../src/planificacion.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };
const cerca = (a, b, tol = 0.6) => a != null && b != null && Math.abs(a - b) <= tol;

// El test real de Fernanda San Martin, copiado de la base el 28/12:
// ct1 "Sentadilla súper squat", 50 kg × 15 reps, rm1_calculado 66, rm1_real 0.
const FERNANDA_CT1 = {
  test_id: 'ct1', test_nombre: 'Sentadillas Súper Squat', fecha: '2026-12-22',
  peso_levantado: '50', reps_realizadas: 15, rm1_calculado: '66', rm1_real: '0',
  peso_corporal: '71', formula: 'epley_brzycki',
};

console.log('\n1. Un test propio del gimnasio ancla su patrón');
{
  ok(esTestEstandar('squat') === true, 'squat es un test estándar');
  ok(esTestEstandar('ct1') === false, 'ct1 no lo es: es un hueco de test a medida');
  ok(testEstandarDe('ct1', 'Sentadillas Súper Squat') === 'squat',
    'un ct1 llamado "Sentadillas Súper Squat" se resuelve al patrón de sentadilla');
  ok(testEstandarDe('ct1', '') === null,
    'y sin nombre no se resuelve a nada: no se adivina el patrón');

  const a = anclaParaTest({ tests: [FERNANDA_CT1], testId: 'squat' });
  ok(a !== null, 'el test de Fernanda ancla la sentadilla aunque esté guardado como ct1');
  ok(a && a.via === 'propio', 'y queda marcado como test propio, no como el estándar');
  ok(a && a.coefTest === 1, 'con coeficiente 1: el Súper Squat es el mismo patrón, sin conversión');
  ok(a && a.porque && /Sentadillas Súper Squat/.test(a.porque),
    'y dice de qué test salió, con su nombre');
}

console.log('\n2. Ningún ancla sale de un patrón que no es el suyo');
{
  ok(anclaParaTest({ tests: [FERNANDA_CT1], testId: 'bench' }) === null,
    'una sentadilla no ancla un press de banca');
  const jalon = { test_id: 'ct2', test_nombre: 'Jalón al pecho prono', fecha: '2026-12-22',
    peso_levantado: '30', reps_realizadas: 12, rm1_calculado: '43', rm1_real: '0' };
  ok(anclaParaTest({ tests: [jalon], testId: 'squat' }) === null,
    'un jalón no ancla la sentadilla');
  ok(anclaParaTest({ tests: [jalon], testId: 'pull_ups' }) !== null,
    'pero sí ancla la tracción vertical');
  const raro = { test_id: 'ct3', test_nombre: 'Equilibrio en una pierna', fecha: '2026-12-22',
    peso_levantado: '0', reps_realizadas: 10, rm1_calculado: '0', rm1_real: '0' };
  ok(anclaParaTest({ tests: [raro], testId: 'squat' }) === null,
    'un test propio sin carga ni patrón reconocible no ancla nada: mejor sin número que con uno falso');
}

console.log('\n3. El caso común no pierde nada en la conversión');
{
  // Fernanda, "Sentadillas en Super Squat": el mismo ejercicio que testeó.
  // El coeficiente del ejercicio (1,00) y el del test (1,00) se cancelan, así
  // que el 1RM que se usa tiene que ser EXACTAMENTE el del test corregido.
  const e = e1rmDeTest(FERNANDA_CT1);
  const s = sugerirPeso('Sentadillas en Super Squat', [FERNANDA_CT1], { reps: '10-12' }, null,
    { pesoCorporal: '71', sexo: 'f', historial: [] });
  ok(s.fuente === 'test', 'el peso sale del test, no de la estimación conservadora');
  ok(cerca(s.rm1Test, e.kg), `y el 1RM usado es el del test corregido (${Math.round(e.kg)} kg), sin desvío`);
  ok(s.pesoSugerido > 0, 'hay un peso en kilos, que es lo que faltaba');
  ok(s.anclaVia === 'propio' && /Súper Squat/.test(s.anclaNombre || ''),
    'y la sugerencia dice que el ancla es su propio test');
  ok(/test propio/.test(s.explicacion || ''),
    'la explicación lo aclara, para no confundirlo con la sentadilla con barra');
}

console.log('\n4. Antes de este arreglo no había peso — esta es la regresión que cuida');
{
  // La condición exacta que fallaba: ningún test con test_id === 'squat'.
  const soloCustom = [FERNANDA_CT1];
  const s = sugerirPeso('Sentadillas en Super Squat', soloCustom, { reps: '10-12' }, null,
    { pesoCorporal: '71', sexo: 'f', historial: [] });
  ok(s.fuente !== 'estimacion',
    'con un test propio cargado ya no se cae a la estimación por peso corporal');
  ok(s.fuente !== 'sin_base', 'ni se queda sin base');
}

console.log('\n5. Un test estándar le gana a uno propio del mismo patrón');
{
  const estandar = { test_id: 'squat', test_nombre: 'Sentadilla trasera con barra', fecha: '2026-12-01',
    peso_levantado: '60', reps_realizadas: 5, rm1_calculado: '68', rm1_real: '0' };
  const a = anclaParaTest({ tests: [FERNANDA_CT1, estandar], testId: 'squat' });
  ok(a && a.via === 'directo',
    'aunque el propio sea más reciente, manda el estándar: es medida directa del patrón');
  const a2 = anclaParaTest({ tests: [estandar], testId: 'squat' });
  ok(a2 && a2.coefTest === 1 && a2.via === 'directo', 'y solo, también');
}

console.log('\n6. La conversión baja la confianza, no la mantiene');
{
  // Un jalón de 12 reps: confianza 'baja' por reps. Convertido a dominada
  // (coef 0,75) no puede quedar igual que una dominada medida.
  const jalon = { test_id: 'ct1', test_nombre: 'Jalón al pecho prono', fecha: '2026-12-22',
    peso_levantado: '30', reps_realizadas: 5, rm1_calculado: '34', rm1_real: '0' };
  const a = anclaParaTest({ tests: [jalon], testId: 'pull_ups' });
  const directo = e1rmDeTest(jalon);
  ok(directo.confianza.k === 'alta', 'el test en sí es de confianza alta: 5 repeticiones');
  ok(a && a.confianza.k !== 'alta',
    'pero convertido a dominada baja un escalón: dividir por 0,75 agranda el error');
  ok(a && a.kg > directo.kg, 'y el ancla queda por encima del jalón, que es lo que la división hace');
  ok(a && /conversión/.test(a.porque), 'y lo dice en el porqué, no en silencio');
}

console.log('\n7. El freno de técnica también mira los tests propios');
{
  const calidadMala = [{ patron: 'Sentadilla', valor: 'compensaciones marcadas' }];
  // Antes del 28/12 esto devolvía 'ok' porque PATRON_DEL_TEST no tiene 'ct1'.
  const v = convieneTestear({ testId: 'ct1', nombre: 'Sentadillas Súper Squat', calidad: calidadMala });
  ok(v.nivel !== 'ok',
    'una sentadilla con compensaciones marcadas frena también si el test es propio');
  const vEstandar = convieneTestear({ testId: 'squat', calidad: calidadMala });
  ok(v.nivel === vEstandar.nivel,
    'y frena igual que si el test fuera el estándar: el patrón es el mismo');
  const vSinNombre = convieneTestear({ testId: 'ct1', calidad: calidadMala });
  ok(vSinNombre.nivel === 'ok',
    'sin nombre no puede saber el patrón, y no finge un veredicto que no tiene');
}

console.log(fallos === 0 ? '\n✓ Los tests propios anclan igual que los estándar\n' : `\n✗ ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

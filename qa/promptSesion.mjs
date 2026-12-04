// qa/promptSesion.mjs — LA IA NO ESCRIBE LO QUE LA APP YA ESCRIBE
//
// ═══════════════════════════════════════════════════════════════════════════
// LO QUE MANU REPORTÓ EL 04/12/2026: "no anda el de construcción de entrenos"
//
// REPRODUCIDO EN PRODUCCIÓN, EN SU NAVEGADOR:
//   truncado: true · 96 segundos · "Unterminated string in JSON"
//   cortaba justo en medio de una anotación:
//   {"exId":"ex_9","anotacion":"Press francés con barra EZ: acostado en ban
//
// LA CAUSA, Y NO ERA EL TECHO
// El prompt le pedía a la IA una "indicación técnica" por ejercicio, y la IA
// escribía el procedimiento completo: posición, ejecución, claves, qué evitar.
// Con 12-36 ejercicios por sesión, eso es la mayor parte de la respuesta.
//
// Y LA APP YA LO ESCRIBE SOLA. App.jsx línea 4190:
//   anotacion: e.anotacion || describirEjercicio(ex, params)
// Lo arma de la ficha del ejercicio, igual siempre. Pedírselo a la IA era
// pagar por duplicado algo que además sale peor: la IA improvisa cada vez y
// describirEjercicio es consistente.
//
// Subir el techo habría tapado el síntoma. El arreglo es dejar de pedir lo
// que ya tenemos.
import { armarPromptSesion } from '../src/promptSesion.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };
const plano = (t) => String(t).replace(/\s+/g, ' ');

const P = armarPromptSesion({
  cliente: { nombre: 'Ana', nivel: 'activa', objetivo: 'fuerza' },
  exs: [{ id: 'f01', nombre: 'Sentadilla', bloque: 'fuerza', patron: 'rodilla', equipo: 'barra' }],
});
const T = plano(P);

console.log('\n1. LA ANOTACIÓN ES EL AJUSTE DEL CLIENTE, NO EL MANUAL DEL EJERCICIO');
{
  ok(/LA "anotacion" NO ES LA DESCRIPCIÓN DEL EJERCICIO/.test(T),
    'EL CONTROL DE FONDO: el prompt dice explícitamente que la anotación NO es la descripción del ejercicio');
  ok(/La app ya escribe sola, para cada ejercicio, su procedimiento completo/.test(T),
    'y le explica que la app ya lo escribe sola, que es el dato que la IA no podía adivinar');
  ok(/ocupás todo el presupuesto de la respuesta, el JSON vuelve cortado/.test(T),
    'con la consecuencia dicha: si lo repite, el JSON vuelve cortado y la sesión no se puede usar');
  ok(/máximo quince palabras/.test(T), 'la anotación tiene tope de quince palabras');
  ok(/dejala vacía/.test(T),
    'y puede ir vacía: forzar una nota donde no hay nada que decir es lo que llena las sesiones de relleno');
  ok(/"anotacion": ""/.test(P),
    'el ejemplo del JSON la muestra VACÍA, que es lo que más pesa: un ejemplo lleno invita a llenarla');
  ok(!/indicación técnica breve, específica para este cliente/.test(T),
    'y ya no queda el texto viejo que pedía "indicación técnica", que es lo que la IA leía como "escribí el procedimiento"');
}
{
  ok(/sin pasar de 90° por el hombro/.test(T),
    'con ejemplos de lo que SÍ es un ajuste del cliente, en lugar de solo decir qué no hacer');
}

console.log('\n2. Lo que el prompt ya hacía bien sigue igual');
{
  ok(/"exId": "id_exacto_de_ese_bloque"/.test(T), 'sigue exigiendo el id exacto del catálogo');
  ok(/f01/.test(P), 'y el catálogo viaja con sus ids');
  ok(/"razonamiento"/.test(T), 'y sigue pidiendo el razonamiento de la sesión');
  ok(/"series"/.test(T) && /"rpe"/.test(T) && /"tempo"/.test(T), 'con los parámetros de carga completos');
}

console.log(fallos === 0 ? '\n✅ prompt de sesión: todo pasa\n' : `\n❌ prompt de sesión: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

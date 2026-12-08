// qa/guardado.mjs — UN GUARDADO QUE FALLA TIENE QUE DECIRLO
//
// ═══════════════════════════════════════════════════════════════════════════
// LO QUE MANU REPORTÓ (08/12/2026, con el build recién subido)
// "Cuando se configuran las sesiones del plan, no se guarda la grilla de
// sesiones."
//
// LA CAUSA, MEDIDA
// La grilla mandaba `consultas_por_fase`, una columna que NUNCA existió en
// fisio_planes_clinicos. PostgREST rechaza la fila ENTERA con un 400, así que
// tampoco entraba `sesiones_plan`. La promesa se rechazaba y no la agarraba
// nadie: el botón parecía no hacer nada.
//
// Venía del primer día del archivo, no del rediseño. Lo que lo volvió
// invisible durante semanas no fue el error: fue que nadie lo mostrara.
//
// EL CONTROL QUE MÁS IMPORTA, EN EL PUNTO 1: que el mensaje diga QUÉ COLUMNA
// y, sobre todo, que avise que NO SE GUARDÓ NADA — no solo ese campo. Un
// usuario que cree que se guardó a medias sigue trabajando sobre algo que no
// existe.
import { explicarErrorDeGuardado } from '../src/erroresDeGuardado.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

console.log('\n1. Una columna que no existe: el error real de PostgREST');
{
  // El mensaje tal como lo devuelve PostgREST (PGRST204).
  const real = { message: "Could not find the 'consultas_por_fase' column of 'fisio_planes_clinicos' in the schema cache", code: 'PGRST204' };
  const t = explicarErrorDeGuardado(real, 'el plan clínico');
  ok(/consultas_por_fase/.test(t), 'nombra la columna que falta');
  ok(/No se guardó nada/.test(t), 'DICE QUE NO SE GUARDÓ NADA, que es lo que nadie sabía');
  ok(/fila entera/.test(t), 'y explica por qué: se rechaza la fila entera');
  ok(/plan clínico/.test(t), 'y dónde pasó');
  ok(!/schema cache|PGRST/.test(t), 'sin jerga: el que lo lee no es programador');

  const otra = { message: 'column "rango_lesion" does not exist' };
  ok(/rango_lesion/.test(explicarErrorDeGuardado(otra)), 'también entiende la otra forma del mismo error (42703)');
}

console.log('\n2. Los otros errores que de verdad aparecen');
{
  ok(/ya existe/.test(explicarErrorDeGuardado({ message: 'duplicate key value violates unique constraint' })),
    'clave duplicada');
  ok(/no permite escribir/.test(explicarErrorDeGuardado({ message: 'new row violates row-level security policy' })),
    'permisos de la base');
  ok(/neural_irradiacion/.test(explicarErrorDeGuardado({ message: 'new row violates check constraint "neural_irradiacion"' })),
    'una regla de validación, nombrándola: el check de irradiación que agregamos el 27/11');
  ok(/no hubo conexión/.test(explicarErrorDeGuardado({ message: 'TypeError: Failed to fetch' })),
    'y la caída de red, que no es culpa de nadie');
}

console.log('\n3. Nunca devuelve algo ilegible');
{
  ['', null, undefined, {}, 'texto suelto', { message: '' }].forEach(e => {
    const t = explicarErrorDeGuardado(e);
    ok(typeof t === 'string' && t.length > 10 && !/undefined|\[object/.test(t),
      `con ${JSON.stringify(e)} devuelve una frase y no "undefined"`);
  });
}

console.log(fallos === 0 ? '\n✅ avisos de guardado: todo pasa\n' : `\n❌ avisos de guardado: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

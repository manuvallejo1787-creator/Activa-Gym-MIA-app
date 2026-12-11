// qa/pantallaCuestionario.mjs — EL CUESTIONARIO, DIBUJADO DE VERDAD
//
// Las dos pantallas en blanco de esta semana salieron de un campo que el dato
// no traía, y ningún control las vio. Este arnés dibuja el cuestionario con
// react-dom/server: si una pregunta no aparece, o si aparece un puntaje que
// no se puede sostener, falla acá.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { renderToString } from 'react-dom/server';
import React from 'react';
import { CUESTIONARIOS, ESCALA } from '../src/cuestionarios.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

const dir = 'node_modules/.cache/qa-cuestionario';
mkdirSync(dir, { recursive: true });
const salida = join(dir, 'Cuestionario.mjs');
execFileSync('node_modules/.bin/esbuild', ['src/Cuestionario.jsx', '--bundle', '--format=esm',
  '--jsx=automatic', '--external:react', '--external:react-dom', '--log-level=error',
  '--outfile=' + salida]);
const { Cuestionario } = await import('../' + salida);

const limpio = (h) => h.replace(/<!--\s*-->/g, '');
const dibujar = (props) => {
  try { return { html: limpio(renderToString(React.createElement(Cuestionario, props))), error: null }; }
  catch (e) { return { html: '', error: e }; }
};

console.log('\n1. Las preguntas aparecen — las cuatro escalas');
for (const [clave, c] of Object.entries(CUESTIONARIOS)) {
  const r = dibujar({ clave, respuestas: {}, onCambio: () => {} });
  ok(!r.error, `${clave}: se dibuja` + (r.error ? ': ' + r.error.message : ''));
  // CADA ítem tiene que estar en la pantalla. Es literalmente lo que Manu
  // reportó que falta: "siguen sin aparecer las preguntas".
  const faltantes = c.items.filter(it => !r.html.includes(it.texto.slice(0, 40)));
  ok(faltantes.length === 0,
    `  y SUS ${c.items.length} PREGUNTAS ESTÁN EN PANTALLA (faltan: ${faltantes.length})`);
  // Y cada una con su escala de respuesta cargable, no un campo libre.
  // LAS PUNTUACIONES POSIBLES CON SU SIGNIFICADO, A LA VISTA (10/12/2026)
  // Manu: "que aparezcan las preguntas, las puntuaciones posibles con sus
  // significados (…) todo en la misma pantalla. Es una pérdida de tiempo
  // andar buscando todo en otro sitio". Estaban en un desplegable: había que
  // abrirlo para saber qué significaba cada número.
  const esc0 = ESCALA[c.items[0].escala];
  ok(!/<select/.test(r.html),
    `  SIN desplegables: la escala no se esconde detrás de un clic`);
  ok((r.html.match(/<button/g) || []).length >= c.items.length * esc0.opciones.length,
    `  cada pregunta con sus ${esc0.opciones.length} opciones como botones visibles`);
  // Y el SIGNIFICADO de cada puntuación, no sólo el número.
  ok(esc0.opciones.every(o => r.html.includes(o.label)),
    `  y el significado de cada puntuación escrito al lado del número (${esc0.opciones.map(o => o.v + '=' + o.label).join(', ')})`);
  ok(r.html.includes('Sin puntaje'),
    `  y sin responder nada dice "Sin puntaje", no un número`);
}

console.log('\n2. La cuenta automática aparece en pantalla');
{
  const qd = CUESTIONARIOS.quickdash;
  const todo5 = Object.fromEntries(qd.items.map(i => [i.id, 5]));
  const r = dibujar({ clave: 'quickdash', respuestas: todo5, onCambio: () => {} });
  ok(r.html.includes('100'), 'el puntaje calculado se muestra (100)');
  ok(r.html.includes('Discapacidad severa'), 'con su interpretación');
  ok(r.html.includes('más alto = peor'), 'y para qué lado es peor, que es lo que se malinterpreta');
  ok(!r.html.includes('Sin puntaje'), 'y ya no dice "Sin puntaje"');

  // Incompleto: NUNCA un número.
  const casi = { ...todo5 }; delete casi.qd1; delete casi.qd2;
  const r2 = dibujar({ clave: 'quickdash', respuestas: casi, onCambio: () => {} });
  ok(r2.html.includes('Sin puntaje') && /faltan/i.test(r2.html),
    'CON 9 DE 11 NO MUESTRA PUNTAJE: dice cuántas faltan, no un parcial');
  // Lo que importa no es que no aparezca el texto "100" —el CSS de la barra
  // de progreso lo tiene— sino que NO se dibuje ninguna interpretación: un
  // "Discapacidad severa" sobre un cuestionario incompleto es el dato falso.
  const ETIQUETAS = ['Casi normal', 'Discapacidad leve', 'Discapacidad moderada', 'Discapacidad severa'];
  ok(ETIQUETAS.every(e => !r2.html.includes(e)),
    '  y NINGUNA interpretación: "Discapacidad severa" sobre un cuestionario incompleto es un dato falso');
}

console.log('\n3. El KOOS muestra sus tres dominios');
{
  const k = CUESTIONARIOS.koos12;
  const mix = { ...Object.fromEntries(k.items.map(i => [i.id, 0])), k9: 4, k10: 4, k11: 4, k12: 4 };
  const r = dibujar({ clave: 'koos12', respuestas: mix, onCambio: () => {} });
  ok(r.html.includes('Dolor') && r.html.includes('Función') && r.html.includes('Calidad de vida'),
    'los tres dominios en pantalla');
  ok(r.html.includes('más alto = mejor'),
    'y avisa que acá más alto es MEJOR, al revés del QuickDASH');
  // Un dominio sin suficientes respuestas: explica, no inventa.
  const flaco = { k1: 0, k5: 0, k6: 0, k9: 0, k10: 0 };
  const r2 = dibujar({ clave: 'koos12', respuestas: flaco, onCambio: () => {} });
  ok(/al menos 2/i.test(r2.html), 'y un dominio con un solo ítem explica qué falta');
}

console.log('\n4. La comparación con la toma anterior');
{
  const qd = CUESTIONARIOS.quickdash;
  const todo = (v) => Object.fromEntries(qd.items.map(i => [i.id, v]));
  const r = dibujar({ clave: 'quickdash', respuestas: todo(1), tomaAnterior: todo(5), onCambio: () => {} });
  ok(r.html.includes('100 → 0'), 'muestra de cuánto a cuánto');
  ok(/umbral clínico/.test(r.html), 'y si el cambio supera el umbral del instrumento');

  // El caso que importa: un cambio chico NO se presenta como mejoría.
  const chico = dibujar({ clave: 'quickdash', respuestas: { ...todo(3), qd1: 1 },
    tomaAnterior: todo(3), onCambio: () => {} });
  ok(/error de medición/.test(chico.html),
    'UN CAMBIO DE 4,5 PUNTOS SE DECLARA RUIDO EN PANTALLA, no mejoría');
}

console.log('\n5. Lo que hay que bajar de la fuente');
{
  const r = dibujar({ clave: 'quickdash', respuestas: {}, onCambio: () => {} });
  ok(r.html.includes('dash.iwh.on.ca'),
    'la pantalla dice de dónde bajar la redacción oficial en español: lo de acá son descriptores');
  ok(r.html.includes('11 ítems'), 'y qué versión es, porque un QuickDASH no se compara con un DASH');
}

console.log(fallos === 0 ? '\n✅ pantalla del cuestionario: todo pasa\n'
  : `\n❌ pantalla del cuestionario: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

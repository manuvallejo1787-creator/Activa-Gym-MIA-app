// qa/modelos.mjs — QUÉ MODELO ATIENDE CADA TAREA
//
// ═══════════════════════════════════════════════════════════════════════════
// EL CAMBIO DEL 04/12/2026
// Hasta hoy los cinco llamados a la IA iban a claude-sonnet-4-6, una
// generación atrás de lo disponible. Manu preguntó si convenía pasar a Opus.
//
// LA RESPUESTA NO FUE "SÍ A TODO"
// Opus cuesta $5/$25 por millón de tokens contra $2/$10 de Sonnet 5. En el
// razonamiento clínico eso es trivial: se arman pocos planes por semana y
// cada uno cuesta centavos. Pero el generador de sesiones del gimnasio corre
// para 92 clientes: mandarlo a Opus multiplica la factura sin mejorar nada,
// porque armar una rutina desde un catálogo con reglas dadas no es razonar un
// caso clínico.
//
// EL CONTROL QUE MÁS IMPORTA ESTÁ EN EL BLOQUE 3: que la función NUNCA acepte
// el nombre del modelo desde el navegador. Si lo aceptara, cualquiera que
// abra la consola puede pedir el modelo más caro que exista y lo paga esta
// cuenta.
import fs from 'node:fs';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };
const api = fs.readFileSync('api/claude.js', 'utf8');
const ai  = fs.readFileSync('src/AIActiva.jsx', 'utf8');

console.log('\n1. CADA TAREA CON SU MODELO');
{
  const esperado = {
    razonamiento_clinico: 'claude-opus-5',
    analisis_evaluacion:  'claude-opus-5',
    plan_rehab:           'claude-opus-5',
    sesion_gym:           'claude-sonnet-5',
    nutricion:            'claude-sonnet-5',
  };
  for (const [tarea, modelo] of Object.entries(esperado)) {
    ok(new RegExp(`${tarea}:\\s*"${modelo}"`).test(api), `${tarea} → ${modelo}`);
  }
  // Se mira el CÓDIGO, no los comentarios: el modelo viejo se nombra a
  // propósito en el comentario que explica por qué se cambió, y una prueba que
  // no distingue las dos cosas obliga a borrar la explicación para pasar.
  const codigoApi = api.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
  ok(!/claude-sonnet-4-6/.test(codigoApi),
    'ningún modelo de la generación anterior queda en el código (el comentario que lo nombra explica el cambio y se respeta)');
  ok(/claude-sonnet-4-6/.test(api),
    'y la explicación de por qué se cambió sigue escrita, que es lo que evita que alguien lo revierta sin saber');
}
{
  // Opus donde hay un paciente del otro lado y una hipótesis que puede estar
  // mal. Sonnet donde hay que elegir bien dentro de reglas ya escritas.
  const opus = Object.entries({
    razonamiento_clinico:1, analisis_evaluacion:1, plan_rehab:1,
  }).filter(([t]) => new RegExp(`${t}:\\s*"claude-opus`).test(api)).length;
  ok(opus === 3, `las ${opus} tareas clínicas van a Opus`);
  const sonnet = ['sesion_gym','nutricion']
    .filter(t => new RegExp(`${t}:\\s*"claude-sonnet`).test(api)).length;
  ok(sonnet === 2, `y las ${sonnet} de generación rutinaria a Sonnet, que igual es un salto de generación`);
}

console.log('\n2. LOS CINCO LLAMADOS DECLARAN SU TAREA');
{
  // `await callClaude(` son los LLAMADOS; `async function callClaude(` es la
  // definición. Contarlos juntos daba un falso negativo eterno.
  const llamados = [...ai.matchAll(/await callClaude\([\s\S]{0,400}?\)\s*;/g)].map(m => m[0]);
  const conTarea = llamados.filter(l => /,\s*'[a-z_]+'\s*\)/.test(l));
  ok(llamados.length === 5, `hay ${llamados.length} llamados a la IA en la app`);
  ok(conTarea.length === llamados.length,
    `los ${conTarea.length} declaran su tarea (sin eso caerían al modelo por defecto sin que nadie lo note)`);
  // El nombre de la tarea es lo ÚLTIMO antes del paréntesis que cierra, así
  // que se lee desde el final del llamado. Leyéndolo desde el principio con un
  // tope de caracteres, los llamados largos quedaban cortados: capturaba
  // "rehab" en vez de "plan_rehab" — y la prueba PASABA igual, porque "rehab:"
  // es un pedazo de "plan_rehab:" en la lista del servidor. Un control que se
  // puede aprobar con media palabra no controla nada.
  // El nombre de la tarea puede venir seguido de un tope de tiempo opcional:
  //   callClaude(p, 4000, 'razonamiento_clinico')
  //   callClaude(p, 4000, 'razonamiento_clinico', 150)
  // La primera versión exigía el paréntesis PEGADO al nombre y dejó de ver el
  // llamado del razonador en cuanto se le agregó el tope. El arnés lo cazó al
  // instante, que es para lo que está.
  const declaradas = [...new Set(llamados.map(l => (l.match(/,\s*'([a-z_]+)'\s*(?:,\s*\d+\s*)?\)\s*;$/) || [])[1]).filter(Boolean))];
  const enLista = declaradas.filter(t => new RegExp(`^\\s{6}${t}:\\s*"claude-`, 'm').test(api));
  ok(declaradas.length === 5 && declaradas.length === enLista.length,
    `EL CONTROL QUE EVITA UN RUTEO FANTASMA: las ${declaradas.length} tareas que la app nombra existen EXACTAS en la lista del servidor (${declaradas.join(', ')})`);
  ok(declaradas.includes('plan_rehab') && declaradas.includes('razonamiento_clinico'),
    'las dos del razonador clínico entre ellas, con su nombre completo');
}

console.log('\n3. EL NAVEGADOR NO ELIGE EL MODELO — esto es dinero');
{
  ok(!/req\.body[\s\S]{0,120}\bmodel\b/.test(api),
    'LA PUERTA QUE QUEDA CERRADA: la función NO lee `model` del cuerpo del pedido');
  ok(/const MODELOS = \{/.test(api) && /MODELOS\[tarea\]/.test(api),
    'el modelo sale de una lista blanca del servidor, indexada por el nombre de la tarea');
  ok(/MODELOS\[tarea\] \|\| "claude-sonnet-5"/.test(api),
    'y una tarea desconocida cae al modelo BARATO, no al caro: equivocarse tiene que costar poco');
  ok(!/model:\s*req\.body/.test(api) && !/model:\s*".*4-6"/.test(api),
    'y no hay forma de que un nombre de modelo llegue desde afuera');
  // Se mira la función ENTERA, no los primeros N caracteres: la primera
  // versión cortaba a 700 y dejó de ver el `tarea,` en cuanto la función
  // creció con el límite de tiempo. Una ventana de tamaño fijo sobre código
  // que cambia es una prueba con fecha de vencimiento.
  const ini = ai.indexOf('async function callClaude');
  const cuerpo = ai.slice(ini, ai.indexOf('\n}', ini));
  ok(/tarea,/.test(cuerpo), 'del lado del navegador viaja el NOMBRE DE LA TAREA');
  ok(!/\bmodel\b/.test(cuerpo), 'y nunca el del modelo: el navegador no elige qué se paga');
}

console.log('\n3b. LA RUEDA ETERNA — un pedido que no vuelve tiene que cortar');
{
  // Manu, 04/12: "la IA no responde". Medido: respondía a los 87 segundos.
  // Sin corte, un pedido que de verdad se cuelga deja la rueda girando para
  // siempre, y no hay forma de distinguir una cosa de la otra.
  const ini = ai.indexOf('async function callClaude');
  const cuerpo = ai.slice(ini, ai.indexOf('\n}', ini));
  ok(/AbortController/.test(cuerpo) && /signal: corte\.signal/.test(cuerpo),
    'el pedido se puede cortar');
  ok(/topeSeg = 150/.test(cuerpo), 'con un tope por defecto de 150 segundos, holgado sobre los 87 medidos');
  ok(/AbortError/.test(cuerpo) && /no respondió en/.test(cuerpo),
    'y al cortar devuelve un mensaje que se entiende, no un error del navegador');
  ok(/clearTimeout\(reloj\)/.test(cuerpo) && /finally/.test(cuerpo),
    'y el reloj se limpia siempre, también cuando la respuesta llega bien: si no, cada llamado deja un temporizador vivo');
}

console.log('\n4. La API key sigue donde tiene que estar');
{
  ok(/process\.env\.ANTHROPIC_API_KEY/.test(api), 'la clave vive en el entorno del servidor');
  ok(!/sk-ant/.test(api) && !/sk-ant/.test(ai), 'y no hay ninguna clave escrita en el código');
  ok(/req\.method !== "POST"/.test(api), 'y la función solo acepta POST');
}

console.log(fallos === 0 ? '\n✅ ruteo de modelos: todo pasa\n' : `\n❌ ruteo de modelos: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

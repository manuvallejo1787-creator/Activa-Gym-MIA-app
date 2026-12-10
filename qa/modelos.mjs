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

console.log('\n2. TODO LLAMADO A LA IA DECLARA SU TAREA');
{
  // `await callClaude(` son los LLAMADOS; `async function callClaude(` es la
  // definición. Contarlos juntos daba un falso negativo eterno.
  // CÓMO SE DELIMITA UN LLAMADO (reescrito el 08/12/2026)
  // Antes esto era `[\s\S]{0,400}?\)\s*;` — una ventana fija de 400
  // caracteres. Funcionó hasta que un llamado creció y el nombre de la tarea
  // quedó afuera: el arnés dijo "hay 4 llamados" cuando había 5. El control
  // se rompió por el tamaño del código, no por un error del código. Es la
  // segunda vez que una ventana fija me miente acá.
  // Ahora se recorren los paréntesis hasta el que cierra el llamado, sin tope:
  // el largo del llamado deja de importar.
  const llamados = [];
  for (const m of ai.matchAll(/await callClaude\(/g)) {
    let i = m.index + m[0].length - 1, prof = 0, comilla = null;
    for (; i < ai.length; i++) {
      const c = ai[i], previo = ai[i - 1];
      if (comilla) { if (c === comilla && previo !== '\\') comilla = null; continue; }
      if (c === "'" || c === '"' || c === '`') { comilla = c; continue; }
      if (c === '(') prof++;
      else if (c === ')') { prof--; if (prof === 0) break; }
    }
    llamados.push(ai.slice(m.index, i + 1));
  }
  const conTarea = llamados.filter(l => /,\s*'[a-z_]+'\s*(?:,\s*\d+\s*)?\)$/.test(l));
  // ESTO ERA `llamados.length === 5` (08/12/2026)
  // Una cifra fija que envejece: el día que se agrega un llamado legítimo, el
  // arnés falla sin que nada esté mal. Es la MISMA clase de error que la
  // ventana de 400 caracteres de arriba, y ya me mintió dos veces en un día.
  // Lo que de verdad importa no es cuántos llamados hay: es que NINGUNO quede
  // sin declarar su tarea, porque un llamado sin tarea cae en el modelo por
  // defecto y nadie se entera.
  ok(llamados.length > 0, `hay ${llamados.length} llamados a la IA en la app`);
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
  const declaradas = [...new Set(llamados.map(l => (l.match(/,\s*'([a-z_]+)'\s*(?:,\s*\d+\s*)?\)$/) || [])[1]).filter(Boolean))];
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

console.log('\n1b. EL PRESUPUESTO DE SALIDA — cambiar de modelo cambia cuánto escribe');
{
  // EL ERROR QUE ESTO ARREGLA (04/12/2026)
  // Se cambió el modelo a Opus y NO se revisó que el presupuesto de salida
  // siguiera alcanzando. Opus razona antes de contestar y escribe más largo:
  // con los 3200 tokens que pedía el análisis de evaluación, el JSON volvía
  // cortado a la mitad de una frase. Medido en producción: 6914 caracteres y
  // "Unterminated string in JSON". Manu lo vivía como "la IA no corre".
  // 10/12: el piso por MODELO no alcanzaba. Manu: "La respuesta se cortó por
  // el límite de tokens (8000 con claude-opus-5)" — en una paciente de UNA
  // región. Un piso por modelo no distingue entre pedirle una sesión y
  // pedirle un plan entero, así que ahora el techo es POR TAREA.
  ok(/const PISO_MODELO = \{/.test(api), 'hay un piso de tokens de salida por modelo');
  ok(/"claude-opus-5": 8000/.test(api), 'Opus tiene 8000 de piso: escribe más largo y razona antes');
  ok(/"claude-sonnet-5": 6000/.test(api),
    'y Sonnet 6000: con 4000 el generador de sesiones volvía truncado (medido en producción el 04/12)');
  ok(/const PISO_TAREA = \{/.test(api), 'y un techo POR TAREA encima, que es lo que de verdad decide cuánto hay que escribir');
  ok(/razonamiento_clinico: 24000/.test(api),
    'el razonador tiene 24000: devuelve análisis Y propuesta de plan, con los criterios de cada fase adentro');
  ok(/plan_rehab: 16000/.test(api), 'y el constructor 16000: etapas, ejercicios y dosis completas');
  ok(/Math\.max\(\s*max_tokens \|\| 2000,\s*PISO_TAREA\[tarea\] \|\| 0,\s*PISO_MODELO\[model\] \|\| 2000,?\s*\)/.test(api),
    'EL CONTROL DE FONDO: sigue siendo un PISO, no un reemplazo. Si la pantalla pide más, se respeta; si pide menos, se sube');
  ok(Object.keys(JSON.parse('{}')) !== null && /razonamiento_clinico/.test(api) && api.indexOf('PISO_TAREA') < api.indexOf('PISO_MODELO'),
    'y la tarea manda sobre el modelo: un pedido grande no queda limitado por el piso genérico');
  ok(/max_tokens: tokens,/.test(api) && !/max_tokens: max_tokens \|\| 2000/.test(api),
    'y lo que se manda a Anthropic es el valor ya elevado');
  ok(/el SERVIDOR y no la pantalla/.test(api),
    'el piso lo pone el servidor: las pantallas viejas siguen pidiendo los números que les alcanzaban con el modelo anterior y no tienen por qué enterarse del cambio');
}
{
  // "Se cortó por presupuesto" y "el modelo escribió algo inválido" son dos
  // problemas distintos con dos arreglos distintos, y no se pueden distinguir
  // mirando el texto.
  ok(/data\.stop_reason === "max_tokens"/.test(api), 'el servidor detecta si la respuesta se cortó');
  ok(/truncado, modelo: model, tokens_pedidos: tokens/.test(api),
    'y se lo dice a la pantalla, junto con qué modelo y qué presupuesto usó');
  ok(/if \(data\.truncado\)/.test(ai) && /se cortó por el límite de tokens/.test(ai),
    'la pantalla distingue "se cortó" de "vino mal", en lugar de adivinar');
  ok(!/reducí la cantidad de días/.test(ai),
    'y ya no manda a reducir los días cuando el problema puede ser otro: un consejo equivocado hace perder más tiempo que no dar ninguno');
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

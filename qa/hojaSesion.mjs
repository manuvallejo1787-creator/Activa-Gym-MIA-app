// qa/hojaSesion.mjs — LA HOJA QUE EL FISIO SE LLEVA A LA SALA
//
// Manu, 11/12: "el papel que le das al fisio tiene que salir igual que la
// pantalla". Es la pieza que convierte "el protocolo lo tiene Manu en la
// cabeza" en "el protocolo está escrito y se delega", así que lo que se
// controla acá es exactamente eso: que la hoja alcance para dar la sesión sin
// haber evaluado al paciente.
import { hojaDeSesionHTML } from '../src/hojaSesion.js';
import { armarSesionDetallada, BLOQUES } from '../src/bloquesSesion.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

const PAC = { nombre: 'Natalia', apellido: 'Prueba' };
const PLAN = { nombre: 'Plan clínico 8 semanas', fecha_inicio: '2026-12-01' };
const SESION = {
  n: 6, semana: 3, fase: 'carga_progresiva', faseLabel: 'Carga progresiva',
  region: 'hombro', evaRango: { max: 4 },
  ejercicios: [
    { id: 'e1', nombre: 'Excéntrico de manguito rotador', param: '3x10 tempo 3-1-1', activo: true },
    { id: 'e2', nombre: 'Movilidad activa en plano escapular', param: '2x15', activo: true },
  ],
  reevaluaciones: [],
  tecnicas: [
    { bloque: 'preparacion', id: 'tec_hombro_preparacion_4', por_que: 'tendinopatía crónica' },
    { bloque: 'estiramientos', id: 'tec_hombro_estiramientos_0', por_que: 'cápsula posterior rígida' },
    { bloque: 'relajacion', id: 'tec_hombro_relajacion_1', por_que: 'cerrar en descarga' },
  ],
};
const html = hojaDeSesionHTML({ paciente: PAC, plan: PLAN, sesion: SESION, evaluador: 'Lic. Mariana Napolitani' });

console.log('\n1. Los bloques, igual que la pantalla');
{
  ok(!!html, 'la hoja se genera');
  // La MISMA función que dibuja la pantalla arma la hoja: si alguna vez
  // divergen, esto falla.
  const d = armarSesionDetallada({ region: 'hombro', estrategia: 'carga_progresiva',
    ejercicios: SESION.ejercicios, tecnicasElegidas: SESION.tecnicas });
  d.bloques.forEach(b => ok(html.includes(b.nombre), `  el bloque "${b.nombre}" está en el papel`));
  ok(d.bloques.length === BLOQUES.length,
    `  y en carga progresiva van los ${BLOQUES.length} bloques`);
  ok(/1\. Preparación/.test(html) && /6\. Relajación/.test(html),
    'numerados y en el orden clínico, de preparar a relajar');
}

console.log('\n2. Lo que hace que la sesión la pueda dar otro');
{
  ok(/Dosis del bloque/.test(html), 'cada bloque con su dosis');
  ok(/6 a 10 min/.test(html), '  la preparación en minutos');
  ok(/20 a 30 s sostenidos/.test(html), '  el isométrico en segundos sostenidos');
  // La carga pasó a prescribirse en RM el 11/12, siguiendo el ensayo de
  // Beyer 2015: la progresión del pesado-lento va de 15RM a 6RM, no en
  // repeticiones sueltas.
  ok(/RM/.test(html) && /series/.test(html),
    '  y la carga en series por RM, como el ensayo que la respalda');
  ok(/Ensayo aleatorizado/.test(html),
    '  CON LA ETIQUETA DE DÓNDE SALE: el fisio de la sala ve si el número tiene respaldo o es criterio del centro');
  ok(/Criterio del centro/.test(html),
    '  y los bloques sin respaldo publicado se marcan como tales, en el papel');
  ok(/<b>Cómo:<\/b>/.test(html),
    'CÓMO se aplica cada técnica: sin esto es un nombre suelto y hay que preguntarle a Manu');
  ok(/Sobre: /.test(html), 'y sobre qué estructura');
  ok(/Por qué en este caso/.test(html),
    'con el por qué de ESTE paciente, que es lo que un fisio nuevo necesita leer');
  ok(/Techo de dolor/.test(html) && /4\/10/.test(html),
    'y el techo de dolor de la fase, arriba y en grande');
}

console.log('\n3. Es del centro, no del socio');
{
  ok(/No se entrega al socio/.test(html),
    'dice en la cabecera que es interna: trae el protocolo del centro');
  // El informe del socio es el que va sin ejercicios por defecto; éste es el
  // contrario, y confundirlos sería regalar el protocolo.
  ok(/contiene el protocolo/.test(html), 'y por qué no se entrega');
}

console.log('\n4. Lo que se anota al cerrar');
{
  ok(/Al cerrar la sesión/.test(html), 'tiene el bloque de cierre');
  ok(/Fecha en que se dio/.test(html), 'con la fecha real');
  ok(/Dolor al empezar/.test(html), 'los dos EVA');
  ok(/irradiación, parestesias, pérdida de fuerza/.test(html),
    'y los síntomas neurales, que son el criterio 2 y sólo se resuelven comparando sesiones');
  ok(/se carga después en la app/.test(html),
    'y dice que esto se vuelca a la app: el papel no reemplaza el registro');
  ok(/pasó de 4\/10/.test(html), 'con el umbral concreto de esta fase, no uno genérico');
}

console.log('\n5. La reevaluación va ARRIBA');
{
  const conReev = hojaDeSesionHTML({ paciente: PAC, plan: PLAN, sesion: { ...SESION,
    reevaluaciones: [{ region: 'hombro', regionLabel: 'Hombro', faseLabel: 'Carga progresiva',
      mediciones: [{ que: 'Dolor nocturno', ref: 'nocturno' }] }] } });
  ok(/medir ANTES de trabajar/.test(conReev), 'avisa que se mide antes de trabajar');
  ok(conReev.indexOf('medir ANTES') < conReev.indexOf('1. Preparación'),
    'Y ESTÁ FÍSICAMENTE ARRIBA DE LOS BLOQUES: medir después de trabajar cambia el número');
  ok(/Dolor nocturno/.test(conReev), 'con lo que hay que medir');
  ok(!/medir ANTES de trabajar/.test(html),
    'y en una sesión que no cierra fase, ese recuadro no aparece');
}

console.log('\n6. Cuando falta algo, se dice');
{
  // Un bloque sin ejercicios: el mensaje tiene que servirle al fisio de la
  // sala, no explicar cómo funciona el sistema por dentro.
  const pelada = hojaDeSesionHTML({ paciente: PAC, plan: PLAN,
    sesion: { ...SESION, ejercicios: [], tecnicas: [] } });
  ok(/El plan no prescribió ejercicios/.test(pelada),
    'un bloque sin ejercicios dice que el plan no los prescribió y dónde se agregan');
  ok(!/se llena con el catálogo de ejercicios/.test(pelada),
    'Y NO el mensaje interno de dónde sale el contenido: eso es una explicación para mí, no para la sala');

  // Sin región ni fase no se inventa una sesión.
  const sinDatos = hojaDeSesionHTML({ paciente: PAC, plan: PLAN,
    sesion: { n: 1, semana: 1, region: null, fase: null } });
  ok(sinDatos && /No se pudo armar la sesión detallada/.test(sinDatos),
    'sin región o fase sale la hoja de cabecera y lo dice, en vez de una hoja vacía');

  ok(hojaDeSesionHTML({ paciente: null, sesion: SESION }) === null,
    'y sin paciente no devuelve una hoja a medias');
}

console.log('\n7. Que sea un documento imprimible de verdad');
{
  ok(/^<!DOCTYPE html>/.test(html), 'es un documento completo');
  ok(/@page/.test(html), 'con márgenes de impresión');
  ok(/page-break-inside:avoid/.test(html),
    'y los bloques no se parten entre páginas: media técnica al pie de hoja no se puede seguir');
  ok(!/undefined|\[object Object\]|NaN/.test(html),
    'sin huecos: ni "undefined", ni "[object Object]", ni "NaN"');
  ok(/Natalia/.test(html) && /#6/.test(html), 'y con el paciente y el número de sesión');
}

console.log(fallos === 0 ? '\n✅ hoja de sesión: todo pasa\n' : `\n❌ hoja de sesión: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

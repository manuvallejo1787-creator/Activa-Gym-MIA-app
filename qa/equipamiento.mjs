// qa/equipamiento.mjs — EL EQUIPAMIENTO DEL GYM
//
// Manu, 16/12: "una plantilla editable de las máquinas disponibles para que la
// IA quede actualizada si mañana se agrega algo".
//
// Lo que esta prueba cuida, en orden de lo que cuesta si falla:
//
// 1. QUE APAGAR ALGO NO SE LLEVE PUESTO UN EJERCICIO QUE TIENE ALTERNATIVA.
//    "Mancuernas o barra" se puede hacer con cualquiera de las dos. Si el
//    lector trata la barra y la coma igual, ese ejercicio desaparece por
//    faltar una cosa que no hacía falta. Era el error a evitar.
// 2. QUE LO APAGADO DESAPAREZCA DE VERDAD, del motor Y del pedido a la IA.
//    Una pantalla que no cambia el plan es peor que no tenerla: da la
//    sensación de estar resuelto.
// 3. QUE UN TEXTO QUE NO ENTENDEMOS NO BLOQUEE UN EJERCICIO. Perder ejercicios
//    que sí se pueden hacer sería peor que el problema original.
// 4. QUE LA BASE MANDE sobre el código, y que el código quede de respaldo.
import { renderToString } from 'react-dom/server';
import React from 'react';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  EQUIPAMIENTOS, filasDesdeElCodigo, usarEquipamiento, equipamientoVigente,
  origenDelEquipamiento, disponibles, requisitosDe, ejercicioPosible,
  soloPosibles, impactoDe, idDe,
} from '../src/equipamiento.js';
import { listaEjerciciosIA } from '../src/promptSesion.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

const volverAlCodigo = () => usarEquipamiento(null);

console.log('\n1. La lista cerrada sale entera del código');
{
  const filas = filasDesdeElCodigo();
  ok(filas.length === EQUIPAMIENTOS.length, `los ${EQUIPAMIENTOS.length} equipamientos se vuelcan a filas`);
  ok(filas.every(f => f.id && f.nombre), 'cada fila con id y nombre');
  ok(new Set(filas.map(f => f.id)).size === filas.length, 'y ningún id repetido');
  ok(new Set(filas.map(f => f.nombre)).size === filas.length, 'ni ningún nombre repetido');
  // Lo que Manu confirmó el 16/12 revisando la planilla.
  const no = filas.filter(f => !f.disponible).map(f => f.nombre);
  ok(no.length === 8, `8 marcados como no disponibles (son ${no.length})`);
  ok(no.includes('Slackline') && no.includes('Assault bike') && no.includes('Paralelas'),
    'y son los que Manu marcó en la planilla');
}

console.log('\n2. La coma y la barra NO significan lo mismo');
{
  // Esto es el corazón del lector. Si se rompe, se pierden ejercicios que sí
  // se pueden hacer, y nadie se entera.
  const conY = requisitosDe('Banco, mancuernas');
  ok(conY.grupos.length === 2, 'LA COMA ES "Y": "Banco, mancuernas" pide dos cosas');

  const conO = requisitosDe('Mancuernas o barra');
  ok(conO.grupos.length === 1 && conO.grupos[0].length === 2,
    'LA BARRA Y LA "O" SON ALTERNATIVA: "Mancuernas o barra" pide una de dos');

  const barra = requisitosDe('Polea/banda');
  ok(barra.grupos.length === 1 && barra.grupos[0].length === 2,
    'y la barra escrita sin espacios también: "Polea/banda"');

  const mixto = requisitosDe('Banco, mancuernas o kettlebell');
  ok(mixto.grupos.length === 2 && mixto.grupos.some(g => g.length === 2),
    'y los dos juntos: banco obligatorio, mancuerna o kettlebell a elección');
}

console.log('\n3. Un ejercicio con alternativa NO se cae por una sola falta');
{
  const hay = new Set(['Barra y discos', 'Rack / jaula']);
  const r = ejercicioPosible({ equipo: 'Mancuernas o barra' }, hay);
  ok(r.posible, 'CON BARRA PERO SIN MANCUERNAS, "Mancuernas o barra" SIGUE SIENDO POSIBLE');

  const r2 = ejercicioPosible({ equipo: 'Banco, mancuernas' }, hay);
  ok(!r2.posible, 'pero "Banco, mancuernas" no, porque pide las dos y no hay ninguna');
  ok(r2.falta.length === 2, 'y dice las dos que faltan, no una');

  const r3 = ejercicioPosible({ equipo: 'Suelo' }, new Set());
  ok(r3.posible, 'lo que no necesita nada del gym se puede hacer aunque no haya nada');

  const r4 = ejercicioPosible({ equipo: 'Mancuernas o peso corporal' }, new Set());
  ok(r4.posible, 'y si UNA alternativa no necesita equipamiento, el ejercicio pasa igual');

  // Si no entendemos una de las alternativas, no podemos descartar que esté en
  // la sala: el ejercicio pasa y queda avisado. Bloquear por ignorancia haría
  // perder ejercicios que sí se pueden hacer.
  const r5 = ejercicioPosible({ equipo: 'Mancuernas o chirimbolo marciano' }, new Set());
  ok(r5.posible, 'UNA ALTERNATIVA DESCONOCIDA NO BLOQUEA EL GRUPO');
  ok(r5.sinReconocer.length > 0, 'y queda avisada');

  // Pero una alternativa desconocida en un grupo OBLIGATORIO distinto sí
  // bloquea ese otro grupo sólo si lo entendemos y falta.
  const r6 = ejercicioPosible({ equipo: 'Trineo, mancuernas' }, new Set(['Mancuernas']));
  ok(!r6.posible && r6.falta.length === 1,
    'y una cosa obligatoria que sí entendemos y no está, sigue bloqueando');
}

console.log('\n4. Lo que no se entiende no bloquea');
{
  const r = ejercicioPosible({ equipo: 'Chirimbolo marciano' }, new Set(['Mancuernas']));
  ok(r.posible, 'UN TEXTO DESCONOCIDO NO BLOQUEA EL EJERCICIO: se deja pasar');
  ok(r.sinReconocer.length > 0, 'pero queda avisado, no se traga en silencio');

  const vacio = ejercicioPosible({ equipo: '' }, new Set());
  ok(vacio.posible, 'y un equipamiento vacío tampoco bloquea');
  const nulo = ejercicioPosible({}, new Set());
  ok(nulo.posible, 'ni un ejercicio sin el campo');
}

console.log('\n5. El catálogo real, con lo que Manu marcó');
{
  volverAlCodigo();
  const hay = disponibles();
  ok(hay.size === 36, `36 equipamientos disponibles (son ${hay.size})`);
  ok(!hay.has('Slackline'), 'y el slackline no está entre ellos');

  // Los casos reales del catálogo que motivaron todo esto.
  const casos = [
    ['Equilibrio en cuerda floja (slackline)', 'Slackline', false],
    ['Sled push', 'Trineo / prowler', false],
    ['Remo en ergómetro', 'Rowing machine', false],
    ['Sentadilla trasera con barra', 'Barra, rack', true],
    ['Press banca plano con barra', 'Barra, banco', true],
    ['Hip thrust con barra', 'Barra, banco', true],
    ['Dominada lastrada', 'Barra de dominadas, lastre', true],
    ['Clamshell con banda', 'Banda elástica', true],
    ['Bird dog', 'Suelo', true],
  ];
  for (const [nombre, equipo, esperado] of casos) {
    const r = ejercicioPosible({ nombre, equipo }, hay);
    ok(r.posible === esperado,
      `${esperado ? 'SE PUEDE' : 'no se puede'}: ${nombre}${r.posible !== esperado ? ` (falta ${r.falta.join('+')})` : ''}`);
  }
}

console.log('\n6. Apagar algo saca sus ejercicios, encenderlo los devuelve');
{
  const catalogo = [
    { id: 'e1', nombre: 'Sentadilla con barra', equipo: 'Barra, rack', bloque: 'fuerza' },
    { id: 'e2', nombre: 'Sentadilla goblet', equipo: 'Mancuerna o kettlebell', bloque: 'fuerza' },
    { id: 'e3', nombre: 'Sled push', equipo: 'Trineo', bloque: 'potencia' },
    { id: 'e4', nombre: 'Plancha', equipo: 'Suelo', bloque: 'zona_media' },
  ];
  const base = filasDesdeElCodigo();

  usarEquipamiento(base);
  const conTodo = soloPosibles(catalogo);
  ok(conTodo.posibles.length === 3, 'con lo que hay, 3 de 4 (el trineo no está)');
  ok(conTodo.descartados[0].nombre === 'Sled push', 'y el descartado es el del trineo');
  ok(conTodo.descartados[0].falta.length > 0, 'con el motivo escrito');

  // Apagar la barra: la sentadilla con barra se cae, la goblet no.
  const sinBarra = base.map(e => e.nombre === 'Barra y discos' ? { ...e, disponible: false } : e);
  usarEquipamiento(sinBarra);
  const r2 = soloPosibles(catalogo);
  ok(!r2.posibles.some(e => e.id === 'e1'), 'APAGAR LA BARRA saca la sentadilla con barra');
  ok(r2.posibles.some(e => e.id === 'e2'), 'y NO saca la goblet, que se hace con mancuerna');
  ok(r2.posibles.some(e => e.id === 'e4'), 'ni la plancha, que no necesita nada');

  // Encender el trineo: vuelve.
  const conTrineo = base.map(e => e.nombre === 'Trineo / prowler' ? { ...e, disponible: true } : e);
  usarEquipamiento(conTrineo);
  ok(soloPosibles(catalogo).posibles.some(e => e.id === 'e3'),
    'ENCENDER EL TRINEO devuelve su ejercicio, sin tocar nada más');
  volverAlCodigo();
}

console.log('\n7. La IA no ve lo que no se puede hacer');
{
  // Es lo que cierra el círculo: de nada sirve la pantalla si el pedido a la
  // IA sigue listando los 443. Y no alcanza con pedírselo por texto: una
  // lista que no contiene el ejercicio no se puede desobedecer.
  volverAlCodigo();
  const catalogo = [
    { id: 'e1', nombre: 'Sentadilla con barra', equipo: 'Barra, rack', bloque: 'fuerza' },
    { id: 'e3', nombre: 'Sled push', equipo: 'Trineo', bloque: 'potencia' },
    { id: 'e5', nombre: 'Slackline', equipo: 'Slackline', bloque: 'propiocepcion' },
  ];
  const lista = listaEjerciciosIA(catalogo);
  ok(lista.includes('e1'), 'el ejercicio posible está en la lista que ve la IA');
  ok(!lista.includes('e3'), 'EL DEL TRINEO NO ESTÁ');
  ok(!lista.includes('e5'), 'ni el del slackline');
  ok(!/potencia/.test(lista), 'y el bloque que queda vacío no se le ofrece');
}

console.log('\n8. La base manda, el código es el respaldo');
{
  volverAlCodigo();
  ok(origenDelEquipamiento() === 'codigo', 'sin filas, manda el código');
  ok(equipamientoVigente().length === EQUIPAMIENTOS.length, 'con la lista completa');

  const r = usarEquipamiento([{ id: 'eq_x', nombre: 'Mancuernas', disponible: true, orden: 0 }]);
  ok(r.origen === 'base', 'con filas, manda la base');
  ok(disponibles().size === 1 && disponibles().has('Mancuernas'),
    'y lo disponible es SÓLO lo que dice la base, no la unión con el código');

  volverAlCodigo();
  ok(origenDelEquipamiento() === 'codigo' && disponibles().size === 36,
    'y al soltarla se vuelve al código');
}

console.log('\n9. El impacto que muestra la pantalla es real');
{
  const catalogo = [
    { id: 'e1', equipo: 'Barra, rack' },
    { id: 'e2', equipo: 'Barra o mancuerna' },
    { id: 'e3', equipo: 'Suelo' },
  ];
  const imp = impactoDe(catalogo);
  ok(imp['Barra y discos'].usan === 2, 'cuenta los 2 ejercicios que nombran la barra');
  ok(imp['Barra y discos'].sinAlternativa === 1,
    'y SÓLO 1 se cae si falta, porque el otro tiene alternativa');
  ok(imp['Rack / jaula'].sinAlternativa === 1, 'el rack no tiene alternativa en e1');
  ok(!imp['Mancuernas'] || imp['Mancuernas'].sinAlternativa === 0,
    'y la mancuerna no hace caer ninguno, porque siempre aparece como alternativa');
}

console.log('\n10. Los ids no chocan');
{
  ok(idDe('Mancuernas') === 'eq_mancuernas', 'el id sale del nombre, sin acentos ni signos');
  ok(idDe('Prensa 45°') === idDe('Prensa 45°'), 'y es estable');
  ok(idDe('Máquina de aducción de cadera') !== idDe('Máquina de abducción de cadera'),
    'ADUCCIÓN Y ABDUCCIÓN NO COLISIONAN: son dos máquinas distintas');
}

console.log('\n11. La pantalla dibuja');
{
  const dir = 'node_modules/.cache/qa-equipamiento';
  mkdirSync(dir, { recursive: true });
  const salida = join(dir, 'BaseEquipamiento.mjs');
  execFileSync('node_modules/.bin/esbuild', ['src/BaseEquipamiento.jsx', '--bundle', '--format=esm',
    '--jsx=automatic', '--external:react', '--external:react-dom', '--log-level=error',
    '--outfile=' + salida]);
  const Pantalla = (await import('../' + salida)).default;
  const limpio = (h) => h.replace(/<!--\s*-->/g, '');
  const dibujar = (props) => {
    try { return { html: limpio(renderToString(React.createElement(Pantalla, props))), error: null }; }
    catch (e) { return { html: '', error: e }; }
  };
  const catalogo = [
    { id: 'e1', nombre: 'Sentadilla con barra', equipo: 'Barra, rack', bloque: 'fuerza' },
    { id: 'e3', nombre: 'Sled push', equipo: 'Trineo', bloque: 'potencia' },
  ];
  const comunes = { saveEquipo: async () => {}, sembrar: async () => 0, exs: catalogo };

  const sinBase = dibujar({ equipamiento: [], origen: 'codigo', problema: null, ...comunes });
  ok(!sinBase.error, 'dibuja sin filas en la base' + (sinBase.error ? `: ${sinBase.error.message}` : ''));
  ok(/Todavía no editable/.test(sinBase.html), 'y dice que todavía no es editable');

  const conBase = dibujar({ equipamiento: filasDesdeElCodigo(), origen: 'base', problema: null, ...comunes });
  ok(!conBase.error, 'dibuja con las filas de la base' + (conBase.error ? `: ${conBase.error.message}` : ''));
  ok(/Lo tengo/.test(conBase.html), 'con el interruptor de cada equipamiento');
  ok(/fuera de juego/.test(conBase.html), 'y con el número de ejercicios que quedan afuera');
  // El número que hace que la decisión no sea a ciegas.
  ok(/1 ejercicio lo usan|ejercicios lo usan/.test(conBase.html),
    'Y MUESTRA CUÁNTOS EJERCICIOS DEPENDEN de cada cosa antes de tocarla');
}

volverAlCodigo();
console.log(fallos === 0 ? '\n✅ equipamiento: todo pasa\n' : `\n❌ equipamiento: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

// qa/fichaCliente.mjs — QUE UNA FICHA CON UN DATO RARO NO TUMBE LA APLICACIÓN
//
// Manu, 17/12, cerrando la evaluación de Jessica Lambrechts:
// "Cannot read properties of undefined (reading 'color')".
//
// LO QUE PASÓ, RECONSTRUIDO CONTRA LA BASE. Su screening no tenía asignada la
// fase del método. El alta escribía `nivel: undefined`; Supabase descarta las
// claves vacías, así que la base conservó el valor anterior y los datos
// quedaron intactos. Pero la pantalla se quedó con la fase en vacío, fue a
// buscar su color en la tabla de fases, no lo encontró, y como esa lectura
// estaba fuera de todo límite de error se llevó puesta la aplicación entera.
//
// De 113 socios activos los únicos dos expuestos eran Jessica y Melanie
// Hellbusch. Dos de 113 bastaron para dejar la app inservible.
//
// ESTA PRUEBA CUIDA TRES CAPAS, Y LAS TRES HACEN FALTA:
//   1. LA CAUSA — al guardar, la fase cae a la que el socio ya tenía antes de
//      caer al valor por defecto. Nunca se pisa un valor válido con vacío.
//   2. EL BLINDAJE — ninguna lectura de fase o semáforo queda sin red. Esta es
//      la que importa de verdad: la causa tapa un camino, el blindaje tapa
//      todos los que todavía no conocemos.
//   3. EL AVISO — el resumen del alta dice que falta la fase ANTES de guardar.
//
// El barrido del punto 2 es lo que encontró 5 de las 9 lecturas sin red el
// 17/12: a ojo se ven las que uno recuerda, no las que están.
import fs from 'fs';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

const app = fs.readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');

console.log('\n1. La causa: la fase no se pisa con vacío al cerrar la evaluación');
{
  ok(/const nivelFinal\s*=\s*sc\.nivelAsignado\s*\|\|\s*form\.nivel\s*\|\|\s*'activa'/.test(app),
    'la fase cae a la que el socio ya tenía, y recién después al valor por defecto');
  ok(/const semaforoFinal\s*=\s*sc\.semaforoAsignado\s*\|\|\s*form\.semaforo\s*\|\|/.test(app),
    'el semáforo, igual');
  ok(!/nivel:sc\.nivelAsignado(?![a-zA-Z])/.test(app),
    'y ya no queda ningún guardado que escriba la fase asignada sin red');
  ok(!/semaforo:sc\.semaforoAsignado(?![a-zA-Z])/.test(app),
    'ni el semáforo');
  // El snapshot del historial tiene que llevar el MISMO valor que la ficha. Si
  // llevara el crudo, el historial guardaría vacíos y el comparador de
  // evaluaciones volvería a leer una fase que no existe.
  ok(/snapshot=\{[^}]*nivel:nivelFinal[^}]*semaforo:semaforoFinal/.test(app),
    'y el snapshot del historial guarda el mismo valor que la ficha, no el crudo');
}

console.log('\n2. El blindaje: ninguna lectura de fase o semáforo sin red');
{
  // Barrido sobre el archivo entero: SF[x].campo o NIVEL[x].campo sin `?.` y
  // sin un `||` que lo respalde. Las claves de una lista fija escrita acá mismo
  // (['verde',...]) no cuentan: ésas no vienen de la base.
  const lineas = app.split('\n');
  const sospechosas = [];
  lineas.forEach((l, i) => {
    const sinRed = /(?<![?])\b(SF|NIVEL)\[[a-zA-Z_][a-zA-Z0-9_.]*\]\s*\./g;
    let m;
    while ((m = sinRed.exec(l)) !== null) {
      // `const sfv=SF[v]` con v de una lista literal de tres valores: se
      // reconoce porque la clave es una variable de una sola letra del map de
      // arriba. Para no depender de eso, se exige que la línea NO declare la
      // variable desde un literal del propio archivo.
      sospechosas.push(`${i + 1}: ${l.trim().slice(0, 110)}`);
    }
    // La otra forma: const x=SF[...]; sin respaldo.
    if (/=\s*(SF|NIVEL)\[[a-zA-Z_][a-zA-Z0-9_.]*\]\s*;/.test(l) && !/\|\|/.test(l)) {
      const esListaLiteral = /const sfv\s*=/.test(l);
      if (!esListaLiteral) sospechosas.push(`${i + 1}: ${l.trim().slice(0, 110)}`);
    }
  });
  if (sospechosas.length) sospechosas.forEach(s => console.log('     ' + s));
  ok(sospechosas.length === 0,
    `ninguna lectura de SF[] o NIVEL[] sin red (encontradas: ${sospechosas.length})`);

  ok(/const sf=SF\[cliente\.semaforo\]\|\|SF\.pendiente/.test(app),
    'la ficha del cliente —la que reventó— tiene red en el semáforo');
  ok(/const nv=NIVEL\[cliente\.nivel\]\|\|NIVEL\.activa/.test(app),
    'y en la fase');
  ok(/const sf=SF\[c\.semaforo\]\|\|SF\.pendiente/.test(app),
    'la tarjeta del directorio también');
}

console.log('\n3. El aviso: el resumen del alta dice que falta la fase');
{
  ok(/Falta asignar la fase del método/.test(app),
    'el resumen avisa que falta asignar la fase');
  ok(/conserva la fase que ya tenía/.test(app),
    'y aclara qué va a pasar al guardar: no se le borra la que tenía');
  ok(/sin asignar/.test(app),
    'y el campo vacío se muestra como "sin asignar", no en blanco');
}

console.log(fallos === 0 ? '\n✓ Una ficha con un dato raro se ve rara, no rompe la app\n' : `\n✗ ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

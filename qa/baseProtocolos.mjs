// qa/baseProtocolos.mjs — LOS PROTOCOLOS, EDITABLES
//
// Manu, 11/12: "Hace este paso porque es el que me permite acelerar el trabajo
// de planificación y sistematizar los protocolos para que el día de mañana
// pueda delegar."
//
// Lo que esta prueba cuida, en orden de lo que cuesta si falla:
//
// 1. QUE NO SE PUEDA GUARDAR UNA FASE SIN CRITERIOS MEDIDOS. Es el error caro:
//    una fase que sólo tiene semanas se cierra por calendario, y cerrar por
//    calendario le da el alta a un tejido que no está listo.
// 2. QUE UN PROTOCOLO MAL ESCRITO NO SE LLEVE PUESTA LA CLÍNICA. El patrón lo
//    escribe Manu a mano: si no compila, ese protocolo se descarta con el
//    motivo a la vista y los demás siguen andando.
// 3. QUE LO EDITADO EN LA BASE MANDE sobre el código, y que el código siga de
//    respaldo cuando la base no está.
// 4. QUE LAS SEMANAS DE FASE QUEDEN SIEMPRE EN CC, venga lo que venga en la
//    fila: ningún ensayo prueba cuánto dura una fase.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { renderToString } from 'react-dom/server';
import React from 'react';
import {
  PROTOCOLOS, protocoloPara, protocoloPorId, esqueletoDe, usarProtocolos,
  protocolosVigentes, origenDeProtocolos, protocolosRotos, protocoloDesdeFila,
  filasDeProtocolosDesdeElCodigo,
} from '../src/protocolos.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

const dir = 'node_modules/.cache/qa-baseprotocolos';
mkdirSync(dir, { recursive: true });
const salida = join(dir, 'BaseProtocolos.mjs');
execFileSync('node_modules/.bin/esbuild', ['src/BaseProtocolos.jsx', '--bundle', '--format=esm',
  '--jsx=automatic', '--external:react', '--external:react-dom', '--log-level=error',
  '--outfile=' + salida]);
const mod = await import('../' + salida);
const BaseProtocolos = mod.default;
const { loQueFaltaEnElProtocolo, normalizar } = mod;

const limpio = (h) => h.replace(/<!--\s*-->/g, '');
const dibujar = (props) => {
  try { return { html: limpio(renderToString(React.createElement(BaseProtocolos, props))), error: null }; }
  catch (e) { return { html: '', error: e }; }
};

// Siempre se vuelve a la semilla al terminar cada bloque: si una prueba deja
// el relevo apuntando a otro lado, la siguiente mide algo que no es.
const volverAlCodigo = () => usarProtocolos(null);

console.log('\n1. La semilla sale entera del código');
{
  const filas = filasDeProtocolosDesdeElCodigo();
  ok(filas.length === PROTOCOLOS.length, `los ${PROTOCOLOS.length} protocolos se vuelcan a filas (son ${filas.length})`);
  ok(filas.every(f => f.id && f.nombre && f.patron && f.duracion_semanas > 0),
    'cada fila con id, nombre, patrón y duración total');
  ok(filas.every(f => Array.isArray(f.regiones) && f.regiones.length), 'y con al menos una región');
  ok(filas.every(f => f.fases.length && f.fases.every(x => x.criterios.length)),
    'y todas las fases con criterios de pase');
  // El patrón tiene que volver a compilar: es lo que hace reversible el viaje
  // código → base → código.
  ok(filas.every(f => { try { new RegExp(f.patron, 'i'); return true; } catch { return false; } }),
    'y todos los patrones vuelven a compilar');
}

console.log('\n2. La ida y vuelta no pierde nada');
{
  const filas = filasDeProtocolosDesdeElCodigo();
  const r = usarProtocolos(filas);
  ok(r.origen === 'base', 'cargadas las filas, manda la base');
  ok(protocolosVigentes().length === PROTOCOLOS.length, 'y están todos');
  ok(origenDeProtocolos() === 'base', 'y el origen lo dice');

  // El caso real: el mismo tejido tiene que encontrar el mismo protocolo
  // viniendo del código o de la base.
  const porBase = protocoloPara('hombro', 'tendinopatía del manguito rotador');
  ok(porBase.protocolo?.id === 'hombro_manguito', 'y busca igual que el código');

  const esq = esqueletoDe(porBase.protocolo);
  const original = esqueletoDe(protocoloPorId('hombro_manguito'));
  ok(esq.duracionTotal === original.duracionTotal, 'la duración total sobrevive el viaje');
  ok(esq.fases.length === original.fases.length, 'y las fases también');
  ok(JSON.stringify(esq.fases.map(f => f.criterios.map(c => c.umbral)))
     === JSON.stringify(original.fases.map(f => f.criterios.map(c => c.umbral))),
    'y los umbrales de cada criterio, uno por uno');

  volverAlCodigo();
  ok(origenDeProtocolos() === 'codigo' && protocolosVigentes().length === PROTOCOLOS.length,
    'y al soltar la base se vuelve al código, que es el respaldo');
}

console.log('\n3. Un protocolo mal escrito no se lleva puesta la clínica');
{
  const filas = filasDeProtocolosDesdeElCodigo();
  // El patrón lo escribe Manu a mano. Un paréntesis sin cerrar es el error más
  // fácil de cometer y antes hacía caer la expresión regular.
  const roto = { ...filas[0], id: 'prot_roto', nombre: 'Con el patrón mal', patron: 'manguito(' };
  const r = usarProtocolos([...filas, roto]);
  ok(r.origen === 'base', 'con uno roto entre muchos, la base sigue mandando');
  ok(r.rotos === 1, 'y el roto se cuenta');
  ok(protocolosVigentes().every(p => p.id !== 'prot_roto'), 'el roto NO se ofrece a ningún caso');
  ok(protocolosRotos()[0]?.motivo?.length > 10, 'y queda el motivo escrito, no un error en blanco');
  ok(protocoloPara('hombro', 'manguito rotador').protocolo?.id === 'hombro_manguito',
    'y el resto de los protocolos sigue funcionando');

  // Si TODOS están rotos, se vuelve a la semilla: mejor un protocolo viejo que
  // ninguno.
  const r2 = usarProtocolos([roto]);
  ok(r2.origen === 'codigo', 'si están todos rotos, se vuelve al código');
  ok(protocolosVigentes().length === PROTOCOLOS.length, 'y el centro no se queda sin protocolos');

  // Pero si están apagados a propósito, eso se respeta.
  const r3 = usarProtocolos(filas.map(f => ({ ...f, activo: false })));
  ok(r3.origen === 'base' && protocolosVigentes().length === 0,
    'apagarlos a propósito SÍ se respeta: no vuelven solos desde el código');
  volverAlCodigo();
}

console.log('\n4. Lo que una fila mal armada no puede hacer');
{
  const base = filasDeProtocolosDesdeElCodigo()[0];
  ok(protocoloDesdeFila({ ...base, regiones: [] }).error, 'sin región, se descarta');
  ok(protocoloDesdeFila({ ...base, patron: '' }).error, 'sin patrón, se descarta');
  ok(protocoloDesdeFila({ ...base, fases: [] }).error, 'sin fases, se descarta');
  ok(protocoloDesdeFila({ ...base, fases: [{ fase: 'restaura', semanas: 4, criterios: [] }] }).error,
    'con una fase del vocabulario comercial, se descarta: "restaura" no es una fase clínica');

  // Un umbral vacío NO puede convertirse en 0: un criterio "dolor <= 0" se
  // cumple sólo con dolor cero, y "fuerza >= 0" se cumple siempre.
  const conVacio = protocoloDesdeFila({ ...base, fases: [
    { fase: 'proteccion', semanas: 3, objetivo: 'x', criterios: [
      { que: 'Dolor', metrica: 'eva', operador: '<=', umbral: '', evidencia: 'CC' }] }] });
  ok(conVacio.protocolo?.fases[0].criterios[0].umbral === null,
    'UN UMBRAL VACÍO QUEDA EN NULL, NO EN CERO: en cero el criterio se cumpliría solo');
}

console.log('\n5. Las semanas de fase son siempre criterio del centro');
{
  const base = filasDeProtocolosDesdeElCodigo()[0];
  // Alguien podría escribir en la fila que las semanas de la fase salen de un
  // ensayo. No existe ese ensayo, así que la app lo fuerza a CC.
  const conCita = protocoloDesdeFila({ ...base, fases: base.fases.map(f => ({ ...f, evidenciaSemanas: 'holmgren_2012' })) });
  const esq = esqueletoDe(conCita.protocolo);
  ok(esq.fases.every(f => f.semanasEvidencia.nivel.k === 'CC'),
    'AUNQUE LA FILA DIGA OTRA COSA, las semanas de cada fase quedan en CC');
  ok(esq.duracionEvidencia.nivel.k !== 'CC',
    'y la duración TOTAL sí conserva su cita, que es lo único que un ensayo prueba');
}

console.log('\n6. Lo que la pantalla no deja guardar');
{
  const bueno = filasDeProtocolosDesdeElCodigo()[0];
  ok(loQueFaltaEnElProtocolo(bueno) === null, 'un protocolo del catálogo pasa sin objeciones');

  const sinCriterios = { ...bueno, fases: bueno.fases.map(f => ({ ...f, criterios: [] })) };
  const motivo = loQueFaltaEnElProtocolo(sinCriterios);
  ok(Boolean(motivo), 'UNA FASE SIN CRITERIOS NO SE GUARDA');
  ok(/calendario/i.test(motivo || ''), 'y el motivo dice por qué: se cerraría por calendario');

  ok(loQueFaltaEnElProtocolo({ ...bueno, nombre: '' }), 'sin nombre no se guarda');
  ok(loQueFaltaEnElProtocolo({ ...bueno, regiones: [] }), 'sin región no se guarda');
  ok(loQueFaltaEnElProtocolo({ ...bueno, patron: 'manguito(' }), 'con el patrón mal escrito no se guarda');
  ok(loQueFaltaEnElProtocolo({ ...bueno, duracion_semanas: 0 }), 'sin duración total no se guarda');
  ok(loQueFaltaEnElProtocolo({ ...bueno, fases: [] }), 'sin fases no se guarda');

  const sinObjetivo = { ...bueno, fases: bueno.fases.map((f, i) => i ? f : { ...f, objetivo: '' }) };
  ok(loQueFaltaEnElProtocolo(sinObjetivo), 'una fase sin objetivo no se guarda: es lo que lee quien dé la sesión');

  const sinUmbral = { ...bueno, fases: bueno.fases.map((f, i) => i ? f : {
    ...f, criterios: f.criterios.map((c, j) => j ? c : { ...c, umbral: null }) }) };
  ok(loQueFaltaEnElProtocolo(sinUmbral), 'un criterio sin umbral no se guarda: no se puede medir');

  // Que las fases no sumen la duración total se AVISA, no se bloquea: puede
  // ser a propósito y decidirlo es de Manu.
  const descuadrado = { ...bueno, duracion_semanas: bueno.duracion_semanas + 5 };
  ok(loQueFaltaEnElProtocolo(descuadrado) === null,
    'que las fases no sumen el total se avisa en la tarjeta, no bloquea el guardado');
  ok(esqueletoDe(protocoloDesdeFila(descuadrado).protocolo).coherente === false,
    'y el esqueleto lo marca como incoherente para que se vea');
}

console.log('\n7. Normalizar deja la fila lista para la base');
{
  const n = normalizar({
    id: 'x', nombre: ' Prueba ', regiones: ['rodilla'], patron: '  rotulian  ',
    duracion_semanas: '12', duracion_evidencia: 'CC', fases: [
      { fase: 'proteccion', semanas: '3', objetivo: 'o', criterios: [
        { que: 'Dolor', metrica: 'eva', operador: '<=', umbral: '3', evidencia: 'CC' }] }],
  });
  ok(typeof n.duracion_semanas === 'number' && n.duracion_semanas === 12,
    'la duración entra como número, no como texto');
  ok(typeof n.fases[0].semanas === 'number', 'las semanas de la fase también');
  ok(typeof n.fases[0].criterios[0].umbral === 'number' && n.fases[0].criterios[0].umbral === 3,
    'y el umbral también: un umbral como texto no se puede comparar');
  ok(n.patron === 'rotulian', 'el patrón entra sin espacios de sobra');
  ok(n.activo === true, 'y activo por defecto');
}

console.log('\n8. La pantalla dibuja');
{
  const sinBase = dibujar({ protocolos: [], origen: 'codigo', problema: null,
    saveProtocolo: async () => {}, sembrar: async () => 0, fs: {} });
  ok(!sinBase.error, 'dibuja sin filas en la base' + (sinBase.error ? `: ${sinBase.error.message}` : ''));
  ok(/todavía no editables/.test(sinBase.html), 'y dice que todavía no son editables');
  ok(new RegExp(`Cargar los ${PROTOCOLOS.length} protocolos`).test(sinBase.html),
    'y ofrece cargarlos a la base');

  const filas = filasDeProtocolosDesdeElCodigo();
  const conBase = dibujar({ protocolos: filas, origen: 'base', problema: null,
    saveProtocolo: async () => {}, sembrar: async () => 0, fs: {} });
  ok(!conBase.error, 'dibuja con las filas de la base' + (conBase.error ? `: ${conBase.error.message}` : ''));
  ok(/editables/.test(conBase.html) && !/todavía no editables/.test(conBase.html),
    'y ahí sí dice que son editables');
  ok(conBase.html.includes('Tendinopatía del manguito rotador'), 'y lista los protocolos por nombre');
  // La frase que ordena cómo se leen las semanas tiene que estar a la vista de
  // quien edita, no enterrada en un comentario del código.
  ok(/no se cierra porque pasaron las semanas/.test(conBase.html),
    'Y LA REGLA DE LAS SEMANAS ESTÁ A LA VISTA del que edita');

  // Un protocolo roto tiene que avisar en la tarjeta que no se está aplicando.
  const conRoto = dibujar({ protocolos: [{ ...filas[0], patron: 'manguito(' }], origen: 'base',
    problema: null, saveProtocolo: async () => {}, sembrar: async () => 0, fs: {} });
  ok(!conRoto.error, 'dibuja aunque un protocolo tenga el patrón mal');
  ok(/no se está aplicando/.test(conRoto.html), 'y avisa en la tarjeta que ese no se está aplicando');

  // La tabla todavía no existe: eso no es una falla de la clínica.
  const conProblema = dibujar({ protocolos: [], origen: 'codigo',
    problema: 'La tabla de protocolos todavía no existe en la base.',
    saveProtocolo: async () => {}, sembrar: async () => 0, fs: {} });
  ok(/todavía no existe/.test(conProblema.html), 'y si la tabla no existe, lo dice sin alarmar');
}

console.log('\n9. Nada de esto cambió lo que ya funcionaba');
{
  volverAlCodigo();
  ok(protocoloPara('rodilla', '').protocolo === null, 'sin tejido sigue sin elegir protocolo');
  ok(/tipo de tejido/.test(protocoloPara('rodilla', '').motivo), 'y dice que falta el tejido');
  ok(protocoloPara('rodilla', 'reconstrucción de LCA').protocolo?.id === 'rodilla_lca',
    'y el LCA sigue encontrando su protocolo');
  ok(protocoloPara('hombro', 'algo que nadie reconoce').candidatos?.length > 0,
    'y cuando no reconoce el tejido sigue ofreciendo los candidatos de la región');
}

console.log(fallos === 0 ? '\n✅ base de protocolos: todo pasa\n' : `\n❌ base de protocolos: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

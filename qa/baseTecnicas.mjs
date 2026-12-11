// qa/baseTecnicas.mjs — LA BASE DE TÉCNICAS, EDITABLE
//
// Manu, 11/12: "incluilo como base de ejercicios en la pestaña de fisio. Pero
// que sea editable."
//
// Lo que importa controlar: que lo editado en la base MANDE sobre el código
// para todo el sistema, que el código siga de respaldo si la base no está, y
// que no se pueda guardar una técnica sin el "cómo" — que es lo único que
// hace que la sesión la pueda dar otro.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { renderToString } from 'react-dom/server';
import React from 'react';
import {
  usarCatalogo, catalogoVigente, contarTecnicas, origenDelCatalogo,
  tecnicaPorId, tecnicasDe, catalogoParaPrompt, armarSesionDetallada, TECNICAS,
} from '../src/bloquesSesion.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

const dir = 'node_modules/.cache/qa-basetecnicas';
mkdirSync(dir, { recursive: true });
const salida = join(dir, 'BaseTecnicas.mjs');
execFileSync('node_modules/.bin/esbuild', ['src/BaseTecnicas.jsx', '--bundle', '--format=esm',
  '--jsx=automatic', '--external:react', '--external:react-dom', '--log-level=error',
  '--outfile=' + salida]);
const mod = await import('../' + salida);
const BaseTecnicas = mod.default;
const { filasDesdeElCodigo, catalogoDesdeFilas, fasesPermitidas } = mod;

const limpio = (h) => h.replace(/<!--\s*-->/g, '');
const dibujar = (props) => {
  try { return { html: limpio(renderToString(React.createElement(BaseTecnicas, props))), error: null }; }
  catch (e) { return { html: '', error: e }; }
};

console.log('\n1. La semilla sale entera del código');
{
  const filas = filasDesdeElCodigo();
  ok(filas.length === 110, `las 110 técnicas se vuelcan a filas (son ${filas.length})`);
  ok(filas.every(f => f.id && f.region && f.bloque && f.nombre && f.tipo),
    'cada fila con id, región, bloque, nombre y tipo');
  ok(filas.every(f => Array.isArray(f.fases) && f.fases.length), 'y con sus fases');
  ok(new Set(filas.map(f => f.id)).size === filas.length, 'sin ids repetidos');
  // El cómo es la razón de ser de la base: ninguna semilla puede venir sin él.
  const sinComo = filas.filter(f => !f.como || f.como.length < 20);
  ok(sinComo.length === 0,
    `NINGUNA viene sin el "cómo se aplica" (${sinComo.length} sin él): es lo que hace que la dé otro`);
  // Y la regla del IASTM viaja en la semilla.
  ok(filas.filter(f => f.tipo === 'iastm').every(f => !f.fases.includes('proteccion')),
    'y ninguna de IASTM se siembra habilitada en protección');
}

console.log('\n2. La ida y vuelta no pierde nada');
{
  const filas = filasDesdeElCodigo();
  const cat = catalogoDesdeFilas(filas);
  ok(contarTecnicas(cat) === 110, 'volver de filas a catálogo da las mismas 110');
  // Campo por campo sobre una conocida.
  const orig = TECNICAS.hombro.preparacion[4];
  const vuelta = cat.hombro.preparacion.find(t => t.nombre === orig.nombre);
  ok(vuelta && vuelta.como === orig.como && vuelta.estructura === orig.estructura
     && vuelta.tipo === orig.tipo && vuelta.en.join() === orig.en.join(),
    'y una técnica vuelve con su cómo, su estructura, su tipo y sus fases intactos');

  // Una apagada no vuelve: sale del menú pero la fila sigue en la base.
  // Las técnicas de la semilla no llevan `id` propio —el suyo sale de la
  // posición— así que se apaga por el id generado, no por el del objeto.
  const idOrig = 'tec_hombro_preparacion_4';
  ok(filas.some(f => f.id === idOrig), 'la semilla genera el id esperado para apagarla');
  const conApagada = filas.map(f => f.id === idOrig ? { ...f, activa: false } : f);
  ok(contarTecnicas(catalogoDesdeFilas(conApagada)) === 109,
    'una técnica apagada no aparece en el catálogo, pero su fila sigue existiendo');
}

console.log('\n3. Lo editado MANDA sobre el código, en todo el sistema');
{
  const propia = {
    id: 'tec_hombro_preparacion_cmia', region: 'hombro', bloque: 'preparacion',
    tipo: 'manual', nombre: 'Mi técnica del centro',
    como: 'Paciente sentado, el terapeuta hace lo que corresponda durante 60 segundos.',
    estructura: 'Manguito rotador', fases: ['proteccion', 'carga_progresiva'],
    orden: 0, activa: true, origen: 'propia',
  };
  usarCatalogo(catalogoDesdeFilas([propia]));
  ok(origenDelCatalogo() === 'base', 'el catálogo pasa a ser el de la base');
  ok(tecnicaPorId('tec_hombro_preparacion_cmia')?.nombre === 'Mi técnica del centro',
    'una técnica tuya se encuentra por su id');
  ok(tecnicaPorId('tec_hombro_preparacion_4') === null,
    'y una del código que la base no tiene ya no se encuentra: manda la base');

  // El armador de la sesión.
  const ses = armarSesionDetallada({ region: 'hombro', estrategia: 'proteccion', ejercicios: [] });
  const prep = ses.bloques.find(b => b.id === 'preparacion');
  ok(prep.items.length === 1 && prep.items[0].nombre === 'Mi técnica del centro',
    'LA SESIÓN usa lo editado');
  // El pedido a la IA.
  const cat = catalogoParaPrompt('hombro');
  ok(cat.preparacion.length === 1 && cat.preparacion[0].id === 'tec_hombro_preparacion_cmia',
    'EL PEDIDO A LA IA también: no le ofrece técnicas que Manu sacó');
  // Y la fase que declaró se respeta.
  ok(tecnicasDe('hombro', 'preparacion', 'retorno_funcion').tecnicas.length === 0,
    'y en una fase que no declaró, no aparece');

  usarCatalogo(null);
  ok(origenDelCatalogo() === 'codigo' && contarTecnicas() === 110,
    'y sin base se vuelve al código: 110 técnicas, la clínica sigue andando');
}

console.log('\n4. La pantalla');
{
  const base = { tecnicas: [], origen: 'codigo', problema: null,
    saveTecnica: async () => {}, sembrar: async () => 110, fs: { lbl: {}, btnG: {}, btnNV: {} } };

  const r = dibujar(base);
  ok(!r.error, 'se dibuja sin la tabla creada' + (r.error ? ': ' + r.error.message : ''));
  ok(/todavía no editables/.test(r.html),
    'y dice que lo que se ve sale del código y no se puede editar todavía');
  ok(/Cargar las 110 técnicas a la base/.test(r.html), 'con el botón para sembrarla');
  ok(/Movilización glenohumeral/.test(r.html),
    'mostrando igual las técnicas: sin la tabla, la clínica ve el catálogo completo');

  // Con la tabla y un problema: el aviso tiene que explicarse, no asustar.
  const conProblema = dibujar({ ...base,
    problema: 'La tabla de técnicas todavía no existe en la base. Se está usando el catálogo del código, que anda igual; para poder editarlas hay que crearla.' });
  ok(/anda igual/.test(conProblema.html),
    'si la tabla no existe, lo dice Y aclara que la clínica sigue andando');

  // Con filas en la base: editable.
  const filas = filasDesdeElCodigo().filter(f => f.region === 'hombro');
  const r2 = dibujar({ ...base, tecnicas: filas, origen: 'base' });
  ok(!r2.error, 'se dibuja con la base cargada');
  ok(/editables/.test(r2.html) && !/todavía no editables/.test(r2.html), 'y ahora sí es editable');
  ok(/Editar/.test(r2.html) && /Apagar/.test(r2.html),
    'con editar y apagar — apagar y no borrar, porque hay planes viejos que la usaron');
  ok(/Agregar una técnica tuya/.test(r2.html), 'y con agregar las propias');
  // El cómo se ve en la lista: es lo que Manu tiene que revisar.
  ok(/Supino, brazo a 90/.test(r2.html), 'y el "cómo" se lee en la lista, que es lo que hay que revisar');
}

console.log('\n5. La regla que no se tilda a mano');
{
  ok(!fasesPermitidas('iastm').includes('proteccion'),
    'EL IASTM NO PUEDE HABILITARSE EN PROTECCIÓN: instrumentar un tejido agudo lo irrita');
  ok(fasesPermitidas('manual').includes('proteccion'),
    'y la terapia manual sí, que es el trabajo principal de esa fase');
  ok(fasesPermitidas('iastm').length === 2, 'el IASTM queda en carga progresiva y retorno');
}

console.log(fallos === 0 ? '\n✅ base de técnicas: todo pasa\n' : `\n❌ base de técnicas: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

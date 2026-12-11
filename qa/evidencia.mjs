// qa/evidencia.mjs — DE DÓNDE SALE CADA NÚMERO
//
// Manu, 11/12, después de ver la investigación: "corrijamos los números".
//
// Hasta el 11/12 el sistema tenía plazos por tejido, dosis por fase y dosis
// por bloque, y verifiqué archivo por archivo que no había NI UNA cita. Peor:
// había números que la evidencia contradice. Este arnés controla que eso no
// vuelva a pasar en silencio.
import { NIVEL, FUENTES, etiquetar, enUnaLinea, sinVerificar, pesoDe } from '../src/evidencia.js';
import { DOSIS_BLOQUE, BLOQUES, bloquesDe, armarSesionDetallada, TECNICAS } from '../src/bloquesSesion.js';
import { DOSIS_FASE } from '../src/planClinicoMotor.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

console.log('\n1. Cada dosis de bloque dice de dónde sale');
{
  const ESTR = ['proteccion', 'carga_progresiva', 'retorno_funcion'];
  let conFuente = 0, total = 0;
  for (const e of ESTR) {
    for (const b of bloquesDe(e)) {
      const d = DOSIS_BLOQUE[e][b.id];
      if (!d) continue;
      total++;
      ok('evidencia' in d, `${e}/${b.id}: declara su evidencia`);
      if (d.evidencia && d.evidencia !== 'CC') conFuente++;
    }
  }
  console.log(`     (${conFuente} de ${total} dosis con fuente publicada; el resto, criterio del centro declarado)`);
  // No pido que todas tengan fuente: muchas NO la tienen y mentir sería peor.
  // Pido que ninguna quede sin declarar nada.
  ok(conFuente >= 6, `al menos 6 dosis se apoyan en una fuente real (hay ${conFuente})`);
}

console.log('\n2. Los tres números que la evidencia contradecía');
{
  // ── A. LA ISOMETRÍA YA NO PROMETE ANALGESIA ──
  // Decía: "busca analgesia: si no baja el dolor en la sesión, bajar la
  // intensidad". Rio 2015 tenía n=6 y NO se replicó.
  const iso = DOSIS_BLOQUE.proteccion.activacion;
  ok(!/busca analgesia/i.test(iso.nota),
    'LA ISOMETRÍA YA NO PROMETE ANALGESIA: el hallazgo original (n=6) no se replicó');
  ok(/no se replic|NO esperes analgesia/i.test(iso.nota),
    '  y lo dice explícitamente, en lugar de callarlo');
  ok(/aumentarlo|AUMENTARLO/i.test(iso.nota),
    '  incluido el dato de que por encima del umbral puede AUMENTAR el dolor');
  ok(iso.evidencia === 'holden_2020',
    '  y apunta al ensayo que lo desmintió, no al que lo afirmó');
  // El objetivo del BLOQUE también lo decía. Corregir la dosis y dejar la
  // promesa en el título del bloque sería dejar el error donde más se lee.
  const bloqueIso = BLOQUES.find(b => b.id === 'activacion');
  ok(!/analgesia/i.test(bloqueIso.objetivo) && !/analgesia/i.test(bloqueIso.nota),
    '  Y EL OBJETIVO DEL BLOQUE TAMPOCO PROMETE ANALGESIA: es lo primero que se lee en la hoja');
  ok(/tolera/i.test(bloqueIso.objetivo),
    '  dice lo que la evidencia sí sostiene: que es carga que se tolera cuando el tejido está irritable');

  // ── B. EL UMBRAL DE DOLOR ──
  // Estaba en 2/10 con techo 3: más restrictivo que la única regla de un ECA.
  ok(DOSIS_FASE.proteccion.eva.max >= 3,
    `EL UMBRAL DE PROTECCIÓN SUBIÓ: era 2/10, inventado por prudencia (ahora ${DOSIS_FASE.proteccion.eva.max}/10)`);
  ok(DOSIS_FASE.proteccion.eva.techo === 5,
    '  con techo 5/10, que es el de la regla de monitorización del dolor');
  ok(DOSIS_FASE.proteccion.eva.evidencia === 'silbernagel_2007',
    '  apoyado en el ensayo que mostró que cargar con dolor monitorizado no empeora el resultado');
  ok(/24 h|mañana/i.test(DOSIS_FASE.proteccion.eva.regla),
    '  y lo que decide es el dolor de las 24 h, no el de la sesión');
  // Y sigue siendo la fase más conservadora: no se aflojó de más.
  ok(DOSIS_FASE.proteccion.eva.max <= DOSIS_FASE.carga_progresiva.eva.max,
    '  pero protección sigue siendo la fase más conservadora de las tres');

  // ── C. EL IASTM PERDIÓ LA PRECISIÓN INVENTADA ──
  const iastm = Object.values(TECNICAS).flatMap(bl => (bl.preparacion || []).filter(t => t.tipo === 'iastm'));
  ok(iastm.length === 10, `están las ${iastm.length} técnicas de IASTM`);
  ok(iastm.every(t => !/\d-\d pasadas/.test(t.como)),
    'NINGUNA DICE "4-6 PASADAS": era precisión inventada, no hay dosis estandarizada publicada');
  ok(iastm.every(t => /no hay dosis estandarizada|NO existe una dosis estandarizada/i.test(t.como)),
    '  y todas lo dicen, en lugar de dejar el número como si fuera un protocolo');
}

console.log('\n3. La carga pesada-lenta pasa a ser la plantilla');
{
  const carga = DOSIS_BLOQUE.carga_progresiva.carga;
  ok(carga.evidencia === 'beyer_2015', 'la carga apunta al ensayo que la respalda');
  ok(/[Pp]esado-lento/.test(carga.intensidad), 'y el formato es pesado-lento');
  ok(/3 s/.test(carga.intensidad), 'con el tempo del ensayo: 3 s subiendo y 3 s bajando');
  ok(/RM/.test(carga.reps), 'y la progresión en RM, como el ensayo, no en repeticiones sueltas');
  ok(/107|tercio/.test(carga.nota),
    'y dice POR QUÉ es la plantilla: mismo resultado con un tercio del tiempo de entrenamiento');
}

console.log('\n4. Lo que NO tiene respaldo lo dice');
{
  const est = DOSIS_BLOQUE.carga_progresiva.estiramientos;
  ok(est.evidencia === 'CC',
    'el estiramiento asistido se declara criterio del centro: no tiene ensayos propios en estos cuadros');
  ok(/criterio del centro/i.test(est.nota), '  y lo dice en su nota');

  const e = etiquetar('CC');
  ok(e.nivel.k === 'CC' && /sin respaldo publicado/i.test(e.texto),
    'la etiqueta de criterio del centro existe y se explica');
  ok(/no es una falla/i.test(NIVEL.CC.significa),
    'Y NO SE PRESENTA COMO UNA FALLA: es lo que permite defender el criterio sabiendo que es propio');

  // Una fuente que no existe no se inventa.
  ok(etiquetar('inventada_2099').nivel.k === 'CC',
    'una fuente inexistente cae a criterio del centro, no a un respaldo falso');
  ok(etiquetar(null).nivel.k === 'CC', 'y sin fuente, lo mismo');
}

console.log('\n5. Las fuentes, como fuentes');
{
  for (const [k, f] of Object.entries(FUENTES)) {
    ok(!!NIVEL[f.nivel], `${k}: su nivel de evidencia existe`);
    ok(f.cita && /\b(19|20)\d{2}\b/.test(f.cita), `  con cita y año`);
    ok(!!(f.doi || f.pmid), `  y con DOI o PMID: un número sin identificador no se puede chequear`);
    ok(f.dice && f.dice.length > 40, `  y dice qué aporta, en castellano`);
  }
  // Las que todavía no verifiqué quedan marcadas: un identificador que nadie
  // comprobó es un número sin fuente con mejor disfraz.
  const pend = sinVerificar();
  console.log(`     (${Object.keys(FUENTES).length} fuentes; ${pend.length} sin verificar en PubMed todavía)`);
  ok(Object.keys(FUENTES).length - pend.length >= 9,
    `al menos 9 verificadas una por una (hay ${Object.keys(FUENTES).length - pend.length})`);
  ok(enUnaLinea('silbernagel_2007').includes('Ensayo aleatorizado'),
    'y cada una se resume en una línea para la pantalla');
  // Esto NO controla cuáles están verificadas hoy —eso cambia a medida que las
  // vamos chequeando— sino que el aviso aparezca cuando corresponde y no
  // aparezca cuando no. Un identificador que nadie comprobó es un número sin
  // fuente con mejor disfraz, y tiene que decirlo en la pantalla.
  ok(pend.every(k => enUnaLinea(k).includes('sin verificar')),
    `las ${pend.length} sin verificar se muestran marcadas como tales`);
  ok(Object.keys(FUENTES).filter(k => !pend.includes(k))
      .every(k => !enUnaLinea(k).includes('sin verificar')),
    'y ninguna verificada arrastra el aviso de más');
}

console.log('\n6. La advertencia viaja con el número');
{
  // El caso más importante: Rio 2015 sigue en el registro porque es la fuente
  // histórica, PERO con su advertencia. Citarla sin ella sería el error.
  const rio = etiquetar('rio_2015');
  ok(rio.advertencia && /no se replic/i.test(rio.advertencia),
    'Rio 2015 está, pero NO SE PUEDE CITAR SIN SU ADVERTENCIA de que no se replicó');
  const sharma = etiquetar('sharma_2005');
  ok(/animales/i.test(sharma.advertencia || ''),
    'y los plazos de reparación avisan que vienen de modelos animales');
  ok(/NO como criterio de pase/i.test(sharma.advertencia || ''),
    '  y que no sirven como criterio de pase de fase');
  const gr = etiquetar('grindem_2016');
  ok(/sobrestima/i.test(gr.advertencia || ''),
    'y el ">90% del contralateral" avisa que sobrestima la función');
}

console.log('\n7. La evidencia llega a la sesión');
{
  const s = armarSesionDetallada({ region: 'hombro', estrategia: 'carga_progresiva', ejercicios: [] });
  const conEv = s.bloques.filter(b => b.evidencia);
  ok(conEv.length === s.bloques.length,
    `los ${s.bloques.length} bloques de la sesión llevan su etiqueta de evidencia`);
  const carga = s.bloques.find(b => b.id === 'carga');
  ok(carga.evidencia.fuente && /Beyer/.test(carga.evidencia.fuente.cita),
    'y la del bloque de carga nombra el ensayo');
  ok(carga.evidencia.enlace?.startsWith('https://doi.org/'),
    'con un enlace al DOI para poder ir a leerlo');
  const est = s.bloques.find(b => b.id === 'estiramientos');
  ok(est.evidencia.nivel.k === 'CC',
    'y el bloque sin respaldo se muestra como criterio del centro, no como protocolo');
}

console.log(fallos === 0 ? '\n✅ evidencia: todo pasa\n' : `\n❌ evidencia: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

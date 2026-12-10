// qa/propuestaComercial.mjs — LA PROPUESTA QUE SE LE ENTREGA AL CLIENTE
//
// ═══════════════════════════════════════════════════════════════════════════
// LO QUE PIDIÓ MANU (08/12/2026)
// "Un resumen comercial del análisis del caso y plan a seguir, con la
// posibilidad de completar fechas, sesiones, anexo de gym y valor del plan al
// contado o en cuotas. Para entregar al cliente antes de empezar."
//
// LOS DOS CONTROLES QUE MÁS IMPORTAN, Y NINGUNO ES DE FORMATO:
//
//   PUNTO 3 — que el vocabulario clínico NO se filtre al documento. Una
//   persona de 60 años que lee "hipótesis: radiculopatía C6, probabilidad
//   moderada-alta" lo busca esa noche y llega asustada, o no empieza. El
//   razonamiento diferencial es una herramienta entre profesionales.
//
//   PUNTO 4 — que las cuentas cierren. Un documento con precio es una oferta.
//   Financiar más barato que el contado es un error de plata que se entrega
//   firmado.
import { resumenParaCliente, calcularPrecio, revisarPropuesta,
         propuestaComercialHTML, ESTRATEGIA_PARA_CLIENTE } from '../src/propuestaComercial.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };
const texto = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const POR_REGION = [
  { region: 'hombro', label: 'Hombro', tejido: 'Tendinopatía calcificada del supraespinoso',
    rangoLabel: 'Más de 3 meses', estrategia: 'retorno_funcion', estrategiaLabel: 'Retorno a la función' },
  { region: 'muneca', label: 'Muñeca', tejido: 'Sobrecarga de flexores',
    rangoLabel: 'Menos de 1 semana', estrategia: 'proteccion', estrategiaLabel: 'Protección' },
];

console.log('\n1. El resumen se traduce, no se recorta');
{
  const r = resumenParaCliente({ porRegion: POR_REGION, motivo: 'Dolor de hombro que no la deja dormir.', objetivoPaciente: 'Volver a coser.' });
  ok(r.zonas.length === 2, 'una entrada por zona evaluada');
  ok(r.zonas[0].empezamos_por === 'Volver a lo tuyo',
    'la estrategia sale con su nombre de cliente: "' + r.zonas[0].empezamos_por + '" en vez de "Retorno a la función"');
  ok(r.zonas[1].empezamos_por === 'Calmar y proteger', 'y la muñeca aguda sale como "Calmar y proteger"');
  ok(r.zonas.every(z => z.que_vas_a_notar && z.que_vas_a_notar.length > 20),
    'cada zona dice qué va a notar el cliente: "' + r.zonas[0].que_vas_a_notar + '"');
  ok(r.zonas.every(z => z.que_hacemos && !/carga progresiva|retorno a la función|tejido/i.test(z.que_hacemos)),
    'y qué se hace, sin usar el vocabulario clínico');
  ok(Object.keys(ESTRATEGIA_PARA_CLIENTE).length === 3, 'hay traducción para las tres estrategias, escrita y no deducida');

  const sinEstrategia = resumenParaCliente({ porRegion: [{ region: 'codo', label: 'Codo', tejido: '' }] });
  ok(sinEstrategia.zonas[0].encontramos === '' && sinEstrategia.zonas[0].empezamos_por === '',
    'sin tejido ni estrategia no se inventa nada: queda vacío');
}

console.log('\n2. Las cuentas se hacen acá, no las hace quien llena la plantilla');
{
  const p = calcularPrecio({ contado: 18000, cuotas: 6, valorCuota: 3500 });
  ok(p.totalFinanciado === 21000, '6 × 3.500 = 21.000, calculado y no tipeado');
  ok(p.recargo === 3000, 'el recargo sobre el contado es 3.000');
  ok(p.recargoPct === 16.7, `y el porcentaje, ${p.recargoPct}%`);
  ok(/18\.000/.test(p.contadoTexto), 'el contado se imprime con separador de miles: ' + p.contadoTexto);
  ok(/6 cuotas de/.test(p.cuotaTexto), 'y las cuotas en texto: ' + p.cuotaTexto);

  const vacio = calcularPrecio({});
  ok(vacio.contado === null, 'LA TRAMPA DE Number(null): sin valor cargado el contado es null, NO cero');
  ok(!/0/.test(vacio.contadoTexto), 'y no imprime "$ 0", que sería regalar el tratamiento: ' + vacio.contadoTexto);
  ok(calcularPrecio({ contado: 18000 }).totalFinanciado === null, 'sin cuotas no inventa un total financiado');
}

console.log('\n3. EL CONTROL QUE MÁS IMPORTA — el vocabulario clínico no se filtra');
{
  const limpio = resumenParaCliente({ porRegion: POR_REGION, motivo: 'Dolor de hombro.' });
  const v1 = revisarPropuesta({ resumen: limpio, precio: calcularPrecio({ contado: 18000, cuotas: 6, valorCuota: 3500 }), sesiones: 12, fechaInicio: '2026-12-15' });
  ok(v1.ok === true, 'un resumen traducido pasa' + (v1.ok ? '' : ': ' + v1.problemas.join(' | ')));

  // El caso real: alguien copia y pega el análisis clínico en el resumen.
  const sucio = resumenParaCliente({
    porRegion: [{ ...POR_REGION[0], tejido: 'Hipótesis 1: radiculopatía C6, probabilidad moderada-alta' }],
    motivo: 'Dolor de hombro.',
  });
  const v2 = revisarPropuesta({ resumen: sucio, precio: calcularPrecio({ contado: 18000 }), sesiones: 12 });
  ok(v2.ok === false, 'si se cuela el razonamiento diferencial, el documento NO se entrega');
  ok(/hipótesis/i.test(v2.problemas[0]) && /radiculopat/i.test(v2.problemas[0]),
    'y el problema nombra las palabras que se filtraron');
  ok(/entre profesionales/.test(v2.problemas[0]), 'explicando por qué, no solo que está prohibido');

  const banderas = resumenParaCliente({ porRegion: [{ ...POR_REGION[0], tejido: 'Sin banderas rojas, se descarta origen visceral' }] });
  ok(revisarPropuesta({ resumen: banderas, precio: calcularPrecio({ contado: 1 }), sesiones: 1 }).ok === false,
    'las banderas rojas tampoco van en un documento de entrega, ni para decir que no hay');
}

console.log('\n4. EL OTRO CONTROL — financiar más barato que el contado');
{
  const malo = calcularPrecio({ contado: 20000, cuotas: 6, valorCuota: 3000 });
  ok(malo.recargo === -2000, '6 × 3.000 = 18.000 contra 20.000 al contado: 2.000 menos');
  const v = revisarPropuesta({ resumen: resumenParaCliente({ porRegion: POR_REGION }), precio: malo, sesiones: 12 });
  ok(v.ok === false, 'EL ERROR DE PLATA: cobrar menos por financiar frena la entrega del documento');
  ok(/MENOS por financiar/.test(v.problemas.join(' ')), 'y lo dice sin vueltas: ' + v.problemas.find(x => /MENOS/.test(x)));

  const caro = calcularPrecio({ contado: 10000, cuotas: 12, valorCuota: 1400 });
  const v2 = revisarPropuesta({ resumen: resumenParaCliente({ porRegion: POR_REGION }), precio: caro, sesiones: 12 });
  ok(v2.ok === true && v2.avisos.some(a => /recargo/.test(a)),
    'un recargo del 68% no frena nada, pero avisa: ' + v2.avisos.find(a => /recargo/.test(a)));

  ok(revisarPropuesta({ resumen: resumenParaCliente({ porRegion: POR_REGION }), precio: calcularPrecio({ contado: 1, cuotas: 6 }), sesiones: 12 })
     .problemas.some(p => /valor de cada una/.test(p)), 'cuotas sin valor de cuota se marca');
  ok(revisarPropuesta({ resumen: resumenParaCliente({ porRegion: POR_REGION }), precio: calcularPrecio({}), sesiones: 12 })
     .problemas.some(p => /ningún valor/.test(p)), 'y una propuesta sin ningún valor tampoco se entrega');
}

console.log('\n5. Lo que el cliente necesita antes de firmar');
{
  const base = { resumen: resumenParaCliente({ porRegion: POR_REGION }), precio: calcularPrecio({ contado: 18000 }) };
  ok(revisarPropuesta({ ...base, fechaInicio: '2026-12-15' }).problemas.some(p => /sesiones/.test(p)),
    'sin cantidad de sesiones no se entrega: es lo primero que el cliente mira');
  ok(revisarPropuesta({ ...base, sesiones: 12 }).avisos.some(a => /fecha de inicio/.test(a)),
    'sin fecha de inicio avisa, pero no frena: a veces se coordina después');
  ok(revisarPropuesta({ resumen: { zonas: [] }, precio: base.precio, sesiones: 12 }).problemas.some(p => /ninguna zona/.test(p)),
    'y sin ninguna zona no hay caso que presentar');
}

console.log('\n6. El documento sale armado y sin agujeros');
{
  const h = propuestaComercialHTML({
    paciente: { nombre: 'Natalia', apellido: 'Cabrera' },
    resumen: resumenParaCliente({ porRegion: POR_REGION, motivo: 'Dolor de hombro que no la deja dormir.', objetivoPaciente: 'Volver a coser y cocinar sin dolor.' }),
    precio: calcularPrecio({ contado: 18000, cuotas: 6, valorCuota: 3500 }),
    fechaInicio: '2026-12-15', sesiones: 12, frecuencia: '2 por semana', duracionSemanas: 16,
    anexoGym: 'Plan de sala 3 días, con bloque dirigido de hombro',
    incluye: ['Evaluación inicial', 'Reevaluaciones cada 4 semanas', 'Informe de alta'],
    validaHasta: '2026-12-31',
  });
  const T = texto(h);
  ok(/Natalia Cabrera/.test(T), 'lleva el nombre del paciente');
  ok(/Volver a lo tuyo/.test(T) && /Calmar y proteger/.test(T), 'y las dos zonas con su lenguaje de cliente');
  ok(/18\.000/.test(T) && /6 cuotas de .*3\.500/.test(T), 'el contado y las cuotas');
  ok(/total .*21\.000/.test(T), 'y el total financiado calculado: no se le pide a nadie que multiplique');
  ok(/Plan de sala 3 días/.test(T), 'el anexo de gimnasio');
  ok(/Reevaluaciones cada 4 semanas/.test(T), 'y lo que incluye');
  ok(/válida hasta/i.test(T), 'con vigencia, que es lo que hace que una propuesta sea una propuesta');
  ok(/Firma del cliente/.test(T), 'y el pie de firma');
  ok(!/hipótesis|probabilidad|bandera/i.test(T), 'y NADA de vocabulario clínico en todo el documento');
  ok(/se decide midiendo/.test(T) && /no por calendario/.test(T),
    'el pie le dice al cliente que el avance se decide midiendo: es la promesa que el sistema sí puede cumplir');

  const vacio = texto(propuestaComercialHTML({}));
  ok(/Paciente/.test(vacio) && !/undefined|NaN|null/.test(vacio),
    'un documento sin datos no imprime "undefined" ni "NaN" en la cara del cliente');
}


console.log('\n7. La sección "qué encontramos" se llena con el análisis (10/12/2026)');
{
  // Manu, viendo la propuesta de Mariela: "debería incluir un poco más de info
  // obtenida del análisis sin usar términos clínicos".
  // Salía con una sola línea: "Cadera · No sé / no lo puede precisar".
  const ANALISIS = { propuesta_plan: { regiones: [{
    region: 'cadera',
    para_el_paciente: {
      que_encontramos: 'El dolor aparece sobre todo cuando levantás la pierna para subir o al estar mucho rato sentada, y se calma caminando un poco. La zona está sensible por delante de la cadera.',
      como_empezamos: 'Primero bajamos la molestia y te damos ejercicios que podés hacer sin que duela, para no perder fuerza mientras tanto.',
    },
    fases: [
      { fase: 'proteccion', objetivo: 'Dormir y levantarte de la silla sin que duela', semanas_estimadas: 3 },
      { fase: 'carga_progresiva', objetivo: 'Caminar y subir escaleras sin pensarlo', semanas_estimadas: 5 },
    ],
  }] } };

  const r = resumenParaCliente({
    porRegion: [{ region: 'cadera', label: 'Cadera', tejido: '', rango: 'no_se',
                  rangoLabel: 'No sé / no lo puede precisar', estrategia: 'proteccion' }],
    motivo: 'Dolor en region inguinal.', objetivoPaciente: 'Vida cotidiana sin dolor',
    analisis: ANALISIS,
  });

  ok(/levantás la pierna/.test(r.zonas[0].encontramos),
    'la sección se llena con lo que el razonador escribió PARA ELLA, en segunda persona');
  ok(/sin que duela/.test(r.zonas[0].que_hacemos), 'y con cómo se empieza, en sus palabras');
  ok(r.zonas[0].etapas.length === 2, 'con el camino por etapas, cada una con su objetivo');
  ok(/Dormir y levantarte/.test(r.zonas[0].etapas[0].objetivo), 'escritos como se los decís: ' + r.zonas[0].etapas[0].objetivo);

  // EL CONTROL QUE MÁS IMPORTA DE ESTE BLOQUE.
  ok(r.zonas[0].desde === '',
    'LO QUE NO PUEDE SALIR IMPRESO: "No sé / no lo puede precisar" es un estado interno; al lado del precio se lee como que no sabemos nada');

  const conRango = resumenParaCliente({
    porRegion: [{ region: 'cadera', label: 'Cadera', rango: 'mas_3_meses', rangoLabel: 'Más de 3 meses', estrategia: 'proteccion' }],
  });
  ok(conRango.zonas[0].desde === 'Más de 3 meses', 'pero un rango real sí se imprime');

  // Sin análisis, sigue andando con lo que el clínico escribió.
  const sinIA = resumenParaCliente({ porRegion: [{ region: 'cadera', label: 'Cadera', tejido: 'Pinzamiento femoroacetabular', estrategia: 'proteccion' }] });
  ok(sinIA.zonas[0].encontramos === 'Pinzamiento femoroacetabular', 'sin análisis cae al tejido del clínico');
  ok(sinIA.zonas[0].etapas.length === 0, 'y sin etapas inventadas');

  // Y el control de vocabulario sigue mirando lo que la IA escribió.
  const sucio = resumenParaCliente({
    porRegion: [{ region: 'cadera', label: 'Cadera', estrategia: 'proteccion' }],
    analisis: { propuesta_plan: { regiones: [{ region: 'cadera',
      para_el_paciente: { que_encontramos: 'La hipótesis más probable es una radiculopatía L4.' } }] } },
  });
  ok(revisarPropuesta({ resumen: sucio, precio: calcularPrecio({ contado: 1 }), sesiones: 1 }).ok === false,
    'y si la IA igual se cuela con vocabulario clínico, el documento NO se abre');

  const h = texto(propuestaComercialHTML({
    paciente: { nombre: 'Mariela', apellido: 'Rey Perez' }, resumen: r,
    precio: calcularPrecio({ contado: 22800, cuotas: 12, valorCuota: 2200 }),
    sesiones: 16, fechaInicio: '2026-12-15',
  }));
  ok(/levantás la pierna/.test(h), 'y todo eso llega al documento');
  ok(/El camino/.test(h) && /Dormir y levantarte/.test(h), 'con el camino por etapas impreso');
  ok(!/No sé/.test(h), 'y sin un solo "No sé" en la cara de la clienta');
}

console.log(fallos === 0 ? '\n✅ propuesta comercial: todo pasa\n' : `\n❌ propuesta comercial: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

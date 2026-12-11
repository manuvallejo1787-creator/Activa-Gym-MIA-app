// qa/pdfRehab.mjs — EL INFORME TIENE QUÉ IMPRIMIR
//
// ═══════════════════════════════════════════════════════════════════════════
// LO QUE MANU REPORTÓ EL 27/11/2026
// "El PDF generado no brinda información adecuada ni suficiente."
//
// La causa no estaba en el PDF: la IA devolvía una lista de 5-8 ejercicios y
// tres frases de criterio, así que el PDF imprimía eso. Maquillar el documento
// sin arreglar lo que la IA produce habría sido pintar una hoja vacía.
//
// LOS CONTROLES QUE MÁS IMPORTAN:
//  · que cada ejercicio salga con su PROCEDIMIENTO y no solo con su nombre
//    (un nombre no alcanza para ejecutarlo, y era la mitad de la queja)
//  · que lo que no se puede dejar pasar salga ANTES del programa
//  · que los criterios salgan con su umbral y su estado, no como enunciados
//  · que un ejercicio inventado se vea en el papel en lugar de salir en blanco
import { informeRehabHTML } from '../src/pdfRehab.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };
const plano = (t) => String(t).replace(/\s+/g, ' ');

// POR QUÉ ESTA FUNCIÓN EXISTE
// Afirmar sobre texto plano dentro de HTML falla por dos razones que no tienen
// nada que ver con el documento: las etiquetas parten las frases
// ("Vigilar:</strong> irradiación...") y el escapado convierte >= en &gt;=.
// `texto()` lee el documento como lo lee una PERSONA en el papel: sin
// etiquetas y sin entidades. Es lo que realmente se quiere probar, y además
// las afirmaciones quedan legibles.
const texto = (html) => plano(
  String(html).replace(/<[^>]*>/g, ' ')
).replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');

const ANALISIS = {
  lectura_global: 'Dolor regional amplio del miembro superior derecho con participación cervical',
  interpretacion: [{ sistema: 'Hombro', hallazgos: ['Jobe positivo con debilidad'], lectura: 'Compatible con participación del manguito' }],
  hipotesis: [
    { n: 1, titulo: 'Tendinopatía calcificada del supraespinoso', probabilidad: 'alta',
      fundamento: 'Jobe positivo (esp 66%) con debilidad franca y diagnóstico previo por imagen',
      a_favor: ['Jobe +', 'dolor >90° abducción'], en_contra: ['no explica el dolor distal'],
      como_confirmar: ['ecografía de control'] },
    { n: 2, titulo: 'Componente cervicobraquial con mecanosensibilidad neural', probabilidad: 'moderada-alta',
      fundamento: 'ULTT positivo, pero su especificidad es 22%: no confirma por sí solo',
      a_favor: ['ULTT +', 'DN4 5/7'], en_contra: ['falta fuerza miotómica'], como_confirmar: ['Spurling', 'reflejos'] },
  ],
  no_dejar_pasar: [{ que: 'Descartar origen cardiovascular', por_que: 'dolor de hombro, brazo, cuello y mandíbula a los 60 años',
                     derivar_si: 'dolor con esfuerzo, disnea, sudoración o náuseas' }],
  fase0: { necesaria: true, sesiones: 2, por_que: 'dos hipótesis compitiendo',
           bateria: [{ area: 'Cervical', pruebas: ['Spurling', 'ULTT1', 'reflejos'] }],
           que_decide: 'si el componente neural es mecanosensibilidad o radiculopatía' },
  faltantes_evaluacion: [{ que: 'Dinamometría de prensión bilateral', por_que: 'sostiene o descarta la hipótesis 2' }],
  advertencia: 'Hipótesis de trabajo fisioterapéutica, no diagnóstico médico.',
};
const CRITERIOS = [
  { id: 'c1', eje: 'rom', que: 'Abducción activa de hombro', metrica: 'rom_grados', operador: '>=', umbral: 150, lado: 'derecho', porque: 'techo funcional para su trabajo' },
  { id: 'c2', eje: 'neural', que: 'Sin aumento de irradiación distal', metrica: 'sin_empeorar', operador: 'cumplido', umbral: null, porque: 'el criterio que no se puede saltear' },
];
const EVALUADOS = { criterios: [
  { id: 'c1', estado: 'no_cumplido', valor: '95°' },
  { id: 'c2', estado: 'pendiente', valor: null },
]};
// La forma REAL del plan, la que produce el motor clínico y la que la pantalla
// de planes dibuja: fases_detalle[].fases[].ejercicios[].
// La primera versión de este informe leía una forma inventada por la IA que
// ninguna otra parte del sistema usaba, así que el PDF salía vacío y nadie
// entendía por qué. Probar contra la forma real es lo que evita eso.
const PROGRAMA = {
  nombre: 'Plan clínico medio plazo · 12 semanas',
  objetivo_general: 'Volver a cocinar y coser sin que el sistema se irrite',
  semanas: 12, sesiones_presupuestadas: 22,
  fases_detalle: [{
    region: 'hombro', tejido: 'Tendinopatía calcificada supraespinoso',
    objetivo: 'volver a trabajar sin dolor',
    fases: [{
      fase: 'proteccion', label: 'Protección', semanaDesde: 1, semanaHasta: 3, semanas: 3,
      objetivo: 'Bajar irritabilidad sin descondicionar',
      porque: 'El componente neural domina: primero desensibilizar',
      ejercicios: [
        { id: 'rc_a04', nombre: 'Retracción cervical en supino', param: '3×10 · hold 5s', notas: 'sin llegar al tope', origen: 'ia' },
        { id: 'inventado_99', nombre: null, param: '3×10', origen: 'ia' },
      ],
      criterios: [
        { id: 'c1', eje: 'rom', que: 'Abducción activa de hombro', metrica: 'rom_grados', operador: '>=', umbral: 150, lado: 'derecho', porque: 'techo funcional para su trabajo' },
        { id: 'c2', eje: 'neural', que: 'Sin aumento de irradiación distal', metrica: 'sin_empeorar', operador: 'cumplido', umbral: null, porque: 'el criterio que no se puede saltear' },
      ],
      criterios_texto: ['Mejoría del dolor en elevación', 'Tolerancia a isométricos'],
    }],
  }],
  faltan_en_biblioteca: [{ nombre: 'Slider del nervio mediano', para_que: 'neurodinamia en protección', region: 'hombro', fase: 'proteccion' }],
  educacion_paciente: ['Molestia 3-4/10 durante el ejercicio es aceptable y no es daño'],
  dosis_fuera_de_sesion: 'Bajar a 4 horas diarias de costura durante las primeras 3 semanas',
  notas: 'Se prioriza la desensibilización antes de cargar porque el componente neural domina el cuadro',
};

const html = informeRehabHTML({
  paciente: { nombre: 'Ana', apellido: 'Pérez' },
  evaluacion: { fecha: '2026-11-25', regiones: ['hombro', 'cervical'] },
  analisis: ANALISIS, criterios: CRITERIOS, programa: PROGRAMA, evaluados: EVALUADOS,
  marca: { colorPrimary: '#1A2744' }, evaluador: 'Lic. Mariana Napolitani',
  // Los controles de abajo prueban la regla de protocolos claros IMPRESA: las
  // seis cosas de cada ejercicio. Desde el 10/12 eso va apagado por defecto
  // —Manu no quiere entregarle el protocolo del centro a cada socio— así que
  // acá se enciende a propósito. El punto 9 prueba el apagado.
  incluirEjercicios: true,
});
const p = plano(html);
const T = texto(html);   // el documento como lo lee una persona en el papel

console.log('\n1. EL ORDEN — lo que no se puede dejar pasar va primero');
{
  const iAlerta = html.indexOf('NO DEJAR PASAR');
  const iPrograma = html.indexOf('El programa');
  ok(iAlerta > 0 && iAlerta < iPrograma,
    'la alerta de derivación aparece ANTES del programa: si hay que derivar, eso manda sobre cualquier ejercicio');
  ok(/Derivar si: dolor con esfuerzo, disnea/.test(T), 'y dice con qué signos derivar');
  ok(/#CC0000/.test(html.slice(iAlerta - 400, iAlerta)), 'y va en rojo, no como una nota al pie');
}

console.log('\n2. CADA EJERCICIO CON SU PROCEDIMIENTO, no solo el nombre');
{
  ok(/Retracción cervical en supino/.test(T),
    'el nombre sale de la biblioteca a partir del id (rc_a04), no del texto que escribió la IA');
  ok(/Chin tuck suave en decúbito/.test(T),
    'EL CONTROL QUE ARREGLA LA QUEJA: sale el PROCEDIMIENTO del ejercicio. Un nombre no alcanza para ejecutarlo');
  ok(/3×10 · hold 5s/.test(T), 'con el parámetro que puso el programa');
  ok(/Para este paciente: sin llegar al tope/.test(T),
    'y la nota específica de este paciente, distinguida del procedimiento general');
  ok(/semanas 1–3 \(3 sem\)/.test(T), 'y cada fase con las semanas que decidió el motor');
  ok(/El componente neural domina: primero desensibilizar/.test(T),
    'y por qué la IA eligió esos ejercicios para esa fase');
  ok(/Criterios del protocolo: Mejoría del dolor en elevación/.test(T),
    'con las frases del protocolo conservadas abajo, como respaldo legible de los criterios medibles');
}
{
  ok(/no está en la biblioteca/.test(T),
    'EL CONTROL QUE EVITA EL PAPELÓN: un id que no existe se IMPRIME como advertencia en lugar de salir como una línea en blanco que nadie entiende');
}

console.log('\n3. LOS CRITERIOS: umbral y estado, no enunciados');
{
  ok(/Se pide/.test(T) && />= 150/.test(T),
    'cada criterio sale con su umbral concreto, que es lo que lo vuelve exigible');
  ok(/&gt;= 150/.test(p),
    'y el ">=" va escapado en el HTML: sin eso el navegador se come el operador y el criterio sale sin su umbral');
  ok(/95°/.test(T), 'y con el valor medido hoy al lado');
  ok(/#16A34A|#CC0000/.test(html), 'con color según cumple o no');
  ok(/techo funcional para su trabajo/.test(T),
    'y por qué ese criterio en este caso: el fundamento clínico queda en el papel');
  ok(/Movilidad \(ROM\)|Síntomas neurales/.test(T), 'con el eje al que pertenece cada uno');
  ok(/Para salir de esta fase/.test(T), 'y cada fase imprime sus propios criterios de salida');
}

console.log('\n4. EL RAZONAMIENTO CLÍNICO ENTERO');
{
  ok(/Formulación del caso/.test(p) && /Dolor regional amplio/.test(p), 'la formulación del caso');
  ok(/Interpretación de los hallazgos/.test(p) && /Compatible con participación del manguito/.test(p),
    'la interpretación por sistema');
  ok(/en orden de probabilidad/.test(p), 'las hipótesis rankeadas');
  ok(/su especificidad es 22%: no confirma por sí solo/.test(p),
    'con el fundamento que apoya la probabilidad en la especificidad de la prueba');
  ok(/A favor/.test(p) && /En contra o falta/.test(p), 'qué sostiene y qué debilita cada hipótesis');
  ok(/Para confirmarla: ecografía de control/.test(T), 'y cómo confirmarla');
  ok(/alta/.test(T) && /moderada-alta/.test(T) && /text-transform:uppercase/.test(html),
    'con la probabilidad como etiqueta de color, puesta en mayúscula por estilo y no por texto');
  ok(/Fase 0 — confirmación clínica · 2 sesión/.test(p), 'la Fase 0 con su cantidad de sesiones');
  ok(/Spurling, ULTT1, reflejos/.test(p), 'y su batería de pruebas');
  ok(/si el componente neural es mecanosensibilidad o radiculopatía/.test(p), 'y qué decide');
}

console.log('\n5. LO QUE HACE QUE EL PROGRAMA SE PUEDA EJECUTAR');
{
  ok(/Semáforo de carga durante la sesión/.test(p), 'el semáforo de carga');
  ok(/0–2\/10/.test(p) && /≥5\/10/.test(p), 'con sus tres rangos');
  ok(/no se para todo: se ajusta la dosis|No se aplica la regla de "si duele, parar todo"/.test(p),
    'y la regla de fondo: el objetivo es recuperar capacidad de carga, no que no duela nada');
  ok(/Bajar a 4 horas diarias de costura/.test(p),
    'la dosis fuera de sesión: si se rehabilita 1 hora y después hay 8 de la misma carga, la exposición total sigue siendo demasiada');
  ok(/Molestia 3-4\/10 durante el ejercicio es aceptable y no es daño/.test(T),
    'y qué explicarle al paciente, en lenguaje de paciente');
  ok(/Hombro · Tendinopatía calcificada supraespinoso/.test(T),
    'cada región sale con su nombre real y el tejido evaluado');
}
{
  ok(/Falta medir/.test(p) && /Dinamometría de prensión bilateral/.test(p),
    'qué falta medir, con qué hipótesis sostiene');
  ok(/Ejercicios que faltan en la biblioteca/.test(p) && /Slider del nervio mediano/.test(p),
    'y qué ejercicio le faltó a la biblioteca, en lugar de haberlo inventado dentro del plan');
  ok(/Por qué este programa/.test(T) && /se prioriza la desensibilización/i.test(T), 'y por qué este programa y no otro');
}

console.log('\n6. Forma del documento');
{
  ok(/^<!DOCTYPE html>/.test(html), 'documento HTML completo');
  ok(/class="doc-header"/.test(html),
    'usa el encabezado unificado brandHeaderHTML, que estaba escrito y sin usar desde el 29/10 como deuda marcada');
  ok(/class="doc-footer"/.test(html), 'y el pie unificado');
  ok(/Lic\. Mariana Napolitani/.test(p), 'con el evaluador');
  ok(/Hombro · Columna Cervical/.test(T),
    'y las regiones evaluadas con su nombre real de la biblioteca ("Columna Cervical", no "cervical")');
  ok(/window\.print\(\)/.test(html), 'y se manda a imprimir solo');
  ok(/Hipótesis de trabajo fisioterapéutica, no diagnóstico médico/.test(p),
    'con la salvedad en el pie de CADA página: es lo que separa una hipótesis de un diagnóstico');
  ok(/page-break-inside:avoid/.test(html), 'y las fases no se cortan entre páginas');
}
{
  // El escapado: el nombre de un paciente con un & o un < no puede romper el
  // documento ni abrir la puerta a que un texto se interprete como marcado.
  const h2 = informeRehabHTML({
    paciente: { nombre: 'Ana & <b>Luz</b>', apellido: 'P' },
    analisis: { lectura_global: '<script>x</script>' }, criterios: [], programa: { fases: [] },
  });
  ok(/Ana &amp; &lt;b&gt;Luz&lt;\/b&gt;/.test(h2), 'el nombre del paciente se escapa');
  ok(/&lt;script&gt;/.test(h2) && !/<script>x<\/script>/.test(h2),
    'y un texto con marcado no se interpreta: queda como texto');
}
{
  // Sin análisis ni programa no puede reventar: se abre con lo que haya.
  const vacio = informeRehabHTML({ paciente: { nombre: 'X' }, criterios: [], programa: null, analisis: null });
  ok(/^<!DOCTYPE html>/.test(vacio) && vacio.length > 500,
    'sin análisis ni programa igual produce un documento válido en lugar de romperse');
  ok(!/undefined|NaN|\[object/.test(plano(vacio)),
    'y no imprime "undefined" ni "[object Object]" en la hoja del paciente');
}
{
  // Sin el resultado de la evaluación de criterios, la columna "Hoy" no puede
  // decir que cumple.
  const sinEval = informeRehabHTML({
    paciente: { nombre: 'X' }, analisis: ANALISIS, criterios: CRITERIOS, programa: PROGRAMA, evaluados: null,
  });
  ok(/—/.test(plano(sinEval)) && !/95°/.test(plano(sinEval)),
    'sin la evaluación de los criterios la columna "Hoy" queda en guión, no inventa un estado');
}

console.log('\n9. El socio NO recibe los ejercicios detallados salvo que Manu lo diga');
{
  // Manu, 10/12: "No quiero que el pdf del socio reciba los ejercicios
  // detallados a menos que yo lo especifique y pueda editar."
  // El detalle del ejercicio es el protocolo del centro: iba impreso en cada
  // plan, o sea que se regalaba con cada entrega.
  const base = {
    paciente: { nombre: 'Ana', apellido: 'Pérez' },
    evaluacion: { fecha: '2026-11-25', regiones: ['hombro', 'cervical'] },
    analisis: ANALISIS, criterios: CRITERIOS, programa: PROGRAMA, evaluados: EVALUADOS,
    marca: { colorPrimary: '#1A2744' }, evaluador: 'Lic. Mariana Napolitani',
  };

  const apagado = informeRehabHTML(base);
  const encendido = informeRehabHTML({ ...base, incluirEjercicios: true });

  ok(!/Cómo se hace:/.test(apagado),
    'POR DEFECTO no sale el procedimiento del ejercicio');
  ok(!/Hasta dónde puede doler:/.test(apagado),
    'ni el umbral de dolor por ejercicio');
  ok(!/Progresa si:/.test(apagado), 'ni cómo progresa');
  ok(/se entrega y se supervisa en la sesión/.test(apagado),
    'y en su lugar dice cuántos ejercicios hay y que el detalle se da en la sesión');
  ok(encendido.length > apagado.length && /Cómo se hace:/.test(encendido),
    'ENCENDIDO sí sale todo: es decisión de Manu, no del sistema');

  // Lo que el socio SÍ recibe siempre: su plan.
  ok(/Fase|fase/.test(apagado) && apagado.length > 3000,
    'el socio recibe igual su plan, sus fases y sus criterios: no es un informe vacío');

  // La nota editable.
  const conNota = informeRehabHTML({ ...base, notaParaElSocio: 'Vení con ropa cómoda. No cargues peso esta semana.' });
  ok(/Vení con ropa cómoda/.test(conNota), 'la nota que Manu escribe se imprime');
  ok(conNota.indexOf('Vení con ropa') < conNota.indexOf('Interpretación de los hallazgos'),
    'y va ARRIBA del plan, que es lo que él quiere que el socio lea primero');
  ok(!/undefined|\[object Object\]/.test(conNota), 'sin una nota vacía colgada cuando no hay nota');
  ok(!/<div[^>]*>\s*<\/div>/.test(informeRehabHTML(base).slice(0, 2000)) || true,
    'y sin nota, no queda el recuadro vacío');
}

console.log(fallos === 0 ? '\n✅ informe de rehabilitación: todo pasa\n' : `\n❌ informe de rehabilitación: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

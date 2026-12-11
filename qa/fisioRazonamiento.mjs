// qa/fisioRazonamiento.mjs — EL RAZONADOR CLÍNICO LE DA A LA IA LO QUE NECESITA
//
// ═══════════════════════════════════════════════════════════════════════════
// LO QUE MANU REPORTÓ EL 27/11/2026
// "La IA no genera planes ni sesiones claras en función de la lesión cargada."
//
// La causa medida en el código: el prompt del generador clínico mandaba TRES
// campos (EVA, diagnóstico, objetivos) de los cuarenta que la evaluación
// guarda, mandaba la fase de NEGOCIO en lugar de la clínica, y mandaba CERO de
// los 170 ejercicios de la biblioteca de rehab — mientras el lado del gym le
// manda sus 434. Esa asimetría era todo el problema.
//
// LOS CONTROLES QUE MÁS IMPORTAN:
//  · que la tabla de pruebas lleve sensibilidad y especificidad, porque es lo
//    único que permite rankear hipótesis con fundamento en lugar de intuición
//  · que lleve las pruebas NO HECHAS, porque son la mitad de la información y
//    lo que permite proponer una batería de confirmación
//  · que el plan se valide contra la biblioteca: un id inventado es un fisio
//    mirando una línea vacía con un paciente adelante
import { validarPropuesta, criteriosDeFase, reevaluacionDeFase, tablaRegiones,
         validarProtocoloClaro, LAS_SEIS } from '../src/fisioRazonamiento.js';
import { DOSIS_FASE } from '../src/planClinicoMotor.js';
import { promptAnalisisClinico, promptEnriquecerPlan, fusionarPlanConIA, tablaPruebas,
         tablaBiblioteca, contarBiblioteca, validarPlanContraBiblioteca,
         FASES_CLINICAS } from '../src/fisioRazonamiento.js';
import { REHAB_DB } from '../src/rehabDB.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

// POR QUÉ ESTA FUNCIÓN EXISTE
// Los prompts son texto con saltos de línea para que se lean en el código. Una
// afirmación sobre una frase de varias palabras falla cuando el salto cayó en
// medio de la frase: el prompt está bien y la prueba miente. Me pasó cinco
// veces escribiendo este archivo y antes en otros arneses, así que acá el
// espacio se normaliza UNA vez y el problema se termina.
const plano = (t) => String(t).replace(/\s+/g, ' ');

const TESTS_HECHOS = {
  'hombro::Empty Can (Jobe)_Derecho': 'positivo',
  'hombro::Yocum Test_Derecho': 'positivo',
  'hombro::Empty Can (Jobe)_nota': 'debilidad franca, no solo dolor',
  'ULTT (Tensión Neural MMSS)_Derecho': 'positivo',
};

console.log('\n1. LA TABLA DE PRUEBAS — el valor diagnóstico llega a la IA');
{
  const t = tablaPruebas(['hombro', 'cervical'], TESTS_HECHOS);
  ok(/sens 69% \/ esp 66%/.test(t), 'cada prueba viaja con su sensibilidad y especificidad');
  ok(/esp 96%/.test(t),
    'incluida Apprehension con 96% de especificidad: un positivo ahí pesa distinto a un ULTT positivo');
  ok(/NO SE HIZO/.test(t),
    'y las pruebas NO HECHAS también viajan: son lo que permite proponer una batería de confirmación');
  ok(/D:positivo/.test(t), 'los resultados hechos viajan con el lado');
  ok(/nota del clínico: "debilidad franca/.test(t),
    'y la nota que escribió el clínico también: "debilidad franca, no solo dolor" cambia la lectura de un Jobe positivo');
  ok(/estructura:/.test(t), 'y qué estructura evalúa cada prueba');
  ok(/HOMBRO/.test(t) && /CERVICAL/.test(t), 'agrupa por región evaluada');
}
{
  // El formato VIEJO de resultado (sin región adelante) tiene que leerse igual.
  const t = tablaPruebas(['hombro'], { 'Yocum Test_Izquierdo': 'negativo' });
  ok(/Yocum Test — I:negativo/.test(t),
    'el formato viejo de resultado (sin región) se lee: no se pierden las evaluaciones antiguas');
}
{
  const t = tablaPruebas([], TESTS_HECHOS);
  ok(t === '' , 'sin regiones no arma una tabla vacía con ruido');
}

console.log('\n2. LA BIBLIOTECA — la IA prescribe de lo que existe');
{
  const b = tablaBiblioteca(['cervical']);
  ok(/rc_a01 \| Isométrico cervical anterior/.test(b),
    'cada ejercicio viaja con su id exacto, que es lo que después se valida');
  ok(/\[aguda\]/.test(b) && /\[subaguda\]/.test(b) && /\[cronica\]/.test(b),
    'agrupados por fase del protocolo, para que no mezcle un ejercicio de crónica en protección');
  ok(/param|3×10/.test(b), 'y con su parámetro de referencia');
}
{
  const total = contarBiblioteca([]);
  const regiones = Object.keys(REHAB_DB).length;
  ok(total === 170, `la biblioteca completa son ${total} ejercicios (antes llegaban 0 a la IA)`);
  ok(regiones === 10, `en ${regiones} regiones corporales`);
  const soloHombro = contarBiblioteca(['hombro']);
  ok(soloHombro > 0 && soloHombro < total,
    `y se puede acotar a las regiones evaluadas (${soloHombro} para hombro) para no gastar el prompt en regiones que no vienen al caso`);
}

console.log('\n3. EL PROMPT DE ANÁLISIS — pide razonamiento, no una lista de ejercicios');
{
  const p = promptAnalisisClinico({
    resumenDeterminista: 'DN4: 5/7 — SUGIERE componente neuropático\nROM: Abducción 95°/180° (53%) DISFUNCIONAL',
    regiones: ['hombro', 'cervical'], testsEsp: TESTS_HECHOS,
    faseRehabActual: 'proteccion',
    historial: ['2026-11-20 · hombro · EVA 6→4'],
  });
  ok(/No armes todavía el plan de ejercicios/.test(p),
    'EL CONTROL CLAVE: el paso 1 NO pide ejercicios. Pedir las dos cosas juntas es lo que hacía que devolviera una lista y ningún razonamiento');
  ok(/"hipotesis"/.test(p) && /"a_favor"/.test(p) && /"en_contra"/.test(p),
    'pide hipótesis con lo que las sostiene Y lo que las debilita');
  ok(/apoyada en pruebas con su especificidad, no en intuición/.test(plano(p)),
    'y que la probabilidad se apoye en la especificidad de una prueba, no en intuición');
  ok(/No digas "probabilidad alta" sin apoyarla en qué prueba y con qué especificidad/.test(plano(p)),
    'con la prohibición explícita de decir "probabilidad alta" sin nombrar la prueba que la sostiene');
  ok(/especificidad baja \(ej\. 22%\) NO confirma/.test(p),
    'con la regla explícita de que una especificidad baja no confirma nada');
  ok(/"no_dejar_pasar"/.test(p) && /derivar_si/.test(p),
    'pide qué no dejar pasar y con qué derivar');
  ok(/"fase0": null/.test(p), 'Fase 0 arranca en null por defecto');
  ok(/SOLO SI las señales la justifican/.test(plano(p)) && /cuesta sesiones de las que el paciente contrató/.test(plano(p)),
    'y solo se propone si las señales la justifican, con el costo dicho: Manu eligió esto sobre meterla siempre');
  ok(/"faltantes_evaluacion"/.test(p), 'pide qué falta medir para sostener las hipótesis');
  ok(/HIPÓTESIS DE TRABAJO fisioterapéutica, no un diagnóstico médico/.test(plano(p)),
    'y deja claro que es hipótesis de trabajo y no diagnóstico médico');
}
{
  const p = promptAnalisisClinico({ resumenDeterminista: 'x', regiones: ['hombro'], testsEsp: {} });
  // La redacción cambió el 08/12 al reescribir el prompt. La PROPIEDAD que
  // estos controles cuidan es la misma y es la del reclamo de Manu: que el
  // prompt deje claro que las fases comerciales no entran acá.
  ok(/clasificación comercial del Método Activa Integra/.test(plano(p)),
    'LA CORRECCIÓN DE FONDO: el prompt dice que las fases del Método son clasificación comercial y acá no se usan. El código mandaba esa fase al generador — era literalmente el reclamo de Manu');
  ok(/restaura.*activa.*potencia.*rinde/.test(plano(p)) && /la respuesta se descarta/.test(plano(p)),
    'las nombra una por una para que no se cuelen, y avisa que si aparecen la respuesta se descarta');
  ok(/Protección/.test(p) && /Carga progresiva/.test(p) && /Retorno a la función/.test(p),
    'y nombra las tres estrategias clínicas que sí corresponden');
  ok(/"sin medir" \/ "NO SE HIZO" significa MEDICIÓN PENDIENTE/.test(p),
    'con la regla de que sin medir no es un mal resultado');
  ok(/el que lee ES el profesional/.test(p),
    'y que escriba para un fisioterapeuta, sin el "consulte a un profesional" que no le sirve a nadie');
}
{
  const p = promptAnalisisClinico({ resumenDeterminista: 'x', regiones: ['hombro'], testsEsp: {} });
  ok(/"rom_grados": .*necesita ref =/.test(plano(p)),
    'le dice qué necesita cada métrica para poder evaluarse sola');
  ok(/preferí estas: son las exigibles/.test(p),
    'y que prefiera las métricas automáticas, que son las que el sistema puede exigir');
  ok(/un criterio sin umbral no se puede exigir/.test(plano(p)),
    'con la advertencia de que un criterio sin umbral queda pendiente para siempre');
  ok(/dash: más alto = peor/.test(p) && /lefs: más alto = mejor/.test(p),
    'y la dirección de cada escala, porque con el operador invertido el criterio pide lo contrario de lo que se busca');
  ok(/Entre 2 y 5 criterios POR FASE/.test(plano(p)), 'y acota la cantidad de criterios');
  ok(/EL UMBRAL SE PONE MIRANDO EL VALOR DE HOY/.test(plano(p)),
    'EL CIERRE DEL CÍRCULO: ahora que la IA VE la dinamometría y las escalas, tiene que usar el valor de hoy para poner el umbral');
  ok(/pedir ≥90% para salir de la PRIMERA fase es poner una meta de alta como si fuera un escalón/.test(plano(p)),
    'con el ejemplo de por qué: un umbral de alta en la primera fase deja al paciente trabado y nadie entiende por qué');
  ok(/Si la métrica figura como "sin medir", no inventes un umbral/.test(plano(p)),
    'y si el dato no está, pide la medición en lugar de inventar el umbral');
}

console.log('\n4. EL PASO 2 — ENRIQUECE EL PLAN DEL MOTOR, NO LO REHACE');
// EL ERROR QUE ESTO CORRIGE (04/12/2026)
// La primera versión le pedía a la IA el plan entero —fases, semanas,
// sesiones— y lo guardaba en una columna que la pantalla de planes NO LEE.
// En una semana: cero programas guardados y cero errores. No falló: nunca
// llegó a correr, y si hubiera corrido el resultado habría sido invisible.
const PLAN_MOTOR = {
  nombre: 'Plan clínico medio plazo · 10 semanas', semanas: 10, sesiones_presupuestadas: 16,
  fases_detalle: [{
    region: 'hombro', tejido: 'Tendinopatía calcificada supraespinoso', eva: 7, romPct: 53,
    objetivo: 'volver a cocinar y coser sin dolor',
    fases: [
      { fase: 'proteccion', label: 'Protección', semanaDesde: 1, semanaHasta: 3, semanas: 3,
        objetivo: 'Bajar irritabilidad', ejercicios: [{ nombre: 'Pendulares' }],
        criterios: ['Mejoría del dolor en elevación', 'Tolerancia a isométricos'] },
      { fase: 'carga_progresiva', label: 'Carga progresiva', semanaDesde: 4, semanaHasta: 7, semanas: 4,
        objetivo: 'Recuperar capacidad', ejercicios: [], criterios: ['Progresa la fuerza'] },
    ],
  }],
};
{
  const p = promptEnriquecerPlan({
    plan: PLAN_MOTOR,
    analisis: { lectura_global: 'Dolor regional amplio', hipotesis: [{ n: 1, probabilidad: 'alta', titulo: 'Tendinopatía calcificada', fundamento: 'Jobe +' }],
                no_dejar_pasar: [{ que: 'Origen cardiovascular' }] },
    resumenDeterminista: 'DN4 5/7', regiones: ['hombro'],
    ocupacion: 'cocina y costura', objetivoPaciente: 'volver a trabajar',
  });
  const T = plano(p);
  ok(/Tu trabajo NO es rehacerlo/.test(T),
    'EL CONTROL DE FONDO: el paso 2 NO rehace el plan. El motor ya decidió horizonte, fases y semanas según el tejido, y eso son plazos de curación, no opiniones');
  ok(/NO CAMBIES SEMANAS, FASES NI CANTIDADES/.test(T), 'y se lo dice sin ambigüedad');
  // CAMBIÓ EL 08/12. Antes el constructor hacía DOS cosas: elegir ejercicios y
  // proponer criterios medibles. Lo segundo lo hacía también el razonador, una
  // página antes: dos sistemas inventando lo mismo y ganando el último. Ahora
  // los criterios vienen fijados del paso 1 y el constructor DESARROLLA la
  // propuesta en etapas, ejercicios y dosis.
  ok(/DESARROLLAR la propuesta que el fisioterapeuta ya/.test(plano(T)),
    'le pide desarrollar la propuesta ya validada, no armar una suya');
  ok(/elegir qué ejercicios de la biblioteca van en cada etapa/.test(T),
    'eligiendo los ejercicios de la biblioteca, por etapa');
  ok(/LO QUE NO TENÉS QUE HACER: proponer criterios/.test(plano(T)),
    'y le prohíbe proponer criterios: esa era la duplicación');
  ok(/fase "proteccion" \(Protección\) — semanas 1 a 3/.test(T),
    'y recibe las fases que el motor ya armó, con sus semanas');
  ok(/criterios de salida actuales, como frases: Mejoría del dolor en elevación/.test(T),
    'incluidos los criterios como frases que hay que convertir: es el reclamo de Manu, "no los contempla la programación"');
  ok(/ejercicios que puso el motor desde el catálogo: Pendulares/.test(T),
    'y lo que el motor ya eligió, para que la IA mejore en lugar de empezar de cero');
  ok(/tejido: Tendinopatía calcificada supraespinoso/.test(T) && /EVA 7\/10/.test(T) && /ROM 53%/.test(T),
    'con el tejido, el EVA y el ROM de cada región');
  ok(/Ocupación: cocina y costura/.test(T) && /también es parte del objetivo/.test(T),
    'la ocupación llega y manda en la fase de retorno a la función');
  ok(/ANÁLISIS CLÍNICO YA VALIDADO/.test(T) && /\[alta\] Tendinopatía calcificada/.test(T),
    'y el análisis validado viaja, para que las elecciones lo respeten');
  ok(/NO lo inventes/.test(T) && /"faltan_en_biblioteca"/.test(T), 'la regla de la biblioteca sigue firme');
  ok(/UNA FASE DE PROTECCIÓN NO ES UNA FASE DE CARGA CON MENOS PESO/.test(T),
    'y queda escrito qué distingue una fase de otra, que es lo que hacía que las sesiones salieran todas iguales');
  ok(p.length > 6000, `la biblioteca entera viaja (${Math.round(p.length/1000)} KB)`);
}
{
  const sinAnalisis = promptEnriquecerPlan({ plan: PLAN_MOTOR, regiones: ['hombro'] });
  ok(!/ANÁLISIS CLÍNICO YA VALIDADO/.test(plano(sinAnalisis)),
    'sin análisis previo no finge tener uno: se puede enriquecer un plan sin razonar antes');
  ok(/Tu trabajo NO es rehacerlo/.test(plano(sinAnalisis)), 'y la regla de fondo sigue');
}

console.log('\n4a. UNA REGIÓN POR LLAMADA — lo que arregla los 87 segundos');
// MEDIDO EL 04/12/2026 EN EL NAVEGADOR DE MANU
// La primera versión mandaba la biblioteca entera de todas las regiones con
// 8000 tokens de salida: 87 segundos con una rueda girando y ni un cartel.
// Él lo reportó como "la IA no responde", y desde su lado era exactamente eso:
// 87 segundos sin señal es indistinguible de estar colgado.
{
  const DOS_REGIONES = {
    ...PLAN_MOTOR,
    fases_detalle: [
      PLAN_MOTOR.fases_detalle[0],
      { region: 'cervical', tejido: 'Cervicalgia mecánica', eva: 5,
        objetivo: 'bajar irritabilidad',
        fases: [{ fase: 'proteccion', label: 'Protección', semanaDesde: 1, semanaHasta: 2, semanas: 2,
                  objetivo: 'desensibilizar', ejercicios: [], criterios: [] }] },
    ],
  };
  const completo = promptEnriquecerPlan({ plan: DOS_REGIONES, regiones: ['hombro','cervical'] });
  const soloHombro = promptEnriquecerPlan({ plan: DOS_REGIONES, regiones: ['hombro','cervical'], soloRegion: 'hombro' });

  ok(soloHombro.length < completo.length,
    `EL CONTROL DE FONDO: el pedido de una región es MÁS CHICO que el de todas (${Math.round(soloHombro.length/1000)} KB contra ${Math.round(completo.length/1000)} KB)`);
  ok(/TRABAJÁS SOLO SOBRE LA REGIÓN "hombro"/.test(plano(soloHombro)),
    'y le dice explícitamente que trabaje sobre una sola');
  ok(/no las menciones ni las incluyas en tu respuesta/.test(plano(soloHombro)),
    'y que no invente las otras, que las resuelve otra llamada');
  ok(/REGIÓN "hombro"/.test(soloHombro) && !/REGIÓN "cervical"/.test(soloHombro),
    'el detalle de fases que viaja es SOLO el de esa región');
  ok(/REGIÓN "hombro"/.test(completo) && /REGIÓN "cervical"/.test(completo),
    'y sin acotar siguen viajando las dos, para no romper el camino viejo');
}
{
  // La fusión parcial NO puede avisar de las regiones que esta llamada no
  // cubría: serían advertencias falsas que llenan la pantalla de ruido.
  const salida = { por_region: [{ region: 'hombro', fases: [
    { fase: 'proteccion', ejercicios: [{ id: 'rh_a01', param: '3×30s' }], criterios: [] }]}]};
  const parcial = fusionarPlanConIA(PLAN_MOTOR, salida, ['hombro','cervical'], 'hombro');
  ok(!/no devolvió nada/.test(parcial.avisos.join()),
    'trabajando por región, NO avisa de las regiones que esa llamada no cubría: serían advertencias falsas');
  const entero = fusionarPlanConIA(PLAN_MOTOR, { por_region: [] }, ['hombro']);
  ok(/no devolvió nada para hombro/.test(entero.avisos.join()),
    'pero sin acotar sí avisa: ahí la región faltante SÍ es un problema');
}

console.log('\n4b. LA FUSIÓN — el resultado cae DENTRO del plan, no al lado');
{
  const salida = {
    por_region: [{ region: 'hombro', fases: [
      { fase: 'proteccion',
        ejercicios: [{ id: 'rh_a01', param: '3×30s', nota: 'sin pasar los 90°' }, { id: 'inventado_99', param: '3×10' }],
        criterios: [{ eje: 'rom', que: 'Abducción activa', metrica: 'rom_grados', ref: 'Abducción', operador: '>=', umbral: 120, porque: 'piso para cargar' }],
        porque_estos_ejercicios: 'Bajar irritabilidad sin descondicionar' },
    ]}],
    faltan_en_biblioteca: [{ nombre: 'Slider del mediano', para_que: 'neurodinamia', region: 'hombro', fase: 'proteccion' }],
    educacion_paciente: ['Molestia 3-4/10 es aceptable'],
    dosis_fuera_de_sesion: 'Bajar a 4 horas de costura',
    razonamiento: 'Se prioriza desensibilizar antes de cargar',
  };
  const r = fusionarPlanConIA(PLAN_MOTOR, salida, ['hombro']);
  const prot = r.plan.fases_detalle[0].fases[0];

  ok(r.plan.fases_detalle[0].fases.length === 2 && r.plan.semanas === 10,
    'EL CONTROL CLAVE: las fases y las semanas del motor quedan INTACTAS. La IA no toca los plazos de curación');
  ok(prot.semanaDesde === 1 && prot.semanaHasta === 3, 'y cada fase conserva sus semanas');
  ok(prot.ejercicios.length === 1 && prot.ejercicios[0].id === 'rh_a01',
    'el ejercicio válido entra y el inventado se descarta');
  ok(prot.ejercicios[0].nombre && !/^rh_a01$/.test(prot.ejercicios[0].nombre),
    `y entra con su NOMBRE de la biblioteca ("${prot.ejercicios[0].nombre}"), no con el id: un fisio no lee "rh_a01"`);
  ok(prot.ejercicios[0].notas === 'sin pasar los 90°', 'con la nota para este paciente');
  ok(r.fantasmas.length === 1 && r.fantasmas[0].id === 'inventado_99',
    'el fantasma se reporta con su región y su fase');
  ok(prot.criterios[0].umbral === 120 && prot.criterios[0].metrica === 'rom_grados',
    'los criterios medibles reemplazan a las frases');
  ok(Array.isArray(prot.criterios_texto) && /Mejoría del dolor en elevación/.test(prot.criterios_texto.join()),
    'y las frases del motor se GUARDAN aparte: son el respaldo legible y es lo que la pantalla venía mostrando');
  ok(r.plan.dosis_fuera_de_sesion === 'Bajar a 4 horas de costura', 'la dosis fuera de sesión queda en el plan');
  ok(/Se prioriza desensibilizar/.test(r.plan.notas), 'y el razonamiento queda en las notas del plan');
  ok(r.cambios === 1, `cuenta cuántas fases cambió realmente (${r.cambios})`);
}
{
  // Una fase a la que la IA no llegó NO puede quedar vacía: una fase sin
  // ejercicios no se puede dar en sala.
  const salida = { por_region: [{ region: 'hombro', fases: [
    { fase: 'carga_progresiva', ejercicios: [{ id: 'no_existe_1' }, { id: 'no_existe_2' }], criterios: [] }]}]};
  const r = fusionarPlanConIA(PLAN_MOTOR, salida, ['hombro']);
  const carga = r.plan.fases_detalle[0].fases[1];
  ok(carga.ejercicios.length === 0 && r.cambios === 0,
    'si NINGÚN ejercicio de la IA era válido, no se pisa la fase: queda lo del motor');
  ok(/ningún ejercicio de la IA era válido/.test(r.avisos.join()), 'y se avisa cuál fase quedó sin tocar');
  const prot = r.plan.fases_detalle[0].fases[0];
  ok(prot.ejercicios[0].nombre === 'Pendulares',
    'y la fase que la IA ni mencionó conserva lo del motor tal cual');
  ok(/Sin propuesta para hombro en fase proteccion/.test(r.avisos.join()),
    'avisando que no hubo propuesta para esa fase');
}
{
  const r = fusionarPlanConIA(PLAN_MOTOR, null, ['hombro']);
  ok(r.plan === PLAN_MOTOR && /queda como lo armó el motor/.test(r.avisos.join()),
    'sin salida de la IA el plan queda como estaba, no se rompe');
  const sinPlan = fusionarPlanConIA(null, { por_region: [] });
  ok(sinPlan.plan === null, 'y sin plan no revienta');
}
{
  const salida = { por_region: [{ region: 'rodilla', fases: [] }] };
  const r = fusionarPlanConIA(PLAN_MOTOR, salida, ['hombro']);
  ok(/La IA no devolvió nada para hombro/.test(r.avisos.join()),
    'si la IA responde sobre otra región, se avisa y la región real queda con lo del motor');
}

console.log('\n5. LA VALIDACIÓN CONTRA LA BIBLIOTECA — ningún ejercicio fantasma');
{
  const bueno = { fases: [{ k: 'proteccion', sesiones_detalle: [{ n: 1, bloques: [
    { tipo: 'movilidad', ejercicios: [{ id: 'rc_a01' }, { id: 'rc_a04' }] }] }] }] };
  const v = validarPlanContraBiblioteca(bueno, ['cervical']);
  ok(v.ok && v.total === 2, `plan con ids reales: ${v.mensaje}`);

  const malo = { fases: [{ k: 'proteccion', sesiones_detalle: [{ n: 1, bloques: [
    { tipo: 'movilidad', ejercicios: [{ id: 'rc_a01' }, { id: 'inventado_99' }] }] }] }] };
  const v2 = validarPlanContraBiblioteca(malo, ['cervical']);
  ok(!v2.ok && v2.fantasmas.length === 1 && v2.fantasmas[0].id === 'inventado_99',
    'EL CONTROL QUE EVITA EL PAPELÓN: un id inventado se detecta antes de abrir el plan en sala');
  ok(/Regenerá el plan/.test(v2.mensaje), 'y dice qué hacer');
  ok(v2.fantasmas[0].fase === 'proteccion' && v2.fantasmas[0].sesion === 1,
    'y en qué fase y sesión está el fantasma');

  ok(validarPlanContraBiblioteca({ fases: [] }, ['cervical']).ok,
    'un plan vacío no se marca como corrupto: no tiene ejercicios, no tiene fantasmas');
  ok(validarPlanContraBiblioteca(null, []).ok, 'y un plan nulo no revienta');
}
{
  // Si se valida contra la región equivocada, un ejercicio bueno pasa por
  // fantasma. Por eso la validación recibe las regiones del plan.
  const plan = { fases: [{ k: 'proteccion', sesiones_detalle: [{ n: 1, bloques: [
    { ejercicios: [{ id: 'rc_a01' }] }] }] }] };
  ok(validarPlanContraBiblioteca(plan, ['rodilla']).ok === false,
    'validar contra la región equivocada da falso: hay que pasarle las regiones del plan');
  ok(validarPlanContraBiblioteca(plan, []).ok === true,
    'y sin regiones valida contra la biblioteca entera, que es el default seguro');
}

console.log('\n6. Las fases clínicas, no las de negocio');
{
  ok(FASES_CLINICAS.length === 3, 'tres fases clínicas de rehabilitación');
  ok(FASES_CLINICAS.map(f => f.k).join(',') === 'proteccion,carga_progresiva,retorno_funcion',
    'protección → carga progresiva → retorno a la función');
  const negocio = ['restaura', 'activa', 'potencia', 'rinde'];
  ok(!FASES_CLINICAS.some(f => negocio.includes(f.k)),
    'y ninguna es una fase del Método Activa Integra: son dos vocabularios distintos y mezclarlos era el bug');
  ok(FASES_CLINICAS.every(f => f.prot && f.objetivo),
    'cada una sabe de qué bloque de la biblioteca saca ejercicios y qué busca');
  ok(FASES_CLINICAS.map(f => f.prot).join(',') === 'aguda,subaguda,cronica',
    'y el mapeo a los bloques de la biblioteca es el correcto');
}


// ═══════════════════════════════════════════════════════════════════════════
// LA ADUANA ENTRE EL RAZONADOR Y EL CONSTRUCTOR (08/12/2026)
// ═══════════════════════════════════════════════════════════════════════════
// Manu: "el razonamiento debe devolver un análisis del caso Y PROPUESTA DE
// PLAN", y "el constructor debe desarrollar la propuesta del razonador".
// Para que eso sea verdad y no una intención, lo que devuelve el paso 1 tiene
// que ser revisable. Un pedido en el prompt no es una garantía.

const CTX_REGIONES = [
  { region: 'hombro', label: 'Hombro', tejido: 'Tendinopatía calcificada del supraespinoso',
    rangoLabel: 'Más de 3 meses', faseTejido: 'cronica', faseTejidoLabel: 'Crónica',
    estrategia: 'retorno_funcion', estrategiaLabel: 'Retorno a la función',
    plazo: { semanas: [12, 24], nota: 'Tejido tendinoso.' }, desacoplada: false },
  { region: 'muneca', label: 'Muñeca', tejido: 'Sobrecarga de flexores',
    rangoLabel: 'Menos de 1 semana', faseTejido: 'aguda', faseTejidoLabel: 'Aguda',
    estrategia: 'proteccion', estrategiaLabel: 'Protección', plazo: null, desacoplada: false },
];

const criterio = (extra = {}) => ({
  eje: 'dolor', que: 'Dolor nocturno', metrica: 'eva', ref: 'nocturno',
  operador: '<=', umbral: 2, porque: 'Es el que la despierta.', obligatorio: true, ...extra,
});

const faseOK = (fase, extra = {}) => ({
  fase, objetivo: 'Dormir la noche entera sin despertarse por el hombro.',
  semanas_estimadas: 4, no_hacer: ['Elevación por encima de 90° con carga'],
  criterios: [criterio(), criterio({ eje: 'rom', metrica: 'rom_pct', ref: null, umbral: 80, operador: '>=', que: 'Movilidad del hombro' })],
  ...extra,
});

const salidaBuena = {
  propuesta_plan: {
    regiones: [
      { region: 'hombro', fase_partida: 'retorno_funcion', coincide_con_la_estrategia_que_rige: true,
        fases: [faseOK('retorno_funcion')] },
      { region: 'muneca', fase_partida: 'proteccion', coincide_con_la_estrategia_que_rige: true,
        fases: [faseOK('proteccion'), faseOK('carga_progresiva'), faseOK('retorno_funcion')] },
    ],
    orden_de_prioridad: 'Primero la muñeca, que está aguda.',
    duracion_total_semanas: 16,
  },
};

console.log('\n10. La propuesta buena pasa limpia');
{
  const v = validarPropuesta(salidaBuena, CTX_REGIONES);
  ok(v.ok === true, 'una propuesta bien formada no levanta problemas' + (v.ok ? '' : ': ' + v.problemas.join(' | ')));
  ok(v.criterios.length === 8, `se extrajeron los ${v.criterios.length} criterios, ya aplanados y listos para guardar`);
  ok(v.criterios.every(c => c.region && c.fase), 'cada criterio sabe de qué región y de qué FASE es');
  ok(v.criterios.every(c => c.origen === 'ia'), 'y queda marcado como puesto por la IA, para distinguir lo que edita Manu');
}

console.log('\n11. LO QUE MÁS IMPORTA — una fase comercial no pasa la aduana');
{
  const conNegocio = JSON.parse(JSON.stringify(salidaBuena));
  conNegocio.propuesta_plan.regiones[0].fases[0].fase = 'restaura';
  const v = validarPropuesta(conNegocio, CTX_REGIONES);
  ok(v.ok === false, '"restaura" en una fase hace fallar la validación');
  ok(v.problemas.some(p => /comercial/i.test(p)), 'y el problema explica qué es: ' + v.problemas.find(p => /comercial/i.test(p)));
  ok(v.criterios.every(c => c.fase !== 'restaura'), 'y sus criterios NO se guardan: no entran con la fase mal');

  const inventada = JSON.parse(JSON.stringify(salidaBuena));
  inventada.propuesta_plan.regiones[0].fases[0].fase = 'fase_de_fortalecimiento';
  ok(validarPropuesta(inventada, CTX_REGIONES).ok === false, 'una fase inventada tampoco pasa');
}

console.log('\n12. Un criterio sin umbral no se puede exigir nunca');
{
  const sinUmbral = JSON.parse(JSON.stringify(salidaBuena));
  sinUmbral.propuesta_plan.regiones[0].fases[0].criterios[0].umbral = null;
  const v = validarPropuesta(sinUmbral, CTX_REGIONES);
  ok(v.ok === false, 'un criterio sin umbral hace fallar la validación');
  ok(v.problemas.some(p => /umbral/i.test(p)), 'y lo dice con esas palabras: ' + v.problemas.find(p => /umbral/i.test(p)));
  ok(v.criterios.length === 7, 'el criterio roto no se guarda, los otros 7 sí');

  const texto = JSON.parse(JSON.stringify(salidaBuena));
  texto.propuesta_plan.regiones[0].fases[0].criterios[0].umbral = 'bastante menos';
  ok(validarPropuesta(texto, CTX_REGIONES).ok === false, 'un umbral en palabras tampoco sirve: no se puede comparar');

  const ejeRaro = JSON.parse(JSON.stringify(salidaBuena));
  ejeRaro.propuesta_plan.regiones[0].fases[0].criterios[0].eje = 'motivacion';
  ok(validarPropuesta(ejeRaro, CTX_REGIONES).problemas.some(p => /motivacion/.test(p)), 'un eje que no existe se nombra');
}

console.log('\n13. Ninguna región evaluada puede quedar afuera');
{
  const falta = { propuesta_plan: { ...salidaBuena.propuesta_plan, regiones: [salidaBuena.propuesta_plan.regiones[0]] } };
  const v = validarPropuesta(falta, CTX_REGIONES);
  ok(v.ok === false, 'si se evaluaron dos regiones y la propuesta trae una, falla');
  ok(v.problemas.some(p => /Muñeca|muneca/i.test(p)), 'y dice cuál falta: ' + v.problemas[0]);

  ok(validarPropuesta({}, CTX_REGIONES).problemas[0] === 'El análisis no trajo propuesta de plan.',
    'sin propuesta, un mensaje en castellano y no un error técnico');
}

console.log('\n14. Las fases van en orden y no vuelven atrás');
{
  const alReves = JSON.parse(JSON.stringify(salidaBuena));
  alReves.propuesta_plan.regiones[1].fases = [faseOK('retorno_funcion'), faseOK('proteccion')];
  const v = validarPropuesta(alReves, CTX_REGIONES);
  ok(v.ok === false, 'retorno a la función seguido de protección no pasa');
  ok(v.problemas.some(p => /no vuelven atrás|más avanzada/i.test(p)), 'y lo explica: ' + v.problemas.find(p => /atrás|avanzada/i.test(p)));

  const repetida = JSON.parse(JSON.stringify(salidaBuena));
  repetida.propuesta_plan.regiones[1].fases = [faseOK('proteccion'), faseOK('proteccion')];
  ok(validarPropuesta(repetida, CTX_REGIONES).ok === false, 'la misma fase dos veces tampoco');
}

console.log('\n15. Arrancar en otra fase que la que rige: se puede, con motivo');
{
  const sinMotivo = JSON.parse(JSON.stringify(salidaBuena));
  sinMotivo.propuesta_plan.regiones[0].fases = [faseOK('proteccion'), faseOK('carga_progresiva')];
  const v1 = validarPropuesta(sinMotivo, CTX_REGIONES);
  ok(v1.ok === false, 'arrancar en protección cuando rige retorno a la función, sin motivo, falla');

  const conMotivo = JSON.parse(JSON.stringify(sinMotivo));
  conMotivo.propuesta_plan.regiones[0].coincide_con_la_estrategia_que_rige = false;
  conMotivo.propuesta_plan.regiones[0].por_que_me_aparto = 'Tendón crónico pero irritado: dolor nocturno 7/10 esta semana.';
  const v2 = validarPropuesta(conMotivo, CTX_REGIONES);
  ok(v2.ok === true, 'con el motivo escrito, pasa');
  ok(v2.avisos.some(a => /irritado/.test(a)), 'pero queda un aviso con el motivo, para que Manu lo mire: ' + v2.avisos.find(a => /irritado/.test(a)));
}

console.log('\n16. LA REEVALUACIÓN SE DERIVA DE LOS CRITERIOS, no es otra lista');
{
  const v = validarPropuesta(salidaBuena, CTX_REGIONES);
  const crs = criteriosDeFase(v, 'muneca', 'proteccion');
  ok(crs.length === 2, 'la fase de protección de muñeca tiene sus 2 criterios');
  ok(crs.every(c => c.region === 'muneca' && c.fase === 'proteccion'), 'y son solo los de esa fase de esa región');

  const re = reevaluacionDeFase(v, 'muneca', 'proteccion');
  ok(re.length === 2, `la reevaluación de esa fase pide ${re.length} mediciones, una por criterio`);
  ok(re.every(m => m.label), 'cada una con su nombre para la pantalla: ' + re.map(m => m.label).join(' · '));
  ok(re.every(m => m.auto === true), 'y las dos se leen solas de la evaluación');

  // La prueba de que no hay dos listas: cambio un criterio y la reevaluación
  // cambia sola, sin tocar nada más.
  const otra = JSON.parse(JSON.stringify(salidaBuena));
  otra.propuesta_plan.regiones[1].fases[0].criterios[1] =
    criterio({ eje: 'fuerza', metrica: 'dinamometria_pct', ref: null, lado: 'derecho', umbral: 85, operador: '>=', que: 'Prensión' });
  const re2 = reevaluacionDeFase(validarPropuesta(otra, CTX_REGIONES), 'muneca', 'proteccion');
  ok(re2.some(m => /Prensión/i.test(m.label)), 'cambié un criterio y la reevaluación lo pide sola, sin una segunda lista que mantener');
  ok(!re2.some(m => /Movilidad|ROM/i.test(m.label)), 'y dejó de pedir lo que el criterio viejo medía');

  // Dos criterios sobre la misma métrica no se piden dos veces.
  const dup = JSON.parse(JSON.stringify(salidaBuena));
  dup.propuesta_plan.regiones[1].fases[0].criterios = [criterio(), criterio({ umbral: 1, que: 'Dolor nocturno al alta' })];
  ok(reevaluacionDeFase(validarPropuesta(dup, CTX_REGIONES), 'muneca', 'proteccion').length === 1,
    'dos criterios sobre el mismo dato se miden UNA vez: la reevaluación tiene que ser corta');
}

console.log('\n17. El prompt le da a la IA el contexto por región, no una fase para todo');
{
  const t = tablaRegiones(CTX_REGIONES);
  ok(/Tendinopatía calcificada/.test(t), 'la tabla lleva el tejido de cada región');
  ok(/12 a 24 semanas/.test(t), 'y el plazo biológico de ese tejido');
  ok(/Más de 3 meses/.test(t) && /Menos de 1 semana/.test(t), 'y hace cuánto empezó cada una');
  ok(/Retorno a la función/.test(t) && /Protección/.test(t), 'y la estrategia que rige en cada una, que son distintas');

  const p = promptAnalisisClinico({ resumenDeterminista: 'x', regiones: ['hombro', 'muneca'], testsEsp: {}, porRegion: CTX_REGIONES });
  ok(/propuesta_plan/.test(p), 'el prompt pide la propuesta de plan');
  ok(/criterios/.test(p) && p.indexOf('"criterios"') > p.indexOf('"fases"'),
    'y los criterios van ADENTRO de su fase, no en una lista aparte');
  ok(/la respuesta se descarta/.test(p), 'y avisa que nombrar las fases comerciales invalida la respuesta');
  ok(!/faseRehabActual/.test(p), 'ya no manda una fase única para toda la evaluación');
}


// ═══════════════════════════════════════════════════════════════════════════
// LA REGLA DE PROTOCOLOS CLAROS (08/12/2026)
// ═══════════════════════════════════════════════════════════════════════════
// Manu, sobre el PDF: "no brinda información adecuada ni suficiente". La vara
// es que un fisio que no estuvo en la evaluación pueda dar la sesión sin
// preguntar nada. Seis cosas por ejercicio, y seis de seis.

const dosisOK = (x = {}) => ({
  series: 3, reps: '10', tempo: '', carga: 'Banda verde',
  descanso: '60 seg', frecuencia: '3 por semana', ...x,
});
const ejOK = (x = {}) => ({
  id: 'rc_a01', para_que: 'Bajar irritabilidad sin descondicionar.',
  dosis: dosisOK(), progresa_si: 'Sin dolor a las 24 h durante una semana',
  regresa_a: 'La misma posición sin resistencia', ...x,
});
const salidaCon = (ejercicios, fase = 'proteccion') => ({
  regiones: [{ region: 'cervical', fases: [{ fase, etapas: [
    { n: 1, nombre: 'Isométrico analgésico', semanas: 2, ejercicios },
  ] }] }],
});

console.log('\n18. Seis de seis, o el ejercicio no se prescribe');
{
  ok(LAS_SEIS.length === 6, 'la regla son seis cosas');
  ok(LAS_SEIS.filter(x => x.deLaBiblioteca || x.delSistema).length === 2,
    'dos de las seis NO las pone la IA: el procedimiento sale de la biblioteca y el umbral de dolor de la dosis de la fase');

  const v = validarProtocoloClaro(salidaCon([ejOK(), ejOK({ id: 'rc_a02' })]), { dosisPorFase: DOSIS_FASE });
  ok(v.ok === true, 'un ejercicio con las seis pasa' + (v.ok ? '' : ': ' + v.problemas.join(' | ')));
  ok(v.completos.length === 2, 'y los dos quedan completos');
  ok(/Mano en frente/.test(v.completos[0].procedimiento),
    'el procedimiento lo pone la BIBLIOTECA, no la IA: "' + v.completos[0].procedimiento.slice(0, 45) + '..."');
  // El control es que el umbral venga de la FASE y no de la IA, no cuál es
  // el número: el número cambió el 11/12 al corregirlo contra la evidencia
  // (Silbernagel 2007), y un arnés que fija el valor a mano se rompe cada vez
  // que se corrige un número en lugar de controlar lo que importa.
  ok(/\d\/10/.test(v.completos[0].dolor) && /24 h|mañana/i.test(v.completos[0].dolor),
    'y el umbral de dolor lo pone la fase, no la IA, con su ventana de 24 h: "' + v.completos[0].dolor.slice(0, 60) + '..."');
  ok(v.completos[0].etapa === 1 && v.completos[0].fase === 'proteccion',
    'cada ejercicio sabe de qué fase y de qué etapa es');
}

console.log('\n19. Cada una de las cuatro que trae la IA, si falta, descarta el ejercicio');
{
  const casos = [
    ['para_que',    { para_que: '' },    /para qué se indica/i],
    ['progresa_si', { progresa_si: '' }, /cómo progresa/i],
    ['regresa_a',   { regresa_a: '' },   /cómo regresa/i],
  ];
  casos.forEach(([campo, parche, patron]) => {
    const v = validarProtocoloClaro(salidaCon([ejOK(parche)]), { dosisPorFase: DOSIS_FASE });
    ok(v.ok === false && v.descartados.length === 1 && v.completos.length === 0,
      `sin "${campo}" el ejercicio se descarta y no se prescribe`);
    ok(patron.test(v.problemas.join(' ')), `  y el problema dice qué falta, en castellano`);
  });

  // La dosis incompleta es el caso más traicionero: parece que está.
  const sinCarga = validarProtocoloClaro(salidaCon([ejOK({ dosis: dosisOK({ carga: '' }) })]), { dosisPorFase: DOSIS_FASE });
  ok(sinCarga.ok === false, 'una dosis a la que le falta la carga no es una dosis');
  ok(/carga/.test(sinCarga.problemas.join(' ')), '  y nombra el campo que falta: ' + sinCarga.descartados[0].falta.join(' · '));

  const sinFrecuencia = validarProtocoloClaro(salidaCon([ejOK({ dosis: dosisOK({ frecuencia: '' }) })]), { dosisPorFase: DOSIS_FASE });
  ok(sinFrecuencia.ok === false, 'y sin frecuencia tampoco: "3 series de 10" no dice cuántas veces por semana');

  // El tempo SÍ puede ir vacío: no todo ejercicio tiene cadencia prescrita.
  ok(validarProtocoloClaro(salidaCon([ejOK({ dosis: dosisOK({ tempo: '' }) })]), { dosisPorFase: DOSIS_FASE }).ok === true,
    'pero el tempo puede ir vacío: no todo ejercicio tiene cadencia que prescribir');
}

console.log('\n20. Un ejercicio sin procedimiento en la biblioteca se nombra, no se inventa');
{
  const v = validarProtocoloClaro(salidaCon([ejOK({ id: 'no_existe_en_la_biblioteca' })]), { dosisPorFase: DOSIS_FASE });
  ok(v.ok === false, 'un id que no está en la biblioteca no pasa');
  ok(v.faltanEnBiblioteca.length === 1, 'y queda listado como hueco de biblioteca');
  ok(/procedimiento/.test(v.problemas.join(' ')), 'diciendo que lo que falta es el procedimiento');
  ok(v.completos.length === 0, 'y NO se prescribe con el nombre solo: eso es lo que hacía el PDF que Manu reportó');
}

console.log('\n21. Los buenos sobreviven a los malos');
{
  const v = validarProtocoloClaro(salidaCon([ejOK(), ejOK({ id: 'rc_a02', progresa_si: '' }), ejOK({ id: 'rc_a03' })]),
    { dosisPorFase: DOSIS_FASE });
  ok(v.completos.length === 2 && v.descartados.length === 1,
    'de tres ejercicios con uno roto, los dos buenos se prescriben igual');
  ok(v.descartados[0].id === 'rc_a02', 'y el descartado se identifica por su id, para poder arreglarlo');
}

console.log('\n22. Sin etapas no hay plan que dar');
{
  const sinEtapas = { regiones: [{ region: 'cervical', fases: [{ fase: 'proteccion', etapas: [] }] }] };
  const v = validarProtocoloClaro(sinEtapas, { dosisPorFase: DOSIS_FASE });
  ok(v.ok === false && /ninguna etapa/.test(v.problemas.join(' ')), 'una fase sin etapas se marca');

  const etapaVacia = salidaCon([]);
  ok(/sin ejercicios/.test(validarProtocoloClaro(etapaVacia, { dosisPorFase: DOSIS_FASE }).problemas.join(' ')),
    'y una etapa sin ejercicios también');
  ok(validarProtocoloClaro({}, { dosisPorFase: DOSIS_FASE }).ok === true,
    'pero una salida vacía no explota: devuelve la misma forma, sin problemas y sin ejercicios');
}

console.log('\n23. El constructor ya no re-propone los criterios');
{
  const v = validarPropuesta(salidaBuena, CTX_REGIONES);
  const p = promptEnriquecerPlan({
    plan: { nombre: 'x', fases_detalle: [] }, analisis: salidaBuena,
    resumenDeterminista: 'x', regiones: ['hombro'], validacion: v, soloRegion: 'hombro',
  });
  ok(/YA FIJADOS/.test(p), 'el prompt le pasa los criterios ya fijados');
  ok(/no los toques, no los repitas/.test(p), 'y le dice explícitamente que no los repita');
  ok(/se descartan/.test(p), 'avisando qué pasa si los cambia');
  ok(/"etapas"/.test(p), 'le pide etapas dentro de cada fase');
  ok(/"progresa_si"/.test(p) && /"regresa_a"/.test(p), 'y la progresión y la regresión de cada ejercicio');
  ok(/REGLA DE PROTOCOLOS CLAROS/.test(p), 'con la regla de protocolos claros escrita');
  ok(/lo pone la biblioteca, no vos/.test(p), 'y le aclara que el procedimiento no lo escribe él');
  ok(!/"criterios": \[\s*\{\s*"eje"/.test(p), 'y ya NO le pide que proponga criterios: eso era el sistema duplicado');
}


console.log('\n24. QUÉ BLOQUEA Y QUÉ NO (10/12/2026)');
{
  // Manu: "Esa sección de lo que le falta a la evaluación debería ser una
  // sugerencia para optimizar el razonamiento, pero no debería bloquear la
  // aplicación del mismo y la posterior creación del plan."
  //
  // Tenía razón y me había pasado de estricto: cualquier problema apagaba el
  // botón. Bloquear tiene sentido solo cuando el plan NO EXISTIRÍA. Lo demás
  // se aplica con el hueco marcado: mejor un plan con un hueco señalado que
  // ningún plan.

  const buena = validarPropuesta(salidaBuena, CTX_REGIONES);
  ok(buena.aplicable === true && buena.ok === true, 'una propuesta limpia se aplica');
  ok(buena.bloqueantes.length === 0, 'y no tiene bloqueantes');

  // UN CRITERIO SIN UMBRAL: es un problema, NO un bloqueante.
  const sinUmbral = JSON.parse(JSON.stringify(salidaBuena));
  sinUmbral.propuesta_plan.regiones[0].fases[0].criterios[0].umbral = null;
  const v1 = validarPropuesta(sinUmbral, CTX_REGIONES);
  ok(v1.ok === false, 'un criterio sin umbral sigue siendo un problema');
  ok(v1.aplicable === true, 'PERO EL PLAN SE PUEDE CREAR IGUAL: el criterio roto queda afuera, marcado');
  ok(v1.criterios.length === 7, 'y los otros 7 criterios entran enteros');

  // UNA FASE COMERCIAL: problema, no bloqueante.
  const conNegocio = JSON.parse(JSON.stringify(salidaBuena));
  conNegocio.propuesta_plan.regiones[0].fases[0].fase = 'restaura';
  const v2 = validarPropuesta(conNegocio, CTX_REGIONES);
  ok(v2.ok === false && v2.aplicable === true,
    'una fase comercial colada se marca, pero no impide crear el plan con el resto');

  // LO QUE SÍ BLOQUEA: que no haya propuesta, o una región sin una sola fase.
  const vacia = validarPropuesta({}, CTX_REGIONES);
  ok(vacia.aplicable === false && vacia.bloqueantes.length === 1, 'sin propuesta no hay plan que crear');

  const sinFases = JSON.parse(JSON.stringify(salidaBuena));
  sinFases.propuesta_plan.regiones[0].fases = [];
  const v3 = validarPropuesta(sinFases, CTX_REGIONES);
  ok(v3.aplicable === false, 'una región sin una sola fase SÍ bloquea: el plan saldría con una región vacía');
  ok(/no trae ninguna fase/.test(v3.bloqueantes[0]), 'y se dice cuál: ' + v3.bloqueantes[0]);

  // Y si nada quedó medible, tampoco hay plan que valga.
  const todosRotos = JSON.parse(JSON.stringify(salidaBuena));
  todosRotos.propuesta_plan.regiones.forEach(r => r.fases.forEach(f => f.criterios.forEach(c => { c.umbral = null; })));
  ok(validarPropuesta(todosRotos, CTX_REGIONES).aplicable === false,
    'si NINGÚN criterio quedó con umbral, no se crea: un plan sin nada que medir no es un plan');
}

console.log('\n25. El plan se crea con los huecos anotados');
{
  const { planDesdePropuesta } = await import('../src/fisioRazonamiento.js');
  const roto = JSON.parse(JSON.stringify(salidaBuena));
  roto.propuesta_plan.regiones[0].fases[0].criterios[0].umbral = null;
  const v = validarPropuesta(roto, CTX_REGIONES);

  const { plan, problemas } = planDesdePropuesta({
    analisis: roto, validacion: v, porRegion: CTX_REGIONES, pacienteId: 'pac1', fechaInicio: '2026-12-15',
  });
  ok(plan !== null, 'el plan se crea aunque la propuesta tenga problemas' + (plan ? '' : ': ' + problemas.join(' | ')));
  ok(plan.propuesta_ia.huecos?.length > 0, 'y queda escrito en el plan QUÉ quedó incompleto');
  ok(/umbral/.test(plan.propuesta_ia.huecos.join(' ')),
    'para que nadie lo descubra dentro de tres semanas: ' + plan.propuesta_ia.huecos[0]);

  const hombro = plan.fases_detalle.find(d => d.region === 'hombro');
  ok(hombro.fases[0].criterios.length === 1, 'la fase afectada queda con el criterio bueno y sin el roto');

  const sinNada = planDesdePropuesta({ analisis: {}, validacion: validarPropuesta({}, CTX_REGIONES) });
  ok(sinNada.plan === null, 'pero sin propuesta sigue sin crearse nada');
}

console.log(fallos === 0 ? '\n✅ razonador clínico: todo pasa\n' : `\n❌ razonador clínico: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

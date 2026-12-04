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
  ok(/NO es la fase del Método Activa Integra/.test(plano(p)),
    'LA CORRECCIÓN DE FONDO: el prompt dice explícitamente que la fase clínica NO es la del Método Activa Integra. El código mandaba la de negocio (restaura/activa/potencia/rinde) — era literalmente el reclamo de Manu');
  ok(/protección \/ carga progresiva \/ retorno a la función/.test(p),
    'y nombra las tres fases clínicas que sí corresponden');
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
  ok(/Entre 2 y 6 criterios/.test(p), 'y acota la cantidad de criterios');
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
  ok(/elegir qué ejercicios de la biblioteca van en cada fase/.test(T) && /criterios MEDIBLES con umbral/.test(T),
    'le pide exactamente dos cosas: elegir ejercicios de la biblioteca y volver medibles los criterios');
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

console.log(fallos === 0 ? '\n✅ razonador clínico: todo pasa\n' : `\n❌ razonador clínico: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

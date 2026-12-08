// ═══════════════════════════════════════════════════════════════════════════
// EL RECORRIDO COMPLETO, DE PUNTA A PUNTA, CON UN SOLO PACIENTE
// ═══════════════════════════════════════════════════════════════════════════
// Los 24 arneses prueban cada pieza por separado. Esto prueba que las piezas
// se ENTREGAN una a la otra: evaluación → razonador → constructor →
// criterios → reevaluación → alta → gimnasio → y la vuelta.
// Si una entrega está rota, acá se ve; en los arneses sueltos, no.
const R = '/home/claude/activa-gym-mia-app/src/';
const { resolverTodasLasRegiones, listaParaRazonar } = await import(R+'evaluacion.js');
const { validarPropuesta, criteriosDeFase, reevaluacionDeFase,
        validarProtocoloClaro, promptAnalisisClinico, promptEnriquecerPlan } = await import(R+'fisioRazonamiento.js');
const { medicionesQuePide, evaluarFase } = await import(R+'fisioCriterios.js');
const { DOSIS_FASE } = await import(R+'planClinicoMotor.js');
const { resumenClinico, objetivosParaActiva, luzVerdeParaActiva, vueltaDelPuente } = await import(R+'altaClinica.js');
const { resumenParaCliente, calcularPrecio, revisarPropuesta } = await import(R+'propuestaComercial.js');

let fallos = 0;
const ok = (c,d)=>{ if(!c){console.log('  ✗ '+d);fallos++;} else console.log('  ✓ '+d); };

// ── PASO 1 · La evaluación ────────────────────────────────────────────────
const EV = {
  region:'hombro', regiones:['hombro','muneca'],
  motivo:'Dolor de hombro derecho que no la deja dormir.', objetivo:'Volver a coser.',
  ocupacion:'Cocina y costura, 8 h por día',
  eva_reposo:'4', eva_nocturno:'7', eva_movimiento:'7',
  tejidos:{ hombro:'Tendinopatía calcificada del supraespinoso', muneca:'Sobrecarga de flexores' },
  rangosLesion:{ hombro:'mas_3_meses', muneca:'menos_1_semana' },
  dinamometria:{ d:'20', i:'30' },
};
console.log('\n1 · EVALUAR');
const porRegion = resolverTodasLasRegiones(EV);
ok(porRegion.length===2, 'dos regiones resueltas');
ok(porRegion[0].estrategia!==porRegion[1].estrategia,
   `con estrategias distintas: ${porRegion.map(r=>r.label+'='+r.estrategiaLabel).join(' · ')}`);
ok(listaParaRazonar(EV).lista===true, 'y la evaluación está lista para razonar');

// ── ENTREGA 1→2 · lo que la etapa 1 le da al razonador ───────────────────
console.log('\n1→2 · LA ENTREGA');
const prompt1 = promptAnalisisClinico({ resumenDeterminista:'(hechos)', regiones:['hombro','muneca'], testsEsp:{}, porRegion });
ok(/Tendinopatía calcificada/.test(prompt1), 'el tejido de cada región llega al razonador');
ok(/Retorno a la función/.test(prompt1) && /Protección/.test(prompt1), 'y su estrategia, las dos distintas');
// El control estaba mal escrito: buscaba las palabras en TODO el prompt, y
// ahí aparecen por dos motivos legítimos — la frase que las prohíbe, y
// "FisioActiva" / "Método Activa Integra", que son nombres propios del
// centro. Lo que importa es que no aparezcan como DATO, y el dato es la tabla
// de contexto por región.
const { tablaRegiones } = await import(R+'fisioRazonamiento.js');
const tabla = tablaRegiones(porRegion);
ok(!/\brestaura\b|\bpotencia\b|\brinde\b/i.test(tabla),
   'ninguna fase comercial aparece como DATO en el contexto por región');
ok(/clasificación comercial del Método Activa Integra/.test(prompt1),
   'y el prompt las nombra una sola vez, para prohibirlas');

// ── PASO 2 · Lo que devuelve el razonador ────────────────────────────────
console.log('\n2 · RAZONAR');
const crit = (x={}) => ({ eje:'dolor', que:'Dolor nocturno', metrica:'eva', ref:'nocturno',
  operador:'<=', umbral:2, porque:'Es el que la despierta.', obligatorio:true, ...x });
const fase = (f, cs) => ({ fase:f, objetivo:'Dormir la noche entera.', semanas_estimadas:4,
  no_hacer:['Elevación sobre 90° con carga'], criterios:cs });
const SALIDA = { propuesta_plan:{ regiones:[
  { region:'hombro', fase_partida:'retorno_funcion', coincide_con_la_estrategia_que_rige:true,
    fases:[ fase('retorno_funcion',[crit(), crit({eje:'fuerza',metrica:'dinamometria_pct',ref:null,lado:'derecho',operador:'>=',umbral:90,que:'Prensión'})]) ] },
  { region:'muneca', fase_partida:'proteccion', coincide_con_la_estrategia_que_rige:true,
    fases:[ fase('proteccion',[crit(), crit({umbral:1,que:'Dolor nocturno al alta'})]),
            fase('carga_progresiva',[crit(), crit({eje:'rom',metrica:'rom_pct',ref:null,operador:'>=',umbral:85,que:'Movilidad'})]) ] },
]}};
const V = validarPropuesta(SALIDA, porRegion);
ok(V.ok===true, 'la propuesta pasa la aduana'+(V.ok?'':': '+V.problemas.join(' | ')));
ok(V.criterios.length===6, `${V.criterios.length} criterios extraídos, cada uno con su región y su fase`);

// ── ENTREGA 2→3 · los criterios van fijados, el constructor no los re-propone
console.log('\n2→3 · LA ENTREGA');
const prompt2 = promptEnriquecerPlan({ plan:{nombre:'x',fases_detalle:[]}, analisis:SALIDA,
  resumenDeterminista:'x', regiones:['hombro'], validacion:V, soloRegion:'hombro' });
ok(/YA FIJADOS/.test(prompt2), 'los criterios llegan al constructor marcados como fijados');
ok(/Dolor nocturno — eva \(nocturno\) <= 2/.test(prompt2), 'con su umbral, tal cual los fijó el paso 2');
ok(/no los toques, no los repitas/.test(prompt2), 'y con la prohibición de re-proponerlos');

// ── 2→PLAN · EL ESLABÓN QUE FALTABA ──────────────────────────────────────
// Manu, 08/12: "pulso el botón verde de aplicar sugerencias pero no deriva a
// nada. Queda todo ahí." Esto es esa derivación.
console.log('\n2→PLAN · APLICAR LA PROPUESTA');
const { planDesdePropuesta } = await import(R+'fisioRazonamiento.js');
const { plan: PLAN_NUEVO, problemas: probPlan } = planDesdePropuesta({
  analisis: SALIDA, validacion: V, evaluacion: { id:'ev1', fecha:'2026-12-08', objetivo: EV.objetivo },
  porRegion, pacienteId:'pac1', fechaInicio:'2026-12-15',
});
ok(PLAN_NUEVO !== null, 'la propuesta deriva a un plan'+(PLAN_NUEVO?'':': '+probPlan.join(' | ')));
ok(PLAN_NUEVO.fases_detalle.length === 2, 'con un bloque por región');
const bloqueH = PLAN_NUEVO.fases_detalle.find(d=>d.region==='hombro');
const bloqueM = PLAN_NUEVO.fases_detalle.find(d=>d.region==='muneca');
ok(bloqueH.tejido !== bloqueM.tejido,
   `y EL TEJIDO DE CADA REGIÓN, no uno copiado: "${bloqueH.tejido}" vs "${bloqueM.tejido}"`);
ok(bloqueH.faseInicial === 'retorno_funcion' && bloqueM.faseInicial === 'proteccion',
   'cada región arranca en SU estrategia, no todas en protección');
ok(bloqueM.fases.length === 2 && bloqueM.fases[0].semanaDesde === 1 && bloqueM.fases[1].semanaDesde === 5,
   'las semanas se encadenan por región: fase 1 en la semana 1, fase 2 en la 5');
ok(bloqueH.fases[0].criterios.length === 2, 'y los criterios del paso 2 quedan DENTRO de su fase');
ok(bloqueH.fases[0].criterios.every(c=>c.umbral!=null), 'con su umbral, listos para evaluarse solos');
ok(bloqueH.fases[0].ejercicios.length === 0, 'sin ejercicios todavía: eso lo agrega el paso 3 encima');
ok(PLAN_NUEVO.propuesta_ia?.analisis, 'y el análisis queda guardado AL LADO del plan, no en lugar de él');
ok(planDesdePropuesta({ analisis:{}, validacion:V }).plan === null, 'sin propuesta no inventa un plan');
ok(/no trajo una propuesta/.test(planDesdePropuesta({ analisis:{} }).problemas[0]), 'y lo dice en castellano');

// Y el plan derivado tiene que servirle a la reevaluación sin traducir nada.
const { faseVigente } = await import(R+'altaClinica.js');
const fv = faseVigente(bloqueM, PLAN_NUEVO.fecha_inicio, '2026-12-20');
ok(fv && fv.fase === 'proteccion', 'la reevaluación encuentra la fase vigente del plan derivado');
ok(medicionesQuePide(fv.criterios).length > 0,
   `y deriva ${medicionesQuePide(fv.criterios).length} medición(es) de sus criterios: el panel ya no queda vacío`);

// ── PASO 3 · Lo que devuelve el constructor ──────────────────────────────
console.log('\n3 · CONSTRUIR');
const ej = (x={}) => ({ id:'rh_s01', para_que:'Capacidad del manguito.',
  dosis:{series:3,reps:'12',tempo:'',carga:'Banda roja',descanso:'60 seg',frecuencia:'3 por semana'},
  progresa_si:'Sin dolor a las 24 h', regresa_a:'Isométrico en neutro', ...x });
const CONSTR = { regiones:[{ region:'hombro', fases:[{ fase:'retorno_funcion',
  etapas:[{ n:1, nombre:'Isotónico lento', semanas:4, ejercicios:[ej(), ej({id:'rh_s02'})] }] }] }] };
const PC = validarProtocoloClaro(CONSTR, { dosisPorFase: DOSIS_FASE });
ok(PC.ok===true, 'los ejercicios pasan la regla de protocolos claros'+(PC.ok?'':': '+PC.problemas.join(' | ')));
ok(PC.completos.every(e=>e.procedimiento && e.dolor), 'cada uno con procedimiento de biblioteca y umbral de dolor de la fase');

// ── PASO 3→REEVALUACIÓN · la lista se deriva sola ────────────────────────
console.log('\n3→4 · LA REEVALUACIÓN SE DERIVA');
const medHombro = medicionesQuePide(criteriosDeFase(V,'hombro','retorno_funcion'));
ok(medHombro.length===2, `la fase de hombro pide ${medHombro.length} mediciones, una por criterio`);
ok(reevaluacionDeFase(V,'hombro','retorno_funcion').length===medHombro.length,
   'y las dos funciones que la derivan dan lo mismo: ya no hay dos listas');
const medMuneca = medicionesQuePide(criteriosDeFase(V,'muneca','proteccion'));
ok(medMuneca.length===1, 'dos criterios sobre el mismo dato se miden UNA vez');
ok(medMuneca[0].criterios.length===2, 'y la medición sabe que decide dos criterios');

// ── El veredicto con datos reales ────────────────────────────────────────
console.log('\n4 · EL VEREDICTO');
const crsH = criteriosDeFase(V,'hombro','retorno_funcion');
const ver = evaluarFase(crsH, { ev:{...EV, eva_nocturno:'1'}, region:'hombro', sesiones:[], confirmaciones:{} });
ok(ver.veredicto==='no_avanza', `con prensión 67% y meta 90% el veredicto es "${ver.veredicto}"`);
const verSinMedir = evaluarFase(crsH, { ev:{region:'hombro'}, region:'hombro', sesiones:[], confirmaciones:{} });
ok(verSinMedir.veredicto==='falta_medir', 'y sin datos es "falta_medir", NUNCA "no_avanza"');

// ── PASO 5 · El alta y el pase a Activa ──────────────────────────────────
console.log('\n5 · ALTA Y PASE A ACTIVA');
const PLAN = { id:'p1', paciente_id:'pac1', fecha_inicio:'2026-09-01', semanas:16, estado:'activo',
  fases_detalle:[{ region:'hombro', tejido:EV.tejidos.hombro, objetivo:'Volver a coser',
    fases:[{ fase:'retorno_funcion', label:'Retorno a la función', semanaDesde:1, semanaHasta:16,
             objetivo:'x', criterios:crsH,
             ejercicios:PC.completos.map(e=>({id:e.id,nombre:e.nombre,param:'3×12 · Banda roja',etapa:e.etapa,etapaNombre:'Isotónico lento',dosis:e.dosis,paraQue:e.para_que,progresaSi:e.progresa_si,regresaA:e.regresa_a})) }] }] };
const RES = resumenClinico({ planes:[PLAN], pacienteId:'pac1', hoy:'2026-12-08', evaluaciones:[{...EV, eva_nocturno:'1'}] });
ok(RES.length===1 && RES[0].criteriosEvaluados.length===2, 'el resumen al gimnasio lleva los criterios evaluados');
ok(RES[0].ejercicios[0].dosis, 'y los ejercicios con su dosis');
const OBJ = objetivosParaActiva(RES);
ok(OBJ.objetivos.length===1 && /Prensión/.test(OBJ.objetivos[0].que), 'lo no cumplido se vuelve objetivo de Activa');
ok(OBJ.logrado.length===1, 'y lo cumplido queda como logrado, para no re-testearlo');
ok(luzVerdeParaActiva(RES).verde===false, 'sin todos los criterios cumplidos no hay luz verde');

// ── PASO 6 · La propuesta comercial, del mismo caso ──────────────────────
console.log('\n6 · LA PROPUESTA AL CLIENTE');
const resCli = resumenParaCliente({ porRegion, motivo:EV.motivo, objetivoPaciente:EV.objetivo });
const rev = revisarPropuesta({ resumen:resCli, precio:calcularPrecio({contado:18000,cuotas:6,valorCuota:3500}), sesiones:16, fechaInicio:'2026-12-15' });
ok(rev.ok===true, 'la propuesta del mismo caso pasa su control'+(rev.ok?'':': '+rev.problemas.join(' | ')));
ok(resCli.zonas.length===porRegion.length, 'con una zona por región evaluada: el mismo origen que todo lo demás');
ok(!JSON.stringify(resCli).toLowerCase().includes('hipótesis'), 'y sin vocabulario clínico');

// ── PASO 7 · La vuelta del gimnasio ──────────────────────────────────────
console.log('\n7 · LA VUELTA');
const [vuelta] = vueltaDelPuente({ incidencias:[{ id:'i1', cliente_nombre:'Natalia', zona:'hombro', eva:6,
  fecha:'2026-12-07', ejercicio_nombre:'Press militar' }], resumenes:RES });
ok(vuelta.accion==='revisar_fase', 'una molestia sobre el plan abierto vuelve como "revisar la fase"');
ok(vuelta.planClinico.tejido===EV.tejidos.hombro, 'con el MISMO tejido que se cargó en la evaluación del paso 1');
ok(vuelta.contexto.ejercicio==='Press militar', 'y con el ejercicio que la provocó');

console.log('\n' + (fallos===0
  ? '✅ EL RECORRIDO COMPLETO FUNCIONA: las 7 etapas se entregan una a la otra\n'
  : `❌ ${fallos} entrega(s) rotas en el recorrido\n`));
process.exit(fallos===0?0:1);

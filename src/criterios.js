// criterios.js — Archivo compartido entre FisioActiva y ACTIVA Gym App
// Fuente única de verdad para fases, semáforos y criterios de evolución

// ─── FASES DEL MÉTODO ACTIVA INTEGRA ─────────────────────────────────────
export const FASES_METODO={
  restaura:{
    label:'RESTAURA', badge:'N0', color:'#374151', semaforo:'rojo', emoji:'🔴',
    criterios_ingreso:[
      'Dolor activo > 4/10 en reposo',
      'Déficit ROM > 30%',
      'Fuerza < 3/5 MRC',
      'Red flag descartada previamente',
    ],
    criterios_avance:[
      'EVA ≤ 3/10 en movimiento',
      'ROM > 70% del normal',
      'Fuerza ≥ 3/5 MRC',
      'Control motor básico presente',
      'Sin signos inflamatorios activos',
    ],
    objetivos:[
      'Control del dolor y la inflamación',
      'Restaurar movilidad básica',
      'Activar musculatura estabilizadora',
      'Reeducar patrones de movimiento',
      'Preparar para carga funcional',
    ],
    semaforo_avance:'amarillo',
    desc_clinica:'Fase de rehabilitación activa. Conduce el fisioterapeuta. El entrenador no interviene hasta semáforo amarillo.',
  },
  activa:{
    label:'ACTIVA', badge:'N1', color:'#1D4ED8', semaforo:'amarillo', emoji:'🟡',
    criterios_ingreso:[
      'EVA ≤ 3/10 en movimiento',
      'ROM > 70% del normal',
      'Fuerza ≥ 3/5 MRC',
      'Tolerancia a la carga básica',
    ],
    criterios_avance:[
      'EVA ≤ 2/10',
      'ROM > 85% del normal',
      'Fuerza ≥ 4/5 MRC',
      'Control motor funcional establecido',
      'Y-Balance: asimetría < 6 cm',
    ],
    objetivos:[
      'Recuperar rango de movimiento completo',
      'Fortalecer cadenas musculares primarias',
      'Mejorar control motor y propiocepción',
      'Introducir carga progresiva',
      'Integrar patrones funcionales de movimiento',
    ],
    semaforo_avance:'amarillo',
    desc_clinica:'Fase de base de movimiento. El entrenador trabaja en coordinación con el fisio. Restricciones activas documentadas.',
  },
  potencia:{
    label:'POTENCIA', badge:'N2', color:'#7C3AED', semaforo:'amarillo', emoji:'🟣',
    criterios_ingreso:[
      'EVA ≤ 2/10',
      'ROM > 85% del normal',
      'Fuerza 4/5 MRC',
      'Y-Balance: asimetría < 6 cm',
    ],
    criterios_avance:[
      'EVA ≤ 2/10',
      'ROM > 90% del normal',
      'Fuerza > 90% del lado contralateral',
      'Y-Balance: asimetría < 4 cm',
      'FMS ≥ 14/21',
    ],
    objetivos:[
      'Maximizar fuerza funcional',
      'Desarrollar potencia y velocidad',
      'Optimizar control neuromuscular',
      'Preparar retorno deportivo o laboral',
      'Periodización de carga avanzada',
    ],
    semaforo_avance:'verde',
    desc_clinica:'Fase de desarrollo de capacidades. El entrenador lidera. Fisio preventivo activo en monitoreo.',
  },
  rinde:{
    label:'RINDE', badge:'N3', color:'#CC0000', semaforo:'verde', emoji:'🔥',
    criterios_ingreso:[
      'Alta clínica funcional emitida',
      'Todos los criterios de alta cumplidos',
    ],
    criterios_avance:[
      'Mantenimiento de capacidades',
      'Prevención de recidivas',
    ],
    objetivos:[
      'Alto rendimiento deportivo o funcional',
      'Prevención primaria de lesiones',
      'Optimización del rendimiento específico',
      'Monitoreo ACWR en carga de entrenamiento',
    ],
    semaforo_avance:'verde',
    desc_clinica:'Alto rendimiento. Fisio preventivo activo. Sin restricciones de carga.',
  },
};

// ─── GENERADOR DE CRITERIOS PERSONALIZADOS ────────────────────────────────
// Toma el objetivo declarado por el paciente/cliente al inicio
// y genera criterios de evolución adaptados que condicionan el avance entre fases.
//
// contexto:
//  'clinico' → lo usa FisioActiva. La base NO incluye Y-Balance/FMS (esos son
//              tests de rendimiento deportivo, no clínicos) y los extras de
//              objetivo deportivo no prescriben trote/carrera — eso queda del
//              lado del gym, que es quien evalúa tolerancia a ese gesto.
//  'gym'     → lo usa la app de gimnasio (default, comportamiento sin cambios).
export const generarCriteriosPersonalizados=(objetivo='', fase='restaura', eva_inicial='', rom_inicial_pct=null, contexto='gym')=>{
  const obj=(objetivo||'').toLowerCase();

  // Clasificación del objetivo
  const esDeportivo=obj.includes('deport')||obj.includes('jugar')||obj.includes('correr')||
    obj.includes('fútbol')||obj.includes('entrenar')||obj.includes('competir')||
    obj.includes('rugby')||obj.includes('tenis')||obj.includes('nataci')||obj.includes('ciclismo');

  const esLaboral=obj.includes('trabajo')||obj.includes('laboral')||obj.includes('oficio')||
    obj.includes('profesion')||obj.includes('construcc')||obj.includes('carga');

  const esAVD=obj.includes('caminar')||obj.includes('subir')||obj.includes('vestir')||
    obj.includes('vida diaria')||obj.includes('actividad diaria')||obj.includes('escalera')||
    obj.includes('hijo')||obj.includes('nieto')||obj.includes('levantar');

  const esFuerza=obj.includes('fuerza')||obj.includes('hipertrofia')||obj.includes('músculo')||
    obj.includes('masa')||obj.includes('levantamiento');

  const esEstetico=obj.includes('estétic')||obj.includes('composici')||obj.includes('figura')||
    obj.includes('peso')||obj.includes('adelgaz');

  const esPreventivo=obj.includes('preveni')||obj.includes('evitar')||obj.includes('no lesion');

  // Criterios base de la fase — en contexto clínico, sin tests de rendimiento
  // deportivo (Y-Balance, FMS) que arrastraba FASES_METODO para las fases
  // activa/potencia (esos quedan del lado del gym, que ya los tiene en su
  // propia plantilla editable de avance de fase).
  const baseCompleta=FASES_METODO[fase]?.criterios_avance||[];
  const base=contexto==='clinico'
    ?baseCompleta.filter(c=>!/y-balance|fms\b/i.test(c))
    :[...baseCompleta];

  // Criterios específicos al objetivo
  const extras=[];

  if(fase==='restaura'){
    if(objetivo)extras.push(`Dolor vinculado al objetivo "${objetivo.slice(0,40)}" controlado: EVA ≤ 3/10 en la actividad específica`);
    if(esDeportivo)extras.push(contexto==='clinico'?'Tolerancia a actividad aeróbica de baja intensidad sin exacerbación del cuadro':'Tolerancia a actividad aeróbica suave (caminar/trote 10-15 min) sin exacerbación');
    if(esLaboral)extras.push('Tolerancia a postura de trabajo básica sin exacerbación del cuadro');
    if(esAVD)extras.push('Realización de AVDs básicas (vestirse, ducharse, desplazarse) con EVA ≤ 3/10');
    if(eva_inicial&&parseFloat(eva_inicial)>5)extras.push(`Reducción de al menos 50% del dolor inicial (EVA inicial: ${eva_inicial}/10 → meta: ≤ ${Math.ceil(parseFloat(eva_inicial)/2)}/10)`);
  }

  if(fase==='activa'){
    if(objetivo)extras.push(`Retomar actividades intermedias relacionadas con: "${objetivo.slice(0,40)}"`);
    if(esDeportivo)extras.push(contexto==='clinico'?'Sin dolor residual tras actividad aeróbica moderada — la prueba de tolerancia específica al deporte la define el gym':'Tolerancia a trote suave continuo 15-20 min sin dolor residual');
    if(esLaboral)extras.push('Retorno parcial al trabajo con adaptaciones del puesto (50-75% de la jornada)');
    if(esAVD)extras.push('AVDs completas sin limitación funcional ni compensaciones visibles');
    if(esFuerza)extras.push('Tolerancia a carga bilateral progresiva: sentadilla y peso muerto sin dolor');
    if(esEstetico)extras.push('Tolerancia a entrenamiento de composición corporal (3 sesiones/sem) sin síntomas');
    if(eva_inicial)extras.push(`EVA reducida ≥ 60% vs. evaluación inicial (inicial: ${eva_inicial}/10)`);
  }

  if(fase==='potencia'){
    if(objetivo)extras.push(`Capacidad funcional completa para: "${objetivo.slice(0,40)}"`);
    if(esDeportivo)extras.push('Retorno progresivo al deporte específico: entrenamiento grupal sin restricciones');
    if(esLaboral)extras.push('Retorno completo al trabajo con plena capacidad funcional');
    if(esAVD)extras.push('AVDs ilimitadas incluyendo actividades de alta demanda sin restricciones');
    if(esFuerza)extras.push('Fuerza bilateral simétrica: diferencia < 10% entre lados en ejercicios de base');
    if(esPreventivo)extras.push(contexto==='clinico'?'Patrón de movimiento sin asimetrías clínicamente relevantes':'FMS ≥ 14/21 con patrón de movimiento sin asimetrías ≥ 1 punto');
    extras.push('Criterio de alta clínica iniciado: todos los indicadores ≥ 90%');
  }

  if(fase==='rinde'){
    if(objetivo)extras.push(`Objetivo alcanzado: "${objetivo.slice(0,60)}" — mantenimiento y prevención de recidiva`);
    extras.push('Monitoreo mensual de carga: ACWR entre 0.8 y 1.3');
    extras.push('Sin episodios de dolor > 3/10 durante 4 semanas consecutivas');
  }

  // Eliminar duplicados y devolver
  const todos=[...base,...extras];
  return todos;
};

// ════════════════════════════════════════════════════════════════════════
// CRITERIOS DE AVANCE PERSONALIZADOS POR CLIENTE
// ────────────────────────────────────────────────────────────────────────
// Combina tres fuentes para armar el checklist real de un cliente puntual,
// en vez de aplicar la misma plantilla genérica a todos los que están en
// la misma fase:
//   1. Plantilla base editable (criteriosAvanceTemplate) — el piso mínimo
//      objetivo/medible de la fase. Siempre CRÍTICOS (bloquean el avance).
//   2. Objetivo declarado del cliente — vía generarCriteriosPersonalizados.
//      Son señales de contexto (tolerancia a tal actividad, etc.), más
//      cualitativas y difíciles de verificar con un check binario duro →
//      quedan como SECUNDARIOS (informan, no bloquean).
//   3. Determinaciones de la evaluación/IA (déficits funcionales y de
//      fuerza detectados) — son hallazgos puntuales de ESTE cliente, así
//      que si se detectaron, son justamente lo que hay que resolver antes
//      de avanzar → CRÍTICOS.
// El resultado es {criticos, secundarios} — solo criticos determinan si el
// botón de avance se habilita.
// ════════════════════════════════════════════════════════════════════════
export const generarCriteriosAvancePersonalizados=({
  objetivo='', fase='activa', eva_inicial='', rom_inicial_pct=null,
  criteriosBase=[], deficienciasFuncionales=[], deficienciasFuerza=[],
  banderaActiva=false,
}={})=>{
  const criticos=[];
  const secundarios=[];

  // 1) Plantilla base editable — piso mínimo objetivo de la fase
  criteriosBase.forEach(c=>criticos.push({id:'base_'+c.id,texto:c.texto,origen:'base'}));

  // 2) Bandera clínica activa: siempre crítico, siempre primero
  if(banderaActiva)criticos.unshift({id:'bandera',texto:'Bandera clínica activa descartada / resuelta',origen:'bandera'});

  // 3) Déficits del análisis de IA — YA NO VAN ACÁ.
  //
  // Antes se empujaban a `criticos`, o sea que bloqueaban el avance de fase.
  // Dos problemas: (a) rompían la premisa de que el criterio de fase es igual
  // para todos —cada cliente terminaba con una puerta distinta—, y (b) un
  // párrafo de diagnóstico ("pierde la presión lumbar en dead bug") no tiene
  // condición de cierre medible, así que no se tildaba nunca. Resultado real:
  // 22 clientes con déficits inyectados, 3 tildes en total, 66 de 70
  // checklists vacíos. La puerta no filtraba a nadie porque nadie la usaba.
  //
  // Ahora se devuelven aparte, como MATERIA PRIMA de metas individuales
  // (gym_metas, origen='ia'): orientan el ciclo, no bloquean la fase.
  const deficits=[
    ...deficienciasFuncionales.map((d,i)=>({id:'deffunc_'+i,texto:d,tipo:'funcional'})),
    ...deficienciasFuerza.map((d,i)=>({id:'deffza_'+i,texto:d,tipo:'fuerza'})),
  ];

  // 4) Señales derivadas del objetivo declarado — contextuales, no bloquean
  const extrasObjetivo=generarCriteriosPersonalizados(objetivo,fase,eva_inicial,rom_inicial_pct)
    .filter(txt=>!criteriosBase.some(c=>c.texto===txt)); // no duplicar lo que ya está en la base
  extrasObjetivo.forEach((txt,i)=>secundarios.push({id:'obj_'+i,texto:txt,origen:'objetivo'}));

  return{criticos,secundarios,deficits};
};
// Dado un set de métricas, determina cuántos criterios se cumplen
export const checkCriteriosAvance=(fase, metricas={})=>{
  const { eva, romPct, ybDiff, fmsTotal, fuerzaAsimetria } = metricas;
  const resultados=[];

  if(fase==='restaura'){
    resultados.push({label:'EVA ≤ 3/10 en movimiento',pass:eva!=null&&parseFloat(eva)<=3,val:eva?`${eva}/10`:'—'});
    resultados.push({label:'ROM > 70%',pass:romPct!=null&&romPct>70,val:romPct?`${romPct}%`:'—'});
    resultados.push({label:'Sin signos inflamatorios activos',pass:null,val:'Evaluación clínica'});
  }
  if(fase==='activa'){
    resultados.push({label:'EVA ≤ 2/10',pass:eva!=null&&parseFloat(eva)<=2,val:eva?`${eva}/10`:'—'});
    resultados.push({label:'ROM > 85%',pass:romPct!=null&&romPct>85,val:romPct?`${romPct}%`:'—'});
    resultados.push({label:'Y-Balance < 6 cm',pass:ybDiff!=null&&parseFloat(ybDiff)<6,val:ybDiff?`${ybDiff} cm`:'—'});
  }
  if(fase==='potencia'){
    resultados.push({label:'EVA ≤ 2/10',pass:eva!=null&&parseFloat(eva)<=2,val:eva?`${eva}/10`:'—'});
    resultados.push({label:'ROM > 90%',pass:romPct!=null&&romPct>90,val:romPct?`${romPct}%`:'—'});
    resultados.push({label:'Y-Balance < 4 cm',pass:ybDiff!=null&&parseFloat(ybDiff)<4,val:ybDiff?`${ybDiff} cm`:'—'});
    resultados.push({label:'FMS ≥ 14/21',pass:fmsTotal!=null&&fmsTotal>=14,val:fmsTotal?`${fmsTotal}/21`:'—'});
    resultados.push({label:'Fuerza > 90% contralateral',pass:fuerzaAsimetria!=null&&fuerzaAsimetria<=10,val:fuerzaAsimetria!=null?`Δ${fuerzaAsimetria}%`:'—'});
  }
  return resultados;
};

// ─── MAPA DE SEMÁFORO POR FASE ────────────────────────────────────────────
export const getSemaforoPorFase=(fase)=>{
  return FASES_METODO[fase]?.semaforo||'pendiente';
};

// ════════════════════════════════════════════════════════════════════════
// FASES CLÍNICAS DE REHAB (desacopladas del Método Activa Integra)
// ────────────────────────────────────────────────────────────────────────
// FASES_METODO (RESTAURA/ACTIVA/POTENCIA/RINDE) sigue existiendo igual
// porque de ahí depende el semáforo de negocio y syncConGym. No se tocó.
// Este es un modelo PARALELO que describe el avance clínico de UNA lesión
// puntual: 3 fases genéricas (protección / carga progresiva / retorno
// funcional) cuyos criterios se generan según región + tejido sospechado +
// objetivo del paciente — no según el nivel de negocio del cliente.
// Al final hay una función de mapeo explícita fase clínica → fase de
// negocio, para dejar la traducción documentada en un solo lugar.
// ════════════════════════════════════════════════════════════════════════

// LA CLAVE Y LA ETIQUETA SALEN DE fases.js (08/12/2026)
// Había tres listas de fases clínicas vivas: esta, `FASES_CLINICAS` en
// fisioRazonamiento.js y `ESTRATEGIA` en fases.js. Mientras cada una tuviera
// sus propias claves, cualquier cambio en una dejaba a las otras mintiendo.
// Ahora la clave la impone fases.js: si alguien renombra una fase allá, esto
// deja de compilar en vez de desincronizarse en silencio.
// Lo que queda acá es presentación (badge, color, emoji) y los criterios en
// frases, que son el respaldo legible de los planes viejos.
import { ORDEN_ESTRATEGIA as _ORDEN, ESTRATEGIA as _ESTR } from './fases.js';
const _k = (i) => _ORDEN[i];

export const FASES_REHAB=[
  {
    k:_k(0), label:'Protección / Fase Aguda', badge:'R0', color:'#DC2626', emoji:'🩹',
    objetivo_clinico:'Controlar dolor e inflamación, proteger el tejido lesionado, evitar el gesto agresor.',
    criterios_avance_generico:[
      'EVA ≤ 3/10 en reposo',
      'Sin signos inflamatorios activos (calor, tumefacción, dolor nocturno)',
      'Tolerancia a AVDs básicas relacionadas a la zona',
    ],
  },
  {
    k:_k(1), label:'Carga Progresiva', badge:'R1', color:'#D97706', emoji:'📈',
    objetivo_clinico:'Recuperar ROM funcional, reintroducir carga controlada sobre el tejido, restaurar control motor local.',
    criterios_avance_generico:[
      'EVA ≤ 2/10 con carga funcional',
      'ROM funcional recuperado en los movimientos clave de la evaluación',
      'Test/es específico/s de la región con resultado negativo o claramente mejorado',
      'Fuerza ≥ 4/5 MRC en grupos musculares involucrados',
    ],
  },
  {
    k:_k(2), label:'Retorno Funcional', badge:'R2', color:'#16A34A', emoji:'🎯',
    objetivo_clinico:'Recuperar la capacidad funcional específica del objetivo del paciente (deporte, trabajo, AVD) sin restricciones ni compensaciones.',
    criterios_avance_generico:[
      'EVA 0/10 en la actividad objetivo',
      'Fuerza simétrica: diferencia < 10-15% vs. contralateral',
      'Sin dolor ni compensación visible en el gesto específico del objetivo',
      'Alta clínica habilitada — puede continuar en POTENCIA/RINDE del método sin restricción',
    ],
  },
];

// Genera el protocolo clínico (3 fases) para un caso puntual.
export const generarProtocoloRehab=(region='', tejido='', objetivo='', evaInicial=null, romPct=null)=>{
  const obj=(objetivo||'').toLowerCase();
  const esDeportivo=obj.includes('deport')||obj.includes('jugar')||obj.includes('correr')||obj.includes('entrenar')||obj.includes('competir');
  const esLaboral=obj.includes('trabajo')||obj.includes('laboral')||obj.includes('carga');
  const esAVD=obj.includes('caminar')||obj.includes('subir')||obj.includes('vida diaria')||obj.includes('hijo')||obj.includes('nieto');

  return FASES_REHAB.map(fase=>{
    const extras=[];
    if(fase.k==='proteccion'){
      if(evaInicial&&parseFloat(evaInicial)>5)extras.push(`Reducción ≥ 50% del dolor inicial (EVA inicial ${evaInicial}/10 → meta ≤ ${Math.ceil(parseFloat(evaInicial)/2)}/10)`);
      if(tejido)extras.push(`Sin reproducción de síntomas en gesto compatible con: ${tejido}`);
    }
    if(fase.k==='carga_progresiva'){
      if(romPct!=null)extras.push(`ROM actual ${romPct}% del normal para ${region||'la región'} → meta > 80-85%`);
      if(esDeportivo)extras.push('Tolerancia a carga específica del deporte sin dolor residual post-actividad');
      if(esLaboral)extras.push('Tolerancia a postura/carga del puesto de trabajo sin exacerbación');
    }
    if(fase.k==='retorno_funcion'){
      if(objetivo)extras.push(`Capacidad funcional completa para el objetivo declarado: "${objetivo.slice(0,60)}"`);
      if(esDeportivo)extras.push('Retorno progresivo a entrenamiento grupal / competencia sin restricciones');
      if(esAVD)extras.push('AVDs de alta demanda sin limitación ni compensación');
    }
    return{...fase, criterios:[...fase.criterios_avance_generico,...extras]};
  });
};

// ── EL ORDEN DE LAS FASES ─────────────────────────────────────────────────
//
// POR QUÉ EXISTE
// El 30/10, al conectar la clínica con el gimnasio, hubo que decidir si un
// cambio de fase SUBE o BAJA — porque la decisión de Manu es que hacia abajo
// se actúe solo e inmediato, y hacia arriba haga falta un toque. Y el orden no
// estaba escrito en ningún lado: estaba implícito en el orden de las claves de
// FASES_METODO, que es un detalle del archivo, no una regla.
//
// Un orden implícito es el mismo problema que las dos listas blancas de
// estados del 29/10: funciona hasta que alguien reordena el objeto.
//
// POR QUÉ IMPORTA LA DIRECCIÓN
// Equivocarse hacia abajo cuesta que a alguien le frenen el plan de más.
// Equivocarse hacia arriba le habilita trabajo pesado y balístico sin que el
// que está en sala lo haya visto. No son el mismo error.
export const ORDEN_FASES = ['restaura', 'activa', 'potencia', 'rinde'];

// El nivel numérico de una fase. -1 si no se reconoce: ante la duda, que no
// parezca un ascenso.
export const nivelFase = (f) => ORDEN_FASES.indexOf(String(f || ''));

// 'baja' | 'sube' | 'igual' | null (cuando alguna no se reconoce).
// `null` NO es 'igual' a propósito: una fase desconocida es un dato roto, y
// tratarla como "no pasa nada" la esconde.
export function direccionCambio(faseActual, faseNueva) {
  const a = nivelFase(faseActual), b = nivelFase(faseNueva);
  if (a < 0 || b < 0) return null;
  return b < a ? 'baja' : b > a ? 'sube' : 'igual';
}

// Traducción explícita: fase clínica de rehab → fase de negocio del Método.
export const mapearFaseRehabANegocio=(faseRehabKey)=>{
  const MAP={proteccion:'restaura', carga_progresiva:'activa', retorno_funcion:'potencia'};
  return MAP[faseRehabKey]||'restaura';
};

// `getFaseLabel` vivía acá y no lo llamaba nadie: cada pantalla armaba su
// etiqueta con `FASES_METODO[fase]` directo. Lo detectó `npm run salud`.

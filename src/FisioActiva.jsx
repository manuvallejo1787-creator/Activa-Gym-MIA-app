// FisioActiva.jsx — Sistema Clínico Premium · Método Activa Integra
// Integrado con ACTIVA Fitness Club App
import { useState, useMemo, useEffect, useCallback } from "react";
import { FASES_METODO, generarCriteriosPersonalizados, checkCriteriosAvance, getSemaforoPorFase, FASES_REHAB, generarProtocoloRehab, mapearFaseRehabANegocio } from "./criterios.js";
import PoseROM from "./PoseROM.jsx";
import { getPrintCSS } from "./printStyles.js";
import DateInput from "./DateInput.jsx";
import { useFisioPacientes, useSesionesClinicas,useTecnicas,useProtocolos, useTodasSesionesClinicas, useCriteriosAvanceTemplate, usePlanesClinicos, genId, useIncidencias} from "./db.js";
import PlanClinico from "./PlanClinico.jsx";
import { HistorialTratamientos, TratamientoAbierto, EjecutarSesion } from "./Tratamiento.jsx";
import { usarCatalogo } from "./bloquesSesion.js";
import { Cuestionario } from "./Cuestionario.jsx";
import BaseTecnicas, { catalogoDesdeFilas } from "./BaseTecnicas.jsx";
import BaseProtocolos from "./BaseProtocolos.jsx";
import { usarProtocolos } from "./protocolos.js";
import { cuestionariosDe, puntuar } from "./cuestionarios.js";
import { prescripcionDeHoy, PROT_SESION, generarSesionClinica, tipoItemRehab } from "./planClinicoMotor.js";
import { normalizarEstrategia } from "./fases.js";
import { RANGOS_LESION, resolverRegion } from "./evaluacion.js";
import { AIAnalisisEvaluacion, AIRazonadorEvaluacion} from "./AIActiva.jsx";
import { Limite } from "./Limite.jsx";
import { IRRADIACION, IRRADIACION_LABEL, semaforoDeCarga } from "./fisioCriterios.js";
// Las medidas y el serializador de la evaluación se mudaron a su propio archivo
// para que la capa de IA pueda importarlos: encerrados acá adentro, el
// generador de planes clínicos no podía leer la evaluación y tenía que
// inventar. Ver la cabecera de fisioMedidas.js.
import { REGIONES_LIST, ROM_NORMS, TESTS_ESP, romNodo, romGrados, romObjDe,
         calcROMpct, calcROMpctMulti, calcDN4, calcYBalanceDiff, calcFMSTotal,
         resumenClinicoMultiRegion ,
         mideParaEstasRegiones, MEDICIONES_POR_REGION, etiquetaRegion} from "./fisioMedidas.js";

// ─── PROTOCOLO POR REGIÓN Y FASE (para auto-carga en sesiones) ──────────────


// Alias local para compatibilidad con el código existente
const FASES_BASE=FASES_METODO;

// ─── PALETA CLÍNICA ────────────────────────────────────────────────────────
const NV='#0A3D62', TL='#1BAA86', CR='#FF6F4C';
const WH='#FFFFFF', BG='#F0F4F8', GL='#E2E8F0';
const GM='#94A3B8', GD='#475569', GDK='#1E293B';
const GN='#16A34A', AM='#D97706', RJ='#DC2626';
const MOV='#7C3AED';

// ─── ROM NORMAS ────────────────────────────────────────────────────────────


// ─── GRUPOS DE FUERZA POR REGIÓN ──────────────────────────────────────────
const FUERZA_GRUPOS={
  hombro:['Flexores','Extensores','Abductores','Rot. Internos','Rot. Externos'],
  esc:['Serrato ant.','Trapecio sup.','Trapecio med.','Trapecio inf.','Romboides'],
  codo:['Flexores codo','Extensores codo','Supinadores','Pronadores'],
  muneca:['Flexores muñeca','Extensores muñeca'],
  lumbar:['Extensores lumbares','Flexores tronco','Glúteo mayor','Glúteo medio'],
  columna:['Extensores lumbares','Flexores tronco','Glúteo mayor','Glúteo medio'],
  cadera:['Glúteo mayor','Glúteo medio','Flexores cadera','Isquiotibiales','Aductores'],
  rodilla:['Cuádriceps','Isquiotibiales','Gemelos'],
  tobillo:['Flexores dorsales','Plantar-flexores','Inversores','Eversores'],
  cervical:['Flexores profundos','Extensores cervicales','Rotadores cervicales'],
  general:['Glúteo mayor','Glúteo medio','Cuádriceps','Isquiotibiales','Core','Manguito rotador'],
};

// ─── ESCALAS CLÍNICAS ─────────────────────────────────────────────────────
// ─── ESCALAS CLÍNICAS ─────────────────────────────────────────────────────
// Acá quedan sólo EVA y DN4, que se cargan como un número o cuatro preguntas
// sueltas dentro de la evaluación.
// Las otras cuatro —ODI, QuickDASH, KOOS-12 y LEFS— se MUDARON a
// cuestionarios.js el 10/12/2026, con sus preguntas, su escala de respuesta,
// su fórmula oficial y su umbral de cambio clínico. Acá vivían como un
// párrafo de texto al lado de un campo numérico vacío: la ficha del DASH
// describía los 30 ítems de la versión completa y no había un solo ítem
// cargable. Dejar el texto duplicado en dos lugares es cómo se termina
// mostrando "30 ítems" sobre un cuestionario de 11.
const ESCALAS_INFO={
  eva:{nombre:'EVA — Escala Visual Analógica',objetivo:'Cuantificar la intensidad subjetiva del dolor.',instruccion:'Pedirle al paciente que puntúe su dolor del 0 al 10. 0 = sin dolor. 10 = peor dolor imaginable. Realizarla al inicio, en reposo y con movimiento.',interpretacion:'0–2: Leve  |  3–5: Moderado  |  6–8: Intenso  |  9–10: Insoportable',referencia:'Gift AG. Vis Analogue Scales. Nursing Research. 1989.',tiempo:'< 1 min'},
  dn4:{nombre:'DN4 — Douleur Neuropathique 4',objetivo:'Detectar componente neuropático. Score ≥4/10 = probable neuropático.',instruccion:'Preguntas 1-2: entrevista al paciente. Preguntas 3-4: exploración clínica (alodinia, hipoestesia, hiperalgesia).',interpretacion:'< 4: Dolor nociceptivo  |  ≥ 4: Probable componente neuropático',referencia:'Bouhassira D et al. Pain. 2005.',tiempo:'2–3 min'},
};

// ─── FMS ──────────────────────────────────────────────────────────────────
const FMS_TESTS=[
  {id:'fms1',nombre:'Sentadilla Profunda',max:3,como:'Palo overhead, pies al ancho de caderas. Sentadilla profunda. Vista frontal y lateral. 3 intentos.',puntos:[{p:3,d:'Tronco paralelo a tibia. Fémur bajo horizontal. Rodillas alineadas. Palo sobre pies.'},{p:2,d:'Con talones elevados (tabla) o palo inclinado. Puede completar.'},{p:1,d:'No puede completar ni con modificación.'},{p:0,d:'DOLOR → score 0, derivar.'}],nota:'Mejora con tabla: limitación dorsiflexión. Mejora con palo adelante: control motor/movilidad T.'},
  {id:'fms2',nombre:'Paso de Valla',max:3,como:'Valla a nivel tuberosidad tibial. Pie de apoyo en línea. Elevar pierna sin contacto. Manos en palo horizontal detrás cabeza.',puntos:[{p:3,d:'Caderas, rodillas, tobillos alineados. Sin movimiento lumbar.'},{p:2,d:'Pérdida de alineación o movimiento lumbar visible.'},{p:1,d:'Contacto con valla o pérdida de equilibrio.'},{p:0,d:'Dolor.'}],nota:'Evaluar bilateralmente.'},
  {id:'fms3',nombre:'Estocada en Línea',max:3,como:'Distancia = longitud de tibia. Pie trasero en línea. Descender rodilla trasera detrás del talón. Palo: contacto en 3 puntos.',puntos:[{p:3,d:'Palo contacta 3 puntos. Rodilla toca detrás del talón. Sin movimiento de tronco.'},{p:2,d:'Pérdida de contacto o balanceo.'},{p:1,d:'Pérdida de equilibrio.'},{p:0,d:'Dolor.'}],nota:'Diferencia ≥1 punto = asimetría significativa.'},
  {id:'fms4',nombre:'Movilidad de Hombro',max:3,como:'Puños cerrados. Medir distancia entre nudillos. Referencia: longitud de la mano.',puntos:[{p:3,d:'Distancia ≤ 1 mano.'},{p:2,d:'Entre 1 y 1.5 manos.'},{p:1,d:'> 1.5 manos.'},{p:0,d:'Dolor en clearing test.'}],nota:'Clearing test obligatorio: presión pasiva en máxima rotación.'},
  {id:'fms5',nombre:'ASLR — Elevación Activa Pierna Recta',max:3,como:'Supino. Elevar pierna activamente con rodilla extendida. Referencia: tobillo → mitad muslo → EIAS contralateral.',puntos:[{p:3,d:'Tobillo cruza la EIAS contralateral.'},{p:2,d:'Tobillo entre mitad de muslo y EIAS.'},{p:1,d:'No supera la mitad del muslo.'},{p:0,d:'Dolor.'}],nota:'Tabla bajo rodilla de apoyo: si mejora → movilidad de cadera en extensión limitada.'},
  {id:'fms6',nombre:'Estabilidad Tronco Push-Up',max:3,como:'H: manos a nivel de frente. M: manos a nivel mentón. Un solo push-up como tabla rígida.',puntos:[{p:3,d:'Cuerpo rígido. Sin caída de cadera.'},{p:2,d:'H: completa con manos al mentón / M: con manos al esternón.'},{p:1,d:'No puede completar.'},{p:0,d:'Dolor. Clearing: extensión en prono.'}],nota:'Clearing obligatorio: cobra con manos bajo hombros.'},
  {id:'fms7',nombre:'Estabilidad Rotatoria',max:3,como:'Cuadrupedia. Extender brazo y pierna IPSILATERAL. Luego codo a rodilla ipsilateral.',puntos:[{p:3,d:'Patrón ipsilateral correcto. Columna horizontal.'},{p:2,d:'Solo puede realizar patrón CONTRALATERAL.'},{p:1,d:'No puede sin compensaciones.'},{p:0,d:'Dolor. Clearing: postura del niño.'}],nota:'Diferencia ≥1 punto = asimetría. Clearing: postura del niño.'},
];

// ─── TESTS ORTOPÉDICOS ESPECÍFICOS ────────────────────────────────────────



// ─── TEJIDOS SOSPECHADOS POR REGIÓN ────────────────────────────────────────
// Derivado de TESTS_ESP[region].indica — no se duplica información clínica.
// Cada test ya trae "indica" (la hipótesis/tejido que evalúa), así que la
// lista de tejidos sospechables por región surge de los valores únicos.
const getTejidosPorRegion=(region)=>{
  const tests=TESTS_ESP[region]||[];
  return[...new Set(tests.map(t=>t.indica))];
};

// ─── RED FLAGS ────────────────────────────────────────────────────────────
const RED_FLAGS=[
  {cat:'🔴 Oncológicas',items:['Historia de cáncer previo','Pérdida de peso inexplicable > 5 kg/mes','Fatiga extrema sin causa aparente','Dolor nocturno intenso que no cede en reposo','Masa palpable de crecimiento rápido']},
  {cat:'🔴 Vasculares / Cardíacas',items:['Dolor torácico irradiado a brazo o mandíbula','Palpitaciones con disnea o síncope','Claudicación intermitente','Signos de TVP: edema, calor, dolor en pantorrilla','Pulso ausente o asimétrico']},
  {cat:'🔴 Neurológicas graves',items:['Síndrome de cauda equina (pérdida de control esfínteres, anestesia en silla de montar)','Debilidad muscular de inicio rápido (días)','Déficit neurológico progresivo bilateral','Diplopía, disfagia, disartria (sospecha vascular)','Ataxia de inicio reciente']},
  {cat:'🟠 Infecciosas / Inflamatorias',items:['Fiebre > 38°C inexplicable','Dolor que EMPEORA en reposo y MEJORA con actividad','Rigidez matutina > 1 hora','Afectación articular múltiple y simétrica','Antecedente de infección sistémica reciente']},
  {cat:'🟠 Traumáticas',items:['Trauma de alta energía reciente','Osteoporosis severa + trauma de baja energía','Fracturas patológicas previas','Uso prolongado de corticosteroides','Deformidad visible post-traumática']},
  {cat:'🟡 Yellow Flags (Psicosociales)',items:['Catastrofismo marcado','Kinesiofobia elevada (TAMPA > 37)','Trastorno depresivo activo no tratado','Conflictos laborales/legales relacionados al dolor','Expectativas muy negativas de recuperación']},
];


// ─── CRITERIOS DE ALTA CLÍNICA ────────────────────────────────────────────
const CRITERIOS_ALTA=[
  {id:'eva',label:'EVA ≤ 2/10',peso:25,icon:'🩹'},
  {id:'rom',label:'ROM > 90% del valor normal',peso:25,icon:'📐'},
  {id:'fuerza',label:'Fuerza > 90% contralateral',peso:25,icon:'💪'},
  {id:'ybal',label:'Y-Balance: asimetría < 4 cm',peso:15,icon:'⚖️'},
  {id:'fms',label:'FMS ≥ 14/21',peso:10,icon:'✅'},
];

// ─── UTILIDADES ───────────────────────────────────────────────────────────
const calcEVA=(v)=>{const n=parseFloat(v);if(isNaN(n))return null;if(n<=2)return{color:GN,label:'Leve'};if(n<=5)return{color:AM,label:'Moderado'};return{color:RJ,label:'Intenso'};};
// ROM ahora se guarda ANIDADO POR REGIÓN: rom = { hombro:{Flexión:{...}}, codo:{...} }
// Antes era plano por movimiento, lo que impedía evaluar dos regiones en una
// misma planilla: "Flexión" existe en hombro, codo, cadera, rodilla y lumbar,
// así que la segunda región pisaba a la primera.
// Se leen las dos formas: si la clave de región no existe, cae al plano viejo.




// ROM promedio de TODAS las regiones evaluadas (para el resumen y la IA)







const EVAL_STEPS=[
  {title:'Datos, Región y Tejido',icon:'📋'},{title:'Anamnesis',icon:'🗣️'},
  {title:'Red Flags',icon:'🚩'},{title:'Escalas de Dolor',icon:'🩹'},
  {title:'Escalas Funcionales',icon:'📊'},{title:'Evaluación Postural',icon:'🔍'},
  {title:'ROM — Goniometría',icon:'📐'},{title:'Tests Específicos',icon:'🧪'},
  {title:'Fuerza Muscular',icon:'💪'},{title:'Control Motor',icon:'⚡'},
  {title:'FMS',icon:'🏃',avanzado:true},
  {title:'Screening Multi-Región',icon:'🎯',avanzado:true},
  {title:'Antropometría',icon:'📸',avanzado:true},
  {title:'Síntesis y Plan',icon:'✅'},
];
// Pasos "avanzado:true" quedan ocultos salvo evaluación de alta o que el
// evaluador tilde "incluir tests avanzados" — son los que Manu identificó
// como sobrecarga irrelevante para la mayoría de los casos (FMS, Y-Balance,
// screening multi-región, antropometría completa no aplican a un dolor de
// hombro puntual; sí aplican para dar el alta a POTENCIA o en deportistas).

// ─── Resumen clínico determinista, multi-región ───────────────────────────
// El payload anterior de la IA pedía campos inexistentes (last.diagnostico,
// last.fuerza_mrc, last.peso, last.tiempo_evolucion) — los reales son
// diagnosticoPT, fuerza, antrop.peso y evolucion — así que la mitad llegaba
// como "no registrado". Y usaba la región PRINCIPAL del paciente, ignorando
// las demás regiones evaluadas.
// Esto consolida TODAS las regiones de la evaluación en un bloque de hechos.


const emptyEval=()=>({
  id:'eval_'+Date.now(),fecha:new Date().toISOString().split('T')[0],tipo:'inicial',region:'lumbar',evaluador:'',
  // MULTI-REGIÓN: una evaluación puede cubrir varias regiones en una sola
  // planilla. `region` se mantiene como la principal (compatibilidad con la
  // columna de la base, el PDF y el trigger); `regiones` es la lista real.
  regiones:['lumbar'],
  tejidos:{},           // { [region]: tejidoSospechado }
  rangosLesion:{},      // { [region]: 'menos_1_semana' | ... | 'no_se' }
  estrategias:{},       // { [region]: estrategia elegida a mano por el clínico }
  motivosDesacople:{},  // { [region]: por qué se apartó de la propuesta }
  tejidoSospechado:'',avanzadoManual:false,
  motivo:'',evolucion:'',antecedentes:'',medicacion:'',ocupacion:'',deporte:'',objetivo:'',historialLesional:'',
  redFlags:{},eva_reposo:'',eva_movimiento:'',
  dn4:{q1:false,q2:false,q3:false,q4:false,q5:false,q6:false,q7:false},
  odi:Array(10).fill(0),dash_score:'',koos_sintomas:'',koos_dolor:'',koos_avd:'',koos_sport:'',koos_qol:'',lefs_score:'',
  postural:{ant:{cabeza:'',hombros:'',cintura:'',rodillas:'',pies:''},lat:{cabeza:'',cervical:'',dorsal:'',lumbar:'',pelvis:'',rodillas:''},post:{cabeza:'',hombros:'',escapulas:'',columna:'',pelvis:'',pies:''}},
  // rom: { [movimiento]: { grados:number|'', funcional:bool, eva:0-10|'' } }
  // (antes era { [movimiento]: '120' } — un número suelto sin contexto)
  rom:{},fuerza:{},dinamometria:{d:'',i:''},
  sls:{d:'',i:'',obs:''},ybalance:{d_ant:'',d_pm:'',d_pl:'',i_ant:'',i_pm:'',i_pl:''},
  birddog:'',deadbug:'',fms:{},testsEsp:{},
  diagnosticoPT:'',hipotesis:'',objetivos_tratamiento:'',plan:'',fase:'restaura',faseRehab:'proteccion',prox_eval:'',notas:'',
  criterios_personalizados:[],
  regiones_screened:[],
  antrop:{peso:'',talla:'',imc:'',perCintura:'',perCadera:'',perBrazo:'',pliegues:'',obs:''},
  imagenes_antrop:[],
});

const emptyPaciente=()=>({
  id:genId('pac'),nombre:'',apellido:'',documento:'',celular:'',email:'',
  fechaNac:'',genero:'',region:'lumbar',derivadoPor:'',
  evaluaciones:[],activo:true,notas:'',
  sesionesContratadas:'', // para poder mostrar "sesiones restantes" en KPIs
  // campos de integración con la app de gym
  gym_clienteId:null,
});

// ─── ESTILOS ──────────────────────────────────────────────────────────────
const fs={
  page:{fontFamily:'Arial,sans-serif',background:BG,minHeight:'100vh'},
  card:{background:WH,border:`1px solid ${GL}`,borderRadius:10,padding:'14px 16px',marginBottom:10},
  cardNV:{background:NV,borderRadius:10,padding:'14px 16px',marginBottom:10},
  inp:{width:'100%',padding:'7px 9px',border:`1px solid ${GL}`,borderRadius:5,fontSize:12,outline:'none',fontFamily:'Arial,sans-serif',boxSizing:'border-box',background:WH},
  sel:{padding:'7px 9px',border:`1px solid ${GL}`,borderRadius:5,fontSize:12,background:WH,outline:'none',fontFamily:'Arial,sans-serif'},
  lbl:{display:'block',fontSize:10,fontWeight:700,color:GD,textTransform:'uppercase',letterSpacing:'.04em',marginBottom:3},
  btnNV:{background:NV,color:WH,border:'none',borderRadius:5,padding:'7px 14px',cursor:'pointer',fontSize:12,fontWeight:700,fontFamily:'Arial,sans-serif'},
  btnTL:{background:TL,color:WH,border:'none',borderRadius:5,padding:'7px 14px',cursor:'pointer',fontSize:12,fontWeight:700,fontFamily:'Arial,sans-serif'},
  btnG:{background:'none',border:`1px solid ${GL}`,borderRadius:5,padding:'6px 12px',cursor:'pointer',fontSize:12,color:GD,fontFamily:'Arial,sans-serif'},
  tag:(c)=>({display:'inline-block',background:c,color:WH,fontSize:9,fontWeight:700,padding:'2px 7px',borderRadius:99}),
};

// ══════════════════════════════════════════════════════════════════════════
// COMPONENTE PRINCIPAL
// Props: { brand, gymClients, onUpdateGymClient }
// gymClients = lista de clientes de la app de gym (para vincular)
// onUpdateGymClient = callback para actualizar semáforo/nivel en la app de gym
// ══════════════════════════════════════════════════════════════════════════

// ── LA PANTALLA VIEJA DE REGISTRO DE SESIONES, BORRADA (10/12/2026) ────────
// Acá vivía `SesionClienteComp`: 610 líneas que registraban una sesión suelta,
// con su propio selector de paciente, su propia autocarga de ejercicios por
// región y fase, y su propia lista de criterios tildables a mano. No sabía de
// qué plan era la sesión ni qué sesión del plan tocaba: cada registro era un
// hecho aislado.
//
// Con el recorrido lineal había DOS formas de registrar una sesión, y
// escribían distinto en la misma columna: ésta guardaba los ejercicios hechos
// como prosa ("Isométrico cuádriceps · Elevación pierna extendida"), que nadie
// leía; la nueva los guarda comparables contra lo prescrito. Manu pidió
// borrarla.
//
// LO QUE HUBO QUE RESCATAR ANTES DE BORRARLA
// Era el único lugar donde se cargaban los síntomas neurales —irradiación,
// parestesias, pérdida de fuerza—, y `fisioCriterios` los compara entre
// sesiones para resolver el eje neural: el criterio 2 del documento de Manu,
// el que él marca como "especialmente importante". Borrarla sin traerlos
// habría dejado ese criterio imposible de cumplir, en silencio y para
// siempre. Están en la pantalla de la sesión del tratamiento, y hay un arnés
// que falla si desaparecen.
//
// Lo que NO se rescató, a propósito: la autocarga de ejercicios por región y
// fase (ahora los ejercicios salen del plan, que es quien sabe qué toca en esa
// sesión) y la lista de criterios tildables a mano (ahora los criterios son
// los del plan, con su umbral medido).
// useState (tiene que invocarse como <Comp/>, no como función).
function CriteriosClinicosEditor({fase,template,saveFase,fs,label}){
  const [items,setItems]=useState(()=>[...(template[fase]||[])]);
  const dirty=JSON.stringify(items)!==JSON.stringify(template[fase]||[]);
  const setTexto=(i,v)=>setItems(p=>p.map((it,idx)=>idx===i?{...it,texto:v}:it));
  const eliminar=(i)=>setItems(p=>p.filter((_,idx)=>idx!==i));
  const agregar=()=>setItems(p=>[...p,{id:genId('crit'),texto:''}]);
  const guardar=()=>{
    const limpio=items.filter(it=>it.texto.trim());
    saveFase(fase,limpio);
    setItems(limpio);
  };
  return(
    <div style={{background:'#F5F3FF',border:'1px solid #DDD6FE',borderRadius:6,padding:'8px 10px',marginBottom:6}}>
      <div style={{fontSize:10,color:'#6D28D9',marginBottom:6}}>Se sincroniza con la app de gym — este es el criterio único de "{label}" para todo el centro.</div>
      {items.map((it,i)=>(
        <div key={it.id} style={{display:'flex',gap:5,marginBottom:4,alignItems:'center'}}>
          <input value={it.texto} onChange={e=>setTexto(i,e.target.value)} placeholder="Criterio..." style={{...fs.inp,fontSize:11,padding:'5px 8px'}}/>
          <button onClick={()=>eliminar(i)} style={{background:'none',border:'none',color:'#DC2626',cursor:'pointer',fontSize:13,padding:'0 4px'}}>✕</button>
        </div>
      ))}
      <div style={{display:'flex',gap:6,marginTop:6}}>
        <button onClick={agregar} style={{...fs.btnG,fontSize:10,padding:'5px 10px',borderStyle:'dashed'}}>+ Criterio</button>
        <button onClick={guardar} disabled={!dirty} style={{...fs.btnTL,fontSize:10,padding:'5px 12px',opacity:dirty?1:.4,cursor:dirty?'pointer':'not-allowed'}}>Guardar</button>
      </div>
    </div>
  );
}

export default function FisioActiva({ brand, gymClients=[], onUpdateGymClient, reglas=[] }){
  const [view,setView]=useState('dashboard');
  // Estado levantado de sub-componentes (evita pérdida de foco en inputs)
  const [protFase,setProtFase]=useState('restaura');
  const [protReg,setProtReg]=useState('lumbar');
  const [editandoCrit,setEditandoCrit]=useState(null);
  const [altaPacId,setAltaPacId]=useState('');
  const [pacForm,setPacForm]=useState(null); // estado del formulario de paciente
  // ── DATOS EN TIEMPO REAL (Supabase) ──────────────────────────────────────
  const { pacientes: dbPacientes, loading: dbLoading, error: dbError, savePaciente: dbSavePaciente, deletePaciente: dbDeletePaciente, saveEvaluacion: dbSaveEvaluacion } = useFisioPacientes();
  const { template: criteriosTemplate, saveFase: saveCriteriosFase } = useCriteriosAvanceTemplate();
  const { sesiones: todasSesiones } = useTodasSesionesClinicas();
  const [pacientes, setPacientes] = useState([]);

  useEffect(()=>{ setPacientes(dbPacientes); }, [dbPacientes]);
  const [currentPac,setCurrentPac]=useState(null);
  const [currentEval,setCurrentEval]=useState(null);
  const [evalStep,setEvalStep]=useState(0);
  const [editingPac,setEditingPac]=useState(null);
  const [showPacForm,setShowPacForm]=useState(false);
  const [viewingEval,setViewingEval]=useState(null);
  // EL RECORRIDO LINEAL (10/12/2026)
  // Manu: "Entras a clientes, seleccionas el cliente. Ahí ves todo su
  // historial (…) entras en su último ingreso, y a partir de ahí podés ver su
  // evaluación, análisis, plan y sesiones. Pudiendo acceder a cada sesión
  // individualmente y llevarla a cabo. Necesito que tenga un orden lineal."
  // Dos datos y nada más: qué tratamiento está abierto y qué sesión. El resto
  // lo derivan las pantallas del plan y de las sesiones.
  const [tratAbierto,setTratAbierto]=useState(null);
  const [sesionN,setSesionN]=useState(null);
  // La pantalla HOY deja acá el paciente a abrir: se levanta una sola vez.
  useEffect(()=>{
    try{
      const id=localStorage.getItem('fisio_abrir_paciente');
      if(id){ localStorage.removeItem('fisio_abrir_paciente');
        const p=(dbPacientes||[]).find(x=>x.id===id);
        if(p){ setCurrentPac(p); setView('ver-paciente'); }
      }
    }catch{}
  },[dbPacientes]);
  // Planes clínicos del paciente abierto en la ficha (para la pantalla de plan)
  // y del paciente seleccionado en el registro de sesiones (para la prescripción
  // de hoy). Son dos pacientes distintos: la ficha y el registro no se mueven
  // juntos, así que cada uno necesita su propia consulta.
  const { planes: planesClinicos, savePlan: savePlanClinico, deletePlan: deletePlanClinico } = usePlanesClinicos(currentPac?.id||null);
  // LA VUELTA DEL PUENTE: las incidencias del gimnasio entran a la clínica.
  // Sin esto el puente era de ida, y un puente de ida es un alta con más pasos.
  const { incidencias: incidenciasGym } = useIncidencias();
  // Las sesiones del paciente abierto, con su guardado. Antes esto vivía
  // DENTRO de la ficha; el recorrido lineal lo necesita en tres pantallas
  // (historial, tratamiento y la sesión que se está dando), así que se levanta
  // acá una sola vez en lugar de abrir tres suscripciones a la misma tabla.
  const { sesiones: sesionesPacActual, saveSesion: saveSesionClinica } = useSesionesClinicas(currentPac?.id||null);
  // LAS TÉCNICAS EDITABLES (11/12/2026)
  // Lo que Manu edita en la base reemplaza al catálogo del código para TODO el
  // sistema: el armador de la sesión, el pedido a la IA y la hoja impresa. El
  // relevo se hace en un solo lugar, acá, para que no haya tres versiones del
  // catálogo conviviendo. Si la base está vacía o no se puede leer, se sigue
  // con el código y la clínica no se entera.
  const { tecnicas: tecnicasBase, origen: origenTecnicas, problema: problemaTecnicas,
          saveTecnica, sembrar: sembrarTecnicas } = useTecnicas();
  useEffect(()=>{
    usarCatalogo(origenTecnicas==='base'?catalogoDesdeFilas(tecnicasBase):null);
  },[tecnicasBase,origenTecnicas]);
  // Lo mismo con los protocolos. El relevo se hace acá y en ningún otro lado:
  // el razonador, el validador de desvíos y la pantalla tienen que estar
  // mirando el MISMO protocolo, o un día el plan diría una cosa y el informe
  // de desvíos otra.
  const { protocolos: protocolosBase, origen: origenProtocolos, problema: problemaProtocolos,
          saveProtocolo, sembrar: sembrarProtocolos } = useProtocolos();
  useEffect(()=>{
    usarProtocolos(origenProtocolos==='base'?protocolosBase:null);
  },[protocolosBase,origenProtocolos]);
  // La última evaluación del paciente, que es de donde el razonador clínico
  // saca TODO lo que sabe del caso: las 62 pruebas con su sensibilidad y
  // especificidad, DN4, ROM contra normas, dinamometría, escalas, ocupación y
  // banderas. Sin esto la IA recibiría tres campos, que es exactamente lo que
  // hacía que no generara planes en función de la lesión cargada.
  const evalDePlan = currentPac?.evaluaciones?.slice(-1)[0] || null;

  // ── MULTI-REGIÓN en la ficha del paciente ────────────────────────────────
  // Estas derivaciones ya existían dentro de SesionClienteComp, que es OTRO
  // componente: los chips de región de la ficha las referenciaban desde acá y
  // el módulo rompía con "not defined". Cada componente necesita las suyas,
  // calculadas sobre el paciente que ese componente tiene abierto.
  const evalsPorRegion = useMemo(()=>{
    const m={};
    (currentPac?.evaluaciones||[]).forEach(e=>{
      const regs=(e.regiones&&e.regiones.length)?e.regiones:[e.region||'lumbar'];
      regs.forEach(rk=>{(m[rk]=m[rk]||[]).push(e);});
    });
    Object.keys(m).forEach(k=>m[k].sort((a,b)=>(a.fecha||'').localeCompare(b.fecha||'')));
    return m;
  },[currentPac]);
  const regionesTratadas = useMemo(()=>Object.keys(evalsPorRegion),[evalsPorRegion]);
  const [regionSel,setRegionSel] = useState(null);
  const regionFoco = (regionSel&&evalsPorRegion[regionSel])
    ? regionSel
    : (currentPac?.evaluaciones?.slice(-1)[0]?.region || currentPac?.region || 'lumbar');
  const [filterRegion,setFilterRegion]=useState('');
  const [searchPac,setSearchPac]=useState('');
  const BPrimary=brand?.colorPrimary||NV;

  const filteredPacs=useMemo(()=>pacientes.filter(p=>{
    const q=searchPac.toLowerCase();
    return(!q||(p.nombre+' '+p.apellido).toLowerCase().includes(q)||p.documento.includes(q))&&(!filterRegion||p.region===filterRegion);
  }),[pacientes,searchPac,filterRegion]);

  // ── SINCRONIZAR CON APP DE GYM ─────────────────────────────────────────
  // Cuando se guarda una evaluación con síntesis, actualiza el cliente en la app de gym
  // evaRector — el EVA que gobierna la tolerancia a la carga.
  //
  // ANTES: todas las restricciones se derivaban de eva_reposo. Auditando las
  // 8 evaluaciones reales, 3 de 6 tenían eva_reposo 0 con eva_movimiento
  // entre 5 y 8 — es decir, la mitad de los casos entraban al gimnasio con
  // cero banderas de restricción teniendo dolor real al moverse.
  // El dolor en reposo es mal predictor de tolerancia a la carga; el dolor
  // en movimiento es el que importa para decidir qué puede entrenar.
  //
  // AHORA: manda el peor de los dos. eva_reposo sigue contando (un dolor
  // nocturno/en reposo alto es bandera por sí mismo), pero ya no puede
  // tapar un movimiento doloroso.
  const evaRector=(ev)=>{
    const r=parseFloat(ev?.eva_reposo||'0')||0;
    const m=parseFloat(ev?.eva_movimiento||ev?.eva_mov||'0')||0;
    return Math.max(r,m);
  };

  const syncConGym=(pac,eval_)=>{
    if(!pac.gym_clienteId||!onUpdateGymClient)return;
    const fase=eval_.fase||'restaura';
    const semaforoNuevo=FASES_BASE[fase]?.semaforo||'pendiente';
    const eva=evaRector(eval_);
    const evaRep=parseFloat(eval_.eva_reposo||'0')||0;
    const evaMov=parseFloat(eval_.eva_movimiento||eval_.eva_mov||'0')||0;
    const restricciones=[];
    if(eval_.redFlags&&Object.values(eval_.redFlags).some(Boolean))restricciones.push('Red flag activa — solo fisioterapia');
    if(eva>6)restricciones.push(`Dolor intenso activo (EVA reposo ${evaRep} / movimiento ${evaMov})`);
    else if(evaMov>=4&&evaRep<=3)restricciones.push(`Dolor al movimiento EVA ${evaMov} — regresar ejercicios de la region`);
    onUpdateGymClient(pac.gym_clienteId,{
      nivel:fase,
      semaforo:semaforoNuevo,
      restricciones:restricciones.join(' · '),
      restricciones_flags:{
        impacto:fase==='restaura'||eva>5,
        overhead:(['hombro','esc','cervical'].includes(eval_.region)&&eva>3),
        cargaAxial:(['lumbar','columna'].includes(eval_.region)&&eva>4),
      },
      fechaEval:eval_.fecha,
      screeningCompleto:true,
      notasInternas:`Actualizado desde FisioActiva · ${eval_.fecha} · ${eval_.diagnosticoPT||''}`.slice(0,200),
    });
  };

  const saveEval=()=>{
    if(!currentPac||!currentEval)return;
    const criterios=generarCriteriosPersonalizados(currentEval.objetivo,currentEval.fase,currentEval.eva_reposo,calcROMpct(currentEval.rom,currentEval.region),'clinico');

    // EDICIÓN: antes esto hacía SIEMPRE id:genId('eval'), así que cada guardado
    // creaba una fila nueva y no existía forma de corregir una evaluación mal
    // cargada — quedaba en el historial para siempre. La capa de datos ya hacía
    // upsert por id; el que no lo permitía era este renglón.
    const editando=!!currentEval._editandoId;
    const evalFinal={...currentEval,id:editando?currentEval._editandoId:genId('eval'),criterios_personalizados:criterios};
    delete evalFinal._editandoId;
    const pacOrigenId=currentEval._pacienteOriginalId;
    delete evalFinal._pacienteOriginalId;

    // REASIGNAR PACIENTE: el caso de equivocarse al elegir en el selector.
    // Se mueve la fila cambiando paciente_id; no se duplica ni se pierde nada.
    const moverDeOtroPaciente=editando&&pacOrigenId&&pacOrigenId!==currentPac.id;
    if(moverDeOtroPaciente&&!confirm(
      `Esta evaluación se va a mover a ${currentPac.nombre} ${currentPac.apellido}.\n\n`+
      `Deja de figurar en el historial del paciente anterior. ¿Continuar?`))return;

    dbSaveEvaluacion(currentPac.id, evalFinal)
      .catch(e=>alert('Error guardando evaluación: '+e.message));
    syncConGym(currentPac, evalFinal);
    setView('ver-paciente');
  };

  // Abre una evaluación existente en el mismo formulario, en modo edición.
  const editarEval=(ev,pac)=>{
    setCurrentPac(pac||currentPac);
    setCurrentEval({...ev,_editandoId:ev.id,_pacienteOriginalId:(pac||currentPac)?.id});
    setEvalStep(0);
    setView('nueva-eval');
  };

  const savePaciente=(p)=>{
    dbSavePaciente(p).catch(e=>console.error('Error guardando paciente:',e));
    setShowPacForm(false);
    setEditingPac(null);
    setPacForm(null);
  };

  // ── DASHBOARD ──────────────────────────────────────────────────────────
  const Dashboard=()=>{
    const totalEvals=pacientes.reduce((s,p)=>s+p.evaluaciones.length,0);
    const sinEval=pacientes.filter(p=>p.evaluaciones.length===0).length;
    const enRestora=pacientes.filter(p=>{const l=p.evaluaciones[p.evaluaciones.length-1];return l?.fase==='restaura';}).length;
    return(
      <div style={{padding:'14px'}}>
        <div style={{...fs.cardNV,display:'flex',justifyContent:'space-between',alignItems:'center',padding:'16px 18px',flexWrap:'wrap',gap:10}}>
          <div>
            <div style={{fontSize:17,fontWeight:800,color:WH}}>🏥 FisioActiva — Sistema Clínico</div>
            <div style={{fontSize:11,color:'#93C5FD',marginTop:2}}>Evaluación Funcional · Rehabilitación · Alta Clínica · Método Activa Integra</div>
          </div>
          <div style={{display:'flex',gap:16}}>
            {[['Pacientes',pacientes.length],['Evaluaciones',totalEvals],['En RESTAURA',enRestora]].map(([l,v])=>(
              <div key={l} style={{textAlign:'right'}}><div style={{fontSize:20,fontWeight:800,color:WH}}>{v}</div><div style={{fontSize:9,color:'#93C5FD',textTransform:'uppercase'}}>{l}</div></div>
            ))}
          </div>
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10,marginBottom:14}}>
          {[
            {icon:'➕',label:'Nueva Evaluación',sub:'Elegir paciente y evaluar',action:()=>{if(pacientes.length===0){setEditingPac(emptyPaciente());setShowPacForm(true);}else{setCurrentPac(null);setView('pacientes');}},color:TL},
            {icon:'👥',label:'Pacientes',sub:`${pacientes.length} registrados`,action:()=>setView('pacientes'),color:NV},
            {icon:'📊',label:'KPIs Clínicos',sub:'Progreso y métricas',action:()=>setView('kpis'),color:'#7C3AED'},
            {icon:'📋',label:'Protocolos',sub:'Fases y criterios',action:()=>setView('protocolos'),color:'#0284C7'},
            {icon:'🏥',label:'Altas Clínicas',sub:'Validar criterios',action:()=>setView('altas'),color:GN},
            {icon:'🔄',label:'Re-evaluaciones',sub:`${sinEval} pendientes`,action:()=>setView('reevals'),color:AM},
            // La sesión ya no se registra sola: se entra por el paciente, se abre su
            // tratamiento y se da la sesión que toca. Ese es el recorrido lineal.
            {icon:'📝',label:'Dar una sesión',sub:'Entrá por el paciente y su tratamiento',action:()=>setView('pacientes'),color:'#0F766E'},
            // La base de técnicas: terapia manual, IASTM, estiramientos
            // asistidos y relajación. Hasta el 11/12 vivía en el código y Manu
            // no la podía tocar.
            {icon:'🖐️',label:'Base de técnicas',sub:'Terapia manual, IASTM, estiramientos y relajación',action:()=>setView('base-tecnicas'),color:'#7C3AED'},
            // Los protocolos de rehab por región y tejido. Es el esqueleto que
            // el razonador tiene que desarrollar, y lo que permite delegar: el
            // criterio queda escrito, no en la cabeza de Manu.
            {icon:'📐',label:'Base de protocolos',sub:'Fases, duración y criterios de pase por región y tejido',action:()=>setView('base-protocolos'),color:'#0A3D62'},
          ].map((c,i)=>(
            <div key={i} onClick={c.action} style={{...fs.card,cursor:'pointer',borderTop:`3px solid ${c.color}`,padding:'14px',textAlign:'center',marginBottom:0}}>
              <div style={{fontSize:26,marginBottom:6}}>{c.icon}</div>
              <div style={{fontSize:12,fontWeight:700,color:GDK,marginBottom:2}}>{c.label}</div>
              <div style={{fontSize:10,color:GM}}>{c.sub}</div>
            </div>
          ))}
        </div>
        {/* Panel de integración con app de gym */}
        {gymClients.length>0&&(
          <div style={{...fs.card,borderLeft:`4px solid ${TL}`}}>
            <div style={{fontSize:11,fontWeight:700,marginBottom:8,color:GD}}>🔗 CLIENTES VINCULADOS CON ACTIVA FITNESS CLUB</div>
            <div style={{fontSize:11,color:GD,marginBottom:8}}>Los cambios de fase y semáforo en FisioActiva actualizan automáticamente el perfil del cliente en la app de gym.</div>
            <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
              {gymClients.slice(0,5).map(c=>(
                <span key={c.id} style={{background:BG,border:`1px solid ${GL}`,borderRadius:5,padding:'3px 8px',fontSize:11,color:GD}}>{c.nombre} {c.apellido}</span>
              ))}
              {gymClients.length>5&&<span style={{fontSize:11,color:GM}}>+{gymClients.length-5} más</span>}
            </div>
          </div>
        )}
        {pacientes.length>0&&(
          <div style={fs.card}>
            <div style={{fontSize:12,fontWeight:700,marginBottom:10,color:GD}}>Actividad reciente</div>
            {pacientes.slice(-4).reverse().map(p=>{
              const last=p.evaluaciones[p.evaluaciones.length-1];
              const ei=last?.eva_reposo?calcEVA(last.eva_reposo):null;
              return(
                <div key={p.id} onClick={()=>{setCurrentPac(p);setView('ver-paciente');}} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'8px 10px',borderRadius:7,cursor:'pointer',marginBottom:5,background:BG,border:`1px solid ${GL}`}}>
                  <div><div style={{fontSize:12,fontWeight:700}}>{p.nombre} {p.apellido}</div><div style={{fontSize:10,color:GM}}>{REGIONES_LIST.find(r=>r.k===p.region)?.label} · {p.evaluaciones.length} eval.</div></div>
                  <div style={{display:'flex',gap:6,alignItems:'center'}}>
                    {last?.fase&&<span style={{...fs.tag(FASES_BASE[last.fase]?.color||GM)}}>{FASES_BASE[last.fase]?.badge}</span>}
                    {ei&&<span style={{...fs.tag(ei.color)}}>EVA {last.eva_reposo}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {pacientes.length===0&&(
          <div style={{...fs.card,textAlign:'center',padding:32,borderStyle:'dashed'}}>
            <div style={{fontSize:32,marginBottom:10}}>🏥</div>
            <div style={{fontWeight:700,fontSize:14,marginBottom:6}}>Sin pacientes registrados</div>
            <div style={{fontSize:12,color:GM,marginBottom:16}}>Registrá el primer paciente para comenzar.</div>
            <button onClick={()=>{setEditingPac(emptyPaciente());setShowPacForm(true);}} style={fs.btnTL}>+ Nuevo paciente</button>
          </div>
        )}
      </div>
    );
  };

  // ── PACIENTES ─────────────────────────────────────────────────────────
  const PacientesView=()=>(
    <div style={{padding:'14px'}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12,flexWrap:'wrap',gap:8}}>
        <div><div style={{fontSize:14,fontWeight:700}}>Pacientes</div><div style={{fontSize:11,color:GM}}>{filteredPacs.length} de {pacientes.length}</div></div>
        <button onClick={()=>{setEditingPac(emptyPaciente());setShowPacForm(true);}} style={fs.btnTL}>+ Nuevo paciente</button>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:12}}>
        <input value={searchPac} onChange={e=>setSearchPac(e.target.value)} placeholder="Buscar..." style={fs.inp}/>
        <select value={filterRegion} onChange={e=>setFilterRegion(e.target.value)} style={{...fs.sel,width:'100%'}}>
          <option value=''>Todas las regiones</option>
          {REGIONES_LIST.map(r=><option key={r.k} value={r.k}>{r.label}</option>)}
        </select>
      </div>
      {filteredPacs.map(p=>{
        const last=p.evaluaciones[p.evaluaciones.length-1];
        const ei=last?.eva_reposo?calcEVA(last.eva_reposo):null;
        const rp=last?calcROMpct(last.rom,p.region):null;
        const fase=last?.fase;
        return(
          <div key={p.id} style={{...fs.card,borderLeft:`4px solid ${fase?FASES_BASE[fase].color:TL}`,marginBottom:8,padding:'12px 14px'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:8}}>
              <div style={{flex:1}}>
                <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',marginBottom:4}}>
                  <span style={{fontSize:14,fontWeight:700}}>{p.nombre} {p.apellido}</span>
                  {p.documento&&<span style={{fontSize:10,color:GM}}>CI {p.documento}</span>}
                  {fase&&<span style={{...fs.tag(FASES_BASE[fase]?.color||GM)}}>{FASES_BASE[fase]?.emoji||''} {FASES_BASE[fase]?.badge} {FASES_BASE[fase]?.label}</span>}
                  {ei&&<span style={{...fs.tag(ei.color)}}>EVA {last.eva_reposo}</span>}
                  {rp&&<span style={{...fs.tag(rp>90?GN:rp>70?AM:RJ)}}>ROM {rp}%</span>}
                  {p.gym_clienteId&&<span style={{background:'#EFF6FF',color:'#1D4ED8',fontSize:9,fontWeight:700,padding:'2px 6px',borderRadius:99,border:'1px solid #93C5FD'}}>🔗 GYM</span>}
                </div>
                <div style={{fontSize:10,color:GM,display:'flex',gap:10}}>
                  {p.celular&&<span>📱 {p.celular}</span>}
                  <span>📋 {p.evaluaciones.length} eval.</span>
                  {p.derivadoPor&&<span>Derivado: {p.derivadoPor}</span>}
                </div>
              </div>
              <div style={{display:'flex',gap:6,flexShrink:0,flexWrap:'wrap'}}>
                <button onClick={()=>{setCurrentPac(p);setCurrentEval(emptyEval());setEvalStep(0);setView('nueva-eval');}} style={{...fs.btnTL,fontSize:10,padding:'4px 10px'}}>Evaluar</button>
                <button onClick={()=>{setCurrentPac(p);setView('ver-paciente');}} style={{...fs.btnNV,fontSize:10,padding:'4px 10px'}}>Ver</button>
                <button onClick={()=>{setEditingPac(p);setShowPacForm(true);}} style={{...fs.btnG,fontSize:10,padding:'4px 8px'}}>Editar</button>
              </div>
            </div>
          </div>
        );
      })}
      {filteredPacs.length===0&&<div style={{...fs.card,textAlign:'center',padding:24,color:GM}}>Sin resultados.</div>}
    </div>
  );

  // ── VER PACIENTE ──────────────────────────────────────────────────────
  // ── VER PACIENTE · EL HISTORIAL DE TRATAMIENTOS ───────────────────────
  // LO QUE HABÍA ACÁ Y POR QUÉ SE FUE (10/12/2026)
  // Esta pantalla mostraba, una debajo de la otra: un comparador de dos
  // evaluaciones, el análisis de IA, cuatro indicadores (dos de ellos —
  // Y-Balance y FMS — pruebas de rendimiento del gimnasio, no clínicas), un
  // panel de "criterios para avanzar" que todavía hablaba en fases
  // COMERCIALES (N0 · RESTAURA) y se autoevaluaba con dos reglas escritas a
  // mano, y una línea de tiempo que mezclaba todas las evaluaciones con todas
  // las sesiones de cualquier tratamiento. Para dar una sesión había que
  // saltar a otra pestaña y elegir al paciente de nuevo.
  //
  // Manu pidió orden lineal. Ahora acá hay una sola cosa: la lista de
  // tratamientos de este paciente, el activo arriba. Todo lo demás vive
  // DENTRO del tratamiento, donde tiene contexto.
  //
  // El comparador de evaluaciones no se borró: quedó abajo, plegado, porque
  // sirve para mostrarle el antes y el después al paciente.
  const VerPaciente=()=>{
    const [ckA,setCkA]=useState('');
    const [ckB,setCkB]=useState('');
    const [verComparador,setVerComparador]=useState(false);
    if(!currentPac)return null;
    const evals=currentPac.evaluaciones||[];
    const last=evals[evals.length-1];

    // ── Checkpoint comparativo: dos evaluaciones, antes y después ────────
    const exportCheckpoint=(idA,idB)=>{
      let inicial=evals.find(e=>e.id===idA);
      let final=evals.find(e=>e.id===idB);
      if(inicial&&final&&inicial.fecha>final.fecha){[inicial,final]=[final,inicial];}
      if(!inicial||!final||inicial.id===final.id){alert('Se necesitan al menos 2 evaluaciones (inicial y una posterior) para generar el checkpoint comparativo.');return;}
      const rpI=calcROMpct(inicial.rom,currentPac.region);
      const rpF=calcROMpct(final.rom,currentPac.region);
      const normsRom=ROM_NORMS[currentPac.region]||ROM_NORMS.lumbar;
      const movsComparables=normsRom.filter(n=>romGrados(inicial.rom,n.mov)!=null||romGrados(final.rom,n.mov)!=null);
      const testsRegion=TESTS_ESP[currentPac.region]||[];
      const testsComparables=testsRegion.filter(t=>{
        const kI=t.n+'_Derecho',kI2=t.n+'_Izquierdo';
        return inicial.testsEsp?.[kI]||inicial.testsEsp?.[kI2]||final.testsEsp?.[kI]||final.testsEsp?.[kI2];
      });
      const dinI=inicial.dinamometria||{},dinF=final.dinamometria||{};
      const deficitDin=(d,i)=>{const dd=parseFloat(d),ii=parseFloat(i);if(isNaN(dd)||isNaN(ii)||Math.max(dd,ii)===0)return null;return Math.round(Math.abs(dd-ii)/Math.max(dd,ii)*100);};
      const defI=deficitDin(dinI.d,dinI.i), defF=deficitDin(dinF.d,dinF.i);
      const filaComp=(label,vi,vf,mejor)=>{
        const mejora=mejor==='menor'?(parseFloat(vf)<parseFloat(vi)):(parseFloat(vf)>parseFloat(vi));
        const color=(vi==null||vf==null||isNaN(parseFloat(vi))||isNaN(parseFloat(vf)))?'#999':(mejora?'#16A34A':'#DC2626');
        return `<div class="fila"><span class="fila-label">${label}</span><span class="fila-val">${vi??'—'} → <strong style="color:${color}">${vf??'—'}</strong></span></div>`;
      };
      const html=`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Checkpoint — ${currentPac.nombre}</title><style>${getPrintCSS(NV,TL)}</style></head>
      <body>
      <div class="hdr"><div><div style="font-size:18px;font-weight:900;color:${NV}">FisioActiva Colonia</div><div style="font-size:10px;color:#666;letter-spacing:3px">CHECKPOINT DE EVOLUCIÓN</div></div><div style="text-align:right"><div style="font-size:14px;font-weight:700">${currentPac.nombre} ${currentPac.apellido}</div><div style="font-size:11px;color:#666">${REGIONES_LIST.find(r=>r.k===currentPac.region)?.label} · ${inicial.fecha} → ${final.fecha}</div></div></div>

      <div class="title-alta" style="background:#EFF6FF;border-color:#93C5FD">
        <div style="font-size:12px;color:#666">${FASES_BASE[inicial.fase]?.badge||'—'} ${FASES_BASE[inicial.fase]?.label||''} → <strong style="color:${NV}">${FASES_BASE[final.fase]?.badge||'—'} ${FASES_BASE[final.fase]?.label||''}</strong></div>
        ${final.objetivo?`<div style="font-size:12px;color:#1D4ED8;margin-top:6px;font-style:italic">🎯 Objetivo: "${final.objetivo}"</div>`:''}
      </div>

      <div class="sec"><div class="sec-title">Dolor y funcionalidad general</div><div class="sec-body filas">
        ${filaComp('EVA en reposo',inicial.eva_reposo,final.eva_reposo,'menor')}
        ${filaComp('ROM promedio de la región',rpI!=null?rpI+'%':null,rpF!=null?rpF+'%':null,'mayor')}
      </div></div>

      ${movsComparables.length>0?`<div class="sec"><div class="sec-title">ROM Goniometría — comparativo por movimiento</div><div class="sec-body filas">${movsComparables.map(n=>{
        const vi=romGrados(inicial.rom,n.mov),vf=romGrados(final.rom,n.mov);
        return filaComp(n.mov,vi!=null?vi+'°':null,vf!=null?vf+'°':null,'mayor');
      }).join('')}</div></div>`:''}

      ${(dinI.d||dinF.d)?`<div class="sec"><div class="sec-title">Fuerza — Dinamometría y asimetría</div><div class="sec-body filas">
        ${filaComp('Mano dominante (kg)',dinI.d,dinF.d,'mayor')}
        ${filaComp('Mano no dominante (kg)',dinI.i,dinF.i,'mayor')}
        ${filaComp('Déficit de asimetría',defI!=null?defI+'%':null,defF!=null?defF+'%':null,'menor')}
      </div></div>`:''}

      ${testsComparables.length>0?`<div class="sec"><div class="sec-title">Tests específicos — desbalances y asimetrías</div><div class="sec-body filas">${testsComparables.map(t=>{
        const label=(lado)=>{
          const vi=inicial.testsEsp?.[t.n+'_'+lado]||'—', vf=final.testsEsp?.[t.n+'_'+lado]||'—';
          const mejora=vi==='positivo'&&(vf==='negativo'||vf==='dudoso');
          const empeora=vi!=='positivo'&&vf==='positivo';
          const color=mejora?'#16A34A':empeora?'#DC2626':'#666';
          return `<div class="fila"><span class="fila-label">${t.n} (${lado})</span><span class="fila-val" style="color:${color}">${vi} → ${vf}</span></div>`;
        };
        return[label('Derecho'),label('Izquierdo')].join('');
      }).join('')}</div></div>`:''}

      <div class="sig"><div class="sig-line">Firma del Fisioterapeuta<br/>${final.evaluador||'_______________'}</div><div class="sig-line">Firma del Paciente<br/>${currentPac.nombre} ${currentPac.apellido}</div></div>
      <div class="footer">FisioActiva Colonia · Método Activa Integra · Checkpoint generado ${new Date().toLocaleDateString('es-ES')}</div>
      <script>window.onload=()=>{window.print()}<\/script></body></html>`;
      const w=window.open('','_blank');w.document.write(html);w.document.close();
    };

    return(
      <div style={{padding:'14px'}}>
        <button onClick={()=>setView('pacientes')} style={{...fs.btnG,marginBottom:12,fontSize:11}}>← Volver</button>
        <div style={{...fs.cardNV,padding:'16px 18px',marginBottom:12}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',flexWrap:'wrap',gap:8}}>
            <div>
              <div style={{fontSize:17,fontWeight:800,color:WH}}>{currentPac.nombre} {currentPac.apellido}</div>
              <div style={{fontSize:11,color:'#93C5FD',marginTop:2}}>
                {currentPac.documento&&`CI ${currentPac.documento} · `}
                {currentPac.celular&&`📱 ${currentPac.celular} · `}
                {REGIONES_LIST.find(r=>r.k===currentPac.region)?.label}
                {currentPac.gym_clienteId&&' · 🔗 Vinculado al gym'}
              </div>
              {last?.objetivo&&<div style={{fontSize:11,color:'#BAE6FD',marginTop:4}}>🎯 Objetivo: "{last.objetivo}"</div>}
            </div>
            <div style={{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center'}}>
              <button onClick={()=>{setAltaPacId(currentPac.id);setView('altas');}} style={{...fs.btnG,fontSize:10,padding:'5px 10px',color:'#BAE6FD',borderColor:'#93C5FD'}}>🏁 Estado de alta</button>
              <button onClick={()=>{setCurrentEval(emptyEval());setEvalStep(0);setView('nueva-eval');}} style={fs.btnTL}>+ Nueva evaluación</button>
            </div>
          </div>
        </div>

        {/* LA LISTA DE TRATAMIENTOS. Es lo primero y lo único que importa acá:
            de qué se trató este paciente, en qué orden, y cuál está abierto. */}
        <Limite nombre="Historial de tratamientos"
          quePasa="Los tratamientos siguen guardados: podés abrir el plan desde la pestaña del plan clínico.">
          <HistorialTratamientos
            paciente={currentPac}
            planes={planesClinicos}
            sesiones={sesionesPacActual||[]}
            onAbrir={(t)=>{setTratAbierto(t);setView('tratamiento');}}
            onNuevaEvaluacion={()=>{setCurrentEval(emptyEval());setEvalStep(0);setView('nueva-eval');}} />
        </Limite>

        {/* EL ANÁLISIS DE LA ÚLTIMA EVALUACIÓN. Está acá, y no dentro del
            tratamiento, porque es la puerta por la que NACE un tratamiento:
            lee la evaluación, propone el plan, y al aplicarlo se crea.
            Una vez creado, el análisis guardado se ve en el paso 2 del
            tratamiento. */}
        {last&&(
          <div style={{marginTop:14}}>
            <Limite nombre="Análisis y propuesta de plan"
              quePasa="La evaluación sigue guardada: podés volver a intentarlo.">
            <AIRazonadorEvaluacion
              evaluacion={last} paciente={currentPac}
              resumenDeterminista={resumenClinicoMultiRegion(currentPac,last)}
              reglas={reglas}
              historial={evals.slice(0,-1)}
              onPlanCreado={async(plan)=>{ await savePlanClinico(plan); }} />
            </Limite>
          </div>
        )}

        {/* El comparador, plegado. Sirve para mostrarle al paciente el antes y
            el después; no para tomar decisiones clínicas. */}
        {evals.length>=2&&(
          <div style={{marginTop:14}}>
            {!verComparador
              ?<button onClick={()=>setVerComparador(true)} style={{...fs.btnG,fontSize:11,width:'100%',padding:'9px'}}>
                 📊 Comparar dos evaluaciones (antes y después, para el paciente)
               </button>
              :(()=>{
                const idA=ckA||evals[0]?.id;
                const idB=ckB||evals[evals.length-1]?.id;
                const etiqueta=(ev)=>`${ev.fecha} · ${ev.tipo==='inicial'?'Inicial':ev.tipo==='alta'?'Alta':'Reeval.'}`;
                return(
                  <div style={{...fs.card,background:'#EFF6FF',border:'1px solid #93C5FD'}}>
                    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6}}>
                      <div style={{fontSize:11,fontWeight:700,color:'#1D4ED8'}}>📊 Antes y después — elegí dos evaluaciones</div>
                      <button onClick={()=>setVerComparador(false)} style={{...fs.btnG,fontSize:10,padding:'2px 8px'}}>Cerrar</button>
                    </div>
                    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:8}}>
                      <div><span style={{...fs.lbl,fontSize:9}}>Evaluación A</span><select value={idA} onChange={e=>setCkA(e.target.value)} style={{...fs.sel,width:'100%'}}>{evals.map(ev=><option key={ev.id} value={ev.id}>{etiqueta(ev)}</option>)}</select></div>
                      <div><span style={{...fs.lbl,fontSize:9}}>Evaluación B</span><select value={idB} onChange={e=>setCkB(e.target.value)} style={{...fs.sel,width:'100%'}}>{evals.map(ev=><option key={ev.id} value={ev.id}>{etiqueta(ev)}</option>)}</select></div>
                    </div>
                    <button onClick={()=>exportCheckpoint(idA,idB)} disabled={idA===idB} style={{...fs.btnNV,width:'100%',padding:'8px',opacity:idA===idB?.4:1,cursor:idA===idB?'not-allowed':'pointer'}}>{idA===idB?'Elegí dos evaluaciones distintas':'📄 Generar PDF comparativo'}</button>
                  </div>
                );
              })()}
          </div>
        )}
      </div>
    );
  };
  // ── WIZARD DE EVALUACIÓN ──────────────────────────────────────────────
  const NuevaEval=()=>{
    // Este hook va ANTES del return temprano, no donde se usa: un hook dentro
    // de una rama se ejecuta unas veces sí y otras no, y React pierde la
    // cuenta. Lo atajó eslint — es la misma familia del error que dejó la app
    // en blanco el 27/11.
    // Sirve para pedir una medición que no corresponde a la región, cuando el
    // clínico tiene un motivo que la pantalla no puede saber.
    const [pedirDina,setPedirDina]=useState(false);
    if(!currentEval)return null;
    const ev=currentEval;
    const set=(k,v)=>setCurrentEval(p=>({...p,[k]:v}));
    // Los setters escriben ANIDADO por región para que dos regiones con el
    // mismo nombre de movimiento no se pisen.
    const setROMR=(region,mov,field,val)=>setCurrentEval(p=>{
      const base=(p.rom&&p.rom[region]&&typeof p.rom[region]==='object'&&!('grados' in p.rom[region]))?p.rom[region]:{};
      const prev=(typeof base[mov]==='object'&&base[mov])||(base[mov]!=null?{grados:base[mov]}:{});
      return {...p,rom:{...(p.rom||{}),[region]:{...base,[mov]:{...prev,[field]:val}}}};
    });
    const setROM=(mov,val)=>setROMR(ev.region,mov,'grados',val);
    const setROMField=(mov,field,val)=>setROMR(ev.region,mov,field,val);
    // Tests especiales anidados por región (mismo motivo: nombres repetidos)
    const setTestEspR=(region,nombre,res)=>setCurrentEval(p=>({...p,testsEsp:{...(p.testsEsp||{}),[region+'::'+nombre]:res}}));
    const getTestEspR=(region,nombre)=>ev.testsEsp?.[region+'::'+nombre] ?? ev.testsEsp?.[nombre];
    const setFuerza=(k,v)=>setCurrentEval(p=>({...p,fuerza:{...p.fuerza,[k]:v}}));
    // FUERZA POR REGIÓN (08/12). Los nombres de grupo se repiten entre
    // regiones: "Glúteo medio" está en lumbar, columna, cadera y general. Con
    // una sola clave plana, evaluar lumbar y cadera en la misma planilla hacía
    // que una pisara a la otra sin avisar — el mismo problema que tenía el
    // tejido antes de separarlo por región.
    // Se lee con respaldo a la clave vieja para que las 17 evaluaciones ya
    // cargadas sigan mostrando lo suyo.
    const setFuerzaR=(region,grupo,lado,v)=>setFuerza(region+'::'+grupo+'_'+lado,v);
    const getFuerzaR=(region,grupo,lado)=>
      ev.fuerza?.[region+'::'+grupo+'_'+lado] ?? ev.fuerza?.[grupo+'_'+lado] ?? '';
    const setFMS=(id,v)=>setCurrentEval(p=>({...p,fms:{...p.fms,[id]:v}}));
    const setTestEsp=(nombre,res)=>setCurrentEval(p=>({...p,testsEsp:{...p.testsEsp,[nombre]:res}}));
    const setPostural=(vista,campo,val)=>setCurrentEval(p=>({...p,postural:{...p.postural,[vista]:{...p.postural[vista],[campo]:val}}}));
    const setDN4=(k,v)=>setCurrentEval(p=>({...p,dn4:{...p.dn4,[k]:v}}));
    // Regiones activas de esta evaluación. Si es una evaluación vieja sin
    // `regiones`, se usa la principal para no romper nada.
    const regionesEv=(ev.regiones&&ev.regiones.length)?ev.regiones:[ev.region||'lumbar'];
    const tejidoDe=(rk)=>(ev.tejidos?.[rk] ?? (rk===ev.region?ev.tejidoSospechado:'')) || '';
    const setTejidoRegion=(rk,v)=>setCurrentEval(p=>({...p,tejidos:{...(p.tejidos||{}),[rk]:v},...(rk===p.region?{tejidoSospechado:v}:{})}));
    // Hace cuánto empezó, POR REGIÓN. Sin esto no hay fase de tejido y no
    // se propone estrategia: es el dato que no existía en ninguna de las
    // 17 evaluaciones cargadas.
    const setRangoRegion=(rk,v)=>setCurrentEval(p=>({...p,rangosLesion:{...(p.rangosLesion||{}),[rk]:v}}));
    const toggleRegion=(rk)=>setCurrentEval(p=>{
      const act=(p.regiones&&p.regiones.length)?p.regiones:[p.region||'lumbar'];
      const nuevas=act.includes(rk)?act.filter(x=>x!==rk):[...act,rk];
      if(nuevas.length===0)return p;                       // siempre al menos una
      if(nuevas.length>4){alert('Cuatro regiones es el máximo por planilla. Más que eso conviene una segunda evaluación.');return p;}
      return {...p,regiones:nuevas,region:nuevas.includes(p.region)?p.region:nuevas[0]};
    });
    // `romKeys` y `testsKeys` vivían acá atados a la región principal y no los
    // usaba nadie: el ROM y los tests ya se dibujan por región. Se borran.
    // La fuerza sí estaba atada, y se arregla abajo.
    const dn4Score=calcDN4(ev.dn4);
    const romPct=calcROMpctMulti(ev.rom,regionesEv);

    const renderStep=()=>{
      switch(evalStep){
        case 0: return(
          <div style={{display:'flex',flexDirection:'column',gap:10}}>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
              <div><span style={fs.lbl}>Tipo</span><select value={ev.tipo} onChange={e=>set('tipo',e.target.value)} style={{...fs.sel,width:'100%'}}><option value='inicial'>Evaluación Inicial</option><option value='reeval'>Re-evaluación</option><option value='alta'>Evaluación de Alta</option></select></div>
              <div style={{gridColumn:'1/-1'}}>
                <span style={fs.lbl}>Región principal</span>
                <div style={{display:'grid',gridTemplateColumns:'repeat(5,1fr)',gap:5,marginTop:4}}>
                  {REGIONES_LIST.map(r=>(
                    <div key={r.k} onClick={()=>toggleRegion(r.k)} style={{cursor:'pointer',padding:'7px 4px',borderRadius:7,border:`2px solid ${regionesEv.includes(r.k)?r.color:GL}`,background:regionesEv.includes(r.k)?`${r.color}18`:WH,textAlign:'center',transition:'all .15s'}}>
                      <div style={{fontSize:18}}>{r.emoji}</div>
                      <div style={{fontSize:9,fontWeight:regionesEv.includes(r.k)?700:400,color:regionesEv.includes(r.k)?r.color:GD,marginTop:1,lineHeight:1.2}}>{r.label}{regionesEv.includes(r.k)?' ✓':''}</div>
                      <div style={{fontSize:8,color:GM}}>{r.desc}</div>
                    </div>
                  ))}
                </div>
              </div>
              {/* TEJIDO POR REGIÓN. Antes había un solo `tejidoSospechado`
                  para toda la evaluación: con dos regiones, la hipótesis de
                  una se aplicaba a la otra y filtraba mal los tests. */}
              <div style={{gridColumn:'1/-1'}}>
                <span style={fs.lbl}>Tejido / hipótesis por región — acota los tests de cada una</span>
                {regionesEv.map(rk=>{
                  const tjs=getTejidosPorRegion(rk);
                  const rl=REGIONES_LIST.find(x=>x.k===rk);
                  const act=tejidoDe(rk);
                  return(
                    <div key={rk} style={{border:`1px solid ${GL}`,borderLeft:`3px solid ${rl?.color||NV}`,borderRadius:7,padding:'8px 10px',marginTop:6}}>
                      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,marginBottom:5}}>
                        <span style={{fontSize:11,fontWeight:800}}>{rl?.emoji} {rl?.label||rk}</span>
                        <label style={{fontSize:9,color:GD,display:'flex',gap:4,alignItems:'center',cursor:'pointer'}}>
                          <input type="radio" name="regprin" checked={ev.region===rk} onChange={()=>set('region',rk)}/>
                          región principal
                        </label>
                      </div>
                      {tjs.length>0?(
                        <div style={{display:'flex',flexWrap:'wrap',gap:5}}>
                          <div onClick={()=>setTejidoRegion(rk,'')} style={{cursor:'pointer',padding:'5px 9px',borderRadius:99,border:`1px solid ${!act?NV:GL}`,background:!act?`${NV}15`:WH,fontSize:10,fontWeight:!act?700:400,color:!act?NV:GD}}>Screening amplio</div>
                          {tjs.map(tj=>(
                            <div key={tj} onClick={()=>setTejidoRegion(rk,tj)} style={{cursor:'pointer',padding:'5px 9px',borderRadius:99,border:`1px solid ${act===tj?TL:GL}`,background:act===tj?`${TL}15`:WH,fontSize:10,fontWeight:act===tj?700:400,color:act===tj?TL:GD}}>{tj}</div>
                          ))}
                        </div>
                      ):<div style={{fontSize:10,color:GM}}>Sin tejidos tipificados para esta región.</div>}

                      {/* ESCRIBIRLO A MANO (10/12/2026)
                          Manu: "no estoy pudiendo añadir el tipo de tejido".
                          Los botones de arriba NO son una lista pensada: salen
                          de lo que indican los tests de esa región. Si el caso
                          no cae en ninguno —"tendón/músculo y fascia", por
                          ejemplo— no había dónde escribirlo, y sin tejido la
                          IA no arrancaba. Una lista cerrada en clínica está
                          mal: la hipótesis es del que atiende. */}
                      <input
                        value={act} onChange={e=>setTejidoRegion(rk,e.target.value)}
                        placeholder="…o escribilo con tus palabras"
                        style={{...fs.inp,marginTop:5,fontSize:10.5}}/>

                      {/* HACE CUÁNTO EMPEZÓ, POR REGIÓN — decisión de Manu del
                          08/12: por rangos, porque es lo que un paciente
                          contesta sin inventar, y "no sé" vale. */}
                      <div style={{marginTop:8}}>
                        <span style={{...fs.lbl,fontSize:9}}>¿Hace cuánto empezó en esta región?</span>
                        <div style={{display:'flex',flexWrap:'wrap',gap:5,marginTop:3}}>
                          {RANGOS_LESION.map(rg=>{
                            const sel=(ev.rangosLesion||{})[rk]===rg.k;
                            return(
                              <div key={rg.k} onClick={()=>setRangoRegion(rk,rg.k)}
                                style={{cursor:'pointer',padding:'5px 9px',borderRadius:99,
                                  border:`1px solid ${sel?NV:GL}`,background:sel?`${NV}15`:WH,
                                  fontSize:10,fontWeight:sel?700:400,color:sel?NV:GD}}>{rg.label}</div>
                            );
                          })}
                        </div>
                      </div>

                      {/* LO QUE SE DERIVA. El tejido PROPONE la estrategia; no
                          la impone. Y lo que falta se dice, no se completa. */}
                      {(()=>{
                        const R=resolverRegion(ev,rk);
                        if(R.aviso&&!R.estrategia)return(
                          <div style={{marginTop:8,background:'#FFFBEB',border:'1px solid #FCD34D',borderRadius:6,padding:'6px 9px',fontSize:9.5,color:'#92400E',lineHeight:1.4}}>{R.aviso}</div>
                        );
                        if(!R.estrategia)return null;
                        return(
                          <div style={{marginTop:8,background:'#F0FDF4',border:'1px solid #86EFAC',borderRadius:6,padding:'6px 9px'}}>
                            <div style={{fontSize:9.5,color:'#15803D',lineHeight:1.5}}>
                              <strong>{R.faseTejidoLabel}</strong> · {R.motivoFase}
                            </div>
                            <div style={{fontSize:10,color:GD,marginTop:3}}>
                              Estrategia propuesta: <strong>{R.estrategiaLabel}</strong>
                            </div>
                            {R.aviso&&<div style={{fontSize:9,color:'#92400E',marginTop:4,lineHeight:1.4}}>{R.aviso}</div>}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
                <div style={{fontSize:9,color:GM,marginTop:6,fontStyle:'italic'}}>
                  Podés evaluar hasta 4 regiones en una misma planilla. La principal es la que
                  se guarda como región de la evaluación y define el semáforo enviado al gimnasio.
                </div>
              </div>
              <div><span style={fs.lbl}>Fecha</span><DateInput value={ev.fecha} onChange={v=>set('fecha',v)} style={fs.inp}/></div>
              <div><span style={fs.lbl}>Evaluador/a</span><input value={ev.evaluador||''} onChange={e=>set('evaluador',e.target.value)} style={fs.inp} placeholder="Nombre del profesional"/></div>
              <div style={{gridColumn:'1/-1'}}>
                <label style={{display:'flex',gap:8,alignItems:'center',cursor:'pointer',fontSize:11,color:GD}}>
                  <input type="checkbox" checked={!!ev.avanzadoManual} onChange={e=>set('avanzadoManual',e.target.checked)}/>
                  Incluir pasos avanzados (FMS, Y-Balance, screening multi-región, antropometría) — se muestran igual si el tipo es "Evaluación de Alta"
                </label>
              </div>
            </div>
            <div style={{...fs.card,background:'#EFF6FF',border:'1px solid #93C5FD',padding:'10px 12px'}}>
              <span style={{...fs.lbl,color:'#1D4ED8'}}>🎯 OBJETIVO DEL PACIENTE — Condiciona los criterios de evolución</span>
              <input value={ev.objetivo||''} onChange={e=>set('objetivo',e.target.value)} placeholder="¿Qué quiere lograr el paciente? (Ej: volver a correr, trabajar sin dolor, levantar a mi hijo...)" style={{...fs.inp,marginTop:4}}/>
              <div style={{fontSize:10,color:'#1D4ED8',marginTop:5}}>Este objetivo se utilizará para personalizar los criterios de evolución entre fases del método.</div>
            </div>
            <div><span style={fs.lbl}>Fase inicial del método</span>
              <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:6,marginTop:4}}>
                {Object.entries(FASES_BASE).map(([k,v])=>(
                  <div key={k} onClick={()=>set('fase',k)} style={{padding:'9px 6px',borderRadius:7,border:`2px solid ${ev.fase===k?v.color:GL}`,background:ev.fase===k?`${v.color}15`:WH,cursor:'pointer',textAlign:'center'}}>
                    <div style={{fontSize:16,marginBottom:2}}>{v.emoji||v.badge}</div>
                    <div style={{fontSize:9,fontWeight:700,color:ev.fase===k?v.color:GD}}>{v.badge}</div>
                    <div style={{fontSize:8,color:ev.fase===k?v.color:GM,marginTop:1}}>{v.label}</div>
                  </div>
                ))}
              </div>
            </div>
            {/* Vincular con cliente de gym */}
            {gymClients.length>0&&(
              <div><span style={fs.lbl}>Vincular con cliente del gym</span>
                <select value={ev.gym_clienteId||''} onChange={e=>set('gym_clienteId',e.target.value)} style={{...fs.sel,width:'100%'}}>
                  <option value=''>Sin vinculación</option>
                  {gymClients.map(c=><option key={c.id} value={c.id}>{c.nombre} {c.apellido}</option>)}
                </select>
                <div style={{fontSize:10,color:GM,marginTop:3}}>Al guardar la evaluación, el semáforo y fase del cliente en el gym se actualizarán automáticamente.</div>
              </div>
            )}
          </div>
        );
        case 1: return(
          <div style={{display:'flex',flexDirection:'column',gap:10}}>
            {ev.tejidoSospechado&&(()=>{
              const testsRelacionados=(TESTS_ESP[ev.region]||[]).filter(t=>t.indica===ev.tejidoSospechado);
              return(
                <div style={{...fs.card,background:'#F0FDF4',border:'1px solid #86EFAC',padding:'10px 12px'}}>
                  <div style={{...fs.lbl,color:'#15803D'}}>🎯 Anamnesis dirigida — hipótesis: {ev.tejidoSospechado}</div>
                  <div style={{fontSize:11,color:GD,marginTop:4,lineHeight:1.6}}>Indagar mecanismo de lesión y patrón de dolor compatible con esta hipótesis. Los tests que la confirman o descartan ({testsRelacionados.map(t=>t.n).join(', ')}) se harán en el paso "Tests Específicos" — anotá acá si el relato del paciente ya es compatible con alguno de esos patrones de dolor.</div>
                </div>
              );
            })()}
            <div><span style={fs.lbl}>Motivo de consulta</span><textarea value={ev.motivo||''} onChange={e=>set('motivo',e.target.value)} rows={2} style={{...fs.inp,resize:'vertical'}}/></div>
            <div><span style={fs.lbl}>Evolución y cronología</span><textarea value={ev.evolucion||''} onChange={e=>set('evolucion',e.target.value)} rows={3} style={{...fs.inp,resize:'vertical'}}/></div>
            <div><span style={fs.lbl}>Antecedentes médicos / quirúrgicos</span><textarea value={ev.antecedentes||''} onChange={e=>set('antecedentes',e.target.value)} rows={2} style={{...fs.inp,resize:'vertical'}}/></div>
            <div><span style={fs.lbl}>Medicación actual</span><input value={ev.medicacion||''} onChange={e=>set('medicacion',e.target.value)} style={fs.inp} placeholder="Fármacos, dosis, tiempo"/></div>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
              <div><span style={fs.lbl}>Ocupación</span><input value={ev.ocupacion||''} onChange={e=>set('ocupacion',e.target.value)} style={fs.inp}/></div>
              <div><span style={fs.lbl}>Deporte / Actividad</span><input value={ev.deporte||''} onChange={e=>set('deporte',e.target.value)} style={fs.inp}/></div>
            </div>
            <div><span style={fs.lbl}>Historial lesional previo</span><textarea value={ev.historialLesional||''} onChange={e=>set('historialLesional',e.target.value)} rows={2} style={{...fs.inp,resize:'vertical'}}/></div>
          </div>
        );
        case 2: return(
          <div>
            <div style={{background:'#FEF2F2',border:'1px solid #FCA5A5',borderRadius:8,padding:'10px 12px',marginBottom:12,fontSize:11}}>🚨 <strong>Red Flags:</strong> Su presencia requiere derivación médica inmediata antes de continuar el tratamiento.</div>
            {RED_FLAGS.map((g,i)=>(
              <div key={i} style={{...fs.card,marginBottom:8}}>
                <div style={{fontSize:12,fontWeight:700,marginBottom:8}}>{g.cat}</div>
                {g.items.map((item,j)=>(
                  <label key={j} style={{display:'flex',gap:8,alignItems:'flex-start',marginBottom:5,cursor:'pointer'}}>
                    <input type="checkbox" checked={!!ev.redFlags[`${i}_${j}`]} onChange={e=>setCurrentEval(p=>({...p,redFlags:{...p.redFlags,[`${i}_${j}`]:e.target.checked}}))} style={{marginTop:2,flexShrink:0}}/>
                    <span style={{fontSize:11,lineHeight:1.5}}>{item}</span>
                  </label>
                ))}
              </div>
            ))}
            {Object.values(ev.redFlags).some(Boolean)&&<div style={{background:'#FEF2F2',border:`2px solid ${RJ}`,borderRadius:8,padding:'12px',fontSize:12,fontWeight:700,color:RJ}}>⚠️ Red flag positiva — Derivar a médico especialista.</div>}
          </div>
        );
        case 3: return(
          <div>
            <div style={{...fs.card,borderLeft:`4px solid ${TL}`}}>
              <div style={{fontSize:13,fontWeight:700,marginBottom:4}}>{ESCALAS_INFO.eva.nombre}</div>
              <div style={{fontSize:11,color:GD,background:BG,borderRadius:6,padding:'8px',marginBottom:10,lineHeight:1.6}}><strong>Objetivo:</strong> {ESCALAS_INFO.eva.objetivo}<br/><strong>Instrucción:</strong> {ESCALAS_INFO.eva.instruccion}<br/><strong>Interpretación:</strong> {ESCALAS_INFO.eva.interpretacion}</div>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>
                {[['eva_reposo','EVA en reposo (0–10)'],['eva_movimiento','EVA en movimiento (0–10)']].map(([k,lbl])=>(
                  <div key={k}>
                    <span style={fs.lbl}>{lbl}</span>
                    <input type="number" min="0" max="10" step="0.5" value={ev[k]||''} onChange={e=>set(k,e.target.value)} style={fs.inp}/>
                    {ev[k]&&(()=>{const i=calcEVA(ev[k]);return<div style={{marginTop:4,...fs.tag(i.color),padding:'2px 8px'}}>{i.label}</div>})()}
                  </div>
                ))}
              </div>
            </div>
            <div style={{...fs.card,borderLeft:`4px solid ${CR}`}}>
              <div style={{fontSize:13,fontWeight:700,marginBottom:4}}>{ESCALAS_INFO.dn4.nombre}</div>
              <div style={{fontSize:11,color:GD,background:BG,padding:'8px',borderRadius:6,marginBottom:10,lineHeight:1.6}}><strong>Objetivo:</strong> {ESCALAS_INFO.dn4.objetivo}<br/><strong>Instrucción:</strong> {ESCALAS_INFO.dn4.instruccion}</div>
              <div style={{fontSize:11,fontWeight:700,marginBottom:6,color:GD}}>Entrevista (paciente describe):</div>
              {[['q1','¿El dolor tiene carácter de quemazón?'],['q2','¿Produce sensación de frío doloroso?'],['q3','¿Se parece a descargas eléctricas?'],['q4','¿Hay hormigueo en la zona dolorosa?']].map(([k,label])=>(
                <label key={k} style={{display:'flex',gap:8,alignItems:'center',marginBottom:5,cursor:'pointer'}}><input type="checkbox" checked={!!ev.dn4[k]} onChange={e=>setDN4(k,e.target.checked)}/><span style={{fontSize:11}}>{label}</span></label>
              ))}
              <div style={{fontSize:11,fontWeight:700,marginTop:10,marginBottom:6,color:GD}}>Exploración (evaluador examina):</div>
              {[['q5','¿Hay hipoestesia al tacto?'],['q6','¿Hay hipoestesia al pinchazo?'],['q7','¿El roce suave produce o aumenta el dolor? (alodinia)']].map(([k,label])=>(
                <label key={k} style={{display:'flex',gap:8,alignItems:'center',marginBottom:5,cursor:'pointer'}}><input type="checkbox" checked={!!ev.dn4[k]} onChange={e=>setDN4(k,e.target.checked)}/><span style={{fontSize:11}}>{label}</span></label>
              ))}
              <div style={{marginTop:8,padding:'8px 10px',borderRadius:6,background:dn4Score>=4?'#FEE2E2':'#DCFCE7',border:`1px solid ${dn4Score>=4?'#FCA5A5':'#86EFAC'}`,display:'flex',gap:10,alignItems:'center'}}>
                <div style={{fontSize:20,fontWeight:800,color:dn4Score>=4?RJ:GN}}>{dn4Score}/7</div>
                <div style={{fontSize:12,fontWeight:700,color:dn4Score>=4?RJ:GN}}>{dn4Score>=4?'Componente neuropático probable':'Dolor nociceptivo'}</div>
              </div>
            </div>
          </div>
        );
        case 4: return(
          // ── LAS ESCALAS, RECONSTRUIDAS (10/12/2026) ──────────────────────
          // LO QUE HABÍA: el ODI estaba bien —10 secciones y porcentaje
          // automático— y las otras tres eran UN campo numérico cada una, con
          // el placeholder "Puntaje calculado". El fisio tenía que conseguir
          // el cuestionario en papel, pasarlo, sumar, aplicar la fórmula a
          // mano y tipear el resultado. Y tobillo y cadera no ofrecían
          // ninguna escala: el LEFS no aparecía en ninguna región.
          //
          // AHORA: las preguntas están, la cuenta es sola, y las versiones
          // son las reducidas donde existen —QuickDASH de 11 ítems en lugar
          // del DASH de 30, KOOS-12 en lugar del KOOS de 42—. El LEFS NO
          // tiene versión reducida validada: son 20 ítems y ya es la corta.
          //
          // Las respuestas se guardan en `ev.cuestionarios`, que va a la
          // columna `data` de la evaluación: no hizo falta tocar la base.
          <div>
            {(() => {
              const escalas = cuestionariosDe(ev.region);
              if (!escalas.length) return (
                <div style={{...fs.card,borderStyle:'dashed',textAlign:'center',padding:24}}>
                  <div style={{fontSize:12,fontWeight:700,color:GD}}>No hay escala validada para esta región</div>
                  <div style={{fontSize:11,color:GM,marginTop:6,lineHeight:1.5}}>
                    Las escalas de este paso son específicas: QuickDASH para miembro
                    superior, KOOS-12 y LEFS para miembro inferior, ODI para lumbar.
                    Para esta región se evalúa con el resto de la evaluación.
                  </div>
                </div>
              );
              // La toma anterior del MISMO paciente, para comparar contra el
              // umbral del instrumento. Es la diferencia entre un número y una
              // decisión: sin esto, "bajó 4 puntos" se lee como mejoría.
              const previas = (currentPac?.evaluaciones||[]).filter(e=>e.id!==ev.id);
              const anterior = previas.length ? previas[previas.length-1] : null;
              return (
                <>
                  <div style={{background:'#EFF6FF',border:'1px solid #93C5FD',borderRadius:8,padding:'10px 12px',marginBottom:12,fontSize:11,lineHeight:1.5}}>
                    {escalas.length === 1 ? 'La escala que corresponde' : `Las ${escalas.length} escalas que corresponden`} a {REGIONES_LIST.find(r=>r.k===ev.region)?.label||ev.region}.
                    El puntaje se calcula solo. Si faltan respuestas no se muestra un puntaje
                    parcial: se dice cuántas faltan.
                  </div>
                  {escalas.map(esc=>(
                    <Limite key={esc.clave} nombre={esc.nombre}
                      quePasa="El resto de la evaluación sigue cargada.">
                      <Cuestionario clave={esc.clave}
                        respuestas={ev.cuestionarios?.[esc.clave]||{}}
                        tomaAnterior={anterior?.cuestionarios?.[esc.clave]||null}
                        onCambio={(idItem,valor)=>set('cuestionarios',{
                          ...(ev.cuestionarios||{}),
                          [esc.clave]:{...(ev.cuestionarios?.[esc.clave]||{}),[idItem]:valor},
                        })} />
                    </Limite>
                  ))}
                </>
              );
            })()}
          </div>
        );
        case 5: return(
          <div>
            {[{vista:'ant',label:'Vista Anterior',campos:[['cabeza','Cabeza'],['hombros','Hombros'],['cintura','Cintura pélvica'],['rodillas','Rodillas'],['pies','Pies']]},{vista:'lat',label:'Vista Lateral',campos:[['cabeza','Cabeza'],['cervical','Cervical'],['dorsal','Dorsal'],['lumbar','Lumbar'],['pelvis','Pelvis'],['rodillas','Rodillas']]},{vista:'post',label:'Vista Posterior',campos:[['cabeza','Cabeza'],['hombros','Hombros'],['escapulas','Escápulas'],['columna','Columna'],['pelvis','Pelvis'],['pies','Pies']]}].map(({vista,label,campos})=>(
              <div key={vista} style={{...fs.card,marginBottom:8}}>
                <div style={{fontSize:12,fontWeight:700,marginBottom:10,color:NV}}>👁️ {label}</div>
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6}}>
                  {campos.map(([campo,lbl])=>(
                    <div key={campo}><span style={fs.lbl}>{lbl}</span>
                      <select value={ev.postural[vista]?.[campo]||''} onChange={e=>setPostural(vista,campo,e.target.value)} style={{...fs.sel,width:'100%'}}>
                        <option value=''>—</option>
                        {({cabeza:['Centrada','Lat. D','Lat. I','Antepulsión'],hombros:['Simétrico','Elevado D','Elevado I'],cintura:['Neutra','Inclinada D','Inclinada I'],rodillas:['Neutro','Valgo bil.','Varo bil.','Hiperextensión'],pies:['Neutro','Pronación','Supinación','Asimétrico'],cervical:['Normal','Hiperlordosis','Rectificación'],dorsal:['Normal','Hipercifosis','Rectificación'],lumbar:['Normal','Hiperlordosis','Rectificación'],pelvis:['Neutra','Anteversión','Retroversión','Inclinación D','Inclinación I'],escapulas:['Simétricas','Alada bilateral','Alada D','Alada I'],columna:['Recta','Escoliosis D','Escoliosis I','En S']}[campo]||['Normal','Alterado']).map(o=><option key={o}>{o}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        );
        case 6: return(
          <div>
            <div style={{background:'#EFF6FF',border:'1px solid #93C5FD',borderRadius:7,padding:'8px 10px',marginBottom:10,fontSize:11}}>📐 Por movimiento: grados (goniómetro o foto), si el rango es funcional o disfuncional, y EVA si el paciente refiere dolor en ese movimiento.</div>
            {regionesEv.map(rk=>{
             const rl=REGIONES_LIST.find(x=>x.k===rk);
             const romKeysR=ROM_NORMS[rk]||ROM_NORMS.lumbar;
             const pctR=calcROMpct(ev.rom,rk);
             return(
             <div key={rk} style={{marginBottom:14}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',background:`${rl?.color||NV}12`,border:`1px solid ${rl?.color||NV}44`,borderRadius:7,padding:'6px 10px',marginBottom:7}}>
                <span style={{fontSize:12,fontWeight:800,color:rl?.color||NV}}>{rl?.emoji} {rl?.label||rk}</span>
                {pctR!=null&&<span style={{fontSize:10,fontWeight:700,color:pctR>90?GN:pctR>70?AM:RJ}}>{pctR}% del rango normal</span>}
              </div>
            {romKeysR.map(n=>{
              const romObj=romObjDe(ev.rom,n.mov,rk);
              const val=romObj.grados??romGrados(ev.rom,n.mov,rk)??'';
              const pct=val&&n.normal>0?Math.round(parseFloat(val)/n.normal*100):null;
              const funcional=romObj.funcional; // undefined = sin marcar, true/false
              const evaMov=romObj.eva??'';
              const col=funcional===false?RJ:(pct?(pct>90?GN:pct>70?AM:RJ):GL);
              return(<div key={n.mov} style={{background:WH,border:`1px solid ${GL}`,borderLeft:`3px solid ${col}`,borderRadius:6,padding:'8px 10px',marginBottom:6}}>
                <div style={{display:'grid',gridTemplateColumns:'1fr 60px 80px',gap:6,alignItems:'center'}}>
                  <div><div style={{fontSize:11,fontWeight:600}}>{n.mov}</div><div style={{fontSize:9,color:GM}}>Normal {n.normal}°{pct?` · ${pct}%`:''}</div></div>
                  <input type="number" min="0" value={val} onChange={e=>setROMR(rk,n.mov,'grados',e.target.value)} placeholder="°" style={{...fs.inp,textAlign:'center'}}/>
                  <PoseROM movimiento={n.mov} region={rk} onMedido={(grados)=>setROMR(rk,n.mov,'grados',String(grados))}/>
                </div>
                <div style={{display:'flex',gap:8,alignItems:'center',marginTop:6,flexWrap:'wrap'}}>
                  <div style={{display:'flex',gap:4}}>
                    {[['Funcional',true,GN],['Disfuncional',false,RJ]].map(([lbl,v,c])=>(
                      <button key={lbl} onClick={()=>setROMR(rk,n.mov,'funcional',v)} style={{fontSize:9,fontWeight:700,padding:'4px 8px',borderRadius:99,border:`1px solid ${funcional===v?c:GL}`,background:funcional===v?c:WH,color:funcional===v?WH:GD,cursor:'pointer'}}>{lbl}</button>
                    ))}
                  </div>
                  <div style={{display:'flex',alignItems:'center',gap:4}}>
                    <span style={{fontSize:9,color:GM,fontWeight:700}}>EVA en el movimiento</span>
                    <input type="number" min="0" max="10" value={evaMov} onChange={e=>setROMR(rk,n.mov,'eva',e.target.value)} placeholder="0-10" style={{...fs.inp,width:50,padding:'3px 6px',fontSize:11}}/>
                    {evaMov!==''&&<span style={{...fs.tag(calcEVA(evaMov)?.color||GM),fontSize:8}}>{calcEVA(evaMov)?.label}</span>}
                  </div>
                </div>
              </div>);
            })}
             </div>);
            })}
            {romPct&&<div style={{marginTop:8,padding:'10px',borderRadius:7,background:romPct>90?'#DCFCE7':romPct>70?'#FEF9C3':'#FEE2E2',border:`1px solid ${romPct>90?'#86EFAC':romPct>70?'#FDE047':'#FCA5A5'}`,display:'flex',gap:12,alignItems:'center'}}>
              <div style={{fontSize:22,fontWeight:800,color:romPct>90?GN:romPct>70?AM:RJ}}>{romPct}%</div>
              <div><div style={{fontSize:12,fontWeight:700,color:romPct>90?GN:romPct>70?AM:RJ}}>ROM promedio {romPct>90?'Normal':romPct>70?'Moderado':'Limitado'}</div><div style={{fontSize:10,color:GD}}>Criterio de alta: {'>'} 90%</div></div>
            </div>}
          </div>
        );
        case 7: return(
          <div>
            <div style={{background:'#EFF6FF',border:'1px solid #93C5FD',borderRadius:7,padding:'8px 10px',marginBottom:10,fontSize:11}}>
              🧪 <strong>Tests específicos</strong> — se muestran los de cada región evaluada, filtrados por el tejido que elegiste para esa región en el paso 1.
            </div>
            {regionesEv.map(rk=>{
             const rl=REGIONES_LIST.find(x=>x.k===rk);
             const tj=tejidoDe(rk);
             const lista=(TESTS_ESP[rk]||[]).filter(t=>!tj||t.indica===tj);
             return(
             <div key={rk} style={{marginBottom:14}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',background:`${rl?.color||NV}12`,border:`1px solid ${rl?.color||NV}44`,borderRadius:7,padding:'6px 10px',marginBottom:7}}>
                <span style={{fontSize:12,fontWeight:800,color:rl?.color||NV}}>{rl?.emoji} {rl?.label||rk}</span>
                <span style={{fontSize:10,color:GD}}>{tj?`tejido: ${tj}`:'screening amplio'} · {lista.length} tests</span>
              </div>
              {lista.length===0&&<div style={{fontSize:11,color:GM,fontStyle:'italic',padding:'6px 2px'}}>Sin tests para esa combinación de región y tejido.</div>}
             {lista.map(t=>{
              const resD=getTestEspR(rk,t.n+'_Derecho')||'';
              const resI=getTestEspR(rk,t.n+'_Izquierdo')||'';
              const anyPos=resD==='positivo'||resI==='positivo';
              const anyDone=resD||resI;
              return(
                <div key={t.n} style={{...fs.card,borderLeft:`4px solid ${anyPos?RJ:anyDone?GN:GL}`,marginBottom:8,padding:'10px 12px'}}>
                  <div style={{display:'flex',gap:10,alignItems:'flex-start'}}>
                    {t.img&&(
                      <div style={{flexShrink:0,width:80,height:70,borderRadius:5,overflow:'hidden',background:BG,border:`1px solid ${GL}`}}>
                        <img src={t.img} alt={t.n} style={{width:80,height:70,objectFit:'cover'}} onError={e=>{e.target.style.display='none';}}/>
                      </div>
                    )}
                    <div style={{flex:1}}>
                      <div style={{fontSize:12,fontWeight:700,marginBottom:3}}>
                        {t.n}
                        {anyPos&&<span style={{marginLeft:8,...fs.tag(RJ)}}>⚠ POSITIVO</span>}
                        {anyDone&&!anyPos&&<span style={{marginLeft:8,...fs.tag(GN)}}>✓ REALIZADO</span>}
                      </div>
                      <div style={{fontSize:10,color:GD,background:BG,borderRadius:5,padding:'6px 8px',marginBottom:6,lineHeight:1.6}}>
                        <strong>🏥 Indica:</strong> {t.indica}<br/>
                        <strong>📍 Posición:</strong> {t.posicion}<br/>
                        <strong>🫀 Estructura:</strong> {t.estructura}
                      </div>
                      <details style={{marginBottom:6}}>
                        <summary style={{fontSize:10,color:TL,cursor:'pointer',fontWeight:700}}>📋 Ver procedimiento detallado</summary>
                        <div style={{background:'#F0FDF4',border:`1px solid #86EFAC`,borderRadius:5,padding:'8px',marginTop:4,fontSize:11,color:GD,lineHeight:1.6}}>
                          <strong>Cómo realizar:</strong> {t.como}<br/>
                          <strong>Test positivo:</strong> {t.positivo}<br/>
                          <span style={{color:GM}}>Sensibilidad: {t.sens} · Especificidad: {t.esp}</span>
                        </div>
                      </details>
                      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6}}>
                        {['Derecho','Izquierdo'].map(lado=>{
                          const val=getTestEspR(rk,t.n+'_'+lado)||'';
                          const bg=val==='positivo'?'#FEE2E2':val==='negativo'?'#DCFCE7':WH;
                          return(
                            <div key={lado}>
                              <span style={{...fs.lbl,marginBottom:2}}>{lado}</span>
                              <select value={val} onChange={e=>setTestEspR(rk,t.n+'_'+lado,e.target.value)} style={{...fs.sel,width:'100%',background:bg,borderColor:val==='positivo'?RJ:val==='negativo'?GN:GL}}>
                                <option value=''>— Sin realizar —</option>
                                <option value='negativo'>✓ Negativo</option>
                                <option value='positivo'>⚠ Positivo</option>
                                <option value='dudoso'>≈ Dudoso</option>
                                <option value='no_aplica'>N/A</option>
                              </select>
                            </div>
                          );
                        })}
                      </div>
                      <input value={(getTestEspR(rk,t.n+'_nota')||'')||''} onChange={e=>setTestEspR(rk,t.n+'_nota',e.target.value)} placeholder="Notas de este test..." style={{...fs.inp,marginTop:5,fontSize:10}} />
                    </div>
                  </div>
                </div>
              );
            })}
             </div>);
            })}
          </div>
        );
        case 8: return(
          <div>
            <div style={{background:'#EFF6FF',border:'1px solid #93C5FD',borderRadius:7,padding:'8px 10px',marginBottom:10,fontSize:11}}>💪 Escala MRC (0–5). Evaluar bilateral. 0=Sin contracción · 3=Contra gravedad · 5=Normal</div>
            {regionesEv.map(rk=>{
              const rlF=REGIONES_LIST.find(x=>x.k===rk);
              const grupos=FUERZA_GRUPOS[rk]||FUERZA_GRUPOS.general;
              return(
              <div key={rk} style={{marginBottom:14}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',background:`${rlF?.color||NV}12`,border:`1px solid ${rlF?.color||NV}44`,borderRadius:7,padding:'6px 10px',marginBottom:7}}>
                <span style={{fontSize:12,fontWeight:800,color:rlF?.color||NV}}>{rlF?.emoji} {rlF?.label||rk}</span>
              </div>
            {grupos.map(grupo=>(
              <div key={grupo} style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:8,alignItems:'center',background:WH,border:`1px solid ${GL}`,borderRadius:6,padding:'7px 10px',marginBottom:5}}>
                <span style={{fontSize:11,fontWeight:600}}>{grupo}</span>
                {['d','i'].map(lado=>(
                  <div key={lado}><span style={{...fs.lbl,marginBottom:1}}>{lado==='d'?'Der':'Izq'}</span>
                    <select value={getFuerzaR(rk,grupo,lado)} onChange={e=>setFuerzaR(rk,grupo,lado,e.target.value)} style={{...fs.sel,width:'100%',fontSize:11}}>
                      <option value=''>—</option>{[0,1,2,3,4,5].map(v=><option key={v} value={v}>{v}/5</option>)}
                    </select>
                  </div>
                ))}
              </div>
            ))}
              </div>);
            })}
            {/* LA DINAMOMETRÍA SOLO DONDE SIRVE (10/12/2026)
                Manu: "¿qué tiene que ver en un caso de cadera? Ocupa tiempo y
                no cambia nada en el caso."
                Se pedía siempre, en las diez regiones. En miembro inferior y
                columna no separa ninguna hipótesis ni puede ser criterio de
                avance: son diez minutos de camilla que no cambian una sola
                decisión.
                Queda la puerta para pedirla igual, pero con su motivo a la
                vista: como tamizaje de fuerza global cambia TODAS las dosis
                del plan, no las de una región. Eso sí vale diez minutos, y es
                una decisión del clínico — no un campo que aparece solo. */}
            {(() => {
              const corresponde = mideParaEstasRegiones('dinamometria', regionesEv);
              const yaCargada = !!(ev.dinamometria?.d || ev.dinamometria?.i);
              if (!corresponde && !yaCargada && !pedirDina) return (
                <div style={{...fs.card, background:'#F8FAFC'}}>
                  <div style={{fontSize:11,fontWeight:700,color:GD,marginBottom:3}}>Dinamometría de agarre — no corresponde acá</div>
                  <div style={{fontSize:10,color:GM,lineHeight:1.5,marginBottom:7}}>
                    {MEDICIONES_POR_REGION.dinamometria.porQueNoSirve} No va a servir como criterio de avance de
                    {' '}{regionesEv.map(r=>etiquetaRegion(r).toLowerCase()).join(' ni de ')}.
                  </div>
                  <div onClick={()=>setPedirDina(true)}
                    style={{cursor:'pointer',display:'inline-block',padding:'5px 10px',borderRadius:6,
                            border:`1px solid ${GL}`,fontSize:10,color:GD}}>
                    Pedirla igual, como tamizaje de fuerza global
                  </div>
                  <div style={{fontSize:9,color:GM,marginTop:5,lineHeight:1.45}}>
                    {MEDICIONES_POR_REGION.dinamometria.siempreSi}
                  </div>
                </div>
              );
              return (
            <div style={fs.card}>
              <div style={{fontSize:12,fontWeight:700,marginBottom:8}}>Dinamometría de agarre
                {!corresponde && <span style={{fontSize:9,fontWeight:400,color:GM}}> · como tamizaje de fuerza global</span>}</div>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
                <div><span style={fs.lbl}>Mano dominante (kg)</span><input type="number" value={ev.dinamometria.d} onChange={e=>setCurrentEval(p=>({...p,dinamometria:{...p.dinamometria,d:e.target.value}}))} style={fs.inp} placeholder="kg"/></div>
                <div><span style={fs.lbl}>Mano no dominante (kg)</span><input type="number" value={ev.dinamometria.i} onChange={e=>setCurrentEval(p=>({...p,dinamometria:{...p.dinamometria,i:e.target.value}}))} style={fs.inp} placeholder="kg"/></div>
              </div>
              {ev.dinamometria.d&&ev.dinamometria.i&&(()=>{const d=Math.abs(parseFloat(ev.dinamometria.d)-parseFloat(ev.dinamometria.i));const p=(d/Math.max(parseFloat(ev.dinamometria.d),parseFloat(ev.dinamometria.i))*100).toFixed(0);return<div style={{marginTop:6,padding:'6px 10px',borderRadius:5,background:BG,fontSize:11}}>Déficit: <strong style={{color:parseFloat(p)>10?RJ:GN}}>{p}%</strong> {parseFloat(p)>10?'— Asimetría significativa':'— Normal'}</div>})()}
            </div>);
            })()}
          </div>
        );
        case 9: return(
          <div>
            {[{titulo:'Single Leg Stance (SLS)',inst:'Apoyo monopodal, ojos abiertos. Normal: > 30 seg. Progresión: ojos cerrados.',campos:[{k:'sls.d',l:'Pierna D (seg)'},{k:'sls.i',l:'Pierna I (seg)'}],obs:'sls.obs',refVal:30},...(mostrarAvanzado?[{titulo:'Y-Balance Test',inst:'Apoyo monopodal. Alcance máximo en 3 direcciones. Asimetría ANT > 4 cm = riesgo lesión.'}]:[])].map((t,ti)=>(
              ti===0?(
                <div key={ti} style={{...fs.card,borderLeft:`4px solid ${TL}`}}>
                  <div style={{fontSize:12,fontWeight:700,marginBottom:4}}>{t.titulo}</div>
                  <div style={{fontSize:11,color:GD,background:BG,padding:'7px',borderRadius:5,marginBottom:8}}>{t.inst}</div>
                  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:6}}>
                    <div><span style={fs.lbl}>Tiempo pierna D (seg)</span><input type="number" value={ev.sls.d} onChange={e=>setCurrentEval(p=>({...p,sls:{...p.sls,d:e.target.value}}))} style={fs.inp}/></div>
                    <div><span style={fs.lbl}>Tiempo pierna I (seg)</span><input type="number" value={ev.sls.i} onChange={e=>setCurrentEval(p=>({...p,sls:{...p.sls,i:e.target.value}}))} style={fs.inp}/></div>
                  </div>
                  <div><span style={fs.lbl}>Observaciones</span><input value={ev.sls.obs} onChange={e=>setCurrentEval(p=>({...p,sls:{...p.sls,obs:e.target.value}}))} style={fs.inp} placeholder="Compensaciones, estrategias..."/></div>
                </div>
              ):(
                <div key={ti} style={{...fs.card,borderLeft:`4px solid ${NV}`}}>
                  <div style={{fontSize:12,fontWeight:700,marginBottom:4}}>{t.titulo}</div>
                  <div style={{fontSize:11,color:GD,background:BG,padding:'7px',borderRadius:5,marginBottom:8}}>{t.inst}</div>
                  <div style={{display:'grid',gridTemplateColumns:'80px 1fr 1fr 1fr',gap:5,marginBottom:4}}>
                    <div/>{['ANT','PM','PL'].map(d=><div key={d} style={{fontSize:9,color:GM,textAlign:'center',fontWeight:700}}>{d}</div>)}
                  </div>
                  {['d','i'].map(lado=>(
                    <div key={lado} style={{display:'grid',gridTemplateColumns:'80px 1fr 1fr 1fr',gap:5,alignItems:'center',marginBottom:5}}>
                      <span style={{fontSize:11,fontWeight:600}}>Pierna {lado==='d'?'D':'I'}</span>
                      {['ant','pm','pl'].map(dir=><input key={dir} type="number" value={ev.ybalance[lado+'_'+dir]||''} onChange={e=>setCurrentEval(p=>({...p,ybalance:{...p.ybalance,[lado+'_'+dir]:e.target.value}}))} placeholder="cm" style={{...fs.inp,textAlign:'center'}}/>)}
                    </div>
                  ))}
                  {(()=>{const diff=calcYBalanceDiff(ev.ybalance);return diff&&<div style={{marginTop:4,padding:'6px 10px',borderRadius:5,background:parseFloat(diff)<4?'#DCFCE7':'#FEE2E2',fontSize:11,fontWeight:700,color:parseFloat(diff)<4?GN:RJ}}>Asimetría: {diff} cm — {parseFloat(diff)<4?'Normal':'Riesgo elevado de lesión'}</div>})()}
                </div>
              )
            ))}
            <div style={{...fs.card,borderLeft:`4px solid ${AM}`}}>
              <div style={{fontSize:12,fontWeight:700,marginBottom:4}}>Bird Dog</div>
              <div style={{fontSize:11,color:GD,background:BG,padding:'7px',borderRadius:5,marginBottom:6}}>Cuadrupedia. Brazo y pierna contralaterales. Columna neutra. Evalúa control rotacional lumbo-pélvico.</div>
              <select value={ev.birddog||''} onChange={e=>set('birddog',e.target.value)} style={{...fs.sel,width:'100%'}}>
                <option value=''>— Seleccionar —</option>
                <option>Óptimo — Sin compensaciones. Columna neutra.</option>
                <option>Leve compensación — Rotación pélvica.</option>
                <option>Compensación marcada.</option>
                <option>No puede realizar.</option>
              </select>
            </div>
            <div style={{...fs.card,borderLeft:`4px solid ${CR}`}}>
              <div style={{fontSize:12,fontWeight:700,marginBottom:4}}>Dead Bug</div>
              <div style={{fontSize:11,color:GD,background:BG,padding:'7px',borderRadius:5,marginBottom:6}}>Supino, caderas 90°. Extensión contralateral brazo-pierna. Espalda baja pegada.</div>
              <select value={ev.deadbug||''} onChange={e=>set('deadbug',e.target.value)} style={{...fs.sel,width:'100%'}}>
                <option value=''>— Seleccionar —</option>
                <option>Óptimo — Mantiene neutro lumbar.</option>
                <option>Pierde neutro lumbar.</option>
                <option>No puede realizar con extensión completa.</option>
              </select>
            </div>
          </div>
        );
        case 10: return(
          <div>
            <div style={{background:'#EFF6FF',border:'1px solid #93C5FD',borderRadius:7,padding:'8px 10px',marginBottom:10,fontSize:11}}>🏃 FMS — Functional Movement Screen · Total máximo 21/21 · Score ≤ 14 = mayor riesgo de lesión · 7 patrones de movimiento</div>
            {FMS_TESTS.map(t=>{
              const score=ev.fms[t.id];
              return(
                <div key={t.id} style={{...fs.card,borderLeft:`3px solid ${score===0?RJ:score>=3?GN:score>=2?AM:GL}`}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:4}}>
                    <div style={{fontSize:12,fontWeight:700}}>{t.nombre}</div>
                    <div style={{display:'flex',gap:4}}>
                      {[0,1,2,3].map(v=>(
                        <button key={v} onClick={()=>setFMS(t.id,v)} style={{width:28,height:28,borderRadius:5,border:`2px solid ${score===v?(v===0?RJ:v>=2?GN:AM):GL}`,background:score===v?(v===0?'#FEE2E2':v>=2?'#DCFCE7':'#FEF9C3'):WH,cursor:'pointer',fontSize:11,fontWeight:700,color:score===v?(v===0?RJ:v>=2?GN:AM):GD}}>{v}</button>
                      ))}
                    </div>
                  </div>
                  <details><summary style={{fontSize:10,color:TL,cursor:'pointer',fontWeight:700}}>Ver instrucción</summary>
                    <div style={{background:BG,borderRadius:5,padding:'8px',marginTop:4,fontSize:11,color:GD,lineHeight:1.6}}>
                      <strong>Cómo:</strong> {t.como}<br/><br/>
                      {t.puntos.map((p,i)=><div key={i} style={{marginBottom:2}}><strong style={{color:p.p===0?RJ:p.p>=2?GN:AM}}>Punt. {p.p}:</strong> {p.d}</div>)}
                      {t.nota&&<div style={{marginTop:4,fontStyle:'italic',color:GM}}>💡 {t.nota}</div>}
                    </div>
                  </details>
                </div>
              );
            })}
            {(()=>{const t=calcFMSTotal(ev.fms);const sc=Object.keys(ev.fms).length;return sc>0&&<div style={{padding:'10px',borderRadius:7,background:t>=14?'#DCFCE7':t>=11?'#FEF9C3':'#FEE2E2',display:'flex',gap:12,alignItems:'center',marginTop:4}}><div style={{fontSize:26,fontWeight:800,color:t>=14?GN:t>=11?AM:RJ}}>{t}</div><div><div style={{fontSize:12,fontWeight:700,color:t>=14?GN:t>=11?AM:RJ}}>{t>=14?'Riesgo bajo':t>=11?'Riesgo moderado':'Riesgo elevado'}</div><div style={{fontSize:10,color:GD}}>FMS Total ({sc}/7) · Umbral alta: ≥14</div></div></div>})()}
          </div>
        );
        case 11: return(
          <div>
            <div style={{background:'#EFF6FF',border:'1px solid #93C5FD',borderRadius:7,padding:'8px 10px',marginBottom:10,fontSize:11}}>
              🎯 <strong>Screening Multi-Región</strong> — Seleccioná las regiones que quieras evaluar. Podés seleccionar más de una.
            </div>
            {/* Selector de regiones — visual con emojis */}
            <div style={{display:'grid',gridTemplateColumns:'repeat(5,1fr)',gap:6,marginBottom:14}}>
              {Object.keys(TESTS_ESP).map(reg=>{
                const info=REGIONES_LIST.find(r=>r.k===reg)||{label:reg,emoji:'📍',color:NV};
                const sel=(ev.regiones_screened||[]).includes(reg);
                return(
                  <div key={reg} onClick={()=>setCurrentEval(p=>({...p,regiones_screened:sel?(p.regiones_screened||[]).filter(r=>r!==reg):[...(p.regiones_screened||[]),reg]}))}
                    style={{cursor:'pointer',padding:'10px 6px',borderRadius:8,border:`2px solid ${sel?info.color:GL}`,background:sel?`${info.color}18`:WH,textAlign:'center',transition:'all .15s',boxShadow:sel?`0 2px 8px ${info.color}30`:'none'}}>
                    <div style={{fontSize:22,marginBottom:3}}>{info.emoji}</div>
                    <div style={{fontSize:10,fontWeight:sel?700:400,color:sel?info.color:GD,lineHeight:1.2}}>{info.label}</div>
                    {sel
                      ?<div style={{fontSize:9,color:TL,marginTop:3,fontWeight:700}}>✓ {(TESTS_ESP[reg]||[]).length} tests</div>
                      :<div style={{fontSize:8,color:GM,marginTop:2}}>{info.desc}</div>
                    }
                  </div>
                );
              })}
            </div>
            {(ev.regiones_screened||[]).length>0&&(
              <div style={{background:'#EFF6FF',border:'1px solid #93C5FD',borderRadius:6,padding:'6px 10px',marginBottom:10,fontSize:10,color:'#1D4ED8'}}>
                <strong>Regiones seleccionadas:</strong> {(ev.regiones_screened||[]).map(r=>REGIONES_LIST.find(x=>x.k===r)?.emoji+' '+REGIONES_LIST.find(x=>x.k===r)?.label).join(' · ')}
              </div>
            )}
            {(ev.regiones_screened||[]).length===0&&(
              <div style={{...fs.card,textAlign:'center',padding:20,borderStyle:'dashed',color:GM,fontSize:12}}>Seleccioná al menos una región para ver la batería de tests correspondiente.</div>
            )}
            {/* Tests por cada región seleccionada */}
            {(ev.regiones_screened||[]).map(reg=>{
              const tests=TESTS_ESP[reg]||[];
              const regionInfo=REGIONES_LIST.find(r=>r.k===reg)||{label:reg};
              return(
                <div key={reg} style={{marginBottom:14}}>
                  <div style={{fontSize:12,fontWeight:800,marginBottom:8,paddingBottom:6,borderBottom:`2px solid ${regionInfo.color||NV}`,display:'flex',alignItems:'center',gap:8}}>
                    <span style={{fontSize:20}}>{regionInfo.emoji}</span>
                    <span style={{color:regionInfo.color||NV}}>{regionInfo.label}</span>
                    <span style={{fontSize:10,color:GM,fontWeight:400}}>— {tests.length} tests disponibles</span>
                  </div>
                  {tests.map(t=>{
                    const resD=ev.testsEsp[t.n+'_Derecho']||'';
                    const resI=ev.testsEsp[t.n+'_Izquierdo']||'';
                    const anyPos=resD==='positivo'||resI==='positivo';
                    const anyDone=resD||resI;
                    return(
                      <div key={t.n} style={{...fs.card,borderLeft:`4px solid ${anyPos?RJ:anyDone?GN:GL}`,marginBottom:8,padding:'10px 12px'}}>
                        <div style={{display:'flex',gap:10,alignItems:'flex-start'}}>
                          {/* Imagen si existe */}
                          {t.img&&(
                            <div style={{flexShrink:0,width:80,height:70,borderRadius:5,overflow:'hidden',background:BG,border:`1px solid ${GL}`}}>
                              <img src={t.img} alt={t.n} style={{width:80,height:70,objectFit:'cover'}} onError={e=>{e.target.style.display='none';e.target.parentNode.style.background='#EFF6FF';}}/>
                            </div>
                          )}
                          <div style={{flex:1}}>
                            <div style={{fontSize:12,fontWeight:700,marginBottom:3}}>
                              {t.n}
                              {anyPos&&<span style={{marginLeft:8,...fs.tag(RJ)}}>⚠ POSITIVO</span>}
                              {anyDone&&!anyPos&&<span style={{marginLeft:8,...fs.tag(GN)}}>✓ REALIZADO</span>}
                            </div>
                            <div style={{fontSize:10,color:GD,background:BG,borderRadius:5,padding:'6px 8px',marginBottom:6,lineHeight:1.6}}>
                              <strong>🏥 Indica:</strong> {t.indica}<br/>
                              <strong>📍 Posición:</strong> {t.posicion}<br/>
                              <strong>🫀 Estructura:</strong> {t.estructura}
                            </div>
                            <details style={{marginBottom:6}}>
                              <summary style={{fontSize:10,color:TL,cursor:'pointer',fontWeight:700}}>📋 Ver procedimiento detallado</summary>
                              <div style={{background:'#F0FDF4',border:`1px solid #86EFAC`,borderRadius:5,padding:'8px',marginTop:4,fontSize:11,color:GD,lineHeight:1.6}}>
                                <strong>Cómo realizar:</strong> {t.como}<br/>
                                <strong>Test positivo:</strong> {t.positivo}<br/>
                                <span style={{color:GM}}>Sensibilidad: {t.sens} · Especificidad: {t.esp}</span>
                              </div>
                            </details>
                            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6}}>
                              {['Derecho','Izquierdo'].map(lado=>{
                                const val=ev.testsEsp[t.n+'_'+lado]||'';
                                const bg=val==='positivo'?'#FEE2E2':val==='negativo'?'#DCFCE7':WH;
                                return(
                                  <div key={lado}>
                                    <span style={{...fs.lbl,marginBottom:2}}>{lado}</span>
                                    <select value={val} onChange={e=>setTestEsp(t.n+'_'+lado,e.target.value)} style={{...fs.sel,width:'100%',background:bg,borderColor:val==='positivo'?RJ:val==='negativo'?GN:GL}}>
                                      <option value=''>— Sin realizar —</option>
                                      <option value='negativo'>✓ Negativo</option>
                                      <option value='positivo'>⚠ Positivo</option>
                                      <option value='dudoso'>≈ Dudoso</option>
                                      <option value='no_aplica'>N/A</option>
                                    </select>
                                  </div>
                                );
                              })}
                            </div>
                            {/* Campo notas por test */}
                            <input value={ev.testsEsp[t.n+'_nota']||''} onChange={e=>setTestEsp(t.n+'_nota',e.target.value)} placeholder="Notas de este test..." style={{...fs.inp,marginTop:5,fontSize:10}} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {/* Resumen de la región */}
                  {tests.some(t=>ev.testsEsp[t.n+'_Derecho']||ev.testsEsp[t.n+'_Izquierdo'])&&(()=>{
                    const positivos=tests.filter(t=>ev.testsEsp[t.n+'_Derecho']==='positivo'||ev.testsEsp[t.n+'_Izquierdo']==='positivo');
                    return(
                      <div style={{background:positivos.length>0?'#FEE2E2':'#DCFCE7',border:`1px solid ${positivos.length>0?'#FCA5A5':'#86EFAC'}`,borderRadius:6,padding:'8px 12px',marginTop:4}}>
                        <div style={{fontSize:11,fontWeight:700,color:positivos.length>0?RJ:GN}}>
                          Resumen {regionInfo.label}: {positivos.length} test/s positivos
                        </div>
                        {positivos.length>0&&<div style={{fontSize:10,color:RJ,marginTop:2}}>{positivos.map(t=>t.n).join(', ')}</div>}
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        );
        case 12: return(
          <div>
            <div style={{background:'#EFF6FF',border:'1px solid #93C5FD',borderRadius:7,padding:'8px 10px',marginBottom:10,fontSize:11}}>
              📸 <strong>Antropometría y Análisis Corporal</strong> — Medidas corporales + adjuntar imágenes de análisis de composición corporal.
            </div>
            {/* Medidas antropométricas */}
            <div style={{...fs.card,marginBottom:10}}>
              <div style={{fontSize:12,fontWeight:700,marginBottom:10}}>Medidas antropométricas</div>
              <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:8,marginBottom:8}}>
                {[['peso','Peso (kg)','kg'],['talla','Talla (cm)','cm'],['imc','IMC (calculado)','kg/m²'],['perCintura','Per. cintura (cm)','cm'],['perCadera','Per. cadera (cm)','cm'],['perBrazo','Per. brazo (cm)','cm']].map(([k,lbl,unit])=>{
                  const val=ev.antrop?.[k]||'';
                  let calculado='';
                  if(k==='imc'&&ev.antrop?.peso&&ev.antrop?.talla){
                    const imc=(parseFloat(ev.antrop.peso)/Math.pow(parseFloat(ev.antrop.talla)/100,2)).toFixed(1);
                    calculado=` (${imc})`;
                  }
                  return(
                    <div key={k}>
                      <span style={fs.lbl}>{lbl}{calculado}</span>
                      <input type="number" value={val} onChange={e=>setCurrentEval(p=>({...p,antrop:{...(p.antrop||{}),[k]:e.target.value}}))} placeholder={unit} style={fs.inp}/>
                    </div>
                  );
                })}
              </div>
              {/* ICC */}
              {ev.antrop?.perCintura&&ev.antrop?.perCadera&&(()=>{
                const icc=(parseFloat(ev.antrop.perCintura)/parseFloat(ev.antrop.perCadera)).toFixed(2);
                const riesgo=icc>0.9?'Riesgo alto':'Normal';
                return<div style={{background:parseFloat(icc)>0.9?'#FEE2E2':'#DCFCE7',borderRadius:5,padding:'6px 10px',fontSize:11,fontWeight:700,color:parseFloat(icc)>0.9?RJ:GN}}>ICC: {icc} — {riesgo} (umbral H: 0.90 / M: 0.85)</div>;
              })()}
              <div style={{marginTop:8}}>
                <span style={fs.lbl}>Pliegues cutáneos / % grasa corporal</span>
                <input value={ev.antrop?.pliegues||''} onChange={e=>setCurrentEval(p=>({...p,antrop:{...(p.antrop||{}),'pliegues':e.target.value}}))} placeholder="Ej: subescapular 12mm, suprailiaco 15mm, % grasa 18%" style={fs.inp}/>
              </div>
              <div style={{marginTop:8}}>
                <span style={fs.lbl}>Observaciones antropométricas</span>
                <textarea value={ev.antrop?.obs||''} onChange={e=>setCurrentEval(p=>({...p,antrop:{...(p.antrop||{}),'obs':e.target.value}}))} rows={2} style={{...fs.inp,resize:'vertical'}} placeholder="Distribución de grasa, asimetrías visibles, contextura..."/>
              </div>
            </div>
            {/* Imágenes de análisis corporal */}
            <div style={fs.card}>
              <div style={{fontSize:12,fontWeight:700,marginBottom:6}}>📸 Imágenes de análisis corporal</div>
              <div style={{fontSize:11,color:GD,background:BG,borderRadius:5,padding:'6px 10px',marginBottom:10}}>
                Adjuntá fotos de análisis de composición corporal, scanner DEXA, InBody, o análisis postural fotográfico. Las imágenes se guardan directamente en el historial del paciente.
              </div>
              {/* Upload de imagen */}
              <div style={{marginBottom:10}}>
                <label style={{display:'block',background:'#EFF6FF',border:'2px dashed #93C5FD',borderRadius:7,padding:'14px',textAlign:'center',cursor:'pointer',fontSize:11,color:'#1D4ED8'}}>
                  <input type="file" accept="image/*" multiple style={{display:'none'}} onChange={e=>{
                    Array.from(e.target.files).forEach(file=>{
                      const reader=new FileReader();
                      reader.onload=ev2=>{
                        const img={id:'img_'+Date.now()+'_'+Math.random().toString(36).slice(2),nombre:file.name,tipo:file.type,data:ev2.target.result,fecha:new Date().toISOString().split('T')[0],desc:''};
                        setCurrentEval(p=>({...p,imagenes_antrop:[...(p.imagenes_antrop||[]),img]}));
                      };
                      reader.readAsDataURL(file);
                    });
                    e.target.value='';
                  }}/>
                  📷 Tocá para seleccionar imágenes (JPG, PNG) — podés seleccionar varias a la vez
                </label>
              </div>
              {/* Galería de imágenes cargadas */}
              {(ev.imagenes_antrop||[]).length===0&&(
                <div style={{textAlign:'center',padding:16,color:GM,fontSize:11}}>Sin imágenes adjuntadas.</div>
              )}
              <div style={{display:'grid',gridTemplateColumns:'repeat(2,1fr)',gap:8}}>
                {(ev.imagenes_antrop||[]).map((img,i)=>(
                  <div key={img.id} style={{background:BG,borderRadius:7,overflow:'hidden',border:`1px solid ${GL}`}}>
                    <img src={img.data} alt={img.nombre} style={{width:'100%',height:140,objectFit:'cover',display:'block'}}/>
                    <div style={{padding:'6px 8px'}}>
                      <input value={img.desc||''} onChange={e=>setCurrentEval(p=>({...p,imagenes_antrop:(p.imagenes_antrop||[]).map((x,j)=>j===i?{...x,desc:e.target.value}:x)}))} placeholder="Descripción (ej: Vista anterior, InBody 12/03)" style={{...fs.inp,fontSize:10,marginBottom:4}}/>
                      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                        <span style={{fontSize:9,color:GM}}>{img.fecha}</span>
                        <button onClick={()=>setCurrentEval(p=>({...p,imagenes_antrop:(p.imagenes_antrop||[]).filter((_,j)=>j!==i)}))} style={{background:'none',border:'none',color:RJ,cursor:'pointer',fontSize:11}}>🗑</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
        case 13: return(
          <div>
            {/* Resumen de KPIs */}
            {(()=>{
              const ei=ev.eva_reposo?calcEVA(ev.eva_reposo):null;
              const rp=calcROMpct(ev.rom,ev.region);
              const yb=calcYBalanceDiff(ev.ybalance);
              const fmsT=calcFMSTotal(ev.fms);
              const dn4Sc=calcDN4(ev.dn4);
              return(
                <div style={{...fs.card,marginBottom:12}}>
                  <div style={{fontSize:12,fontWeight:700,marginBottom:10}}>Resumen de la evaluación</div>
                  <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:6}}>
                    {[{l:'EVA Reposo',v:ev.eva_reposo||'—',c:ei?.color||GM,s:ei?.label||''},{l:'ROM %',v:rp?rp+'%':'—',c:rp?(rp>90?GN:rp>70?AM:RJ):GM},{l:'DN4',v:dn4Sc+'/7',c:dn4Sc>=4?RJ:GN,s:dn4Sc>=4?'Neuropático':'Nociceptivo'},{l:'Y-Balance Δ',v:yb?yb+' cm':'—',c:yb?(parseFloat(yb)<4?GN:RJ):GM},{l:'FMS Total',v:fmsT||'—',c:fmsT?(fmsT>=14?GN:fmsT>=11?AM:RJ):GM}].map((k,i)=>(
                      <div key={i} style={{background:BG,borderRadius:6,padding:'8px',textAlign:'center',border:`2px solid ${k.c}20`}}>
                        <div style={{fontSize:9,color:GM,textTransform:'uppercase',marginBottom:2}}>{k.l}</div>
                        <div style={{fontSize:16,fontWeight:800,color:k.c}}>{k.v}</div>
                        {k.s&&<div style={{fontSize:9,color:k.c}}>{k.s}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
            <div style={fs.card}>
              <div style={{fontSize:12,fontWeight:700,marginBottom:10}}>Diagnóstico y Plan</div>
              <div style={{display:'flex',flexDirection:'column',gap:8}}>
                <div><span style={fs.lbl}>Diagnóstico fisioterapéutico</span><textarea value={ev.diagnosticoPT||''} onChange={e=>set('diagnosticoPT',e.target.value)} rows={2} style={{...fs.inp,resize:'vertical'}}/></div>
                <div><span style={fs.lbl}>Hipótesis de tratamiento</span><textarea value={ev.hipotesis||''} onChange={e=>set('hipotesis',e.target.value)} rows={2} style={{...fs.inp,resize:'vertical'}}/></div>
                <div><span style={fs.lbl}>Objetivos de tratamiento (corto / medio / largo)</span><textarea value={ev.objetivos_tratamiento||''} onChange={e=>set('objetivos_tratamiento',e.target.value)} rows={3} style={{...fs.inp,resize:'vertical'}} placeholder="Objetivo 1 semana / 1 mes / alta clínica..."/></div>
                <div><span style={fs.lbl}>Plan de tratamiento</span><textarea value={ev.plan||''} onChange={e=>set('plan',e.target.value)} rows={3} style={{...fs.inp,resize:'vertical'}}/></div>
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
                  <div><span style={fs.lbl}>Fase del método asignada</span>
                    <select value={ev.fase} onChange={e=>set('fase',e.target.value)} style={{...fs.sel,width:'100%'}}>
                      {Object.entries(FASES_BASE).map(([k,v])=><option key={k} value={k}>{v.badge} — {v.label}</option>)}
                    </select>
                  </div>
                  <div><span style={fs.lbl}>Re-evaluación en</span>
                    <select value={ev.prox_eval||''} onChange={e=>set('prox_eval',e.target.value)} style={{...fs.sel,width:'100%'}}>
                      <option value=''>Seleccionar</option>
                      {['1 semana','2 semanas','1 mes','6 semanas','2 meses','3 meses'].map(v=><option key={v}>{v}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            </div>
            {/* Protocolo clínico de rehab — desacoplado de las fases del Método Activa Integra */}
            {(()=>{
              const protocolo=generarProtocoloRehab(ev.region,ev.tejidoSospechado,ev.objetivo,ev.eva_reposo,calcROMpct(ev.rom,ev.region));
              const faseActualRehab=ev.faseRehab||'proteccion';
              return(
                <div style={{...fs.card,borderLeft:`4px solid ${TL}`}}>
                  <div style={{fontSize:12,fontWeight:700,marginBottom:2}}>🩺 Protocolo de rehab de esta lesión</div>
                  <div style={{fontSize:10,color:GM,marginBottom:8}}>Fases clínicas de la lesión puntual (protección → carga progresiva → retorno funcional) — independientes de la fase del Método Activa Integra de abajo, que es el nivel de negocio del cliente en el gym.</div>
                  <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:6,marginBottom:10}}>
                    {FASES_REHAB.map(f=>(
                      <div key={f.k} onClick={()=>set('faseRehab',f.k)} style={{cursor:'pointer',padding:'8px 6px',borderRadius:7,border:`2px solid ${faseActualRehab===f.k?f.color:GL}`,background:faseActualRehab===f.k?`${f.color}15`:WH,textAlign:'center'}}>
                        <div style={{fontSize:15}}>{f.emoji}</div>
                        <div style={{fontSize:9,fontWeight:700,color:faseActualRehab===f.k?f.color:GD}}>{f.badge} · {f.label}</div>
                      </div>
                    ))}
                  </div>
                  {protocolo.filter(f=>f.k===faseActualRehab).map(f=>(
                    <div key={f.k} style={{background:BG,borderRadius:6,padding:'8px 10px'}}>
                      <div style={{fontSize:10,color:GD,marginBottom:6}}>{f.objetivo_clinico}</div>
                      {f.criterios.map((c,i)=>(
                        <div key={i} style={{display:'flex',gap:6,alignItems:'flex-start',fontSize:11,color:GD,padding:'3px 0'}}>
                          <span style={{color:f.color,fontWeight:700,flexShrink:0}}>→</span>{c}
                        </div>
                      ))}
                    </div>
                  ))}
                  <div style={{fontSize:9,color:GM,marginTop:8}}>Sugerencia de fase de negocio equivalente: <strong>{FASES_BASE[mapearFaseRehabANegocio(faseActualRehab)]?.badge}</strong> — se puede aceptar o cambiar manualmente en "Fase del método asignada" abajo.</div>
                </div>
              );
            })()}
            {/* Criterios personalizados generados a partir del objetivo */}
            {ev.objetivo&&(
              <div style={{...fs.card,borderLeft:`4px solid ${FASES_BASE[ev.fase]?.color||NV}`,background:'#EFF6FF'}}>
                <div style={{fontSize:11,fontWeight:700,color:'#1D4ED8',marginBottom:8}}>🎯 Criterios de evolución personalizados para: "{ev.objetivo}"</div>
                <div style={{fontSize:11,color:GD,marginBottom:8}}>Estos criterios quedarán guardados en la ficha y condicionarán el avance a la siguiente fase.</div>
                {generarCriteriosPersonalizados(ev.objetivo,ev.fase,ev.eva_reposo,calcROMpct(ev.rom,ev.region),'clinico').map((c,i)=>(
                  <div key={i} style={{display:'flex',gap:6,alignItems:'flex-start',fontSize:11,color:GD,padding:'4px 0',borderBottom:i>0?`1px solid ${GL}`:'none'}}>
                    <span style={{color:FASES_BASE[ev.fase]?.color,fontWeight:700,flexShrink:0}}>→</span>{c}
                  </div>
                ))}
              </div>
            )}
            {gymClients.length>0&&ev.gym_clienteId&&(
              <div style={{...fs.card,borderLeft:`4px solid ${TL}`,background:'#F0FDF4'}}>
                <div style={{fontSize:11,fontWeight:700,color:TL,marginBottom:4}}>🔗 Sincronización con ACTIVA Fitness Club</div>
                <div style={{fontSize:11,color:GD}}>
                  Al guardar esta evaluación, el cliente vinculado en el gym recibirá:<br/>
                  • Nivel del método: <strong>{FASES_BASE[ev.fase]?.badge} {FASES_BASE[ev.fase]?.label}</strong><br/>
                  • Semáforo: <strong>{FASES_BASE[ev.fase]?.semaforo}</strong><br/>
                  • Restricciones actualizadas según la evaluación
                </div>
              </div>
            )}
          </div>
        );
        default: return null;
      }
    };

    // Pasos avanzados ocultos salvo evaluación de alta o toggle manual del evaluador
    const mostrarAvanzado=ev.tipo==='alta'||ev.avanzadoManual;
    const stepsVisibles=EVAL_STEPS.map((st,i)=>({...st,i})).filter(st=>!st.avanzado||mostrarAvanzado);
    const posActual=stepsVisibles.findIndex(st=>st.i===evalStep);
    const irA=(pos)=>{if(pos>=0&&pos<stepsVisibles.length)setEvalStep(stepsVisibles[pos].i);};

    return(
      <div style={{padding:'12px 14px'}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
          <button onClick={()=>setView('ver-paciente')} style={{...fs.btnG,fontSize:11}}>← Cancelar</button>
          {/* Confirmación explícita del paciente. Antes los accesos a "Nueva
              Evaluación" preseleccionaban pacientes[0] en silencio: si no
              mirabas el selector, evaluabas a quien estuviera primero en la
              lista. Ese fue el origen de una evaluación de rodilla cargada al
              paciente equivocado. */}
          {currentPac&&!currentEval?._editandoId&&(
            <div style={{background:'#EFF6FF',border:`2px solid ${NV}`,borderRadius:9,padding:'10px 12px',margin:'9px 0'}}>
              <div style={{fontSize:9,fontWeight:800,letterSpacing:'.07em',color:NV,marginBottom:3}}>EVALUANDO A</div>
              <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
                <span style={{fontSize:15,fontWeight:800}}>{currentPac.nombre} {currentPac.apellido}</span>
                <select value={currentPac.id} onChange={e=>{const np=pacientes.find(x=>x.id===e.target.value);if(np)setCurrentPac(np);}}
                  style={{...fs.sel,fontSize:11,flex:1,minWidth:150}}>
                  {pacientes.map(px=><option key={px.id} value={px.id}>{px.nombre} {px.apellido}</option>)}
                </select>
              </div>
              {currentPac.notas&&<div style={{fontSize:10,color:GD,marginTop:5,fontStyle:'italic'}}>{currentPac.notas.slice(0,140)}</div>}
            </div>
          )}
          {currentEval?._editandoId&&(
            <div style={{background:'#FFFBEB',border:`1px solid ${AM}`,borderRadius:8,padding:'9px 11px',margin:'9px 0'}}>
              <div style={{fontSize:11,fontWeight:800,color:'#92400E',marginBottom:6}}>
                ✏️ Editando una evaluación existente — se corrige la misma, no se crea otra
              </div>
              {/* Corrección del caso concreto: equivocarse de paciente en el
                  selector. Se mueve la fila cambiando paciente_id. */}
              <div style={{display:'flex',gap:7,alignItems:'center',flexWrap:'wrap'}}>
                <span style={{fontSize:10,color:'#92400E',fontWeight:700}}>Paciente:</span>
                <select value={currentPac?.id||''} onChange={e=>{
                    const np=pacientes.find(x=>x.id===e.target.value);
                    if(np)setCurrentPac(np);
                  }} style={{...fs.sel,fontSize:11,flex:1,minWidth:170}}>
                  {pacientes.map(px=><option key={px.id} value={px.id}>{px.nombre} {px.apellido}</option>)}
                </select>
              </div>
              {currentEval._pacienteOriginalId&&currentEval._pacienteOriginalId!==currentPac?.id&&(
                <div style={{fontSize:10,color:'#DC2626',marginTop:5,fontWeight:700}}>
                  ⚠ Al guardar, esta evaluación se mueve de paciente y deja de figurar en el historial anterior.
                </div>
              )}
            </div>
          )}
          <div style={{fontWeight:700,fontSize:12,color:GDK}}>{currentPac?.nombre} {currentPac?.apellido}</div>
          <div style={{fontSize:10,color:GM}}>{posActual+1}/{stepsVisibles.length}</div>
        </div>
        <div style={{display:'flex',gap:3,marginBottom:10,overflowX:'auto',paddingBottom:2}}>
          {stepsVisibles.map((st,pos)=>(
            <div key={st.i} onClick={()=>pos<posActual&&irA(pos)} style={{padding:'4px 7px',borderRadius:5,background:st.i===evalStep?NV:pos<posActual?GL:BG,color:st.i===evalStep?WH:GD,fontSize:9,fontWeight:st.i===evalStep?700:400,cursor:pos<posActual?'pointer':'default',flexShrink:0,border:`1px solid ${st.i===evalStep?NV:GL}`}}>
              {pos<posActual?'✓ '+st.icon:st.icon}
            </div>
          ))}
        </div>
        {!mostrarAvanzado&&<div style={{fontSize:9,color:GM,marginBottom:8}}>FMS, Y-Balance, screening multi-región y antropometría ocultos — tildá "incluir pasos avanzados" en el paso 1 si esta evaluación es de alta a POTENCIA o de un deportista.</div>}
        <div style={{background:NV,borderRadius:7,padding:'9px 12px',marginBottom:10,borderLeft:`3px solid ${TL}`}}>
          <div style={{color:WH,fontWeight:700,fontSize:12}}>{EVAL_STEPS[evalStep].icon} {EVAL_STEPS[evalStep].title}</div>
          {ev.objetivo&&evalStep>0&&<div style={{color:'#BAE6FD',fontSize:10,marginTop:2}}>🎯 Objetivo: "{ev.objetivo.slice(0,50)}{ev.objetivo.length>50?'...':''}"</div>}
        </div>
        <div style={{maxHeight:'52vh',overflowY:'auto',paddingRight:2}}>{renderStep()}</div>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginTop:10,paddingTop:8,borderTop:`1px solid ${GL}`}}>
          <button onClick={()=>irA(posActual-1)} disabled={posActual===0} style={{...fs.btnG,opacity:posActual===0?.3:1}}>← Anterior</button>
          {posActual===stepsVisibles.length-1
            ?<button onClick={saveEval} style={{...fs.btnTL,padding:'9px 20px'}}>✓ Guardar evaluación</button>
            :<button onClick={()=>irA(posActual+1)} style={fs.btnNV}>Siguiente →</button>
          }
        </div>
      </div>
    );
  };

  // ── KPIs CLÍNICOS ──────────────────────────────────────────────────────
  const KPIs=()=>{
    const conEval=pacientes.filter(p=>p.evaluaciones.length>0);
    const activos=conEval.filter(p=>!p.evaluaciones.some(e=>e.tipo==='alta'));
    const dadosDeAlta=conEval.filter(p=>p.evaluaciones.some(e=>e.tipo==='alta'));

    // Tipo de lesión = tejido sospechado de la evaluación inicial (fallback: región)
    const etiquetaLesion=(p)=>{
      const inicial=p.evaluaciones.find(e=>e.tipo==='inicial')||p.evaluaciones[0];
      return inicial?.tejidoSospechado||REGIONES_LIST.find(r=>r.k===p.region)?.label||p.region;
    };
    const contarPor=(lista,fn)=>{
      const m={};
      lista.forEach(p=>{const k=fn(p);if(!k)return;m[k]=(m[k]||0)+1;});
      return Object.entries(m).sort((a,b)=>b[1]-a[1]);
    };
    const lesionesTodas=contarPor(conEval,etiquetaLesion);
    const lesionesActivas=contarPor(activos,etiquetaLesion);
    const porFase=contarPor(activos,p=>{
      const last=p.evaluaciones[p.evaluaciones.length-1];
      return FASES_BASE[last?.fase]?.label||'—';
    });

    // Sesiones restantes por cliente (requiere sesionesContratadas cargado)
    const sesionesPorPac={};
    todasSesiones.forEach(s=>{sesionesPorPac[s.paciente_id]=(sesionesPorPac[s.paciente_id]||0)+1;});
    const conPlanContratado=activos.filter(p=>p.sesionesContratadas!=='' && p.sesionesContratadas!=null)
      .map(p=>({p,realizadas:sesionesPorPac[p.id]||0,restantes:(p.sesionesContratadas||0)-(sesionesPorPac[p.id]||0)}))
      .sort((a,b)=>a.restantes-b.restantes);

    // Posible abandono: sin sesión ni evaluación en los últimos 30 días, no dado de alta
    const hace30=new Date();hace30.setDate(hace30.getDate()-30);
    const posiblesAbandonos=activos.filter(p=>{
      const fechas=[...p.evaluaciones.map(e=>e.fecha),...todasSesiones.filter(s=>s.paciente_id===p.id).map(s=>s.fecha)].filter(Boolean).sort();
      const ultima=fechas[fechas.length-1];
      return ultima&&new Date(ultima)<hace30;
    });

    // Tiempo promedio de tratamiento (altas con al menos 2 evaluaciones)
    const duraciones=dadosDeAlta.map(p=>{
      const ini=p.evaluaciones.find(e=>e.tipo==='inicial')?.fecha;
      const alta=p.evaluaciones.find(e=>e.tipo==='alta')?.fecha;
      if(!ini||!alta)return null;
      return Math.round((new Date(alta)-new Date(ini))/86400000);
    }).filter(d=>d!=null&&d>=0);
    const promDuracion=duraciones.length?Math.round(duraciones.reduce((a,b)=>a+b,0)/duraciones.length):null;

    const maxLesiones=Math.max(1,...lesionesTodas.map(([,n])=>n));
    const BarChart=({data,max,color})=>(
      <div>
        {data.length===0&&<div style={{fontSize:11,color:GM,padding:'8px 0'}}>Sin datos suficientes todavía.</div>}
        {data.slice(0,6).map(([label,n])=>(
          <div key={label} style={{marginBottom:7}}>
            <div style={{display:'flex',justifyContent:'space-between',fontSize:10,marginBottom:2}}><span style={{color:GD}}>{label}</span><span style={{fontWeight:700,color}}>{n}</span></div>
            <div style={{background:GL,borderRadius:99,height:7,overflow:'hidden'}}><div style={{width:(n/max*100)+'%',background:color,height:'100%',borderRadius:99}}/></div>
          </div>
        ))}
      </div>
    );

    return(
      <div style={{padding:'14px'}}>
        <div style={{fontSize:14,fontWeight:700,marginBottom:12}}>KPIs Clínicos</div>

        {/* Tarjetas resumen */}
        <div style={{display:'grid',gridTemplateColumns:'repeat(2,1fr)',gap:8,marginBottom:12}}>
          {[
            {l:'Tratamientos activos',v:activos.length,c:TL},
            {l:'Pacientes totales',v:pacientes.length,c:NV},
            {l:'Dados de alta',v:dadosDeAlta.length,c:GN},
            {l:'Posible abandono',v:posiblesAbandonos.length,c:posiblesAbandonos.length>0?RJ:GM,s:'Sin actividad 30+ días'},
          ].map((k,i)=>(
            <div key={i} style={{...fs.card,textAlign:'center',padding:'12px 8px',marginBottom:0,borderTop:`3px solid ${k.c}`}}>
              <div style={{fontSize:24,fontWeight:800,color:k.c}}>{k.v}</div>
              <div style={{fontSize:9,color:GM,textTransform:'uppercase',marginTop:2}}>{k.l}</div>
              {k.s&&<div style={{fontSize:8,color:GM}}>{k.s}</div>}
            </div>
          ))}
        </div>

        {promDuracion!=null&&(
          <div style={{...fs.card,marginBottom:12,background:'#EFF6FF',border:'1px solid #93C5FD'}}>
            <div style={{fontSize:11,color:'#1D4ED8'}}>⏱ Duración promedio de tratamiento hasta el alta: <strong>{promDuracion} días</strong> (sobre {duraciones.length} caso/s con fecha de inicio y alta registradas)</div>
          </div>
        )}

        <div style={{...fs.card,marginBottom:12}}>
          <div style={{fontSize:12,fontWeight:700,marginBottom:8}}>🩺 Tipo de lesión más frecuente (histórico)</div>
          <BarChart data={lesionesTodas} max={maxLesiones} color={NV}/>
        </div>

        <div style={{...fs.card,marginBottom:12}}>
          <div style={{fontSize:12,fontWeight:700,marginBottom:8}}>🔴 Lesiones en tratamiento activo ahora</div>
          <BarChart data={lesionesActivas} max={Math.max(1,...lesionesActivas.map(([,n])=>n))} color={RJ}/>
        </div>

        <div style={{...fs.card,marginBottom:12}}>
          <div style={{fontSize:12,fontWeight:700,marginBottom:8}}>📊 Distribución por fase del método (activos)</div>
          <BarChart data={porFase} max={Math.max(1,...porFase.map(([,n])=>n))} color={TL}/>
        </div>

        {conPlanContratado.length>0&&(
          <div style={{...fs.card,marginBottom:12}}>
            <div style={{fontSize:12,fontWeight:700,marginBottom:8}}>📦 Sesiones restantes del plan contratado</div>
            {conPlanContratado.map(({p,realizadas,restantes})=>(
              <div key={p.id} onClick={()=>{setCurrentPac(p);setView('ver-paciente');}} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'6px 8px',borderRadius:6,background:restantes<=1?'#FEF2F2':BG,marginBottom:4,cursor:'pointer'}}>
                <span style={{fontSize:11,fontWeight:600}}>{p.nombre} {p.apellido}</span>
                <span style={{fontSize:11,fontWeight:700,color:restantes<=1?RJ:restantes<=3?AM:GN}}>{realizadas}/{p.sesionesContratadas} · {restantes<=0?'Sin sesiones restantes':`${restantes} restante${restantes===1?'':'s'}`}</span>
              </div>
            ))}
          </div>
        )}
        {conPlanContratado.length===0&&(
          <div style={{...fs.card,marginBottom:12,color:GM,fontSize:11}}>Ningún paciente activo tiene "Sesiones contratadas" cargado — agregalo en la ficha del paciente para ver acá cuántas sesiones le quedan.</div>
        )}

        {posiblesAbandonos.length>0&&(
          <div style={{...fs.card,marginBottom:12,borderLeft:`4px solid ${RJ}`}}>
            <div style={{fontSize:12,fontWeight:700,marginBottom:6,color:RJ}}>⚠ Posible abandono de tratamiento</div>
            {posiblesAbandonos.map(p=>(
              <div key={p.id} onClick={()=>{setCurrentPac(p);setView('ver-paciente');}} style={{fontSize:11,padding:'4px 8px',cursor:'pointer'}}>{p.nombre} {p.apellido} — sin actividad hace 30+ días</div>
            ))}
          </div>
        )}

        <details>
          <summary style={{fontSize:11,color:TL,cursor:'pointer',fontWeight:700,marginBottom:8}}>Ver detalle por paciente ({conEval.length})</summary>
          {conEval.map(p=>{
            const last=p.evaluaciones[p.evaluaciones.length-1];
            const ei=last?.eva_reposo?calcEVA(last.eva_reposo):null;
            const rp=calcROMpct(last?.rom,p.region);
            const fase=last?.fase||'restaura';
            return(
              <div key={p.id} style={{...fs.card,marginTop:8}}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:8}}>
                  <div>
                    <div style={{fontSize:13,fontWeight:700}}>{p.nombre} {p.apellido}</div>
                    <div style={{fontSize:10,color:GM}}>{etiquetaLesion(p)} · {p.evaluaciones.length} eval. · {FASES_BASE[fase]?.badge} {FASES_BASE[fase]?.label}</div>
                  </div>
                  <button onClick={()=>{setCurrentPac(p);setView('ver-paciente');}} style={{...fs.btnNV,fontSize:10,padding:'4px 10px'}}>Ver</button>
                </div>
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6}}>
                  <div style={{background:BG,borderRadius:6,padding:'8px',textAlign:'center'}}><div style={{fontSize:9,color:GM,textTransform:'uppercase'}}>EVA</div><div style={{fontSize:16,fontWeight:800,color:ei?.color||GM}}>{last?.eva_reposo||'—'}</div></div>
                  <div style={{background:BG,borderRadius:6,padding:'8px',textAlign:'center'}}><div style={{fontSize:9,color:GM,textTransform:'uppercase'}}>ROM</div><div style={{fontSize:16,fontWeight:800,color:rp?(rp>90?GN:rp>70?AM:RJ):GM}}>{rp?rp+'%':'—'}</div></div>
                </div>
              </div>
            );
          })}
        </details>
      </div>
    );
  };

  // ── PROTOCOLOS ────────────────────────────────────────────────────────
  const Protocolos=()=>{
    const selFase=protFase; const setSelFase=setProtFase;
    const fase=FASES_BASE[selFase]||FASES_BASE['restaura'];
    const selReg=protReg; const setSelReg=setProtReg;
    return(
      <div style={{padding:'14px'}}>
        <div style={{fontSize:14,fontWeight:700,marginBottom:12}}>Protocolos y Criterios de Evolución</div>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:12}}>
          <div><span style={fs.lbl}>Fase del Método</span>
            <select value={selFase} onChange={e=>setSelFase(e.target.value)} style={{...fs.sel,width:'100%'}}>
              {Object.entries(FASES_BASE).map(([k,v])=><option key={k} value={k}>{v.badge} — {v.label}</option>)}
            </select>
          </div>
          <div><span style={fs.lbl}>Región para tests</span>
            <select value={selReg} onChange={e=>setSelReg(e.target.value)} style={{...fs.sel,width:'100%'}}>
              {REGIONES_LIST.map(r=><option key={r.k} value={r.k}>{r.label}</option>)}
            </select>
          </div>
        </div>
        <div style={{...fs.card,borderLeft:`4px solid ${fase.color}`,marginBottom:12}}>
          <div style={{fontSize:13,fontWeight:700,color:fase.color,marginBottom:10}}>{fase.badge} · {fase.label} — Criterios de evolución</div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:12}}>
            <div>
              <div style={{fontSize:10,fontWeight:700,color:GD,marginBottom:5,textTransform:'uppercase'}}>Para ingresar a esta fase</div>
              {fase.criterios_ingreso.map((c,i)=><div key={i} style={{fontSize:11,color:GD,display:'flex',gap:5,marginBottom:4}}><span style={{color:TL,flexShrink:0}}>✓</span>{c}</div>)}
            </div>
            <div>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:5}}>
                <div style={{fontSize:10,fontWeight:700,color:GD,textTransform:'uppercase'}}>Para avanzar a la siguiente {selFase==='restaura'?'(alta clínica → ACTIVA)':''}</div>
                <button onClick={()=>setEditandoCrit(editandoCrit===selFase?null:selFase)} style={{fontSize:9,color:TL,background:'none',border:'none',cursor:'pointer',fontWeight:700}}>{editandoCrit===selFase?'Cerrar':'✎ Editar'}</button>
              </div>
              {editandoCrit===selFase
                ? <CriteriosClinicosEditor fase={selFase} template={criteriosTemplate} saveFase={saveCriteriosFase} fs={fs} label={fase.label}/>
                : (criteriosTemplate[selFase]||fase.criterios_avance.map((t,i)=>({id:'f'+i,texto:t}))).map((c,i)=><div key={c.id||i} style={{fontSize:11,color:GD,display:'flex',gap:5,marginBottom:4}}><span style={{color:AM,flexShrink:0}}>→</span>{c.texto||c}</div>)
              }
              <div style={{fontSize:9,color:GM,marginTop:4}}>{criteriosTemplate[selFase]?'Estos son los criterios editables — se sincronizan con la app de gym.':'Todavía usando el texto por defecto — editalo para que quede como criterio propio del centro.'}</div>
            </div>
          </div>
          <div style={{background:'#EFF6FF',border:'1px solid #93C5FD',borderRadius:6,padding:'10px 12px'}}>
            <div style={{fontSize:10,fontWeight:700,color:'#1D4ED8',marginBottom:6,textTransform:'uppercase'}}>Ejemplo de criterios personalizados por objetivo declarado</div>
            {[['Volver a correr (deportivo)',fase.label],['Retorno al trabajo (laboral)',fase.label],['Caminar sin dolor (AVDs)',fase.label]].map(([obj],i)=>(
              <div key={i} style={{marginBottom:8}}>
                <div style={{fontSize:10,fontWeight:700,color:GD,marginBottom:3}}>🎯 "{obj}"</div>
                {generarCriteriosPersonalizados(obj,selFase,'5',60,'clinico').slice(-2).map((c,j)=><div key={j} style={{fontSize:10,color:GD,display:'flex',gap:4,marginBottom:1}}><span style={{color:fase.color}}>→</span>{c}</div>)}
              </div>
            ))}
          </div>
          <div style={{marginTop:10,padding:'8px',borderRadius:6,background:BG,fontSize:11}}>
            <strong>Semáforo de carga asignado en esta fase:</strong>{' '}
            <span style={{fontWeight:700,color:fase.semaforo==='verde'?GN:fase.semaforo==='amarillo'?AM:RJ}}>
              {fase.semaforo==='verde'?'🟢 Verde':fase.semaforo==='amarillo'?'🟡 Amarillo':'🔴 Rojo'}
            </span>{' '}→ Se actualiza automáticamente en la app de gym al guardar la evaluación.
          </div>
        </div>
        <div style={fs.card}>
          <div style={{fontSize:12,fontWeight:700,marginBottom:10}}>Tests ortopédicos — {REGIONES_LIST.find(r=>r.k===selReg)?.label}</div>
          {(TESTS_ESP[selReg]||TESTS_ESP.columna).map(t=>(
            <div key={t.n} style={{marginBottom:8,padding:'9px 10px',background:BG,borderRadius:7,border:`1px solid ${GL}`}}>
              <div style={{fontSize:12,fontWeight:700,marginBottom:3}}>{t.n}</div>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6,fontSize:11,color:GD}}>
                <div><strong>Indica:</strong> {t.indica}</div>
                <div><strong>Sens/Esp:</strong> {t.sens} / {t.esp}</div>
                <div style={{gridColumn:'1/-1'}}><strong>Técnica:</strong> {t.como}</div>
                <div style={{gridColumn:'1/-1'}}><strong>+:</strong> {t.positivo}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // ── ALTAS CLÍNICAS ────────────────────────────────────────────────────
  // Confirmaciones manuales de criterios que no se pueden autoevaluar.
  // Clave: idPaciente::idEvaluacion::índice
  const [altaConfirm,setAltaConfirm]=useState({});

  const AltasCli=()=>{
    const selPac=altaPacId; const setSelPac=setAltaPacId;
    const pac=pacientes.find(p=>p.id===selPac);
    const last=pac?.evaluaciones[pac.evaluaciones.length-1];
    // FIX: usaba pac.region (la región PRINCIPAL del paciente) en lugar de la
    // región de la evaluación. Con multi-región, el ROM se calculaba contra
    // las normas de otra articulación.
    const regionEval=last?.region||pac?.region;
    const rp=last?calcROMpct(last.rom,regionEval):null;
    const yaDeAlta=(pac?.evaluaciones||[]).some(e=>e.tipo==='alta');
    // Única fuente clínica — misma que sesiones y VerPaciente. Antes acá
    // había una tercera versión hardcodeada (EVA/ROM/Y-Balance/FMS/DN4 con
    // pesos fijos) desconectada de todo lo demás.
    const protocoloAlta=last?generarProtocoloRehab(regionEval,last.tejidoDe?.(regionEval)||last.tejidoSospechado||'',last.objetivo||'',last.eva_reposo,rp):[];
    const faseRetorno=protocoloAlta.find(f=>f.k==='retorno_funcion');
    const criteriosTexto=faseRetorno?faseRetorno.criterios:[];
    // El EVA rector es el peor entre reposo y movimiento, igual que en el gym.
    const evaAlta=(()=>{
      const r=parseFloat(last?.eva_reposo||'');const m=parseFloat(last?.eva_movimiento||last?.eva_mov||'');
      const vals=[r,m].filter(v=>!isNaN(v));
      return vals.length?Math.max(...vals):null;
    })();
    const checkTexto=(c)=>{
      if(/EVA/i.test(c))return evaAlta==null?null:evaAlta<=2;
      if(/ROM/i.test(c))return rp==null?null:rp>90;
      return null;
    };
    // FIX CENTRAL: antes `pass: checkTexto(...)===true` convertía todo null en
    // false, y no existía forma de confirmar a mano un criterio que el sistema
    // no puede medir (tolerancia a la carga, ausencia de compensaciones, gesto
    // específico). Con eso `allPass` no podía ser true NUNCA y el alta era
    // imposible de aprobar. Es el mismo error que "sin medir ≠ no cumple".
    const claveConf=(i)=>`${pac?.id}::${last?.id}::${i}`;
    const checks=criteriosTexto.map((texto,i)=>{
      const auto=checkTexto(texto);
      const conf=!!altaConfirm[claveConf(i)];
      const pass=auto===true||(auto===null&&conf);
      return{
        id:'c'+i, idx:i, label:texto, pass,
        auto, confirmable:auto===null, confirmado:conf,
        val:auto===true?'Cumplido':auto===false?'No cumplido':(conf?'Confirmado por el clínico':'Requiere tu confirmación'),
        peso:Math.round(100/Math.max(criteriosTexto.length,1)),
      };
    });
    // Criterios personalizados según objetivo — solo se listan, no se autoevalúan
    const criteriosPers=last?.criterios_personalizados||[];
    const allPass=checks.length>0&&checks.every(c=>c.pass);
    const pct=checks.length>0?Math.round(checks.filter(c=>c.pass).reduce((s,c)=>s+c.peso,0)):0;
    const exportAltaPDF=()=>{
      if(!pac||!last)return;
      const html=`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Alta Clínica — ${pac.nombre}</title>
      <style>${getPrintCSS(NV,TL)}</style></head>
      <body><div class="hdr"><div><div style="font-size:18px;font-weight:900;color:${NV}">FisioActiva Colonia</div><div style="font-size:10px;color:#666;letter-spacing:3px">MÉTODO ACTIVA INTEGRA</div></div><div style="text-align:right"><div style="font-size:11px;color:#666">Alta Clínica · ${new Date().toLocaleDateString('es-ES')}</div></div></div>
      <div class="title-alta"><div style="font-size:22px;font-weight:800;color:${GN}">✓ ALTA CLÍNICA FUNCIONAL</div><div style="font-size:14px;color:#4A5568;margin-top:6px">${pac.nombre} ${pac.apellido}</div><div style="font-size:11px;color:#666;margin-top:4px">Región: ${REGIONES_LIST.find(r=>r.k===pac.region)?.label} · ${last.fecha}</div>${last.objetivo?`<div style="font-size:11px;color:#1D4ED8;margin-top:6px;font-style:italic">Objetivo alcanzado: "${last.objetivo}"</div>`:''}</div>
      <div style="font-size:12px;font-weight:700;margin-bottom:10px">Criterios clínicos validados:</div>
      ${checks.map(c=>`<div class="crit"><span>${c.label}</span><span style="font-weight:700;color:${c.pass?GN:RJ}">${c.pass?'✓ CUMPLIDO':'✗ NO CUMPLIDO'} (${c.val})</span></div>`).join('')}
      ${criteriosPers.length>0?`<div style="margin-top:14px;font-size:11px;font-weight:700">Criterios personalizados cumplidos:</div>${criteriosPers.slice(0,4).map(c=>`<div style="font-size:11px;padding:4px 8px;color:#555">→ ${c}</div>`).join('')}`:''}
      ${last.diagnosticoPT?`<div style="margin-top:14px;font-size:11px"><strong>Diagnóstico PT:</strong> ${last.diagnosticoPT}</div>`:''}
      ${last.plan?`<div style="margin-top:6px;font-size:11px"><strong>Indicaciones post-alta:</strong> ${last.plan}</div>`:''}
      <div class="sig"><div class="sig-line">Firma del Fisioterapeuta<br/>${last.evaluador||'_______________'}</div><div class="sig-line">Firma del Paciente<br/>${pac.nombre} ${pac.apellido}</div></div>
      ${last.antrop&&(last.antrop.peso||last.antrop.talla)?`<div class="sec"><div class="sec-title">Antropometría</div><div class="sec-body" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;font-size:11px">${last.antrop.peso?'<div>Peso: <strong>'+last.antrop.peso+' kg</strong></div>':''}${last.antrop.talla?'<div>Talla: <strong>'+last.antrop.talla+' cm</strong></div>':''}${last.antrop.imc||last.antrop.peso&&last.antrop.talla?'<div>IMC: <strong>'+(last.antrop.imc||(parseFloat(last.antrop.peso)/Math.pow(parseFloat(last.antrop.talla)/100,2)).toFixed(1))+'</strong></div>':''}${last.antrop.perCintura?'<div>Cin: <strong>'+last.antrop.perCintura+' cm</strong></div>':''}${last.antrop.perCadera?'<div>Cad: <strong>'+last.antrop.perCadera+' cm</strong></div>':''}${last.antrop.pliegues?'<div style="grid-column:1/-1"><strong>Pliegues:</strong> '+last.antrop.pliegues+'</div>':''}</div></div>`:''}
      <div class="footer">FisioActiva Colonia · Método Activa Integra · ${new Date().toLocaleDateString('es-ES')}</div>
      <script>window.onload=()=>{window.print()}<\/script></body></html>`;
      const w=window.open('','_blank');w.document.write(html);w.document.close();
    };
    return(
      <div style={{padding:'14px'}}>
        <div style={{fontSize:14,fontWeight:700,marginBottom:12}}>Sistema de Alta Clínica</div>
        <div style={{...fs.card,marginBottom:12}}>
          <span style={fs.lbl}>Seleccionar paciente</span>
          <select value={selPac} onChange={e=>setSelPac(e.target.value)} style={{...fs.sel,width:'100%'}}>
            <option value=''>— Seleccionar —</option>
            {pacientes.filter(p=>p.evaluaciones.length>0).map(p=><option key={p.id} value={p.id}>{p.nombre} {p.apellido} · {FASES_BASE[p.evaluaciones[p.evaluaciones.length-1]?.fase]?.badge||''}</option>)}
          </select>
        </div>
        {pac&&last&&(
          <>
            {last.objetivo&&<div style={{...fs.card,background:'#EFF6FF',border:'1px solid #93C5FD',marginBottom:10}}><div style={{fontSize:11,fontWeight:700,color:'#1D4ED8',marginBottom:2}}>🎯 Objetivo declarado por el paciente</div><div style={{fontSize:12,color:GDK}}>"{last.objetivo}"</div></div>}
            <div style={{...fs.card,borderLeft:`4px solid ${allPass?GN:AM}`,marginBottom:10}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
                <div style={{fontSize:13,fontWeight:700}}>{pac.nombre} {pac.apellido}</div>
                <div style={{fontSize:22,fontWeight:800,color:allPass?GN:pct>60?AM:RJ}}>{pct}%</div>
              </div>
              <div style={{background:GL,borderRadius:99,height:10,overflow:'hidden',marginBottom:12}}>
                <div style={{width:pct+'%',background:allPass?GN:pct>60?AM:RJ,height:'100%',borderRadius:99,transition:'width .5s'}}/>
              </div>
              {checks.map(c=>{
                const pend=c.confirmable&&!c.confirmado;
                const color=c.pass?GN:pend?AM:RJ;
                return(
                <div key={c.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,padding:'8px 10px',borderRadius:6,background:c.pass?'#F0FDF4':pend?'#FFFBEB':'#FEF2F2',border:`1px solid ${c.pass?'#86EFAC':pend?'#FDE68A':'#FCA5A5'}`,marginBottom:5}}>
                  <div style={{display:'flex',gap:8,alignItems:'center',minWidth:0}}>
                    {c.confirmable
                      ? <input type="checkbox" checked={c.confirmado} title="Confirmar que este criterio se cumple"
                          onChange={e=>setAltaConfirm(p=>({...p,[claveConf(c.idx)]:e.target.checked}))}
                          style={{accentColor:GN,flexShrink:0,width:17,height:17,cursor:'pointer'}}/>
                      : <span style={{fontSize:15,color,width:17,textAlign:'center'}}>{c.pass?'✓':'✗'}</span>}
                    <span style={{fontSize:12,fontWeight:600}}>{c.label}</span>
                  </div>
                  <span style={{fontSize:10,fontWeight:800,color,textAlign:'right',flexShrink:0}}>{c.val}</span>
                </div>
              );})}
              <div style={{fontSize:9,color:GM,marginTop:6,lineHeight:1.5,fontStyle:'italic'}}>
                Los criterios con casilla no los puede medir el sistema (tolerancia a la carga,
                ausencia de compensaciones, gesto específico): los confirmás vos con tu criterio clínico.
                Los que tienen ✓ o ✗ se calculan de los datos de la evaluación.
              </div>
            </div>
            {yaDeAlta&&(
              <div style={{...fs.card,background:'#F0FDF4',border:`2px solid ${GN}`,marginBottom:10}}>
                <div style={{fontSize:13,fontWeight:800,color:GN}}>🏁 Tratamiento concluido</div>
                <div style={{fontSize:11,color:GD,marginTop:3}}>
                  Alta registrada el {(pac.evaluaciones.find(e=>e.tipo==='alta')||{}).fecha||'—'}.
                  Ya no cuenta como paciente activo en los KPIs.
                </div>
                <button onClick={exportAltaPDF} style={{...fs.btnTL,padding:'8px 16px',fontSize:11,marginTop:8}}>📄 Informe de alta PDF</button>
              </div>
            )}
            {allPass
              ?<div style={{...fs.card,background:'#F0FDF4',border:`2px solid ${GN}`,textAlign:'center',padding:'20px'}}>
                  <div style={{fontSize:24,marginBottom:6}}>🎉</div>
                  <div style={{fontSize:14,fontWeight:800,color:GN,marginBottom:4}}>
                    {yaDeAlta?'Criterios de alta cumplidos':'¡Alta clínica aprobada!'}
                  </div>
                  {last.objetivo&&<div style={{fontSize:12,color:GD,marginBottom:8}}>Objetivo alcanzado: "{last.objetivo}"</div>}
                  {/* ANTES ESTA PANTALLA NO REGISTRABA NADA: calculaba criterios y
                      exportaba un PDF, pero el paciente seguía figurando como
                      activo y pendiente de reevaluación. El alta no existía como
                      hecho, solo como documento. */}
                  {!yaDeAlta&&(
                    <button onClick={async()=>{
                        if(!confirm(`¿Registrar el ALTA CLÍNICA de ${pac.nombre} ${pac.apellido}?\n\n`+
                          `· Se guarda una evaluación de tipo "Alta" con fecha de hoy\n`+
                          `· El paciente deja de contar como activo en los KPIs\n`+
                          `· Se cierra la próxima reevaluación pendiente\n`+
                          `· Si entrena en el gimnasio, se le levanta la restricción clínica`))return;
                        const hoy=new Date().toISOString().slice(0,10);
                        const evAlta={
                          ...last,
                          id:genId('eval'),
                          tipo:'alta',
                          fecha:hoy,
                          faseRehab:'alta',
                          fase:'activa',
                          prox_eval:'',                       // se cierra el pendiente
                          criterios_alta:checks.map(c=>({texto:c.label,cumplido:c.pass,via:c.auto===null?'confirmado por el clínico':'calculado'})),
                          alta_registrada_por:last.evaluador||'',
                        };
                        try{
                          await dbSaveEvaluacion(pac.id,evAlta);
                          // El paciente pasa a inactivo: es lo que hace que salga de
                          // las listas de activos y de los pendientes de reeval.
                          // dbSavePaciente directo: savePaciente() no devuelve
                          // promesa y además cierra el formulario de paciente.
                          await dbSavePaciente({...pac,activo:false,alta_fecha:hoy});
                          // Y si entrena en el gym, se levanta la restricción clínica.
                          if(pac.gym_clienteId&&onUpdateGymClient){
                            onUpdateGymClient(pac.gym_clienteId,{
                              semaforo:'verde', nivel:'activa', restricciones:'',
                              restricciones_flags:{impacto:false,overhead:false,cargaAxial:false},
                            });
                          }
                          alert('Alta clínica registrada.');
                        }catch(e){alert('No se pudo registrar el alta: '+e.message);}
                      }}
                      style={{...fs.btnTL,padding:'12px 24px',fontSize:13,background:GN,marginBottom:8,display:'block',width:'100%'}}>
                      🏁 Registrar alta clínica
                    </button>
                  )}
                  <button onClick={exportAltaPDF} style={{...fs.btnG,padding:'9px 20px',fontSize:11}}>📄 Generar informe de alta PDF</button>
                </div>
              :<div style={{...fs.card,background:'#FFFBEB',border:`1px solid #FDE047`}}>
                  <div style={{fontSize:12,fontWeight:700,color:AM,marginBottom:4}}>Criterios pendientes</div>
                  <div style={{fontSize:11,color:GD}}>{checks.filter(c=>!c.pass).map(c=>c.label).join(' · ')}</div>
                </div>
            }
          </>
        )}
      </div>
    );
  };

  // ── FORMULARIO PACIENTE ───────────────────────────────────────────────
  const PacienteForm=()=>{
    if(!editingPac)return null;
    // Inicializar pacForm si cambió el paciente que se edita
    if(!pacForm||pacForm.id!==editingPac.id){ setPacForm({...editingPac}); return null; }
    const form=pacForm; const set=(k,v)=>setPacForm(f=>({...f,[k]:v}));
    return(
      <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,.65)',zIndex:999,display:'flex',alignItems:'flex-start',justifyContent:'center',overflowY:'auto',padding:'20px 14px'}}>
        <div style={{background:WH,borderRadius:12,padding:22,width:'100%',maxWidth:440,marginBottom:20}}>
          <div style={{display:'flex',justifyContent:'space-between',marginBottom:14}}>
            <div style={{fontWeight:800,fontSize:14,color:NV}}>{form.nombre?`${form.nombre} ${form.apellido}`:'Nuevo paciente'}</div>
            <button onClick={()=>{setShowPacForm(false);setEditingPac(null);setPacForm(null);}} style={fs.btnG}>✕</button>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:8}}>
            <div><span style={fs.lbl}>Nombre *</span><input value={form.nombre} onChange={e=>set('nombre',e.target.value)} style={fs.inp}/></div>
            <div><span style={fs.lbl}>Apellido *</span><input value={form.apellido} onChange={e=>set('apellido',e.target.value)} style={fs.inp}/></div>
            <div><span style={fs.lbl}>N° Documento *</span><input value={form.documento} onChange={e=>set('documento',e.target.value)} style={fs.inp} placeholder="CI / Pasaporte"/></div>
            <div><span style={fs.lbl}>Celular</span><input value={form.celular||''} onChange={e=>set('celular',e.target.value)} style={fs.inp}/></div>
            <div><span style={fs.lbl}>Fecha de nacimiento</span><DateInput value={form.fechaNac||''} onChange={v=>set('fechaNac',v)} style={fs.inp}/></div>
            <div><span style={fs.lbl}>Género</span><select value={form.genero||''} onChange={e=>set('genero',e.target.value)} style={{...fs.sel,width:'100%'}}><option value=''>Seleccionar</option><option value='masculino'>Masculino</option><option value='femenino'>Femenino</option></select></div>
            <div><span style={fs.lbl}>Región principal</span><select value={form.region} onChange={e=>set('region',e.target.value)} style={{...fs.sel,width:'100%'}}>{REGIONES_LIST.map(r=><option key={r.k} value={r.k}>{r.label}</option>)}</select></div>
            <div><span style={fs.lbl}>Derivado por</span><input value={form.derivadoPor||''} onChange={e=>set('derivadoPor',e.target.value)} style={fs.inp} placeholder="Médico, especialidad..."/></div>
            <div><span style={fs.lbl}>Sesiones contratadas</span><input type="number" min="0" value={form.sesionesContratadas??''} onChange={e=>set('sesionesContratadas',e.target.value===''?'':parseInt(e.target.value)||0)} style={fs.inp} placeholder="Ej: 7 (para ver restantes en KPIs)"/></div>
            {gymClients.length>0&&<div style={{gridColumn:'1/-1'}}><span style={fs.lbl}>Vincular con cliente del gym</span><select value={form.gym_clienteId||''} onChange={e=>set('gym_clienteId',e.target.value)} style={{...fs.sel,width:'100%'}}><option value=''>Sin vinculación</option>{gymClients.map(c=><option key={c.id} value={c.id}>{c.nombre} {c.apellido}</option>)}</select></div>}
            <div style={{gridColumn:'1/-1'}}><span style={fs.lbl}>Notas internas</span><textarea value={form.notas||''} onChange={e=>set('notas',e.target.value)} rows={2} style={{...fs.inp,resize:'vertical'}}/></div>
          </div>
          <button onClick={()=>{savePaciente(pacForm);setPacForm(null);}} disabled={!pacForm?.nombre||!pacForm?.apellido||!pacForm?.documento} style={{...fs.btnTL,width:'100%',padding:'10px',opacity:(!form.nombre||!form.apellido||!form.documento)?.4:1}}>Guardar paciente</button>
        </div>
      </div>
    );
  };

  // ── VER EVALUACIÓN ────────────────────────────────────────────────────
  const VerEval=()=>{
    if(!viewingEval)return null;
    const ev=viewingEval;
    const ei=ev.eva_reposo?calcEVA(ev.eva_reposo):null;
    const rp=calcROMpct(ev.rom,ev.region||'lumbar');
    const yb=calcYBalanceDiff(ev.ybalance);
    const exportPDF=()=>{
      const pac=currentPac;
      const html=`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Evaluación ${pac?.nombre}</title><style>${getPrintCSS(NV,TL)}</style></head>
      <body><div class="hdr"><div><div style="font-size:18px;font-weight:900;color:${NV}">FisioActiva Colonia</div><div style="font-size:10px;color:#666;letter-spacing:3px">MÉTODO ACTIVA INTEGRA</div></div><div style="text-align:right"><div style="font-size:14px;font-weight:700">${pac?.nombre} ${pac?.apellido}</div><div style="font-size:11px;color:#666">${ev.tipo==='inicial'?'Evaluación Inicial':'Re-evaluación'} · ${ev.fecha} · ${REGIONES_LIST.find(r=>r.k===ev.region)?.label}</div>${ev.objetivo?`<div style="font-size:10px;color:#1D4ED8;margin-top:2px">Objetivo: "${ev.objetivo}"</div>`:''}</div></div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px">
        ${[['EVA Reposo',ev.eva_reposo||'—',ei?.color||'#999'],['ROM %',rp?rp+'%':'—',rp?(rp>90?GN:rp>70?AM:RJ):'#999'],['Fase',FASES_BASE[ev.fase]?.badge||'—',FASES_BASE[ev.fase]?.color||'#999']].map(([l,v,c])=>`<div style="background:#f9f9f9;padding:8px;border-radius:5px;text-align:center"><div style="font-size:9px;color:#999;text-transform:uppercase">${l}</div><div style="font-size:18px;font-weight:800;color:${c}">${v}</div></div>`).join('')}
      </div>
      ${ev.motivo?`<div class="sec"><div class="sec-title">Anamnesis</div><div class="sec-body"><strong>Motivo:</strong> ${ev.motivo}${ev.evolucion?'<br/><strong>Evolución:</strong> '+ev.evolucion:''}</div></div>`:''}
      ${Object.keys(ev.rom||{}).length>0?`<div class="sec"><div class="sec-title">ROM Goniometría</div><div class="sec-body filas">${(ROM_NORMS[ev.region]||ROM_NORMS.lumbar).filter(n=>romGrados(ev.rom,n.mov)).map(n=>{const v=romGrados(ev.rom,n.mov);const romObj=(typeof ev.rom[n.mov]==='object'&&ev.rom[n.mov])||{};const p=n.normal>0?Math.round(parseFloat(v)/n.normal*100):0;const col=romObj.funcional===false?'#DC2626':(p>90?'#16A34A':p>70?'#D97706':'#DC2626');const extra=[romObj.funcional===true?'✓ funcional':romObj.funcional===false?'⚠ disfuncional':'',romObj.eva!==undefined&&romObj.eva!==''?`EVA ${romObj.eva}/10`:''].filter(Boolean).join(' · ');return`<div class="fila"><span class="fila-label">${n.mov}${extra?` <span style="font-weight:400;color:#888;font-size:10px">— ${extra}</span>`:''}</span><span class="fila-val" style="color:${col}">${v}° <span style="font-weight:400;color:#999;font-size:10px">/ ${n.normal}° (${p}%)</span></span></div>`}).join('')}</div></div>`:''}
      ${ev.diagnosticoPT?`<div class="sec"><div class="sec-title">Diagnóstico y Plan</div><div class="sec-body">${ev.diagnosticoPT?'<strong>DX PT:</strong> '+ev.diagnosticoPT+'<br/>':''}${ev.plan?'<strong>Plan:</strong> '+ev.plan:''}</div></div>`:''}
      ${ev.criterios_personalizados?.length>0?`<div class="sec"><div class="sec-title">Criterios de Evolución Personalizados</div><div class="sec-body">${ev.criterios_personalizados.map(c=>`<div class="criterio"><span class="arrow">→</span>${c}</div>`).join('')}</div></div>`:''}
      <div class="footer">FisioActiva Colonia · Método Activa Integra · ${new Date().toLocaleDateString('es-ES')}</div>
      <script>window.onload=()=>{window.print()}<\/script></body></html>`;
      const w=window.open('','_blank');w.document.write(html);w.document.close();
    };
    return(
      <div style={{padding:'14px'}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}>
          <button onClick={()=>{setView('ver-paciente');setViewingEval(null);}} style={{...fs.btnG,fontSize:11}}>← Volver</button>
          <button onClick={exportPDF} style={{...fs.btnNV,fontSize:11}}>📄 Exportar PDF</button>
        </div>
        <div style={{...fs.cardNV,padding:'14px 16px',marginBottom:12}}>
          <div style={{fontSize:14,fontWeight:800,color:WH}}>{ev.tipo==='inicial'?'Evaluación Inicial':'Re-evaluación'}</div>
          <div style={{fontSize:11,color:'#93C5FD'}}>{ev.fecha} · {REGIONES_LIST.find(r=>r.k===ev.region)?.label} {ev.evaluador?'· '+ev.evaluador:''}</div>
          {ev.objetivo&&<div style={{fontSize:11,color:'#BAE6FD',marginTop:3}}>🎯 "{ev.objetivo}"</div>}
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:8,marginBottom:12}}>
          {[{l:'EVA',v:ev.eva_reposo||'—',c:ei?.color||GM},{l:'ROM',v:rp?rp+'%':'—',c:rp?(rp>90?GN:rp>70?AM:RJ):GM},{l:'DN4',v:calcDN4(ev.dn4)+'/7',c:calcDN4(ev.dn4)>=4?RJ:GN},{l:'Y-Balance',v:yb?yb+' cm':'—',c:yb?(parseFloat(yb)<4?GN:RJ):GM},{l:'FMS',v:calcFMSTotal(ev.fms)||'—',c:calcFMSTotal(ev.fms)>=(14)?GN:AM},{l:'Fase',v:FASES_BASE[ev.fase]?.badge||'—',c:FASES_BASE[ev.fase]?.color||GM}].map((k,i)=>(
            <div key={i} style={{background:WH,border:`1px solid ${GL}`,borderTop:`3px solid ${k.c}`,borderRadius:7,padding:'9px',textAlign:'center'}}>
              <div style={{fontSize:9,color:GM,textTransform:'uppercase'}}>{k.l}</div>
              <div style={{fontSize:16,fontWeight:800,color:k.c}}>{k.v}</div>
            </div>
          ))}
        </div>
        {ev.motivo&&<div style={fs.card}><div style={{fontSize:11,fontWeight:700,marginBottom:4}}>Anamnesis</div><div style={{fontSize:12,color:GD}}>{ev.motivo}</div></div>}
        {Object.keys(ev.rom||{}).length>0&&<div style={fs.card}><div style={{fontSize:11,fontWeight:700,marginBottom:8}}>ROM</div><div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:4}}>{(ROM_NORMS[ev.region]||ROM_NORMS.lumbar).filter(n=>romGrados(ev.rom,n.mov)).map(n=>{const v=romGrados(ev.rom,n.mov);const romObj=(typeof ev.rom[n.mov]==='object'&&ev.rom[n.mov])||{};const p=n.normal>0?Math.round(parseFloat(v)/n.normal*100):0;return<div key={n.mov} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'4px 7px',background:BG,borderRadius:4,fontSize:11}}><span>{n.mov}{romObj.funcional===false&&<span style={{...fs.tag(RJ),marginLeft:5,fontSize:8}}>disfuncional</span>}</span><span style={{fontWeight:700,color:p>90?GN:p>70?AM:RJ}}>{v}° ({p}%)</span></div>})}</div></div>}
        {ev.diagnosticoPT&&<div style={{...fs.card,borderLeft:`3px solid ${TL}`}}><div style={{fontSize:11,fontWeight:700,marginBottom:4}}>Diagnóstico PT</div><div style={{fontSize:12,color:GD}}>{ev.diagnosticoPT}</div></div>}

        {(ev.imagenes_antrop||[]).length>0&&(
          <div style={{...fs.card,borderLeft:`3px solid ${TL}`}}>
            <div style={{fontSize:11,fontWeight:700,marginBottom:8}}>📸 Análisis corporal ({ev.imagenes_antrop.length} imágenes)</div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:6}}>
              {ev.imagenes_antrop.map((img,i)=>(
                <div key={i} style={{borderRadius:6,overflow:'hidden',border:`1px solid ${GL}`,cursor:'pointer'}} onClick={()=>window.open(img.data,'_blank')}>
                  <img src={img.data} alt={img.desc||img.nombre} style={{width:'100%',height:80,objectFit:'cover',display:'block'}}/>
                  {img.desc&&<div style={{padding:'4px 6px',fontSize:9,color:GD,background:BG}}>{img.desc}</div>}
                </div>
              ))}
            </div>
          </div>
        )}
        {ev.criterios_personalizados?.length>0&&(
          <div style={{...fs.card,borderLeft:`3px solid ${NV}`,background:'#EFF6FF'}}>
            <div style={{fontSize:11,fontWeight:700,marginBottom:6,color:'#1D4ED8'}}>Criterios de evolución personalizados</div>
            {ev.criterios_personalizados.map((c,i)=><div key={i} style={{fontSize:11,color:GD,display:'flex',gap:5,marginBottom:3}}><span style={{color:NV}}>→</span>{c}</div>)}
          </div>
        )}
      </div>
    );
  };

  // ── RENDER PRINCIPAL ──────────────────────────────────────────────────

  const VIEWS={
    'plan-clinico':<PlanClinico paciente={currentPac} regionesList={REGIONES_LIST}
      ultimaEval={evalDePlan} reglas={reglas}
      resumenDeterminista={evalDePlan?resumenClinicoMultiRegion(currentPac,evalDePlan):''}
      evaluaciones={currentPac?.evaluaciones||[]} planes={planesClinicos}
      savePlan={savePlanClinico} deletePlan={deletePlanClinico}
      sesiones={todasSesiones?.filter(x=>x.paciente_id===currentPac?.id)||[]}
      incidencias={(incidenciasGym||[]).filter(i=>i&&!i.resuelto&&(i.cliente_nombre||'').toLowerCase().includes((currentPac?.nombre||'@@').toLowerCase()))}
      onVolver={()=>setView(tratAbierto?'tratamiento':'ver-paciente')} fs={fs}/>,
    // EL TRATAMIENTO ABIERTO Y LA SESIÓN QUE SE ESTÁ DANDO (10/12/2026)
    // Componentes de verdad, no funciones invocadas: cada uno con sus propios
    // hooks, montados sólo cuando se entra. La `key` de la sesión la remonta
    // al cambiar de número, así los campos cargados no se arrastran de una
    // sesión a la otra.
    tratamiento:<TratamientoAbierto
      tratamiento={tratAbierto} paciente={currentPac}
      evaluaciones={currentPac?.evaluaciones||[]}
      sesiones={sesionesPacActual||[]}
      onVolver={()=>{setTratAbierto(null);setView('ver-paciente');}}
      onAbrirSesion={(n)=>{setSesionN(n);setView('sesion');}}
      onVerEvaluacion={(ev)=>{setViewingEval(ev);setView('ver-eval');}}
      onAbrirPlan={()=>setView('plan-clinico')}
      onEvaluar={()=>{setCurrentEval(emptyEval());setEvalStep(0);setView('nueva-eval');}} />,
    sesion:<EjecutarSesion
      key={`${tratAbierto?.id||'x'}_${sesionN}`}
      tratamiento={tratAbierto} paciente={currentPac} n={sesionN}
      sesiones={sesionesPacActual||[]}
      saveSesion={saveSesionClinica}
      onVolver={()=>{setSesionN(null);setView('tratamiento');}} />,
    // La base de técnicas: componente de verdad, con sus propios hooks.
    'base-tecnicas':<Limite nombre="Base de técnicas" quePasa="El resto de la clínica sigue andando con el catálogo del código.">
      <BaseTecnicas tecnicas={tecnicasBase} origen={origenTecnicas} problema={problemaTecnicas}
        saveTecnica={saveTecnica} sembrar={sembrarTecnicas} fs={fs} />
    </Limite>,
    // Los protocolos de rehabilitación, editables. Mismo criterio que las
    // técnicas: si esta pantalla falla, la clínica sigue con los del código.
    'base-protocolos':<Limite nombre="Base de protocolos" quePasa="El resto de la clínica sigue andando con los protocolos del código.">
      <BaseProtocolos protocolos={protocolosBase} origen={origenProtocolos} problema={problemaProtocolos}
        saveProtocolo={saveProtocolo} sembrar={sembrarProtocolos} fs={fs} />
    </Limite>,
    dashboard:Dashboard(),pacientes:PacientesView(),'ver-paciente':VerPaciente(),'nueva-eval':NuevaEval(),'ver-eval':VerEval(),
    kpis:KPIs(),protocolos:Protocolos(),altas:AltasCli(),
    reevals:<div style={{padding:'14px'}}><div style={{fontSize:14,fontWeight:700,marginBottom:12}}>Re-evaluaciones</div>{pacientes.filter(p=>p.evaluaciones.length>0).map(p=>{const l=p.evaluaciones[p.evaluaciones.length-1];return(<div key={p.id} style={{...fs.card,borderLeft:`4px solid ${AM}`,marginBottom:8}}><div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><div><div style={{fontSize:12,fontWeight:700}}>{p.nombre} {p.apellido}</div><div style={{fontSize:10,color:GM}}>Última eval.: {l?.fecha} · {FASES_BASE[l?.fase]?.badge}</div>{l?.objetivo&&<div style={{fontSize:10,color:TL}}>🎯 "{l.objetivo}"</div>}</div><button onClick={()=>{setCurrentPac(p);setCurrentEval({...emptyEval(),tipo:'reeval',region:p.region,objetivo:l?.objetivo||''});setEvalStep(0);setView('nueva-eval');}} style={{...fs.btnTL,fontSize:10,padding:'4px 10px'}}>Re-evaluar</button></div></div>);})}
    {pacientes.filter(p=>p.evaluaciones.length>0).length===0&&<div style={{...fs.card,textAlign:'center',padding:24,color:GM}}>Sin pacientes para re-evaluar.</div>}</div>,
  };

  return(
    <div style={{background:BG,minHeight:'100vh',fontFamily:'Arial,sans-serif'}}>
      {showPacForm&&PacienteForm()}
      {dbLoading&&(
        <div style={{background:'#0A3D62',color:'#fff',textAlign:'center',padding:'5px',fontSize:11,fontFamily:'Arial,sans-serif'}}>
          ⏳ Sincronizando datos...
        </div>
      )}
      {dbError&&(
        <div style={{background:'#DC2626',color:'#fff',textAlign:'center',padding:'5px',fontSize:11,fontFamily:'Arial,sans-serif'}}>
          ⚠ Error de conexión — {dbError}
        </div>
      )}
      <div style={{background:NV,borderBottom:`2px solid ${TL}`,padding:'0 14px',display:'flex',gap:2,overflowX:'auto',flexShrink:0}}>
        {[['dashboard','Dashboard'],['pacientes','Pacientes'],['kpis','KPIs'],['protocolos','Protocolos'],['altas','Altas'],['reevals','Re-eval.']].map(([k,lbl])=>(
          <button key={k} onClick={()=>setView(k)} style={{padding:'9px 12px',border:'none',background:'none',color:view===k?TL:'#93C5FD',cursor:'pointer',fontSize:11,fontWeight:view===k?700:400,fontFamily:'Arial,sans-serif',borderBottom:view===k?`3px solid ${TL}`:'3px solid transparent',marginBottom:-2,whiteSpace:'nowrap',flexShrink:0}}>
            {lbl}
          </button>
        ))}
        <button onClick={()=>{if(pacientes.length>0){setCurrentPac(null);setView('pacientes');}else{setEditingPac(emptyPaciente());setShowPacForm(true);}}} style={{marginLeft:'auto',padding:'5px 12px',border:'none',background:TL,color:WH,cursor:'pointer',fontSize:11,fontWeight:700,fontFamily:'Arial,sans-serif',borderRadius:5,margin:'5px 0',flexShrink:0}}>
          + Evaluación
        </button>
      </div>
      <div style={{maxWidth:960,margin:'0 auto',paddingBottom:32}}>
        {VIEWS[view]||Dashboard()}
      </div>
    </div>
  );
}

// AIActiva.jsx — Asistente IA integrado en ACTIVA Fitness Club + FisioActiva
// Usa la API de Anthropic directamente desde el navegador
// Contexto: Manu Vallejo, entrenador y fisioterapeuta, Colonia del Sacramento, Uruguay

import { useState, useEffect } from "react";
import { PERIODIZACIONES, periodizacionesPorFase } from "./planificacion.js";
import { armarPromptSesion } from "./promptSesion.js";
import { sugerirPesosBloque } from "./planificacion.js";

// ─── IDENTIDAD DEL ASISTENTE ─────────────────────────────────────────────────
const SYSTEM_PROMPT = `Sos el asistente de IA integrado en el sistema de gestión de ACTIVA Fitness Club y FisioActiva Colonia, el primer centro de rehabilitación y entrenamiento integrado de Colonia del Sacramento, Uruguay. 

Fundador: Manu Vallejo — entrenador personal y fisioterapeuta. Metodología propia: Método Activa Integra con 4 fases (RESTAURA → ACTIVA → POTENCIA → RINDE).

Tu rol: generar contenido clínico y de entrenamiento basado en evidencia científica, personalizado para cada cliente, alineado con la metodología del centro. Siempre respondés en español, con tono profesional y directo.

IMPORTANTE: Siempre respondés ÚNICAMENTE con JSON válido, sin texto adicional, sin marcadores markdown, sin explicaciones fuera del JSON.`;

// ─── CONTEXTO DE APRENDIZAJE (reglas del profesional + historial) ────────────
// Inyecta las reglas activas del ámbito dado (+ 'general') que el profesional
// definió en "Entrenar IA", para que la IA aplique su criterio.
export const ctxReglas = (reglas, ambito) => {
  const act = (reglas||[]).filter(r => r.activo && [ambito,'general'].includes(r.ambito));
  if (!act.length) return "";
  return `\nREGLAS DEL PROFESIONAL (obligatorias, prioridad sobre criterios genéricos):\n${act.map(r => `- ${r.regla}`).join("\n")}\n`;
};
// Inyecta un historial resumido (planes/sesiones/evaluaciones previas) para progresar.
export const ctxHistorial = (items, label) => {
  const list = (items||[]).slice(0, 4);
  if (!list.length) return "";
  return `\n${label} (para dar continuidad y progresar, NO repetir igual):\n${list.map(t => `- ${t}`).join("\n")}\n`;
};

// ─── LLAMADA A LA API (vía función serverless segura de Vercel) ──────────────
// `tarea` decide QUÉ MODELO se usa, y lo decide el servidor: acá solo viaja el
// nombre de la tarea. Si este archivo mandara el nombre del modelo, cualquiera
// que abra la consola del navegador podría pedir el más caro y pagarlo esta
// cuenta. La lista está en api/claude.js, con el porqué de cada elección.
async function callClaude(userPrompt, maxTokens = 2000, tarea = null, topeSeg = 150) {
  // LÍMITE DE TIEMPO (04/12/2026)
  // Sin esto, un pedido que no vuelve deja la rueda girando para siempre y
  // quien mira no tiene cómo distinguir "está pensando" de "se colgó". Manu lo
  // vivió: 87 segundos medidos, sin ninguna señal, y lo dio por muerto. Un
  // corte con un mensaje claro es peor que una respuesta y MUCHO mejor que el
  // silencio.
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), topeSeg * 1000);
  let response;
  try {
    response = await fetch("/api/claude", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: corte.signal,
      body: JSON.stringify({
        system: SYSTEM_PROMPT,
        prompt: userPrompt,
        max_tokens: maxTokens,
        tarea,
      }),
    });
  } catch (e) {
    if (e.name === 'AbortError')
      throw new Error(`La IA no respondió en ${topeSeg} segundos. Probá de nuevo; si vuelve a pasar, armá el plan con menos regiones a la vez.`);
    throw e;
  } finally {
    clearTimeout(reloj);
  }
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || `Error ${response.status}`);
  }
  const text = data.text || "";
  const clean = text.replace(/```json|```/g, "").trim();
  try {
    return JSON.parse(clean);
  } catch {
    // El servidor nos dice si se cortó por presupuesto de tokens. Sin ese
    // dato, el mensaje tenía que ser una conjetura ("incompleta o cortada") y
    // mandaba a reducir los días aunque el problema fuera otro.
    if (data.truncado)
      throw new Error(`La respuesta se cortó por el límite de tokens (${data.tokens_pedidos} con ${data.modelo}). Probá de nuevo; si se repite, el pedido es demasiado grande para una sola llamada.`);
    throw new Error("La IA devolvió algo que no se pudo leer como JSON. Probá regenerar.");
  }
}

// ─── Lo que necesita el razonador clínico ─────────────────────────────────────
// Los prompts, la forma de los criterios y la validación contra la biblioteca
// viven afuera para que se puedan probar sin montar React: los arneses
// qa/fisioCriterios.mjs y qa/fisioRazonamiento.mjs los ejercitan directo.
import { promptAnalisisClinico, promptEnriquecerPlan,
         fusionarPlanConIA, validarPropuesta, validarProtocoloClaro,
         planDesdePropuesta } from "./fisioRazonamiento.js";
import { DOSIS_FASE } from "./planClinicoMotor.js";
import { resolverTodasLasRegiones, listaParaRazonar } from "./evaluacion.js";

// ─── COLORES / ESTILOS ────────────────────────────────────────────────────────
const AI = "#6D28D9";  // violeta IA
const AI_LIGHT = "#F5F3FF";
const AI_BORDER = "#C4B5FD";
const G1 = "#F4F4F4", G2 = "#E0E0E0", G3 = "#999", G4 = "#555";
const WH = "#FFFFFF", GN = "#16A34A", R = "#CC0000", AM = "#D97706";

const as = {
  btn: (color=AI) => ({ background:color, color:WH, border:"none", borderRadius:6, padding:"7px 14px", fontSize:11, fontWeight:700, cursor:"pointer", display:"flex", alignItems:"center", gap:6 }),
  btnOutline: { background:WH, color:AI, border:`1px solid ${AI_BORDER}`, borderRadius:6, padding:"6px 12px", fontSize:11, cursor:"pointer" },
  card: { background:AI_LIGHT, border:`1px solid ${AI_BORDER}`, borderRadius:8, padding:"12px 14px" },
  inp: { width:"100%", border:`1px solid ${G2}`, borderRadius:5, padding:"5px 8px", fontSize:11, background:WH, outline:"none" },
  lbl: { display:"block", fontSize:9, color:G3, textTransform:"uppercase", letterSpacing:".04em", marginBottom:3, fontWeight:700 },
};

// ─── SPINNER ─────────────────────────────────────────────────────────────────
// EL CONTADOR NO ES ADORNO (04/12/2026)
// Manu reportó dos veces que "la IA no responde". Las dos veces estaba
// respondiendo: una a los 87 segundos y otra a los 95. Una rueda que gira sin
// un número al lado no distingue "está pensando" de "se colgó", y dar por
// muerto algo que no da señales en minuto y medio es la conclusión correcta.
// El segundero que avanza es la prueba de vida: mientras el número sube, está
// trabajando. Y pasado el tiempo esperable, lo dice en lugar de callarse.
const Spinner = ({ msg = "Generando...", esperado = 60 }) => {
  const [seg, setSeg] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSeg(s => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const tarde = seg > esperado;
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, padding:"12px", background:AI_LIGHT, borderRadius:7, border:`1px solid ${AI_BORDER}` }}>
      <div style={{ width:20, height:20, border:`3px solid ${AI_BORDER}`, borderTopColor:AI, borderRadius:"50%", animation:"spin 0.8s linear infinite", flexShrink:0 }}/>
      <div style={{ flex:1 }}>
        <div style={{ fontSize:12, fontWeight:700, color:AI }}>
          🤖 IA razonando... <span style={{ fontVariantNumeric:'tabular-nums' }}>{seg}s</span>
        </div>
        <div style={{ fontSize:10, color:G3 }}>{msg}</div>
        <div style={{ fontSize:10, color: tarde ? AM : G3, marginTop:2 }}>
          {tarde
            ? `Está tardando más de lo habitual (${esperado}s). Sigue trabajando: no cierres la pantalla.`
            : `Suele tardar alrededor de ${esperado} segundos.`}
        </div>
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
};

// ─── MÓDULO 1: GENERADOR DE SESIONES DE ENTRENAMIENTO ───────────────────────
export function AIGeneradorSesion({ cliente, periodizacion, faseIndex=0, tests, exs, historial = [], reglas = [], ejecucion = [], clinico = [], ejecucionCliente = [], onApply }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult]   = useState(null);
  const [error, setError]     = useState(null);
  const [instrucciones, setInstrucciones] = useState("");
  const [show, setShow]       = useState(false);
  // Cuántos pesos pudo calcular el sistema y cuáles no, para decirlo en la
  // vista previa en lugar de dejar celdas vacías sin explicación.
  const [pesos, setPesos]     = useState(null);
  // La fase del ciclo que rige reps e intensidad, y el historial del socio en
  // una sola lista: el motor de carga los necesita y acá llegan por separado.
  const fasePlan = periodizacion?.fases?.[
    Math.min(Math.max(faseIndex, 0), Math.max((periodizacion?.fases?.length || 1) - 1, 0))] || null;
  // OJO: `historial` ya es el historial de PLANES. Lo que el motor de carga
  // necesita es el de EJECUCIÓN —qué levantó, cuánto y cuántas veces—, que
  // llega como `ejecucionCliente`. Dos cosas distintas con nombres parecidos.
  const historialCliente = ejecucionCliente || [];

  const generar = async () => {
    setLoading(true); setError(null); setResult(null); setPesos(null);
    try {
      // El pedido se arma en src/promptSesion.js. Estaba inline acá y la
      // unica forma de verificar que la instruccion del profesional llegaba
      // —y con que peso— era generar una sesion de verdad y mirarla a ojo.
      // Eso no es una prueba: ahora lo cubre qa/promptSesion.mjs.
      const prompt = armarPromptSesion({ cliente, periodizacion, faseIndex,
        tests, exs, historial, reglas, ejecucion, instrucciones });

      const data = await callClaude(prompt, 2500, 'sesion_gym');

      // ── EL KILO NO LO ESCRIBE LA IA ───────────────────────────────────
      // Manu, 16/12. El pedido le dice que deje el peso vacío; acá se calcula
      // con aritmética, reconciliando el test corregido con la propia
      // historia del socio (src/cargas.js). Si igual escribió un número, se
      // sobrescribe: por eso el pedido se lo avisa.
      //
      // Se hace ACÁ y no al aplicar la sesión, para que lo que se revisa en la
      // vista previa sea ya el peso definitivo. Revisar una cosa y aplicar
      // otra es cómo se cuela un error sin que nadie lo vea.
      // Se usa EL MISMO motor que al aplicar la sesión (sugerirPesosBloque),
      // no uno propio: dos motores de carga terminan dando dos números
      // distintos, y el día que no coincidan nadie sabe cuál es el bueno. Fue
      // la lección del lado de fisio con los protocolos.
      const blocks = (data.blocks || []).map(b => {
        const sug = sugerirPesosBloque(b.exercises || [], exs, tests || [], fasePlan, {
          repsPorDefecto: b.params?.reps ?? null,
          historial: historialCliente,
          pesoCorporal: cliente?.screening?.peso ?? null,
          sexo: cliente?.sexo || '',
        });
        const porId = Object.fromEntries(sug.map(x => [x.exId, x.sugerencia]));
        return { ...b, exercises: (b.exercises || []).map(e => ({
          ...e,
          pesoSug: porId[e.exId]?.pesoSugerido != null ? String(porId[e.exId].pesoSugerido) : '',
          pesoPorque: porId[e.exId]?.explicacion || porId[e.exId]?.motivo || null,
          pesoFuente: porId[e.exId]?.fuente || null,
          convieneRetestear: porId[e.exId]?.convieneRetestear || false,
        })) };
      });
      const conPeso = blocks.flatMap(b => b.exercises).filter(e => e.pesoSug).length;
      const total = blocks.flatMap(b => b.exercises).length;
      setPesos({ puestos: conPeso, total });
      setResult({ ...data, blocks });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  if (!show) return (
    <button onClick={()=>setShow(true)} style={{...as.btn(),marginBottom:8,width:'100%',justifyContent:'center',background:AI}}>
      🤖 Generar sesión con IA
    </button>
  );

  return (
    <div style={{...as.card,marginBottom:12}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
        <div style={{fontSize:13,fontWeight:800,color:AI}}>🤖 Asistente IA — Constructor de sesión</div>
        <button onClick={()=>{setShow(false);setResult(null);setError(null);setPesos(null);}} style={as.btnOutline}>✕</button>
      </div>
      <div style={{fontSize:11,color:G4,marginBottom:8}}>
        La IA recibe el perfil completo del cliente: nivel, objetivo, restricciones, fase de periodización y tests de fuerza. Genera la sesión y vos la revisás antes de aplicar.
      </div>
      <div style={{marginBottom:8}}>
        <span style={as.lbl}>Tu instrucción para esta sesión (opcional)</span>
        {/* Era un <input> de una línea. No se puede escribir una indicación
            de verdad en un renglón, y el campo comunicaba lo contrario de lo
            que vale: desde el 04/11 esta instrucción tiene MÁXIMA PRIORIDAD
            en el pedido y puede sacar o agregar bloques. */}
        <textarea value={instrucciones} onChange={e=>setInstrucciones(e.target.value)}
          rows={3}
          placeholder={'Ej: "sin cardio, solo fuerza"  ·  "agregale pliometría"  ·  "más unilateral, priorizá glúteo"  ·  "incluí hip thrust"'}
          style={{...as.inp, minHeight:58, resize:'vertical', fontFamily:'inherit', lineHeight:1.45}}/>
        <div style={{fontSize:9.5,color:G3,marginTop:4,lineHeight:1.45}}>
          Manda sobre todo lo demás: puede sacar o agregar bloques, cambiar el énfasis y
          pedir ejercicios puntuales. Lo único que no puede es usar un ejercicio que no
          esté cargado en la base — si pedís uno que no existe, elige el más parecido y lo
          aclara en el razonamiento.
        </div>
      </div>
      {!loading&&!result&&(
        <button onClick={generar} style={{...as.btn(),width:'100%',justifyContent:'center'}}>
          ✨ Generar sesión para {cliente?.nombre}
        </button>
      )}
      {loading&&<Spinner msg="Analizando perfil y generando sesión personalizada..." esperado={40}/>}
      {error&&<div style={{background:'#FEF2F2',border:'1px solid #FCA5A5',borderRadius:6,padding:'8px 10px',fontSize:11,color:'#DC2626'}}><strong>Error:</strong> {error}<br/><button onClick={generar} style={{...as.btn(R),marginTop:5,fontSize:10}}>Reintentar</button></div>}
      {result&&(
        <div>
          <div style={{background:WH,border:`1px solid ${AI_BORDER}`,borderRadius:7,padding:'10px 12px',marginBottom:8}}>
            <div style={{fontSize:12,fontWeight:700,color:AI,marginBottom:4}}>{result.nombre}</div>
            <div style={{fontSize:11,color:G4,marginBottom:6}}>{result.objetivo_sesion}</div>
            {pesos&&<div style={{fontSize:10,color:G4,marginBottom:6,background:G1,borderRadius:5,padding:'5px 8px',lineHeight:1.45}}>
              Pesos calculados por el sistema: <strong>{pesos.puestos} de {pesos.total}</strong>.
              {pesos.puestos<pesos.total?' Los que faltan son de peso corporal, por tiempo, o no tienen test ni historia para calcularlos.':''}
              {' '}Pasá el mouse por un peso para ver de dónde salió. El ⟳ marca los que conviene retestear.
            </div>}
            {result.blocks?.map((b,i)=>(
              <div key={i} style={{display:'flex',gap:6,alignItems:'flex-start',padding:'5px 8px',background:i%2===0?G1:WH,borderRadius:5,marginBottom:3,fontSize:10}}>
                <span style={{fontWeight:700,color:AI,minWidth:20}}>{i+1}.</span>
                <div>
                  <span style={{fontWeight:700,textTransform:'uppercase',fontSize:9,color:G3}}>{b.type}</span>
                  <span style={{marginLeft:6,color:G4}}>{b.params?.reps} reps · {b.params?.series} series · {b.params?.descanso}</span>
                  <div style={{marginTop:2,color:G4}}>
                    {b.exercises?.map((e,j)=>{
                      const ex=exs.find(x=>x.id===e.exId);
                      // El `title` lleva de dónde salió el peso: el 1RM que se
                      // usó, si se corrigió y si lo levantó la propia historia.
                      // Sin eso, revisar una carga obliga a abrir la base.
                      return <span key={j} style={{marginRight:6}} title={e.pesoPorque||''}>
                        {ex?ex.nombre:e.exId}
                        {e.pesoSug?<span style={{color:e.pesoFuente==='historia'||e.pesoFuente==='historial'?'#1BAA86':AI,fontWeight:700}}> ({e.pesoSug} kg)</span>:''}
                        {e.convieneRetestear?<span style={{color:'#D97706'}} title="El test quedó por debajo de lo que ya levanta, o se hizo con más de 6 repeticiones."> ⟳</span>:''}
                      </span>;
                    })}
                  </div>
                </div>
              </div>
            ))}
            {result.razonamiento&&<div style={{marginTop:8,background:'#F5F3FF',borderRadius:5,padding:'6px 8px',fontSize:10,color:G4,borderLeft:`3px solid ${AI}`}}><strong>💡 Razonamiento IA:</strong> {result.razonamiento}</div>}
          </div>
          <div style={{display:'flex',gap:6}}>
            <button onClick={()=>{onApply(result);setResult(null);setShow(false);}} style={{...as.btn(GN),flex:2}}>✅ Aplicar esta sesión</button>
            <button onClick={generar} style={{...as.btnOutline,flex:1}}>🔄 Regenerar</button>
          </div>
        </div>
      )}
    </div>
  );
}
// ═══════════════════════════════════════════════════════════════════════════
// MÓDULO 2: EL RAZONADOR CLÍNICO — RAZONA EL CASO Y MEJORA EL PLAN DEL MOTOR
// ═══════════════════════════════════════════════════════════════════════════
// DÓNDE VIVE Y POR QUÉ IMPORTA (corregido el 04/12/2026)
// Va DENTRO del generador de planes de PlanClinico, pegado al botón que Manu
// ya usa. La versión anterior vivía en SesionClienteComp —la pantalla de
// registrar sesiones, que ni siquiera es una pestaña— y guardaba el programa
// en `propuesta_ia`, una columna que la pantalla de planes NO LEE. Resultado
// medido en una semana: cero programas guardados, cero errores en producción.
// No falló: nunca llegó a correr, y si hubiera corrido habría quedado
// invisible. Manu lo reportó como "no había quedado funcionando bien".
//
// QUÉ HACE, EN DOS PASOS
// PASO 1 · Razona el caso: interpretación de hallazgos, hipótesis rankeadas
//          apoyadas en la especificidad de cada prueba, qué no dejar pasar y
//          con qué derivar, Fase 0 si las señales la justifican.
// PASO 2 · Mejora el plan que el motor YA armó: elige los ejercicios de la
//          biblioteca para cada fase de cada región y convierte los criterios
//          de salida —hoy frases sueltas— en criterios medibles con umbral.
//
// LO QUE NO TOCA, A PROPÓSITO
// El horizonte, el reparto de fases, las semanas y el presupuesto de sesiones
// los decide el motor según el tejido evaluado. Eso son plazos de curación,
// no opiniones, y la IA no los discute.
export function AIRazonadorClinico({
  plan, evaluacion, resumenDeterminista = '', regiones = [],
  reglas = [], historial = [], onPlanMejorado,
}) {
  const [show, setShow]       = useState(false);
  const [paso, setPaso]       = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);
  const [analisis, setAnalisis] = useState(null);
  const [fusion, setFusion]     = useState(null);
  const [progreso, setProgreso] = useState(null);

  const regs = regiones.length ? regiones
    : (plan?.fases_detalle || []).map(d => d.region).filter(Boolean);

  const analizar = async () => {
    setLoading(true); setError(null);
    try {
      const data = await callClaude(promptAnalisisClinico({
        resumenDeterminista, regiones: regs,
        testsEsp: evaluacion?.testsEsp || {},
        // Por región, no una fase para toda la evaluación. Cada región lleva
        // su tejido, hace cuánto empezó, su fase y su estrategia: el razonador
        // ya no tiene que deducir nada de eso, y no puede volver a recibir una
        // fase comercial donde espera una estrategia clínica.
        porRegion: resolverTodasLasRegiones(evaluacion || {}),
        historial, ctxReglasTexto: ctxReglas(reglas, 'rehab'),
      }), 4000, 'razonamiento_clinico', 150);
      // LA ADUANA. Un pedido en el prompt no es una garantía: el modelo puede
      // devolver una fase comercial, saltearse una región o poner un criterio
      // sin umbral. Se revisa acá, en castellano, antes de que el constructor
      // lo use — no después, con el plan ya armado.
      const v = validarPropuesta(data, resolverTodasLasRegiones(evaluacion || {}));
      setAnalisis({ ...data, _validacion: v });
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  // UNA REGIÓN POR LLAMADA (04/12/2026)
  // Antes era UNA sola llamada con la biblioteca entera de todas las regiones
  // y 8000 tokens de salida: 87 segundos medidos en el navegador de Manu, sin
  // ninguna señal en pantalla. Ahora cada región es un pedido chico, el avance
  // se ve mientras corre, y si una falla las anteriores ya están hechas en
  // lugar de perderse todo.
  const mejorar = async () => {
    setLoading(true); setError(null); setFusion(null);
    const aMejorar = regs.length ? regs : [null];
    let acumulado = plan, cambios = 0, fantasmas = [], avisos = [], enCurso = null;
    try {
      for (let i = 0; i < aMejorar.length; i++) {
        const region = aMejorar[i];
        enCurso = region;
        setProgreso({ i: i + 1, de: aMejorar.length, region });
        const salida = await callClaude(promptEnriquecerPlan({
          plan: acumulado, analisis, resumenDeterminista, regiones: regs,
          soloRegion: region,
          // La propuesta ya validada: de ahí salen los criterios, y el
          // constructor tiene prohibido re-proponerlos.
          validacion: analisis?._validacion || null,
          ocupacion: evaluacion?.ocupacion || '', deporte: evaluacion?.deporte || '',
          objetivoPaciente: evaluacion?.objetivo || '',
          ctxReglasTexto: ctxReglas(reglas, 'rehab'),
        }), 3500, 'plan_rehab');
        // La fusión descarta los ejercicios inventados ANTES de mostrar nada:
        // un id que no existe es un fisio abriendo la ficha y no encontrando
        // el ejercicio, con el paciente adelante.
        // LA REGLA DE PROTOCOLOS CLAROS, revisada antes de fundir nada: un
        // ejercicio al que le falte alguna de las seis no se prescribe. Medio
        // protocolo no es un protocolo, es una lista de nombres — que es lo
        // que Manu reportó del PDF.
        const pc = validarProtocoloClaro(salida, { dosisPorFase: DOSIS_FASE });
        const r = fusionarPlanConIA(acumulado, salida, regs, region, analisis?._validacion || null);
        acumulado = r.plan; cambios += r.cambios;
        fantasmas = [...fantasmas, ...r.fantasmas];
        avisos = [...avisos, ...r.avisos, ...pc.problemas, ...pc.avisos];
      }
      setFusion({ plan: acumulado, cambios, fantasmas, avisos });
      setPaso(2);
    } catch (e) {
      // Si se cortó en la región 2, lo de la región 1 YA ESTÁ HECHO: se
      // muestra en lugar de tirarlo. Perder trabajo bueno por un error
      // posterior es lo que hace que nadie vuelva a tocar el botón.
      if (cambios > 0) {
        setFusion({ plan: acumulado, cambios, fantasmas,
          avisos: [...avisos, `Se cortó en "${enCurso}": ${e.message} — lo de las regiones anteriores quedó hecho.`] });
        setPaso(2);
      } else setError(e.message);
    }
    finally { setLoading(false); setProgreso(null); }
  };

  const COLOR_PROB = { alta:R, 'moderada-alta':AM, moderada:'#CA8A04', baja:G3 };

  if (!show) return (
    <button onClick={()=>setShow(true)}
      style={{...as.btn(),width:'100%',justifyContent:'center',marginTop:9,marginBottom:4}}>
      🩺 Razonar el caso y mejorar este plan con la IA
    </button>
  );

  return (
    <div style={{...as.card,marginTop:9,marginBottom:9}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:3}}>
        <div style={{fontSize:12,fontWeight:800,color:AI}}>
          🩺 Razonamiento clínico — paso {paso} de 2: {paso===1?'el caso':'los ejercicios y los criterios'}
        </div>
        <button onClick={()=>{setShow(false);setAnalisis(null);setFusion(null);setError(null);setPaso(1);}}
          style={as.btnOutline}>✕</button>
      </div>
      <div style={{fontSize:10,color:G4,marginBottom:9}}>
        {paso===1
          ? `Lee la evaluación completa con sus pruebas, su sensibilidad y su especificidad. El plazo, las fases y las semanas los decidió el motor según el tejido: eso no se toca.`
          : `Los ejercicios salen de tu biblioteca de rehabilitación y los criterios vienen con umbral medible.`}
      </div>

      {!resumenDeterminista && (
        <div style={{background:'#FEF3C7',border:'1px solid #FCD34D',borderRadius:6,padding:'8px 10px',fontSize:11,marginBottom:8}}>
          ⚠ No hay evaluación cargada: sin eso la IA no tiene de dónde razonar.
        </div>
      )}

      {error && (
        <div style={{background:'#FEF2F2',border:'1px solid #FCA5A5',borderRadius:6,padding:'8px 10px',fontSize:11,color:R,marginBottom:8}}>
          <strong>Error:</strong> {error}
          <br/><button onClick={paso===1?analizar:mejorar} style={{...as.btn(R),marginTop:5,fontSize:10}}>Reintentar</button>
        </div>
      )}

      {loading && (
        <div>
          <Spinner msg={paso===1
            ? 'Interpretando hallazgos y rankeando hipótesis...'
            : progreso
              ? `Región ${progreso.i} de ${progreso.de}${progreso.region?` · ${progreso.region}`:''} — eligiendo ejercicios y midiendo criterios...`
              : 'Preparando...'} esperado={paso===1?60:40}/>
        </div>
      )}

      {/* ─── PASO 1 ──────────────────────────────────────────────────────── */}
      {!loading && paso===1 && !analisis && resumenDeterminista && (
        <div style={{display:'flex',gap:7}}>
          <button onClick={analizar} style={{...as.btn(),flex:1,justifyContent:'center'}}>
            ✨ Analizar el caso — {regs.length} región(es)
          </button>
          {/* Se puede saltear: a veces el caso está claro y solo se quieren los
              ejercicios y los criterios medibles. */}
          <button onClick={mejorar} style={{...as.btnOutline,fontSize:10}}>
            Saltear y solo mejorar el plan →
          </button>
        </div>
      )}

      {!loading && paso===1 && analisis && (
        <div>
          {(analisis.no_dejar_pasar||[]).length>0 && (
            <div style={{background:'#FEF2F2',border:`2px solid ${R}`,borderRadius:7,padding:'10px 12px',marginBottom:9}}>
              <div style={{fontSize:11,fontWeight:800,color:R,marginBottom:5}}>⚠ NO DEJAR PASAR — antes de tratar</div>
              {analisis.no_dejar_pasar.map((x,i)=>(
                <div key={i} style={{marginBottom:5,fontSize:11}}>
                  <div style={{fontWeight:700}}>{x.que}</div>
                  <div style={{color:G4,fontSize:10}}>{x.por_que}</div>
                  <div style={{color:R,fontSize:10,fontWeight:700}}>→ Derivar si: {x.derivar_si}</div>
                </div>
              ))}
            </div>
          )}

          {analisis.lectura_global && (
            <div style={{background:WH,border:`1px solid ${AI_BORDER}`,borderRadius:7,padding:'9px 11px',marginBottom:9}}>
              <div style={{fontSize:9,color:G3,textTransform:'uppercase',letterSpacing:'.04em',fontWeight:700,marginBottom:3}}>Lectura global</div>
              <div style={{fontSize:11,lineHeight:1.6}}>{analisis.lectura_global}</div>
            </div>
          )}

          {(analisis.interpretacion||[]).map((s,i)=>(
            <div key={i} style={{background:WH,borderRadius:6,padding:'7px 10px',marginBottom:5,borderLeft:`3px solid ${AI}`}}>
              <div style={{fontSize:11,fontWeight:800,marginBottom:2}}>{s.sistema}</div>
              {(s.hallazgos||[]).map((h,j)=><div key={j} style={{fontSize:10,color:G4}}>· {h}</div>)}
              {s.lectura && <div style={{fontSize:10,marginTop:3,fontStyle:'italic',color:'#1D4ED8',lineHeight:1.5}}>{s.lectura}</div>}
            </div>
          ))}

          {(analisis.hipotesis||[]).map((h,i)=>(
            <div key={i} style={{background:WH,borderRadius:6,padding:'8px 11px',marginBottom:5,border:`1px solid ${G2}`}}>
              <div style={{display:'flex',gap:7,alignItems:'center',marginBottom:3}}>
                <span style={{background:COLOR_PROB[h.probabilidad]||G3,color:WH,fontSize:8,fontWeight:800,padding:'2px 7px',borderRadius:99,textTransform:'uppercase'}}>{h.probabilidad}</span>
                <span style={{fontSize:11,fontWeight:800}}>{h.n}. {h.titulo}</span>
              </div>
              {h.fundamento && <div style={{fontSize:10,color:G4,marginBottom:3,lineHeight:1.5}}>{h.fundamento}</div>}
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,fontSize:9}}>
                <div>
                  <div style={{color:GN,fontWeight:700}}>A favor</div>
                  {(h.a_favor||[]).map((x,j)=><div key={j} style={{color:G4}}>+ {x}</div>)}
                </div>
                <div>
                  <div style={{color:AM,fontWeight:700}}>En contra / falta</div>
                  {(h.en_contra||[]).map((x,j)=><div key={j} style={{color:G4}}>− {x}</div>)}
                </div>
              </div>
              {(h.como_confirmar||[]).length>0 && (
                <div style={{marginTop:4,fontSize:9,background:'#EFF6FF',borderRadius:4,padding:'4px 7px'}}>
                  <strong style={{color:'#1D4ED8'}}>Para confirmarla:</strong> {h.como_confirmar.join(' · ')}
                </div>
              )}
            </div>
          ))}

          {analisis.fase0?.necesaria && (
            <div style={{background:'#EFF6FF',border:'1px solid #93C5FD',borderRadius:7,padding:'9px 11px',marginBottom:9}}>
              <div style={{fontSize:11,fontWeight:800,color:'#1D4ED8',marginBottom:2}}>
                🔍 Fase 0 — confirmación clínica ({analisis.fase0.sesiones} sesión{analisis.fase0.sesiones>1?'es':''})
              </div>
              <div style={{fontSize:10,color:G4,marginBottom:4}}>{analisis.fase0.por_que}</div>
              {(analisis.fase0.bateria||[]).map((b,i)=>(
                <div key={i} style={{fontSize:10}}><strong>{b.area}:</strong> {(b.pruebas||[]).join(', ')}</div>
              ))}
            </div>
          )}

          {(analisis.faltantes_evaluacion||[]).length>0 && (
            <div style={{background:'#FEF3C7',border:'1px solid #FCD34D',borderRadius:7,padding:'8px 11px',marginBottom:9}}>
              <div style={{fontSize:10,fontWeight:800,color:AM,marginBottom:3}}>📋 Falta en la evaluación</div>
              {analisis.faltantes_evaluacion.map((f,i)=>(
                <div key={i} style={{fontSize:10}}><strong>{f.que}</strong> <span style={{color:G4}}>— {f.por_que}</span></div>
              ))}
            </div>
          )}

          {analisis.advertencia && (
            <div style={{fontSize:9,color:G4,fontStyle:'italic',marginBottom:9,padding:'6px 9px',background:G1,borderRadius:5}}>
              {analisis.advertencia}
            </div>
          )}

          <div style={{display:'flex',gap:7}}>
            <button onClick={analizar} style={{...as.btnOutline,fontSize:10}}>↻ Reanalizar</button>
            <button onClick={mejorar} style={{...as.btn(),flex:1,justifyContent:'center'}}>
              ✓ Con este análisis, mejorar el plan →
            </button>
          </div>
        </div>
      )}

      {/* ─── PASO 2 ──────────────────────────────────────────────────────── */}
      {!loading && paso===2 && fusion && (
        <div>
          <div style={{background:fusion.cambios?'#DCFCE7':'#FEF3C7',borderRadius:7,padding:'9px 11px',marginBottom:9,fontSize:11,fontWeight:700,
            color:fusion.cambios?GN:AM}}>
            {fusion.cambios
              ? `Mejoró ${fusion.cambios} fase(s): ejercicios elegidos de tu biblioteca y criterios con umbral medible.`
              : 'No se pudo mejorar ninguna fase. El plan queda como lo armó el motor.'}
          </div>

          {fusion.fantasmas.length>0 && (
            <div style={{background:'#FEF2F2',border:`1px solid ${R}`,borderRadius:6,padding:'8px 10px',marginBottom:9,fontSize:10,color:R}}>
              <strong>{fusion.fantasmas.length} ejercicio(s) que la IA nombró no existen en la biblioteca</strong> y se descartaron:
              {' '}{fusion.fantasmas.map(f=>`${f.id} (${f.region}/${f.fase})`).join(', ')}
            </div>
          )}

          {fusion.avisos.length>0 && (
            <div style={{background:'#FEF3C7',borderRadius:6,padding:'8px 10px',marginBottom:9,fontSize:10,color:AM}}>
              {fusion.avisos.map((a,i)=><div key={i}>· {a}</div>)}
            </div>
          )}

          {/* Lo que va a quedar en el plan, fase por fase */}
          {(fusion.plan.fases_detalle||[]).map((d,i)=>(
            <div key={i} style={{marginBottom:9}}>
              <div style={{fontSize:11,fontWeight:800,marginBottom:4}}>{d.region}{d.tejido?` · ${d.tejido}`:''}</div>
              {(d.fases||[]).map((f,j)=>(
                <div key={j} style={{background:WH,borderRadius:6,padding:'8px 10px',marginBottom:5,borderLeft:`3px solid ${AI}`}}>
                  <div style={{display:'flex',justifyContent:'space-between'}}>
                    <span style={{fontSize:10,fontWeight:800}}>{f.label}</span>
                    <span style={{fontSize:9,color:G3}}>sem {f.semanaDesde}–{f.semanaHasta}</span>
                  </div>
                  {f.porque && <div style={{fontSize:9,color:'#1D4ED8',fontStyle:'italic',marginTop:2}}>{f.porque}</div>}
                  {(f.ejercicios||[]).map((e,k)=>(
                    <div key={k} style={{fontSize:9,color:G4,marginTop:2}}>
                      · {e.nombre} <strong style={{color:AI}}>{e.param}</strong>
                      {e.notas?<span style={{color:'#1D4ED8'}}> · {e.notas}</span>:null}
                      {e.origen!=='ia'?<span style={{color:G3}}> (del catálogo)</span>:null}
                    </div>
                  ))}
                  {(f.criterios||[]).filter(c=>c&&c.umbral!==undefined).length>0 && (
                    <div style={{marginTop:5,background:'#EFF6FF',borderRadius:4,padding:'4px 7px'}}>
                      <div style={{fontSize:8,color:'#1D4ED8',fontWeight:800,textTransform:'uppercase'}}>Para salir de esta fase</div>
                      {f.criterios.filter(c=>c&&c.umbral!==undefined).map((c,k)=>(
                        <div key={k} style={{fontSize:9,color:'#1D4ED8'}}>
                          → {c.que} <strong>{c.operador} {c.umbral}</strong>
                          {c.porque?<span style={{opacity:.75}}> · {c.porque}</span>:null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}

          {(fusion.plan.faltan_en_biblioteca||[]).length>0 && (
            <div style={{background:'#FEF3C7',border:'1px solid #FCD34D',borderRadius:7,padding:'8px 11px',marginBottom:9}}>
              <div style={{fontSize:10,fontWeight:800,color:AM,marginBottom:3}}>📚 Le faltó en la biblioteca</div>
              <div style={{fontSize:9,color:G4,marginBottom:3}}>No los inventó dentro del plan. Agregalos a Rehab si los querés usar.</div>
              {fusion.plan.faltan_en_biblioteca.map((x,i)=>(
                <div key={i} style={{fontSize:10}}>· <strong>{x.nombre}</strong> — {x.para_que} <span style={{color:G3}}>({x.region}/{x.fase})</span></div>
              ))}
            </div>
          )}

          {fusion.plan.dosis_fuera_de_sesion && (
            <div style={{background:WH,borderRadius:6,padding:'8px 10px',marginBottom:5,border:`1px solid ${G2}`}}>
              <div style={{fontSize:9,color:G3,fontWeight:700,textTransform:'uppercase',marginBottom:2}}>Fuera de la sesión</div>
              <div style={{fontSize:10,color:G4,lineHeight:1.5}}>{fusion.plan.dosis_fuera_de_sesion}</div>
            </div>
          )}

          {(fusion.plan.educacion_paciente||[]).length>0 && (
            <div style={{background:WH,borderRadius:6,padding:'8px 10px',marginBottom:9,border:`1px solid ${G2}`}}>
              <div style={{fontSize:9,color:G3,fontWeight:700,textTransform:'uppercase',marginBottom:2}}>Para explicarle al paciente</div>
              {fusion.plan.educacion_paciente.map((x,i)=><div key={i} style={{fontSize:10,color:G4}}>· {x}</div>)}
            </div>
          )}

          <div style={{display:'flex',gap:7}}>
            <button onClick={()=>setPaso(1)} style={{...as.btnOutline,fontSize:10}}>← Volver</button>
            <button onClick={mejorar} style={{...as.btnOutline,fontSize:10}}>↻ Rehacer</button>
            <button
              onClick={()=>{
                // El análisis viaja con el plan para que el informe lo imprima.
                onPlanMejorado && onPlanMejorado({
                  ...fusion.plan,
                  propuesta_ia:{ analisis, fusionado_el:new Date().toISOString(),
                                 fases_mejoradas:fusion.cambios, descartados:fusion.fantasmas },
                });
                setShow(false);
              }}
              disabled={!fusion.cambios}
              style={{...as.btn(fusion.cambios?GN:G3),flex:1,justifyContent:'center',
                cursor:fusion.cambios?'pointer':'not-allowed'}}>
              {fusion.cambios?'✓ Usar este plan mejorado':'No hay nada que aplicar'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── MÓDULO 3: GENERADOR DE PLAN NUTRICIONAL ─────────────────────────────────
export function AIGeneradorNutricion({ cliente, objetivoNut, todosAlimentos, reglas = [], historial = [], perfil = null, entrenamiento = '', onApply }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult]   = useState(null);
  const [error, setError]     = useState(null);
  const [instrucciones, setInstrucciones] = useState("");
  const [show, setShow]       = useState(false);
  const [diasTarget, setDiasTarget] = useState('3');

  const generar = async () => {
    setLoading(true); setError(null); setResult(null);
    try {
      // Antes se mandaban solo los primeros 100 de ~190 alimentos: los otros
      // 90 eran invisibles para la IA y nunca los podía proponer, sin que
      // nada lo dijera. Ahora van todos, con un formato más compacto para
      // que el prompt no crezca: se quitan las unidades repetidas y las
      // etiquetas, que la IA infiere del encabezado.
      const alimentosList =
        'id|nombre|prot|carb|gras|kcal (por 100 g)\n' +
        todosAlimentos
          .map(a => `${a.id}|${a.nombre}|${a.proteinas}|${a.carbos}|${a.grasas}|${a.calorias}`)
          .join("\n");

      const prompt = `Generá un plan nutricional semanal en JSON para este cliente de ACTIVA Fitness Club:

Cliente: ${cliente?.nombre} ${cliente?.apellido}
Perfil: ${perfil ? `${perfil.sexo==='F'?'Mujer':'Hombre'}, ${perfil.edad||'?'} años, ${perfil.peso||'?'} kg, ${perfil.talla||'?'} cm, nivel de actividad ${perfil.actividad||'?'}` : 'no detallado'}
Objetivo: ${objetivoNut?.label || "mantenimiento"}
Calorías target: ${objetivoNut?.kcal || 2000} kcal/día
Proteínas: ${objetivoNut?.prot_g || 150}g · Carbos: ${objetivoNut?.carb_g || 200}g · Grasas: ${objetivoNut?.gras_g || 70}g
Nivel de entrenamiento: ${cliente?.nivel?.toUpperCase() || "activo"}
Plan de entrenamiento que está cursando: ${entrenamiento || "sin plan de entrenamiento activo registrado"}
Instrucciones especiales: ${instrucciones || "ninguna"}
${ctxReglas(reglas,'nutricion')}${ctxHistorial(historial,'PLANES NUTRICIONALES PREVIOS DE ESTE CLIENTE')}
Considerá el plan de entrenamiento al distribuir macros: más carbohidratos y energía en los días/sesiones de mayor carga, prioridad de proteína en torno al entrenamiento, y coherencia entre el gasto del plan y las calorías target.
IMPORTANTE: Usá SOLO alimentos de esta lista (ID exacto):
${alimentosList}

Generá menús para ${diasTarget} días. Respondé ÚNICAMENTE con este JSON:

REGLAS DEL FORMATO (si no se cumplen, el plan no se puede aplicar):
- "dia" debe ser uno de estos valores EXACTOS, con tilde: Lunes, Martes, Miércoles, Jueves, Viernes, Sábado, Domingo. No uses "Día 1" ni minúsculas.
- "alimentoId" debe ser un ID EXACTO de la lista de arriba. No inventes IDs ni uses el nombre del alimento.
- "dias" va en la raíz del JSON, no anidado dentro de otra clave.
- Las comidas van dentro de "comidas", no sueltas en el día.

{
  "titulo": "nombre del plan",
  "resumen": "descripción breve (1 línea)",
  "dias": [
    {
      "dia": "Lunes",
      "comidas": {
        "desayuno":    [{"alimentoId": "id_exacto", "gramos": 150}],
        "colacion_am": [{"alimentoId": "id_exacto", "gramos": 100}],
        "almuerzo":    [{"alimentoId": "id_exacto", "gramos": 200}],
        "merienda":    [{"alimentoId": "id_exacto", "gramos": 150}],
        "cena":        [{"alimentoId": "id_exacto", "gramos": 200}]
      }
    }
  ],
  "consejos": ["consejo 1", "consejo 2", "consejo 3"],
  "razonamiento": "justificación nutricional (2-3 líneas)"
}`;

      const data = await callClaude(prompt, 8000, 'nutricion');
      setResult(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  if (!show) return (
    <button onClick={()=>setShow(true)} style={{...as.btn(),marginBottom:8,width:'100%',justifyContent:'center'}}>
      🤖 Generar plan con IA
    </button>
  );

  return (
    <div style={{...as.card,marginBottom:12}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
        <div style={{fontSize:13,fontWeight:800,color:AI}}>🤖 Asistente IA — Plan nutricional</div>
        <button onClick={()=>{setShow(false);setResult(null);setError(null);}} style={as.btnOutline}>✕</button>
      </div>
      <div style={{fontSize:11,color:G4,marginBottom:8}}>
        Genera menús diarios completos usando la base de alimentos del sistema, respetando los macros calculados con Mifflin-St Jeor.
      </div>
      <div style={{display:'grid',gridTemplateColumns:'2fr 1fr',gap:6,marginBottom:8}}>
        <div>
          <span style={as.lbl}>Instrucciones / preferencias</span>
          <input value={instrucciones} onChange={e=>setInstrucciones(e.target.value)}
            placeholder="Ej: sin gluten, no le gusta el pescado, vegetariano..."
            style={as.inp}/>
        </div>
        <div>
          <span style={as.lbl}>Días a generar</span>
          <select value={diasTarget} onChange={e=>setDiasTarget(e.target.value)} style={{...as.inp,cursor:'pointer'}}>
            {['3','4','5','7'].map(d=><option key={d} value={d}>{d} días</option>)}
          </select>
        </div>
      </div>
      {objetivoNut&&(
        <div style={{background:WH,border:`1px solid ${AI_BORDER}`,borderRadius:5,padding:'6px 10px',marginBottom:8,display:'flex',gap:12,flexWrap:'wrap',fontSize:10}}>
          <span>🎯 <strong>{objetivoNut.label}</strong></span>
          <span>🔥 <strong>{objetivoNut.kcal} kcal</strong></span>
          <span>💪 P:{objetivoNut.prot_g}g</span>
          <span>🌾 C:{objetivoNut.carb_g}g</span>
          <span>🥑 G:{objetivoNut.gras_g}g</span>
        </div>
      )}
      {!loading&&!result&&(
        <button onClick={generar} style={{...as.btn(),width:'100%',justifyContent:'center'}}>
          ✨ Generar {diasTarget} días de menús
        </button>
      )}
      {loading&&<Spinner msg={`Generando ${diasTarget} días de menús personalizados...`} esperado={60}/>}
      {error&&<div style={{background:'#FEF2F2',border:'1px solid #FCA5A5',borderRadius:6,padding:'8px 10px',fontSize:11,color:'#DC2626'}}><strong>Error:</strong> {error}<br/><button onClick={generar} style={{...as.btn(R),marginTop:5,fontSize:10}}>Reintentar</button></div>}
      {result&&(
        <div>
          <div style={{background:WH,border:`1px solid ${AI_BORDER}`,borderRadius:7,padding:'10px 12px',marginBottom:8}}>
            <div style={{fontSize:12,fontWeight:700,color:AI,marginBottom:2}}>{result.titulo}</div>
            <div style={{fontSize:11,color:G4,marginBottom:6}}>{result.resumen}</div>
            {result.dias?.map((dia,i)=>(
              <div key={i} style={{padding:'6px 8px',background:i%2===0?G1:WH,borderRadius:5,marginBottom:3}}>
                <div style={{fontSize:11,fontWeight:700,color:AI,marginBottom:2}}>{dia.dia}</div>
                {Object.entries(dia.comidas||{}).map(([comida,items])=>(
                  <div key={comida} style={{fontSize:9,color:G4,marginLeft:8}}>
                    <span style={{fontWeight:700,color:G3,textTransform:'uppercase',marginRight:4}}>{comida}:</span>
                    {items?.map((it,j)=>{
                      const al=todosAlimentos.find(a=>a.id===it.alimentoId);
                      return <span key={j} style={{marginRight:4}}>{al?al.nombre:it.alimentoId} ({it.gramos}g)</span>;
                    })}
                  </div>
                ))}
              </div>
            ))}
            {result.consejos?.length>0&&(
              <div style={{marginTop:6,background:'#EFF6FF',borderRadius:5,padding:'6px 8px',fontSize:10}}>
                <strong style={{color:'#1D4ED8'}}>💡 Consejos:</strong>
                {result.consejos.map((c,i)=><div key={i} style={{color:'#1D4ED8',marginTop:2}}>→ {c}</div>)}
              </div>
            )}
            {result.razonamiento&&<div style={{marginTop:6,background:'#F5F3FF',borderRadius:5,padding:'6px 8px',fontSize:10,color:G4,borderLeft:`3px solid ${AI}`}}><strong>💡 Razonamiento nutricional:</strong> {result.razonamiento}</div>}
          </div>
          <div style={{display:'flex',gap:6}}>
            <button onClick={()=>{onApply(result);setResult(null);setShow(false);}} style={{...as.btn(GN),flex:2}}>✅ Aplicar plan</button>
            <button onClick={generar} style={{...as.btnOutline,flex:1}}>🔄 Regenerar</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── MÓDULO 4: ANÁLISIS DE EVALUACIÓN → SUGERENCIA DE FASE/MÉTODO/EJERCICIOS ──
// Lee los datos de una evaluación (gym o fisio) y sugiere ubicación metodológica.
export function AIAnalisisEvaluacion({ tipo, datos, reglas = [], onApply, onResult }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult]   = useState(null);
  const [error, setError]     = useState(null);
  const [show, setShow]       = useState(false);

  const generar = async () => {
    setLoading(true); setError(null); setResult(null);
    try {
      const contexto = tipo === "fisio"
        ? `EVALUACIÓN FISIOTERAPÉUTICA
Paciente: ${datos.nombre || ""} ${datos.apellido || ""}
Región afectada: ${datos.region || "no registrada"}
Diagnóstico PT: ${datos.diagnostico || "no registrado"}
EVA actual: ${datos.eva ?? "no registrado"}/10
ROM / movilidad: ${datos.rom || "no registrado"}
Fuerza (MRC): ${datos.fuerza || "no registrado"}
Hallazgos screening: ${datos.screening || "no registrado"}
Antropometría: ${datos.antropometria || "no registrada"}
Objetivos: ${datos.objetivos || "no especificados"}
Tiempo de evolución: ${datos.evolucion || "no registrado"}`
        : `EVALUACIÓN FUNCIONAL DE GIMNASIO
Cliente: ${datos.nombre || ""} ${datos.apellido || ""}

▸ OBJETIVO declarado: ${datos.objetivo || "no registrado"}
▸ Experiencia previa: ${datos.experiencia || "no registrada"}
▸ Nivel actual asignado: ${datos.nivel || "no asignado"} · Semáforo: ${datos.semaforo || "pendiente"}

▸ MEDICIONES CORPORALES (antropometría): ${datos.antropometria || "NO REGISTRADA"}

▸ ÁNGULOS / MOVILIDAD ARTICULAR: ${datos.movilidad || "NO REGISTRADA"}
▸ POSTURA (por segmento): ${datos.postura || "NO REGISTRADA"}
▸ CONTROL MOTOR (patrones): ${datos.controlMotor || "no registrado"}
▸ BALANCE DINÁMICO (Y-Balance): ${datos.yBalance || "no registrado"}

▸ CAPACIDADES FÍSICAS (PVFI): ${datos.capacidades || "sin tests"} · Semáforo PVFI: ${datos.pvfiNivel || "no asignado"}
▸ POTENCIA Y SALTOS (solo si es deportista): ${datos.potencia || "no registrada"}
▸ TESTS DE FUERZA (1RM y ratios): ${datos.tests || "sin tests"}

▸ SALUD / SCREENING: ${datos.screening || "no registrado"}
▸ BANDERAS CLÍNICAS: ${datos.banderas || "sin banderas"}
▸ RESTRICCIONES (filtro de ejercicios): ${datos.restriccionesEstructuradas || "ninguna"}${datos.restricciones && datos.restricciones!=='ninguna' ? ` · Otras: ${datos.restricciones}` : ''}`;

      const fases = tipo === "fisio"
        ? "RESTAURA (rehabilitación aguda), ACTIVA (reintegración), POTENCIA (desarrollo de capacidad), RINDE (mantenimiento/rendimiento)"
        : "RESTAURA (rehab/dolor presente), ACTIVA (reacondicionamiento base), POTENCIA (desarrollo de fuerza/hipertrofia), RINDE (rendimiento/mantenimiento)";

      const metodologiasPorFase = ['restaura','activa','potencia','rinde'].map(fase=>{
        const compatibles=periodizacionesPorFase(fase);
        const lista=compatibles.length>0?compatibles.map(p=>p.nombre).join(', '):'(ninguna — en RESTAURA no se asigna periodización de fuerza, el plan es el protocolo clínico de rehab)';
        return `- ${fase}: ${lista}`;
      }).join('\n');

      // ─── CAPA DETERMINISTA ────────────────────────────────────────────
      // Todo lo aritmético lo calcula motor.js antes de llegar acá. La IA no
      // vuelve a hacer una sola cuenta: solo interpreta banderas ya resueltas.
      // Sin esto había que auditar cada número antes de confiar en el texto, y
      // auditar cuentas ajenas cuesta casi lo mismo que hacerlas.
      const bloqueDet = datos.deterministico
        ? `\n${'='.repeat(64)}\nMÉTRICAS YA CALCULADAS POR EL SISTEMA — SON DEFINITIVAS\n${'='.repeat(64)}\n${datos.deterministico}\n${'='.repeat(64)}\n\nREGLAS SOBRE ESTE BLOQUE (no negociables):\n1. NO recalcules ninguno de estos valores. Ya están verificados.\n2. NO contradigas el VEREDICTO DE AVANCE ni el estado de cada criterio.\n3. "sin medir" significa MEDICIÓN PENDIENTE, nunca "mal resultado". No lo\n   trates como déficit ni lo uses para justificar una fase más baja.\n4. Si un dato del bloque difiere de los datos crudos de abajo, MANDA EL BLOQUE.\n5. Los datos crudos de abajo son contexto cualitativo para redactar mejor,\n   no una fuente alternativa de números.\n`
        : '';

      const prompt = `Analizá esta evaluación y sugerí dónde ubicar a la persona dentro del Método Activa Integra.
${bloqueDet}
${contexto}

Fases disponibles: ${fases}

Metodologías de planificación válidas POR FASE (la metodología sugerida DEBE pertenecer a la lista de la fase que elijas — nunca mezcles una metodología de otra fase):
${metodologiasPorFase}
${ctxReglas(reglas,'evaluacion')}
Respondé ÚNICAMENTE con este JSON:
{
  "interpretacion": "síntesis integradora de 3-4 líneas que cruza objetivo + cuerpo + movilidad + fuerza, no una lista",
  "analisis_objetivos": "relación entre lo que la persona busca y lo que la evaluación muestra: ¿el objetivo es realista hoy?, ¿qué hay que resolver antes? (2-3 líneas)",
  "analisis_corporal": "lectura de las mediciones corporales: IMC, % graso, perímetros y ratio cintura/cadera si están; qué implican para el objetivo (2-3 líneas). Si dice NO REGISTRADA, indicá que falta el dato",
  "analisis_movilidad": "lectura de los ángulos de movilidad y la postura: qué articulaciones están limitadas o con dolor, asimetrías relevantes y cómo condicionan los ejercicios (2-3 líneas). Si dice NO REGISTRADA, indicá que falta el dato",
  "deficiencias_funcionales": ["déficit funcional concreto detectado (control motor, postura, balance, movilidad) con su implicancia"],
  "deficiencias_fuerza": ["déficit de fuerza concreto: grupo/patrón débil según tests 1RM, ratios o PVFI, con referencia al valor"],
  "fase_sugerida": "restaura|activa|potencia|rinde",
  "fase_justificacion": "por qué esta fase, citando los datos que la fundamentan (2 líneas)",
  "metodologia_sugerida": "nombre exacto de una metodología de la lista correspondiente a fase_sugerida (si fase_sugerida es restaura, dejá este campo vacío)",
  "periodizacion_id": "el ID de esa metodología, EXACTO, uno de: lineal | dup | bloque | atr | conjugado | hst | triphasic | fitness_general | perdida_grasa. Vacío si fase_sugerida es restaura. Este campo es el que el sistema usa para asignarla: si no lo mandás, la asignación depende de interpretar el nombre.",
  "metodologia_justificacion": "por qué este sistema para este caso (2 líneas)",
  "prioridades": ["en orden, qué atacar primero según lo que más limita hoy"],
  "ejercicios_base": [
    {"nombre": "ejercicio", "razon": "qué déficit o capacidad puntual ataca en ESTE cliente"}
  ],
  "precauciones": "consideraciones de seguridad concretas, integrando banderas, dolor y restricciones",
  "objetivos_sugeridos": ["objetivo 1", "objetivo 2", "objetivo 3"],
  "falta_medir": ["medición pendiente y por qué importa para decidir"]
}

Incluí 4-6 ejercicios base y 2-4 ítems en cada lista de deficiencias y prioridades (si no hay déficit en un eje, devolvé lista vacía).

INSTRUCCIONES CRÍTICAS:
- Analizá TODOS los ejes provistos: objetivo, mediciones corporales, ángulos de movimiento/postura, control motor/balance, capacidades físicas y fuerza. Cada campo de análisis debe referirse a los valores concretos del cliente, nunca genérico.
- Conectá los déficits con el objetivo: si el objetivo choca con una limitación (ej. quiere hipertrofia de hombro pero tiene flexión de hombro limitada o restricción overhead), decilo explícitamente y ponelo en prioridades.
- Solo declarás un dato ausente si el texto dice literalmente "NO REGISTRADA", "NO HAY", "no registrado" o "sin tests". No asumas ausencia de lo que sí está.
- Usá los grados exactos cuando estén informados y la escala (Óptimo/Limitado/Muy limitado/Dolor) para fundamentar movilidad; usá 1RM, ratios (×peso corporal) y PVFI para fundamentar fuerza. "Dolor" en cualquier movimiento es una precaución obligatoria.
- Una bandera roja obliga a derivación y a fase RESTAURA con precaución explícita, sin importar la fuerza. Las restricciones (impacto/overhead/carga axial) deben respetarse en los ejercicios sugeridos.
- Coherencia: no mandes a RESTAURA a alguien con fuerza Intermedia/Avanzada y movilidad normal salvo dolor/lesión/bandera; no mandes a POTENCIA/RINDE a alguien con déficits funcionales marcados o semáforo PVFI rojo.
- Si hay bloque de MÉTRICAS YA CALCULADAS, tu "fase_sugerida" debe ser coherente con su VEREDICTO DE AVANCE. Si el veredicto dice que no avanza o que faltan datos, no sugieras la fase siguiente.
- En "falta_medir" listá SOLO lo que el bloque marca como "sin medir" o los datos crudos declaran ausentes. Si no falta nada, devolvé lista vacía. Nunca inventes mediciones pendientes.
- Escribí en español rioplatense (voseo), directo y sin relleno. Nada de "es importante destacar" ni frases de transición vacías.`;

      const data = await callClaude(prompt, 3200, 'analisis_evaluacion');
      setResult(data);
      onResult && onResult(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  if (!show) return (
    <button onClick={()=>{setShow(true);generar();}} style={{...as.btn(),width:'100%',justifyContent:'center',marginTop:8}}>
      🤖 Analizar evaluación con IA — sugerir fase, método y ejercicios
    </button>
  );

  return (
    <div style={{...as.card,marginTop:10}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
        <div style={{fontSize:13,fontWeight:800,color:AI}}>🤖 Análisis IA de la evaluación</div>
        <button onClick={()=>{setShow(false);setResult(null);setError(null);}} style={as.btnOutline}>✕</button>
      </div>
      {loading&&<Spinner msg="Analizando evaluación y sugiriendo ubicación metodológica..." esperado={95}/>}
      {error&&<div style={{background:'#FEF2F2',border:'1px solid #FCA5A5',borderRadius:6,padding:'8px 10px',fontSize:11,color:'#DC2626'}}><strong>Error:</strong> {error}<br/><button onClick={generar} style={{...as.btn(R),marginTop:5,fontSize:10}}>Reintentar</button></div>}
      {result&&(
        <div>
          <div style={{background:WH,border:`1px solid ${AI_BORDER}`,borderRadius:7,padding:'12px 14px',marginBottom:8}}>
            <div style={{fontSize:10,fontWeight:700,color:G3,textTransform:'uppercase',marginBottom:4}}>Interpretación</div>
            <div style={{fontSize:11,color:G4,lineHeight:1.5,marginBottom:10}}>{result.interpretacion}</div>

            {(result.analisis_objetivos||result.analisis_corporal||result.analisis_movilidad)&&(
              <div style={{display:'flex',flexDirection:'column',gap:6,marginBottom:10}}>
                {result.analisis_objetivos&&<div style={{background:'#EFF6FF',borderRadius:6,padding:'7px 10px'}}><div style={{fontSize:9,fontWeight:700,color:'#1D4ED8',textTransform:'uppercase',marginBottom:2}}>🎯 Objetivos vs. evaluación</div><div style={{fontSize:10.5,color:G4,lineHeight:1.45}}>{result.analisis_objetivos}</div></div>}
                {result.analisis_corporal&&<div style={{background:'#F0FDF4',borderRadius:6,padding:'7px 10px'}}><div style={{fontSize:9,fontWeight:700,color:'#15803D',textTransform:'uppercase',marginBottom:2}}>📏 Mediciones corporales</div><div style={{fontSize:10.5,color:G4,lineHeight:1.45}}>{result.analisis_corporal}</div></div>}
                {result.analisis_movilidad&&<div style={{background:'#FEF6F0',borderRadius:6,padding:'7px 10px'}}><div style={{fontSize:9,fontWeight:700,color:'#C2410C',textTransform:'uppercase',marginBottom:2}}>🦴 Ángulos y movilidad</div><div style={{fontSize:10.5,color:G4,lineHeight:1.45}}>{result.analisis_movilidad}</div></div>}
              </div>
            )}

            {(result.deficiencias_funcionales?.length>0||result.deficiencias_fuerza?.length>0)&&(
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:10}}>
                <div style={{background:'#FFF9EC',borderRadius:6,padding:'8px 10px',border:'1px solid #FCD34D'}}>
                  <div style={{fontSize:9,fontWeight:700,color:'#92400E',textTransform:'uppercase',marginBottom:3}}>Déficits funcionales</div>
                  {result.deficiencias_funcionales?.length>0?result.deficiencias_funcionales.map((d,i)=><div key={i} style={{fontSize:10,color:'#78350F',marginBottom:2}}>• {d}</div>):<div style={{fontSize:10,color:G3}}>Sin déficits marcados</div>}
                </div>
                <div style={{background:'#FEF2F2',borderRadius:6,padding:'8px 10px',border:'1px solid #FCA5A5'}}>
                  <div style={{fontSize:9,fontWeight:700,color:'#991B1B',textTransform:'uppercase',marginBottom:3}}>Déficits de fuerza</div>
                  {result.deficiencias_fuerza?.length>0?result.deficiencias_fuerza.map((d,i)=><div key={i} style={{fontSize:10,color:'#7F1D1D',marginBottom:2}}>• {d}</div>):<div style={{fontSize:10,color:G3}}>Sin déficits marcados</div>}
                </div>
              </div>
            )}

            {result.prioridades?.length>0&&(
              <div style={{background:'#1A1A1A',borderRadius:6,padding:'8px 11px',marginBottom:10}}>
                <div style={{fontSize:9,fontWeight:700,color:'#FCA5A5',textTransform:'uppercase',marginBottom:4}}>🔢 Prioridades (en orden)</div>
                {result.prioridades.map((p,i)=><div key={i} style={{fontSize:10.5,color:'#fff',marginBottom:2,display:'flex',gap:6}}><span style={{color:'#FCA5A5',fontWeight:800}}>{i+1}.</span><span>{p}</span></div>)}
              </div>
            )}
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:10}}>
              <div style={{background:'#F5F3FF',borderRadius:6,padding:'8px 10px',border:`1px solid ${AI_BORDER}`}}>
                <div style={{fontSize:9,color:G3,textTransform:'uppercase',fontWeight:700}}>Fase sugerida</div>
                <div style={{fontSize:16,fontWeight:800,color:AI,textTransform:'uppercase'}}>{result.fase_sugerida}</div>
                <div style={{fontSize:9,color:G4,marginTop:2}}>{result.fase_justificacion}</div>
              </div>
              <div style={{background:'#F5F3FF',borderRadius:6,padding:'8px 10px',border:`1px solid ${AI_BORDER}`}}>
                <div style={{fontSize:9,color:G3,textTransform:'uppercase',fontWeight:700}}>Metodología</div>
                <div style={{fontSize:13,fontWeight:800,color:AI}}>{result.metodologia_sugerida}</div>
                <div style={{fontSize:9,color:G4,marginTop:2}}>{result.metodologia_justificacion}</div>
              </div>
            </div>

            {result.ejercicios_base?.length>0&&(
              <div style={{marginBottom:8}}>
                <div style={{fontSize:10,fontWeight:700,color:G3,textTransform:'uppercase',marginBottom:4}}>Ejercicios base sugeridos</div>
                {result.ejercicios_base.map((e,i)=>(
                  <div key={i} style={{display:'flex',gap:6,padding:'4px 8px',background:i%2===0?G1:WH,borderRadius:5,marginBottom:2}}>
                    <span style={{fontWeight:700,color:AI,fontSize:10}}>→</span>
                    <div><span style={{fontSize:11,fontWeight:700}}>{e.nombre}</span><span style={{fontSize:9,color:G4,marginLeft:6}}>{e.razon}</span></div>
                  </div>
                ))}
              </div>
            )}

            {result.objetivos_sugeridos?.length>0&&(
              <div style={{background:'#EFF6FF',borderRadius:5,padding:'6px 8px',marginBottom:6,fontSize:10}}>
                <strong style={{color:'#1D4ED8'}}>🎯 Objetivos sugeridos:</strong>
                {result.objetivos_sugeridos.map((o,i)=><div key={i} style={{color:'#1D4ED8',marginTop:1}}>→ {o}</div>)}
              </div>
            )}
            {result.precauciones&&<div style={{background:'#FFF9EC',border:'1px solid #FCD34D',borderRadius:5,padding:'6px 8px',fontSize:10,color:'#78350F'}}>⚠ {result.precauciones}</div>}
          </div>
          <div style={{display:'flex',gap:6}}>
            <button onClick={()=>{onApply(result);}} style={{...as.btn(GN),flex:2}}>✅ Aplicar sugerencias</button>
            <button onClick={generar} style={{...as.btnOutline,flex:1}}>🔄 Regenerar</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// RAZONADOR DESDE LA EVALUACIÓN — ANÁLISIS, PROPUESTA Y PLAN
// ═══════════════════════════════════════════════════════════════════════════
// Manu, 08/12: "pulso el botón verde de aplicar sugerencias pero no deriva a
// nada. Queda todo ahí."
//
// LO QUE HABÍA ANTES EN ESTE LUGAR
// `AIAnalisisEvaluacion tipo="fisio"`: el análisis del GIMNASIO con un bloque
// de contexto fisio encima. Le pedía a la IA una fase entre RESTAURA, ACTIVA,
// POTENCIA y RINDE —las comerciales— como si fueran fases clínicas. Era el
// último sobreviviente del error que sacamos de todo el resto del sistema.
//
// Y su botón "Aplicar sugerencias" leía `ai.fase_sugerida`, un campo que el
// análisis clínico nunca devolvió, y escribía sobre `paciente.evaluaciones`,
// un array que dejó de existir cuando las evaluaciones pasaron a su tabla. Dos
// motivos independientes para no hacer absolutamente nada, en silencio.
//
// LO QUE HACE AHORA
// Corre el razonador de verdad —análisis Y propuesta de plan, por región—,
// pasa la propuesta por la aduana, y al aplicar CREA EL PLAN con sus fases,
// objetivos y criterios. De ahí en adelante el constructor le agrega los
// ejercicios encima, sin reescribir nada.
export function AIRazonadorEvaluacion({ evaluacion, paciente, resumenDeterminista = '',
                                        reglas = [], historial = [], onPlanCreado }) {
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);
  const [analisis, setAnalisis] = useState(null);
  const [validacion, setValidacion] = useState(null);
  const [aplicando, setAplicando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const [progreso, setProgreso] = useState(null);

  const porRegion = resolverTodasLasRegiones(evaluacion || {});
  const regs = porRegion.map(r => r.region);
  const listo = listaParaRazonar(evaluacion || {});

  // POR QUÉ ESTO SE PARTE POR REGIÓN (10/12/2026)
  // Manu: "La respuesta se cortó por el límite de tokens (8000)". Subí el
  // techo a 24000, pero eso solo corre el problema de lugar: el razonador
  // devuelve análisis Y propuesta con los criterios de CADA fase de CADA
  // región, así que el pedido crece con la cantidad de regiones. Con las
  // cuatro de Natalia se vuelve a cortar por más techo que le ponga.
  //
  // Con una o dos regiones va en una sola llamada, que razona mejor porque ve
  // el cuadro completo. De tres en adelante se parte: el análisis global sale
  // de la primera llamada y cada región aporta su propuesta. Es lo mismo que
  // ya hace el constructor desde el 04/12, por el mismo motivo.
  const analizar = async () => {
    setLoading(true); setError(null); setAnalisis(null); setValidacion(null); setAviso(null);
    setProgreso(null);
    const pedir = (soloEstas) => callClaude(promptAnalisisClinico({
      resumenDeterminista, regiones: soloEstas.map(r => r.region),
      testsEsp: evaluacion?.testsEsp || {},
      porRegion: soloEstas, historial, ctxReglasTexto: ctxReglas(reglas, 'rehab'),
    }), 24000, 'razonamiento_clinico', 240);

    try {
      let data;
      if (porRegion.length <= 2) {
        data = await pedir(porRegion);
      } else {
        const partes = [];
        for (let i = 0; i < porRegion.length; i++) {
          setProgreso(`Región ${i + 1} de ${porRegion.length}: ${porRegion[i].label}`);
          partes.push(await pedir([porRegion[i]]));
        }
        // El análisis global se toma de la primera —es la región principal— y
        // las propuestas se juntan. Las hipótesis y las banderas se suman:
        // perder las de una región sería perder justamente lo que se buscaba
        // al evaluarla.
        data = {
          ...partes[0],
          hipotesis: partes.flatMap(p => p.hipotesis || []),
          no_dejar_pasar: partes.flatMap(p => p.no_dejar_pasar || []),
          faltantes_evaluacion: partes.flatMap(p => p.faltantes_evaluacion || []),
          propuesta_plan: {
            ...(partes[0].propuesta_plan || {}),
            regiones: partes.flatMap(p => p.propuesta_plan?.regiones || []),
            duracion_total_semanas: Math.max(
              ...partes.map(p => Number(p.propuesta_plan?.duracion_total_semanas) || 0), 0) || null,
          },
        };
      }
      const v = validarPropuesta(data, porRegion);
      setAnalisis(data); setValidacion(v);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); setProgreso(null); }
  };

  const aplicar = async () => {
    setAplicando(true); setAviso(null);
    try {
      const { plan, problemas } = planDesdePropuesta({
        analisis, validacion, evaluacion, porRegion,
        pacienteId: paciente?.id,
        nombre: `Plan clínico · ${(evaluacion?.fecha || '').slice(0, 10) || 'hoy'}`,
      });
      if (!plan) { setAviso({ ok: false, texto: problemas.join(' ') }); return; }
      await onPlanCreado(plan);
      setAviso({ ok: true, texto: `Plan creado con ${plan.fases_detalle.length} región(es) y ${plan.semanas} semanas. Está en la pestaña del plan clínico, listo para agregarle los ejercicios.` });
    } catch (e) { setAviso({ ok: false, texto: e.message || 'No se pudo crear el plan.' }); }
    finally { setAplicando(false); }
  };

  const C = { caja:{border:'1px solid #E5E7EB',borderRadius:9,padding:'12px 14px',marginBottom:10},
              h:{fontSize:11,fontWeight:800,textTransform:'uppercase',letterSpacing:'.05em',color:'#6B7280',marginBottom:7},
              p:{fontSize:10.5,lineHeight:1.55,color:'#374151'} };

  const prop = analisis?.propuesta_plan;

  return (
    <div style={{ marginBottom: 12 }}>
      {!listo.lista && (
        <div style={{...C.caja, background:'#FEF2F2', borderColor:'#FCA5A5'}}>
          <div style={{fontSize:10.5,color:'#991B1B',lineHeight:1.5}}>
            Para razonar falta: <strong>{listo.faltan.join(' · ')}</strong>.
          </div>
        </div>
      )}
      {/* Lo que falta pero NO bloquea. El razonador sirve justamente cuando
          todavía no tenés la hipótesis: se lo decimos y la propone él. */}
      {listo.lista && listo.avisos?.length > 0 && (
        <div style={{...C.caja, background:'#FFFBEB', borderColor:'#FCD34D'}}>
          {listo.avisos.map((a,i)=>(
            <div key={i} style={{fontSize:10.5,color:'#92400E',lineHeight:1.5}}>• {a}</div>))}
        </div>
      )}

      <button onClick={analizar} disabled={loading || !listo.lista}
        style={{ background:'#7C3AED', color:'#fff', border:'none', borderRadius:8,
                 padding:'9px 14px', fontSize:11, fontWeight:700,
                 opacity:(loading||!listo.lista)?0.5:1, cursor:(loading||!listo.lista)?'not-allowed':'pointer' }}>
        {loading ? (progreso || 'Razonando…') : '🧠 Analizar y proponer plan'}
      </button>
      {loading && porRegion.length > 2 && (
        <div style={{fontSize:9.5,color:'#6B7280',marginTop:5,lineHeight:1.45}}>
          Son {porRegion.length} regiones: se analiza una por vez para que la respuesta no se corte.
        </div>)}

      {error && <div style={{...C.caja, background:'#FEF2F2', borderColor:'#FCA5A5', marginTop:9}}>
        <div style={{fontSize:10.5,color:'#991B1B',lineHeight:1.5}}>{error}</div></div>}

      {analisis && (
        <div style={{ marginTop: 10 }}>
          {analisis.lectura_global && (
            <div style={C.caja}><div style={C.h}>Lectura del caso</div>
              <div style={C.p}>{analisis.lectura_global}</div></div>)}

          {analisis.no_dejar_pasar?.length > 0 && (
            <div style={{...C.caja, background:'#FEF2F2', borderColor:'#FCA5A5'}}>
              <div style={{...C.h, color:'#991B1B'}}>No dejar pasar</div>
              {analisis.no_dejar_pasar.map((x,i)=>(
                <div key={i} style={{...C.p, color:'#991B1B'}}>• {typeof x==='string'?x:x.que}</div>))}
            </div>)}

          {analisis.hipotesis?.length > 0 && (
            <div style={C.caja}><div style={C.h}>Hipótesis, en orden</div>
              {analisis.hipotesis.map((h,i)=>(
                <div key={i} style={{marginBottom:7}}>
                  <div style={{fontSize:11,fontWeight:700}}>{i+1}. {h.hipotesis || h.que}
                    {h.region && <span style={{color:'#6B7280',fontWeight:400}}> · {h.region}</span>}</div>
                  {h.a_favor && <div style={{...C.p,color:'#15803D'}}>A favor: {Array.isArray(h.a_favor)?h.a_favor.join(' · '):h.a_favor}</div>}
                  {h.en_contra && <div style={{...C.p,color:'#B45309'}}>En contra: {Array.isArray(h.en_contra)?h.en_contra.join(' · '):h.en_contra}</div>}
                  {h.que_falta && <div style={{...C.p,color:'#6B7280'}}>Falta: {Array.isArray(h.que_falta)?h.que_falta.join(' · '):h.que_falta}</div>}
                </div>))}
            </div>)}

          {prop?.regiones?.length > 0 && (
            <div style={{...C.caja, borderColor:'#0F766E', background:'#F0FDFA'}}>
              <div style={{...C.h, color:'#0F766E'}}>Propuesta de plan</div>
              {prop.regiones.map(r=>(
                <div key={r.region} style={{marginBottom:9}}>
                  <div style={{fontSize:11,fontWeight:800}}>{r.region}</div>
                  {(r.fases||[]).map((f,i)=>(
                    <div key={i} style={{...C.p, marginLeft:8}}>
                      <strong>{f.fase}</strong> · {f.semanas_estimadas} sem — {f.objetivo}
                      <div style={{fontSize:9.5,color:'#6B7280'}}>
                        {(f.criterios||[]).length} criterio(s) de avance
                        {(f.no_hacer||[]).length>0 && ` · no hacer: ${f.no_hacer.join(', ')}`}
                      </div>
                    </div>))}
                </div>))}
              {prop.duracion_total_semanas && (
                <div style={{...C.p, color:'#0F766E', fontWeight:700}}>
                  Duración total estimada: {prop.duracion_total_semanas} semanas</div>)}
            </div>)}

          {/* LA ADUANA, A LA VISTA Y SEPARADA EN DOS (10/12)
              Antes cualquier problema apagaba el botón, y el cartel decía
              "resolvé lo de arriba" señalando a la lista equivocada. Ahora:
              los BLOQUEANTES impiden crear el plan —sin ellos no habría plan—
              y los PROBLEMAS se aplican con el hueco marcado. */}
          {validacion?.bloqueantes?.length > 0 && (
            <div style={{...C.caja, background:'#FEF2F2', borderColor:'#FCA5A5'}}>
              <div style={{...C.h, color:'#991B1B'}}>Sin esto no se puede crear el plan</div>
              {validacion.bloqueantes.map((p,i)=>(
                <div key={i} style={{...C.p, color:'#991B1B'}}>• {p}</div>))}
            </div>)}
          {validacion?.problemas?.length > 0 && !validacion.bloqueantes?.length && (
            <div style={{...C.caja, background:'#FFFBEB', borderColor:'#FCD34D'}}>
              <div style={{...C.h, color:'#92400E'}}>Se aplica igual, pero con estos huecos</div>
              {validacion.problemas.map((p,i)=>(
                <div key={i} style={{...C.p, color:'#92400E'}}>• {p}</div>))}
              <div style={{...C.p, color:'#92400E', marginTop:5, fontStyle:'italic'}}>
                El plan se crea sin esa parte y queda anotada. Mejor un plan con un hueco señalado que ningún plan.
              </div>
            </div>)}
          {/* ─── EN QUÉ SE APARTA DEL PROTOCOLO (11/12/2026) ─────────────
              Manu eligió que el protocolo mande el esqueleto y que el
              razonador pueda apartarse "justificándolo y quedando anotado".
              Esta sección es ese "anotado". NO bloquea: un protocolo que no
              se puede discutir deja de ser protocolo y pasa a ser una jaula.
              Pero el desvío sin justificar tiene que saltar a la vista, y el
              más peligroso es quitar criterios de pase: deja la fase
              cerrándose por calendario, y eso le da el alta a un tejido que
              no está listo. */}
          {validacion?.desvios?.length > 0 && (
            <div style={{...C.caja,
              background: validacion.desviosSinJustificar ? '#FFFBEB' : '#F8FAFC',
              borderColor: validacion.desviosSinJustificar ? '#FCD34D' : '#CBD5E1'}}>
              <div style={{...C.h, color: validacion.desviosSinJustificar ? '#92400E' : '#475569'}}>
                En qué se aparta del protocolo del centro
                {validacion.desviosSinJustificar > 0 && ` · ${validacion.desviosSinJustificar} sin justificar`}
              </div>
              {validacion.desvios.map((d,i)=>(
                <div key={i} style={{...C.p, color: d.justificado ? '#475569' : '#92400E', marginBottom:4}}>
                  • {d.que}
                  {d.justificado
                    ? <span style={{fontStyle:'italic'}}> Justificado: “{d.porQue}”</span>
                    : <span style={{fontWeight:700}}> — sin justificar.</span>}
                </div>))}
              <div style={{...C.p, color:'#475569', marginTop:5, fontStyle:'italic'}}>
                {validacion.desviosSinJustificar
                  ? 'Apartarse está permitido: lo que no está bien es que nadie sepa por qué. Revisalo antes de aplicar, o ajustá el plan a mano después.'
                  : 'Todos los desvíos quedan justificados y se guardan con el plan.'}
              </div>
            </div>)}
          {validacion?.avisos?.length > 0 && (
            <div style={{...C.caja, background:'#FFFBEB', borderColor:'#FCD34D'}}>
              <div style={{...C.h, color:'#92400E'}}>Para mirar</div>
              {validacion.avisos.map((a,i)=>(
                <div key={i} style={{...C.p, color:'#92400E'}}>• {a}</div>))}
            </div>)}


          {aviso && (
            <div style={{...C.caja, background:aviso.ok?'#F0FDF4':'#FEF2F2',
                         borderColor:aviso.ok?'#86EFAC':'#FCA5A5'}}>
              <div style={{...C.p, color:aviso.ok?'#15803D':'#991B1B'}}>{aviso.texto}</div></div>)}

          {(() => {
            const frena = aplicando || !prop || validacion?.aplicable === false;
            return (<>
              <button onClick={aplicar} disabled={frena}
                style={{ background:'#15803D', color:'#fff', border:'none', borderRadius:8,
                         padding:'10px 16px', fontSize:11.5, fontWeight:700, width:'100%',
                         opacity:frena?0.45:1, cursor:frena?'not-allowed':'pointer' }}>
                {aplicando ? 'Creando el plan…' : '✅ Aplicar: crear el plan clínico'}
              </button>
              {frena && !aplicando && (
                <div style={{fontSize:9.5,color:'#991B1B',marginTop:5,lineHeight:1.45}}>
                  {validacion?.bloqueantes?.length
                    ? `No se puede crear el plan: ${validacion.bloqueantes.join(' · ')}`
                    : 'La propuesta no trajo ningún criterio con umbral, así que no habría nada que medir. Volvé a analizar.'}
                </div>)}
            </>);
          })()}

          {/* LO QUE LE FALTA A LA EVALUACIÓN — DEBAJO DEL BOTÓN, A PROPÓSITO
              Manu, 10/12: "debería ser una sugerencia para optimizar el
              razonamiento, pero no debería bloquear". Nunca bloqueó en el
              código, pero estaba ARRIBA del botón gris y se leía como la
              causa. El lugar en la pantalla es parte del mensaje. */}
          {analisis.faltantes_evaluacion?.length > 0 && (
            <div style={{...C.caja, marginTop:10, background:'#F8FAFC'}}>
              <div style={C.h}>Para afinar el razonamiento — no frena nada</div>
              <div style={{...C.p, color:'#6B7280', marginBottom:6}}>
                Con estos datos el análisis sería más preciso. El plan se puede crear igual,
                y si después los cargás, volvés a analizar y se actualiza.
              </div>
              {analisis.faltantes_evaluacion.map((f,i)=>(
                <div key={i} style={C.p}>• {typeof f==='string'?f:(f.que||f.falta)}</div>))}
            </div>)}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Tratamiento.jsx — EL RECORRIDO LINEAL, EN PANTALLA
//
// Manu, 10/12: "Entras a clientes, seleccionas el cliente. Ahí ves todo su
// historial, cada tratamiento en orden cronológico, arriba el activo o último
// finalizado. Entras en su último ingreso y a partir de ahí podés ver su
// evaluación, análisis, plan y sesiones. Pudiendo acceder a cada sesión
// individualmente y llevarla a cabo. Completando que se realizó y en qué
// fecha. Dejándolo registrado. Necesito que tenga un orden lineal para que sea
// más simple."
//
// LO QUE REEMPLAZA
// La ficha del paciente mostraba, una debajo de otra y sin orden: un
// comparador de evaluaciones, el análisis de IA, cuatro indicadores, un panel
// de criterios que todavía hablaba en fases comerciales, y una línea de tiempo
// que mezclaba evaluaciones con sesiones de cualquier tratamiento. El plan, el
// alta y las sesiones vivían en TRES pestañas separadas, cada una con su
// propio selector de paciente. Para dar una sesión había que elegir al
// paciente tres veces.
//
// Acá hay un solo camino: paciente → tratamiento → los cuatro pasos → la
// sesión. Cada pantalla sabe una sola cosa.
//
// POR QUÉ ESTAS PANTALLAS SON TONTAS
// No deciden nada. Qué sesión toca, si está vencida, si cae en una
// reevaluación y qué hay que medir sale de `tratamiento.js`, que se prueba sin
// navegador. Acá solo se dibuja y se cargan los datos que el fisio escribe.

import { useState, useMemo } from "react";
import { Limite } from "./Limite.jsx";
import {
  tratamientosDe, agendaDelPlan, sesionParaEjecutar, filaDeSesion,
} from "./tratamiento.js";
import { armarSesionDetallada } from "./bloquesSesion.js";
import { hojaDeSesionHTML } from "./hojaSesion.js";
import { etiquetaRegion } from "./fisioMedidas.js";
import { IRRADIACION, IRRADIACION_LABEL } from "./fisioCriterios.js";

const NV = '#0A3D62', TL = '#1BAA86';
const WH = '#FFFFFF', BG = '#F0F4F8', GL = '#E2E8F0';
const GM = '#94A3B8', GD = '#475569';
const GN = '#16A34A', AM = '#D97706', RJ = '#DC2626', MO = '#7C3AED';

const hoyISO = () => new Date().toISOString().slice(0, 10);
const fmt = (f) => (f ? f.split('-').reverse().join('/') : '—');

const card = { background: WH, border: `1px solid ${GL}`, borderRadius: 9, padding: '12px 14px', marginBottom: 10 };
const btn = (c) => ({ background: 'none', border: `1px solid ${c}`, color: c, borderRadius: 6,
  padding: '6px 11px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Arial,sans-serif' });
const btnFull = (c) => ({ ...btn(c), background: c, color: WH });
const tag = (c) => ({ background: `${c}18`, color: c, border: `1px solid ${c}55`,
  borderRadius: 99, padding: '2px 9px', fontSize: 10, fontWeight: 700, display: 'inline-block' });
const lbl = { fontSize: 9, color: GM, textTransform: 'uppercase', fontWeight: 700, letterSpacing: .4 };
const input = { border: `1px solid ${GL}`, borderRadius: 6, padding: '7px 9px', fontSize: 12,
  fontFamily: 'Arial,sans-serif', width: '100%', boxSizing: 'border-box' };

// ═══════════════════════════════════════════════════════════════════════════
// 1 · EL HISTORIAL — CADA TRATAMIENTO, EL ACTIVO ARRIBA
// ═══════════════════════════════════════════════════════════════════════════
export function HistorialTratamientos({
  paciente, planes = [], sesiones = [], onAbrir, onNuevaEvaluacion,
}) {
  const trats = useMemo(
    () => tratamientosDe(planes, { sesiones }),
    [planes, sesiones]);

  if (!paciente) return null;

  if (!trats.length) {
    return (
      <div style={{ ...card, borderStyle: 'dashed', textAlign: 'center', padding: 26 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: GD }}>Todavía no hay tratamientos</div>
        <div style={{ fontSize: 11, color: GM, margin: '6px 0 12px', lineHeight: 1.5 }}>
          Un tratamiento arranca con una evaluación. De ahí sale el análisis del
          caso, el análisis propone el plan, y el plan genera las sesiones.
        </div>
        <button onClick={onNuevaEvaluacion} style={btnFull(TL)}>Evaluar y abrir el primer tratamiento</button>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: GD }}>
          Historial · {trats.length} tratamiento{trats.length > 1 ? 's' : ''}
        </div>
        <button onClick={onNuevaEvaluacion} style={btn(TL)}>+ Nuevo tratamiento</button>
      </div>

      {trats.map((t, i) => {
        const m = t.estadoMeta;
        const agenda = agendaDelPlan(t.plan, sesiones);
        // El de arriba es el activo o el último cerrado: se abre de un toque y
        // se ve más grande, porque es el que se está tratando.
        const esElDeArriba = i === 0;
        return (
          <div key={t.id} style={{ ...card, borderLeft: `4px solid ${m.color}`,
            padding: esElDeArriba ? '14px 16px' : '10px 13px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={tag(m.color)}>{m.label}</span>
                  <span style={{ fontSize: esElDeArriba ? 14 : 12, fontWeight: 800 }}>
                    {t.regionesLabel || t.nombre}
                  </span>
                </div>
                <div style={{ fontSize: 10, color: GM, marginTop: 4 }}>
                  Desde {fmt(t.desde)}{t.hasta ? ` · hasta ${fmt(t.hasta)}` : ''}
                  {t.semanas ? ` · ${t.semanas} semanas` : ''}
                </div>
                {t.tejidos.length > 0 && (
                  <div style={{ fontSize: 10, color: GD, marginTop: 3 }}>{t.tejidos.join(' · ')}</div>
                )}
                {/* "Sin cerrar" no es un estado que alguien eligió: venció y
                    nadie le dio el alta. El resto del sistema lo trata como
                    activo, así que decirlo acá evita decisiones sobre un
                    tratamiento que ya terminó. Fue el caso de Natalia. */}
                {t.estado === 'vencido' && (
                  <div style={{ fontSize: 10, color: m.color, marginTop: 5, lineHeight: 1.45 }}>
                    {m.nota} Última sesión: {fmt(t.ultimaSesion)}.
                  </div>
                )}
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontSize: 18, fontWeight: 800, color: agenda.total && agenda.hechas === agenda.total ? GN : NV }}>
                  {t.sesionesHechas}{agenda.total ? `/${agenda.total}` : ''}
                </div>
                <div style={{ ...lbl, marginBottom: 7 }}>sesiones</div>
                <button onClick={() => onAbrir(t)} style={esElDeArriba ? btnFull(NV) : btn(NV)}>
                  Abrir →
                </button>
              </div>
            </div>
            {esElDeArriba && agenda.aviso && (
              <div style={{ fontSize: 10, color: AM, marginTop: 9, background: '#FEF3C7',
                border: '1px solid #FDE68A', borderRadius: 6, padding: '6px 9px', lineHeight: 1.45 }}>
                {agenda.aviso}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 2 · EL TRATAMIENTO ABIERTO — LOS CUATRO PASOS, EN ORDEN
// ═══════════════════════════════════════════════════════════════════════════
// Cada paso dice si está hecho y, si no lo está, qué falta y con qué botón se
// hace. Un paso vacío que no explica nada era la mitad del problema: el fisio
// no sabía si faltaba un dato o si el sistema no andaba.
const PASOS = [
  { k: 1, label: 'Evaluación', desc: 'Lo que se midió' },
  { k: 2, label: 'Análisis',   desc: 'Qué está pasando' },
  { k: 3, label: 'Plan',       desc: 'Fases, dosis y criterios' },
  { k: 4, label: 'Sesiones',   desc: 'Qué toca y qué se dio' },
];

export function TratamientoAbierto({
  tratamiento, paciente, evaluaciones = [], sesiones = [],
  onVolver, onAbrirSesion, onVerEvaluacion, onAbrirPlan, onEvaluar,
  // Abre en las sesiones: es a lo que entra el fisio que vuelve a mitad de
  // tratamiento. Es un parámetro para que el arnés pueda dibujar los CUATRO
  // pasos; con el valor fijo adentro, los otros tres no se dibujaban nunca y
  // el control de "no queda en blanco" no controlaba nada.
  pasoInicial = 4,
}) {
  const [paso, setPaso] = useState(pasoInicial);
  if (!tratamiento || !paciente) return null;

  const plan = tratamiento.plan;
  const agenda = agendaDelPlan(plan, sesiones);
  const evaluacion = evaluaciones.find(e => e.id === tratamiento.evaluacionId)
    || evaluaciones.slice(-1)[0] || null;
  const analisis = plan.propuesta_ia?.analisis || null;
  const regiones = plan.fases_detalle || [];

  // Qué está resuelto y qué no. Lo decide el dato, no una marca que alguien
  // tuvo que acordarse de poner.
  const estado = {
    1: evaluacion ? 'ok' : 'falta',
    2: analisis ? 'ok' : 'falta',
    3: regiones.length ? 'ok' : 'falta',
    4: agenda.total ? (agenda.hechas === agenda.total ? 'ok' : 'curso') : 'falta',
  };
  const COLOR_ESTADO = { ok: GN, curso: TL, falta: GM };

  return (
    <div style={{ padding: 14 }}>
      <button onClick={onVolver} style={{ ...btn(GD), marginBottom: 12 }}>← Historial de {paciente.nombre}</button>

      {/* Cabecera del tratamiento: qué se está tratando, no quién es el
          paciente. El paciente ya se eligió en la pantalla anterior. */}
      <div style={{ background: NV, borderRadius: 10, padding: '14px 16px', marginBottom: 12,
        borderLeft: `3px solid ${tratamiento.estadoMeta.color}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, color: WH }}>
              {tratamiento.regionesLabel || tratamiento.nombre}
            </div>
            <div style={{ fontSize: 11, color: '#93C5FD', marginTop: 3 }}>
              {paciente.nombre} {paciente.apellido} · desde {fmt(tratamiento.desde)}
              {tratamiento.semanas ? ` · ${tratamiento.semanas} semanas` : ''}
            </div>
          </div>
          <span style={{ ...tag(WH), background: '#FFFFFF22', color: WH, alignSelf: 'flex-start' }}>
            {tratamiento.estadoMeta.label}
          </span>
        </div>
      </div>

      {/* EL RIEL. Cuatro pasos, siempre en el mismo orden, siempre visibles.
          Se puede saltar a cualquiera: el orden es para entender, no una
          cárcel — el fisio que vuelve a mitad de tratamiento va derecho a las
          sesiones, que es por eso que esa es la pestaña que abre. */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 12, overflowX: 'auto' }}>
        {PASOS.map(p => {
          const act = paso === p.k;
          const c = COLOR_ESTADO[estado[p.k]];
          return (
            <button key={p.k} onClick={() => setPaso(p.k)}
              style={{ flex: '1 1 0', minWidth: 112, textAlign: 'left', cursor: 'pointer',
                background: act ? WH : 'none', border: `1px solid ${act ? NV : GL}`,
                borderTop: `3px solid ${c}`, borderRadius: 8, padding: '8px 10px',
                fontFamily: 'Arial,sans-serif' }}>
              <div style={{ fontSize: 9, color: c, fontWeight: 800 }}>
                {p.k} · {estado[p.k] === 'ok' ? 'LISTO' : estado[p.k] === 'curso' ? 'EN CURSO' : 'FALTA'}
              </div>
              <div style={{ fontSize: 12, fontWeight: 800, color: act ? NV : GD }}>{p.label}</div>
              <div style={{ fontSize: 9, color: GM }}>{p.desc}</div>
            </button>
          );
        })}
      </div>

      <Limite nombre={`Paso ${paso}`} quePasa="Los datos del tratamiento siguen guardados.">
        {paso === 1 && <PasoEvaluacion evaluacion={evaluacion} regiones={regiones}
          onVerEvaluacion={onVerEvaluacion} onEvaluar={onEvaluar} />}
        {paso === 2 && <PasoAnalisis analisis={analisis} plan={plan} />}
        {paso === 3 && <PasoPlan regiones={regiones} plan={plan} onAbrirPlan={onAbrirPlan} />}
        {paso === 4 && <PasoSesiones agenda={agenda} onAbrirSesion={onAbrirSesion} onAbrirPlan={onAbrirPlan} />}
      </Limite>
    </div>
  );
}

// ── Paso 1 · la evaluación de la que salió todo ────────────────────────────
function PasoEvaluacion({ evaluacion, regiones, onVerEvaluacion, onEvaluar }) {
  if (!evaluacion) {
    return (
      <Vacio titulo="Este tratamiento no tiene su evaluación atada"
        texto="El plan existe pero no quedó registrado de qué evaluación salió. Pasa con los planes creados antes de que el recorrido fuera lineal. Cargá una evaluación nueva y el próximo tratamiento queda bien atado."
        accion="Cargar una evaluación" onAccion={onEvaluar} />
    );
  }
  return (
    <div>
      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 800 }}>Evaluación del {fmt(evaluacion.fecha)}</div>
            <div style={{ fontSize: 11, color: GM, marginTop: 3 }}>
              {evaluacion.tipo === 'inicial' ? 'Inicial' : evaluacion.tipo === 'alta' ? 'De alta' : 'Reevaluación'}
              {evaluacion.evaluador ? ` · ${evaluacion.evaluador}` : ''}
            </div>
          </div>
          <button onClick={() => onVerEvaluacion(evaluacion)} style={btn(NV)}>Ver completa →</button>
        </div>
        {evaluacion.objetivo && (
          <div style={{ fontSize: 11, color: TL, marginTop: 8, fontStyle: 'italic' }}>
            Objetivo del paciente: "{evaluacion.objetivo}"
          </div>
        )}
      </div>

      {/* Lo que el tratamiento tomó de esa evaluación, por región. Es el dato
          que decide la estrategia de cada una, y estaba enterrado. */}
      {regiones.map(r => (
        <div key={r.region} style={{ ...card, borderLeft: `3px solid ${TL}` }}>
          <div style={{ fontSize: 12, fontWeight: 800 }}>{etiquetaRegion(r.region)}</div>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 6 }}>
            <Dato l="Tejido" v={r.tejido || 'sin definir'} />
            <Dato l="Tiempo de lesión" v={r.rangoLesion || 'sin cargar'} />
            <Dato l="Dolor de partida" v={r.eva ?? null} suf="/10" />
            <Dato l="Arranca en" v={r.faseInicial || '—'} />
          </div>
          {r.motivoDesacople && (
            <div style={{ fontSize: 10, color: MO, marginTop: 7, lineHeight: 1.45 }}>
              Se apartó de la estrategia que correspondía por tiempo de lesión: {r.motivoDesacople}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ── Paso 2 · el análisis del caso ──────────────────────────────────────────
function PasoAnalisis({ analisis }) {
  if (!analisis) {
    return (
      <Vacio titulo="Sin análisis guardado"
        texto="El análisis se corre desde la evaluación, en la ficha del paciente: lee las pruebas, propone las hipótesis y de ahí sale el plan. Este tratamiento se creó sin pasar por ahí, o se creó antes de que el análisis se guardara con el plan."
      />
    );
  }
  const hip = analisis.hipotesis || analisis.hipotesis_diagnosticas || [];
  return (
    <div>
      {analisis.sintesis && (
        <div style={{ ...card, borderLeft: `3px solid ${MO}` }}>
          <div style={{ ...lbl, marginBottom: 5 }}>Qué está pasando</div>
          <div style={{ fontSize: 12, lineHeight: 1.6, color: GD }}>{analisis.sintesis}</div>
        </div>
      )}
      {hip.length > 0 && (
        <div style={card}>
          <div style={{ ...lbl, marginBottom: 7 }}>Hipótesis, de la más probable a la menos</div>
          {hip.map((h, i) => (
            <div key={i} style={{ padding: '7px 0', borderBottom: i < hip.length - 1 ? `1px solid ${GL}` : 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700 }}>{h.hipotesis || h.nombre || h.titulo}</span>
                {h.probabilidad && <span style={tag(NV)}>{h.probabilidad}</span>}
              </div>
              {(h.a_favor || h.sostiene) && (
                <div style={{ fontSize: 10, color: GN, marginTop: 3 }}>A favor: {h.a_favor || h.sostiene}</div>
              )}
              {(h.en_contra || h.descarta) && (
                <div style={{ fontSize: 10, color: RJ, marginTop: 2 }}>En contra: {h.en_contra || h.descarta}</div>
              )}
            </div>
          ))}
        </div>
      )}
      {(analisis.banderas || []).length > 0 && (
        <div style={{ ...card, background: '#FEF2F2', border: '1px solid #FECACA' }}>
          <div style={{ ...lbl, color: RJ, marginBottom: 5 }}>Para vigilar</div>
          {analisis.banderas.map((b, i) => (
            <div key={i} style={{ fontSize: 11, color: '#991B1B', lineHeight: 1.5 }}>· {b}</div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Paso 3 · el plan, en lectura ───────────────────────────────────────────
// Acá no se edita: editar el plan es la pantalla del plan, que ya existe y
// hace eso bien. Esto es para entender en diez segundos qué se le va a hacer.
function PasoPlan({ regiones, plan, onAbrirPlan }) {
  if (!regiones.length) {
    return <Vacio titulo="El plan no tiene fases cargadas"
      texto="Un plan sin fases no puede generar sesiones. Abrilo y generalo desde el análisis."
      accion="Abrir el plan" onAccion={onAbrirPlan} />;
  }
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: GD }}>
          {regiones.length} región{regiones.length > 1 ? 'es' : ''} · {plan.semanas || '—'} semanas
        </div>
        <button onClick={onAbrirPlan} style={btn(MO)}>Editar el plan →</button>
      </div>
      {regiones.map(r => (
        <div key={r.region} style={card}>
          <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 2 }}>{etiquetaRegion(r.region)}</div>
          <div style={{ fontSize: 10, color: GM, marginBottom: 8 }}>
            {r.tejido || 'sin tejido definido'}{r.eva != null ? ` · dolor de partida ${r.eva}/10` : ''}
          </div>
          {(r.fases || []).map((f, i) => (
            <div key={i} style={{ background: BG, borderRadius: 7, padding: '8px 10px', marginBottom: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, fontWeight: 800 }}>{f.label || f.fase}</span>
                <span style={{ fontSize: 9, color: GM }}>semanas {f.semanaDesde}–{f.semanaHasta}</span>
              </div>
              {f.objetivo && <div style={{ fontSize: 10, color: GD, marginTop: 3 }}>{f.objetivo}</div>}
              {/* La dosis, que es lo que faltaba y tiraba la pantalla. Si no
                  está, se dice en palabras en lugar de quedar en blanco. */}
              {f.dosis ? (
                <div style={{ fontSize: 10, color: NV, marginTop: 4 }}>
                  {f.dosis.series} series · {f.dosis.reps} · {f.dosis.frecuencia}
                  {f.dosis.eva?.regla ? ` · ${f.dosis.eva.regla}` : ''}
                </div>
              ) : (
                <div style={{ fontSize: 10, color: AM, marginTop: 4 }}>
                  Esta fase no tiene dosis cargada. Volvé a generar el plan desde el análisis y se completa sola.
                </div>
              )}
              {(f.criterios || []).length > 0 && (
                <div style={{ fontSize: 9, color: GM, marginTop: 4 }}>
                  Para pasar a la fase siguiente: {f.criterios.length} criterio(s) medidos
                </div>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ── Paso 4 · las sesiones, una por una ─────────────────────────────────────
function PasoSesiones({ agenda, onAbrirSesion, onAbrirPlan }) {
  if (!agenda.total) {
    return <Vacio titulo="Este plan todavía no tiene la grilla de sesiones"
      texto="La grilla sale del plan: cuántas sesiones por semana y qué toca en cada una. Se genera en la pantalla del plan."
      accion="Generar las sesiones" onAccion={onAbrirPlan} />;
  }
  return (
    <div>
      <div style={{ display: 'flex', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
        <Marcador l="Hechas" v={`${agenda.hechas}/${agenda.total}`} c={GN} />
        {agenda.vencidas > 0 && <Marcador l="Se pasaron" v={agenda.vencidas} c={AM} />}
        {agenda.siguiente && <Marcador l="Toca la" v={`#${agenda.siguiente.n}`} c={TL} />}
      </div>
      {agenda.aviso && (
        <div style={{ fontSize: 11, color: '#92400E', background: '#FEF3C7', border: '1px solid #FDE68A',
          borderRadius: 7, padding: '8px 11px', marginBottom: 10, lineHeight: 1.5 }}>
          {agenda.aviso}
        </div>
      )}
      {agenda.sesiones.map(s => {
        const m = s.estadoMeta;
        const esLaQueToca = agenda.siguiente && s.n === agenda.siguiente.n;
        return (
          <div key={s.n} onClick={() => onAbrirSesion(s.n)}
            style={{ ...card, cursor: 'pointer', marginBottom: 7, padding: '10px 12px',
              borderLeft: `4px solid ${m.color}`,
              background: esLaQueToca ? '#ECFDF5' : WH,
              border: `1px solid ${esLaQueToca ? TL : GL}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, fontWeight: 800 }}>Sesión #{s.n}</span>
                  <span style={tag(m.color)}>{m.label}</span>
                  {esLaQueToca && <span style={tag(TL)}>Es la que toca</span>}
                </div>
                <div style={{ fontSize: 10, color: GM, marginTop: 3 }}>
                  Semana {s.semana} · {s.faseLabel}
                  {s.ejercicios.length ? ` · ${s.ejercicios.length} ejercicios` : ' · sin ejercicios cargados'}
                </div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                {s.fechaReal ? (
                  <>
                    <div style={{ fontSize: 11, fontWeight: 700, color: GN }}>{fmt(s.fechaReal)}</div>
                    <div style={{ ...lbl }}>
                      {s.desvioDias ? `${s.desvioDias > 0 ? '+' : ''}${s.desvioDias} d del plan` : 'en fecha'}
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ fontSize: 11, fontWeight: 700, color: m.color }}>{fmt(s.fechaPrevista)}</div>
                    <div style={lbl}>prevista</div>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 3 · DAR UNA SESIÓN — Y QUE QUEDE REGISTRADO
// ═══════════════════════════════════════════════════════════════════════════
// Manu: "Pudiendo acceder a cada sesión individualmente y llevarla a cabo.
// Completando que se realizó y en qué fecha. Dejándolo registrado."
//
// Se marca cada ejercicio que se hizo, no la sesión entera: la diferencia
// entre lo prescrito y lo hecho es la que explica por qué un criterio no
// avanzó. Y la fecha se puede corregir, porque una sesión se registra el día
// que se da, pero a veces se carga después.
export function EjecutarSesion({
  tratamiento, paciente, n, sesiones = [], onVolver, saveSesion,
}) {
  const plan = tratamiento?.plan || null;
  const s = useMemo(
    () => (plan ? sesionParaEjecutar(plan, n, sesiones) : null),
    [plan, n, sesiones]);

  // LA SESIÓN DETALLADA: los bloques con su dosis. Se arma de la región y la
  // fase de esta sesión más los ejercicios que el plan prescribió. Si la fase
  // que llega no es clínica, `armarSesionDetallada` lanza error a propósito
  // (fue el bug de noviembre) y acá se atrapa para no tirar la pantalla.
  const detallada = useMemo(() => {
    if (!s) return null;
    const reg = s.regiones?.[0]?.region || s.region || null;
    if (!reg || !s.fase) return null;
    try {
      return armarSesionDetallada({
        region: reg, estrategia: s.fase, ejercicios: s.ejercicios || [],
        // Lo que la IA eligió para esta región y fase, si lo eligió. Viaja
        // con la sesión desde el plan; si no viene, los bloques manuales
        // salen del catálogo por defecto y la sesión sale igual.
        tecnicasElegidas: s.tecnicas || null,
      });
    } catch { return null; }
  }, [s]);

  const totalItems = detallada
    ? detallada.bloques.reduce((n, b) => n + b.items.length, 0)
    : (s?.ejercicios || []).filter(e => e.activo !== false).length;

  // `agendaDelPlan` ya devolvió esto parseado: lo que la sesión guardó como
  // texto vuelve como lista de ids, o null si la fila es de las viejas.
  const yaHechos = s?.hechos || [];
  const [fecha, setFecha] = useState(s?.fechaSugerida || hoyISO());
  const [evaIni, setEvaIni] = useState(s?.evaInicio ?? '');
  const [evaFin, setEvaFin] = useState(s?.evaFin ?? '');
  const [notas, setNotas] = useState(s?.notas || '');
  const [hechos, setHechos] = useState(() => new Set(yaHechos));
  const [medidas, setMedidas] = useState({});
  // LOS SÍNTOMAS NEURALES (portados de la pantalla vieja el 10/12/2026)
  // No es un campo más: `fisioCriterios` compara el neural de ESTA sesión
  // contra el de la anterior, y es el criterio 2 del documento de Manu, el que
  // él marca como "especialmente importante". La pantalla vieja era su ÚNICO
  // lugar de carga: borrarla sin traer esto habría dejado el eje neural
  // imposible de cumplir, en silencio y para siempre.
  const [neural, setNeural] = useState(s?.neural || null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState(null);

  if (!s || !paciente) {
    return (
      <div style={{ padding: 14 }}>
        <button onClick={onVolver} style={{ ...btn(GD), marginBottom: 12 }}>← Volver</button>
        <Vacio titulo="Esa sesión no existe en este plan"
          texto="Puede que la grilla se haya regenerado con otra cantidad de sesiones. Volvé a la lista y abrí la que corresponde." />
      </div>
    );
  }

  // Lo que se guarda como prescrito es TODO lo que la sesión detallada puso
  // en pantalla —técnicas manuales incluidas—, no sólo los ejercicios del
  // catálogo: si el fisio no hizo la preparación del tejido, eso es un dato.
  const prescritos = detallada
    ? detallada.bloques.flatMap(b => b.items.map(i => ({
        id: i.id, nombre: i.nombre, param: b.dosisEnPalabras || '', bloque: b.id })))
    : (s.ejercicios || []).filter(e => e.activo !== false);
  const toggle = (id) => setHechos(prev => {
    const x = new Set(prev);
    if (x.has(id)) x.delete(id); else x.add(id);
    return x;
  });

  const imprimirHoja = () => {
    const html = hojaDeSesionHTML({
      paciente, plan: tratamiento?.plan || null, sesion: s, detallada,
      evaluador: tratamiento?.plan?.evaluador || '',
    });
    if (!html) { setAviso({ mal: true, texto: 'No se pudo armar la hoja: falta la región o la fase del plan.' }); return; }
    const w = window.open('', '_blank');
    if (!w) { setAviso({ mal: true, texto: 'El navegador bloqueó la ventana de impresión. Habilitá las ventanas emergentes para este sitio.' }); return; }
    w.document.write(html); w.document.close();
  };

  const guardar = async () => {
    setAviso(null);
    const { fila, problemas, resumen } = filaDeSesion({
      plan, sesion: s, pacienteId: paciente.id, fecha,
      evaInicio: evaIni, evaFin: evaFin,
      realizados: [...hechos], notas, mediciones: medidas, neural,
      prescritos, sesionId: s.sesionId,
    });
    if (!fila) { setAviso({ mal: true, texto: problemas.join(' ') }); return; }
    setGuardando(true);
    try {
      await saveSesion(fila);
      setAviso({ mal: false, texto: `Sesión #${s.n} registrada el ${fmt(fecha)} · ${resumen}.` });
    } catch (e) {
      // Que el error se VEA. La grilla de sesiones estuvo semanas sin guardar
      // porque la promesa fallaba en silencio y el botón parecía muerto.
      setAviso({ mal: true, texto: `No se pudo guardar: ${e?.message || 'error desconocido'}` });
    } finally { setGuardando(false); }
  };

  return (
    <div style={{ padding: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <button onClick={onVolver} style={btn(GD)}>← Sesiones del tratamiento</button>
        {/* LA HOJA DE SESIÓN (11/12/2026)
            Manu: "el papel que le das al fisio tiene que salir igual que la
            pantalla". Sale de la MISMA función que dibuja los bloques acá, así
            que no hay dos versiones de la sesión que se desincronicen.
            Es el documento del CENTRO: trae el cómo de cada técnica, la dosis
            de cada bloque y el techo de dolor. Es lo que hace que la sesión la
            pueda dar alguien que no evaluó al paciente. */}
        <button onClick={imprimirHoja} style={btn(NV)}>Imprimir la hoja de sesión</button>
      </div>

      <div style={{ background: NV, borderRadius: 10, padding: '14px 16px', marginBottom: 12,
        borderLeft: `3px solid ${s.esReevaluacion ? MO : TL}` }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: WH }}>
          Sesión #{s.n} · {paciente.nombre} {paciente.apellido}
        </div>
        <div style={{ fontSize: 11, color: '#93C5FD', marginTop: 3 }}>
          Semana {s.semana} · {s.faseLabel}
          {s.fechaPrevista ? ` · prevista para el ${fmt(s.fechaPrevista)}` : ''}
          {s.estado === 'hecha' ? ' · ya registrada, se está corrigiendo' : ''}
        </div>
      </div>

      {/* Si esta sesión cae en una reevaluación, se dice ANTES de los
          ejercicios: es el momento de decidir si se avanza de fase, y medir
          después de haber trabajado cambia el número. */}
      {s.esReevaluacion && (
        <div style={{ ...card, background: '#F5F3FF', border: `1px solid #DDD6FE`, borderLeft: `4px solid ${MO}` }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: MO }}>
            Esta sesión cierra una fase: hay que medir antes de trabajar
          </div>
          <div style={{ fontSize: 10, color: GD, margin: '4px 0 9px', lineHeight: 1.5 }}>
            No es una evaluación nueva: es el recorte de la evaluación inicial que
            los criterios de esta fase necesitan. Si cambia un criterio, cambia esto.
          </div>
          {s.reevaluaciones.map((rv, i) => (
            <div key={i} style={{ marginBottom: 9 }}>
              <div style={{ fontSize: 11, fontWeight: 700 }}>{rv.regionLabel} · {rv.faseLabel}</div>
              {rv.mediciones.map((md, j) => {
                const k = `${rv.region}::${md.id || md.metrica || j}`;
                return (
                  <div key={j} style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5 }}>
                    <span style={{ fontSize: 11, color: GD, flex: 1 }}>
                      {md.que || md.label || md.metrica}
                      {md.ref ? <span style={{ color: GM }}> ({md.ref})</span> : null}
                    </span>
                    <input value={medidas[k] ?? ''} onChange={e => setMedidas(m => ({ ...m, [k]: e.target.value }))}
                      placeholder={md.unidad || ''} style={{ ...input, width: 96 }} />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {/* ─── LA SESIÓN, BLOQUE POR BLOQUE (10/12/2026) ────────────────────
          Manu: "La generación de sesiones de ejercicios vagos y sueltos.
          Necesito que haga una sesión detallada (…) con cada etapa de la
          misma, ejercicios y series/reps/tiempos."

          LO QUE HABÍA ACÁ: una lista plana. Los ejercicios del catálogo, uno
          abajo del otro, todos con la misma dosis —la de la fase—, incluida
          la crioterapia. Sin preparación del tejido, sin terapia manual, sin
          IASTM, sin estiramientos asistidos y sin relajación: cuatro de los
          cinco bloques que Manu nombró no existían en el sistema.

          AHORA: los bloques en orden clínico, cada uno con SU dosis, y cada
          item marcable por separado. Un bloque que no corresponde a la fase
          —la carga en protección— no aparece. Uno que corresponde y está
          vacío dice por qué. */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 800 }}>
          La sesión, paso por paso
          {detallada && (
            <span style={{ fontSize: 10, color: GM, fontWeight: 600 }}>
              {' '}· {detallada.minutos.min}–{detallada.minutos.max} min estimados
            </span>
          )}
        </div>
        <div style={{ fontSize: 11, fontWeight: 700, color: hechos.size === totalItems ? GN : AM }}>
          {hechos.size} de {totalItems} hechos
        </div>
      </div>

      {!detallada && (
        <div style={{ ...card, borderStyle: 'dashed' }}>
          <div style={{ fontSize: 11, color: AM, lineHeight: 1.5 }}>
            No se pudo armar la sesión detallada: falta la región o la fase del
            plan. Se puede registrar igual — queda la fecha y el dolor — pero los
            bloques salen del plan.
          </div>
        </div>
      )}

      {detallada?.bloques.map(b => (
        <div key={b.id} style={{ ...card, padding: 0, overflow: 'hidden',
          borderLeft: `4px solid ${b.items.length ? TL : GL}` }}>

          {/* La cabecera del bloque: qué es, para qué, y SU dosis. */}
          <div style={{ background: BG, padding: '9px 12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: NV }}>
                  {b.n}. {b.nombre}
                </div>
                <div style={{ fontSize: 10, color: GD, marginTop: 2, lineHeight: 1.45 }}>{b.objetivo}</div>
              </div>
              {b.dosisEnPalabras && (
                <div style={{ textAlign: 'right', flexShrink: 0, maxWidth: 230 }}>
                  <div style={lbl}>Dosis de este bloque</div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: NV }}>{b.dosisEnPalabras}</div>
                  {b.dosis?.intensidad && (
                    <div style={{ fontSize: 9, color: GM, lineHeight: 1.4 }}>{b.dosis.intensidad}</div>
                  )}
                </div>
              )}
            </div>
            {/* La advertencia del bloque: lo que el fisio tiene que tener en
                la cabeza mientras lo hace. */}
            {b.dosis?.nota && (
              <div style={{ fontSize: 10, color: MO, marginTop: 6, lineHeight: 1.45 }}>{b.dosis.nota}</div>
            )}
            {/* DE DÓNDE SALE ESTA DOSIS (11/12/2026)
                Hasta hoy el sistema mostraba series, repeticiones y segundos
                sin decir de dónde salían. Un número sin origen se obedece;
                uno que dice su origen se puede discutir. "Criterio del
                centro" no es una falla: es lo que permite que Manu defienda
                su criterio sabiendo que es suyo. */}
            {b.evidencia && (
              <div style={{ marginTop: 6, display: 'flex', gap: 6, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <span style={{ ...tag(b.evidencia.nivel.color), flexShrink: 0 }}>
                  {b.evidencia.nivel.label}
                </span>
                <span style={{ fontSize: 9, color: GM, lineHeight: 1.45, flex: 1, minWidth: 140 }}>
                  {b.evidencia.fuente
                    ? <>{b.evidencia.fuente.cita.split('.')[0]}
                        {b.evidencia.enlace && <> · <a href={b.evidencia.enlace} target="_blank" rel="noreferrer"
                          style={{ color: NV }}>ver fuente</a></>}
                        {b.evidencia.advertencia && <><br/><span style={{ color: AM }}>{b.evidencia.advertencia}</span></>}
                      </>
                    : b.evidencia.texto}
                </span>
              </div>
            )}
          </div>

          <div style={{ padding: '8px 12px 10px' }}>
            {b.vacioPorque && (
              <div style={{ fontSize: 10, color: AM, lineHeight: 1.5 }}>{b.vacioPorque}</div>
            )}
            {b.items.map(it => {
              const marcado = hechos.has(it.id);
              return (
                <div key={it.id} onClick={() => toggle(it.id)}
                  style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer',
                    padding: '7px 9px', borderRadius: 7, marginBottom: 4,
                    background: marcado ? '#ECFDF5' : WH,
                    border: `1px solid ${marcado ? GN : GL}` }}>
                  <span style={{ fontSize: 14, color: marcado ? GN : GM, flexShrink: 0, lineHeight: 1.2 }}>
                    {marcado ? '☑' : '☐'}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: marcado ? '#065F46' : GD }}>
                      {it.nombre}
                      {it.origen === 'iastm' && <span style={{ ...tag(MO), marginLeft: 6, fontSize: 9 }}>IASTM</span>}
                    </div>
                    {/* CÓMO se aplica. Es la diferencia entre un nombre suelto
                        y una indicación: "Liberación de infraespinoso" no dice
                        nada; con el cómo, lo puede hacer otro. */}
                    {it.como && <div style={{ fontSize: 10, color: GD, marginTop: 2, lineHeight: 1.45 }}>{it.como}</div>}
                    {it.estructura && <div style={{ fontSize: 9, color: GM, marginTop: 2 }}>Sobre: {it.estructura}</div>}
                    {it.detalle && <div style={{ fontSize: 10, color: NV, marginTop: 2 }}>{it.detalle}</div>}
                    {it.clasificado === false && (
                      <div style={{ fontSize: 9, color: AM, marginTop: 2 }}>
                        Ningún criterio reconoció este ejercicio: quedó en carga por defecto. Revisalo.
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {detallada?.avisos.map((a, i) => (
        <div key={i} style={{ fontSize: 10, color: '#92400E', background: '#FEF3C7',
          border: '1px solid #FDE68A', borderRadius: 6, padding: '6px 9px',
          marginBottom: 8, lineHeight: 1.45 }}>{a}</div>
      ))}

      {/* Cuándo se dio y cómo respondió. */}
      <div style={card}>
        <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 8 }}>Cuándo y cómo</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 9 }}>
          <div>
            <span style={lbl}>Fecha en que se dio</span>
            <input type="date" value={fecha} onChange={e => setFecha(e.target.value)} style={input} />
          </div>
          <div>
            <span style={lbl}>Dolor al empezar</span>
            <input type="number" min="0" max="10" value={evaIni}
              onChange={e => setEvaIni(e.target.value)} placeholder="0–10" style={input} />
          </div>
          <div>
            <span style={lbl}>Dolor al terminar</span>
            <input type="number" min="0" max="10" value={evaFin}
              onChange={e => setEvaFin(e.target.value)} placeholder="0–10" style={input} />
          </div>
        </div>
        {s.evaRango?.max != null && (
          <div style={{ fontSize: 10, color: GM, marginTop: 6 }}>
            En esta fase el dolor no debería pasar de {s.evaRango.max}/10 durante el trabajo.
          </div>
        )}
        {/* Tres preguntas que el sistema SÍ puede comparar entre sesiones.
            Como texto libre en "qué pasó", "no aumentó la irradiación distal"
            no se puede leer: el criterio quedaba tildado a ojo. */}
        <div style={{ marginTop: 11, paddingTop: 10, borderTop: `1px dashed ${GL}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
            <span style={lbl}>Síntomas neurales</span>
            {!neural && (
              <button type="button" style={btn(NV)}
                onClick={() => setNeural({ irradiacion: 'no', parestesias: false, perdida_fuerza: false })}>
                + Registrar
              </button>
            )}
          </div>
          {!neural ? (
            <div style={{ fontSize: 10, color: GM, lineHeight: 1.5 }}>
              Sin registrar. Hacen falta dos sesiones cargadas para comparar; mientras
              no estén, el criterio neural queda pendiente y no habilita el pase de fase.
            </div>
          ) : (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'flex-end' }}>
                <div>
                  <span style={lbl}>Hasta dónde irradia</span>
                  <select value={neural.irradiacion || 'no'} style={input}
                    onChange={e => setNeural(n => ({ ...n, irradiacion: e.target.value }))}>
                    {IRRADIACION.map(k => <option key={k} value={k}>{IRRADIACION_LABEL[k]}</option>)}
                  </select>
                </div>
                <button type="button" onClick={() => setNeural(null)} style={btn(RJ)}>Quitar</button>
              </div>
              <div style={{ display: 'flex', gap: 16, marginTop: 8, flexWrap: 'wrap' }}>
                <label style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input type="checkbox" checked={!!neural.parestesias}
                    onChange={e => setNeural(n => ({ ...n, parestesias: e.target.checked }))} />
                  Parestesias nuevas
                </label>
                <label style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input type="checkbox" checked={!!neural.perdida_fuerza}
                    onChange={e => setNeural(n => ({ ...n, perdida_fuerza: e.target.checked }))} />
                  Pérdida de fuerza
                </label>
              </div>
            </div>
          )}
        </div>

        <div style={{ marginTop: 11 }}>
          <span style={lbl}>Qué pasó en la sesión</span>
          <textarea value={notas} onChange={e => setNotas(e.target.value)} rows={3}
            placeholder="Cómo toleró, qué hubo que bajar, qué dijo el paciente."
            style={{ ...input, resize: 'vertical' }} />
        </div>
      </div>

      {aviso && (
        <div style={{ fontSize: 11, lineHeight: 1.5, borderRadius: 7, padding: '9px 12px', marginBottom: 10,
          background: aviso.mal ? '#FEF2F2' : '#ECFDF5',
          border: `1px solid ${aviso.mal ? '#FECACA' : '#A7F3D0'}`,
          color: aviso.mal ? '#991B1B' : '#065F46' }}>
          {aviso.texto}
        </div>
      )}

      <button onClick={guardar} disabled={guardando}
        style={{ ...btnFull(s.estado === 'hecha' ? NV : GN), width: '100%', padding: '11px',
          fontSize: 12, opacity: guardando ? .5 : 1, cursor: guardando ? 'wait' : 'pointer' }}>
        {guardando ? 'Guardando…'
          : s.estado === 'hecha' ? 'Corregir el registro de esta sesión'
          : 'Registrar que se dio'}
      </button>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Piezas chicas
// ═══════════════════════════════════════════════════════════════════════════
function Dato({ l, v, suf = '' }) {
  return (
    <div>
      <div style={lbl}>{l}</div>
      <div style={{ fontSize: 12, fontWeight: 700, color: v == null || v === 'sin cargar' || v === 'sin definir' ? GM : GD }}>
        {v == null ? 'sin medir' : v}{v != null && suf ? suf : ''}
      </div>
    </div>
  );
}

function Marcador({ l, v, c }) {
  return (
    <div style={{ background: WH, border: `1px solid ${GL}`, borderTop: `3px solid ${c}`,
      borderRadius: 8, padding: '8px 14px', textAlign: 'center', minWidth: 78 }}>
      <div style={lbl}>{l}</div>
      <div style={{ fontSize: 17, fontWeight: 800, color: c }}>{v}</div>
    </div>
  );
}

// Un paso vacío nunca queda en blanco: dice qué falta, por qué, y da el botón.
function Vacio({ titulo, texto, accion, onAccion }) {
  return (
    <div style={{ ...card, borderStyle: 'dashed', textAlign: 'center', padding: 24 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: GD }}>{titulo}</div>
      <div style={{ fontSize: 11, color: GM, margin: '6px auto 12px', lineHeight: 1.55, maxWidth: 460 }}>{texto}</div>
      {accion && onAccion && <button onClick={onAccion} style={btnFull(TL)}>{accion}</button>}
    </div>
  );
}

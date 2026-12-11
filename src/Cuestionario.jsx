// ═══════════════════════════════════════════════════════════════════════════
// Cuestionario.jsx — LAS PREGUNTAS EN PANTALLA, CON LA CUENTA SOLA
//
// Una pieza para las cuatro escalas. Antes cada una estaba escrita a mano en
// la evaluación: el ODI con sus 10 secciones y su porcentaje automático, y las
// otras tres como campos numéricos sueltos donde el fisio tipeaba un puntaje
// que había calculado afuera, en papel.
//
// Todo lo que decide está en `cuestionarios.js`, que se prueba sin navegador:
// qué preguntas, qué escala, la fórmula, el mínimo de respuestas y el umbral
// de cambio clínico. Acá sólo se dibuja y se avisa.
//
// LO QUE ESTA PANTALLA NO HACE, A PROPÓSITO
// No muestra un puntaje cuando faltan respuestas. Ni un 0, ni un "—" con
// pinta de dato, ni un parcial. Dice cuántas faltan. Un número a medias en
// una historia clínica es peor que ninguno: se compara después contra otro y
// nadie se acuerda de que estaba incompleto.

import { useMemo } from "react";
import { CUESTIONARIOS, ESCALA, puntuar, compararTomas } from "./cuestionarios.js";

const NV = '#0A3D62', GL = '#E2E8F0', WH = '#FFFFFF', BG = '#F0F4F8';
const GM = '#94A3B8', GD = '#475569', AM = '#D97706';

const lbl = { fontSize: 9, color: GM, textTransform: 'uppercase', fontWeight: 700, letterSpacing: .4 };

export function Cuestionario({
  clave,
  respuestas = {},
  onCambio,          // (idItem, valor) => void
  tomaAnterior = null,  // respuestas de la evaluación previa, para comparar
  compacto = false,
}) {
  const c = CUESTIONARIOS[clave];
  const r = useMemo(() => puntuar(clave, respuestas), [clave, respuestas]);
  const comp = useMemo(
    () => (tomaAnterior ? compararTomas(clave, tomaAnterior, respuestas) : null),
    [clave, tomaAnterior, respuestas]);

  if (!c) return null;

  const pct = Math.round((r.respondidas / r.total) * 100);

  return (
    <div style={{ background: WH, border: `1px solid ${GL}`, borderRadius: 9, padding: 13, marginBottom: 10 }}>

      {/* Qué es, qué versión, y cuánto tarda. La versión importa: el puntaje
          de un QuickDASH no es el de un DASH, y mezclarlos en el seguimiento
          de un paciente invalida la comparación. */}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: NV }}>{c.nombre}</div>
          <div style={{ fontSize: 10, color: GM, marginTop: 2 }}>{c.version} · {c.tiempo}</div>
        </div>
        <Marcador r={r} c={c} />
      </div>

      <div style={{ fontSize: 10, color: GD, background: BG, borderRadius: 6,
        padding: '7px 9px', margin: '9px 0', lineHeight: 1.5 }}>
        <strong>Consigna:</strong> {c.consigna}
      </div>

      {/* El avance, para que el fisio sepa cuánto falta sin contar a mano. */}
      <div style={{ marginBottom: 9 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, color: GM, marginBottom: 3 }}>
          <span>{r.respondidas} de {r.total} respondidas</span>
          {r.faltan > 0 && <span>faltan {r.faltan}</span>}
        </div>
        <div style={{ height: 4, background: GL, borderRadius: 99, overflow: 'hidden' }}>
          <div style={{ width: `${pct}%`, height: '100%',
            background: r.valido ? '#16A34A' : AM, transition: 'width .2s' }} />
        </div>
      </div>

      {/* LAS PREGUNTAS. Esto es lo que no existía. */}
      {!compacto && c.items.map((it, i) => {
        const esc = ESCALA[it.escala];
        const val = respuestas?.[it.id];
        const sinResponder = val === null || val === undefined || String(val).trim() === '';
        return (
          <div key={it.id} style={{ padding: '8px 0', borderBottom: i < c.items.length - 1 ? `1px solid ${GL}` : 'none' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <span style={{ fontSize: 10, color: sinResponder ? AM : GM, fontWeight: 700,
                minWidth: 20, paddingTop: 3 }}>
                {i + 1}.
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 11, color: GD, lineHeight: 1.45, marginBottom: 6 }}>
                  {it.texto}
                  {it.dominio && (
                    <span style={{ fontSize: 9, color: GM }}> · {c.dominios[it.dominio].label}</span>
                  )}
                </div>
                {/* ─── LA ESCALA A LA VISTA (10/12/2026) ──────────────────
                    Manu: "que aparezcan las preguntas, las puntuaciones
                    posibles CON SUS SIGNIFICADOS, y que saque la cuenta
                    automáticamente, todo en la misma pantalla".
                    Estaba en un desplegable: había que abrirlo para saber qué
                    significaba cada número, y cerrarlo para ver el siguiente.
                    Con 11 o 20 preguntas eso son 20 aperturas por paciente.
                    Ahora cada opción es un botón con su número y su
                    significado, siempre visibles. */}
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  {esc.opciones.map(o => {
                    const elegida = !sinResponder && Number(val) === o.v;
                    return (
                      <button key={o.v} type="button"
                        onClick={() => onCambio(it.id, elegida ? '' : o.v)}
                        style={{ flex: '1 1 auto', minWidth: 86, textAlign: 'left',
                          cursor: 'pointer', fontFamily: 'Arial,sans-serif',
                          background: elegida ? NV : WH,
                          color: elegida ? WH : GD,
                          border: `1px solid ${elegida ? NV : GL}`,
                          borderRadius: 6, padding: '5px 8px', lineHeight: 1.25 }}>
                        <div style={{ fontSize: 13, fontWeight: 800 }}>{o.v}</div>
                        <div style={{ fontSize: 9, opacity: elegida ? .9 : .75 }}>{o.label}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* Los dominios del KOOS, que son tres puntajes y no uno. */}
      {r.dominios && (
        <div style={{ display: 'flex', gap: 8, marginTop: 11, flexWrap: 'wrap' }}>
          {Object.entries(r.dominios).map(([k, d]) => (
            <div key={k} style={{ background: BG, borderRadius: 7, padding: '7px 11px', flex: '1 1 0', minWidth: 90 }}>
              <div style={lbl}>{d.label}</div>
              {d.score !== null
                ? <div style={{ fontSize: 17, fontWeight: 800, color: NV }}>{d.score}</div>
                : <div style={{ fontSize: 10, color: AM, lineHeight: 1.4, marginTop: 2 }}>{d.motivo}</div>}
            </div>
          ))}
        </div>
      )}

      {/* La comparación con la toma anterior: lo que convierte el número en
          una decisión. Sin el umbral del instrumento, "bajó 4 puntos" se lee
          como mejoría cuando puede ser el error de medición. */}
      {comp?.hay && (
        <div style={{ marginTop: 10, borderRadius: 7, padding: '9px 11px', lineHeight: 1.5,
          fontSize: 11,
          background: comp.ruido ? BG : comp.mejoro ? '#ECFDF5' : '#FEF2F2',
          border: `1px solid ${comp.ruido ? GL : comp.mejoro ? '#A7F3D0' : '#FECACA'}`,
          color: comp.ruido ? GD : comp.mejoro ? '#065F46' : '#991B1B' }}>
          <strong>{comp.antes} → {comp.ahora}.</strong> {comp.veredicto}
        </div>
      )}

      <div style={{ fontSize: 9, color: GM, marginTop: 10, lineHeight: 1.5 }}>
        {c.referencia}
        {/* De dónde bajar la redacción oficial. El texto de los ítems de acá
            son descriptores funcionales, no la traducción validada: la
            validada es la que hace comparable el puntaje con la literatura, y
            hay que bajarla de la fuente y pegarla. */}
        <br />Redacción oficial en español: {c.fuenteTexto}
      </div>
    </div>
  );
}

// El puntaje, o la razón por la que todavía no hay puntaje. Nunca un número
// a medias.
function Marcador({ r, c }) {
  if (!r.valido) {
    return (
      <div style={{ textAlign: 'right', maxWidth: 230 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: AM }}>Sin puntaje</div>
        <div style={{ fontSize: 9, color: GM, lineHeight: 1.4, marginTop: 2 }}>{r.motivo}</div>
      </div>
    );
  }
  const ip = r.interpretacion;
  return (
    <div style={{ textAlign: 'right' }}>
      <div style={{ fontSize: 24, fontWeight: 800, color: ip.color, lineHeight: 1 }}>
        {r.score}<span style={{ fontSize: 11, color: GM, fontWeight: 600 }}>/{c.rango[1]}</span>
      </div>
      <div style={{ fontSize: 10, fontWeight: 700, color: ip.color }}>{ip.label}</div>
      <div style={{ fontSize: 9, color: GM }}>
        {c.direccion === 'mas_alto_peor' ? 'más alto = peor' : 'más alto = mejor'}
      </div>
    </div>
  );
}

export default Cuestionario;

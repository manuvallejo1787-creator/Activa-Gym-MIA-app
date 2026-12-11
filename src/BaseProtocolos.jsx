// ═══════════════════════════════════════════════════════════════════════════
// BaseProtocolos.jsx — LOS PROTOCOLOS DE REHABILITACIÓN, EDITABLES
//
// Manu, 11/12: "Hace este paso porque es el que me permite acelerar el trabajo
// de planificación y sistematizar los protocolos para que el día de mañana
// pueda delegar."
//
// Eso es exactamente lo que define esta pantalla. No es un visor: es el lugar
// donde el criterio del centro queda escrito de una forma que otro
// profesional puede seguir sin que Manu esté en la sala.
//
// ─── LAS DOS REGLAS QUE LA PANTALLA NO DEJA ROMPER ────────────────────────
// 1. UNA FASE SIN CRITERIOS MEDIDOS NO SE GUARDA. Una fase que sólo tiene
//    semanas se cierra por calendario, y cerrar por calendario le da el alta a
//    un tendón que no está listo. Es el error que más caro sale.
// 2. LAS SEMANAS DE LA FASE SON SIEMPRE CRITERIO DEL CENTRO. No se puede
//    etiquetar con un ensayo, porque ningún ensayo prueba cuánto dura una
//    fase: prueban programas completos. La duración TOTAL sí puede llevar su
//    cita, y es el único número del protocolo que puede llevarla.
//
// Lo que la pantalla avisa pero NO bloquea: que la suma de las fases no dé la
// duración total. Puede ser a propósito —un protocolo con solapamiento— y
// decidirlo es de Manu, no de la app.
// ═══════════════════════════════════════════════════════════════════════════

import React, { useMemo, useState } from 'react';
import {
  PROTOCOLOS, filasDeProtocolosDesdeElCodigo, protocoloDesdeFila, esqueletoDe,
} from './protocolos.js';
import { ESTRATEGIA } from './fases.js';
import { NIVEL, FUENTES, etiquetar } from './evidencia.js';

const NV = '#0A3D62', TL = '#1BAA86', WH = '#FFFFFF', BG = '#F0F4F8', GL = '#E2E8F0';
const GM = '#94A3B8', GD = '#475569', AM = '#D97706', RJ = '#DC2626';

const REGIONES = ['cervical', 'hombro', 'esc', 'codo', 'muneca', 'columna', 'lumbar', 'cadera', 'rodilla', 'tobillo'];
const ETIQUETA_REGION = {
  cervical: 'Cervical', hombro: 'Hombro', esc: 'Escápula', codo: 'Codo', muneca: 'Muñeca',
  columna: 'Columna torácica', lumbar: 'Lumbar', cadera: 'Cadera', rodilla: 'Rodilla', tobillo: 'Tobillo y pie',
};
const etiquetaRegion = (r) => ETIQUETA_REGION[r] || r;

// Las métricas con las que se mide un criterio de pase. Son las que el sistema
// sabe comparar entre sesiones: una métrica inventada no se puede medir, y un
// criterio que no se puede medir no frena nada.
const METRICAS = [
  { k: 'eva', label: 'Dolor (EVA 0-10)', ayuda: 'Se cumple cuando el dolor queda POR DEBAJO del umbral.' },
  { k: 'rom_pct', label: 'Rango, % del lado sano', ayuda: 'Porcentaje respecto del lado no afectado.' },
  { k: 'fuerza_pct', label: 'Fuerza, % del lado sano', ayuda: 'Fuera de LCA, el 80% es criterio del centro: no hay umbral validado.' },
  { k: 'tolerancia_carga', label: 'Tolerancia a la carga a 24 h', ayuda: '1 = volvió al nivel previo a las 24 h. Es el modelo de Silbernagel.' },
  { k: 'cuestionario', label: 'Puntaje del cuestionario', ayuda: 'QuickDASH, KOOS-12, LEFS u ODI, según la región.' },
  { k: 'perimetria_pct', label: 'Perimetría, % del lado sano', ayuda: 'Para derrame o atrofia.' },
  { k: 'signos_inflamatorios', label: 'Signos inflamatorios', ayuda: '0 = ausentes.' },
  { k: 'neural', label: 'Signos neurales', ayuda: '0 = ausentes. Es el eje que compara el sistema entre sesiones.' },
  { k: 'irradiacion', label: 'Irradiación distal', ayuda: '0 = no irradia por debajo de la rodilla o del codo.' },
];
const OPERADORES = [
  { k: '<=', label: 'como máximo (≤)' },
  { k: '>=', label: 'como mínimo (≥)' },
  { k: '==', label: 'igual a (=)' },
];

const card = { background: WH, border: `1px solid ${GL}`, borderRadius: 9, padding: 12, marginBottom: 10 };
const btn = (c) => ({ background: 'none', border: `1px solid ${c}`, color: c, borderRadius: 6,
  padding: '5px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer' });
const btnFull = (c) => ({ ...btn(c), background: c, color: WH });
const lbl = { fontSize: 9, color: GM, textTransform: 'uppercase', fontWeight: 700, letterSpacing: .4 };
const input = { border: `1px solid ${GL}`, borderRadius: 6, padding: '7px 9px', fontSize: 12,
  width: '100%', boxSizing: 'border-box', fontFamily: 'inherit' };

// Las fuentes que se pueden elegir para la duración total, ordenadas por peso:
// primero las que más pesan. CC va al final porque es la que se usa cuando no
// hay nada mejor, no la primera que conviene tildar.
const FUENTES_ELEGIBLES = Object.entries(FUENTES)
  .map(([k, f]) => ({ k, nivel: f.nivel, peso: NIVEL[f.nivel]?.peso || 0, verificado: f.verificado }))
  .sort((a, b) => b.peso - a.peso);

export default function BaseProtocolos({ protocolos = [], origen, problema, saveProtocolo, sembrar, fs }) {
  const [editando, setEditando] = useState(null);
  const [abierto, setAbierto] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [trabajando, setTrabajando] = useState(false);
  const [filtroRegion, setFiltroRegion] = useState('todas');

  const enBase = origen === 'base';

  // Lo que se ve: las filas de la base si las hay, y si no los protocolos del
  // código traducidos a la misma forma, marcados como de sólo lectura.
  const filas = useMemo(() => {
    const todas = enBase ? protocolos : filasDeProtocolosDesdeElCodigo();
    return filtroRegion === 'todas'
      ? todas
      : todas.filter(p => (p.regiones || []).includes(filtroRegion));
  }, [enBase, protocolos, filtroRegion]);

  const guardar = async (fila) => {
    setAviso(null);
    const mal = loQueFaltaEnElProtocolo(fila);
    if (mal) { setAviso({ mal: true, texto: mal }); return; }
    setTrabajando(true);
    try {
      await saveProtocolo(normalizar(fila));
      setEditando(null);
      setAviso({ mal: false, texto: `Guardado: ${fila.nombre}.` });
    } catch (e) {
      setAviso({ mal: true, texto: e?.message || 'No se pudo guardar.' });
    } finally { setTrabajando(false); }
  };

  const sembrarTodo = async () => {
    setAviso(null); setTrabajando(true);
    try {
      const n = await sembrar(filasDeProtocolosDesdeElCodigo());
      setAviso({ mal: false, texto: `Se cargaron ${n} protocolos a la base. Ya se pueden editar, y lo que edites manda sobre el código.` });
    } catch (e) {
      setAviso({ mal: true, texto: e?.message || 'No se pudieron cargar los protocolos.' });
    } finally { setTrabajando(false); }
  };

  return (
    <div style={{ padding: 14 }}>
      <div style={{ ...card, background: NV, border: 'none' }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: WH }}>Base de protocolos de rehabilitación</div>
        <div style={{ fontSize: 11, color: '#93C5FD', marginTop: 3, lineHeight: 1.5 }}>
          El esqueleto que el razonador tiene que desarrollar: fases, duración,
          criterios de pase. Se elige por región y por el tipo de tejido que
          quedó escrito en la evaluación. Si el razonador se aparta, lo justifica
          y queda anotado en el plan.
        </div>
      </div>

      {/* De dónde sale lo que se está viendo. */}
      <div style={{ ...card, borderLeft: `4px solid ${enBase ? TL : AM}` }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: enBase ? TL : AM }}>
          {enBase
            ? `${protocolos.length} protocolos en la base · editables`
            : `${PROTOCOLOS.length} protocolos desde el código · todavía no editables`}
        </div>
        {problema && (
          <div style={{ fontSize: 11, color: GD, marginTop: 5, lineHeight: 1.5 }}>{problema}</div>
        )}
        {!enBase && !problema && (
          <div style={{ fontSize: 11, color: GD, marginTop: 5, lineHeight: 1.5 }}>
            La tabla está vacía. Cargá los protocolos una vez y a partir de ahí
            todo se edita desde acá. El código queda como respaldo.
          </div>
        )}
        {!enBase && (
          <button onClick={sembrarTodo} disabled={trabajando}
            style={{ ...btnFull(TL), marginTop: 9, opacity: trabajando ? .5 : 1 }}>
            {trabajando ? 'Cargando…' : `Cargar los ${PROTOCOLOS.length} protocolos a la base`}
          </button>
        )}
      </div>

      {/* La regla que ordena todo. Está acá y no en un comentario del código
          porque la tiene que leer quien edite, no quien programe. */}
      <div style={{ fontSize: 10.5, color: GD, background: BG, borderRadius: 7,
        padding: '9px 11px', marginBottom: 10, lineHeight: 1.55 }}>
        <strong>Cómo se leen las semanas.</strong> La duración total es el compromiso
        con el paciente y es lo único que puede llevar la cita de un ensayo. Las
        semanas de cada fase son orientación para presupuestar sesiones: la fase
        no se cierra porque pasaron las semanas, se cierra cuando se cumplen sus
        criterios medidos. Por eso una fase sin criterios no se guarda.
      </div>

      <div style={{ ...card }}>
        <span style={lbl}>Región</span>
        <select value={filtroRegion} onChange={e => { setFiltroRegion(e.target.value); setEditando(null); setAbierto(null); }} style={input}>
          <option value="todas">Todas</option>
          {REGIONES.map(r => <option key={r} value={r}>{etiquetaRegion(r)}</option>)}
        </select>
      </div>

      {aviso && (
        <div style={{ fontSize: 11, lineHeight: 1.5, borderRadius: 7, padding: '9px 12px', marginBottom: 10,
          background: aviso.mal ? '#FEF2F2' : '#ECFDF5',
          border: `1px solid ${aviso.mal ? '#FECACA' : '#A7F3D0'}`,
          color: aviso.mal ? '#991B1B' : '#065F46' }}>{aviso.texto}</div>
      )}

      {enBase && !editando && (
        <button onClick={() => setEditando(protocoloEnBlanco(filtroRegion, filas.length))}
          style={{ ...btn(TL), marginBottom: 10 }}>+ Agregar un protocolo tuyo</button>
      )}

      {editando && (
        <Editor fila={editando} onCambio={setEditando} onGuardar={guardar}
          onCancelar={() => { setEditando(null); setAviso(null); }} trabajando={trabajando} />
      )}

      {filas.length === 0 && !editando && (
        <div style={{ ...card, borderStyle: 'dashed', textAlign: 'center', padding: 22 }}>
          <div style={{ fontSize: 12, color: GM, lineHeight: 1.5 }}>
            No hay protocolos para {etiquetaRegion(filtroRegion)}. Sin protocolo el
            razonador arma el plan igual, pero sin esqueleto que respetar.
          </div>
        </div>
      )}

      {filas.map(f => (
        <Tarjeta key={f.id} fila={f} enBase={enBase}
          abierto={abierto === f.id}
          onAbrir={() => setAbierto(abierto === f.id ? null : f.id)}
          onEditar={() => { setEditando({ ...f, fases: JSON.parse(JSON.stringify(f.fases || [])) }); setAviso(null); }}
          onApagar={() => guardar({ ...f, activo: !f.activo })} />
      ))}

      {!enBase && filas.length > 0 && (
        <div style={{ fontSize: 10, color: GM, lineHeight: 1.5, marginTop: 4 }}>
          Esto se está leyendo del código, así que no se puede editar todavía.
          Cargá los protocolos a la base con el botón de arriba.
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// LA TARJETA DE UN PROTOCOLO
// ═══════════════════════════════════════════════════════════════════════════
function Tarjeta({ fila, enBase, abierto, onAbrir, onEditar, onApagar }) {
  // Se muestra lo que la app va a usar de verdad, no lo que dice la fila: si
  // el patrón está mal escrito, el protocolo no se aplica y hay que verlo acá.
  const leido = protocoloDesdeFila(fila);
  const esq = leido.protocolo ? esqueletoDe(leido.protocolo) : null;
  const dur = etiquetar(fila.duracion_evidencia);

  return (
    <div style={{ ...card, opacity: fila.activo === false ? .55 : 1,
      borderLeft: `3px solid ${leido.error ? RJ : TL}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 12, fontWeight: 800 }}>{fila.nombre}</div>
          <div style={{ fontSize: 9.5, color: GM, marginTop: 3 }}>
            {(fila.regiones || []).map(etiquetaRegion).join(' · ')}
            {fila.origen === 'propio' && <span style={{ color: TL }}> · tuyo</span>}
            {fila.activo === false && <span style={{ color: RJ }}> · apagado</span>}
          </div>
          <div style={{ fontSize: 10.5, color: NV, marginTop: 5, fontWeight: 700 }}>
            {fila.duracion_semanas} semanas en total
            <span style={{ fontSize: 9, fontWeight: 700, color: dur.nivel.color,
              border: `1px solid ${dur.nivel.color}`, borderRadius: 99, padding: '0 6px', marginLeft: 6 }}>
              {dur.nivel.k}
            </span>
          </div>
          {esq && !esq.coherente && (
            <div style={{ fontSize: 10, color: AM, marginTop: 4, lineHeight: 1.45 }}>
              Las fases suman {esq.sumaFases} semanas y la duración total dice {esq.duracionTotal}.
              Puede ser a propósito; si no lo es, conviene corregirlo.
            </div>
          )}
          {leido.error && (
            <div style={{ fontSize: 10.5, color: RJ, marginTop: 4, lineHeight: 1.45 }}>
              <strong>Este protocolo no se está aplicando:</strong> {leido.error}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0, alignItems: 'flex-start' }}>
          <button onClick={onAbrir} style={btn(GD)}>{abierto ? 'Cerrar' : 'Ver'}</button>
          {enBase && <button onClick={onEditar} style={btn(NV)}>Editar</button>}
          {enBase && (
            <button onClick={onApagar} style={btn(fila.activo === false ? TL : GM)}>
              {fila.activo === false ? 'Encender' : 'Apagar'}
            </button>
          )}
        </div>
      </div>

      {abierto && (
        <div style={{ marginTop: 10, borderTop: `1px solid ${GL}`, paddingTop: 9 }}>
          <div style={{ fontSize: 9.5, color: GM, fontFamily: 'monospace', marginBottom: 7,
            background: BG, borderRadius: 5, padding: '5px 7px', wordBreak: 'break-all' }}>
            Reconoce el tejido: {fila.patron}
          </div>
          {fila.primera_linea && (
            <div style={{ fontSize: 10.5, color: GD, lineHeight: 1.5, marginBottom: 7 }}>
              <strong>Primera línea:</strong> {fila.primera_linea}
            </div>
          )}
          {(fila.fases || []).map((fa, i) => (
            <div key={i} style={{ background: BG, borderRadius: 7, padding: '8px 10px', marginBottom: 6 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: NV }}>
                {ESTRATEGIA[fa.fase]?.label || fa.fase}
                <span style={{ fontSize: 9.5, fontWeight: 400, color: GM, marginLeft: 6 }}>
                  ~{fa.semanas} semanas · orientación
                </span>
              </div>
              <div style={{ fontSize: 10.5, color: GD, marginTop: 3, lineHeight: 1.45 }}>{fa.objetivo}</div>
              <div style={{ marginTop: 5 }}>
                {(fa.criterios || []).map((c, j) => {
                  const ev = etiquetar(c.evidencia);
                  return (
                    <div key={j} style={{ fontSize: 10, color: GD, marginTop: 2, lineHeight: 1.4 }}>
                      · {c.que}: {OPERADORES.find(o => o.k === c.operador)?.label || c.operador} {c.umbral}
                      <span style={{ fontSize: 8.5, color: ev.nivel.color, marginLeft: 5 }}>{ev.nivel.k}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {fila.ojo && (
            <div style={{ fontSize: 10.5, color: AM, lineHeight: 1.5, marginTop: 5 }}>
              <strong>Ojo:</strong> {fila.ojo}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// EL EDITOR
// ═══════════════════════════════════════════════════════════════════════════
function Editor({ fila, onCambio, onGuardar, onCancelar, trabajando }) {
  const set = (k, v) => onCambio({ ...fila, [k]: v });
  const setFase = (i, k, v) => {
    const fases = (fila.fases || []).map((f, j) => j === i ? { ...f, [k]: v } : f);
    onCambio({ ...fila, fases });
  };
  const setCriterio = (i, j, k, v) => {
    const fases = (fila.fases || []).map((f, fi) => fi !== i ? f : {
      ...f, criterios: (f.criterios || []).map((c, ci) => ci === j ? { ...c, [k]: v } : c),
    });
    onCambio({ ...fila, fases });
  };
  const toggleRegion = (r) => {
    const hay = (fila.regiones || []).includes(r);
    set('regiones', hay ? fila.regiones.filter(x => x !== r) : [...(fila.regiones || []), r]);
  };

  // Se prueba el patrón mientras se escribe: si no compila, se dice ahora y no
  // al guardar.
  const patronMal = (() => {
    const p = String(fila.patron || '').trim();
    if (!p) return 'Sin patrón no hay forma de reconocer el tejido del caso.';
    try { new RegExp(p, 'i'); return null; }
    catch (e) { return `El patrón no es válido: ${e.message}`; }
  })();

  const suma = (fila.fases || []).reduce((n, f) => n + (Number(f.semanas) || 0), 0);

  return (
    <div style={{ ...card, borderLeft: `4px solid ${NV}` }}>
      <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 9 }}>
        {fila.origen === 'propio' && !fila.nombre ? 'Protocolo nuevo' : fila.nombre || 'Protocolo'}
      </div>

      <div style={{ marginBottom: 9 }}>
        <span style={lbl}>Nombre del cuadro</span>
        <input value={fila.nombre || ''} onChange={e => set('nombre', e.target.value)} style={input}
          placeholder="Ej: Tendinopatía del manguito rotador" />
      </div>

      <div style={{ marginBottom: 9 }}>
        <span style={lbl}>Regiones donde se ofrece</span>
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 4 }}>
          {REGIONES.map(r => {
            const on = (fila.regiones || []).includes(r);
            return (
              <button key={r} onClick={() => toggleRegion(r)}
                style={{ ...btn(on ? TL : GM), background: on ? TL : 'none', color: on ? WH : GM, padding: '4px 9px' }}>
                {etiquetaRegion(r)}
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ marginBottom: 9 }}>
        <span style={lbl}>Qué tejido reconoce</span>
        <input value={fila.patron || ''} onChange={e => set('patron', e.target.value)}
          style={{ ...input, fontFamily: 'monospace', fontSize: 11 }}
          placeholder="manguito|supraespinos|subacromial" />
        <div style={{ fontSize: 9.5, color: patronMal ? RJ : GM, marginTop: 3, lineHeight: 1.45 }}>
          {patronMal || 'Palabras separadas por | . Se busca dentro de lo que el fisio escribió como tejido, sin distinguir mayúsculas.'}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', marginBottom: 9 }}>
        <div style={{ flex: '1 1 110px' }}>
          <span style={lbl}>Duración total (semanas)</span>
          <input type="number" min="1" value={fila.duracion_semanas ?? ''}
            onChange={e => set('duracion_semanas', e.target.value === '' ? '' : Number(e.target.value))}
            style={input} />
        </div>
        <div style={{ flex: '2 1 220px' }}>
          <span style={lbl}>De dónde sale esa duración</span>
          <select value={fila.duracion_evidencia || 'CC'} onChange={e => set('duracion_evidencia', e.target.value)} style={input}>
            <option value="CC">Criterio del centro (sin cita)</option>
            {FUENTES_ELEGIBLES.map(f => (
              <option key={f.k} value={f.k}>
                {f.nivel} · {f.k}{f.verificado ? '' : ' (sin verificar)'}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div style={{ marginBottom: 9 }}>
        <span style={lbl}>Primera línea de tratamiento</span>
        <textarea value={fila.primera_linea || ''} onChange={e => set('primera_linea', e.target.value)}
          rows={2} style={{ ...input, resize: 'vertical' }}
          placeholder="Qué es lo primero que hay que hacer en este cuadro, y con qué respaldo." />
      </div>

      {/* LAS FASES */}
      <div style={{ fontSize: 11, fontWeight: 800, color: NV, marginTop: 13, marginBottom: 5 }}>
        Las fases
        <span style={{ fontSize: 9.5, fontWeight: 400, color: suma === Number(fila.duracion_semanas) ? GM : AM, marginLeft: 7 }}>
          suman {suma} de {fila.duracion_semanas || 0} semanas
        </span>
      </div>

      {(fila.fases || []).map((fa, i) => (
        <div key={i} style={{ background: BG, borderRadius: 7, padding: 10, marginBottom: 7 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div style={{ flex: '2 1 160px' }}>
              <span style={lbl}>Fase</span>
              <select value={fa.fase} onChange={e => setFase(i, 'fase', e.target.value)} style={input}>
                {Object.entries(ESTRATEGIA).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>
            <div style={{ flex: '1 1 90px' }}>
              <span style={lbl}>Semanas (orientación)</span>
              <input type="number" min="0" value={fa.semanas ?? ''}
                onChange={e => setFase(i, 'semanas', e.target.value === '' ? '' : Number(e.target.value))}
                style={input} />
            </div>
            <button onClick={() => onCambio({ ...fila, fases: fila.fases.filter((_, j) => j !== i) })}
              style={{ ...btn(RJ), flexShrink: 0 }}>Quitar fase</button>
          </div>

          <div style={{ marginTop: 7 }}>
            <span style={lbl}>Objetivo de la fase, en una frase</span>
            <input value={fa.objetivo || ''} onChange={e => setFase(i, 'objetivo', e.target.value)} style={input}
              placeholder="Qué tiene que poder hacer el paciente para que la fase se cierre." />
          </div>

          <div style={{ fontSize: 9.5, color: GM, textTransform: 'uppercase', fontWeight: 700,
            letterSpacing: .4, marginTop: 9 }}>
            Criterios de pase · lo que mide que la fase se cerró
          </div>

          {(fa.criterios || []).map((c, j) => (
            <div key={j} style={{ background: WH, border: `1px solid ${GL}`, borderRadius: 6, padding: 8, marginTop: 5 }}>
              <input value={c.que || ''} onChange={e => setCriterio(i, j, 'que', e.target.value)}
                style={{ ...input, marginBottom: 5 }} placeholder="Qué se mide, en palabras" />
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <select value={c.metrica || 'eva'} onChange={e => setCriterio(i, j, 'metrica', e.target.value)}
                  style={{ ...input, flex: '2 1 150px' }}>
                  {METRICAS.map(m => <option key={m.k} value={m.k}>{m.label}</option>)}
                </select>
                <select value={c.operador || '<='} onChange={e => setCriterio(i, j, 'operador', e.target.value)}
                  style={{ ...input, flex: '1 1 110px' }}>
                  {OPERADORES.map(o => <option key={o.k} value={o.k}>{o.label}</option>)}
                </select>
                <input type="number" value={c.umbral ?? ''}
                  onChange={e => setCriterio(i, j, 'umbral', e.target.value === '' ? null : Number(e.target.value))}
                  style={{ ...input, flex: '0 1 80px' }} placeholder="umbral" />
                <select value={c.evidencia || 'CC'} onChange={e => setCriterio(i, j, 'evidencia', e.target.value)}
                  style={{ ...input, flex: '2 1 170px' }}>
                  <option value="CC">Criterio del centro</option>
                  {FUENTES_ELEGIBLES.map(f => <option key={f.k} value={f.k}>{f.nivel} · {f.k}</option>)}
                </select>
                <button onClick={() => setFase(i, 'criterios', fa.criterios.filter((_, cj) => cj !== j))}
                  style={{ ...btn(RJ), flexShrink: 0 }}>Quitar</button>
              </div>
              <div style={{ fontSize: 9.5, color: GM, marginTop: 4, lineHeight: 1.4 }}>
                {METRICAS.find(m => m.k === c.metrica)?.ayuda}
              </div>
            </div>
          ))}

          <button onClick={() => setFase(i, 'criterios', [...(fa.criterios || []),
            { que: '', metrica: 'eva', operador: '<=', umbral: 3, evidencia: 'CC', ref: null }])}
            style={{ ...btn(TL), marginTop: 6 }}>+ Criterio</button>
        </div>
      ))}

      <button onClick={() => onCambio({ ...fila, fases: [...(fila.fases || []),
        { fase: 'carga_progresiva', semanas: 4, objetivo: '', criterios: [] }] })}
        style={{ ...btn(NV), marginBottom: 9 }}>+ Agregar una fase</button>

      <div style={{ marginBottom: 11 }}>
        <span style={lbl}>Ojo — lo que hay que tener en cuenta en este cuadro</span>
        <textarea value={fila.ojo || ''} onChange={e => set('ojo', e.target.value)}
          rows={2} style={{ ...input, resize: 'vertical' }}
          placeholder="El error que se comete seguido en este cuadro, o el límite de la evidencia." />
      </div>

      <div style={{ display: 'flex', gap: 7 }}>
        <button onClick={() => onGuardar(fila)} disabled={trabajando || Boolean(patronMal)}
          style={{ ...btnFull(TL), opacity: (trabajando || patronMal) ? .5 : 1 }}>
          {trabajando ? 'Guardando…' : 'Guardar protocolo'}
        </button>
        <button onClick={onCancelar} style={btn(GM)}>Cancelar</button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// LO QUE NO SE GUARDA
// ═══════════════════════════════════════════════════════════════════════════
// Devuelve el motivo, en palabras, o null si está bien. Está afuera del
// componente para poder probarlo sin navegador.
export function loQueFaltaEnElProtocolo(f) {
  if (!String(f?.nombre || '').trim()) return 'Falta el nombre del cuadro.';
  if (!(f.regiones || []).length) return 'Elegí al menos una región donde se ofrezca este protocolo.';
  const patron = String(f.patron || '').trim();
  if (!patron) return 'Falta el patrón que reconoce el tejido. Sin eso el protocolo nunca se va a aplicar a ningún caso.';
  try { new RegExp(patron, 'i'); } catch (e) { return `El patrón no es válido: ${e.message}`; }
  const dur = Number(f.duracion_semanas);
  if (!dur || dur < 1) return 'Falta la duración total del programa, en semanas. Es el compromiso con el paciente.';
  const fases = f.fases || [];
  if (!fases.length) return 'Un protocolo sin fases no impone ningún esqueleto: agregá al menos una.';
  for (const [i, fa] of fases.entries()) {
    if (!ESTRATEGIA[fa.fase]) return `La fase ${i + 1} no tiene una fase válida elegida.`;
    if (!String(fa.objetivo || '').trim()) {
      return `Falta el objetivo de ${ESTRATEGIA[fa.fase].label}. Es lo que lee quien dé la sesión sin haber evaluado al paciente.`;
    }
    const cs = fa.criterios || [];
    if (!cs.length) {
      return `${ESTRATEGIA[fa.fase].label} no tiene criterios de pase. Una fase sin criterios se cierra por calendario, y cerrar por calendario le da el alta a un tejido que no está listo. Agregá al menos uno medible.`;
    }
    for (const c of cs) {
      if (!String(c.que || '').trim()) return `Hay un criterio de ${ESTRATEGIA[fa.fase].label} sin descripción.`;
      if (c.umbral === null || c.umbral === undefined || c.umbral === '' || Number.isNaN(Number(c.umbral))) {
        return `El criterio "${c.que}" no tiene umbral. Un criterio sin umbral no se puede medir y no frena nada.`;
      }
    }
  }
  // Las fases suman distinto que el total: se avisa en la tarjeta, no se bloquea.
  return null;
}

// Deja la fila lista para la base: números como números, y la evidencia de las
// semanas de fase forzada a CC, porque no puede ser otra cosa.
export function normalizar(f) {
  return {
    ...f,
    duracion_semanas: Number(f.duracion_semanas),
    regiones: f.regiones || [],
    patron: String(f.patron || '').trim(),
    primera_linea: String(f.primera_linea || ''),
    ojo: String(f.ojo || ''),
    activo: f.activo !== false,
    fases: (f.fases || []).map(fa => ({
      fase: fa.fase,
      semanas: Number(fa.semanas) || 0,
      objetivo: String(fa.objetivo || ''),
      criterios: (fa.criterios || []).map(c => ({
        que: String(c.que || ''),
        metrica: c.metrica || 'eva',
        operador: c.operador || '<=',
        umbral: Number(c.umbral),
        evidencia: c.evidencia || 'CC',
        ref: c.ref ?? null,
      })),
    })),
  };
}

function protocoloEnBlanco(region, n) {
  return {
    id: `prot_c${Date.now().toString(36)}`,
    nombre: '',
    regiones: region === 'todas' ? [] : [region],
    patron: '',
    duracion_semanas: 12,
    duracion_evidencia: 'CC',
    primera_linea: '',
    ojo: '',
    fases: [
      { fase: 'proteccion', semanas: 3, objetivo: '', criterios: [] },
      { fase: 'carga_progresiva', semanas: 6, objetivo: '', criterios: [] },
      { fase: 'retorno_funcion', semanas: 3, objetivo: '', criterios: [] },
    ],
    orden: n,
    activo: true,
    origen: 'propio',
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// BaseTecnicas.jsx — LA BASE DE TÉCNICAS, EDITABLE
//
// Manu, 11/12: "incluilo como base de ejercicios en la pestaña de fisio. Pero
// que sea editable."
//
// Las 110 técnicas de terapia manual, IASTM, estiramientos asistidos y
// relajación vivían en un archivo de código: cada cambio suyo pasaba por mí,
// que es exactamente lo contrario de poder delegar. Acá las edita él.
//
// LO QUE ESTA PANTALLA CUIDA
// · El "cómo se aplica" es obligatorio. Una técnica sin el cómo es un nombre
//   suelto, y entonces la sesión vuelve a depender de que Manu esté. Es el
//   problema entero que estamos resolviendo, así que no se guarda sin eso.
// · El IASTM no puede habilitarse en protección desde acá: instrumentar un
//   tejido agudo lo irrita. Si alguna vez corresponde, es una decisión que se
//   toma mirando el caso, no tildando una casilla en una lista.
// · Se apaga, no se borra: una técnica ya usada en planes viejos tiene que
//   poder seguir leyéndose aunque salga del menú.

import { useState, useMemo } from "react";
import {
  BLOQUE, TECNICAS, catalogoVigente, origenDelCatalogo, contarTecnicas, idTecnica,
} from "./bloquesSesion.js";
import { ESTRATEGIA } from "./fases.js";
import { etiquetaRegion } from "./fisioMedidas.js";

const NV = '#0A3D62', TL = '#1BAA86', WH = '#FFFFFF', BG = '#F0F4F8', GL = '#E2E8F0';
const GM = '#94A3B8', GD = '#475569', AM = '#D97706', RJ = '#DC2626', MO = '#7C3AED';

const BLOQUES_EDITABLES = ['preparacion', 'estiramientos', 'relajacion'];
const TIPOS = [
  { k: 'manual', label: 'Terapia manual' },
  { k: 'iastm', label: 'IASTM' },
  { k: 'estiramiento', label: 'Estiramiento asistido' },
  { k: 'relajacion', label: 'Relajación' },
];
const FASES = [
  { k: 'proteccion', label: 'Protección' },
  { k: 'carga_progresiva', label: 'Carga progresiva' },
  { k: 'retorno_funcion', label: 'Retorno a la función' },
];

const card = { background: WH, border: `1px solid ${GL}`, borderRadius: 9, padding: 12, marginBottom: 10 };
const btn = (c) => ({ background: 'none', border: `1px solid ${c}`, color: c, borderRadius: 6,
  padding: '6px 11px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Arial,sans-serif' });
const btnFull = (c) => ({ ...btn(c), background: c, color: WH });
const lbl = { fontSize: 9, color: GM, textTransform: 'uppercase', fontWeight: 700, letterSpacing: .4 };
const input = { border: `1px solid ${GL}`, borderRadius: 6, padding: '7px 9px', fontSize: 12,
  fontFamily: 'Arial,sans-serif', width: '100%', boxSizing: 'border-box' };

// Las filas que la base necesita, derivadas del catálogo del código. Es lo que
// se siembra la primera vez.
export function filasDesdeElCodigo() {
  const filas = [];
  for (const [region, bloques] of Object.entries(TECNICAS)) {
    for (const bloque of BLOQUES_EDITABLES) {
      (bloques[bloque] || []).forEach((t, i) => filas.push({
        id: idTecnica(region, bloque, i),
        region, bloque, tipo: t.tipo, nombre: t.nombre,
        como: t.como || '', estructura: t.estructura || '',
        fases: t.en, orden: i, activa: true, origen: 'catalogo',
      }));
    }
  }
  return filas;
}

// Las filas de la base, con la forma que el resto del sistema espera.
export function catalogoDesdeFilas(filas = []) {
  const cat = {};
  for (const f of filas) {
    if (!f.activa) continue;
    cat[f.region] = cat[f.region] || { preparacion: [], estiramientos: [], relajacion: [] };
    (cat[f.region][f.bloque] = cat[f.region][f.bloque] || []).push({
      id: f.id, nombre: f.nombre, como: f.como, estructura: f.estructura,
      en: Array.isArray(f.fases) ? f.fases : [], tipo: f.tipo,
    });
  }
  return cat;
}

export default function BaseTecnicas({ tecnicas = [], origen, problema, saveTecnica, sembrar, fs }) {
  const [region, setRegion] = useState('hombro');
  const [bloque, setBloque] = useState('preparacion');
  const [editando, setEditando] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [trabajando, setTrabajando] = useState(false);

  const regiones = useMemo(() => Object.keys(catalogoVigente()), []);
  const enBase = origen === 'base';

  // Lo que se muestra: las filas de la base si las hay, y si no el catálogo
  // del código, en la misma forma, marcado como de sólo lectura.
  const filas = useMemo(() => {
    if (enBase) return tecnicas.filter(t => t.region === region && t.bloque === bloque);
    return (catalogoVigente()[region]?.[bloque] || []).map((t, i) => ({
      id: idTecnica(region, bloque, i), region, bloque, tipo: t.tipo, nombre: t.nombre,
      como: t.como, estructura: t.estructura, fases: t.en, orden: i, activa: true, origen: 'catalogo',
    }));
  }, [enBase, tecnicas, region, bloque]);

  const guardar = async (fila) => {
    setAviso(null);
    // El cómo es la razón de ser de todo esto.
    if (!String(fila.nombre || '').trim()) {
      setAviso({ mal: true, texto: 'Falta el nombre de la técnica.' }); return;
    }
    if (String(fila.como || '').trim().length < 20) {
      setAviso({ mal: true, texto: 'Falta el "cómo se aplica", o es demasiado corto. Es lo que hace que la técnica la pueda dar alguien que no evaluó al paciente: sin eso vuelve a ser un nombre suelto.' });
      return;
    }
    if (!(fila.fases || []).length) {
      setAviso({ mal: true, texto: 'Elegí al menos una fase en la que corresponda.' }); return;
    }
    setTrabajando(true);
    try {
      await saveTecnica(fila);
      setEditando(null);
      setAviso({ mal: false, texto: `Guardada: ${fila.nombre}.` });
    } catch (e) {
      setAviso({ mal: true, texto: e?.message || 'No se pudo guardar.' });
    } finally { setTrabajando(false); }
  };

  const sembrarTodo = async () => {
    setAviso(null); setTrabajando(true);
    try {
      const n = await sembrar(filasDesdeElCodigo());
      setAviso({ mal: false, texto: `Se cargaron ${n} técnicas a la base. Ya se pueden editar, y lo que edites manda sobre el código.` });
    } catch (e) {
      setAviso({ mal: true, texto: e?.message || 'No se pudo cargar el catálogo.' });
    } finally { setTrabajando(false); }
  };

  return (
    <div style={{ padding: 14 }}>
      <div style={{ ...card, background: NV, border: 'none' }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: WH }}>Base de técnicas de la sesión</div>
        <div style={{ fontSize: 11, color: '#93C5FD', marginTop: 3, lineHeight: 1.5 }}>
          Terapia manual, IASTM, estiramientos asistidos y relajación. Son los tres
          bloques de la sesión que no se llenan con ejercicios. Los otros tres
          —movilidad, isométricos y carga— salen de la biblioteca de ejercicios.
        </div>
      </div>

      {/* De dónde sale lo que se está viendo. Importa: si todavía sale del
          código, lo que se edite acá no se guarda. */}
      <div style={{ ...card, borderLeft: `4px solid ${enBase ? TL : AM}` }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: enBase ? TL : AM }}>
          {enBase
            ? `${tecnicas.length} técnicas en la base · editables`
            : `${contarTecnicas()} técnicas desde el código · todavía no editables`}
        </div>
        {problema && (
          <div style={{ fontSize: 11, color: GD, marginTop: 5, lineHeight: 1.5 }}>{problema}</div>
        )}
        {!enBase && !problema && (
          <div style={{ fontSize: 11, color: GD, marginTop: 5, lineHeight: 1.5 }}>
            La tabla está vacía. Cargá el catálogo una vez y a partir de ahí todo se
            edita desde acá. El código queda como respaldo: si algún día la base
            falla, la clínica sigue andando con él.
          </div>
        )}
        {!enBase && (
          <button onClick={sembrarTodo} disabled={trabajando}
            style={{ ...btnFull(TL), marginTop: 9, opacity: trabajando ? .5 : 1 }}>
            {trabajando ? 'Cargando…' : `Cargar las ${contarTecnicas()} técnicas a la base`}
          </button>
        )}
      </div>

      {/* Región y bloque */}
      <div style={{ ...card, display: 'flex', gap: 9, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 160px' }}>
          <span style={lbl}>Región</span>
          <select value={region} onChange={e => { setRegion(e.target.value); setEditando(null); }} style={input}>
            {regiones.map(r => <option key={r} value={r}>{etiquetaRegion(r)}</option>)}
          </select>
        </div>
        <div style={{ flex: '1 1 200px' }}>
          <span style={lbl}>Bloque de la sesión</span>
          <select value={bloque} onChange={e => { setBloque(e.target.value); setEditando(null); }} style={input}>
            {BLOQUES_EDITABLES.map(b => <option key={b} value={b}>{BLOQUE[b].nombre}</option>)}
          </select>
        </div>
      </div>

      <div style={{ fontSize: 11, color: GD, background: BG, borderRadius: 7,
        padding: '8px 11px', marginBottom: 10, lineHeight: 1.5 }}>
        <strong>{BLOQUE[bloque].nombre}:</strong> {BLOQUE[bloque].objetivo} {BLOQUE[bloque].nota}
      </div>

      {aviso && (
        <div style={{ fontSize: 11, lineHeight: 1.5, borderRadius: 7, padding: '9px 12px', marginBottom: 10,
          background: aviso.mal ? '#FEF2F2' : '#ECFDF5',
          border: `1px solid ${aviso.mal ? '#FECACA' : '#A7F3D0'}`,
          color: aviso.mal ? '#991B1B' : '#065F46' }}>{aviso.texto}</div>
      )}

      {enBase && !editando && (
        <button onClick={() => setEditando({
          id: `tec_${region}_${bloque}_c${Date.now().toString(36)}`,
          region, bloque, tipo: bloque === 'preparacion' ? 'manual' : bloque === 'estiramientos' ? 'estiramiento' : 'relajacion',
          nombre: '', como: '', estructura: '', fases: ['carga_progresiva'],
          orden: filas.length, activa: true, origen: 'propia',
        })} style={{ ...btn(TL), marginBottom: 10 }}>+ Agregar una técnica tuya</button>
      )}

      {editando && (
        <Editor fila={editando} onCambio={setEditando} onGuardar={guardar}
          onCancelar={() => { setEditando(null); setAviso(null); }} trabajando={trabajando} />
      )}

      {filas.length === 0 && !editando && (
        <div style={{ ...card, borderStyle: 'dashed', textAlign: 'center', padding: 22 }}>
          <div style={{ fontSize: 12, color: GM, lineHeight: 1.5 }}>
            No hay técnicas de {BLOQUE[bloque].nombre.toLowerCase()} para {etiquetaRegion(region)}.
            {enBase ? ' Agregá la primera.' : ''}
          </div>
        </div>
      )}

      {filas.map(f => (
        <div key={f.id} style={{ ...card, opacity: f.activa ? 1 : .55,
          borderLeft: `3px solid ${f.tipo === 'iastm' ? MO : TL}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, fontWeight: 800 }}>{f.nombre}</span>
                <span style={{ fontSize: 9, color: f.tipo === 'iastm' ? MO : GM,
                  border: `1px solid ${f.tipo === 'iastm' ? '#DDD6FE' : GL}`, borderRadius: 99, padding: '1px 7px' }}>
                  {TIPOS.find(t => t.k === f.tipo)?.label || f.tipo}
                </span>
                {f.origen === 'propia' && <span style={{ fontSize: 9, color: TL }}>tuya</span>}
                {!f.activa && <span style={{ fontSize: 9, color: RJ }}>apagada</span>}
              </div>
              <div style={{ fontSize: 10.5, color: GD, marginTop: 4, lineHeight: 1.5 }}>{f.como}</div>
              {f.estructura && <div style={{ fontSize: 9.5, color: GM, marginTop: 2 }}>Sobre: {f.estructura}</div>}
              <div style={{ fontSize: 9.5, color: NV, marginTop: 3 }}>
                {(f.fases || []).map(k => FASES.find(x => x.k === k)?.label || k).join(' · ')}
              </div>
            </div>
            {enBase && (
              <div style={{ display: 'flex', gap: 6, flexShrink: 0, alignItems: 'flex-start' }}>
                <button onClick={() => { setEditando({ ...f }); setAviso(null); }} style={btn(NV)}>Editar</button>
                <button onClick={() => guardar({ ...f, activa: !f.activa })} style={btn(f.activa ? GM : TL)}>
                  {f.activa ? 'Apagar' : 'Encender'}
                </button>
              </div>
            )}
          </div>
        </div>
      ))}

      {!enBase && filas.length > 0 && (
        <div style={{ fontSize: 10, color: GM, lineHeight: 1.5, marginTop: 4 }}>
          Esto se está leyendo del código, así que no se puede editar todavía. Cargá
          el catálogo a la base con el botón de arriba.
        </div>
      )}
    </div>
  );
}

function Editor({ fila, onCambio, onGuardar, onCancelar, trabajando }) {
  const set = (k, v) => onCambio({ ...fila, [k]: v });
  const toggleFase = (k) => {
    const hay = (fila.fases || []).includes(k);
    set('fases', hay ? fila.fases.filter(f => f !== k) : [...(fila.fases || []), k]);
  };
  // La regla que no se tilda a mano: el IASTM en tejido agudo.
  const iastmEnAgudo = fila.tipo === 'iastm';

  return (
    <div style={{ ...card, border: `2px solid ${NV}` }}>
      <div style={{ fontSize: 12, fontWeight: 800, color: NV, marginBottom: 9 }}>
        {fila.origen === 'propia' && !fila.nombre ? 'Nueva técnica' : 'Editando'}
      </div>

      <div style={{ marginBottom: 9 }}>
        <span style={lbl}>Nombre</span>
        <input value={fila.nombre} onChange={e => set('nombre', e.target.value)}
          placeholder="Cómo le decís a esta técnica en el centro" style={input} />
      </div>

      <div style={{ marginBottom: 9 }}>
        <span style={lbl}>Cómo se aplica</span>
        <textarea value={fila.como} onChange={e => set('como', e.target.value)} rows={3}
          placeholder="Posición del paciente, qué hace el terapeuta, cuántos segundos o pasadas, y cuándo suspender."
          style={{ ...input, resize: 'vertical' }} />
        <div style={{ fontSize: 9.5, color: GM, marginTop: 3, lineHeight: 1.45 }}>
          Es lo único obligatorio además del nombre. Sin esto la técnica es un nombre
          suelto y la sesión vuelve a depender de que estés vos.
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9, marginBottom: 9 }}>
        <div>
          <span style={lbl}>Sobre qué estructura</span>
          <input value={fila.estructura} onChange={e => set('estructura', e.target.value)}
            placeholder="Tendón, cápsula, músculo…" style={input} />
        </div>
        <div>
          <span style={lbl}>Tipo</span>
          <select value={fila.tipo} onChange={e => set('tipo', e.target.value)} style={input}>
            {TIPOS.map(t => <option key={t.k} value={t.k}>{t.label}</option>)}
          </select>
        </div>
      </div>

      <div style={{ marginBottom: 9 }}>
        <span style={lbl}>En qué fases corresponde</span>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
          {FASES.map(f => {
            const elegida = (fila.fases || []).includes(f.k);
            const bloqueada = iastmEnAgudo && f.k === 'proteccion';
            return (
              <button key={f.k} type="button" disabled={bloqueada}
                onClick={() => toggleFase(f.k)}
                style={{ ...btn(bloqueada ? GL : elegida ? NV : GM),
                  background: elegida ? NV : WH, color: elegida ? WH : bloqueada ? GM : GD,
                  cursor: bloqueada ? 'not-allowed' : 'pointer' }}>
                {f.label}
              </button>
            );
          })}
        </div>
        {iastmEnAgudo && (
          <div style={{ fontSize: 9.5, color: MO, marginTop: 5, lineHeight: 1.45 }}>
            El IASTM no se habilita en protección: instrumentar un tejido agudo lo
            irrita. Si en un caso puntual corresponde, es una decisión que se toma
            mirando a ese paciente, no dejándola prendida para todos.
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
        <button onClick={() => onGuardar(fila)} disabled={trabajando}
          style={{ ...btnFull(TL), opacity: trabajando ? .5 : 1 }}>
          {trabajando ? 'Guardando…' : 'Guardar'}
        </button>
        <button onClick={onCancelar} style={btn(GD)}>Cancelar</button>
      </div>
    </div>
  );
}

// Exportado para el arnés: las fases que una técnica puede declarar según su
// tipo. La regla vive acá y en una sola forma.
export function fasesPermitidas(tipo) {
  return tipo === 'iastm'
    ? ['carga_progresiva', 'retorno_funcion']
    : Object.keys(ESTRATEGIA);
}

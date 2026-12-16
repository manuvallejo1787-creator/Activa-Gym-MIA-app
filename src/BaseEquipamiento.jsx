// ═══════════════════════════════════════════════════════════════════════════
// BaseEquipamiento.jsx — QUÉ TIENE EL GYM
//
// Manu, 16/12: "quiero agregar a la base de datos una plantilla editable de
// las máquinas disponibles para que la IA quede actualizada si mañana se
// agrega algo".
//
// Es la pantalla más barata de todas y la que más cambia el resultado: un
// interruptor por máquina. Apagar una saca del juego todos los ejercicios que
// no se pueden hacer sin ella, para el motor Y para la IA, en el mismo
// momento. Encender una los devuelve.
//
// Por eso cada fila muestra ANTES de tocar nada cuántos ejercicios se lleva
// puestos: apagar "Mancuernas" no es lo mismo que apagar "Slackline", y sin
// ese número la decisión se toma a ciegas.
//
// Lo que esta pantalla NO hace: tocar el catálogo de ejercicios. Los 443
// siguen con su texto de equipamiento como está escrito. Esto sólo dice qué
// hay, y src/equipamiento.js traduce lo uno contra lo otro.
// ═══════════════════════════════════════════════════════════════════════════

import React, { useMemo, useState } from 'react';
import {
  EQUIPAMIENTOS, filasDesdeElCodigo, idDe, impactoDe, soloPosibles,
} from './equipamiento.js';

const NV = '#0A3D62', TL = '#1BAA86', WH = '#FFFFFF', BG = '#F0F4F8', GL = '#E2E8F0';
const GM = '#94A3B8', GD = '#475569', AM = '#D97706', RJ = '#DC2626';

const card = { background: WH, border: `1px solid ${GL}`, borderRadius: 9, padding: 12, marginBottom: 10 };
const btn = (c) => ({ background: 'none', border: `1px solid ${c}`, color: c, borderRadius: 6,
  padding: '5px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer' });
const btnFull = (c) => ({ ...btn(c), background: c, color: WH });
const lbl = { fontSize: 9, color: GM, textTransform: 'uppercase', fontWeight: 700, letterSpacing: .4 };
const input = { border: `1px solid ${GL}`, borderRadius: 6, padding: '7px 9px', fontSize: 12,
  width: '100%', boxSizing: 'border-box', fontFamily: 'inherit' };

export default function BaseEquipamiento({ equipamiento = [], origen, problema, saveEquipo, sembrar, exs = [] }) {
  const [aviso, setAviso] = useState(null);
  const [trabajando, setTrabajando] = useState(null);
  const [nuevo, setNuevo] = useState('');
  const [verCaidos, setVerCaidos] = useState(false);

  const enBase = origen === 'base';
  const filas = useMemo(
    () => (enBase ? equipamiento : filasDesdeElCodigo()),
    [enBase, equipamiento],
  );

  // Cuántos ejercicios depende de cada cosa, calculado contra el catálogo real.
  const impacto = useMemo(() => impactoDe(exs), [exs]);

  // Qué queda afuera con lo que está marcado AHORA. Se recalcula en vivo, así
  // el número de abajo se mueve apenas se toca un interruptor.
  const hay = useMemo(
    () => new Set(filas.filter(e => e.disponible).map(e => e.nombre)),
    [filas],
  );
  const { posibles, descartados } = useMemo(() => soloPosibles(exs, hay), [exs, hay]);

  const alternar = async (e) => {
    setAviso(null); setTrabajando(e.id);
    try {
      await saveEquipo({ ...e, disponible: !e.disponible });
    } catch (err) {
      setAviso({ mal: true, texto: err?.message || 'No se pudo guardar el cambio.' });
    } finally { setTrabajando(null); }
  };

  const guardarNota = async (e, notas) => {
    try { await saveEquipo({ ...e, notas }); }
    catch (err) { setAviso({ mal: true, texto: err?.message || 'No se pudo guardar la nota.' }); }
  };

  const agregar = async () => {
    const nombre = nuevo.trim();
    if (!nombre) return;
    if (filas.some(e => e.nombre.toLowerCase() === nombre.toLowerCase())) {
      setAviso({ mal: true, texto: `"${nombre}" ya está en la lista.` });
      return;
    }
    setAviso(null); setTrabajando('nuevo');
    try {
      await saveEquipo({
        id: idDe(nombre) + '_' + Date.now().toString(36).slice(-4),
        nombre, disponible: true, notas: '',
        orden: filas.length, origen: 'propio',
      });
      setNuevo('');
      setAviso({ mal: false, texto:
        `"${nombre}" agregado. Para que empiece a habilitar ejercicios, el texto de equipamiento de esos ejercicios en el catálogo tiene que nombrarlo.` });
    } catch (err) {
      setAviso({ mal: true, texto: err?.message || 'No se pudo agregar.' });
    } finally { setTrabajando(null); }
  };

  const sembrarTodo = async () => {
    setAviso(null); setTrabajando('semilla');
    try {
      const n = await sembrar(filasDesdeElCodigo());
      setAviso({ mal: false, texto: `Se cargaron ${n} equipamientos a la base. Ya se pueden editar.` });
    } catch (err) {
      setAviso({ mal: true, texto: err?.message || 'No se pudo cargar la lista.' });
    } finally { setTrabajando(null); }
  };

  return (
    <div style={{ padding: 14 }}>
      <div style={{ ...card, background: NV, border: 'none' }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: WH }}>Equipamiento del gym</div>
        <div style={{ fontSize: 11, color: '#93C5FD', marginTop: 3, lineHeight: 1.5 }}>
          Lo que esté apagado acá deja de aparecer en los planes, en los que arma
          el motor y en los que arma la IA. Si mañana entra una máquina nueva, se
          enciende y vuelve a estar disponible en el momento.
        </div>
      </div>

      {/* El número que importa, en vivo. */}
      <div style={{ ...card, display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: TL }}>{posibles.length}</div>
          <div style={lbl}>ejercicios disponibles</div>
        </div>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: descartados.length ? AM : GM }}>
            {descartados.length}
          </div>
          <div style={lbl}>fuera de juego</div>
        </div>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: NV }}>
            {filas.filter(e => e.disponible).length}<span style={{ fontSize: 13, color: GM }}>/{filas.length}</span>
          </div>
          <div style={lbl}>equipamientos encendidos</div>
        </div>
        {descartados.length > 0 && (
          <button onClick={() => setVerCaidos(!verCaidos)} style={{ ...btn(GD), marginLeft: 'auto' }}>
            {verCaidos ? 'Ocultar' : 'Ver cuáles quedan afuera'}
          </button>
        )}
      </div>

      {verCaidos && (
        <div style={{ ...card, background: BG }}>
          <div style={{ ...lbl, marginBottom: 6 }}>Ejercicios que hoy no se pueden hacer</div>
          {descartados.map(d => (
            <div key={d.id} style={{ fontSize: 11, color: GD, lineHeight: 1.6 }}>
              · {d.nombre} <span style={{ color: AM }}>— falta {d.falta.join(' + ')}</span>
            </div>
          ))}
        </div>
      )}

      {!enBase && (
        <div style={{ ...card, borderLeft: `4px solid ${AM}` }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: AM }}>
            Todavía no editable — se está leyendo del código
          </div>
          {problema && <div style={{ fontSize: 11, color: GD, marginTop: 5, lineHeight: 1.5 }}>{problema}</div>}
          <button onClick={sembrarTodo} disabled={trabajando === 'semilla'}
            style={{ ...btnFull(TL), marginTop: 9, opacity: trabajando === 'semilla' ? .5 : 1 }}>
            {trabajando === 'semilla' ? 'Cargando…' : `Cargar los ${EQUIPAMIENTOS.length} a la base`}
          </button>
        </div>
      )}

      {aviso && (
        <div style={{ fontSize: 11, lineHeight: 1.5, borderRadius: 7, padding: '9px 12px', marginBottom: 10,
          background: aviso.mal ? '#FEF2F2' : '#ECFDF5',
          border: `1px solid ${aviso.mal ? '#FECACA' : '#A7F3D0'}`,
          color: aviso.mal ? '#991B1B' : '#065F46' }}>{aviso.texto}</div>
      )}

      {enBase && (
        <div style={{ ...card, display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 200px' }}>
            <span style={lbl}>Agregar algo que no esté en la lista</span>
            <input value={nuevo} onChange={e => setNuevo(e.target.value)} style={input}
              placeholder="Ej: Máquina de press de pecho" />
          </div>
          <button onClick={agregar} disabled={!nuevo.trim() || trabajando === 'nuevo'}
            style={{ ...btnFull(TL), opacity: (!nuevo.trim() || trabajando === 'nuevo') ? .5 : 1 }}>
            {trabajando === 'nuevo' ? 'Agregando…' : 'Agregar'}
          </button>
        </div>
      )}

      {filas.map(e => {
        const imp = impacto[e.nombre] || { usan: 0, sinAlternativa: 0 };
        return (
          <div key={e.id} style={{ ...card, padding: 10,
            borderLeft: `3px solid ${e.disponible ? TL : GL}`,
            opacity: e.disponible ? 1 : .7 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <button onClick={() => enBase && alternar(e)} disabled={!enBase || trabajando === e.id}
                style={{ ...(e.disponible ? btnFull(TL) : btn(GM)), minWidth: 64,
                  cursor: enBase ? 'pointer' : 'default', opacity: trabajando === e.id ? .5 : 1 }}>
                {trabajando === e.id ? '…' : e.disponible ? 'Lo tengo' : 'No'}
              </button>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 700 }}>
                  {e.nombre}
                  {e.origen === 'propio' && <span style={{ fontSize: 9, color: TL, marginLeft: 6 }}>agregado por vos</span>}
                </div>
                <div style={{ fontSize: 10, color: GM, marginTop: 2 }}>
                  {imp.usan === 0
                    ? 'Ningún ejercicio del catálogo lo nombra'
                    : `${imp.usan} ejercicio${imp.usan === 1 ? '' : 's'} lo usan · ${imp.sinAlternativa} se cae${imp.sinAlternativa === 1 ? '' : 'n'} si falta`}
                </div>
              </div>
            </div>
            {enBase && (
              <input defaultValue={e.notas || ''}
                onBlur={ev => { if (ev.target.value !== (e.notas || '')) guardarNota(e, ev.target.value); }}
                style={{ ...input, marginTop: 7, fontSize: 11 }}
                placeholder="Nota: cuántos hay, en qué estado, dónde está…" />
            )}
          </div>
        );
      })}

      {!enBase && (
        <div style={{ fontSize: 10, color: GM, lineHeight: 1.5, marginTop: 4 }}>
          Esto se está leyendo del código, así que los interruptores no se pueden
          tocar todavía. Cargá la lista a la base con el botón de arriba.
        </div>
      )}
    </div>
  );
}

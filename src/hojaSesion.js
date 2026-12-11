// ═══════════════════════════════════════════════════════════════════════════
// hojaSesion.js — LA HOJA QUE EL FISIO SE LLEVA A LA SALA
//
// Manu, 11/12: el PDF del plan no imprimía los bloques; la pantalla sí. "Si
// vas a delegar la sesión, el papel que le das al fisio tiene que salir igual
// que la pantalla."
//
// Es el documento del CENTRO, no del socio. El del socio es el informe del
// plan, que desde el 10/12 sale sin los ejercicios detallados salvo que Manu
// lo encienda. Éste es al revés: trae todo, porque es lo que hace que la
// sesión la pueda dar alguien que no evaluó al paciente. Esa es la pieza que
// convierte "el protocolo lo tiene Manu en la cabeza" en "el protocolo está
// escrito y se delega".
//
// Sale de `armarSesionDetallada`, la MISMA función que dibuja la pantalla: no
// hay dos versiones de la sesión que se puedan desincronizar. Si la pantalla
// muestra seis bloques, el papel trae seis bloques.
import { brandHeaderHTML, footerHTML, getPrintCSS } from "./printStyles.js";
import { armarSesionDetallada } from "./bloquesSesion.js";
import { etiquetaRegion } from "./fisioMedidas.js";

const esc = (t) => String(t ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const fmt = (f) => (f ? String(f).slice(0, 10).split('-').reverse().join('/') : '—');

const ETIQUETA_ORIGEN = {
  manual: 'Terapia manual', iastm: 'IASTM',
  estiramiento: 'Estiramiento asistido', relajacion: 'Relajación',
  ejercicio: 'Ejercicio',
};

// `sesion` es una entrada de agendaDelPlan (trae n, semana, fase, ejercicios,
// reevaluaciones). `detallada` se puede pasar ya armada —la pantalla ya la
// tiene— o se arma acá.
export function hojaDeSesionHTML({
  paciente, plan, sesion, detallada = null, marca = {}, evaluador = '',
}) {
  if (!paciente || !sesion) return null;

  const region = sesion.regiones?.[0]?.region || sesion.region || null;
  const d = detallada || (region && sesion.fase
    ? (() => { try {
        return armarSesionDetallada({
          region, estrategia: sesion.fase, ejercicios: sesion.ejercicios || [],
          tecnicasElegidas: sesion.tecnicas || null,
        });
      } catch { return null; } })()
    : null);

  const nav = marca.colorPrimary || '#0A3D62';
  const verde = marca.colorSecondary || '#1BAA86';

  // ── La cabecera de trabajo: lo que hay que tener a la vista toda la sesión
  const techo = sesion.evaRango?.max;
  const cabecera = `
    <div style="border:1.5px solid ${nav};border-radius:7px;padding:10px 13px;margin:12px 0;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
      <div>
        <div style="font-size:9px;color:#777;text-transform:uppercase;letter-spacing:.5px">Sesión</div>
        <div style="font-size:19px;font-weight:800;color:${nav};line-height:1.1">#${esc(sesion.n)}</div>
        <div style="font-size:9px;color:#666">semana ${esc(sesion.semana)}</div>
      </div>
      <div>
        <div style="font-size:9px;color:#777;text-transform:uppercase;letter-spacing:.5px">Región y fase</div>
        <div style="font-size:12px;font-weight:700">${esc(region ? etiquetaRegion(region) : '—')}</div>
        <div style="font-size:10px;color:#666">${esc(sesion.faseLabel || sesion.fase || '')}</div>
      </div>
      <div>
        <div style="font-size:9px;color:#777;text-transform:uppercase;letter-spacing:.5px">Duración estimada</div>
        <div style="font-size:12px;font-weight:700">${d ? `${esc(d.minutos.min)}–${esc(d.minutos.max)} min` : '—'}</div>
        <div style="font-size:9px;color:#666">${d ? `${esc(d.totalItems)} items` : ''}</div>
      </div>
      <div>
        <div style="font-size:9px;color:#777;text-transform:uppercase;letter-spacing:.5px">Techo de dolor</div>
        <div style="font-size:19px;font-weight:800;color:${techo != null ? '#D97706' : '#999'};line-height:1.1">
          ${techo != null ? `${esc(techo)}/10` : '—'}
        </div>
        <div style="font-size:9px;color:#666">durante el trabajo</div>
      </div>
    </div>`;

  // ── La reevaluación, ARRIBA, si esta sesión cierra una fase ──────────────
  // Medir después de haber trabajado cambia el número, así que en el papel va
  // antes que los bloques, igual que en la pantalla.
  const reev = (sesion.reevaluaciones || []).length ? `
    <div style="border:1.5px solid #7C3AED;background:#F5F3FF;border-radius:7px;padding:11px 13px;margin-bottom:12px">
      <div style="font-size:11px;font-weight:800;color:#7C3AED">Esta sesión cierra una fase: medir ANTES de trabajar</div>
      <div style="font-size:9px;color:#444;margin:3px 0 8px;line-height:1.45">
        No es una evaluación nueva: es el recorte de la evaluación inicial que los
        criterios de esta fase necesitan. Medir después de trabajar cambia el número.
      </div>
      ${sesion.reevaluaciones.map(rv => `
        <div style="margin-bottom:7px">
          <div style="font-size:10px;font-weight:700">${esc(rv.regionLabel)} · ${esc(rv.faseLabel)}</div>
          <table style="width:100%;border-collapse:collapse;margin-top:3px">
            ${rv.mediciones.map(m => `
              <tr>
                <td style="font-size:9.5px;padding:3px 0;border-bottom:1px dotted #C4B5FD">
                  ${esc(m.que || m.label || m.metrica)}${m.ref ? ` <span style="color:#888">(${esc(m.ref)})</span>` : ''}
                </td>
                <td style="width:90px;border-bottom:1px solid #7C3AED"></td>
              </tr>`).join('')}
          </table>
        </div>`).join('')}
    </div>` : '';

  // ── LOS BLOQUES ─────────────────────────────────────────────────────────
  const bloques = !d ? `
    <div style="font-size:10px;color:#B45309;border:1px dashed #FBBF24;border-radius:6px;padding:10px">
      No se pudo armar la sesión detallada: falta la región o la fase del plan.
      Esta hoja sale con los datos de cabecera, pero los bloques salen del plan.
    </div>`
    : d.bloques.map(b => `
      <div style="border:1px solid #E5E7EB;border-left:3px solid ${b.items.length ? verde : '#D1D5DB'};border-radius:6px;margin-bottom:9px;page-break-inside:avoid">
        <div style="background:#F7F9FB;padding:7px 11px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <div>
            <div style="font-size:11.5px;font-weight:800;color:${nav}">${esc(b.n)}. ${esc(b.nombre)}</div>
            <div style="font-size:9px;color:#555;line-height:1.4">${esc(b.objetivo)}</div>
          </div>
          ${b.dosisEnPalabras ? `
            <div style="text-align:right;max-width:240px">
              <div style="font-size:8.5px;color:#777;text-transform:uppercase;letter-spacing:.4px">Dosis del bloque</div>
              <div style="font-size:10px;font-weight:700;color:${nav}">${esc(b.dosisEnPalabras)}</div>
              ${b.dosis?.intensidad ? `<div style="font-size:8.5px;color:#666;line-height:1.35">${esc(b.dosis.intensidad)}</div>` : ''}
            </div>` : ''}
        </div>
        ${b.dosis?.nota ? `<div style="font-size:9px;color:#6D28D9;padding:5px 11px 0;line-height:1.45">${esc(b.dosis.nota)}</div>` : ''}
        ${b.evidencia ? `<div style="font-size:8px;color:#6B7280;padding:4px 11px 0;line-height:1.4">
          <span style="border:1px solid ${b.evidencia.nivel.color};color:${b.evidencia.nivel.color};border-radius:9px;padding:0 5px">${esc(b.evidencia.nivel.label)}</span>
          ${b.evidencia.fuente ? esc(b.evidencia.fuente.cita) : esc(b.evidencia.texto)}
          ${b.evidencia.advertencia ? `<br/><span style="color:#B45309">${esc(b.evidencia.advertencia)}</span>` : ''}
        </div>` : ''}
        <div style="padding:6px 11px 9px">
          ${b.vacioPorque ? `<div style="font-size:9px;color:#B45309;line-height:1.45">${esc(b.vacioPorque)}</div>` : ''}
          ${b.items.map(it => `
            <div style="display:flex;gap:8px;align-items:flex-start;margin:4px 0;border-bottom:1px dotted #E5E7EB;padding-bottom:4px">
              <span style="font-size:13px;color:#999;line-height:1">☐</span>
              <div style="flex:1;min-width:0">
                <div style="font-size:10px">
                  <strong>${esc(it.nombre)}</strong>
                  ${it.origen && it.origen !== 'ejercicio'
                    ? `<span style="font-size:8px;color:#7C3AED;border:1px solid #DDD6FE;border-radius:9px;padding:0 5px;margin-left:5px">${esc(ETIQUETA_ORIGEN[it.origen] || it.origen)}</span>`
                    : ''}
                </div>
                ${it.como ? `<div style="font-size:9px;color:#374151;line-height:1.45"><b>Cómo:</b> ${esc(it.como)}</div>` : ''}
                ${it.estructura ? `<div style="font-size:8.5px;color:#777">Sobre: ${esc(it.estructura)}</div>` : ''}
                ${it.detalle ? `<div style="font-size:9px;color:${nav}">${esc(it.detalle)}</div>` : ''}
                ${it.porQue ? `<div style="font-size:8.5px;color:#1D4ED8;font-style:italic">Por qué en este caso: ${esc(it.porQue)}</div>` : ''}
              </div>
            </div>`).join('')}
        </div>
      </div>`).join('');

  // ── Lo que hay que anotar al cerrar ─────────────────────────────────────
  const cierre = `
    <div style="border:1px solid #E5E7EB;border-radius:6px;padding:10px 12px;margin-top:12px;page-break-inside:avoid">
      <div style="font-size:11px;font-weight:800;color:${nav};margin-bottom:7px">Al cerrar la sesión</div>
      <table style="width:100%;border-collapse:collapse;font-size:9.5px">
        <tr>
          <td style="padding:5px 0;width:33%">Fecha en que se dio</td>
          <td style="border-bottom:1px solid #333"></td>
        </tr>
        <tr>
          <td style="padding:5px 0">Dolor al empezar &nbsp;/&nbsp; al terminar</td>
          <td style="border-bottom:1px solid #333"></td>
        </tr>
        <tr>
          <td style="padding:5px 0">Síntomas neurales: irradiación, parestesias, pérdida de fuerza</td>
          <td style="border-bottom:1px solid #333"></td>
        </tr>
      </table>
      <div style="font-size:9.5px;margin-top:8px">Qué pasó: cómo toleró, qué hubo que bajar, qué dijo el paciente</div>
      <div style="border-bottom:1px solid #CCC;height:16px"></div>
      <div style="border-bottom:1px solid #CCC;height:16px"></div>
      <div style="font-size:8.5px;color:#777;margin-top:7px;line-height:1.45">
        Esto se carga después en la app, en la sesión del tratamiento: ahí queda registrado
        con su fecha y se compara lo prescrito con lo que se hizo.
        ${techo != null ? `Si el dolor pasó de ${esc(techo)}/10 durante el trabajo, la dosis estuvo alta: anotarlo.` : ''}
      </div>
    </div>`;

  const avisos = (d?.avisos || []).length ? `
    <div style="font-size:9px;color:#92400E;background:#FEF3C7;border:1px solid #FDE68A;border-radius:6px;padding:7px 10px;margin-top:10px;line-height:1.45">
      ${d.avisos.map(a => esc(a)).join('<br/>')}
    </div>` : '';

  return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">
<title>Sesión #${esc(sesion.n)} — ${esc(paciente.nombre)} ${esc(paciente.apellido || '')}</title>
<style>${getPrintCSS(nav, verde)}
  @page { margin: 12mm; }
  body { font-family: Arial, Helvetica, sans-serif; }
</style></head><body>
${brandHeaderHTML({
  titulo: `Hoja de sesión · ${esc(paciente.nombre)} ${esc(paciente.apellido || '')}`,
  subtitulo: plan?.nombre ? `${esc(plan.nombre)} · inicio ${fmt(plan.fecha_inicio)}` : '',
  fecha: fmt(new Date().toISOString()),
  extraMeta: evaluador ? `Responsable del plan: ${esc(evaluador)}` : '',
})}
<div style="font-size:9px;color:#777;margin:6px 0 0;line-height:1.45">
  Documento interno del centro. No se entrega al socio: contiene el protocolo
  —cómo se aplica cada técnica, su dosis y su umbral de dolor—.
</div>
${cabecera}
${reev}
${bloques}
${cierre}
${avisos}
${footerHTML({ pieTexto: 'Hoja de sesión · Método Activa Integra' })}
<script>window.onload=()=>{window.print()}<\/script>
</body></html>`;
}

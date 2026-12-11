// ═══════════════════════════════════════════════════════════════════════════
// EL INFORME DE REHABILITACIÓN
// ═══════════════════════════════════════════════════════════════════════════
// LO QUE MANU REPORTÓ EL 27/11/2026
// "El PDF generado no brinda información adecuada ni suficiente."
//
// LA CAUSA, QUE NO ESTABA EN EL PDF
// El PDF era pobre porque no tenía qué imprimir. La IA devolvía una lista de
// 5-8 ejercicios y tres frases de criterio, así que el PDF imprimía una lista
// de 5-8 ejercicios y tres frases. Arreglar el PDF sin arreglar lo que la IA
// produce habría sido maquillar un documento vacío.
//
// Ahora hay un razonamiento clínico completo detrás, así que esto imprime:
//   · qué NO se puede dejar pasar, primero y en rojo — si hay que derivar, eso
//     manda sobre cualquier programa de ejercicios
//   · la formulación del caso y la interpretación de los hallazgos
//   · las hipótesis rankeadas, con qué las sostiene y qué las debilita
//   · el programa por fases, con los criterios de salida de cada una y su
//     umbral concreto
//   · cada ejercicio con su PROCEDIMIENTO, no solo su nombre: un nombre no
//     alcanza para ejecutarlo, y era la mitad de la queja
//   · el semáforo de carga, la progresión y la dosis fuera de sesión
//   · qué falta medir
//
// Usa `brandHeaderHTML` y `footerHTML`, que estaban escritos y sin usar desde
// el 29/10 como deuda marcada: los 6 PDFs armaban su propio encabezado.
import { brandHeaderHTML, footerHTML, getPrintCSS } from "./printStyles.js";
import { ejercicioDeBiblioteca, nombreDeEjercicio } from "./fisioRazonamiento.js";
import { SEMAFORO_CARGA, EJES } from "./fisioCriterios.js";
import { REGIONES } from "./rehabDB.js";

const esc = (t) => String(t ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const COLOR_PROB = { alta: '#CC0000', 'moderada-alta': '#D97706', moderada: '#CA8A04', baja: '#777' };

const seccion = (titulo, cuerpo) =>
  cuerpo ? `<div class="sec"><div class="sec-title">${esc(titulo)}</div><div class="sec-body">${cuerpo}</div></div>` : '';

// ─── El informe ────────────────────────────────────────────────────────────
// `programaGuardado` es lo que quedó en propuesta_ia: {analisis, criterios,
// programa}. `evaluados` es el resultado de evaluarFase, para poder imprimir
// el estado real de cada criterio y no solo su enunciado.
export function informeRehabHTML({
  paciente, evaluacion, analisis, criterios = [], programa,
  evaluados = null, marca = {}, evaluador = '',
  // ─── QUÉ VE EL SOCIO, Y QUÉ NO (10/12/2026) ────────────────────────────
  // Manu: "No quiero que el pdf del socio reciba los ejercicios detallados a
  // menos que yo lo especifique y pueda editar."
  // El detalle del ejercicio —con su procedimiento, su dosis, hasta dónde
  // puede doler y cómo progresa— es el protocolo del centro. Imprimirlo por
  // defecto es regalarlo con cada plan. Ahora va APAGADO: el socio recibe su
  // plan, sus fases, sus objetivos y sus criterios, y el detalle del
  // ejercicio se da en la sesión.
  incluirEjercicios = false,
  // Lo que Manu escribe para ESTE socio. Se imprime tal cual, arriba del
  // plan, y es editable antes de imprimir.
  notaParaElSocio = '',
}) {
  const nav = marca.colorPrimary || '#1A2744';
  const regs = (programa?.regiones || evaluacion?.regiones ||
                (evaluacion?.region ? [evaluacion.region] : []))
               .map(r => REGIONES[r]?.label || r).filter(Boolean);

  // La nota que Manu escribe para este socio. Va primero, porque es lo que
  // él quiere que el socio lea antes que cualquier otra cosa.
  const nota = String(notaParaElSocio || '').trim() ? `
    <div style="border:1px solid #93C5FD;background:#EFF6FF;border-radius:7px;padding:11px 13px;margin:12px 0">
      <div style="font-size:11px;line-height:1.6;white-space:pre-wrap">${esc(notaParaElSocio.trim())}</div>
    </div>` : '';

  // ── Lo que no se puede dejar pasar: primero, siempre ──
  const alertas = (analisis?.no_dejar_pasar || []).length ? `
    <div style="border:2px solid #CC0000;background:#FEF2F2;border-radius:7px;padding:11px 13px;margin:12px 0">
      <div style="font-size:12px;font-weight:800;color:#CC0000;margin-bottom:6px">
        ANTES DE TRATAR — NO DEJAR PASAR
      </div>
      ${analisis.no_dejar_pasar.map(x => `
        <div style="margin-bottom:7px">
          <div style="font-size:11px;font-weight:700">${esc(x.que)}</div>
          <div style="font-size:10px;color:#555">${esc(x.por_que)}</div>
          <div style="font-size:10px;color:#CC0000;font-weight:700">Derivar si: ${esc(x.derivar_si)}</div>
        </div>`).join('')}
    </div>` : '';

  const interpretacion = (analisis?.interpretacion || []).map(s => `
    <div style="margin-bottom:9px;padding-left:9px;border-left:3px solid ${nav}">
      <div style="font-size:11px;font-weight:800">${esc(s.sistema)}</div>
      ${(s.hallazgos || []).map(h => `<div style="font-size:10px;color:#555">· ${esc(h)}</div>`).join('')}
      ${s.lectura ? `<div style="font-size:10px;font-style:italic;color:#1D4ED8;margin-top:3px;line-height:1.5">${esc(s.lectura)}</div>` : ''}
    </div>`).join('');

  const hipotesis = (analisis?.hipotesis || []).map(h => `
    <div style="border:1px solid #E0E0E0;border-radius:6px;padding:9px 11px;margin-bottom:7px">
      <div style="margin-bottom:4px">
        <span style="background:${COLOR_PROB[h.probabilidad] || '#777'};color:#fff;font-size:8px;font-weight:800;padding:2px 7px;border-radius:99px;text-transform:uppercase">${esc(h.probabilidad)}</span>
        <strong style="font-size:11px;margin-left:6px">${esc(h.n)}. ${esc(h.titulo)}</strong>
      </div>
      ${h.fundamento ? `<div style="font-size:10px;color:#555;line-height:1.5;margin-bottom:4px">${esc(h.fundamento)}</div>` : ''}
      <table style="width:100%;font-size:9px;border:none"><tr style="border:none">
        <td style="width:50%;vertical-align:top;border:none;padding:0 6px 0 0">
          <div style="color:#16A34A;font-weight:700">A favor</div>
          ${(h.a_favor || []).map(x => `<div style="color:#555">+ ${esc(x)}</div>`).join('')}
        </td>
        <td style="width:50%;vertical-align:top;border:none;padding:0">
          <div style="color:#D97706;font-weight:700">En contra o falta</div>
          ${(h.en_contra || []).map(x => `<div style="color:#555">− ${esc(x)}</div>`).join('')}
        </td>
      </tr></table>
      ${(h.como_confirmar || []).length ? `<div style="font-size:9px;background:#EFF6FF;border-radius:4px;padding:4px 7px;margin-top:5px"><strong style="color:#1D4ED8">Para confirmarla:</strong> ${esc(h.como_confirmar.join(' · '))}</div>` : ''}
    </div>`).join('');

  const fase0 = analisis?.fase0?.necesaria ? `
    <div style="background:#EFF6FF;border:1px solid #93C5FD;border-radius:7px;padding:10px 12px;margin:10px 0">
      <div style="font-size:11px;font-weight:800;color:#1D4ED8">
        Fase 0 — confirmación clínica · ${esc(analisis.fase0.sesiones)} sesión(es)
      </div>
      <div style="font-size:10px;color:#555;margin:3px 0 6px">${esc(analisis.fase0.por_que)}</div>
      ${(analisis.fase0.bateria || []).map(b =>
        `<div style="font-size:10px"><strong>${esc(b.area)}:</strong> ${esc((b.pruebas || []).join(', '))}</div>`).join('')}
      ${analisis.fase0.que_decide ? `<div style="font-size:10px;font-style:italic;color:#1D4ED8;margin-top:5px">Qué decide: ${esc(analisis.fase0.que_decide)}</div>` : ''}
    </div>` : '';

  // ── Los criterios, con su umbral y su estado real ──
  // El estado es lo que vuelve exigible el criterio: "falta medir" dice qué ir
  // a medir en lugar de dejar el pase de fase a criterio del momento.
  const estadoDe = (id) => (evaluados?.criterios || []).find(c => c.id === id);
  const tablaCriterios = (lista, titulo) => !lista?.length ? '' : `
    <div style="margin:8px 0">
      <div style="font-size:9px;font-weight:800;color:#555;text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px">${esc(titulo)}</div>
      <table style="width:100%;font-size:9px;border-collapse:collapse">
        <tr style="background:#F4F4F4">
          <th style="text-align:left;padding:3px 5px">Eje</th>
          <th style="text-align:left;padding:3px 5px">Qué se mide</th>
          <th style="text-align:left;padding:3px 5px">Se pide</th>
          <th style="text-align:left;padding:3px 5px">Hoy</th>
        </tr>
        ${lista.map(c => {
          const e = estadoDe(c.id);
          const col = e?.estado === 'cumplido' ? '#16A34A' : e?.estado === 'no_cumplido' ? '#CC0000' : '#777';
          return `<tr>
            <td style="padding:3px 5px;color:#555">${esc(EJES[c.eje]?.label || c.eje)}</td>
            <td style="padding:3px 5px">${esc(c.que)}${c.lado ? ` <span style="color:#999">(${esc(c.lado)})</span>` : ''}</td>
            <td style="padding:3px 5px;font-weight:700">${esc(c.operador)} ${esc(c.umbral)}</td>
            <td style="padding:3px 5px;color:${col};font-weight:700">${esc(e ? (e.valor || e.estado) : '—')}</td>
          </tr>${c.porque ? `<tr><td></td><td colspan="3" style="padding:0 5px 3px;font-size:8px;color:#999;font-style:italic">${esc(c.porque)}</td></tr>` : ''}`;
        }).join('')}
      </table>
    </div>`;

  // ── El programa, región por región y fase por fase ──
  // Lee `fases_detalle`, que es la forma que produce el motor clínico y que
  // la pantalla de planes ya dibuja. La primera versión leía una forma
  // inventada por la IA que ninguna otra parte del sistema usaba: el informe
  // salía vacío y nadie entendía por qué (04/12/2026).
  // Cada ejercicio sale con su PROCEDIMIENTO. Un nombre no alcanza para
  // ejecutarlo, y era la mitad de la queja sobre el PDF.
  const fases = (programa?.fases_detalle || []).map(d => `
    <div style="border:1px solid #E0E0E0;border-left:4px solid ${nav};border-radius:6px;padding:10px 12px;margin-bottom:9px;page-break-inside:avoid">
      <div style="font-size:12px;font-weight:800">${esc(REGIONES[d.region]?.label || d.region)}${d.tejido ? ` · ${esc(d.tejido)}` : ''}</div>
      ${d.objetivo ? `<div style="font-size:10px;color:#555;margin:2px 0 6px">Objetivo: ${esc(d.objetivo)}</div>` : ''}
      ${(d.fases || []).map(f => `
        <div style="background:#FAFAFA;border-radius:5px;padding:8px 10px;margin-bottom:6px">
          <div style="display:flex;justify-content:space-between">
            <strong style="font-size:11px">${esc(f.label || f.fase)}</strong>
            <span style="font-size:9px;color:#777">semanas ${esc(f.semanaDesde)}–${esc(f.semanaHasta)} (${esc(f.semanas)} sem)</span>
          </div>
          ${f.objetivo ? `<div style="font-size:10px;color:#555;margin-top:2px">${esc(f.objetivo)}</div>` : ''}
          ${f.porque ? `<div style="font-size:9px;color:#1D4ED8;font-style:italic;margin-top:2px">${esc(f.porque)}</div>` : ''}
          ${(() => {
            // LA REGLA DE PROTOCOLOS CLAROS, IMPRESA (08/12/2026)
            // Manu reportó que el PDF "no brinda información adecuada ni
            // suficiente". Era cierto: salía el nombre del ejercicio, su
            // procedimiento y poco más. Un fisio que no estuvo en la
            // evaluación no podía dar la sesión sin preguntar.
            // Ahora salen las seis: qué es y para qué, cómo se hace, la dosis,
            // hasta dónde puede doler, cómo progresa y cómo regresa.
            // Apagado por defecto: el detalle del ejercicio es el protocolo
            // del centro, no parte de la entrega al socio.
            if (!incluirEjercicios) {
              const n = (f.ejercicios || []).length;
              return n ? `<div style="font-size:9px;color:#6B7280;margin:5px 0 3px 6px;font-style:italic">
                ${n} ejercicio(s) prescritos para esta fase. El detalle —cómo se hace cada uno,
                su dosis y hasta dónde puede doler— se entrega y se supervisa en la sesión.
              </div>` : '';
            }
            const ejs = f.ejercicios || [];
            // Los ejercicios vienen con su etapa; se agrupan para que la hoja
            // se lea como se da la sesión, escalón por escalón.
            const porEtapa = new Map();
            ejs.forEach(e => {
              const k = e.etapa || 0;
              if (!porEtapa.has(k)) porEtapa.set(k, { n: k, nombre: e.etapaNombre || '', ejs: [] });
              porEtapa.get(k).ejs.push(e);
            });
            const dolorFase = f.dosis?.eva?.regla || '';
            return [...porEtapa.values()].sort((a, b) => a.n - b.n).map(et => `
              ${et.n ? `<div style="font-size:9.5px;font-weight:800;color:${nav};margin:7px 0 2px">Etapa ${esc(et.n)}${et.nombre ? ` · ${esc(et.nombre)}` : ''}</div>` : ''}
              ${et.ejs.map(e => {
                const ex = ejercicioDeBiblioteca(e.id);
                const d = e.dosis || {};
                const dosisTexto = [d.series && d.reps ? `${d.series}×${d.reps}` : '', d.tempo, d.carga, d.descanso, d.frecuencia]
                  .filter(Boolean).join(' · ') || e.param || ex?.param || '';
                return `<div style="margin:5px 0 7px 6px;border-left:2px solid #E5E7EB;padding-left:8px">
                  <div style="font-size:10px"><strong>${esc(ex ? ex.nombre : (e.nombre || nombreDeEjercicio(e.id)))}</strong></div>
                  ${e.paraQue ? `<div style="font-size:9px;color:#374151;line-height:1.45"><b>Para qué:</b> ${esc(e.paraQue)}</div>` : ''}
                  ${ex?.desc ? `<div style="font-size:9px;color:#666;line-height:1.45"><b>Cómo se hace:</b> ${esc(ex.desc)}</div>` : ''}
                  ${dosisTexto ? `<div style="font-size:9px;color:${nav};font-weight:700"><b style="font-weight:700">Dosis:</b> ${esc(dosisTexto)}</div>` : ''}
                  ${dolorFase ? `<div style="font-size:9px;color:#92400E;line-height:1.45"><b>Hasta dónde puede doler:</b> ${esc(dolorFase)}</div>` : ''}
                  ${e.progresaSi ? `<div style="font-size:9px;color:#15803D;line-height:1.45"><b>Progresa si:</b> ${esc(e.progresaSi)}</div>` : ''}
                  ${e.regresaA ? `<div style="font-size:9px;color:#B45309;line-height:1.45"><b>Si no lo tolera:</b> ${esc(e.regresaA)}</div>` : ''}
                  ${e.notas ? `<div style="font-size:9px;color:#1D4ED8">Para este paciente: ${esc(e.notas)}</div>` : ''}
                </div>`;
              }).join('')}`).join('');
          })()}
          ${f.queCambia ? `<div style="font-size:9px;color:#6B7280;margin-top:3px"><em>${esc(f.queCambia)}</em></div>` : ''}
          ${tablaCriterios((f.criterios || []).filter(c => c && typeof c === 'object' && c.umbral !== undefined), 'Para salir de esta fase')}
          ${(f.criterios_texto || []).length ? `<div style="font-size:9px;color:#777;margin-top:3px"><em>Criterios del protocolo: ${esc(f.criterios_texto.join(' · '))}</em></div>` : ''}
        </div>`).join('')}
    </div>`).join('');

  const semaforo = `
    <table style="width:100%;font-size:9px;border-collapse:collapse">
      ${SEMAFORO_CARGA.map(s => `<tr>
        <td style="padding:4px 6px;white-space:nowrap"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${s.color}"></span>
          <strong style="color:${s.color};margin-left:4px">${esc(s.rango)}</strong></td>
        <td style="padding:4px 6px;font-weight:700;white-space:nowrap">${esc(s.accion)}</td>
        <td style="padding:4px 6px;color:#555">${esc(s.regla)}</td>
      </tr>`).join('')}
    </table>
    <div style="font-size:9px;color:#777;font-style:italic;margin-top:5px">
      No se aplica la regla de "si duele, parar todo": el objetivo de la rehabilitación es recuperar capacidad de carga, no que cada movimiento sea asintomático desde el principio.
    </div>`;

  return `<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>Programa de rehabilitación — ${esc(paciente?.nombre || '')} ${esc(paciente?.apellido || '')}</title>
<style>${getPrintCSS(nav, marca.colorSecondary || '#4A9B9B')}
  table{border-collapse:collapse}
  th,td{border-bottom:1px solid #EEE}
  @media print{.sec{page-break-inside:avoid}}
</style></head><body>

${brandHeaderHTML({
  titulo: 'Programa de rehabilitación',
  subtitulo: 'FisioActiva Colonia · Razonamiento clínico y planificación',
  extraMeta: `<div style="font-size:10px;color:#666">${esc(paciente?.nombre || '')} ${esc(paciente?.apellido || '')}</div>
              ${regs.length ? `<div style="font-size:10px;color:#666">${esc(regs.join(' · '))}</div>` : ''}
              ${evaluador ? `<div style="font-size:10px;color:#666">${esc(evaluador)}</div>` : ''}`,
})}

${programa?.titulo ? `<div style="margin:10px 0">
  <div style="font-size:16px;font-weight:800;color:${nav}">${esc(programa.titulo)}</div>
  ${programa.objetivo_general ? `<div style="font-size:11px;color:#444;margin-top:4px;line-height:1.5">${esc(programa.objetivo_general)}</div>` : ''}
  <div style="font-size:10px;color:#777;margin-top:5px">
    ${esc(programa.semanas || '?')} semanas · ${esc(programa.sesiones_presupuestadas || '?')} sesiones
    ${evaluacion?.fecha ? ` · sobre la evaluación del ${esc(evaluacion.fecha)}` : ''}
  </div>
</div>` : ''}

${nota}
${alertas}
${analisis?.lectura_global ? seccion('Formulación del caso', `<div style="font-size:11px;line-height:1.65">${esc(analisis.lectura_global)}</div>`) : ''}
${seccion('Interpretación de los hallazgos', interpretacion)}
${seccion('Hipótesis de trabajo, en orden de probabilidad', hipotesis)}
${fase0}
${tablaCriterios(criterios, 'Criterios de avance de fase definidos para este caso')}
${seccion('El programa', fases)}

${seccion('Semáforo de carga durante la sesión', semaforo)}
${programa?.dosis_fuera_de_sesion ? seccion('Fuera de la sesión',
  `<div style="font-size:10px;color:#555;line-height:1.55">${esc(programa.dosis_fuera_de_sesion)}</div>`) : ''}
${(programa?.educacion_paciente || []).length ? seccion('Para explicarle al paciente',
  programa.educacion_paciente.map(x => `<div style="font-size:10px;color:#555;margin-bottom:3px">· ${esc(x)}</div>`).join('')) : ''}
${(analisis?.faltantes_evaluacion || []).length ? seccion('Falta medir',
  analisis.faltantes_evaluacion.map(f => `<div style="font-size:10px;margin-bottom:3px"><strong>${esc(f.que)}</strong> <span style="color:#666">— ${esc(f.por_que)}</span></div>`).join('')) : ''}
${(programa?.faltan_en_biblioteca || []).length ? seccion('Ejercicios que faltan en la biblioteca',
  `<div style="font-size:9px;color:#777;margin-bottom:4px">El programa no los incluye. Agregalos a la biblioteca y reconstruilo si los querés usar.</div>` +
  programa.faltan_en_biblioteca.map(x => `<div style="font-size:10px">· <strong>${esc(x.nombre)}</strong> — ${esc(x.para_que)}</div>`).join('')) : ''}
${programa?.notas ? seccion('Por qué este programa',
  `<div style="font-size:10px;color:#555;font-style:italic;line-height:1.55">${esc(programa.notas)}</div>`) : ''}

${analisis?.advertencia ? `<div style="font-size:9px;color:#666;font-style:italic;background:#F4F4F4;border-radius:5px;padding:7px 10px;margin:10px 0">
  ${esc(analisis.advertencia)}
</div>` : ''}

<div class="sig" style="margin-top:18px">
  <div class="sig-line">Fisioterapeuta<br/>${esc(evaluador || '_______________')}</div>
  <div class="sig-line">Paciente<br/>${esc(paciente?.nombre || '')} ${esc(paciente?.apellido || '')}</div>
</div>

${footerHTML({ pieTexto: `Hipótesis de trabajo fisioterapéutica, no diagnóstico médico · ${new Date().toLocaleDateString('es-UY')}` })}
<script>window.onload=()=>{window.print()}<\/script></body></html>`;
}

// ═══════════════════════════════════════════════════════════════════════════
// EL ALTA CLÍNICA — QUÉ SE TRABAJÓ Y QUÉ SE LOGRÓ
// ═══════════════════════════════════════════════════════════════════════════
// Manu, 08/12: "un informe en PDF con el alta clínico de todo lo trabajado y
// logrado durante el plan."
//
// LA DECISIÓN QUE DEFINE ESTE DOCUMENTO
// Un alta que solo dice lo que salió bien no es un alta, es un folleto. Acá
// van las tres cosas, y las tres con su número:
//
//   · lo que se logró      — con el valor del primer día al lado, o no es un logro
//   · lo que quedó corto   — el criterio que no llegó, y a qué distancia quedó
//   · lo que no se midió   — que NO es lo mismo que lo anterior
//
// La tercera columna es la que nadie quiere imprimir y la que más protege: si
// la prensión nunca se midió, el alta no puede decir que se recuperó. Decirlo
// es lo que permite que el gimnasio lo agende en vez de darlo por bueno.

import { etiquetaRegion } from './fisioMedidas.js';

const ESTADO_ALTA = {
  cumplido:    { label: 'Logrado',      color: '#15803D', bg: '#F0FDF4' },
  no_cumplido: { label: 'Quedó corto',  color: '#B45309', bg: '#FFFBEB' },
  pendiente:   { label: 'Sin medir',    color: '#6B7280', bg: '#F9FAFB' },
};

export function informeAltaHTML({
  paciente = {}, plan = {}, resumenes = [], continuidad = null,
  fechaAlta = null, sesionesHechas = null, evalInicial = null, evalFinal = null,
  observaciones = '', centro = 'FisioActiva Colonia',
} = {}) {
  const nombre = [paciente.nombre, paciente.apellido].filter(Boolean).join(' ') || 'Paciente';

  const filasDe = (estado) => (resumenes || []).flatMap(r =>
    (r.criteriosEvaluados || []).filter(c => c.estado === estado).map(c => ({ ...c, region: r.region })));

  const bloque = (estado, titulo, vacio) => {
    const filas = filasDe(estado);
    const E = ESTADO_ALTA[estado];
    return `
    <div style="border:1px solid #E5E7EB;border-left:3px solid ${E.color};border-radius:8px;padding:12px 14px;margin-bottom:10px;background:${E.bg}">
      <div style="font-size:11px;font-weight:800;color:${E.color};text-transform:uppercase;letter-spacing:.05em;margin-bottom:7px">${esc(titulo)}</div>
      ${filas.length ? filas.map(c => `
        <div style="font-size:10px;line-height:1.5;margin-bottom:5px">
          <strong>${esc(c.que || c.metrica)}</strong>
          <span style="color:#6B7280"> · ${esc(etiquetaRegion(c.region))}</span>
          <div style="color:#374151">${esc(c.detalle || '')}</div>
        </div>`).join('')
        : `<div style="font-size:10px;color:#9CA3AF">${esc(vacio)}</div>`}
    </div>`;
  };

  const porRegion = (resumenes || []).map(r => `
    <div style="border:1px solid #E5E7EB;border-radius:8px;padding:12px 14px;margin-bottom:9px">
      <div style="font-size:12px;font-weight:800">${esc(etiquetaRegion(r.region))}</div>
      ${r.tejido ? `<div style="font-size:10px;color:#6B7280">${esc(r.tejido)}</div>` : ''}
      ${r.faseLabel ? `<div style="font-size:10px;color:#374151;margin-top:4px">Última fase trabajada: <strong>${esc(r.faseLabel)}</strong>${r.semanaActual ? ` · semana ${esc(r.semanaActual)}${r.semanasTotales ? ` de ${esc(r.semanasTotales)}` : ''}` : ''}</div>` : ''}
      ${(r.ejercicios || []).length ? `<div style="font-size:9.5px;color:#6B7280;margin-top:5px"><b>Se trabajó con:</b> ${esc(r.ejercicios.map(e => e.nombre).join(' · '))}</div>` : ''}
      ${(r.ejercicios || []).filter(e => e.param).length ? `<div style="font-size:9.5px;color:#374151;margin-top:3px"><b>Dosis a la que llegó:</b> ${esc(r.ejercicios.filter(e => e.param).map(e => `${e.nombre} ${e.param}`).join(' · '))}</div>` : ''}
    </div>`).join('');

  const sigue = continuidad && (continuidad.objetivos || []).length ? `
    <div style="border:1px solid #0F766E;border-radius:8px;padding:12px 14px;margin-bottom:10px;background:#F0FDFA">
      <div style="font-size:11px;font-weight:800;color:#0F766E;text-transform:uppercase;letter-spacing:.05em;margin-bottom:7px">Qué sigue en el gimnasio</div>
      ${continuidad.objetivos.map(o => `<div style="font-size:10px;line-height:1.5;margin-bottom:4px">
        <strong>${esc(o.que)}</strong> <span style="color:#6B7280">· ${esc(o.regionLabel || o.region)}</span>
        <div style="color:#374151">Hoy ${esc(o.valorHoy)} · objetivo ${esc(o.objetivo)}</div></div>`).join('')}
      <div style="font-size:9px;color:#6B7280;margin-top:6px">Esto pasa al plan de entrenamiento como objetivo medible. No se vuelve a testear lo que ya está logrado.</div>
    </div>` : '';

  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<title>Alta clínica — ${esc(nombre)}</title>
<style>*{box-sizing:border-box}body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;margin:0;padding:28px;color:#1a1a1a}
h1{font-size:20px;margin:0 0 2px}.sub{font-size:11px;color:#666;margin-bottom:18px}
h2{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#6B7280;margin:16px 0 8px}</style></head><body>

<h1>Alta clínica</h1>
<div class="sub">${esc(nombre)} · ${esc(centro)}${fechaAlta ? ` · ${esc(fechaAlta)}` : ''}${sesionesHechas ? ` · ${esc(sesionesHechas)} sesiones realizadas` : ''}</div>

<h2>Lo que se trabajó</h2>
${porRegion || '<div style="font-size:10px;color:#9CA3AF">Sin regiones registradas en el plan.</div>'}

<h2>Lo que se logró, lo que quedó y lo que no se midió</h2>
${bloque('cumplido', 'Logrado', 'Ningún criterio quedó registrado como logrado.')}
${bloque('no_cumplido', 'Quedó corto', 'Ninguno quedó corto.')}
${bloque('pendiente', 'Sin medir', 'Todo lo que había que medir se midió.')}

${sigue}

${observaciones ? `<h2>Observaciones del profesional</h2>
<div style="font-size:10.5px;line-height:1.6;color:#374151;white-space:pre-wrap">${esc(observaciones)}</div>` : ''}

<div style="font-size:9px;color:#9CA3AF;line-height:1.5;margin-top:18px;border-top:1px solid #F3F4F6;padding-top:10px">
"Sin medir" no quiere decir que esté mal: quiere decir que no hay dato. Lo que figura ahí queda agendado,
no dado por bueno.
</div>

<div style="display:flex;gap:28px;margin-top:26px">
  <div style="flex:1;border-top:1px solid #9CA3AF;padding-top:5px;font-size:10px;color:#6B7280">Firma del profesional</div>
  <div style="flex:1;border-top:1px solid #9CA3AF;padding-top:5px;font-size:10px;color:#6B7280">Fecha</div>
</div>

</body></html>`;
}

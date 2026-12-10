// ═══════════════════════════════════════════════════════════════════════════
// propuestaComercial.js — LA PROPUESTA QUE SE LE ENTREGA AL CLIENTE
//
// QUÉ RESUELVE
// Manu, 08/12: "un resumen comercial del análisis del caso y plan a seguir,
// con la posibilidad de completar fechas, sesiones, anexo de gym y valor del
// plan al contado o en cuotas. Para entregar al cliente antes de empezar."
//
// LA TRAMPA QUE ESTE ARCHIVO EVITA
// La tentación es recortar el informe clínico y ponerle un precio abajo. Eso
// sería un error con dos caras:
//
//   1. CLÍNICA. Una persona de 60 años que lee "hipótesis 2: radiculopatía
//      cervical C6, probabilidad moderada-alta" lo busca en internet esa misma
//      noche y llega asustada, o directamente no empieza. El razonamiento
//      diferencial es una herramienta de trabajo entre profesionales, no
//      material de entrega. Las banderas rojas, menos todavía.
//
//   2. COMERCIAL. Un documento con precio es una oferta. Si el cliente lee
//      "hipótesis" y "probabilidad" al lado de un número, lo que entiende es
//      que le están cobrando por una suposición.
//
// Por eso esto NO es un recorte del informe clínico: es una TRADUCCIÓN. Dice
// qué se encontró, qué se va a hacer, cuánto va a durar y cómo se va a saber
// si funciona — en el idioma del cliente. Y el control de abajo rechaza el
// documento si se filtró vocabulario que no corresponde.
// ═══════════════════════════════════════════════════════════════════════════

import { ESTRATEGIA, etiqueta } from './fases.js';

const esc = (t) => String(t ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
// OJO: `Number(null)` es 0 y `Number('')` también. Con el atajo de siempre
// —`Number.isFinite(Number(v))`— una propuesta SIN PRECIO daba contado = 0,
// imprimía "$ 0" y pasaba el control: un tratamiento regalado, entregado y
// firmado. Es la segunda vez en una noche que esta misma trampa aparece; la
// primera fue un criterio sin umbral que se guardaba como "≥ 0".
const n0 = (v) => {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string' && v.trim() === '') return null;
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
};
const money = (v, moneda = '$') => {
  const x = n0(v);
  return x === null ? '—' : `${moneda} ${x.toLocaleString('es-UY')}`;
};

// ─── CÓMO SE LE DICE AL CLIENTE ────────────────────────────────────────────
// Cada estrategia tiene dos textos: el clínico, que ya existe, y el del
// cliente, que es este. No se deduce uno del otro con reglas: se escribe.
export const ESTRATEGIA_PARA_CLIENTE = {
  proteccion: {
    titulo: 'Calmar y proteger',
    que_hacemos: 'Bajamos el dolor y la irritación de la zona, sin perder fuerza ni movilidad por estar quieto.',
    que_vas_a_notar: 'Dormir mejor y hacer las cosas del día con menos molestia.',
  },
  carga_progresiva: {
    titulo: 'Volver a cargar, de a poco',
    que_hacemos: 'Le devolvemos capacidad al tejido con ejercicio que sube de a escalones, controlando cómo responde.',
    que_vas_a_notar: 'Más fuerza y más confianza en los movimientos que hoy evitás.',
  },
  retorno_funcion: {
    titulo: 'Volver a lo tuyo',
    que_hacemos: 'Entrenamos directamente las demandas de tu trabajo y tu actividad, hasta que las hagas sin pensarlas.',
    que_vas_a_notar: 'Hacer tu actividad completa, sin dolor al otro día.',
  },
};

// ─── EL RESUMEN DEL CASO, EN IDIOMA DEL CLIENTE ────────────────────────────
// Toma lo que el razonador produjo y entrega SOLO lo que corresponde entregar:
// qué zonas se evaluaron, qué se encontró en cada una en una línea, y cuánto
// tiempo lleva eso según el tejido. Nada de hipótesis rankeadas, nada de
// probabilidades, nada de banderas rojas.
// `analisis` es opcional y es lo que llena de verdad esta sección: el
// razonador escribe un párrafo por región EN SEGUNDA PERSONA, pensado para
// que la persona lo lea sin nadie al lado. Sin eso, la propuesta salía con el
// tejido a secas —o vacío— y se leía como que no encontramos nada.
export function resumenParaCliente({ porRegion = [], objetivoPaciente = '', motivo = '', analisis = null } = {}) {
  const porRegionIA = {};
  (analisis?.propuesta_plan?.regiones || []).forEach(r => {
    if (r?.region) porRegionIA[r.region] = r;
  });

  return {
    motivo: (motivo || '').trim(),
    objetivo: (objetivoPaciente || '').trim(),
    zonas: porRegion.filter(r => r && r.region).map(r => {
      const ia = porRegionIA[r.region] || {};
      const pp = ia.para_el_paciente || {};

      // Las etapas, con el objetivo de cada una. El prompt ya pide que el
      // objetivo esté escrito "como se la decís al paciente", así que se
      // imprime tal cual: no hay nada que traducir.
      const etapas = (ia.fases || [])
        .filter(f => (f.objetivo || '').trim())
        .map(f => ({
          objetivo: f.objetivo.trim(),
          semanas: Number(f.semanas_estimadas) || null,
        }));

      return {
        zona: r.label || etiqueta(r.region) || r.region,
        // Lo que escribió la IA para ella; si no hay, el tejido que escribió
        // el clínico; si tampoco, vacío — nunca una invención.
        encontramos: (pp.que_encontramos || '').trim() || r.tejido || '',
        // "No sé / no lo puede precisar" es un estado INTERNO. Impreso en un
        // papel que la persona se lleva a su casa se lee como "no sabemos
        // nada", al lado del precio. Si no está, no se escribe nada.
        desde: (r.rango && r.rango !== 'no_se') ? (r.rangoLabel || '') : '',
        empezamos_por: r.estrategia ? ESTRATEGIA_PARA_CLIENTE[r.estrategia]?.titulo || ESTRATEGIA[r.estrategia].label : '',
        que_hacemos: (pp.como_empezamos || '').trim()
          || (r.estrategia ? ESTRATEGIA_PARA_CLIENTE[r.estrategia]?.que_hacemos || '' : ''),
        que_vas_a_notar: r.estrategia ? ESTRATEGIA_PARA_CLIENTE[r.estrategia]?.que_vas_a_notar || '' : '',
        etapas,
      };
    }),
  };
}

// ─── LAS CUENTAS ───────────────────────────────────────────────────────────
// Un documento con precio es una oferta. Las cuentas se hacen acá y se
// revisan, en vez de confiar en que quien llena la plantilla multiplicó bien.
export function calcularPrecio({ contado = null, cuotas = null, valorCuota = null, moneda = '$' } = {}) {
  const c = n0(contado), k = n0(cuotas), vc = n0(valorCuota);
  const totalFinanciado = (k && vc) ? k * vc : null;
  const recargo = (c && totalFinanciado) ? totalFinanciado - c : null;
  const recargoPct = (c && recargo !== null && c > 0) ? Math.round(recargo / c * 1000) / 10 : null;
  return {
    moneda,
    contado: c, cuotas: k, valorCuota: vc, totalFinanciado, recargo, recargoPct,
    contadoTexto: money(c, moneda),
    cuotaTexto: (k && vc) ? `${k} cuotas de ${money(vc, moneda)}` : '—',
    totalFinanciadoTexto: money(totalFinanciado, moneda),
  };
}

// ─── EL CONTROL ANTES DE IMPRIMIR ──────────────────────────────────────────
// Dos cosas que no se pueden entregar mal: vocabulario clínico que asusta, y
// una cuenta que no cierra. Las dos se revisan acá, antes de que el documento
// exista.

// Palabras que no van en un documento de entrega. No es una lista de palabras
// prohibidas por prolijidad: cada una, leída por el paciente sin el
// profesional al lado, significa algo distinto de lo que significa adentro.
const VOCABULARIO_QUE_NO_VA = [
  'hipótesis', 'hipotesis', 'diferencial', 'probabilidad', 'bandera roja',
  'banderas rojas', 'derivar', 'descartar', 'sospecha', 'pronóstico reservado',
  'radiculopatía', 'radiculopatia', 'neuropatía', 'neuropatia',
];

export function revisarPropuesta({ resumen = null, precio = null, sesiones = null, fechaInicio = null } = {}) {
  const problemas = [], avisos = [];

  // 1) Vocabulario.
  const texto = JSON.stringify(resumen || {}).toLowerCase();
  const filtradas = VOCABULARIO_QUE_NO_VA.filter(w => texto.includes(w));
  if (filtradas.length) {
    problemas.push(
      `El resumen trae vocabulario que no va en un documento de entrega: ${filtradas.join(', ')}. ` +
      `Eso es razonamiento entre profesionales; al cliente se le explica en sus palabras.`
    );
  }

  // 2) Las cuentas.
  if (precio) {
    if (precio.contado === null && precio.totalFinanciado === null) {
      problemas.push('La propuesta no tiene ningún valor cargado.');
    }
    if (precio.cuotas && !precio.valorCuota) problemas.push('Pusiste cantidad de cuotas pero no el valor de cada una.');
    if (precio.valorCuota && !precio.cuotas) problemas.push('Pusiste el valor de la cuota pero no cuántas son.');
    // El error de plata que de verdad pasa: financiar más barato que el contado.
    if (precio.recargo !== null && precio.recargo < 0) {
      problemas.push(
        `Las cuotas suman ${precio.totalFinanciadoTexto} y el contado es ${precio.contadoTexto}: ` +
        `estarías cobrando MENOS por financiar. Revisalo antes de entregarlo.`
      );
    }
    if (precio.recargoPct !== null && precio.recargoPct > 50) {
      avisos.push(`El financiado tiene ${precio.recargoPct}% de recargo sobre el contado. Es alto: confirmá que sea el que querés.`);
    }
  }

  // 3) Lo que el cliente necesita saber antes de firmar.
  if (!n0(sesiones)) problemas.push('Falta la cantidad de sesiones: es lo primero que el cliente mira.');
  if (!fechaInicio) avisos.push('Sin fecha de inicio: la propuesta queda sin arranque.');
  if (!(resumen?.zonas || []).length) problemas.push('El resumen no tiene ninguna zona: no hay caso que presentar.');

  return { ok: problemas.length === 0, problemas, avisos };
}

// ─── EL DOCUMENTO ──────────────────────────────────────────────────────────
const CSS = `
  *{box-sizing:border-box}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;margin:0;padding:28px;color:#1a1a1a}
  h1{font-size:20px;margin:0 0 2px}
  .sub{font-size:11px;color:#666;margin-bottom:18px}
  .bloque{border:1px solid #E5E7EB;border-radius:10px;padding:14px 16px;margin-bottom:12px}
  .bloque h2{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:#6B7280;margin:0 0 10px}
  .zona{border-left:3px solid #0F766E;padding-left:11px;margin-bottom:12px}
  .zona b{font-size:13px}
  .lin{font-size:11px;color:#374151;line-height:1.55;margin-top:2px}
  table{width:100%;border-collapse:collapse;font-size:11px}
  td{padding:6px 0;border-bottom:1px solid #F3F4F6;vertical-align:top}
  td.k{color:#6B7280;width:42%}
  td.v{font-weight:600;text-align:right}
  .precio{display:flex;gap:10px;margin-top:4px}
  .caja{flex:1;border:1px solid #E5E7EB;border-radius:9px;padding:11px 13px}
  .caja .et{font-size:9.5px;text-transform:uppercase;letter-spacing:.06em;color:#6B7280}
  .caja .nm{font-size:19px;font-weight:800;margin-top:3px}
  .caja .nt{font-size:10px;color:#6B7280;margin-top:2px}
  .destacada{border-color:#0F766E;background:#F0FDFA}
  .pie{font-size:9.5px;color:#9CA3AF;line-height:1.5;margin-top:16px;border-top:1px solid #F3F4F6;padding-top:10px}
  .firma{display:flex;gap:28px;margin-top:26px}
  .firma div{flex:1;border-top:1px solid #9CA3AF;padding-top:5px;font-size:10px;color:#6B7280}
`;

export function propuestaComercialHTML({
  paciente = {}, resumen = null, precio = null,
  fechaInicio = null, sesiones = null, frecuencia = '', duracionSemanas = null,
  anexoGym = null, validaHasta = null, incluye = [], centro = 'FisioActiva Colonia',
  notaFinal = '',
} = {}) {
  const r = resumen || { zonas: [] };
  const p = precio || calcularPrecio({});
  const nombre = [paciente.nombre, paciente.apellido].filter(Boolean).join(' ') || 'Paciente';

  const zonas = (r.zonas || []).map(z => `
    <div class="zona">
      <b>${esc(z.zona)}</b>${z.desde ? ` <span style="font-size:10px;color:#6B7280">· ${esc(z.desde)}</span>` : ''}
      ${z.encontramos ? `<div class="lin"><b>Qué encontramos:</b> ${esc(z.encontramos)}</div>` : ''}
      ${z.empezamos_por ? `<div class="lin"><b>Empezamos por:</b> ${esc(z.empezamos_por)} — ${esc(z.que_hacemos)}</div>` : ''}
      ${z.que_vas_a_notar ? `<div class="lin"><b>Qué vas a notar:</b> ${esc(z.que_vas_a_notar)}</div>` : ''}
      ${(z.etapas || []).length > 1 ? `<div class="lin" style="margin-top:5px"><b>El camino:</b></div>
        <ol style="margin:3px 0 0 16px;padding:0">${z.etapas.map(e =>
          `<li class="lin" style="margin-bottom:2px">${esc(e.objetivo)}${e.semanas ? ` <span style="color:#9CA3AF">· unas ${e.semanas} semanas</span>` : ''}</li>`
        ).join('')}</ol>` : ''}
    </div>`).join('');

  const filas = [
    ['Sesiones del plan', sesiones ? `${sesiones}` : '—'],
    ['Frecuencia', frecuencia || '—'],
    ['Duración estimada', duracionSemanas ? `${duracionSemanas} semanas` : '—'],
    ['Comienza', fechaInicio || 'a coordinar'],
    anexoGym ? ['Anexo de gimnasio', anexoGym] : null,
  ].filter(Boolean).map(([k, v]) => `<tr><td class="k">${esc(k)}</td><td class="v">${esc(v)}</td></tr>`).join('');

  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<title>Propuesta de tratamiento — ${esc(nombre)}</title><style>${CSS}</style></head><body>

<h1>Propuesta de tratamiento</h1>
<div class="sub">${esc(nombre)} · ${esc(centro)}${validaHasta ? ` · válida hasta ${esc(validaHasta)}` : ''}</div>

${r.motivo || r.objetivo ? `<div class="bloque">
  <h2>Por qué venís</h2>
  ${r.motivo ? `<div class="lin">${esc(r.motivo)}</div>` : ''}
  ${r.objetivo ? `<div class="lin" style="margin-top:6px"><b>Tu objetivo:</b> ${esc(r.objetivo)}</div>` : ''}
</div>` : ''}

${zonas ? `<div class="bloque"><h2>Qué encontramos y por dónde empezamos</h2>${zonas}</div>` : ''}

<div class="bloque"><h2>El plan</h2><table>${filas}</table>
${(incluye || []).length ? `<div class="lin" style="margin-top:9px"><b>Incluye:</b> ${esc(incluye.join(' · '))}</div>` : ''}</div>

<div class="bloque"><h2>Valor</h2>
  <div class="precio">
    <div class="caja destacada"><div class="et">Al contado</div><div class="nm">${esc(p.contadoTexto)}</div>
      <div class="nt">pago único al comenzar</div></div>
    <div class="caja"><div class="et">En cuotas</div><div class="nm">${esc(p.cuotaTexto)}</div>
      <div class="nt">${p.totalFinanciado ? `total ${esc(p.totalFinanciadoTexto)}` : 'a convenir'}${p.recargoPct ? ` · ${p.recargoPct}% de recargo` : ''}</div></div>
  </div>
</div>

${notaFinal ? `<div class="bloque"><h2>Para tener en cuenta</h2><div class="lin">${esc(notaFinal)}</div></div>` : ''}

<div class="pie">
Los plazos son estimados y se ajustan según cómo respondas: el avance de cada etapa se decide midiendo,
no por calendario. En cada reevaluación vas a ver los mismos números del primer día, para comparar.
</div>

<div class="firma"><div>Firma del profesional</div><div>Firma del cliente · fecha</div></div>

</body></html>`;
}

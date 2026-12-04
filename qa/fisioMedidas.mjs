// qa/fisioMedidas.mjs — LO QUE LA IA SABE DEL PACIENTE ES ESTE TEXTO
//
// ═══════════════════════════════════════════════════════════════════════════
// POR QUÉ ESTE ARNÉS EXISTE (04/12/2026)
// Manu preguntó qué fuentes y parámetros usa el razonador. Respondiendo esa
// pregunta apareció que el serializador —lo ÚNICO que la IA sabe del
// paciente— no mandaba cinco cosas, y tres eran graves:
//
//   · DINAMOMETRÍA — su documento de referencia pide "≥90% del miembro sano"
//     como criterio de alta. La IA proponía ese umbral SIN VER el valor
//     actual: podía pedir ≥90% sin saber que hoy está en 67%.
//   · ESCALAS FUNCIONALES (DASH, ODI, LEFS, KOOS) — su criterio de función.
//     El sistema sabe evaluarlas, la IA no las veía.
//   · OCUPACIÓN Y DEPORTE — llegaban al constructor del plan pero NO al
//     razonador, que es donde más pesan. Su caso de referencia razona desde
//     "cocina y costura" para la HIPÓTESIS, no solo para la última fase.
//
// LA REGLA DE FONDO: si un dato no aparece en este texto, para la IA NO
// EXISTE. Por eso cada control de abajo es sobre una línea concreta del texto.
import { resumenClinicoMultiRegion } from '../src/fisioMedidas.js';

let fallos = 0;
const ok = (c, d) => { if (!c) { console.log('  ✗ ' + d); fallos++; } else console.log('  ✓ ' + d); };

// El caso del documento de Manu: mujer de 60, hombro + cervical, trabaja en
// cocina y costura, ULTT y ULFT positivos, dinamometría con déficit marcado.
const PAC = { nombre: 'Ana', apellido: 'Pérez' };
const EV = {
  fecha: '2026-12-01', tipo: 'inicial', evaluador: 'Lic. Mariana Napolitani',
  region: 'hombro', regiones: ['hombro', 'cervical'],
  motivo: 'Dolor de hombro derecho que irradia al brazo',
  evolucion: 'Dos años, empeoró en los últimos tres meses',
  antecedentes: 'Contracturas escapulares de años',
  objetivo: 'Volver a cocinar y coser sin dolor',
  ocupacion: 'Cocina y costura, 8 horas diarias',
  deporte: 'Ninguno',
  historialLesional: 'Escápula → pies → rodillas → lumbar → hombro',
  medicacion: 'Ibuprofeno a demanda',
  eva_reposo: '4', eva_movimiento: '7',
  dn4: { q1: true, q2: true, q3: true, q4: false, q5: true, q6: false, q7: false },
  redFlags: {},
  dinamometria: { d: '18', i: '27' },
  dash_score: '58', lefs_score: '52',
  odi: [3, 2, 3, 2, 3, 2, 3, 2, 2, 3],
  koos_dolor: '64',
  rom: { hombro: { 'Abducción': { grados: '95', eva: '6' } } },
  fuerza: { 'Rotadores externos': '3' },
  testsEsp: { 'hombro::Empty Can (Jobe)_Derecho': 'positivo' },
  tejidos: { hombro: 'Tendinopatía calcificada supraespinoso' },
  diagnosticoPT: 'Síndrome de dolor subacromial derecho',
  hipotesis: 'Componente cervicobraquial asociado',
  antropometria: { peso: '68', talla: '162' },
};
const T = resumenClinicoMultiRegion(PAC, EV);

console.log('\n1. LA DINAMOMETRÍA — con el déficit YA CALCULADO');
{
  ok(/DINAMOMETRÍA DE PRENSIÓN/.test(T), 'la dinamometría llega al texto');
  ok(/derecha 18 kg · izquierda 27 kg/.test(T), 'con los dos valores crudos');
  ok(/al 67% del fuerte/.test(T),
    'Y CON EL PORCENTAJE YA CALCULADO: dividir dos números es donde un modelo se equivoca y nadie lo nota. 18/27 = 67%');
  ok(/déficit de 33 puntos/.test(T),
    'y el déficit dicho en voz alta, que es lo que sostiene el criterio "≥90% del lado sano"');
}
{
  const sim = resumenClinicoMultiRegion(PAC, { ...EV, dinamometria: { d: '26', i: '27' } });
  ok(/al 96% del fuerte/.test(sim) && /simetría dentro de lo esperable/.test(sim),
    'con simetría lo dice así, en lugar de inventar un déficit');
  const sin = resumenClinicoMultiRegion(PAC, { ...EV, dinamometria: {} });
  ok(/DINAMOMETRÍA DE PRENSIÓN: sin medir/.test(sin),
    'EL CONTROL QUE IMPORTA: sin medir se dice "sin medir". El prompt tiene la regla de que eso es medición pendiente y NUNCA déficit');
  const cero = resumenClinicoMultiRegion(PAC, { ...EV, dinamometria: { d: '0', i: '27' } });
  ok(/sin medir/.test(cero), 'y un cero no se divide: daría un porcentaje absurdo o una división por cero');
}

console.log('\n2. LAS ESCALAS FUNCIONALES — con su dirección');
{
  ok(/ESCALAS FUNCIONALES/.test(T), 'las escalas llegan');
  ok(/DASH 58\/100 \(más alto = más discapacidad\)/.test(T),
    'el DASH sobre 100 y diciendo que más alto es PEOR');
  ok(/LEFS 52\/80 \(más alto = mejor\)/.test(T),
    'el LEFS sobre 80 y diciendo que más alto es MEJOR: la dirección opuesta');
  ok(/ODI 50% de discapacidad/.test(T),
    'el ODI en PORCENTAJE y bien calculado sobre 50 (25/50 = 50%)');
  ok(/KOOS dolor 64\/100/.test(T), 'y las subescalas KOOS que estén cargadas');
  ok(/más alto = peor/.test(T) && /más alto = mejor/.test(T),
    'LA RAZÓN DE ESCRIBIR LA DIRECCIÓN: con el operador invertido, un criterio pide lo CONTRARIO de lo que se busca');
}
{
  const sin = resumenClinicoMultiRegion(PAC, { ...EV, dash_score: '', lefs_score: '', odi: [], koos_dolor: '' });
  ok(/ESCALAS FUNCIONALES: ninguna registrada/.test(sin), 'sin escalas lo dice, no deja el renglón vacío');
  const odiVacio = resumenClinicoMultiRegion(PAC, { ...EV, odi: Array(10).fill(0) });
  ok(!/ODI/.test(odiVacio), 'un ODI todo en cero no se informa como 0%: nadie lo contestó');
}

console.log('\n3. EL CONTEXTO DE EXPOSICIÓN — lo que explica la carga');
{
  ok(/Ocupación: Cocina y costura, 8 horas diarias/.test(T),
    'EL HUECO MÁS GRAVE QUE SE TAPÓ: la ocupación llega al RAZONADOR. Antes llegaba solo al constructor del plan, y es lo que explica la carga repetitiva y cambia la hipótesis');
  ok(/Deporte\/actividad: Ninguno/.test(T), 'y el deporte');
  ok(/Historial lesional: Escápula → pies → rodillas → lumbar → hombro/.test(T),
    'el historial lesional, que es la secuencia temporal del caso');
  ok(/Medicación: Ibuprofeno a demanda/.test(T), 'y la medicación');
  const vacio = resumenClinicoMultiRegion(PAC, { ...EV, ocupacion: '', deporte: '', historialLesional: '', medicacion: '' });
  ok(/Ocupación: no registrada/.test(vacio), 'sin ocupación lo dice en lugar de callarlo');
  ok(!/Historial lesional:/.test(vacio) && !/Medicación:/.test(vacio),
    'y los opcionales vacíos no ensucian el texto con renglones huecos');
}

console.log('\n4. Lo que ya llegaba sigue llegando');
{
  ok(/DN4 \(dolor neuropático\): 4\/7 — SUGIERE componente neuropático/.test(T),
    'el DN4 con su puntaje y su interpretación');
  ok(/EVA reposo 4\/10 · EVA movimiento 7\/10/.test(T), 'el EVA');
  ok(/BANDERAS ROJAS: ninguna marcada/.test(T), 'las banderas rojas, dichas aunque no haya');
  ok(/Tejido\/hipótesis: Tendinopatía calcificada supraespinoso/.test(T), 'el tejido sospechado por región');
  ok(/HOMBRO/.test(T) && /CERVICAL/.test(T), 'las dos regiones evaluadas');
  ok(/DIAGNÓSTICO FISIOTERAPÉUTICO: Síndrome de dolor subacromial derecho/.test(T), 'el diagnóstico del clínico');
  ok(/HIPÓTESIS: Componente cervicobraquial asociado/.test(T),
    'y la hipótesis del clínico: la IA la recibe y tiene que discutirla, no ignorarla');
  ok(/Lic\. Mariana Napolitani/.test(T), 'con quién evaluó');
}

console.log('\n5. No revienta con lo que falta');
{
  ok(resumenClinicoMultiRegion(PAC, null) === '', 'sin evaluación devuelve vacío');
  const minimo = resumenClinicoMultiRegion(PAC, { region: 'hombro' });
  ok(minimo.length > 100 && !/undefined|NaN|\[object/.test(minimo),
    'con una evaluación casi vacía produce texto válido y no imprime "undefined" ni "NaN"');
}

console.log(fallos === 0 ? '\n✅ lo que la IA sabe del paciente: todo pasa\n' : `\n❌ serializador: ${fallos} fallo(s)\n`);
process.exit(fallos === 0 ? 0 : 1);

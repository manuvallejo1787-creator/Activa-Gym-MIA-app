import { resolverTransferencia, estimacionConservadora } from "./transferencia.js";
import { e1rmDeTest, e1rmDeHistoria, anclaParaTest } from "./cargas.js";
// planificacion.js — Sistemas de periodización + Tests de fuerza máxima
// Fuente única de verdad para toda la planificación a largo plazo

// ─── TESTS DE FUERZA MÁXIMA ──────────────────────────────────────────────
// Se aplican cada 4 meses. Estiman 1RM con fórmula de Brzycki o Epley.
export const TESTS_FUERZA = [
  {
    id: 'squat',
    nombre: 'Sentadilla trasera',
    patron: 'Empuje bilateral piernas',
    protocolo: 'Calentar con 40%, 60%, 80% del 1RM estimado × 3 reps cada uno. Luego intentos máximos con 3-5 min de descanso. Máximo 3 intentos al peso máximo.',
    referencia: { masculino: 1.5, femenino: 1.0 },
    unidad: '× peso corporal',
    nivel: { debil: 0.8, promedio: 1.2, bueno: 1.5, elite: 2.0 },
  },
  {
    id: 'deadlift',
    nombre: 'Peso muerto convencional',
    patron: 'Bisagra bilateral',
    protocolo: 'Mismo protocolo de calentamiento progresivo. Evaluar técnica antes de cargas máximas. Usar cinturón solo en intentos máximos si el cliente lo usa habitualmente.',
    referencia: { masculino: 1.75, femenino: 1.25 },
    unidad: '× peso corporal',
    nivel: { debil: 1.0, promedio: 1.5, bueno: 1.75, elite: 2.5 },
  },
  {
    id: 'bench',
    nombre: 'Press pecho en banco plano',
    patron: 'Empuje horizontal',
    protocolo: 'Calentamiento: 50%, 70%, 85% × 3. Luego máximos con 3-5 min descanso. Escápulas retraídas y deprimidas. Evaluador como spotter obligatorio.',
    referencia: { masculino: 1.0, femenino: 0.7 },
    unidad: '× peso corporal',
    nivel: { debil: 0.5, promedio: 0.8, bueno: 1.0, elite: 1.5 },
  },
  {
    id: 'press_mil',
    nombre: 'Press militar con barra',
    patron: 'Empuje vertical',
    protocolo: 'De pie, sin impulso de piernas. Calentamiento progresivo 50-70-85%. Core activado durante todo el movimiento.',
    referencia: { masculino: 0.7, femenino: 0.45 },
    unidad: '× peso corporal',
    nivel: { debil: 0.35, promedio: 0.55, bueno: 0.7, elite: 1.0 },
  },
  {
    id: 'hip_thrust',
    nombre: 'Hip thrust con barra',
    patron: 'Empuje de cadera',
    protocolo: 'Banco estable. Calentamiento progresivo. Pausa de 1 seg arriba en el máximo. Evaluar extensión completa y neutro lumbar.',
    referencia: { masculino: 1.5, femenino: 1.5 },
    unidad: '× peso corporal',
    nivel: { debil: 0.8, promedio: 1.2, bueno: 1.5, elite: 2.2 },
  },
  {
    id: 'pull_ups',
    nombre: 'Dominadas sin peso / lastradas',
    patron: 'Tirón vertical',
    protocolo: 'BASE sin peso: registrar máx. repeticiones con peso corporal (agarre prono, rango completo). Si el cliente completa >8 reps con buena técnica, agregar lastre progresivo para estimar 1RM. Si no llega a 1 rep, registrar asistencia negativa (excéntrico) como referencia.',
    referencia: { masculino: 0.3, femenino: 0.1 },
    unidad: 'lastre adicional × peso corporal',
    nivel: { debil: 0, promedio: 0.2, bueno: 0.5, elite: 0.8 },
    nota_sin_peso: true,
  },
  {
    id: 'remo_apoyo',
    nombre: 'Remo con apoyo en pecho (remo a caballo)',
    patron: 'Tirón horizontal',
    protocolo: 'Pecho apoyado en banco inclinado (o seal row en banco alto). El apoyo es lo que hace válido el test: elimina el impulso de tronco y saca la espalda baja como limitante. NO testear a 1 rep: usar 4-6 reps máximas limpias, rango completo, sin despegar el pecho del banco, y estimar el 1RM con la fórmula. Si en la ejecución hay body english o se levanta el pecho, el dato no sirve para comparar.',
    referencia: { masculino: 1.0, femenino: 0.65 },
    unidad: '× peso corporal',
    nivel: { debil: 0.5, promedio: 0.75, bueno: 1.0, elite: 1.3 },
    referencial: true,
  },
];

// ─── FÓRMULAS DE ESTIMACIÓN DE 1RM ──────────────────────────────────────────
// epley_brzycki: promedio Epley+Brzycki — estándar para cargas altas, ≤12 reps
// lombardi: 1RM = peso × reps^0.10 — confiable hasta ~25 reps, ideal para
//   principiantes y adultos mayores (cargas livianas, muchas repeticiones, sin
//   llegar al fallo máximo → menor riesgo de lesión)
export const FORMULAS_1RM = {
  brzycki: {
    label: 'Brzycki',
    sub: 'Más conservadora · ideal principiantes, hasta 10–12 reps',
    maxReps: 12,
    recomendado: 'Principiantes y reacondicionamiento: estima algo más bajo, margen de seguridad mayor',
  },
  epley: {
    label: 'Epley',
    sub: 'Algo más alta · intermedios/avanzados, hasta 12 reps',
    maxReps: 12,
    recomendado: 'Clientes con experiencia y buena técnica con cargas pesadas',
  },
  epley_brzycki: {
    label: 'Epley + Brzycki (promedio)',
    sub: 'Promedio de ambas · uso general, hasta 12 reps',
    maxReps: 12,
    recomendado: 'Opción intermedia equilibrada cuando no querés decidir entre una u otra',
  },
  lombardi: {
    label: 'Lombardi',
    sub: 'Cargas livianas, hasta 25 reps · principiantes / adultos mayores',
    maxReps: 25,
    recomendado: 'Principiantes, adultos mayores, evaluación segura sin cargas máximas',
  },
};

export const calcular1RM = (peso, reps, formula = 'epley_brzycki') => {
  if (!peso || !reps || reps < 1) return null;
  if (reps === 1) return Math.round(peso);

  if (formula === 'lombardi') {
    if (reps > 25) return null; // fuera de rango confiable
    return Math.round(peso * Math.pow(reps, 0.10));
  }

  if (reps > 12) return null; // poco confiable con muchas reps para estas fórmulas
  const brzycki = peso * (36 / (37 - reps));
  const epley   = peso * (1 + 0.0333 * reps);

  if (formula === 'brzycki') return Math.round(brzycki);
  if (formula === 'epley')   return Math.round(epley);
  // epley_brzycki (promedio) — también respalda registros antiguos
  return Math.round((brzycki + epley) / 2);
};

export const nivelFuerza = (test, rm1, pesoCorporal) => {
  if (!test || !rm1 || !pesoCorporal) return null;
  const n = test.nivel;
  if (!n) return null;
  // For pull-ups: ratio = additional weight / bodyweight
  // A person completing reps with bodyweight (0 lastre) is Principiante minimum
  if (test.id === 'pull_ups') {
    const lastre = rm1 - pesoCorporal; // rm1 includes bodyweight for pull-ups
    const ratio = Math.max(lastre / pesoCorporal, 0);
    if (ratio >= n.elite)    return { label: 'Elite',       color: '#7C3AED' };
    if (ratio >= n.bueno)    return { label: 'Avanzado',    color: '#16A34A' };
    if (ratio >= n.promedio) return { label: 'Intermedio',  color: '#D97706' };
    return { label: 'Principiante', color: '#CC0000' }; // any completed rep = Principiante
  }
  const ratio = rm1 / pesoCorporal;
  if (ratio >= n.elite)   return { label: 'Elite',    color: '#7C3AED' };
  if (ratio >= n.bueno)   return { label: 'Avanzado', color: '#16A34A' };
  if (ratio >= n.promedio)return { label: 'Intermedio',color: '#D97706' };
  if (ratio >= n.debil)   return { label: 'Principiante',color: '#CC0000' };
  return { label: 'Por debajo del promedio', color: '#DC2626' };
};

// ─── SISTEMAS DE PERIODIZACIÓN ───────────────────────────────────────────
export const PERIODIZACIONES = {

  lineal: {
    id: 'lineal',
    nombre: 'Periodización Lineal Clásica',
    autor: 'Tudor Bompa',
    descripcion: 'Incremento progresivo de la intensidad y reducción del volumen a lo largo del tiempo. Ideal para principiantes e intermedios que buscan fuerza o hipertrofia básica.',
    duracion: '12–16 semanas',
    fases: [
      { nombre: 'Adaptación anatómica', semanas: '1–4', volumen: 'Alto', intensidad: 'Baja', reps: '15–20', rir: '4–5', objetivo: 'Preparar articulaciones y tendones. Aprender patrones de movimiento.' },
      { nombre: 'Hipertrofia', semanas: '5–9', volumen: 'Alto', intensidad: 'Moderada', reps: '8–12', rir: '2–3', objetivo: 'Máxima ganancia de masa muscular.' },
      { nombre: 'Fuerza', semanas: '10–13', volumen: 'Moderado', intensidad: 'Alta', reps: '4–6', rir: '1–2', objetivo: 'Convertir la hipertrofia en fuerza funcional.' },
      { nombre: 'Pico / Test', semanas: '14–16', volumen: 'Bajo', intensidad: 'Máxima', reps: '1–3', rir: '0–1', objetivo: 'Expresar la fuerza máxima. TEST DE 1RM.' },
    ],
    compatible_fases: ['activa', 'potencia', 'rinde'],
    indicado_para: 'Principiantes e intermedios. Primer ciclo de fuerza. Post-rehabilitación.',
    no_indicado: 'Atletas avanzados que necesitan variabilidad.',
  },

  dup: {
    id: 'dup',
    nombre: 'Periodización Ondulante Diaria (DUP)',
    autor: 'Rhea, Ball, Phillips — 2002',
    descripcion: 'Varía volumen e intensidad entre sesiones dentro de la misma semana. Produce mayores ganancias que la lineal clásica por mayor frecuencia de estímulos distintos.',
    duracion: '8–16 semanas (cíclico)',
    fases: [
      { nombre: 'Día de fuerza', semanas: 'Lunes', volumen: 'Bajo', intensidad: 'Alta', reps: '3–5', rir: '1', objetivo: 'Desarrollar fuerza máxima y densidad neural.' },
      { nombre: 'Día de hipertrofia', semanas: 'Miércoles', volumen: 'Moderado', intensidad: 'Moderada', reps: '8–10', rir: '2', objetivo: 'Máxima tensión mecánica y estrés metabólico.' },
      { nombre: 'Día de resistencia/volumen', semanas: 'Viernes', volumen: 'Alto', intensidad: 'Baja', reps: '12–15', rir: '3', objetivo: 'Volumen acumulado. Capacidad aeróbica muscular.' },
    ],
    compatible_fases: ['activa', 'potencia', 'rinde'],
    indicado_para: 'Intermedios y avanzados. Quienes entrenan 3–5 veces por semana.',
    no_indicado: 'Principiantes — demasiada variabilidad sin base técnica.',
  },

  bloque: {
    id: 'bloque',
    nombre: 'Periodización por Bloques (Verkhoshansky / Issurin)',
    autor: 'Yuri Verkhoshansky, Vladimir Issurin',
    descripcion: 'Concentra capacidades específicas en bloques secuenciales: Acumulación → Transmutación → Realización. Cada bloque tiene un objetivo único y prepara al siguiente.',
    duracion: '12–24 semanas',
    fases: [
      { nombre: 'Acumulación (ACC)', semanas: '4–6 sem', volumen: 'Muy alto', intensidad: 'Baja-moderada', reps: '8–15', rir: '3–4', objetivo: 'Construcción de base: volumen muscular, capacidad aeróbica, técnica.' },
      { nombre: 'Transmutación (TRN)', semanas: '3–4 sem', volumen: 'Moderado', intensidad: 'Alta', reps: '4–8', rir: '1–2', objetivo: 'Convertir el volumen en fuerza específica. Ejercicios más complejos.' },
      { nombre: 'Realización (REA)', semanas: '2–3 sem', volumen: 'Bajo', intensidad: 'Muy alta', reps: '1–4', rir: '0–1', objetivo: 'Expresión máxima. Competición o TEST DE 1RM.' },
      { nombre: 'Recuperación / Deload', semanas: '1 sem', volumen: 'Muy bajo', intensidad: 'Baja', reps: '10–15', rir: '4–5', objetivo: 'Recuperación supercompensada. Preparar el siguiente ciclo.' },
    ],
    compatible_fases: ['potencia', 'rinde'],
    indicado_para: 'Atletas intermedios-avanzados. Deportistas con objetivos de rendimiento.',
    no_indicado: 'Principiantes. Personas en fase RESTAURA o ACTIVA.',
  },

  atr: {
    id: 'atr',
    nombre: 'Sistema ATR (Acumulación–Transformación–Realización)',
    autor: 'Viru & Issurin',
    descripcion: 'Variante del bloque pensada para deportes de equipo y contextos de fitness de alto rendimiento. Ciclos más cortos (2–4 semanas) con mayor frecuencia de test y adaptación.',
    duracion: '6–12 semanas (ciclos repetidos)',
    fases: [
      { nombre: 'Acumulación', semanas: '2–3 sem', volumen: 'Alto', intensidad: 'Moderada', reps: '10–15', rir: '3', objetivo: 'Volumen de base. Trabajo aeróbico. Hipertrofia general.' },
      { nombre: 'Transformación', semanas: '2–3 sem', volumen: 'Moderado', intensidad: 'Alta', reps: '5–8', rir: '1–2', objetivo: 'Fuerza específica. Potencia. Transferencia funcional.' },
      { nombre: 'Realización', semanas: '1–2 sem', volumen: 'Bajo', intensidad: 'Máxima', reps: '1–4', rir: '0', objetivo: 'Rendimiento pico. Test o competición.' },
    ],
    compatible_fases: ['potencia', 'rinde'],
    indicado_para: 'Deportistas. Clientes con objetivos de rendimiento deportivo específico.',
    no_indicado: 'Sin base de fuerza previa.',
  },

  conjugado: {
    id: 'conjugado',
    nombre: 'Método Conjugado (Westside Barbell)',
    autor: 'Louie Simmons',
    descripcion: 'Desarrolla simultáneamente velocidad, fuerza máxima e hipertrofia mediante la alternancia de días de esfuerzo máximo y esfuerzo dinámico. Alta densidad de entrenamiento.',
    duracion: 'Continuo (sin fases definidas)',
    fases: [
      { nombre: 'Día de Esfuerzo Máximo (ME)', semanas: '2×/semana', volumen: 'Bajo', intensidad: 'Máxima (95–100%)', reps: '1–3', rir: '0', objetivo: 'Fuerza máxima absoluta. Rotación del ejercicio principal cada semana.' },
      { nombre: 'Día de Esfuerzo Dinámico (DE)', semanas: '2×/semana', volumen: 'Moderado', intensidad: 'Baja (50–70%) + VELOCIDAD', reps: '2–3 × 8–12 series', rir: 'N/A', objetivo: 'Desarrollo de potencia y velocidad de barra. Máxima aceleración.' },
      { nombre: 'Trabajo accesorio', semanas: 'Todos los días', volumen: 'Alto', intensidad: 'Moderada', reps: '8–15', rir: '2–3', objetivo: 'Corregir debilidades. Hipertrofia complementaria. Prevención de lesiones.' },
    ],
    compatible_fases: ['rinde'],
    indicado_para: 'Levantadores avanzados. Deportistas de fuerza.',
    no_indicado: 'Principiantes e intermedios. Requiere dominio técnico alto.',
  },

  hst: {
    id: 'hst',
    nombre: 'HST — Hypertrophy Specific Training',
    autor: 'Bryan Haycock',
    descripcion: 'Basado en los mecanismos mecánicos de la hipertrofia: frecuencia alta, progresión de carga, y descarga estratégica cada 8 semanas. Ideal para hipertrofia pura.',
    duracion: '8 semanas + 2 semanas deload estratégico',
    fases: [
      { nombre: 'Fase 15 reps', semanas: '2 sem', volumen: 'Alto', intensidad: 'Baja', reps: '15', rir: '3–4', objetivo: 'Preparar tendones. Alta frecuencia (3×/sem). Estimulo metabólico.' },
      { nombre: 'Fase 10 reps', semanas: '2 sem', volumen: 'Moderado-alto', intensidad: 'Moderada', reps: '10', rir: '2', objetivo: 'Tensión mecánica + estrés metabólico. Máxima hipertrofia.' },
      { nombre: 'Fase 5 reps', semanas: '2 sem', volumen: 'Moderado', intensidad: 'Alta', reps: '5', rir: '1', objetivo: 'Fuerza + hipertrofia miofibrilar.' },
      { nombre: 'Negativas / Strategik Deconditioning', semanas: '2 sem', volumen: 'Variable', intensidad: 'Variable', reps: '3–5 negativas', rir: '0', objetivo: 'Maximizar tensión excéntrica o deload completo para resensibilizar.' },
    ],
    compatible_fases: ['activa', 'potencia'],
    indicado_para: 'Objetivo principal de hipertrofia. Intermedios.',
    no_indicado: 'Rendimiento deportivo como objetivo primario.',
  },

  triphasic: {
    id: 'triphasic',
    nombre: 'Entrenamiento Trifásico',
    autor: 'Cal Dietz',
    descripcion: 'Entrena cada fase de la contracción muscular de forma aislada: excéntrica, isométrica y concéntrica. Mejora la transmisión de fuerza y reduce lesiones.',
    duracion: '9–12 semanas',
    fases: [
      { nombre: 'Fase Excéntrica', semanas: '3–4 sem', volumen: 'Moderado', intensidad: 'Alta', reps: '3–5 (tempo 6-2-1)', rir: '1', objetivo: 'Desarrollar fuerza excéntrica. Protección de tejidos. Stiffness muscular.' },
      { nombre: 'Fase Isométrica', semanas: '3–4 sem', volumen: 'Moderado', intensidad: 'Alta', reps: '3–5 (pausa 3–6 seg)', rir: '1', objetivo: 'Fuerza en el ángulo específico. Activación neuromuscular máxima.' },
      { nombre: 'Fase Concéntrica', semanas: '3–4 sem', volumen: 'Moderado-bajo', intensidad: 'Alta-máxima', reps: '2–5 (explosivo)', rir: '0–1', objetivo: 'Expresión de potencia y velocidad. Transfer deportivo.' },
    ],
    compatible_fases: ['potencia', 'rinde'],
    indicado_para: 'Deportistas de potencia. Prevención y retorno deportivo avanzado.',
    no_indicado: 'Sin base técnica sólida en los ejercicios principales.',
  },

  fitness_general: {
    id: 'fitness_general',
    nombre: 'Planificación de Fitness General (Ondulante Semanal)',
    autor: 'Adaptación ACTIVA Integra',
    descripcion: 'Diseñada para clientes con objetivo de salud, composición corporal y fitness general. Ondulación semanal entre estímulos de fuerza, hipertrofia y capacidad metabólica.',
    duracion: '12 semanas (renovable)',
    fases: [
      { nombre: 'Semana de fuerza base', semanas: 'Semanas 1, 4, 7, 10', volumen: 'Moderado', intensidad: 'Alta', reps: '5–6', rir: '2', objetivo: 'Mantener y desarrollar fuerza funcional.' },
      { nombre: 'Semana de hipertrofia', semanas: 'Semanas 2, 5, 8, 11', volumen: 'Alto', intensidad: 'Moderada', reps: '10–12', rir: '2', objetivo: 'Composición corporal y masa muscular.' },
      { nombre: 'Semana metabólica', semanas: 'Semanas 3, 6, 9, 12', volumen: 'Alto', intensidad: 'Baja-moderada', reps: '15–20 / circuitos', rir: '3', objetivo: 'Capacidad cardiorrespiratoria y quema calórica.' },
    ],
    compatible_fases: ['activa', 'potencia'],
    indicado_para: 'Clientes de fitness general. Nivel N1 ACTIVA y N2 POTENCIA.',
    no_indicado: 'Deportistas con objetivos de rendimiento específico.',
  },

  perdida_grasa: {
    id: 'perdida_grasa',
    nombre: 'Planificación para Pérdida de Grasa (PHAT modificado)',
    autor: 'Layne Norton — Adaptación ACTIVA',
    descripcion: 'Combina fuerza y volumen con trabajo metabólico para maximizar el gasto calórico preservando masa muscular. Déficit calórico moderado como condición necesaria.',
    duracion: '12–16 semanas',
    fases: [
      { nombre: 'Base de fuerza', semanas: '1–4', volumen: 'Moderado', intensidad: 'Alta', reps: '4–6', rir: '2', objetivo: 'Preservar masa muscular en déficit calórico.' },
      { nombre: 'Hipertrofia + metabólico', semanas: '5–10', volumen: 'Alto', intensidad: 'Moderada', reps: '10–15 + finisher', rir: '2–3', objetivo: 'Máximo gasto calórico + preservación muscular.' },
      { nombre: 'Pico metabólico', semanas: '11–14', volumen: 'Muy alto', intensidad: 'Baja', reps: 'Circuitos 15–20', rir: '3', objetivo: 'Máximo déficit calórico. Cardio HIIT 2×/sem.' },
      { nombre: 'Consolidación', semanas: '15–16', volumen: 'Bajo', intensidad: 'Moderada', reps: '8–10', rir: '2', objetivo: 'Estabilizar peso. Evitar rebote.' },
    ],
    compatible_fases: ['activa', 'potencia'],
    indicado_para: 'Objetivo principal de composición corporal.',
    no_indicado: 'Fase RESTAURA. Personas con trastornos alimentarios.',
  },
};

// ════════════════════════════════════════════════════════════════════════
// MACRO-PLAN SUGERIDO: qué periodización corresponde a cada fase del
// Método Activa Integra, y en qué orden se van encadenando a lo largo del
// tiempo. Usa el campo compatible_fases que ya tenía cada periodización
// (existía pero no se aplicaba en ningún lado — ahora es la fuente única
// de verdad tanto para el selector de la ficha del cliente como para la IA).
// ════════════════════════════════════════════════════════════════════════

// Periodizaciones válidas para una fase dada (deriva de compatible_fases,
// no hay lista separada que se pueda desincronizar).
export const periodizacionesPorFase = (fase) =>
  Object.values(PERIODIZACIONES).filter(p => p.compatible_fases.includes(fase));

// Default sugerido + alternativas por fase. RESTAURA no tiene periodización
// de fuerza propia a propósito: en esa fase el plan lo define el protocolo
// clínico de rehab (fases R0-R2 de FASES_REHAB en criterios.js), no un
// sistema de periodización de gimnasio.
export const MACRO_PLAN_METODO = {
  restaura: {
    label: 'RESTAURA · N0', periodizacion: null, alternativas: [],
    duracion: 'variable — la define el alta clínica',
    objetivo: 'Sin periodización de fuerza. El plan de esta fase es el protocolo de rehab (FASES_REHAB), orientado a criterios clínicos de avance, no a un sistema de periodización de gimnasio.',
  },
  activa: {
    label: 'ACTIVA · N1', periodizacion: 'lineal', alternativas: ['hst', 'fitness_general', 'perdida_grasa'],
    duracion: '12–16 semanas',
    objetivo: 'Construir base de fuerza y técnica antes de introducir variabilidad. Lineal Clásica por defecto — es la periodización pensada explícitamente para "primer ciclo de fuerza / post-rehabilitación".',
  },
  potencia: {
    label: 'POTENCIA · N2', periodizacion: 'dup', alternativas: ['bloque', 'atr', 'hst', 'fitness_general', 'perdida_grasa'],
    duracion: '8–16 semanas (cíclico)',
    objetivo: 'Con la base ya construida, aumentar frecuencia y variabilidad de estímulo. DUP por defecto. Si el objetivo es explícitamente deportivo, Bloques o ATR son mejor punto de entrada a la especificidad que viene en RINDE.',
  },
  rinde: {
    label: 'RINDE · N3', periodizacion: 'atr', alternativas: ['bloque', 'conjugado', 'triphasic'],
    duracion: 'continuo / por temporada',
    objetivo: 'Máxima especificidad deportiva. ATR por defecto (ciclos cortos, aptos para deportes de equipo). Conjugado y Trifásico quedan para levantadores/deportistas de fuerza avanzados con base técnica sólida.',
  },
};

// Secuencia completa del macro-plan a largo plazo, ajustada según si el
// objetivo del cliente es deportivo o no (un objetivo de estética/salud
// nunca "necesita" llegar a RINDE — ese nivel es específicamente para
// rendimiento deportivo, no una meta en sí misma para todo cliente).
export const getMacroPlanSugerido = (objetivo = '') => {
  const obj = (objetivo || '').toLowerCase();
  const esDeportivo = obj.includes('deport') || obj.includes('jugar') || obj.includes('correr') ||
    obj.includes('entrenar') || obj.includes('competir') || obj.includes('rendimiento');

  const pasos = [
    { ...MACRO_PLAN_METODO.restaura, fase: 'restaura' },
    { ...MACRO_PLAN_METODO.activa, fase: 'activa' },
  ];

  if (esDeportivo) {
    pasos.push({ ...MACRO_PLAN_METODO.potencia, fase: 'potencia', periodizacion: 'bloque', nota: 'Con objetivo deportivo, se prioriza Bloques sobre DUP como puente directo a la especificidad de RINDE.' });
    pasos.push({ ...MACRO_PLAN_METODO.rinde, fase: 'rinde' });
  } else {
    pasos.push({ ...MACRO_PLAN_METODO.potencia, fase: 'potencia', nota: 'Sin objetivo deportivo explícito, el ciclo natural es rotar entre POTENCIA y ACTIVA (DUP / Fitness General / Pérdida de Grasa según composición corporal) — RINDE no es una meta necesaria.' });
  }
  return pasos;
};

// ─── CALCULADORA DE DURACIÓN DE SESIÓN ──────────────────────────────────
// Calcula el tiempo total estimado de una sesión basado en:
// sets × reps × tempo + descansos + transiciones

// ─── CALCULADORA DE DURACIÓN DE SESIÓN ──────────────────────────────────
// Estima el tiempo real sumando, ejercicio por ejercicio:
//   trabajo = series × (reps × cadencia)   [modo reps]
//   trabajo = series × duración_seg         [modo tiempo: isométricos, cardio]
//   + pausas entre series  + transiciones entre ejercicios y bloques
//   + calentamiento y vuelta a la calma

export const parseTempo = (tempoStr) => {
  // "2-0-1" → excéntrica 2s + pausa 0s + concéntrica 1s = 3s/rep ; "3-1-2" → 6s/rep
  if (!tempoStr) return 3; // por defecto 3s/rep
  const parts = String(tempoStr).split('-').map(Number).filter(n => !isNaN(n));
  if (parts.length >= 2) return parts.reduce((a, b) => a + b, 0);
  return 3;
};

export const parseReps = (repsStr) => {
  // "10-12" → promedio 11 ; "12" → 12
  if (!repsStr) return 10;
  const str = String(repsStr).replace(/–|—/g, '-');
  if (str.includes('-')) {
    const [a, b] = str.split('-').map(s => parseInt(s)).filter(n => !isNaN(n));
    if (a != null && b != null) return Math.round((a + b) / 2);
  }
  const n = parseInt(str);
  return isNaN(n) ? 10 : n;
};

export const parseDescanso = (descansoStr) => {
  // "90s" → 90 ; "2 min" → 120 ; "1:30" → 90
  if (!descansoStr) return 90;
  const s = String(descansoStr).toLowerCase();
  const mmss = s.match(/(\d+):(\d{1,2})/);
  if (mmss) return parseInt(mmss[1]) * 60 + parseInt(mmss[2]);
  const minMatch = s.match(/(\d+)\s*min/);
  const secMatch = s.match(/(\d+)\s*s/);
  if (minMatch) return parseInt(minMatch[1]) * 60;
  if (secMatch) return parseInt(secMatch[1]);
  const n = parseInt(s);
  return isNaN(n) ? 90 : n;
};

// Convierte un valor de tiempo a SEGUNDOS: "45s", "30 seg", "2 min", "1:30", "90"
export const parseTiempo = (str) => {
  if (str == null) return 0;
  const s = String(str).toLowerCase().trim();
  if (!s) return 0;
  const mmss = s.match(/^(\d+):(\d{1,2})$/);
  if (mmss) return parseInt(mmss[1]) * 60 + parseInt(mmss[2]);
  const min = s.match(/(\d+(?:[.,]\d+)?)\s*min/);
  const seg = s.match(/(\d+)\s*(?:seg|s)\b/);
  let total = 0, matched = false;
  if (min) { total += Math.round(parseFloat(min[1].replace(',', '.')) * 60); matched = true; }
  if (seg) { total += parseInt(seg[1]); matched = true; }
  if (matched) return total;
  const n = parseFloat(s.replace(',', '.'));
  return isNaN(n) ? 0 : Math.round(n); // número solo → segundos
};

// ¿El ejercicio se mide por tiempo? (flag explícito o el valor trae seg/min/mm:ss)
export const esModoTiempo = (params) => {
  if (!params) return false;
  if (params.modo === 'tiempo') return true;
  if (params.modo === 'reps') return false;
  const v = (params.duracion ?? params.reps ?? '').toString().toLowerCase();
  return /seg|min|\d+:\d{2}/.test(v);
};

// Duración (segundos) de UN ejercicio, incluyendo pausas entre series
export const calcularDuracionEjercicio = (params) => {
  if (!params) return 0;
  const series   = parseInt(params.series) || 3;
  const descanso = parseDescanso(params.descanso);
  let trabajo;
  if (esModoTiempo(params)) {
    const durSeg = parseTiempo(params.duracion ?? params.reps); // segundos por serie
    trabajo = series * durSeg;
  } else {
    const reps  = parseReps(params.reps);
    const tempo = parseTempo(params.tempo); // segundos por repetición
    trabajo = series * reps * tempo;
  }
  const pausas = Math.max(0, series - 1) * descanso;
  return trabajo + pausas;
};

const TRANSICION_EJERCICIO = 40;   // seg de armado/cambio entre ejercicios
const TRANSICION_BLOQUE    = 60;   // seg entre bloques
const CALENTAMIENTO_SEG    = 5 * 60;
const VUELTA_CALMA_SEG     = 5 * 60;

export const calcularDuracionBloque = (bloque) => {
  const ejercicios = bloque.exercises || [];
  if (!ejercicios.length) return 0; // bloque vacío no suma tiempo
  let total = 0;
  ejercicios.forEach((be, i) => {
    total += calcularDuracionEjercicio(be.params || bloque.params);
    if (i < ejercicios.length - 1) total += TRANSICION_EJERCICIO;
  });
  return total;
};

export const calcularDuracionSesion = (blocks) => {
  const vacio = { total: 0, totalMin: 0, calentamiento: 0, ejercicios: 0, transiciones: 0, vueltaCalma: 0, breakdown: [] };
  if (!blocks || blocks.length === 0) return vacio;

  const breakdown = blocks.map(b => {
    const seg = calcularDuracionBloque(b);
    return { bloque: b.type, label: b.type, nEx: (b.exercises || []).length,
             segundos: seg, minutos: Math.round(seg / 60 * 10) / 10 };
  });

  const tiempoEjercicios = breakdown.reduce((s, b) => s + b.segundos, 0);
  if (tiempoEjercicios === 0) return vacio; // sin ejercicios cargados → 0 real

  const bloquesConTrabajo = breakdown.filter(b => b.segundos > 0).length;
  const tiempoTransiciones = Math.max(0, bloquesConTrabajo - 1) * TRANSICION_BLOQUE;
  const total = CALENTAMIENTO_SEG + tiempoEjercicios + tiempoTransiciones + VUELTA_CALMA_SEG;

  return {
    total: Math.round(total),
    totalMin: Math.round(total / 60),
    calentamiento: Math.round(CALENTAMIENTO_SEG / 60),
    ejercicios: Math.round(tiempoEjercicios / 60),
    transiciones: Math.round(tiempoTransiciones / 60),
    vueltaCalma: Math.round(VUELTA_CALMA_SEG / 60),
    breakdown,
  };
};

// Color semáforo según duración
export const colorDuracion = (minutos) => {
  if (minutos <= 45) return { color: '#16A34A', label: 'Óptima' };
  if (minutos <= 70) return { color: '#D97706', label: 'Larga' };
  return { color: '#DC2626', label: 'Muy larga' };
};

// ─── MAPEO EJERCICIO → TEST DE FUERZA ────────────────────────────────────
// Mapea palabras clave del nombre del ejercicio al test de 1RM más relevante
const EXERCISE_TEST_MAP = [
  { testId: 'remo_apoyo', keywords: ['remo con apoyo','remo apoyo','remo a caballo','chest supported','chest-supported','seal row','t-bar','remo t','remo con barra','remo pendlay','remo mancuerna','remo con mancuerna','barbell row','bent over row','bent-over row','dumbbell row'] },
  { testId: 'squat',    keywords: ['sentadilla','squat','goblet','búlgara','bulgara','pistol','front squat'] },
  { testId: 'deadlift', keywords: ['peso muerto','deadlift','romanian','rdl','rumano','stiff','sumo','trap bar','hex bar'] },
  { testId: 'bench',    keywords: ['press pecho','press banca','bench press','banca','pecho','press inclinado','press declinado','aperturas'] },
  { testId: 'press_mil',keywords: ['press militar','press hombro','overhead','push press','push jerk','arnold','deltoid','press vertical'] },
  { testId: 'hip_thrust',keywords: ['hip thrust','puente de glúteo','glute bridge','empuje de cadera','hip extension'] },
  { testId: 'pull_ups', keywords: ['dominada','pull-up','chin-up','jalón','jalon','pulldown','remo vertical'] },
];

export const getTestIdForExercise = (nombreEjercicio) => {
  // Ahora resuelve con el modelo de transferencia (transferencia.js), que
  // además del test devuelve el coeficiente biomecánico del ejercicio.
  const tr = resolverTransferencia(nombreEjercicio);
  return tr && tr.modo !== 'corporal' ? tr.testId : null;
};

// ─── TABLA % 1RM POR REPETICIONES (Prilepin adaptado) ────────────────────
// reps → porcentaje del 1RM que permite completarlas con buena técnica
const REPS_TO_PCT_1RM = {
  1: 100, 2: 97, 3: 93, 4: 90, 5: 87, 6: 85,
  7: 83,  8: 80, 9: 77, 10: 75, 11: 73, 12: 70,
  15: 65, 20: 60, 25: 55, 30: 50,
};

const getPctFor1RM = (reps) => {
  const n = parseInt(reps);
  if (isNaN(n) || n < 1) return null;
  // Exact match
  if (REPS_TO_PCT_1RM[n]) return REPS_TO_PCT_1RM[n];
  // Interpolate
  const keys = Object.keys(REPS_TO_PCT_1RM).map(Number).sort((a,b)=>a-b);
  for (let i = 0; i < keys.length - 1; i++) {
    if (n >= keys[i] && n <= keys[i+1]) {
      const t = (n - keys[i]) / (keys[i+1] - keys[i]);
      return Math.round(REPS_TO_PCT_1RM[keys[i]] * (1-t) + REPS_TO_PCT_1RM[keys[i+1]] * t);
    }
  }
  return null;
};

// ─── % SOBRE 1RM EN FUNCIÓN DE LAS REPS (INVERSA DE LA FÓRMULA DEL TEST) ──
// Cada fórmula de estimación de 1RM tiene su propia relación reps↔%.
// Para que el % sea COHERENTE con la fórmula usada en el test del cliente,
// invertimos la misma fórmula con la que se calculó ese 1RM:
//   Epley:    1RM = w·(1+0.0333·r)  → %1RM = 100 / (1 + 0.0333·r)
//   Brzycki:  1RM = w·36/(37-r)     → %1RM = (37 - r) / 36 · 100
//   Lombardi: 1RM = w·r^0.10        → %1RM = 100 · r^(-0.10)
// 'epley_brzycki' = promedio de las dos primeras (igual que calcular1RM).
export const pctFromReps = (reps, formula = 'epley_brzycki') => {
  const n = parseInt(reps);
  if (isNaN(n) || n < 1) return null;
  if (n === 1) return 100;

  if (formula === 'lombardi') {
    if (n > 25) return null;            // fuera de rango confiable
    return Math.round(100 * Math.pow(n, -0.10));
  }
  if (n > 15) return null;              // poco confiable con muchas reps
  const epley   = 100 / (1 + 0.0333 * n);
  const brzycki = ((37 - n) / 36) * 100;
  if (formula === 'brzycki') return Math.round(brzycki);
  if (formula === 'epley')   return Math.round(epley);
  return Math.round((epley + brzycki) / 2); // epley_brzycki (promedio / legacy)
};

// `pesoParaReps` vivía acá y no lo llamaba nadie: `sugerirPeso` lo reemplazó
// cuando la sugerencia pasó a resolverse por transferencia, historial o
// estimación conservadora en lugar de por un 1RM suelto. Lo detectó
// `npm run salud`.

// ─── PARSE REPS DE UNA FASE DE PERIODIZACIÓN ────────────────────────────
// "8–12" → average 10; "1–3" → 2; "3–5" → 4
const parseRepsFromPhase = (repsStr) => {
  if (!repsStr) return null;
  const str = repsStr.replace('–','-').replace('—','-');
  if (str.includes('-')) {
    const parts = str.split('-').map(s => parseInt(s.trim())).filter(n => !isNaN(n));
    if (parts.length >= 2) return Math.round((parts[0] + parts[1]) / 2);
  }
  const n = parseInt(str);
  return isNaN(n) ? null : n;
};

// ─── SUGERENCIA DE PESO PRINCIPAL ────────────────────────────────────────
// Dado un ejercicio, los tests del cliente y la fase activa del plan,
// devuelve un objeto con la sugerencia de peso y los cálculos
// repsEntered: reps escritas en el ejercicio del constructor (tienen prioridad).
// El % se calcula SIEMPRE invirtiendo la fórmula con la que se midió el 1RM
// del cliente (Epley+Brzycki o Lombardi), guardada en cada test.
// ═══════════════════════════════════════════════════════════════════════════
// sugerirPeso — SIEMPRE devuelve algo: un peso o el motivo por el que no hay.
//
// Cadena de fuentes, en orden de confianza:
//   1. TEST  — 1RM del test del patrón × coeficiente de transferencia del
//              ejercicio (transferencia.js). Unas aperturas con mancuernas ya
//              no reciben la carga de un press con barra.
//   2. HISTORIAL — la última carga que el propio cliente registró en ese
//              ejercicio, con progresión chica si completó las reps.
//   3. ESTIMACIÓN — peso corporal × ratio conservador del patrón × coeficiente.
//              Carga de arranque deliberadamente baja, marcada como tal.
//   4. SIN BASE — no hay test, ni historial, ni peso corporal: no se inventa
//              un número. Se dice qué test hacer.
// Ejercicios con peso corporal devuelven modo 'corporal' sin kg.
//
// Firma compatible: los 4 primeros parámetros son los de siempre; `opts` es
// opcional y trae peso corporal, sexo e historial.
// ═══════════════════════════════════════════════════════════════════════════
export const sugerirPeso = (nombreEjercicio, testsCliente = [], fasePlan = null, repsEntered = null, opts = {}) => {
  const { pesoCorporal = null, sexo = '', historial = [], exId = null, reentrada = null } = opts || {};

  // Ejercicios por tiempo (isométricos, cardio) no se rigen por % de 1RM
  if (repsEntered != null && /seg|min|\d+:\d{2}/.test(String(repsEntered).toLowerCase())) {
    return { fuente: 'tiempo', pesoSugerido: null, motivo: 'Ejercicio por tiempo: no se prescribe por % de 1RM.' };
  }

  const tr = resolverTransferencia(nombreEjercicio);
  if (tr && tr.modo === 'corporal') {
    return { fuente: 'corporal', pesoSugerido: null, modo: 'corporal', confianza: tr.confianza, nota: tr.nota,
      motivo: 'Peso corporal — ' + (tr.nota || 'sin carga externa') };
  }

  // ── BALÍSTICO: ventana de potencia, fuera de la cadena reps → %1RM ───────
  // `pctFromReps` invierte Epley/Brzycki: modelos de fuerza. Aplicarlos a un
  // salto cargado daba 90% del 1RM de sentadilla para las 3-5 reps del bloque
  // potencia (122 kg a la espalda de un cliente de 88 kg). La ventana de
  // potencia no depende de las reps: la serie se corta por caída de
  // rendimiento, y las reps son un techo, no un objetivo a alcanzar.
  if (tr && tr.pot) {
    const p = tr.pot;
    const uni = tr.modo === 'por_mano' ? 'kg por mancuerna' : 'kg';
    const red = (x) => tr.modo === 'por_mano'
      ? Math.max(1, Math.round(x))
      : Math.max(2.5, Math.round(x / 2.5) * 2.5);
    const comun = {
      fuente: 'potencia', balistico: true, modo: tr.modo, confianza: tr.confianza,
      nota: tr.nota, unidad: uni, ventana: `${p.min}–${p.max}%`,
      cierreSet: 'La serie termina cuando cae el rendimiento (altura, velocidad o técnica), no al completar las reps.',
    };
    if (p.base === 'test' && tr.testId) {
      // EL ANCLA MIRA TAMBIÉN LOS TESTS PROPIOS. Buscar `test_id === tr.testId`
      // dejaba afuera los 72 tests a medida (ct1/ct2/ct3) de 42 socios.
      const ancla = anclaParaTest({ tests: testsCliente, testId: tr.testId });
      const last = ancla?.test || null;
      // EL 1RM VA CORREGIDO. El 16/12 se midió sobre 8.060 registros que el crudo
    // subestima: 27% en los tests de 7-10 repeticiones y 38% en los de más de
    // 10, porque el 74% de los tests se hizo a 10 reps o más y Epley
    // extrapolado desde ahí queda corto. Leer el crudo hacía que el motor
    // prescribiera liviano, que es lo que Manu venía corrigiendo a mano.
    const e1rm = ancla?.e1rm || null;
    const rm1Test = ancla ? ancla.kg : NaN;
      if (rm1Test && !isNaN(rm1Test)) {
        const bajo = rm1Test * tr.coef * p.min / 100;
        const alto = rm1Test * tr.coef * p.max / 100;
        return { ...comun, testId: tr.testId, testNombre: tr.testNombre, rm1Test, rm1Fecha: last.fecha,
          coef: tr.coef, pesoSugerido: red(bajo), pesoRango: `${red(bajo)}–${red(alto)} ${uni}`,
          explicacion: `${p.min}–${p.max}% del 1RM de ${tr.testNombre} (${rm1Test} kg). Se arranca en el piso de la ventana y se sube sólo si el rendimiento se sostiene.` };
      }
      return { ...comun, pesoSugerido: null, testId: tr.testId, testNombre: tr.testNombre,
        motivo: `Sin test de ${tr.testNombre} no hay ventana de potencia. Hacé el test o cargá el peso a mano — acá no se estima.` };
    }
    if (p.base === 'pc') {
      const pc = parseFloat(String(pesoCorporal ?? '').replace(',', '.'));
      if (pc > 0) {
        const bajo = pc * p.min / 100, alto = pc * p.max / 100;
        return { ...comun, pesoSugerido: red(bajo), pesoRango: `${red(bajo)}–${red(alto)} ${uni}`,
          explicacion: `${p.min}–${p.max}% del peso corporal (${pc} kg), por mano.` };
      }
      return { ...comun, pesoSugerido: null,
        motivo: 'Sin peso corporal cargado no se puede calcular la ventana. Cargalo en el screening del cliente.' };
    }
    return { ...comun, pesoSugerido: null,
      motivo: `Se prescribe al ${p.min}–${p.max}% del 1RM de ${p.base}, que el sistema todavía no mide. Cargá el peso a mano o agregá ese test.` };
  }

  // Reps objetivo: prioridad a las ingresadas, después la fase, después 10.
  let repsTarget = null, fuenteReps = null;
  const repsFromEntered = parseRepsFromPhase(repsEntered != null ? String(repsEntered) : '');
  if (repsFromEntered) { repsTarget = repsFromEntered; fuenteReps = 'ingresadas'; }
  else if (fasePlan?.reps) { repsTarget = parseRepsFromPhase(fasePlan.reps); fuenteReps = 'plan'; }
  if (!repsTarget) { repsTarget = 10; fuenteReps = 'default'; }

  const round25 = (x) => Math.round(x / 2.5) * 2.5;
  // Por mancuerna el salto mínimo real suele ser 1-2 kg, no 2,5.
  const redondear = (x, modo) => modo === 'por_mano' ? Math.max(1, Math.round(x)) : Math.max(2.5, round25(x));
  const unidad = (modo) => modo === 'por_mano' ? 'kg por mancuerna' : 'kg';

  // ── 1) TEST × TRANSFERENCIA ───────────────────────────────────────────────
  if (tr && tr.testId && testsCliente.length) {
    // EL ANCLA MIRA TAMBIÉN LOS TESTS PROPIOS DEL GIMNASIO. Hasta el 28/12 esto
    // era `filter(t => t.test_id === tr.testId)`, que sólo veía los 7 tests
    // estándar. Los tests a medida que Manu arma por socio (ct1, ct2, ct3)
    // quedaban invisibles: 72 tests de 42 socios, y 17 socios sin ningún ancla
    // de pierna. Fernanda San Martin testeó la sentadilla en Súper Squat y el
    // motor seguía sin darle peso, porque su test está guardado como `ct1`.
    const ancla = anclaParaTest({ tests: testsCliente, testId: tr.testId });
    const last = ancla?.test || null;
    // EL 1RM VA CORREGIDO. El 16/12 se midió sobre 8.060 registros que el crudo
    // subestima: 27% en los tests de 7-10 repeticiones y 38% en los de más de
    // 10, porque el 74% de los tests se hizo a 10 reps o más y Epley
    // extrapolado desde ahí queda corto. Leer el crudo hacía que el motor
    // prescribiera liviano, que es lo que Manu venía corrigiendo a mano.
    const e1rm = ancla?.e1rm || null;
    // `ancla.kg` ya viene en la unidad del test estándar: si salió de un test
    // propio, la conversión por su coeficiente ya está hecha.
    let rm1Test = ancla ? ancla.kg : NaN;
    // EL PISO QUE DA LA PROPIA HISTORIA. Manu, 16/12: "y por su propia
    // historia de pesos y repeticiones". Si el socio ya completó una serie que
    // implica un 1RM más alto que el del test, el test quedó corto y lo
    // demostrado manda. No es una estimación: si hizo 12 con 60, su 1RM no
    // puede ser menor. Era la causa de que el %1RM medido diera 100%.
    let pisoHistoria = null;
    if (last && rm1Test && !isNaN(rm1Test)) {
      const propias = (historial || []).filter(h =>
        (exId && h.ejercicio_id === exId) || (!exId && h.ejercicio_nombre === nombreEjercicio));
      const piso = e1rmDeHistoria(propias);
      // El 1RM del test es del TEST; el piso es de ESTE ejercicio. Para
      // compararlos hay que llevarlos a la misma unidad: el piso se divide por
      // el coeficiente de transferencia.
      const pisoEnTest = piso && tr.coef ? piso.kg / tr.coef : null;
      if (pisoEnTest && pisoEnTest > rm1Test) {
        pisoHistoria = { kg: piso.kg, serie: piso.serie, antes: rm1Test, ahora: pisoEnTest };
        rm1Test = pisoEnTest;
      }
    }
    if (last && rm1Test && !isNaN(rm1Test)) {
      const formula = last.formula || 'epley_brzycki';
      const formulaLabel = FORMULAS_1RM[formula]?.label || 'Epley + Brzycki';
      const rm1 = rm1Test * tr.coef;              // 1RM estimado de ESTE ejercicio
      let pct = pctFromReps(repsTarget, formula), pctFueraRango = false;
      if (pct == null) { pct = getPctFor1RM(repsTarget) || 70; pctFueraRango = true; }
      const pctAlta = pctFromReps(Math.max(1, repsTarget - 1), formula) || (pct + 3);
      const pctBaja = pctFromReps(repsTarget + 1, formula) || (pct - 3);
      const dias = Math.floor((new Date() - new Date(last.fecha)) / 86400000);
      return {
        fuente: 'test', testId: tr.testId, testNombre: tr.testNombre,
        rm1: Math.round(rm1 * 10) / 10, rm1Test, rm1Fecha: last.fecha,
        coef: tr.coef, modo: tr.modo, confianza: tr.confianza, nota: tr.nota, unidad: unidad(tr.modo),
        formula, formulaLabel, reps: repsTarget, fuenteReps, pct, pctFueraRango,
        pesoSugerido: redondear(rm1 * pct / 100, tr.modo),
        pesoRango: `${redondear(rm1 * pctBaja / 100, tr.modo)}–${redondear(rm1 * pctAlta / 100, tr.modo)} ${unidad(tr.modo)}`,
        repsTarget: `${repsTarget}`, rir: fasePlan?.rir || null, intensidad: fasePlan?.intensidad || null,
        diasDesdeTest: dias, testVencido: dias > 120,
        // De dónde salió el 1RM que se usó, para poder auditarlo sin abrir la
        // base: la confianza del test, si se corrigió y por cuánto, y si la
        // propia historia lo levantó.
        confianzaTest: (ancla?.confianza || e1rm?.confianza)?.k || null,
        rm1Crudo: e1rm ? Math.round(e1rm.crudo * 10) / 10 : null,
        factorCorreccion: e1rm?.factor ?? null,
        // De qué test salió el ancla: el estándar del patrón o uno propio del
        // gimnasio. Se muestra, porque un peso que sale de "Sentadillas Súper
        // Squat" y uno que sale de la sentadilla con barra no son lo mismo.
        anclaVia: ancla?.via || null,
        anclaNombre: ancla?.via === 'propio' ? ancla.nombrePropio : null,
        anclaCoefTest: ancla?.coefTest ?? null,
        pisoHistoria: pisoHistoria
          ? { kg: Math.round(pisoHistoria.kg * 10) / 10, peso: pisoHistoria.serie?.peso, reps: pisoHistoria.serie?.reps }
          : null,
        convieneRetestear: Boolean(pisoHistoria) || (e1rm && e1rm.confianza?.k !== 'alta'),
        explicacion: (() => {
          const deDonde = ancla?.via === 'propio'
            ? `tu test propio "${ancla.nombrePropio}"`
            : `el test de ${tr.testNombre}`;
          const base = tr.coef === 1
            ? `${pct}% del 1RM de ${deDonde} (${Math.round(rm1Test)} kg)`
            : `${deDonde} ${Math.round(rm1Test)} kg × ${tr.coef} (${tr.nota || 'transferencia'}) → ${pct}% para ${repsTarget} reps`;
          if (pisoHistoria) return base + `. El 1RM no sale del test (${Math.round(pisoHistoria.antes)} kg) sino de lo que ya levantó: ${pisoHistoria.serie?.reps} reps con ${pisoHistoria.serie?.peso} kg.`;
          if (e1rm && e1rm.factor !== 1) return base + `. Corregido desde ${Math.round(e1rm.crudo)} kg porque el test fue de ${e1rm.reps} reps (confianza ${e1rm.confianza.label}).`;
          return base;
        })(),
      };
    }
  }

  // ── 2) HISTORIAL PROPIO DEL CLIENTE EN ESE EJERCICIO ──────────────────────
  const hist = (historial || [])
    .filter(h => (exId && h.ejercicio_id === exId) || (!exId && h.ejercicio_nombre === nombreEjercicio))
    .filter(h => !isNaN(parseFloat(h.peso_real)) && parseFloat(h.peso_real) > 0)
    .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));

  // ── 2-bis) REENTRADA DESPUÉS DE UN PATRÓN BLOQUEADO ───────────────────────
  //
  // EL AGUJERO QUE CIERRA, encontrado el 30/10 leyendo este mismo bloque:
  // el historial de arriba no tiene NINGÚN límite de fecha. Ordena por
  // updated_at y agarra el primero. Y si ese día el cliente completó las reps,
  // progresa (peso*1.025 o +2,5 kg).
  //
  // Con el riel del 29/10 eso se volvió peligroso de verdad: un patrón
  // bloqueado 4 sesiones se libera SOLO —tg_liberar_patron— y la primera carga
  // que la app sugería al volver era la de antes del dolor, más 2,5 kg, tras
  // dos o tres semanas sin entrenar ese patrón. Un bloqueo que se levanta sin
  // regla de reentrada no protege: aplaza.
  //
  // DE DÓNDE SALE LA CARGA BASE
  // La última registrada ANTES de la liberación, no la última a secas. Durante
  // el bloqueo la api RECHAZA la carga de ese ejercicio, así que no hay filas
  // entre el bloqueo y la liberación: "la última ≤ liberado_el" es la carga
  // previa al dolor. Y durante la reentrada sí hay filas nuevas —las del 60%—
  // así que tomar la última a secas aplicaría el 60% sobre el 60%.
  //
  // POR QUÉ RAMPA Y NO PORCENTAJE PLANO
  // 60% fijo dos sesiones y al tercer día la progresión normal es un escalón
  // del 60 al 100 de un día para el otro. La rampa reparte: con pct 60 y 2
  // sesiones da 60% → 80% → normal. Sale de los mismos datos que ya devuelve
  // la vista gym_reentrada, sin columna nueva.
  const re = reentrada;
  if (re && hist.length) {
    const pct0 = parseFloat(re.pct);
    const req = parseInt(re.sesiones_req, 10);
    const hechas = parseInt(re.sesiones_hechas ?? 0, 10);
    const corte = re.liberado_el ? String(re.liberado_el).slice(0, 10) : null;
    // `fecha` es el día declarado; `updated_at` el respaldo para filas viejas
    // que se guardaron antes de que la consulta pidiera `fecha`. Sin respaldo
    // una fila sin fecha comparaba `'' <= '2026-10-30'` → verdadero, y dejaba
    // pasar justamente las cargas de la reentrada que hay que excluir.
    const diaDe = (h) => String(h.fecha || h.updated_at || '').slice(0, 10);
    const previas = corte ? hist.filter(h => diaDe(h) && diaDe(h) <= corte) : hist;
    // Sin carga previa al bloqueo no se inventa una reentrada: cae al historial
    // normal, que para un ejercicio sin historial previo ya es conservador.
    const base = previas.length ? parseFloat(previas[0].peso_real) : NaN;
    if (!isNaN(pct0) && req > 0 && hechas < req && !isNaN(base) && base > 0) {
      const modo = tr?.modo || 'total';
      const pctHoy = Math.min(100, pct0 + (100 - pct0) * (hechas / req));
      const peso = base * pctHoy / 100;
      return {
        fuente: 'reentrada', reentrada: true, modo, confianza: 'alta', unidad: unidad(modo),
        pesoSugerido: redondear(peso, modo), reps: repsTarget, repsTarget: `${repsTarget}`, fuenteReps,
        pesoRango: `${redondear(peso * 0.9, modo)}–${redondear(peso, modo)} ${unidad(modo)}`,
        pctReentrada: Math.round(pctHoy), pesoPrevio: base,
        sesionesRestantes: req - hechas, liberadoEl: corte, zona: re.zona || null,
        explicacion: `Reentrada tras bloqueo${re.zona ? ` de ${re.zona}` : ''}: ${Math.round(pctHoy)}% de la última carga previa (${base} kg). ` +
          `Quedan ${req - hechas} ${req - hechas === 1 ? 'sesión' : 'sesiones'} de reentrada antes de volver a la progresión normal.`,
        // Explícito porque es lo que distingue esta fuente: acá NO se progresa
        // aunque complete las reps. Completar las reps al 60% es lo esperado.
        cierreSet: 'No subir carga durante la reentrada aunque complete las reps: la rampa la sube sola.',
        nota: tr?.nota || '',
      };
    }
  }

  if (hist.length) {
    const ult = hist[0];
    const peso = parseFloat(ult.peso_real);
    const repsHechas = parseFloat(ult.reps_real);
    const cumplio = !isNaN(repsHechas) && repsHechas >= repsTarget;
    const modo = tr?.modo || 'total';
    // Si completó las reps, progresa. Con mancuernas el +2,5% no mueve el
    // número (14 kg → 14,35): el salto real es la mancuerna siguiente.
    const prox = !cumplio ? peso
      : modo === 'por_mano' ? peso + 1
      : Math.max(peso * 1.025, peso + 2.5);
    return {
      fuente: 'historial', modo, confianza: 'alta', unidad: unidad(modo),
      pesoSugerido: redondear(prox, modo), reps: repsTarget, repsTarget: `${repsTarget}`, fuenteReps,
      pesoRango: `${redondear(peso * 0.95, modo)}–${redondear(peso * 1.05, modo)} ${unidad(modo)}`,
      explicacion: cumplio
        ? `Última carga registrada: ${peso} kg × ${repsHechas} reps → sube porque completó las repeticiones`
        : `Última carga registrada: ${peso} kg${isNaN(repsHechas) ? '' : ` × ${repsHechas} reps`} → se mantiene hasta completarlas`,
      nota: tr?.nota || '',
    };
  }

  // ── 3) ESTIMACIÓN CONSERVADORA POR PESO CORPORAL ──────────────────────────
  if (tr && tr.testId) {
    const rm1Base = estimacionConservadora(tr.testId, pesoCorporal, sexo);
    if (rm1Base) {
      const rm1 = rm1Base * tr.coef;
      const pct = getPctFor1RM(repsTarget) || 70;
      return {
        fuente: 'estimacion', testId: tr.testId, testNombre: tr.testNombre,
        modo: tr.modo, confianza: 'baja', unidad: unidad(tr.modo), coef: tr.coef,
        pesoSugerido: redondear(rm1 * pct / 100, tr.modo), reps: repsTarget, repsTarget: `${repsTarget}`, fuenteReps, pct,
        pesoRango: `${redondear(rm1 * (pct - 8) / 100, tr.modo)}–${redondear(rm1 * pct / 100, tr.modo)} ${unidad(tr.modo)}`,
        explicacion: `Sin test de ${tr.testNombre}: estimación de ARRANQUE desde el peso corporal (${pesoCorporal} kg), deliberadamente baja. Ajustá en la primera serie.`,
        nota: tr.nota,
      };
    }
  }

  // ── 4) SIN BASE — no se inventa un número ─────────────────────────────────
  return {
    fuente: 'sin_base', pesoSugerido: null, modo: tr?.modo || null,
    motivo: tr?.testId
      ? `Sin test de ${tr.testNombre}, sin historial y sin peso corporal cargado. Hacé el test de ${tr.testNombre} o cargá el peso corporal del cliente.`
      : `Ejercicio sin patrón de carga tipificado. Cargá el peso a mano; desde la primera vez que el cliente lo registre, el sistema lo va a sugerir desde su historial.`,
  };
};

// `opts` se agregó el 16/12 y NO es cosmético: sin `historial` no llega el piso
// que da la propia historia del socio, y sin `pesoCorporal` no funciona la
// estimación conservadora para un socio sin test. El envoltorio los dejaba
// afuera, así que las dos ramas de sugerirPeso quedaban muertas cuando se lo
// llamaba desde acá. `repsPorDefecto` es para la sesión que devuelve la IA, que
// trae las repeticiones en el bloque y no en cada ejercicio.
export const sugerirPesosBloque = (exercises, exsDB, testsCliente, fasePlan, opts = {}) => {
  const { repsPorDefecto = null, ...resto } = opts || {};
  return exercises.map(be => {
    const ex = exsDB.find(e => e.id === be.exId);
    if (!ex) return { exId: be.exId, sugerencia: null };
    const reps = be.params?.reps ?? repsPorDefecto ?? null;
    const sugerencia = sugerirPeso(ex.nombre, testsCliente, fasePlan, reps, { ...resto, exId: be.exId });
    return { exId: be.exId, nombre: ex.nombre, sugerencia };
  }).filter(x => x.sugerencia && x.sugerencia.pesoSugerido);
};

// ─── PLAZOS DEL PLAN (cronograma de fases con fechas) ────────────────────
// Convierte la cadena de semanas de cada fase en una duración en semanas.
//   "1–4" / "5–9" → rango absoluto → (fin - inicio + 1) semanas
//   "4–6 sem" / "2 sem" → duración explícita → promedio / valor
//   "Lunes" / "2×/semana" / "Semanas 1, 4, 7…" → no temporal (null)
export const durSemanasFase = (semanasStr) => {
  if (!semanasStr) return null;
  const str = String(semanasStr).replace(/–|—/g, '-').trim();
  const tieneSem = /sem/i.test(str);
  const rango = str.match(/(\d+)\s*-\s*(\d+)/);
  if (rango) {
    const a = parseInt(rango[1]), b = parseInt(rango[2]);
    return tieneSem ? Math.round((a + b) / 2) : (b - a + 1);
  }
  const uno = str.match(/(\d+)/);
  if (uno && (tieneSem || /^\d+$/.test(str))) return parseInt(uno[1]);
  return null;
};

// Devuelve el cronograma completo del plan: total de semanas, fechas por fase
// y fecha de finalización estimada (si se pasa fecha de inicio ISO YYYY-MM-DD).
export const planTimeline = (periodizacion, fechaInicioISO) => {
  if (!periodizacion) return null;
  const fechaInicio = fechaInicioISO ? new Date(fechaInicioISO + 'T00:00:00') : null;
  const addDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const fmt = (d) => d.toLocaleDateString('es-UY', { day: '2-digit', month: 'short', year: 'numeric' });

  let cursor = 1;            // semana de inicio de la próxima fase
  let secuencial = true;     // ¿todas las fases tienen duración temporal?
  const fases = periodizacion.fases.map(f => {
    const dur = durSemanasFase(f.semanas);
    if (dur == null) {
      secuencial = false;
      return { nombre: f.nombre, semanasLabel: f.semanas, dur: null, objetivo: f.objetivo,
               reps: f.reps, intensidad: f.intensidad, rir: f.rir, volumen: f.volumen };
    }
    const semIni = cursor;
    const semFin = cursor + dur - 1;
    const fIni = fechaInicio ? fmt(addDias(fechaInicio, (semIni - 1) * 7)) : null;
    const fFin = fechaInicio ? fmt(addDias(fechaInicio, semFin * 7 - 1)) : null;
    cursor = semFin + 1;
    return { nombre: f.nombre, semanasLabel: f.semanas, dur, semIni, semFin, fIni, fFin,
             objetivo: f.objetivo, reps: f.reps, intensidad: f.intensidad, rir: f.rir, volumen: f.volumen };
  });
  const totalSemanas = secuencial ? (cursor - 1) : null;
  const fechaFin = (secuencial && fechaInicio) ? fmt(addDias(fechaInicio, totalSemanas * 7 - 1)) : null;
  return {
    nombre: periodizacion.nombre,
    autor: periodizacion.autor,
    duracionTexto: periodizacion.duracion,
    fases, secuencial, totalSemanas,
    fechaInicio: fechaInicio ? fmt(fechaInicio) : null,
    fechaFin,
  };
};

// ═══════════════════════════════════════════════════════════════════════
// TESTS DE POTENCIA Y SALTOS — SOLO PARA DEPORTISTAS
// Umbrales orientativos y generales, NO específicos por deporte/disciplina.
// Fuentes: Haugen et al. 2020 (CMJ élite por deporte), literatura NSCA de
// salto horizontal, y criterio de simetría LSI≥90% estándar en retorno
// deportivo (ACL RTS testing). El RSI usa banda de referencia aproximada
// de uso común en S&C; varía más según protocolo/equipo que el resto.
// ═══════════════════════════════════════════════════════════════════════
export const POTENCIA_NORMAS = {
  cmj:   { masculino:{debil:30,promedio:40,bueno:50}, femenino:{debil:20,promedio:28,bueno:36} },
  sj:    { masculino:{debil:25,promedio:34,bueno:43}, femenino:{debil:17,promedio:24,bueno:31} },
  broad: { masculino:{debil:190,promedio:220,bueno:250}, femenino:{debil:140,promedio:170,bueno:200} },
  rsi:   { general:{debil:1.5,promedio:2.0,bueno:2.5} },
};
const clasificarPotencia = (valor, u) => {
  if (valor >= u.bueno)    return { label: 'Élite',    color: '#7C3AED' };
  if (valor >= u.promedio) return { label: 'Bueno',    color: '#16A34A' };
  if (valor >= u.debil)    return { label: 'Promedio', color: '#D97706' };
  return { label: 'Bajo', color: '#CC0000' };
};
const sexoKey = (sexo) => sexo === 'femenino' ? 'femenino' : 'masculino';

export const nivelCMJ = (alturaCm, sexo) => (!alturaCm ? null : clasificarPotencia(alturaCm, POTENCIA_NORMAS.cmj[sexoKey(sexo)]));
export const nivelSJ = (alturaCm, sexo) => (!alturaCm ? null : clasificarPotencia(alturaCm, POTENCIA_NORMAS.sj[sexoKey(sexo)]));
export const nivelBroadJump = (distCm, sexo) => (!distCm ? null : clasificarPotencia(distCm, POTENCIA_NORMAS.broad[sexoKey(sexo)]));

// RSI = altura de salto (m) / tiempo de contacto (s)
export const calcularRSI = (alturaCm, contactoSeg) => {
  if (!alturaCm || !contactoSeg) return null;
  return Math.round((alturaCm / 100 / contactoSeg) * 100) / 100;
};
export const nivelRSI = (rsi) => (rsi == null ? null : clasificarPotencia(rsi, POTENCIA_NORMAS.rsi.general));

// LSI = Limb Symmetry Index — pierna menor / pierna mayor × 100
export const calcularLSI = (domCm, noDomCm) => {
  if (!domCm || !noDomCm) return null;
  const menor = Math.min(domCm, noDomCm), mayor = Math.max(domCm, noDomCm);
  return Math.round((menor / mayor) * 1000) / 10;
};
export const nivelLSI = (lsi) => {
  if (lsi == null) return null;
  if (lsi >= 90) return { label: 'Simétrico', color: '#16A34A' };
  if (lsi >= 85) return { label: 'Asimetría leve', color: '#D97706' };
  return { label: 'Asimetría significativa', color: '#CC0000' };
};

// ════════════════════════════════════════════════════════════════════════
// FIN DE PERIODIZACIÓN — clasificación y cálculo de fechas
// ────────────────────────────────────────────────────────────────────────
// cicloTipo:
//  'semanal' → las fases rotan DENTRO de una semana (por día) o en un
//              patrón que se genera todo de una vez (DUP, Conjugado,
//              Fitness General). Acá solo importa la fecha de FIN de toda
//              la periodización — no hay "fin de fase" intermedio que
//              requiera volver a generar nada.
//  'fases'   → las fases son bloques secuenciales de 1+ semanas (Lineal,
//              Bloques, ATR, HST, Trifásico, Pérdida de Grasa). Acá lo que
//              importa para el recordatorio es cuándo termina la FASE
//              ACTUAL del cliente, no recién el final de todo el ciclo.
export const CICLO_TIPO={
  lineal:'fases', dup:'semanal', bloque:'fases', atr:'fases', conjugado:'semanal',
  hst:'fases', triphasic:'fases', fitness_general:'semanal', perdida_grasa:'fases',
};

// Extrae semanas totales de un texto de duración tipo "12–16 semanas" o
// "8–16 semanas (cíclico)" → toma el número más alto del rango. Para
// duraciones sin número fijo (ej. "continuo / por temporada", Conjugado),
// devuelve null — esas requieren que el profesional ponga la fecha a mano.
export const parseDuracionSemanas=(duracion='')=>{
  const nums=(duracion.match(/\d+/g)||[]).map(Number);
  return nums.length?Math.max(...nums):null;
};

// Semanas por fase (para el tipo 'fases'), a partir del campo "semanas" de
// cada fase (ej: "1–4" → 4, "2–3 sem" → 3, "2 sem" → 2). Si no se puede
// parsear (ej. DUP con "Lunes"), devuelve null.
const semanasDeFase=(fase)=>{
  const txt=fase.semanas||'';
  const rango=txt.match(/(\d+)\s*[–-]\s*(\d+)/);
  if(rango)return parseInt(rango[2],10)-parseInt(rango[1],10)+1;
  const un=txt.match(/(\d+)/);
  return un?parseInt(un[1],10):null;
};

// Una fecha mal cargada en la ficha de UN cliente no puede tumbar la app.
// `new Date('262026-12-06T00:00:00')` es inválida y toISOString() tira
// RangeError: Invalid time value, que es exactamente lo que rompía la carga.
const sumarDias=(iso,dias)=>{
  if(!iso||!/^\d{4}-\d{2}-\d{2}$/.test(String(iso)))return null;
  const d=new Date(iso+'T00:00:00');
  if(isNaN(d.getTime()))return null;
  d.setDate(d.getDate()+dias);
  return isNaN(d.getTime())?null:d.toISOString().split('T')[0];
};

// Devuelve {tipo, fechaFin, faseActual, faseActualFin} usando la fecha de
// inicio real del cliente. Si la periodización no tiene fases parseables
// (ej. DUP) o duración fija, fechaFin puede ser null — en ese caso el
// profesional pone la fecha a mano en periodizacionFin.
export const calcularCronogramaPeriodizacion=(inicioISO,periodizacionId)=>{
  const per=PERIODIZACIONES[periodizacionId];
  if(!per||!inicioISO)return null;
  const tipo=CICLO_TIPO[periodizacionId]||'fases';
  const semanasTotal=parseDuracionSemanas(per.duracion);
  const fechaFinTotal=semanasTotal?sumarDias(inicioISO,semanasTotal*7):null;
  // Si la fecha de inicio no es válida no hay cronograma posible: se devuelve
  // null en vez de propagar el error.
  if(semanasTotal&&fechaFinTotal===null)return null;

  if(tipo==='semanal'){
    return{tipo,fechaFin:fechaFinTotal,faseActual:null,faseActualFin:null};
  }
  // tipo 'fases': primera fase cuyo fin acumulado es >= hoy
  let acumSemanas=0,faseActual=null,faseActualFin=null;
  for(const f of per.fases){
    const sem=semanasDeFase(f);
    if(sem==null){faseActual=null;faseActualFin=null;break;}
    acumSemanas+=sem;
    const finFaseISO=sumarDias(inicioISO,acumSemanas*7);
    if(!finFaseISO){faseActual=null;faseActualFin=null;break;}
    if(new Date(finFaseISO+'T23:59:59')>=new Date()){
      faseActual=f.nombre;faseActualFin=finFaseISO;
      break;
    }
  }
  return{tipo,fechaFin:fechaFinTotal,faseActual,faseActualFin};
};

// Alerta lista para mostrar en el dashboard: null si no hay periodización
// activa o no hay fecha de referencia calculable.
export const calcularAlertaPeriodizacion=(cliente)=>{
  if(!cliente.periodizacion||!cliente.periodizacionInicio)return null;
  const per=PERIODIZACIONES[cliente.periodizacion];
  if(!per)return null;
  const cron=calcularCronogramaPeriodizacion(cliente.periodizacionInicio,cliente.periodizacion);
  // Prioridad: fecha manual (periodizacionFin) si el profesional la puso/ajustó,
  // si no, la fase actual (tipo 'fases') o el fin total (tipo 'semanal').
  const fechaRef=cliente.periodizacionFin || (cron?.tipo==='fases'?cron.faseActualFin:cron?.fechaFin);
  if(!fechaRef)return null;
  const hoy=new Date();
  const fin=new Date(fechaRef+'T00:00:00');
  const diasRestantes=Math.round((fin-hoy)/(1000*60*60*24));
  const esFaseIntermedia=cron?.tipo==='fases' && cron.faseActualFin && !cliente.periodizacionFin;
  return{
    fechaRef, diasRestantes,
    vencida: diasRestantes<0,
    proxima: diasRestantes>=0 && diasRestantes<=14,
    mensaje: esFaseIntermedia
      ? `Fase "${cron.faseActual}" de ${per.nombre} ${diasRestantes<0?'venció':'termina'}`
      : `${per.nombre} ${diasRestantes<0?'venció':'termina'}`,
  };
};

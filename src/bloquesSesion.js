// ═══════════════════════════════════════════════════════════════════════════
// bloquesSesion.js — LA SESIÓN POR DENTRO
//
// Manu, 10/12: "La generación de sesiones de ejercicios vagos y sueltos.
// Necesito que haga una sesión detallada. Ejemplo: preparación del tejido:
// terapia manual, IASTM; movilidad activa/pasiva; isométricos; estiramientos
// asistidos; relajación del tejido. Sesiones detalladas y completas, con cada
// etapa de la misma, ejercicios y series/reps/tiempos."
//
// ─── "ETAPA" YA SIGNIFICA OTRA COSA. ESTO SON BLOQUES ─────────────────────
// En el código, `etapa` es un escalón de progresión DENTRO de una fase, a lo
// largo de semanas: etapa 1, 2, 3 de la fase de carga progresiva. Lo que pide
// Manu es otro eje: las partes de UNA sesión, de principio a fin, el mismo
// día. Si las dos cosas se llamaran igual, en dos meses nadie sabría si
// "etapa 2" es la segunda semana o la segunda media hora.
//   · etapa  = progresión a lo largo de las semanas (fisioRazonamiento.js)
//   · bloque = las partes de una sesión, en orden (este archivo)
//
// ─── LO QUE HABÍA ─────────────────────────────────────────────────────────
// `PROT_SESION`: 10 regiones × 3 fases × una lista de NOMBRES sueltos. Nada
// más. Sin tipo, sin orden, sin series ni repeticiones propias. La sesión de
// hombro en fase aguda era, literalmente:
//   "Péndulo de Codman", "Isométrico de hombro en posición neutra",
//   "Rotación externa isométrica 0° abd", "Control escapular en reposo",
//   "Crioterapia post-actividad"
// Cinco nombres en fila, todos con la misma dosis de la fase —3 series de
// 30-45 seg— incluida la crioterapia. No había terapia manual, ni IASTM, ni
// estiramientos asistidos, ni relajación del tejido: cuatro de los cinco
// bloques que Manu nombra NO EXISTÍAN en el sistema.
//
// ─── QUIÉN DECIDE QUÉ ─────────────────────────────────────────────────────
// El orden de los bloques y la dosis de cada uno son doctrina clínica, no una
// decisión por caso: son deterministas y no los escribe la IA. Lo que la IA
// elige es QUÉ técnica de cada bloque va para ESTE paciente. Es la misma
// regla de protocolos claros que ya rige los ejercicios.

import { ESTRATEGIA, exigirEstrategia } from "./fases.js";
import { etiquetar } from "./evidencia.js";

// ═══════════════════════════════════════════════════════════════════════════
// 1 · LOS BLOQUES, EN ORDEN
// ═══════════════════════════════════════════════════════════════════════════
// El orden no es decorativo: la preparación del tejido va antes de pedirle
// rango, el rango antes de pedirle fuerza, y la relajación al final porque
// después de ella no se vuelve a cargar. Invertir dos bloques cambia la
// sesión.
//
// `dosificaPor` dice en qué unidad se prescribe ese bloque. Es el arreglo de
// fondo del problema que trajo Manu: la dosis de la FASE —series × repes—
// se le aplicaba por igual a un isométrico y a una crioterapia.
export const BLOQUES = [
  {
    id: 'preparacion', n: 1, nombre: 'Preparación del tejido',
    objetivo: 'Bajar el tono y la sensibilidad para que el tejido tolere lo que viene.',
    dosificaPor: 'tiempo',
    minutos: { proteccion: [8, 12], carga_progresiva: [6, 10], retorno_funcion: [4, 6] },
    // En retorno a la función se reduce a propósito: si el paciente todavía
    // necesita diez minutos de manos para poder moverse, no está en retorno.
    nota: 'Terapia manual e IASTM. Es el bloque que más se achica a medida que el paciente avanza: si en retorno a la función sigue necesitando 10 minutos de preparación, la fase está mal asignada.',
  },
  {
    id: 'movilidad', n: 2, nombre: 'Movilidad activa y pasiva',
    objetivo: 'Recuperar y mantener el rango disponible, sin forzar el final del recorrido.',
    dosificaPor: 'series_reps',
    nota: 'Pasiva y asistida cuando el rango activo no alcanza; activa en cuanto alcance. La pasiva que se mantiene cuando el paciente ya puede sola es tiempo perdido.',
  },
  {
    id: 'activacion', n: 3, nombre: 'Isométricos y activación',
    // CORREGIDO EL 11/12/2026: decía "analgesia en protección". Esa promesa
    // venía del estudio de Rio 2015 (n=6), que NO se replicó. Holden 2020
    // (n=21) y la revisión de Clifford 2020 no encontraron superioridad sobre
    // el ejercicio dinámico. El isométrico sigue siendo útil —se tolera bien
    // cuando el tejido está irritable— pero eso es otra cosa que analgesia.
    objetivo: 'Reclutar sin mover: carga que suele tolerarse cuando el tejido está irritable.',
    dosificaPor: 'tiempo_bajo_tension',
    nota: 'En protección es el trabajo principal porque se tolera, no porque quite el dolor. Después pasa a ser la entrada en calor del bloque de carga.',
  },
  {
    id: 'carga', n: 4, nombre: 'Carga progresiva',
    objetivo: 'La adaptación del tejido: fuerza, excéntricos, pesado-lento, potencia.',
    dosificaPor: 'series_reps',
    // En protección este bloque NO va. No es que esté vacío: no corresponde.
    soloEn: ['carga_progresiva', 'retorno_funcion'],
    nota: 'En protección este bloque no corresponde, y la pantalla lo dice en lugar de mostrarlo vacío. Cargar un tejido en protección es cómo se recidiva.',
  },
  {
    id: 'estiramientos', n: 5, nombre: 'Estiramientos asistidos',
    objetivo: 'Ganar longitud con el terapeuta dando la asistencia y controlando el final.',
    dosificaPor: 'sostenes',
    nota: 'Asistidos, no autoestiramientos: el terapeuta controla dónde termina el recorrido. El autoestiramiento va al programa domiciliario.',
  },
  {
    id: 'relajacion', n: 6, nombre: 'Relajación del tejido',
    objetivo: 'Cerrar la sesión con el tejido por debajo de donde empezó.',
    dosificaPor: 'tiempo',
    minutos: { proteccion: [5, 8], carga_progresiva: [4, 6], retorno_funcion: [3, 5] },
    nota: 'Después de este bloque no se vuelve a cargar. Si el paciente se va con más dolor del que trajo, la dosis de la sesión estuvo alta: eso se anota al cerrarla.',
  },
];

export const BLOQUE = Object.fromEntries(BLOQUES.map(b => [b.id, b]));

// Qué bloques van en una estrategia. Un bloque que no corresponde no es un
// bloque vacío: la pantalla tiene que decir por qué no está.
export function bloquesDe(estrategia) {
  exigirEstrategia(estrategia);   // con una fase comercial, revienta acá
  return BLOQUES.filter(b => !b.soloEn || b.soloEn.includes(estrategia));
}

// ═══════════════════════════════════════════════════════════════════════════
// 2 · LA DOSIS DE CADA BLOQUE, POR ESTRATEGIA
// ═══════════════════════════════════════════════════════════════════════════
// Esto es lo que Manu pidió con "series/reps/tiempos", y es lo que no
// existía: la dosis era UNA sola para toda la sesión, la de la fase.
// Determinista: la misma estrategia y el mismo bloque dan siempre la misma
// dosis. No la escribe la IA ni se tipea a mano.
//
// ─── DE DÓNDE SALE CADA NÚMERO (corregido el 11/12/2026) ─────────────────
// Cuando escribí esta tabla el 10/12 no puse una sola fuente, y había números
// que la evidencia contradice. Ahora cada dosis lleva `evidencia`, que apunta
// a FUENTES en evidencia.js, o 'CC' cuando es criterio del centro sin
// respaldo publicado — que es una etiqueta honesta, no una falla.
//
// LO QUE SE CORRIGIÓ, Y POR QUÉ:
// · LA ISOMETRÍA YA NO PROMETE ANALGESIA. Decía "busca analgesia: si no baja
//   el dolor en la sesión, bajar la intensidad". El hallazgo original (Rio
//   2015) tenía n=6 y NO se replicó: Holden 2020 (n=21) encontró una
//   reducción pequeña e igual a la del ejercicio dinámico, y la revisión de
//   Clifford 2020 concluye que no es superior a la isotónica. Peor: en
//   epicondilalgia, hacerla por encima del umbral de dolor AUMENTÓ el dolor.
//   Ahora es carga tolerable, que es lo que la evidencia sostiene.
// · EL UMBRAL DE DOLOR SUBIÓ DE 3 A 5 SOBRE 10. Puse 3 por prudencia, y
//   resultó más restrictivo que la única regla que viene de un ensayo:
//   Silbernagel 2007 mostró que seguir cargando con dolor monitorizado no
//   empeora el resultado. La regla de "cero dolor" no tiene respaldo.
// · LA CARGA PESADA-LENTA PASA A SER LA PLANTILLA POR DEFECTO. Misma eficacia
//   que el excéntrico y un tercio del tiempo: 107 min por semana contra 308.
// · EL IASTM PERDIÓ LA PRECISIÓN INVENTADA. "4-6 pasadas a 30-45°" era un
//   número mío: no existe dosis estandarizada ni ensayos en tejido agudo.
//
// LO QUE SIGUE SIN RESPALDO Y AHORA LO DICE: la duración de cada fase. Los
// ensayos prueban programas TOTALES de 8 a 12 semanas, no cuánto dura cada
// fase. Por eso el pase se decide por CRITERIOS MEDIDOS y las semanas son
// orientación, no una puerta.
export const DOSIS_BLOQUE = {
  proteccion: {
    preparacion:    { formato: 'tiempo', detalle: '8 a 12 min', series: null, reps: null,
      intensidad: 'Presión baja a media, sin reproducir dolor', descanso: '—',
      evidencia: 'CC',
      nota: 'Si la técnica reproduce el dolor del paciente, la presión está alta. Los minutos son criterio del centro: las guías recomiendan la terapia manual combinada con ejercicio, pero no fijan una duración.' },
    movilidad:      { formato: 'series_reps', series: 2, reps: '10 a 15 repeticiones',
      intensidad: 'Pasiva o activa-asistida, hasta antes del tope de dolor', descanso: '45 s',
      evidencia: 'diercks_2004',
      nota: 'Sin llegar al final del recorrido: el tope lo marca el dolor, no el terapeuta. En capsulitis, trabajar DENTRO del umbral de dolor dio mejor resultado a 24 meses que estirar más allá.' },
    activacion:     { formato: 'tiempo_bajo_tension', series: 4, reps: '30 a 45 s sostenidos',
      intensidad: '40 a 70% de la contracción máxima, SIN pasar el umbral de dolor', descanso: '60 s',
      evidencia: 'holden_2020',
      nota: 'Es una forma de cargar el tejido que suele tolerarse bien cuando está irritable. NO esperes analgesia: el estudio que la hizo famosa tenía 6 pacientes y no se replicó; el isométrico baja el dolor poco, y lo mismo que el ejercicio dinámico. Y por encima del umbral de dolor puede AUMENTARLO. Si el paciente tolera mejor otra cosa, usá esa.' },
    carga:          null,
    estiramientos:  { formato: 'sostenes', series: 2, reps: '20 a 30 s por sostén',
      intensidad: 'Tensión percibida 3 a 4 sobre 10, sin dolor', descanso: '20 s',
      evidencia: 'diercks_2004',
      nota: 'Asistido y suave. El estiramiento agresivo en fase irritable tiene evidencia EN CONTRA. Los segundos exactos son criterio del centro.' },
    relajacion:     { formato: 'tiempo', detalle: '5 a 8 min', series: null, reps: null,
      intensidad: 'Respiración diafragmática y oscilaciones suaves', descanso: '—',
      evidencia: 'CC',
      nota: 'Medir el dolor al cerrar y volver a preguntarlo a las 24 h: lo que manda es que vuelva al nivel previo, no que la sesión termine sin dolor.' },
  },
  carga_progresiva: {
    preparacion:    { formato: 'tiempo', detalle: '6 a 10 min', series: null, reps: null,
      intensidad: 'Presión media, tolerable', descanso: '—',
      evidencia: 'koc_2023',
      nota: 'Se achica respecto de protección: acá la preparación habilita la carga, no la reemplaza. Las guías la recomiendan SIEMPRE combinada con ejercicio, nunca sola; los minutos son criterio del centro.' },
    movilidad:      { formato: 'series_reps', series: 2, reps: '12 a 15 repeticiones',
      intensidad: 'Activa en todo el rango disponible', descanso: '30 s',
      evidencia: 'CC',
      nota: 'Ya debería ser activa. Si todavía hace falta asistencia, es un dato para la reevaluación.' },
    activacion:     { formato: 'tiempo_bajo_tension', series: 3, reps: '20 a 30 s sostenidos',
      intensidad: '60 a 80% de la contracción máxima', descanso: '45 s',
      evidencia: 'CC',
      nota: 'Entrada del bloque de carga. No reemplaza a la carga: el bloque que produce la adaptación es el siguiente.' },
    carga:          { formato: 'series_reps', series: 3, reps: '12 a 15 RM, bajando a 10 RM hacia la semana 4',
      intensidad: 'Pesado-lento: 3 s subiendo y 3 s bajando. Esfuerzo 6 a 7 sobre 10',
      descanso: '90 s',
      evidencia: 'beyer_2015',
      nota: 'Es el bloque que produce la adaptación: si se saltea, la sesión fue un masaje. El pesado-lento iguala al excéntrico con un TERCIO del tiempo de entrenamiento (107 min por semana contra 308), así que es la plantilla por defecto; el excéntrico queda como alternativa.' },
    estiramientos:  { formato: 'sostenes', series: 3, reps: '30 s por sostén',
      intensidad: 'Contracción-relajación: 5 s de contracción submáxima y 25 s de elongación',
      descanso: '20 s',
      evidencia: 'CC',
      nota: 'El estiramiento asistido como modalidad propia no tiene ensayos específicos en estos cuadros: los números son criterio del centro. La revisión Cochrane sobre contracturas no encuentra un efecto importante del estiramiento sobre la movilidad articular.' },
    relajacion:     { formato: 'tiempo', detalle: '4 a 6 min', series: null, reps: null,
      intensidad: 'Descarga y respiración', descanso: '—',
      evidencia: 'silbernagel_2007',
      nota: 'Un pico de dolor durante el trabajo se tolera si a las 24 h volvió al nivel previo. Esa regla viene de un ensayo: seguir cargando con el dolor monitorizado no empeoró el resultado frente a suspender la actividad.' },
  },
  retorno_funcion: {
    preparacion:    { formato: 'tiempo', detalle: '4 a 6 min', series: null, reps: null,
      intensidad: 'Mínima: entrada en calor activa más que manos', descanso: '—',
      evidencia: 'CC',
      nota: 'Si en esta fase el paciente todavía necesita 10 minutos de terapia manual para poder moverse, la fase está mal asignada.' },
    movilidad:      { formato: 'series_reps', series: 1, reps: '10 repeticiones por patrón',
      intensidad: 'Activa, dinámica, en el patrón del gesto que va a hacer', descanso: '—',
      evidencia: 'CC',
      nota: 'Deja de ser un objetivo y pasa a ser preparación del gesto.' },
    activacion:     { formato: 'tiempo_bajo_tension', series: 2, reps: '15 a 20 s sostenidos',
      intensidad: '70 a 90% de la contracción máxima', descanso: '45 s',
      evidencia: 'CC',
      nota: 'Activación previa a la carga pesada, no trabajo en sí.' },
    carga:          { formato: 'series_reps', series: 4, reps: '8 RM, bajando a 6 RM hacia la semana 12',
      intensidad: 'Pesado-lento: 3 s subiendo y 3 s bajando. Esfuerzo 8 sobre 10',
      descanso: '2 a 3 min',
      evidencia: 'beyer_2015',
      nota: 'La progresión 15RM → 6RM en 12 semanas, 3 veces por semana, es la del ensayo. Si el objetivo es deportivo se agrega trabajo reactivo con descanso completo, y eso último es criterio del centro.' },
    estiramientos:  { formato: 'sostenes', series: 2, reps: '30 s por sostén',
      intensidad: 'Mantenimiento del rango logrado', descanso: '20 s',
      evidencia: 'CC',
      nota: 'Mantenimiento, no ganancia: el rango ya se ganó.' },
    relajacion:     { formato: 'tiempo', detalle: '3 a 5 min', series: null, reps: null,
      intensidad: 'Vuelta a la calma', descanso: '—',
      evidencia: 'CC',
      nota: 'Más corta: el paciente ya tolera y se va a entrenar solo entre sesiones.' },
  },
};

// La dosis de un bloque en una estrategia. Devuelve null cuando el bloque NO
// corresponde a esa fase, que es distinto de "no la encontré".
export function dosisDeBloque(estrategia, bloqueId) {
  exigirEstrategia(estrategia);
  const d = DOSIS_BLOQUE[estrategia];
  if (!d || !(bloqueId in d)) return { dosis: null, motivo: `No hay dosis definida para el bloque "${bloqueId}".` };
  const dosis = d[bloqueId];
  if (dosis === null) {
    return { dosis: null, noCorresponde: true,
      motivo: `El bloque "${BLOQUE[bloqueId]?.nombre || bloqueId}" no corresponde en ${ESTRATEGIA[estrategia] ? estrategia : estrategia}: ${BLOQUE[bloqueId]?.nota || ''}` };
  }
  return { dosis, noCorresponde: false, motivo: null };
}

// Cómo se escribe esa dosis en una línea, para la pantalla y el PDF.
export function dosisEnPalabras(dosis) {
  if (!dosis) return null;
  if (dosis.formato === 'tiempo') return `${dosis.detalle} · ${dosis.intensidad}`;
  const partes = [];
  if (dosis.series) partes.push(`${dosis.series} series`);
  if (dosis.reps) partes.push(dosis.reps);
  if (dosis.descanso && dosis.descanso !== '—') partes.push(`descanso ${dosis.descanso}`);
  return partes.join(' · ');
}

// ═══════════════════════════════════════════════════════════════════════════
// 3 · LAS TÉCNICAS DE LOS BLOQUES QUE NO EXISTÍAN
// ═══════════════════════════════════════════════════════════════════════════
// `PROT_SESION` sólo tenía ejercicios: movilidad, isométricos y carga. De los
// seis bloques, CUATRO no tenían una sola técnica cargada en el sistema —
// terapia manual, IASTM, estiramientos asistidos y relajación — y son los que
// Manu nombró primero. Esto es ese contenido.
//
// Cada técnica trae: cómo se aplica, sobre qué estructura, y en qué
// estrategias corresponde. Lo que NO trae es la dosis: ésa sale de
// DOSIS_BLOQUE por estrategia, para que no haya dos fuentes.
//
// Esto es para que Manu lo edite: es su criterio clínico, no el mío. Está en
// un solo lugar y con la estructura ya armada.
//
// SON 110: 36 de terapia manual, 10 de IASTM, 34 de estiramientos asistidos y
// 30 de relajación. (En el commit del 10/12 escribí 128, que era un número
// que no conté: lo corrijo acá, y el arnés cuenta el total de verdad.)
//
// DEUDA: viven en un archivo de CÓDIGO, así que Manu no las puede editar sin
// pedírmelo. Eso rompe su propia norma — "completamente editable" — y la rompí
// yo al escribirlas acá. Tienen que mudarse a la base con este archivo como
// semilla, y una pantalla para editarlas.
const TODAS = ['proteccion', 'carga_progresiva', 'retorno_funcion'];
const T = (nombre, como, estructura, en = TODAS, tipo = 'manual') =>
  ({ nombre, como, estructura, en, tipo });

export const TECNICAS = {
  cervical: {
    preparacion: [
      T('Movilización cervical en deslizamiento posteroanterior', 'Paciente en prono, pulgares sobre la apófisis espinosa. Oscilaciones grado II en protección, grado III cuando ya tolera.', 'Articulaciones cigapofisarias C2-C7'),
      T('Liberación de trapecio superior y angular del omóplato', 'Presión sostenida 60-90 s sobre el punto, con el cuello en ligera inclinación contralateral.', 'Trapecio superior, angular del omóplato'),
      T('Tracción cervical manual suave', 'Supino, manos en occipital y mentón. Tracción sostenida 20-30 s, repetida.', 'Discos y articulaciones cervicales', ['proteccion', 'carga_progresiva']),
      T('IASTM suboccipital y paravertebral cervical', 'Barrido con instrumento, con emoliente, en la dirección de la fibra. Evitar sobre apófisis. Dosis a tolerancia: NO existe una dosis estandarizada publicada (pasadas, presión ni minutos).', 'Fascia suboccipital, paravertebrales', ['carga_progresiva', 'retorno_funcion'], 'iastm'),
    ],
    estiramientos: [
      T('Estiramiento asistido de trapecio superior', 'Sentado, el terapeuta fija el hombro y lleva la cabeza a inclinación contralateral con rotación ipsilateral.', 'Trapecio superior', TODAS, 'estiramiento'),
      T('Contracción-relajación de escalenos', 'Supino. 5 s de contracción submáxima contra la mano del terapeuta, luego 25 s de elongación en la nueva amplitud.', 'Escalenos', ['carga_progresiva', 'retorno_funcion'], 'estiramiento'),
      T('Estiramiento asistido de suboccipitales', 'Supino, flexión cráneo-cervical pura mantenida por el terapeuta, sin flexionar el cuello entero.', 'Suboccipitales', TODAS, 'estiramiento'),
    ],
    relajacion: [
      T('Respiración diafragmática en supino', 'Rodillas flexionadas, una mano en abdomen. 6 respiraciones por minuto.', 'Diafragma, sistema autonómico', TODAS, 'relajacion'),
      T('Oscilaciones cervicales rítmicas de baja amplitud', 'Supino, cabeza sostenida por el terapeuta, oscilación rítmica suave 2-3 min.', 'Musculatura cervical', TODAS, 'relajacion'),
      T('Liberación posicional suboccipital', 'Dedos bajo el occipital, posición de máxima comodidad sostenida 90 s hasta que cede el tono.', 'Suboccipitales', TODAS, 'relajacion'),
    ],
  },
  hombro: {
    preparacion: [
      T('Movilización glenohumeral en deslizamiento posterior', 'Supino, brazo a 90° de flexión. Deslizamiento posterior de la cabeza humeral, grado II-III.', 'Cápsula posterior glenohumeral'),
      T('Movilización en deslizamiento caudal', 'Supino. Deslizamiento caudal de la cabeza humeral para ganar elevación.', 'Cápsula inferior'),
      T('Liberación de puntos en infraespinoso y redondo menor', 'Decúbito lateral o prono. Presión sostenida 60-90 s.', 'Infraespinoso, redondo menor'),
      T('Movilización escapulotorácica manual', 'Decúbito lateral, el terapeuta toma el borde escapular y moviliza en las cuatro direcciones.', 'Articulación escapulotorácica'),
      T('IASTM sobre el manguito y la fascia deltoidea', 'Barrido y abanico con instrumento siguiendo la dirección de la fibra. Evitar sobre la prominencia acromial. Dosis a tolerancia: no hay dosis estandarizada publicada.', 'Tendones del manguito, fascia deltoidea', ['carga_progresiva', 'retorno_funcion'], 'iastm'),
    ],
    estiramientos: [
      T('Estiramiento asistido de cápsula posterior (sleeper modificado)', 'Decúbito lateral sobre el lado afectado, 90° de flexión, el terapeuta lleva a rotación interna controlando la escápula.', 'Cápsula posterior', TODAS, 'estiramiento'),
      T('Contracción-relajación de rotadores internos', 'Supino, 90° de abducción. 5 s de rotación interna contra resistencia, luego 25 s de elongación en rotación externa.', 'Pectoral mayor, subescapular', ['carga_progresiva', 'retorno_funcion'], 'estiramiento'),
      T('Estiramiento asistido de pectoral mayor', 'Supino al borde de la camilla, brazo en abducción de 90°, el terapeuta controla el descenso.', 'Pectoral mayor', TODAS, 'estiramiento'),
    ],
    relajacion: [
      T('Péndulo de Codman asistido', 'Tronco inclinado, el terapeuta sostiene el peso del brazo y genera la oscilación. 2-3 min.', 'Cápsula glenohumeral', TODAS, 'relajacion'),
      T('Tracción glenohumeral sostenida de baja intensidad', 'Supino, tracción longitudinal grado I sostenida 2-3 min.', 'Cápsula glenohumeral', TODAS, 'relajacion'),
      T('Respiración diafragmática con descarga escapular', 'Supino, brazos apoyados. 6 respiraciones por minuto, soltando el cinturón escapular en cada espiración.', 'Diafragma, cinturón escapular', TODAS, 'relajacion'),
    ],
  },
  codo: {
    preparacion: [
      T('Movilización humerorradial en deslizamiento dorsal', 'Codo en extensión relativa. Deslizamiento dorsal de la cabeza radial, grado II-III.', 'Articulación humerorradial'),
      T('Liberación de epicondíleos', 'Antebrazo en pronación. Presión sostenida y transversa sobre la unión miotendinosa, 60-90 s. No sobre el epicóndilo mismo.', 'Extensores o flexores de muñeca en su unión miotendinosa'),
      T('Movilización con movimiento (MWM) para codo de tenista', 'Deslizamiento lateral del codo mantenido mientras el paciente hace la presa que le dolía.', 'Articulación del codo', ['carga_progresiva', 'retorno_funcion']),
      T('IASTM sobre tendón extensor común', 'Barrido con instrumento sobre el tendón y su unión muscular, nunca sobre el hueso. Dosis a tolerancia: no hay dosis estandarizada publicada.', 'Tendón extensor común', ['carga_progresiva', 'retorno_funcion'], 'iastm'),
    ],
    estiramientos: [
      T('Estiramiento asistido de extensores de muñeca', 'Codo extendido, pronación, el terapeuta lleva la muñeca a flexión con desviación cubital.', 'Extensores de muñeca', TODAS, 'estiramiento'),
      T('Estiramiento asistido de flexores de muñeca', 'Codo extendido, supinación, extensión de muñeca y dedos asistida.', 'Flexores de muñeca', TODAS, 'estiramiento'),
      T('Contracción-relajación de pronadores', 'Codo a 90°. 5 s de pronación resistida, luego 25 s de elongación en supinación.', 'Pronador redondo', ['carga_progresiva', 'retorno_funcion'], 'estiramiento'),
    ],
    relajacion: [
      T('Tracción longitudinal de codo sostenida', 'Tracción grado I sostenida 2 min, codo en posición de reposo.', 'Articulación del codo', TODAS, 'relajacion'),
      T('Oscilaciones de antebrazo en descarga', 'Antebrazo sostenido por el terapeuta, oscilación rítmica suave.', 'Musculatura del antebrazo', TODAS, 'relajacion'),
      T('Respiración diafragmática con el brazo apoyado', 'Supino o sentado, brazo en reposo sobre almohada. 6 respiraciones por minuto.', 'Diafragma', TODAS, 'relajacion'),
    ],
  },
  muneca: {
    preparacion: [
      T('Movilización radiocarpiana en deslizamiento dorsal y volar', 'Antebrazo fijo. Deslizamiento de la fila proximal del carpo, grado II-III.', 'Articulación radiocarpiana'),
      T('Movilización intercarpiana específica', 'Presión antero-posterior hueso por hueso para localizar y tratar el segmento restringido.', 'Articulaciones intercarpianas'),
      T('Liberación del túnel del carpo y retináculo flexor', 'Presión suave y deslizamiento longitudinal sobre el retináculo, 60 s. Suspender si aparece hormigueo distal.', 'Retináculo flexor'),
      T('IASTM sobre tendones flexores y extensores del carpo', 'Barrido suave. La zona es superficial: menos presión que en otras regiones. Dosis a tolerancia: no hay dosis estandarizada publicada.', 'Vainas tendinosas del carpo', ['carga_progresiva', 'retorno_funcion'], 'iastm'),
    ],
    estiramientos: [
      T('Estiramiento asistido de flexores de dedos y muñeca', 'Codo extendido, el terapeuta lleva muñeca y dedos a extensión conjunta.', 'Flexores superficial y profundo', TODAS, 'estiramiento'),
      T('Estiramiento asistido en desviación radial y cubital', 'Antebrazo fijo, desviación asistida en cada dirección.', 'Cubital y radial del carpo', TODAS, 'estiramiento'),
      T('Deslizamiento neural del mediano (no es un estiramiento)', 'Secuencia de deslizamiento, SIN llegar a la tensión. Si reproduce síntomas, se reduce el recorrido.', 'Nervio mediano', ['carga_progresiva', 'retorno_funcion'], 'estiramiento'),
    ],
    relajacion: [
      T('Tracción radiocarpiana sostenida', 'Tracción grado I, 2 min, en posición neutra.', 'Articulación radiocarpiana', TODAS, 'relajacion'),
      T('Baño de contraste o calor local', 'Según la fase: calor en subaguda y crónica, frío si hay signos inflamatorios activos.', 'Tejidos blandos del carpo', TODAS, 'relajacion'),
      T('Respiración diafragmática con la mano en reposo', 'Mano apoyada en posición neutra sobre almohada. 6 respiraciones por minuto.', 'Diafragma', TODAS, 'relajacion'),
    ],
  },
  esc: {
    preparacion: [
      T('Movilización escapulotorácica en las cuatro direcciones', 'Decúbito lateral, el terapeuta toma el borde medial y moviliza elevación, descenso, aducción y abducción.', 'Articulación escapulotorácica'),
      T('Liberación de serrato anterior', 'Decúbito lateral, acceso por la pared lateral del tórax. Presión sostenida 60 s.', 'Serrato anterior'),
      T('Liberación de romboides y trapecio medio', 'Prono. Presión sostenida y transversa sobre el vientre muscular, evitando el borde escapular.', 'Romboides, trapecio medio'),
      T('IASTM periescapular', 'Barrido en abanico alrededor del borde escapular, sin pasar sobre la espina de la escápula. Dosis a tolerancia: no hay dosis estandarizada publicada.', 'Fascia periescapular', ['carga_progresiva', 'retorno_funcion'], 'iastm'),
    ],
    estiramientos: [
      T('Estiramiento asistido de pectoral menor', 'Supino, el terapeuta aplica presión posterior sobre el acromion con el brazo en reposo.', 'Pectoral menor', TODAS, 'estiramiento'),
      T('Contracción-relajación de angular del omóplato', 'Sentado. 5 s de elevación escapular resistida, luego 25 s de elongación en descenso con inclinación contralateral.', 'Angular del omóplato', ['carga_progresiva', 'retorno_funcion'], 'estiramiento'),
      T('Estiramiento asistido de dorsal ancho', 'Supino, elevación del brazo asistida con la pelvis estabilizada para que el estiramiento no se escape a la lumbar.', 'Dorsal ancho', TODAS, 'estiramiento'),
    ],
    relajacion: [
      T('Descarga escapular en decúbito lateral', 'El terapeuta sostiene el peso del brazo y la escápula, 2-3 min sin movimiento.', 'Cinturón escapular', TODAS, 'relajacion'),
      T('Respiración costal dirigida', 'Manos del terapeuta en las costillas inferiores, guiando la expansión. 6 respiraciones por minuto.', 'Diafragma, intercostales', TODAS, 'relajacion'),
      T('Oscilaciones escapulares rítmicas', 'Decúbito lateral, oscilación suave de la escápula 2 min.', 'Articulación escapulotorácica', TODAS, 'relajacion'),
    ],
  },
  columna: {
    preparacion: [
      T('Movilización torácica en deslizamiento posteroanterior', 'Prono, apoyo hipotenar sobre apófisis espinosas. Oscilaciones grado II-III.', 'Articulaciones cigapofisarias torácicas'),
      T('Movilización costal', 'Prono, presión sobre el ángulo costal siguiendo la mecánica respiratoria.', 'Articulaciones costovertebrales'),
      T('Liberación de erectores torácicos', 'Prono. Deslizamiento longitudinal profundo a lo largo del canal paravertebral.', 'Erectores del raquis'),
      T('IASTM paravertebral torácico', 'Barrido longitudinal a cada lado del canal, sin pasar sobre apófisis. Dosis a tolerancia: no hay dosis estandarizada publicada.', 'Fascia toracolumbar', ['carga_progresiva', 'retorno_funcion'], 'iastm'),
    ],
    estiramientos: [
      T('Estiramiento asistido en extensión torácica sobre rodillo', 'El terapeuta controla el apoyo y la amplitud, con el paciente respirando en la posición.', 'Columna torácica, pectorales', TODAS, 'estiramiento'),
      T('Rotación torácica asistida en decúbito lateral', 'El terapeuta fija la pelvis y lleva el tronco a rotación hasta el primer tope.', 'Columna torácica', TODAS, 'estiramiento'),
      T('Contracción-relajación de la cadena posterior', '5 s de contracción isométrica en la posición de tope, luego 25 s de elongación.', 'Cadena posterior', ['carga_progresiva', 'retorno_funcion'], 'estiramiento'),
    ],
    relajacion: [
      T('Respiración diafragmática con apoyo manual', 'Supino, manos del terapeuta guiando la expansión basal. 6 respiraciones por minuto.', 'Diafragma', TODAS, 'relajacion'),
      T('Oscilaciones rítmicas en descarga', 'Decúbito lateral, oscilación rítmica del tronco 2-3 min.', 'Musculatura paravertebral', TODAS, 'relajacion'),
      T('Posición de descanso en descarga', 'Supino con rodillas flexionadas sobre almohadón, 3-5 min.', 'Columna en descarga', TODAS, 'relajacion'),
    ],
  },
  lumbar: {
    preparacion: [
      T('Movilización lumbar en deslizamiento posteroanterior', 'Prono, apoyo hipotenar sobre apófisis espinosa. Grado II en protección, III después.', 'Articulaciones cigapofisarias lumbares'),
      T('Liberación de cuadrado lumbar', 'Decúbito lateral, acceso entre la última costilla y la cresta ilíaca. Presión sostenida 60-90 s.', 'Cuadrado lumbar'),
      T('Liberación de psoas por vía anterior', 'Supino, rodillas flexionadas, acceso medial a la espina ilíaca. Presión suave y progresiva, 60 s. Suspender ante pulsación o dolor irradiado.', 'Psoas ilíaco', ['carga_progresiva', 'retorno_funcion']),
      T('Movilización sacroilíaca', 'Prono o decúbito lateral, presión sobre la base del sacro buscando el segmento restringido.', 'Articulación sacroilíaca'),
      T('IASTM sobre fascia toracolumbar', 'Barrido en abanico sobre la fascia, evitando las crestas óseas. Dosis a tolerancia: no hay dosis estandarizada publicada.', 'Fascia toracolumbar', ['carga_progresiva', 'retorno_funcion'], 'iastm'),
    ],
    estiramientos: [
      T('Estiramiento asistido de isquiotibiales', 'Supino, el terapeuta eleva la pierna con la rodilla extendida y la pelvis estabilizada, hasta tensión 3-4/10.', 'Isquiotibiales', TODAS, 'estiramiento'),
      T('Estiramiento asistido de piriforme', 'Supino, cadera y rodilla a 90°, aducción con rotación interna asistida.', 'Piriforme', TODAS, 'estiramiento'),
      T('Contracción-relajación de psoas', 'Posición de Thomas. 5 s de flexión de cadera resistida, luego 25 s de elongación en extensión.', 'Psoas ilíaco', ['carga_progresiva', 'retorno_funcion'], 'estiramiento'),
      T('Deslizamiento neural del ciático (no es un estiramiento)', 'Secuencia de deslizamiento sin llegar a tensión. Si aumenta la irradiación distal, se reduce el recorrido y se anota.', 'Nervio ciático', ['carga_progresiva', 'retorno_funcion'], 'estiramiento'),
    ],
    relajacion: [
      T('Respiración diafragmática en descarga', 'Supino con rodillas sobre almohadón. 6 respiraciones por minuto, 3-5 min.', 'Diafragma, suelo pélvico', TODAS, 'relajacion'),
      T('Oscilaciones pélvicas rítmicas de baja amplitud', 'Supino, el terapeuta genera la oscilación desde las rodillas, 2-3 min.', 'Articulaciones lumbares y sacroilíacas', TODAS, 'relajacion'),
      T('Descarga en posición fetal lateral', 'Decúbito lateral con apoyo entre las rodillas, 3-5 min.', 'Columna lumbar en descarga', TODAS, 'relajacion'),
    ],
  },
  cadera: {
    preparacion: [
      T('Tracción coxofemoral en eje largo', 'Supino, tracción longitudinal del miembro, grado II-III, sostenida y oscilatoria.', 'Articulación coxofemoral'),
      T('Movilización en deslizamiento posterior de cadera', 'Supino, cadera a 90° de flexión, deslizamiento posterior del fémur para ganar flexión.', 'Cápsula posterior de cadera'),
      T('Liberación de glúteo medio y tensor de la fascia lata', 'Decúbito lateral. Presión sostenida 60-90 s sobre el punto reproductor.', 'Glúteo medio, tensor de la fascia lata'),
      T('Liberación de piriforme', 'Prono o decúbito lateral, cadera en ligera rotación. Presión sostenida 60-90 s. Suspender si irradia.', 'Piriforme'),
      T('IASTM sobre banda iliotibial proximal y glútea', 'Barrido longitudinal. No insistir sobre el trocánter. Dosis a tolerancia: no hay dosis estandarizada publicada.', 'Banda iliotibial, fascia glútea', ['carga_progresiva', 'retorno_funcion'], 'iastm'),
    ],
    estiramientos: [
      T('Estiramiento asistido de psoas en posición de Thomas', 'Borde de la camilla, el terapeuta controla el descenso del muslo y evita la compensación lumbar.', 'Psoas ilíaco', TODAS, 'estiramiento'),
      T('Estiramiento asistido de aductores', 'Supino, abducción asistida con la pelvis estabilizada.', 'Aductores', TODAS, 'estiramiento'),
      T('Contracción-relajación de isquiotibiales', 'Supino. 5 s de extensión de cadera resistida, luego 25 s de elongación.', 'Isquiotibiales', ['carga_progresiva', 'retorno_funcion'], 'estiramiento'),
      T('Estiramiento asistido de rotadores de cadera', 'Supino, cadera y rodilla a 90°, rotación interna y externa asistidas por separado.', 'Rotadores de cadera', TODAS, 'estiramiento'),
    ],
    relajacion: [
      T('Tracción coxofemoral sostenida de baja intensidad', 'Grado I, 2-3 min, en posición de reposo articular.', 'Articulación coxofemoral', TODAS, 'relajacion'),
      T('Oscilaciones rítmicas del miembro inferior en descarga', 'Supino, el terapeuta sostiene el peso del miembro y oscila 2-3 min.', 'Musculatura de la cadera', TODAS, 'relajacion'),
      T('Respiración diafragmática con descarga de cadera', 'Supino, cadera apoyada en posición neutra. 6 respiraciones por minuto.', 'Diafragma', TODAS, 'relajacion'),
    ],
  },
  rodilla: {
    preparacion: [
      T('Movilización rotuliana en las cuatro direcciones', 'Supino, rodilla en extensión relajada. Deslizamiento medial, lateral, superior e inferior, grado II-III.', 'Articulación femororrotuliana'),
      T('Movilización tibiofemoral en deslizamiento posterior', 'Supino, rodilla a 90°. Deslizamiento posterior de la tibia para ganar flexión.', 'Articulación tibiofemoral'),
      T('Liberación de cuádriceps y retináculo lateral', 'Supino. Deslizamiento longitudinal y presión sostenida sobre el retináculo lateral, 60 s.', 'Cuádriceps, retináculo lateral'),
      T('Liberación de la pata de ganso', 'Presión sostenida sobre la inserción medial, 60 s, sin insistir sobre el periostio.', 'Inserción de sartorio, recto interno y semitendinoso'),
      T('IASTM sobre tendón rotuliano y banda iliotibial distal', 'Barrido siguiendo la fibra. Evitar la cara anterior de la rótula. Dosis a tolerancia: no hay dosis estandarizada publicada.', 'Tendón rotuliano, banda iliotibial distal', ['carga_progresiva', 'retorno_funcion'], 'iastm'),
    ],
    estiramientos: [
      T('Estiramiento asistido de cuádriceps', 'Prono, el terapeuta lleva el talón al glúteo con la pelvis estabilizada para que no compense en lumbar.', 'Cuádriceps', TODAS, 'estiramiento'),
      T('Estiramiento asistido de isquiotibiales', 'Supino, elevación de la pierna recta con la pelvis fija, hasta tensión 3-4/10.', 'Isquiotibiales', TODAS, 'estiramiento'),
      T('Contracción-relajación de gemelos', 'Supino, rodilla extendida. 5 s de flexión plantar resistida, luego 25 s de elongación en dorsiflexión.', 'Gastrocnemios', ['carga_progresiva', 'retorno_funcion'], 'estiramiento'),
      T('Estiramiento asistido de banda iliotibial', 'Decúbito lateral, aducción de la cadera con la rodilla extendida, controlada por el terapeuta.', 'Banda iliotibial', ['carga_progresiva', 'retorno_funcion'], 'estiramiento'),
    ],
    relajacion: [
      T('Tracción tibiofemoral sostenida', 'Grado I, 2 min, rodilla en posición de reposo (unos 25° de flexión).', 'Articulación tibiofemoral', TODAS, 'relajacion'),
      T('Oscilaciones rotulianas suaves', 'Rodilla relajada, movilización rotuliana rítmica de baja amplitud 2 min.', 'Articulación femororrotuliana', TODAS, 'relajacion'),
      T('Elevación y descarga con respiración', 'Supino, pierna elevada sobre almohadón, 6 respiraciones por minuto. Si hay derrame, es el cierre de elección.', 'Drenaje y descarga', TODAS, 'relajacion'),
    ],
  },
  tobillo: {
    preparacion: [
      T('Movilización talocrural en deslizamiento posterior del astrágalo', 'Supino, pie en neutro. Deslizamiento posterior del astrágalo para ganar dorsiflexión.', 'Articulación talocrural'),
      T('Movilización subastragalina', 'Decúbito, toma del calcáneo. Deslizamiento medial y lateral para ganar inversión y eversión.', 'Articulación subastragalina'),
      T('Liberación de fascia plantar', 'Presión sostenida y deslizamiento longitudinal desde el calcáneo hacia los metatarsianos, 60-90 s.', 'Fascia plantar'),
      T('Liberación de tríceps sural', 'Prono, rodilla extendida. Deslizamiento longitudinal profundo sobre gemelos y sóleo.', 'Gastrocnemios, sóleo'),
      T('Movilización con movimiento para dorsiflexión', 'Deslizamiento posterior del astrágalo mantenido mientras el paciente hace la sentadilla con el pie fijo.', 'Articulación talocrural', ['carga_progresiva', 'retorno_funcion']),
      T('IASTM sobre tendón de Aquiles y peroneos', 'Barrido siguiendo la fibra, nunca sobre la inserción calcánea misma. Dosis a tolerancia: no hay dosis estandarizada publicada.', 'Tendón de Aquiles, peroneos', ['carga_progresiva', 'retorno_funcion'], 'iastm'),
    ],
    estiramientos: [
      T('Estiramiento asistido de gemelos', 'Supino o en pie, rodilla extendida, dorsiflexión asistida con el talón alineado.', 'Gastrocnemios', TODAS, 'estiramiento'),
      T('Estiramiento asistido de sóleo', 'Rodilla flexionada a 30°, dorsiflexión asistida: así se aísla del gemelo.', 'Sóleo', TODAS, 'estiramiento'),
      T('Contracción-relajación de peroneos', '5 s de eversión resistida, luego 25 s de elongación en inversión.', 'Peroneos', ['carga_progresiva', 'retorno_funcion'], 'estiramiento'),
      T('Estiramiento asistido de fascia plantar', 'Extensión de los dedos mantenida con dorsiflexión, 30 s por sostén.', 'Fascia plantar', TODAS, 'estiramiento'),
    ],
    relajacion: [
      T('Tracción talocrural sostenida', 'Grado I, 2 min, pie en posición de reposo.', 'Articulación talocrural', TODAS, 'relajacion'),
      T('Elevación con bombeo de tobillo', 'Supino, pierna elevada, flexo-extensión suave de tobillo 2-3 min. De elección si hay edema.', 'Retorno venoso y linfático', TODAS, 'relajacion'),
      T('Respiración diafragmática con el pie en descarga', 'Supino, pie apoyado en neutro. 6 respiraciones por minuto.', 'Diafragma', TODAS, 'relajacion'),
    ],
  },
};

// ═══════════════════════════════════════════════════════════════════════════
// EL CATÁLOGO QUE MANDA
// ═══════════════════════════════════════════════════════════════════════════
// `TECNICAS`, arriba, es la SEMILLA: el catálogo escrito en código. Desde el
// 11/12 Manu puede editar las técnicas desde la app, y lo editado vive en la
// base. La app carga la base al arrancar y la deja acá con `usarCatalogo`.
//
// Por qué un relevo en memoria y no una consulta por todos lados: este archivo
// es puro —se prueba sin navegador y sin base— y lo usan el armador de la
// sesión, el pedido a la IA y la hoja impresa. Si cada uno consultara la base
// por su cuenta, tendríamos tres versiones del catálogo y un día no
// coincidirían. Hay una sola fuente, y se cambia en un solo lugar.
//
// Si la base está vacía, no se puede leer, o la tabla todavía no existe, se
// sigue con la semilla: nada se rompe mientras tanto.
let _catalogo = null;        // lo que vino de la base, si vino algo
let _origenCatalogo = 'codigo';

export function usarCatalogo(porRegion) {
  if (!porRegion || !Object.keys(porRegion).length) {
    _catalogo = null; _origenCatalogo = 'codigo';
    return { origen: 'codigo', tecnicas: contarTecnicas(TECNICAS) };
  }
  _catalogo = porRegion; _origenCatalogo = 'base';
  return { origen: 'base', tecnicas: contarTecnicas(porRegion) };
}

export function catalogoVigente() { return _catalogo || TECNICAS; }
export function origenDelCatalogo() { return _origenCatalogo; }
export function contarTecnicas(cat = catalogoVigente()) {
  return Object.values(cat).reduce((n, bl) =>
    n + Object.values(bl).reduce((m, arr) => m + (arr || []).length, 0), 0);
}

// Cada técnica de la base trae su propio id, estable aunque Manu reordene o
// borre. Las de la semilla no: el suyo sale de la posición, que es estable
// mientras el archivo no se reordene, y se reordena a mano y a conciencia.
function idDe(region, bloqueId, t, i) {
  return t?.id || idTecnica(region, bloqueId, i);
}

// EL ID DE UNA TÉCNICA. Una sola función lo produce, y la usan tanto el
// armador de la sesión como el texto que se le manda a la IA: si cada uno
// armara el id a su manera, la IA elegiría técnicas que la pantalla no
// encuentra. Ya pasó con las fases.
export function idTecnica(region, bloqueId, i) {
  return `tec_${region}_${bloqueId}_${i}`;
}

// El catálogo de técnicas de una región, con sus ids, listo para ponerlo en
// el pedido a la IA. Sin esto la IA no puede elegir terapia manual: no sabe
// qué hay.
export function catalogoParaPrompt(region) {
  const porRegion = catalogoVigente()[region];
  if (!porRegion) return null;
  const salida = {};
  for (const bloqueId of ['preparacion', 'estiramientos', 'relajacion']) {
    salida[bloqueId] = (porRegion[bloqueId] || []).map((t, i) => ({
      id: idDe(region, bloqueId, t, i),
      nombre: t.nombre, tipo: t.tipo, estructura: t.estructura,
      fases: t.en,
    }));
  }
  return salida;
}

// Una técnica por su id, para resolver lo que la IA eligió.
export function tecnicaPorId(id) {
  if (!id) return null;
  const cat = catalogoVigente();
  // Primero por el id propio, que es el de las técnicas de la base. Una
  // técnica editada o agregada por Manu sólo se encuentra así.
  for (const [region, bloques] of Object.entries(cat)) {
    for (const bloqueId of ['preparacion', 'estiramientos', 'relajacion']) {
      const arr = bloques[bloqueId] || [];
      const i = arr.findIndex((t, j) => idDe(region, bloqueId, t, j) === id);
      if (i >= 0) return { ...arr[i], id, region, bloque: bloqueId };
    }
  }
  return null;
}

// Las técnicas de un bloque para una región y una estrategia. Devuelve
// también por qué no hay, cuando no hay: una lista vacía sin explicación es
// lo que hacía que el fisio no supiera si faltaba el dato o el sistema.
export function tecnicasDe(region, bloqueId, estrategia) {
  exigirEstrategia(estrategia);
  const porRegion = catalogoVigente()[region];
  if (!porRegion) {
    return { tecnicas: [], motivo: `Todavía no hay técnicas cargadas para la región "${region}". Se cargan en bloquesSesion.js, una sola vez, y quedan para todos los pacientes.` };
  }
  const delBloque = porRegion[bloqueId];
  if (!delBloque) {
    // Los bloques de ejercicio —movilidad, activación y carga— salen del
    // catálogo de ejercicios de siempre, no de acá.
    return { tecnicas: [], desdeEjercicios: ['movilidad', 'activacion', 'carga'].includes(bloqueId),
      motivo: ['movilidad', 'activacion', 'carga'].includes(bloqueId)
        ? 'Este bloque se llena con el catálogo de ejercicios, no con técnicas manuales.'
        : `No hay técnicas de "${bloqueId}" para ${region}.` };
  }
  const aplican = delBloque.filter(t => t.en.includes(estrategia));
  return {
    tecnicas: aplican,
    motivo: aplican.length ? null
      : `Las técnicas de este bloque para ${region} no corresponden en esta fase.`,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// 4 · A QUÉ BLOQUE VA CADA EJERCICIO DEL CATÁLOGO VIEJO
// ═══════════════════════════════════════════════════════════════════════════
// `PROT_SESION` son ~130 nombres sueltos sin tipo. Clasificarlos a mano uno
// por uno sería trabajo perdido: se hace por palabra, que es auditable y se
// corrige en un solo lugar. El orden de las reglas importa — "estiramiento
// excéntrico" es carga, no estiramiento — así que se mira de lo más
// específico a lo más general.
const REGLAS_BLOQUE = [
  // Carga primero: un excéntrico nombra un músculo y podría confundirse.
  // Carga primero: un excéntrico nombra un músculo y podría confundirse con
  // un estiramiento. Y todo lo que se hace CON BANDA o CON PESO es carga,
  // aunque el nombre del ejercicio suene a movilidad.
  [/excéntric|exc[eé]ntric|peso muerto|sentadilla|press |remo |curl |hip thrust|búlgara|bulgara|salto|pliometr|reactiv|polea|mancuerna|barra|push-?up|plancha|fortalecimiento|fuerza|funcional|deporte-?específic|con banda|elevaciones de tal[oó]n|escal[oó]n/i, 'carga'],
  // Isométricos y activación. Toda retracción —cervical, escapular,
  // abdominal— es activación: se recluta sin recorrer rango.
  [/isom[eé]tric|activaci[oó]n|retracci[oó]n|control escapular|control postural|estabilizaci[oó]n|chin tuck|dnf|deep neck|puente de gl[uú]teo|bird-?dog|dead bug|tke|clamshell/i, 'activacion'],
  // Movilidad. "Flexión-extensión" se escribe de las dos maneras en el
  // catálogo, y "propioceptivo" convive con "propiocepción".
  [/movilizaci[oó]n activa|movilidad|moviliza|rotaci[oó]n .*activa|flexo-?extensi[oó]n|flexi[oó]n-extensi[oó]n|pronosupinaci[oó]n|inclinaci[oó]n lateral activa|p[eé]ndulo|cat-?camel|alfabeto|desviaci[oó]n radial|elevaci[oó]n pierna extendida|propiocep|y\/t\/w|scaption|serrat/i, 'movilidad'],
  // Estiramientos.
  [/estiramiento|elongaci[oó]n/i, 'estiramientos'],
  // Preparación y relajación: lo pasivo y lo que baja el tono.
  [/crioterapia|rice|hielo|compresi[oó]n|reposo|inmovilizaci[oó]n|ortesis|decúbito|decubito|almohada|respiraci[oó]n|educaci[oó]n postural/i, 'relajacion'],
];

export function bloqueDeEjercicio(nombre) {
  const n = String(nombre || '');
  for (const [re, bloque] of REGLAS_BLOQUE) if (re.test(n)) return bloque;
  // Sin regla que lo reconozca va a carga, que es el bloque del trabajo
  // principal, y queda MARCADO para que se vea que nadie lo clasificó.
  return 'carga';
}

export function clasificarEjercicios(ejercicios = []) {
  const porBloque = {}; const sinClasificar = [];
  for (const e of ejercicios) {
    const nombre = typeof e === 'string' ? e : e.nombre;
    const reconocido = REGLAS_BLOQUE.some(([re]) => re.test(String(nombre || '')));
    const b = bloqueDeEjercicio(nombre);
    (porBloque[b] = porBloque[b] || []).push(
      typeof e === 'string' ? { nombre: e, bloque: b, clasificado: reconocido } : { ...e, bloque: b, clasificado: reconocido });
    if (!reconocido) sinClasificar.push(nombre);
  }
  return { porBloque, sinClasificar };
}

// ═══════════════════════════════════════════════════════════════════════════
// 5 · ARMAR LA SESIÓN DETALLADA
// ═══════════════════════════════════════════════════════════════════════════
// Esto es lo que Manu pidió: la sesión con cada bloque, sus técnicas o
// ejercicios, y la dosis de ESE bloque. Pura: entra el caso, sale la sesión.
// No toca pantalla ni base, así que se prueba sin navegador.
//
// Un bloque puede salir de tres lugares distintos, y la diferencia importa:
//   · técnicas de este archivo (preparación, estiramientos, relajación)
//   · el catálogo de ejercicios del plan (movilidad, activación, carga)
//   · nada, porque el bloque no corresponde a esa fase (carga en protección)
// Los tres se informan distinto. Un bloque vacío sin explicación fue la mitad
// del problema de esta semana.
export function armarSesionDetallada({
  region, estrategia, ejercicios = [], maxPorBloque = 4,
  // Lo que la IA eligió para ESTE caso: una lista de { bloque, id, por_que }.
  // Cuando viene, manda sobre el catálogo por defecto — que es el sentido de
  // que la IA piense la sesión bloque por bloque en lugar de tirar una lista
  // plana. Cuando no viene, la sesión sale igual con el catálogo.
  tecnicasElegidas = null,
}) {
  exigirEstrategia(estrategia);
  const { porBloque, sinClasificar } = clasificarEjercicios(ejercicios);
  const avisos = [];
  if (sinClasificar.length) {
    avisos.push(`${sinClasificar.length} ejercicio(s) sin clasificar fueron al bloque de carga: ${sinClasificar.slice(0, 3).join(', ')}${sinClasificar.length > 3 ? '…' : ''}. Revisar las reglas de bloquesSesion.js.`);
  }

  const bloques = bloquesDe(estrategia).map(b => {
    const { dosis, noCorresponde, motivo: motivoDosis } = dosisDeBloque(estrategia, b.id);
    const t = tecnicasDe(region, b.id, estrategia);

    // De dónde sale el contenido de este bloque.
    // Cada item necesita un id estable: es con lo que se marca que se hizo y
    // lo que se guarda en la sesión. Las técnicas no venían con uno, así que
    // se deriva de la región, el bloque y su posición — estable mientras no
    // se reordene el catálogo, que es un archivo que se edita a mano y a
    // conciencia.
    // Lo que la IA eligió para este bloque, si eligió algo.
    const elegidas = (tecnicasElegidas || [])
      .filter(x => x.bloque === b.id)
      .map(x => ({ ...tecnicaPorId(x.id), porQue: x.por_que || x.porQue || '' }))
      .filter(x => x.nombre);

    const items = elegidas.length && !t.desdeEjercicios
      ? elegidas.slice(0, maxPorBloque).map(x => ({
          id: x.id, nombre: x.nombre, origen: x.tipo,
          como: x.como, estructura: x.estructura, porQue: x.porQue, elegidaPorIA: true }))
      : t.desdeEjercicios
      ? (porBloque[b.id] || []).slice(0, maxPorBloque).map((e, i) => ({
          id: e.id || `ej_${region}_${b.id}_${i}`,
          nombre: e.nombre, origen: 'ejercicio',
          detalle: e.param || '', clasificado: e.clasificado }))
      : t.tecnicas.slice(0, maxPorBloque).map((x) => ({
          // El id sale de la POSICIÓN EN EL CATÁLOGO, no del orden filtrado:
          // si saliera del filtrado, la misma técnica tendría un id distinto
          // en protección que en carga progresiva y lo que la IA eligió no se
          // encontraría. Una técnica de la base trae el suyo propio.
          id: idDe(region, b.id, x, (catalogoVigente()[region]?.[b.id] || []).indexOf(x)),
          nombre: x.nombre, origen: x.tipo, como: x.como, estructura: x.estructura }));

    return {
      ...b, dosis, noCorresponde: !!noCorresponde,
      dosisEnPalabras: dosisEnPalabras(dosis),
      // DE DÓNDE SALE LA DOSIS DE ESTE BLOQUE (11/12/2026). Viaja con la
      // sesión para que la pantalla y el papel puedan mostrarlo: un número
      // que no dice de dónde viene se obedece; uno que lo dice se discute.
      evidencia: dosis ? etiquetar(dosis.evidencia) : null,
      items,
      // El por qué, cuando el bloque viene sin nada. Tiene que decirle al
      // fisio qué hacer, no de dónde sale el contenido por dentro: en la hoja
      // impresa se leía "este bloque se llena con el catálogo de ejercicios",
      // que es una explicación para mí, no para quien está en la sala.
      vacioPorque: items.length ? null
        : noCorresponde ? motivoDosis
        : t.desdeEjercicios
          ? `El plan no prescribió ejercicios de ${b.nombre.toLowerCase()} para esta fase. Se agregan desde el plan, en la fase correspondiente.`
          : (t.motivo || `No hay técnicas cargadas de ${b.nombre.toLowerCase()} para ${region}.`),
    };
  });

  // Minutos estimados, para que el fisio sepa si la sesión entra en el turno.
  // Los bloques de tiempo traen su rango; los de ejercicio se estiman por
  // series y descanso. Es una estimación y se dice que lo es.
  const minutos = bloques.reduce((acc, b) => {
    if (b.noCorresponde || !b.items.length) return acc;
    if (b.dosis?.formato === 'tiempo' && b.minutos?.[estrategia]) {
      const [a, z] = b.minutos[estrategia];
      return { min: acc.min + a, max: acc.max + z };
    }
    const series = b.dosis?.series || 2;
    const porEj = series * (b.dosis?.formato === 'tiempo_bajo_tension' ? 1.5 : 1.2);
    return { min: acc.min + Math.round(b.items.length * porEj * 0.8),
             max: acc.max + Math.round(b.items.length * porEj * 1.3) };
  }, { min: 0, max: 0 });

  const conContenido = bloques.filter(b => b.items.length).length;
  const esperados = bloques.filter(b => !b.noCorresponde).length;
  if (conContenido < esperados) {
    avisos.push(`${esperados - conContenido} de ${esperados} bloques quedaron sin contenido: la sesión está incompleta y cada bloque dice por qué.`);
  }

  return {
    region, estrategia, bloques, avisos,
    minutos, estimado: true,
    completa: conContenido === esperados,
    totalItems: bloques.reduce((s, b) => s + b.items.length, 0),
  };
}

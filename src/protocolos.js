// ═══════════════════════════════════════════════════════════════════════════
// protocolos.js — EL PROGRAMA DE REHABILITACIÓN POR REGIÓN Y TEJIDO
//
// Manu, 11/12: "Necesitamos algo similar pero con protocolos de programa de
// rehab según región anatómica, tipo de tejido, etc."
// Y eligió: el protocolo manda el ESQUELETO —fases, duraciones, criterios de
// pase y qué bloques van—; el razonador elige el contenido adentro y, si
// quiere apartarse, tiene que justificarlo y queda registrado.
//
// ─── LA REGLA QUE ORDENA TODO ESTE ARCHIVO ────────────────────────────────
// La investigación encontró algo que cambia cómo hay que escribir esto:
//
//   LOS ENSAYOS PRUEBAN PROGRAMAS TOTALES, NO DURACIONES DE FASE.
//
// Hay ensayos que respaldan "12 semanas de carga pesada-lenta, 3 veces por
// semana". No hay ninguno que respalde "la fase 1 dura 4 semanas y la 2 dura
// 8". Esa partición es criterio clínico, siempre, en todos los cuadros.
//
// Por eso cada protocolo separa dos cosas que antes estaban mezcladas:
//   · `duracionTotal` — con su evidencia cuando la tiene. Es el compromiso
//     real con el paciente: cuánto dura el tratamiento.
//   · `fases[].semanas` — ORIENTACIÓN. La fase no se cierra porque pasaron
//     las semanas: se cierra cuando se cumplen sus criterios medidos. Las
//     semanas sirven para presupuestar sesiones y para detectar que algo no
//     está avanzando, no para abrir una puerta.
//
// Un sistema que avanza de fase por calendario le da el alta a un tendón que
// no está listo. Eso es lo que estamos evitando.
//
// ─── DE DÓNDE SALE CADA NÚMERO ────────────────────────────────────────────
// Cada dato lleva su etiqueta de evidencia.js. La mayoría de los criterios de
// pase son `CC` —criterio del centro— porque fuera de la reconstrucción de
// LCA casi no hay umbrales validados. Decirlo es el punto: un umbral marcado
// CC se discute y se cambia; uno sin etiqueta se obedece.

import { etiquetar } from "./evidencia.js";
import { ESTRATEGIA, exigirEstrategia } from "./fases.js";

// Atajo para escribir una fase sin repetir la estructura.
const F = (fase, semanas, objetivo, criterios, evidenciaSemanas = 'CC') =>
  ({ fase, semanas, objetivo, criterios, evidenciaSemanas });

// Atajo para un criterio de pase.
const C = (que, metrica, operador, umbral, evidencia = 'CC', ref = null) =>
  ({ que, metrica, operador, umbral, evidencia, ref });

// ═══════════════════════════════════════════════════════════════════════════
// LOS PROTOCOLOS
// ═══════════════════════════════════════════════════════════════════════════
// `re` es lo que se busca en el tejido que el fisio escribió en la
// evaluación. El orden importa: se devuelve el PRIMERO que coincide, así que
// los más específicos van antes que los generales.
export const PROTOCOLOS = [

  // ── HOMBRO ─────────────────────────────────────────────────────────────
  {
    id: 'hombro_manguito',
    nombre: 'Tendinopatía del manguito rotador / dolor subacromial',
    regiones: ['hombro'],
    re: /manguito|supraespinos|subacromial|infraespinos|subescapular|tendinop.*hombro/i,
    duracionTotal: { semanas: 12, evidencia: 'holmgren_2012' },
    primeraLinea: 'Ejercicio de carga, con recomendación fuerte. El tipo, la dosis y la duración siguen sin estar definidos en la literatura.',
    fases: [
      F('proteccion', 3, 'Dormir y usar el brazo en lo cotidiano sin reproducir el dolor.', [
        C('Dolor nocturno', 'eva', '<=', 3, 'CC', 'nocturno'),
        C('Elevación activa sin compensar', 'rom_pct', '>=', 60),
      ]),
      F('carga_progresiva', 6, 'Tolerar carga creciente del manguito y del control escapular.', [
        C('Dolor durante el ejercicio', 'eva', '<=', 5, 'silbernagel_2007'),
        C('Vuelta al nivel previo a las 24 h', 'tolerancia_carga', '>=', 1, 'silbernagel_2007'),
        C('Rango activo', 'rom_pct', '>=', 80),
      ]),
      F('retorno_funcion', 3, 'La demanda real: trabajo, deporte o la actividad que trajo al paciente.', [
        C('Fuerza respecto del lado sano', 'fuerza_pct', '>=', 80),
        C('Gesto objetivo sin dolor residual', 'eva', '<=', 2),
      ]),
    ],
    ojo: 'Más dosis no es mejor: los ensayos que compararon mayor dosis o mayor resistencia no encontraron ventaja. Medir con SPADI o QuickDASH, no sólo con el dolor.',
  },
  {
    id: 'hombro_capsulitis',
    nombre: 'Capsulitis adhesiva (hombro congelado)',
    regiones: ['hombro'],
    re: /capsulitis|congelad|frozen|retracci[oó]n capsular/i,
    duracionTotal: { semanas: 24, evidencia: 'kelley_2013' },
    primeraLinea: 'La intensidad del estiramiento se gradúa según la irritabilidad, no según la etapa del calendario.',
    fases: [
      F('proteccion', 8, 'Bajar la irritabilidad. Movilidad DENTRO del umbral de dolor.', [
        C('Dolor nocturno', 'eva', '<=', 3, 'diercks_2004', 'nocturno'),
        C('Dolor al final del rango y no antes de llegar', 'eva', '<=', 4, 'kelley_2013'),
      ]),
      F('carga_progresiva', 10, 'Ganar rango con estiramiento asistido progresivo y carga.', [
        C('Rotación externa pasiva', 'rom_pct', '>=', 60),
        C('Elevación', 'rom_pct', '>=', 70),
      ]),
      F('retorno_funcion', 6, 'Rango funcional y fuerza para la actividad habitual.', [
        C('Rango global', 'rom_pct', '>=', 80),
        C('Fuerza respecto del lado sano', 'fuerza_pct', '>=', 80),
      ]),
    ],
    ojo: 'EVIDENCIA EN CONTRA del estiramiento agresivo en fase irritable: trabajar dentro del umbral de dolor dio 89% de buen resultado a 24 meses contra 63% del estiramiento intenso. A los 12-18 meses pueden quedar déficits leves: no es fracaso del tratamiento.',
  },

  // ── CODO ───────────────────────────────────────────────────────────────
  {
    id: 'codo_epicondilalgia',
    nombre: 'Epicondilalgia lateral (codo de tenista)',
    regiones: ['codo'],
    re: /epicondil|epitrocle|codo de tenista|tenista|golfista|extensor com[uú]n/i,
    duracionTotal: { semanas: 12, evidencia: 'lucado_2022' },
    primeraLinea: 'Ejercicio de fuerza de extensores. La movilización con movimiento mejora a 6 semanas frente a esperar; a 52 semanas se empareja.',
    fases: [
      F('proteccion', 2, 'Bajar la irritabilidad sin dejar de usar la mano.', [
        C('Presa sin dolor respecto del lado sano', 'fuerza_pct', '>=', 50),
        C('Dolor en reposo', 'eva', '<=', 3, 'CC', 'reposo'),
      ]),
      F('carga_progresiva', 8, 'Carga progresiva de extensores de muñeca, concéntrica-excéntrica.', [
        C('Presa sin dolor respecto del lado sano', 'fuerza_pct', '>=', 75),
        C('Dolor durante el ejercicio', 'eva', '<=', 5, 'silbernagel_2007'),
      ]),
      F('retorno_funcion', 2, 'La tarea que lo trajo: la herramienta, la raqueta, el teclado.', [
        C('Presa sin dolor respecto del lado sano', 'fuerza_pct', '>=', 90),
      ]),
    ],
    ojo: 'El corticoide EMPEORA el resultado a un año. El excéntrico NO es el patrón de oro: el concéntrico-excéntrico es al menos igual. En esta región, el isométrico por encima del umbral de dolor aumenta el dolor.',
  },

  // ── LUMBAR ─────────────────────────────────────────────────────────────
  {
    id: 'lumbar_radiculopatia',
    nombre: 'Radiculopatía lumbar / ciática',
    regiones: ['lumbar', 'columna'],
    re: /radiculopat|ciátic|ciatic|hernia|protrusi[oó]n|compresi[oó]n radicular|nervio|neural/i,
    duracionTotal: { semanas: 12, evidencia: 'CC' },
    primeraLinea: 'La cirugía temprana alivia antes, pero el resultado a un año es similar al conservador. Movilización neural con efecto modesto.',
    fases: [
      F('proteccion', 4, 'Centralizar los síntomas: que el dolor deje de bajar por la pierna.', [
        C('Irradiación distal', 'irradiacion', '<=', 1, 'CC'),
        C('Sin parestesias nuevas', 'neural', '>=', 1, 'CC'),
      ]),
      F('carga_progresiva', 6, 'Tolerancia a la carga axial y recuperación de la fuerza perdida.', [
        C('Dolor en la pierna', 'eva', '<=', 3),
        C('Fuerza del miotoma afectado', 'fuerza_pct', '>=', 80),
      ]),
      F('retorno_funcion', 2, 'La demanda real: levantar, estar de pie, manejar.', [
        C('Sin déficit motor', 'fuerza_pct', '>=', 90),
      ]),
    ],
    ojo: 'DERIVAR SIN DEMORA ante déficit motor progresivo o sospecha de cauda equina. El plazo de "reevaluar a las 6-12 semanas" es convención de guía, no un ensayo. El deslizamiento neural NO es un estiramiento: si aumenta la irradiación distal, se reduce el recorrido.',
  },
  {
    id: 'lumbar_inespecifica',
    nombre: 'Lumbalgia inespecífica',
    regiones: ['lumbar', 'columna'],
    re: /lumbalg|lumbar|dolor lumbar|inespec|contractura lumbar|facetari|sacroil/i,
    duracionTotal: { semanas: 10, evidencia: 'CC' },
    primeraLinea: 'Mantenerse activo y educación. Ninguna modalidad de ejercicio es claramente superior a otra: elegir la que el paciente vaya a sostener.',
    fases: [
      F('proteccion', 2, 'Seguir en movimiento. Educación y control del episodio.', [
        C('Dolor en reposo', 'eva', '<=', 4, 'CC', 'reposo'),
        C('Tolera estar sentado y de pie', 'tolerancia_carga', '>=', 1),
      ]),
      F('carga_progresiva', 6, 'Capacidad de carga del tronco y de la cadena posterior.', [
        C('Dolor durante el ejercicio', 'eva', '<=', 5, 'silbernagel_2007'),
        C('Tolerancia a la carga', 'tolerancia_carga', '>=', 2),
      ]),
      F('retorno_funcion', 2, 'Levantar, cargar y sostener posturas en la vida real.', [
        C('Dolor en la tarea índice', 'eva', '<=', 3),
      ]),
    ],
    ojo: 'Las clasificaciones "aguda <6 semanas, subaguda 6-12, crónica >12" son convenciones para clasificar, NO criterios de progresión. No hay fases con respaldo en este cuadro: las de acá son criterio del centro, enteras.',
  },

  // ── CADERA ─────────────────────────────────────────────────────────────
  {
    id: 'cadera_glutea',
    nombre: 'Tendinopatía glútea / dolor trocantérico lateral',
    regiones: ['cadera'],
    re: /gl[uú]te|trocant|bursitis de cadera|tensor de la fascia|banda iliotibial proximal/i,
    duracionTotal: { semanas: 8, evidencia: 'mellor_2018' },
    primeraLinea: 'Educación sobre manejo de carga + ejercicio: 14 sesiones en 8 semanas más ejercicio diario en casa. Éxito 77% contra 59% del corticoide.',
    fases: [
      F('proteccion', 2, 'Sacar la compresión del tendón y empezar la carga isométrica.', [
        C('Dolor al acostarse del lado afectado', 'eva', '<=', 4, 'CC', 'nocturno'),
      ]),
      F('carga_progresiva', 4, 'Carga progresiva de abductores en posiciones no compresivas.', [
        C('Dolor durante el ejercicio', 'eva', '<=', 5, 'silbernagel_2007'),
        C('Fuerza de abductores respecto del lado sano', 'fuerza_pct', '>=', 70),
      ]),
      F('retorno_funcion', 2, 'Caminar, subir escaleras y estar de pie sin reproducir.', [
        C('Fuerza de abductores respecto del lado sano', 'fuerza_pct', '>=', 85),
      ]),
    ],
    ojo: 'Evitar las posiciones que comprimen el tendón —aducción de cadera, cruzar las piernas, dormir del lado afectado sin almohada entre las rodillas—. Ese racional es mecánico y de consenso, no de ensayo.',
  },

  // ── RODILLA ────────────────────────────────────────────────────────────
  {
    id: 'rodilla_lca',
    nombre: 'Post-reconstrucción de ligamento cruzado anterior',
    regiones: ['rodilla'],
    re: /lca|cruzado|ligamentoplast|reconstrucci[oó]n|injerto/i,
    duracionTotal: { semanas: 39, evidencia: 'grindem_2016' },
    primeraLinea: 'Rehabilitación acelerada: movilidad y carga dentro de los primeros 3 días en cirugía aislada. Progresión por criterios, no por calendario.',
    fases: [
      F('proteccion', 6, 'Extensión completa, derrame mínimo y control del cuádriceps.', [
        C('Extensión completa', 'rom_pct', '>=', 100, 'CONS'),
        C('Sin déficit de extensión activa', 'fuerza_pct', '>=', 60, 'CONS'),
        C('Derrame mínimo', 'signos_inflamatorios', '<=', 1, 'CONS'),
      ]),
      F('carga_progresiva', 20, 'Fuerza, excéntricos y pliometría progresiva.', [
        C('Fuerza de cuádriceps respecto del lado sano', 'fuerza_pct', '>=', 80, 'CONS'),
        C('Rango completo', 'rom_pct', '>=', 95),
      ]),
      F('retorno_funcion', 13, 'La batería completa y el tiempo: los dos, no uno.', [
        C('Simetría de fuerza de cuádriceps', 'fuerza_pct', '>=', 90, 'grindem_2016'),
        C('Simetría en las pruebas de salto', 'fuerza_pct', '>=', 90, 'grindem_2016'),
      ]),
    ],
    ojo: 'EL PLAZO MANDA TANTO COMO LA BATERÍA: cada mes de espera hasta los 9 meses redujo la relesión un 51%, y después no hubo beneficio extra. Volver a deportes de pivote multiplicó la relesión por 4,3. Y el índice de simetría SOBRESTIMA la función, porque el lado sano también se desacondiciona: aprobar la batería no predice la relesión de forma consistente. El protocolo del cirujano manda sobre esto.',
  },
  {
    id: 'rodilla_rotuliana',
    nombre: 'Tendinopatía rotuliana',
    regiones: ['rodilla'],
    re: /rotulian|patelar|jumper|saltador|tend[oó]n rotulian/i,
    duracionTotal: { semanas: 12, evidencia: 'beyer_2015' },
    primeraLinea: 'Carga pesada-lenta 3 veces por semana durante 12 semanas, o programa progresivo en 4 escalones. Mismo resultado, menos tiempo con la pesada-lenta.',
    fases: [
      F('proteccion', 2, 'Bajar la irritabilidad manteniendo carga tolerable.', [
        C('Dolor en sentadilla monopodal declinada', 'eva', '<=', 5, 'CONS'),
      ]),
      F('carga_progresiva', 8, 'Pesado-lento progresivo, de 15RM a 6RM.', [
        C('Dolor durante el ejercicio', 'eva', '<=', 5, 'silbernagel_2007'),
        C('Vuelta al nivel previo a las 24 h', 'tolerancia_carga', '>=', 1, 'silbernagel_2007'),
        C('Fuerza de cuádriceps respecto del lado sano', 'fuerza_pct', '>=', 80),
      ]),
      F('retorno_funcion', 2, 'Almacenamiento de energía: saltar, frenar, cambiar de dirección.', [
        C('Dolor en la tarea índice', 'eva', '<=', 3, 'CONS'),
        C('Simetría en salto', 'fuerza_pct', '>=', 90),
      ]),
    ],
    ojo: 'El criterio de pase se mira en la tarea índice —la sentadilla monopodal declinada— y en la respuesta a las 24 h. Los umbrales exactos son consenso, no ensayo.',
  },
  {
    id: 'rodilla_patelofemoral',
    nombre: 'Dolor patelofemoral',
    regiones: ['rodilla'],
    re: /patelofemoral|femoropatelar|condromalac|dolor anterior de rodilla/i,
    duracionTotal: { semanas: 6, evidencia: 'willy_2019' },
    primeraLinea: 'Ejercicio combinado de cadera Y rodilla, con grado A. Mejor que trabajar la rodilla sola. Ortesis y vendaje: sólo a corto plazo.',
    fases: [
      F('proteccion', 1, 'Bajar la carga que irrita y empezar por cadera.', [
        C('Dolor en escaleras', 'eva', '<=', 5),
      ]),
      F('carga_progresiva', 4, 'Fuerza de cadera y rodilla en progresión.', [
        C('Dolor durante el ejercicio', 'eva', '<=', 5, 'silbernagel_2007'),
        C('Fuerza de abductores respecto del lado sano', 'fuerza_pct', '>=', 80),
      ]),
      F('retorno_funcion', 1, 'Correr, bajar escaleras, ponerse en cuclillas.', [
        C('Dolor en la tarea índice', 'eva', '<=', 2),
      ]),
    ],
    ojo: 'Los criterios de pase de este cuadro son criterio del centro, enteros: no hay umbrales validados.',
  },
  {
    id: 'rodilla_artrosis',
    nombre: 'Artrosis de rodilla',
    regiones: ['rodilla'],
    re: /artros|gonartros|cartílag|cartilag|condral|degenerativ|desgaste/i,
    duracionTotal: { semanas: 12, evidencia: 'juhl_2014' },
    primeraLinea: 'Ejercicio supervisado 3 o más veces por semana, mínimo 12 sesiones, con trabajo ESPECÍFICO de cuádriceps. La intensidad y la duración de la sesión no cambiaron el resultado.',
    fases: [
      F('proteccion', 2, 'Tolerar el movimiento y bajar el dolor de arranque.', [
        C('Dolor al estar de pie', 'eva', '<=', 5),
      ]),
      F('carga_progresiva', 8, 'Fuerza de cuádriceps, supervisada, 3 veces por semana.', [
        C('Dolor durante el ejercicio', 'eva', '<=', 5, 'silbernagel_2007'),
        C('Fuerza de cuádriceps respecto del lado sano', 'fuerza_pct', '>=', 75),
      ]),
      F('retorno_funcion', 2, 'Caminar, escaleras y lo que el paciente quiere volver a hacer.', [
        C('KOOS-12 de función', 'cuestionario', '>=', 60, 'CC'),
      ]),
    ],
    ojo: 'MÁS VOLUMEN NO ES MEJOR: la meta-regresión no encontró efecto de la intensidad ni de la duración de la sesión. Lo que sí pesó fue la frecuencia (≥3 por semana), el número de sesiones (≥12) y que el trabajo de cuádriceps fuera específico. El objetivo es tolerancia a la carga, no curación estructural del cartílago.',
  },

  // ── TOBILLO Y PIE ──────────────────────────────────────────────────────
  {
    id: 'tobillo_aquiles',
    nombre: 'Tendinopatía del Aquiles',
    regiones: ['tobillo'],
    re: /aquiles|aquíleo|tr[ií]ceps sural|tend[oó]n calc[aá]neo/i,
    duracionTotal: { semanas: 12, evidencia: 'beyer_2015' },
    primeraLinea: 'Carga del tendón como primera línea. El reposo completo NO está indicado: se sigue en actividad dentro de la tolerancia al dolor.',
    fases: [
      F('proteccion', 2, 'Seguir en movimiento con la carga que tolere.', [
        C('Dolor al caminar', 'eva', '<=', 5, 'silbernagel_2007'),
      ]),
      F('carga_progresiva', 8, 'Pesado-lento 3 veces por semana, de 15RM a 6RM.', [
        C('Dolor durante el ejercicio', 'eva', '<=', 5, 'silbernagel_2007'),
        C('Vuelta al nivel previo a las 24 h', 'tolerancia_carga', '>=', 1, 'silbernagel_2007'),
        C('Elevaciones de talón unipodales', 'fuerza_pct', '>=', 80),
      ]),
      F('retorno_funcion', 2, 'Correr y saltar, progresivo.', [
        C('Simetría en elevaciones de talón', 'fuerza_pct', '>=', 90),
        C('VISA-A', 'cuestionario', '>=', 80, 'CC'),
      ]),
    ],
    ojo: 'EN LA INSERCIONAL ES DISTINTO: el excéntrico llevado a dorsiflexión completa dio malos resultados; se trabaja SIN pasar de la posición neutra. En general el ejercicio funciona peor en la entesopatía que en la porción media. Ese control del rango es consenso, no ensayo.',
  },
  {
    id: 'tobillo_esguince',
    nombre: 'Esguince lateral de tobillo e inestabilidad crónica',
    regiones: ['tobillo'],
    re: /esguince|ligament|inestabilidad|peroneoastragalin|lateral de tobillo/i,
    duracionTotal: { semanas: 8, evidencia: 'vuurberg_2018' },
    primeraLinea: 'Tratamiento funcional y ejercicio supervisado, mejor que las modalidades pasivas. Inmovilización breve sólo en los graves. Ejercicio desde la primera semana.',
    fases: [
      F('proteccion', 1, 'Carga precoz y control del edema.', [
        C('Camina con apoyo completo', 'tolerancia_carga', '>=', 1, 'bleakley_2010'),
        C('Edema', 'perimetria_pct', '<=', 5),
      ]),
      F('carga_progresiva', 5, 'Fuerza de peroneos y control sensoriomotor.', [
        C('Dorsiflexión respecto del lado sano', 'rom_pct', '>=', 90),
        C('Fuerza de eversión respecto del lado sano', 'fuerza_pct', '>=', 80),
      ]),
      F('retorno_funcion', 2, 'Correr, cambiar de dirección y saltar sin aprensión.', [
        C('Simetría en salto', 'fuerza_pct', '>=', 90),
        C('Sin sensación de inestabilidad', 'tolerancia_carga', '>=', 2, 'CONS'),
      ]),
    ],
    ojo: 'La tobillera u ortesis previene recidivas: vale la pena indicarla aunque el paciente ya esté bien. El marco de retorno al deporte en tobillo es consenso internacional SIN umbrales validados: los números de acá son criterio del centro.',
  },
  {
    id: 'tobillo_fascia',
    nombre: 'Fasciopatía plantar',
    regiones: ['tobillo'],
    re: /fascia plantar|fascitis|fasciopat|espol[oó]n|talalgia|dolor de tal[oó]n/i,
    duracionTotal: { semanas: 12, evidencia: 'rathleff_2015' },
    primeraLinea: 'Fuerza de alta carga: elevación de talón unipodal con toalla bajo los dedos, en días alternos. Terapia manual con grado A, siempre combinada con ejercicio.',
    fases: [
      F('proteccion', 2, 'Bajar el dolor de los primeros pasos de la mañana.', [
        C('Dolor en los primeros pasos', 'eva', '<=', 5),
      ]),
      F('carga_progresiva', 8, 'Carga alta progresiva: 3×12RM → 4×10RM → 5×8RM.', [
        C('Dolor durante el ejercicio', 'eva', '<=', 5, 'silbernagel_2007'),
        C('Fuerza plantar respecto del lado sano', 'fuerza_pct', '>=', 80),
      ]),
      F('retorno_funcion', 2, 'Estar de pie la jornada, caminar y correr.', [
        C('Dolor en la tarea índice', 'eva', '<=', 2),
      ]),
    ],
    ojo: 'El ensayo mostró mejor resultado a los 3 meses frente al estiramiento, pero SIN diferencia al año. El estiramiento de fascia y de gemelo-sóleo sirve para el alivio de corto plazo, de 1 semana a 4 meses. La isometría no tiene efecto analgésico en este cuadro.',
  },

  // ── CERVICAL ───────────────────────────────────────────────────────────
  {
    id: 'cervical_mecanica',
    nombre: 'Cervicalgia mecánica y cefalea cervicogénica',
    regiones: ['cervical', 'columna'],
    re: /cervical|cuello|cefalea|cervicogénic|cervicalgi|trapecio superior|tensional/i,
    duracionTotal: { semanas: 6, evidencia: 'blanpied_2017' },
    primeraLinea: 'Terapia manual COMBINADA con ejercicio. En la cervicalgia crónica la guía no considera la terapia manual como intervención aislada.',
    fases: [
      F('proteccion', 1, 'Movilidad activa supervisada y educación.', [
        C('Dolor en reposo', 'eva', '<=', 4, 'CC', 'reposo'),
      ]),
      F('carga_progresiva', 4, 'Resistencia de flexores profundos y de la cintura escapular.', [
        C('Test de flexión cráneo-cervical', 'fuerza_pct', '>=', 70, 'CC'),
        C('Rango cervical', 'rom_pct', '>=', 80),
      ]),
      F('retorno_funcion', 1, 'La jornada de trabajo y la postura sostenida.', [
        C('Dolor en la tarea índice', 'eva', '<=', 2),
      ]),
    ],
    ojo: 'La dosis de la guía para la resistencia de flexores es un programa domiciliario de hasta un año, 3 veces por semana; la manipulación, 1 vez por semana durante 3 a 8 sesiones. El test de flexión cráneo-cervical (de 22 a 30 mmHg, sostenes de 10 s) es un estándar de MEDICIÓN; usarlo como umbral de alta es criterio del centro.',
  },
];

// Las cinco fuentes que este archivo estrenó —Holmgren 2012, Lucado 2022,
// Willy 2019, Vuurberg 2018 y Bleakley 2010— se verificaron una por una en
// PubMed el 11/12/2026 antes de citarlas, y están cargadas en evidencia.js
// con su DOI y su PMID. El arnés controla que ninguna fuente nombrada acá
// quede sin cargar: una cita que nadie puede seguir es un número sin fuente
// con mejor disfraz.

// ═══════════════════════════════════════════════════════════════════════════
// BUSCAR EL PROTOCOLO DE UN CASO
// ═══════════════════════════════════════════════════════════════════════════
// Entra la región y el tejido que el fisio escribió; sale el protocolo o la
// razón de que no haya. Nunca un protocolo "parecido": aplicar el de
// tendinopatía a un post-quirúrgico sería peor que no tener ninguno.
export function protocoloPara(region, tejido) {
  const t = String(tejido || '').trim();
  if (!region) return { protocolo: null, motivo: 'Falta la región.' };
  if (!t) {
    return { protocolo: null,
      motivo: 'Falta el tipo de tejido en la evaluación. Sin eso no se puede elegir protocolo: el programa de una tendinopatía no es el de un esguince ni el de un post-quirúrgico.' };
  }
  const deLaRegion = PROTOCOLOS.filter(p => p.regiones.includes(region));
  if (!deLaRegion.length) {
    return { protocolo: null,
      motivo: `Todavía no hay protocolos cargados para ${region}. El plan se arma igual con el razonador; se cargan desde la pantalla de protocolos.` };
  }
  const hallado = deLaRegion.find(p => p.re.test(t));
  if (!hallado) {
    return { protocolo: null, candidatos: deLaRegion.map(p => ({ id: p.id, nombre: p.nombre })),
      motivo: `Ningún protocolo de ${region} reconoce "${t}". Hay ${deLaRegion.length} cargados para esa región: elegí uno a mano o dejá que el razonador arme el plan sin protocolo.` };
  }
  return { protocolo: hallado, motivo: null };
}

export function protocoloPorId(id) {
  return PROTOCOLOS.find(p => p.id === id) || null;
}

// ═══════════════════════════════════════════════════════════════════════════
// EL ESQUELETO QUE EL PROTOCOLO IMPONE
// ═══════════════════════════════════════════════════════════════════════════
// Manu eligió que el protocolo mande el esqueleto. Esto es ese esqueleto, con
// cada número etiquetado, listo para que el razonador lo llene y para que la
// pantalla muestre de dónde sale.
export function esqueletoDe(protocolo) {
  if (!protocolo) return null;
  const fases = protocolo.fases.map(f => {
    exigirEstrategia(f.fase);
    return {
      fase: f.fase, label: ESTRATEGIA[f.fase].label, objetivo: f.objetivo,
      semanas: f.semanas,
      // La duración de la fase es SIEMPRE criterio clínico: ningún ensayo
      // prueba cuánto dura cada fase, sólo el programa completo.
      semanasEvidencia: etiquetar(f.evidenciaSemanas),
      criterios: f.criterios.map(c => ({ ...c, evidenciaEtiqueta: etiquetar(c.evidencia) })),
    };
  });
  const suma = fases.reduce((n, f) => n + f.semanas, 0);
  return {
    id: protocolo.id, nombre: protocolo.nombre,
    duracionTotal: protocolo.duracionTotal.semanas,
    duracionEvidencia: etiquetar(protocolo.duracionTotal.evidencia),
    primeraLinea: protocolo.primeraLinea,
    ojo: protocolo.ojo,
    fases,
    // Si la suma de las fases no da la duración total, es un error del
    // protocolo y hay que verlo, no redondearlo en silencio.
    coherente: suma === protocolo.duracionTotal.semanas,
    sumaFases: suma,
    // La frase que tiene que leer quien use esto.
    comoSeUsa: 'Las semanas de cada fase son orientación para presupuestar sesiones. La fase NO se cierra porque pasaron las semanas: se cierra cuando se cumplen sus criterios medidos. Si se cumplen antes, se avanza antes; si no se cumplen, se revisa qué está frenando.',
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// APARTARSE DEL PROTOCOLO
// ═══════════════════════════════════════════════════════════════════════════
// Manu: el razonador puede apartarse, pero "lo justifica y queda anotado".
// Esto compara lo que el razonador propuso contra el esqueleto y devuelve los
// desvíos. No los bloquea: los expone. Un protocolo que no se puede discutir
// deja de ser un protocolo y pasa a ser una jaula.
export function desviosDelProtocolo(esqueleto, propuesta) {
  if (!esqueleto || !propuesta) return { desvios: [], hay: false };
  const desvios = [];
  const porFase = new Map((propuesta.fases || []).map(f => [f.fase, f]));

  for (const f of esqueleto.fases) {
    const p = porFase.get(f.fase);
    if (!p) {
      desvios.push({ tipo: 'fase_ausente', fase: f.fase,
        que: `El protocolo tiene fase de ${f.label} y la propuesta no la incluye.`,
        justificado: false });
      continue;
    }
    const semanasProp = p.semanas_estimadas ?? p.semanas;
    if (semanasProp != null && Math.abs(semanasProp - f.semanas) >= 2) {
      desvios.push({ tipo: 'duracion', fase: f.fase,
        que: `${f.label}: el protocolo prevé ${f.semanas} semanas y la propuesta ${semanasProp}.`,
        porQue: p.porque_cambia_la_duracion || p.porque || null,
        justificado: Boolean(p.porque_cambia_la_duracion || p.porque) });
    }
    const nProp = (p.criterios || []).length;
    if (nProp < f.criterios.length) {
      desvios.push({ tipo: 'criterios', fase: f.fase,
        que: `${f.label}: el protocolo pide ${f.criterios.length} criterios de pase y la propuesta trae ${nProp}.`,
        porQue: p.porque_cambian_los_criterios || null,
        justificado: Boolean(p.porque_cambian_los_criterios) });
    }
  }
  for (const p of (propuesta.fases || [])) {
    if (!esqueleto.fases.some(f => f.fase === p.fase)) {
      desvios.push({ tipo: 'fase_extra', fase: p.fase,
        que: `La propuesta agrega una fase de ${ESTRATEGIA[p.fase]?.label || p.fase} que el protocolo no tiene.`,
        porQue: p.porque || null, justificado: Boolean(p.porque) });
    }
  }
  return {
    desvios, hay: desvios.length > 0,
    sinJustificar: desvios.filter(d => !d.justificado).length,
  };
}

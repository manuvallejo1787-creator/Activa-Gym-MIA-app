// ═══════════════════════════════════════════════════════════════════════════
// evidencia.js — DE DÓNDE SALE CADA NÚMERO
//
// Manu, 11/12, después de ver la investigación: "corrijamos los números".
//
// ─── POR QUÉ EXISTE ESTE ARCHIVO ──────────────────────────────────────────
// Hasta hoy el sistema tenía plazos por tejido, dosis por fase, dosis por
// bloque y umbrales de criterios. Verifiqué archivo por archivo: CERO citas.
// Ni una. Los únicos dos archivos con fuentes eran el de cuestionarios y el
// de planificación.
//
// Eso significa que el sistema presentaba como protocolo —con fases, semanas
// y criterios de pase— números que nadie podía chequear. Un fisio nuevo los
// aplica sin preguntar de dónde salieron. Eso no es sistematizar: es congelar
// lo que había y darle apariencia de autoridad.
//
// Acá cada número lleva tres cosas: el valor, su fuente, y la ETIQUETA del
// tipo de evidencia. La última es la que permite discutirlo. "Criterio del
// centro, sin respaldo publicado" no es una falla: es una etiqueta honesta,
// y es la que deja defender el criterio de Manu SABIENDO que es suyo.
//
// ─── LO QUE LA INVESTIGACIÓN ENCONTRÓ Y HUBO QUE CORREGIR ─────────────────
// · La isometría analgésica que el sistema daba por hecha: el hallazgo
//   original (Rio 2015, n=6) NO se replicó.
// · El umbral de dolor ≤3/10: más restrictivo que la única regla que viene
//   de un ensayo.
// · Las duraciones fijas de fase: los ensayos prueban programas TOTALES de
//   8-12 semanas, no la duración de cada fase.
// · El IASTM con "4-6 pasadas a 30-45°": precisión inventada. No existe dosis
//   estandarizada ni ensayos en tejido agudo.
//
// ─── LAS FUENTES ──────────────────────────────────────────────────────────
// Verificadas en PubMed las que llevan `verificado: true`. Las demás vienen
// de la investigación con su DOI, y quedan marcadas para confirmar antes de
// apoyarse fuerte en ellas. Un identificador que nadie comprobó es un número
// sin fuente con mejor disfraz.

export const NIVEL = {
  ECA: {
    k: 'ECA', label: 'Ensayo aleatorizado', color: '#15803D', peso: 6,
    significa: 'La dosis se usó en un ensayo aleatorizado con resultado positivo. Que haya funcionado no quiere decir que sea la óptima: es la que se probó.',
  },
  RS_MA: {
    k: 'RS_MA', label: 'Revisión sistemática', color: '#16A34A', peso: 5,
    significa: 'Revisión sistemática o meta-análisis. Respalda la dirección del efecto; casi nunca da una dosis.',
  },
  GPC: {
    k: 'GPC', label: 'Guía de práctica clínica', color: '#0891B2', peso: 4,
    significa: 'Recomendación de guía, con su grado. Ojo con los grados bajos: en las guías JOSPT, E y F son opinión de expertos.',
  },
  COH: {
    k: 'COH', label: 'Cohorte', color: '#0284C7', peso: 3,
    significa: 'Estudio de cohorte. Muestra asociación, no causalidad.',
  },
  CONS: {
    k: 'CONS', label: 'Consenso de expertos', color: '#D97706', peso: 2,
    significa: 'Consenso de expertos. Es criterio clínico acordado, no evidencia experimental.',
  },
  ANIM: {
    k: 'ANIM', label: 'Datos en animales', color: '#EA580C', peso: 1,
    significa: 'Viene de modelos animales. NO trasladar las semanas a humanos sin advertirlo.',
  },
  CC: {
    k: 'CC', label: 'Criterio del centro', color: '#DC2626', peso: 0,
    significa: 'Práctica habitual sin respaldo publicado. No es una falla: es criterio clínico, y saberlo es lo que permite discutirlo y cambiarlo.',
  },
};

export const FUENTES = {
  // ── Verificadas en PubMed el 11/12/2026 ────────────────────────────────
  silbernagel_2007: {
    nivel: 'ECA', verificado: true,
    cita: 'Silbernagel KG, Thomeé R, Eriksson BI, Karlsson J. Continued sports activity, using a pain-monitoring model, during rehabilitation in patients with Achilles tendinopathy: a randomized controlled study. Am J Sports Med. 2007;35(6):897-906.',
    doi: '10.1177/0363546506298279', pmid: '17307888',
    dice: 'Ensayo aleatorizado de nivel 1. Seguir con la actividad que carga el tendón, guiándose por un modelo de monitorización del dolor, NO empeoró el resultado frente a suspenderla 6 semanas. Es la base de trabajar con dolor tolerado en lugar de con dolor cero.',
    ojo: 'El umbral concreto del modelo conviene confirmarlo contra el texto completo: el resumen describe el modelo sin detallar el número.',
  },
  beyer_2015: {
    nivel: 'ECA', verificado: true,
    cita: 'Beyer R, Kongsgaard M, Hougs Kjær B, et al. Heavy slow resistance versus eccentric training as treatment for Achilles tendinopathy: a randomized controlled trial. Am J Sports Med. 2015;43(7):1704-11.',
    doi: '10.1177/0363546515584760', pmid: '26018970',
    dice: 'Carga pesada-lenta (3 veces por semana, 3 s concéntrico + 3 s excéntrico, de 15RM a 6RM en 12 semanas) iguala al excéntrico de Alfredson, con un tercio del tiempo de entrenamiento: 107 min/semana contra 308.',
  },
  holden_2020: {
    nivel: 'ECA', verificado: true,
    cita: 'Holden S, Lyng K, Graven-Nielsen T, et al. Isometric exercise and pain in patellar tendinopathy: A randomized crossover trial. J Sci Med Sport. 2020;23(3):208-214.',
    doi: '10.1016/j.jsams.2019.09.015', pmid: '31735531',
    dice: 'Cruzado preregistrado, n=21: la isometría pesada redujo el dolor POCO, y lo mismo que el ejercicio dinámico pesado. No fue superior.',
  },
  clifford_2020: {
    nivel: 'RS_MA', verificado: true,
    cita: 'Clifford C, Challoumas D, Paul L, Syme G, Millar NL. Effectiveness of isometric exercise in the management of tendinopathy: a systematic review and meta-analysis of randomised trials. BMJ Open Sport Exerc Med. 2020;6:e000760.',
    doi: '10.1136/bmjsem-2020-000760',
    dice: 'La isometría NO es superior a la isotónica en tendinopatía crónica, y la respuesta varía mucho entre personas y entre tendones. Los hallazgos de Rio no se replicaron.',
  },
  rio_2015: {
    nivel: 'ECA', verificado: true,
    cita: 'Rio E, Kidgell D, Purdam C, et al. Isometric exercise induces analgesia and reduces inhibition in patellar tendinopathy. Br J Sports Med. 2015;49(19):1277-83.',
    doi: '10.1136/bjsports-2014-094386',
    dice: 'El estudio original de la isometría analgésica: 5 × 45 s al 70% de la contracción máxima, dolor de 7/10 a ~0/10.',
    ojo: 'n=6. NO SE REPLICÓ. Holden 2020 (n=21) y la revisión de Clifford 2020 no encontraron superioridad. El sistema no debe prometer analgesia con esta dosis.',
  },
  rathleff_2015: {
    nivel: 'ECA', verificado: true,
    cita: 'Rathleff MS, Mølgaard CM, Fredberg U, et al. High-load strength training improves outcome in patients with plantar fasciitis: A randomized controlled trial with 12-month follow-up. Scand J Med Sci Sports. 2015;25(3):e292-300.',
    doi: '10.1111/sms.12313', pmid: '25145882',
    dice: 'Elevación de talón unipodal con toalla bajo los dedos, tempo 3 s sube – 2 s pausa – 3 s baja, en días alternos. Progresión 3×12RM → 4×10RM a las 2 semanas → 5×8RM a las 4. Mejor a los 3 meses; sin diferencia al año frente a estiramiento.',
  },
  mellor_2018: {
    nivel: 'ECA', verificado: true,
    cita: 'Mellor R, Bennell K, Grimaldi A, et al. Education plus exercise versus corticosteroid injection use versus a wait and see approach on global outcome and pain from gluteal tendinopathy: prospective, single blinded, randomised clinical trial (LEAP). BMJ. 2018;361:k1662.',
    doi: '10.1136/bmj.k1662', pmid: '29720374',
    dice: 'Tendinopatía glútea: educación sobre manejo de carga + ejercicio, 14 sesiones en 8 semanas. Éxito 77,3% contra 58,5% del corticoide y 29,4% de esperar y ver.',
  },
  juhl_2014: {
    nivel: 'RS_MA', verificado: true,
    cita: 'Juhl C, Christensen R, Roos EM, Zhang W, Lund H. Impact of exercise type and dose on pain and disability in knee osteoarthritis: a systematic review and meta-regression analysis of randomized controlled trials. Arthritis Rheumatol. 2014;66(3):622-36.',
    doi: '10.1002/art.38290', pmid: '24574223',
    dice: 'Artrosis de rodilla: supervisado ≥3 veces por semana y ≥12 sesiones. Ejercicio específico de cuádriceps mejor que mixto. SIN efecto de la intensidad ni de la duración de la sesión: más volumen no es mejor.',
  },
  sharma_2005: {
    nivel: 'ANIM', verificado: true,
    cita: 'Sharma P, Maffulli N. Tendon injury and tendinopathy: healing and repair. J Bone Joint Surg Am. 2005;87(1):187-202.',
    doi: '10.2106/JBJS.D.01850',
    dice: 'Remodelación del tendón desde ~6 semanas; consolidación de 6 a 10 semanas; maduración después de las 10, hasta cerca de un año.',
    ojo: 'Revisión narrativa basada sobre todo en modelos animales. Sirve como orientación biológica, NO como criterio de pase de fase.',
  },
  grindem_2016: {
    nivel: 'COH', verificado: true,
    cita: 'Grindem H, Snyder-Mackler L, Moksnes H, Engebretsen L, Risberg MA. Simple decision rules can reduce reinjury risk by 84% after ACL reconstruction: the Delaware-Oslo ACL cohort study. Br J Sports Med. 2016;50(13):804-8.',
    doi: '10.1136/bjsports-2016-096031', pmid: '27162233',
    dice: 'Post-LCA: índices de simetría >90% en fuerza y saltos, y retorno a partir de los 9 meses. Cada mes de espera hasta los 9 redujo la relesión un 51%.',
    ojo: 'Cohorte, n=106. Revisiones posteriores muestran que aprobar la batería no predice la relesión de forma consistente, y el índice de simetría sobrestima la función porque el lado sano también se desacondiciona.',
  },
  holmgren_2012: {
    nivel: 'ECA', verificado: true,
    cita: 'Holmgren T, Björnsson Hallgren H, Öberg B, Adolfsson L, Johansson K. Effect of specific exercise strategy on need for surgery in patients with subacromial impingement syndrome: randomised controlled study. BMJ. 2012;344:e787.',
    doi: '10.1136/bmj.e787', pmid: '22349588',
    dice: 'n=102, 12 semanas. Ejercicio ESPECÍFICO —excéntrico de manguito más concéntrico-excéntrico de estabilizadores escapulares, con movilización manual— contra ejercicio inespecífico. 5 a 6 sesiones guiadas en 12 semanas, más ejercicio domiciliario 1 o 2 veces por día. Eligieron cirugía el 20% contra el 63%.',
    ojo: 'El resumen no detalla las series ni las repeticiones ni el umbral de dolor del programa: esos números hay que sacarlos del texto completo antes de prescribirlos como "los del ensayo".',
  },
  lucado_2022: {
    nivel: 'GPC', verificado: true,
    cita: 'Lucado AM, Day JM, Vincent JI, MacDermid JC, Fedorczyk J, Grewal R, Martin RL. Lateral elbow pain and muscle function impairments. Clinical practice guideline. J Orthop Sports Phys Ther. 2022;52(12):CPG1-CPG111.',
    doi: '10.2519/jospt.2022.0302', pmid: '36453071',
    dice: 'Guía completa de epicondilalgia lateral: factores de riesgo, curso clínico, pronóstico, pruebas e intervenciones. Pese a describirse como autolimitada, la recurrencia alta y las bajas laborales prolongadas justifican tratar.',
  },
  willy_2019: {
    nivel: 'GPC', verificado: true,
    cita: 'Willy RW, Hoglund LT, Barton CJ, et al. Patellofemoral pain. Clinical practice guideline. J Orthop Sports Phys Ther. 2019;49(9):CPG1-CPG95.',
    doi: '10.2519/jospt.2019.0302', pmid: '31475628',
    dice: 'Guía de dolor patelofemoral. El ejercicio combinado de cadera Y rodilla tiene grado A, por encima del trabajo de rodilla sola; ortesis y vendaje sólo a corto plazo.',
  },
  vuurberg_2018: {
    nivel: 'GPC', verificado: true,
    cita: 'Vuurberg G, Hoorntje A, Wink LM, et al. Diagnosis, treatment and prevention of ankle sprains: update of an evidence-based clinical guideline. Br J Sports Med. 2018;52(15):956.',
    doi: '10.1136/bjsports-2017-098106', pmid: '29514819',
    dice: 'Esguince lateral: la gravedad del ligamento se evalúa mejor con examen físico DIFERIDO, a los 4-5 días del trauma. El paciente se beneficia más de vendaje o tobillera COMBINADOS con un programa de ejercicio. Los programas supervisados de ejercicio se prefieren a las modalidades pasivas. La tobillera previene recidivas. La cirugía se reserva para los que no responden al ejercicio.',
    ojo: 'Cuidado con los antiinflamatorios: bajan dolor e hinchazón pero pueden SUPRIMIR el proceso natural de reparación.',
  },
  bleakley_2010: {
    nivel: 'ECA', verificado: true,
    cita: 'Bleakley CM, O\'Connor SR, Tully MA, et al. Effect of accelerated rehabilitation on function after ankle sprain: randomised controlled trial. BMJ. 2010;340:c1964.',
    doi: '10.1136/bmj.c1964', pmid: '20457737',
    dice: 'n=101, esguinces grado 1 y 2. El ejercicio terapéutico precoz en la PRIMERA SEMANA mejoró la función frente al protocolo clásico de reposo, hielo, compresión y elevación. Sin diferencias en dolor ni hinchazón, y sin más relesiones (4% en los dos grupos).',
    ojo: 'La ventaja se vio en las semanas 1 y 2, no después. El dolor y la hinchazón no mejoraron: lo que mejoró fue la función y la actividad.',
  },

  // ── Verificadas en PubMed el 11/12/2026, una por una ──────────────────
  nazari_2019: {
    nivel: 'RS_MA', verificado: true,
    cita: 'Nazari G, Bobos P, MacDermid JC, Birmingham T. The effectiveness of instrument-assisted soft tissue mobilization in athletes, participants without extremity or spinal conditions, and individuals with upper extremity, lower extremity, and spinal conditions: a systematic review. Arch Phys Med Rehabil. 2019;100(9):1726-51.',
    doi: '10.1016/j.apmr.2019.01.017', pmid: '30797743',
    dice: 'Revisión sistemática de 9 ensayos. Concluye que la evidencia NO respalda el IASTM para mejorar dolor, función ni rango de movimiento. En 6 de los 9 ensayos no hubo diferencia clínicamente importante al agregarlo, y en 2 resultados la diferencia FAVORECIÓ al grupo sin IASTM.',
    ojo: 'Los meta-análisis se contradicen: uno de 2025 (BMC Musculoskelet Disord, DOI 10.1186/s12891-025-08492-4) da certeza moderada para dolor. No hay dosis estandarizada ni ensayos en tejido agudo.',
  },
  koc_2023: {
    nivel: 'GPC', verificado: true,
    cita: 'Koc TA Jr, Bise CG, Neville C, et al. Heel pain – plantar fasciitis: revision 2023. Clinical practice guideline. J Orthop Sports Phys Ther. 2023;53(12):CPG1-CPG39.',
    doi: '10.2519/jospt.2023.0303', pmid: '38037331',
    dice: 'Fasciopatía plantar: terapia manual con grado A, siempre combinada con ejercicio. Estiramiento de fascia y de gemelo-sóleo para alivio de 1 semana a 4 meses.',
  },
  blanpied_2017: {
    nivel: 'GPC', verificado: true,
    cita: 'Blanpied PR, Gross AR, Elliott JM, et al. Neck pain: revision 2017. Clinical practice guideline. J Orthop Sports Phys Ther. 2017;47(7):A1-A83.',
    doi: '10.2519/jospt.2017.0302', pmid: '28666405',
    dice: 'Cervicalgia: terapia manual combinada con ejercicio. En la cervicalgia crónica la guía NO la considera intervención aislada.',
  },
  jospt_aquiles_2024: {
    nivel: 'GPC', verificado: true,
    cita: 'Chimenti RL, Neville C, Houck J, Cuddeford T, Carreira D, Martin RL. Achilles pain, stiffness, and muscle power deficits: midportion Achilles tendinopathy revision 2024. Clinical practice guideline. J Orthop Sports Phys Ther. 2024;54(12):CPG1-CPG32.',
    doi: '10.2519/jospt.2024.0302', pmid: '39611662',
    dice: 'Ejercicio de carga del tendón como primera línea, sin imponer modalidad. El reposo completo NO está indicado; se sigue en actividad dentro de la tolerancia al dolor.',
  },
  kelley_2013: {
    nivel: 'GPC', verificado: true,
    cita: 'Kelley MJ, Shaffer MA, Kuhn JE, et al. Shoulder pain and mobility deficits: adhesive capsulitis. J Orthop Sports Phys Ther. 2013;43(5):A1-A31.',
    doi: '10.2519/jospt.2013.0302', pmid: '23636125',
    dice: 'Capsulitis adhesiva: movilización glenohumeral, y la intensidad del estiramiento se gradúa según la irritabilidad.',
  },
  diercks_2004: {
    nivel: 'COH', verificado: true,
    cita: 'Diercks RL, Stevens M. Gentle thawing of the frozen shoulder: a prospective study of supervised neglect versus intensive physical therapy in seventy-seven patients with frozen shoulder syndrome followed up for two years. J Shoulder Elbow Surg. 2004;13(5):499-502.',
    doi: '10.1016/j.jse.2004.03.002', pmid: '15383804',
    dice: 'En capsulitis, el ejercicio DENTRO del umbral de dolor dio 89% de buen resultado (Constant >=80) a 24 meses, contra 63% del estiramiento pasivo intenso y la movilización manual. El estiramiento agresivo en fase irritable es contraproducente.',
    ojo: 'Es un estudio prospectivo comparativo de 77 pacientes, NO aleatorizado: por eso queda en COH y no sube a ensayo. Que el resultado sea fuerte no cambia el nivel de la prueba.',
  },

  // ── Para muñeca y columna torácica, 11/12/2026 ─────────────────────────
  erickson_2019: {
    nivel: 'GPC', verificado: true,
    cita: 'Erickson M, Lawrence M, Stegink Jansen CW, Coker D, Amadio P, Cleary C. Hand pain and sensory deficits: carpal tunnel syndrome. Clinical practice guideline. J Orthop Sports Phys Ther. 2019;49(5):CPG1-CPG85.',
    doi: '10.2519/jospt.2019.0301', pmid: '31039690',
    dice: 'Existe una guía de práctica clínica dedicada al túnel carpiano, de 85 páginas, que cubre diagnóstico, examen y tratamiento fisioterapéutico del cuadro.',
    ojo: 'ACÁ SÓLO ESTÁ VERIFICADO QUE LA GUÍA EXISTE Y DE QUÉ TRATA. Las recomendaciones concretas y sus grados hay que leerlos del texto completo: no están en el resumen, así que ningún umbral de nuestro protocolo se apoya en ella todavía. Todos siguen en criterio del centro.',
  },
  cho_2017: {
    nivel: 'ECA', verificado: true,
    cita: 'Cho J, Lee E, Lee S. Upper thoracic spine mobilization and mobility exercise versus upper cervical spine mobilization and stabilization exercise in individuals with forward head posture: a randomized clinical trial. BMC Musculoskelet Disord. 2017;18(1):525.',
    doi: '10.1186/s12891-017-1889-2', pmid: '29233164',
    dice: 'Ensayo aleatorizado: movilizar la torácica alta más ejercicio de movilidad dio mejores resultados a 6 semanas en ángulo craneovertebral, extensión cervical, dolor e índice de discapacidad cervical que movilizar la cervical alta más estabilización.',
    ojo: 'Son 32 participantes y el cuadro tratado es la postura adelantada de cabeza, NO el dolor torácico. Respalda movilizar la torácica para el cuello; no respalda ninguna duración ni ningún umbral para una dorsalgia.',
  },
  kostadinovic_2020: {
    nivel: 'ECA', verificado: true,
    cita: 'Kostadinović S, Milovanović N, Jovanović J, Tomašević-Todorović S. Efficacy of the lumbar stabilization and thoracic mobilization exercise program on pain intensity and functional disability reduction in chronic low back pain patients with lumbar radiculopathy: a randomized controlled trial. J Back Musculoskelet Rehabil. 2020;33(6):897-907.',
    doi: '10.3233/BMR-201843', pmid: '32675390',
    dice: 'Ensayo aleatorizado de 80 pacientes con lumbalgia crónica y radiculopatía: agregar movilización torácica a la estabilización lumbar redujo más el dolor y la discapacidad que la estabilización sola, a 4 y a 8 semanas.',
    ojo: 'El cuadro tratado es la lumbalgia, no el dolor torácico. Lo que respalda es movilizar la torácica DENTRO de un programa lumbar de 8 semanas.',
  },
};

// ─── LA ETIQUETA DE UN NÚMERO ──────────────────────────────────────────────
// Devuelve siempre la misma forma. Sin fuente, el número es criterio del
// centro — y eso se dice, no se esconde.
export function etiquetar(claveFuente) {
  if (!claveFuente || claveFuente === 'CC') {
    return { nivel: NIVEL.CC, fuente: null, verificado: null,
      texto: 'Criterio del centro, sin respaldo publicado.' };
  }
  const f = FUENTES[claveFuente];
  if (!f) {
    return { nivel: NIVEL.CC, fuente: null, verificado: null,
      texto: `No existe la fuente "${claveFuente}". Se trata como criterio del centro hasta que se cargue.` };
  }
  const n = NIVEL[f.nivel] || NIVEL.CC;
  return {
    nivel: n, fuente: f, verificado: f.verificado,
    texto: f.dice,
    advertencia: f.ojo || null,
    enlace: f.doi ? `https://doi.org/${f.doi}` : null,
  };
}

// Cuánto pesa lo que respalda un número, para ordenar y para avisar.
export function pesoDe(claveFuente) {
  return etiquetar(claveFuente).nivel.peso;
}

// Una línea para la pantalla y el papel.
export function enUnaLinea(claveFuente) {
  const e = etiquetar(claveFuente);
  if (!e.fuente) return e.nivel.label;
  const autor = e.fuente.cita.split(/[,.]/)[0];
  const anio = (e.fuente.cita.match(/\b(19|20)\d{2}\b/) || [''])[0];
  return `${e.nivel.label} · ${autor} ${anio}${e.verificado ? '' : ' (sin verificar)'}`;
}

// Las fuentes que hacen falta confirmar antes de apoyarse fuerte en ellas.
export function sinVerificar() {
  return Object.entries(FUENTES).filter(([, f]) => !f.verificado).map(([k]) => k);
}

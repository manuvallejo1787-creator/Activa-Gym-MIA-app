// db.js — Capa de datos con fallback a estado local si Supabase no está disponible
import { useState, useEffect, useCallback, useRef } from 'react'
// La traducción de errores de guardado vive aparte para que los arneses la
// puedan probar sin arrastrar el cliente de Supabase.
import { explicarErrorDeGuardado } from './erroresDeGuardado.js'
export { explicarErrorDeGuardado }
import { supabase, isSupabaseReady } from './supabase.js'
import { aplicarBandasDeTabla } from './motor.js'

// ─── Registro de cambios de fase del método ───────────────────────────────
// POR QUÉ ES UNA FUNCIÓN DE ACÁ Y NO UN `supabase.from(...)` EN App.jsx
// Lo escribí primero en App.jsx y eslint lo cazó: `supabase` e
// `isSupabaseReady` no existen en ese archivo. Habría sido pantalla en blanco
// al tocar el botón, con el build en verde — el mismo tipo de falla que hizo
// nacer esta configuración de eslint el 21/10. La base se toca desde acá.
//
// QUÉ REGISTRA Y POR QUÉ IMPORTA
// Quién movió la fase de un cliente: la clínica automáticamente, alguien
// confirmando un alta, o a mano. Sin eso, dentro de un mes no hay forma de
// saber de dónde salió una fase — y de eso depende poder desarmar la
// automatización si resulta estar mal.
export async function registrarCambioFase(fila){
  if(!isSupabaseReady)return
  const{error}=await supabase.from('gym_fase_historial').insert({
    id:'fh_'+Date.now()+'_'+Math.random().toString(36).slice(2,7),
    fecha:new Date().toISOString(), ...fila,
  })
  // Que falle el registro NO puede impedir el cambio de fase, que es lo que el
  // profesional vino a hacer. Queda en la consola y el cambio se aplica igual.
  if(error)console.error('gym_fase_historial:',error.message)
}

export const genId = (prefix = 'id') =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2,7)}`

// ─── HOOK: Clientes del Gym ───────────────────────────────────────────────
// ─── SANEADO DE LA FICHA ANTES DE GUARDAR ──────────────────────────────────
//
// POR QUÉ: la fecha de evaluación de una clienta quedó como "262026-12-06"
// (un año de seis dígitos). Se corrigió en la base el 30/09 y VOLVIÓ. El
// formulario no era el culpable: DateInput valida y solo propaga fechas
// reales. El valor corrupto vivía en `screening_historial` — las dos
// versiones guardadas lo tenían — y volvía cada vez que la ficha se
// re-guardaba arrastrando el historial.
//
// Una fecha así no es cosmética: `new Date('262026-12-06')` es inválida y
// `toISOString()` sobre ella lanza RangeError. Una sola ficha con ese valor
// dejaba a TODOS sin app.
//
// Por eso el saneado va acá, en el único punto por donde pasan todos los
// guardados, y no en cada formulario: cubre el alta, la edición, la
// restauración de historial y cualquier camino futuro.

const FECHAS_SCREENING = ['fechaEvaluacion', 'pvfi_proxima_eval', 'fechaNac', 'proximaEval'];
// Rango plausible de cada campo, en su propia unidad. No es para validar la
// carga —el evaluador escribe lo que mide— sino para decidir si una
// TRANSFORMACIÓN del sanitizador es correcta.
//
// El caso que obligó a esto: "1,60" en talla. El sanitizador cambiaba la coma
// por punto, quedaba "1.60", pasaba el chequeo de "es un número" y se guardaba.
// La fórmula de IMC divide la talla por 100, así que leía 0,016 m y devolvía un
// IMC de seis cifras. Un metro sesenta escrito como se escribe acá se convertía
// en un dato numérico silenciosamente absurdo — peor que uno visiblemente roto,
// porque el roto aparece en la verificación y el absurdo no.
//
// Regla: si el resultado de transformar cae fuera del rango del campo, NO se
// transforma. El valor original queda como está y se ve como error.
export const RANGO_PLAUSIBLE = {
  peso: [25, 300],            // kg
  talla: [100, 230],          // cm — NO metros
  imc: [10, 60],
  pctGrasa: [3, 60],
  fcReposo: [30, 120],        // lpm
  per_cintura: [40, 200],     // cm
  per_cadera: [50, 200],
  per_cintura_escapular: [60, 180],
  per_brazo_d: [15, 60],   per_brazo_i: [15, 60],
  per_muslo_d: [25, 100],  per_muslo_i: [25, 100],
  per_pantorrilla_d: [20, 70], per_pantorrilla_i: [20, 70],
};
const ANTROPOMETRIA = Object.keys(RANGO_PLAUSIBLE);

// ¿El resultado de transformar es creíble para este campo?
// Sin rango definido se acepta: la tabla manda, no la ausencia de tabla.
const plausible = (k, txt) => {
  const r = RANGO_PLAUSIBLE[k];
  if (!r) return true;
  const n = parseFloat(txt);
  return Number.isFinite(n) && n >= r[0] && n <= r[1];
};

const sanearScreening = (sc) => {
  if (!sc || typeof sc !== 'object') return sc;
  const out = { ...sc };
  FECHAS_SCREENING.forEach(k => {
    const v = out[k];
    if (v == null || v === '') return;
    // Debe ser aaaa-mm-dd Y existir de verdad en el calendario.
    const t = String(v);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) { out[k] = ''; return; }
    const d = new Date(t + 'T12:00:00');
    if (isNaN(d.getTime())) { out[k] = ''; return; }
    // JS no rechaza "2026-02-31": lo corre al 3 de marzo. Se compara la fecha
    // resultante con la escrita para detectar esos días que no existen.
    if (d.toISOString().slice(0, 10) !== t) { out[k] = ''; return; }
    const anio = parseInt(t.slice(0, 4), 10);
    if (anio < 1900 || anio > 2100) out[k] = '';
  });
  ANTROPOMETRIA.forEach(k => {
    const v = out[k];
    if (v == null || v === '') return;
    const crudo = String(v).trim();

    // Ya es un número limpio: no se toca, ni siquiera si está fuera de rango.
    // Si el evaluador midió 24 kg, ese es el dato; el sanitizador limpia
    // basura, no corrige mediciones.
    if (/^[0-9]+\.?[0-9]*$/.test(crudo)) { out[k] = crudo; return; }

    // Coma decimal a punto. Solo si el resultado es creíble para el campo:
    // "67,85" en peso da 67.85 y se aplica; "1,60" en talla daría 1.6 cm y no.
    const conPunto = crudo.replace(',', '.');
    if (/^[0-9]+\.?[0-9]*$/.test(conPunto)) {
      if (plausible(k, conPunto)) out[k] = conPunto;
      return; // creíble o no, acá se termina: no se le aplica el recorte de abajo.
    }

    // Se limpia SOLO la basura de los extremos: "`160" -> "160".
    // Lo que separa dígitos NO se toca. Un peso "67/85" puede ser 67,85 o una
    // tensión arterial en el campo equivocado; sacarle la barra daría 6785 kg,
    // que es peor que dejarlo roto. Un dato clínico ambiguo lo resuelve una
    // persona, no una expresión regular.
    //
    // Tampoco se recorta un signo menos del inicio: "-5" -> "5" es inventar.
    if (/^[^0-9]*-/.test(crudo)) return;
    const limpio = conPunto.replace(/^[^0-9]+/, '').replace(/[^0-9]+$/, '');
    if (/^[0-9]+(\.[0-9]+)?$/.test(limpio) && plausible(k, limpio)) out[k] = limpio;
  });
  return out;
};

const sanearCliente = (c) => {
  if (!c || typeof c !== 'object') return c;
  const out = { ...c, screening: sanearScreening(c.screening) };
  // El historial también: es de donde volvía la corrupción.
  const hist = out.screening_historial ?? out.screeningHistorial;
  if (Array.isArray(hist)) {
    const limpio = hist.map(h => (h && h.screening) ? { ...h, screening: sanearScreening(h.screening) } : h);
    if ('screening_historial' in out) out.screening_historial = limpio;
    if ('screeningHistorial' in out) out.screeningHistorial = limpio;
  }
  return out;
};

// ══════════════════════════════════════════════════════════════════════════
// LA GUARDA DE DUEÑO — pérdida de datos reportada el 20/11/2026
// ══════════════════════════════════════════════════════════════════════════
// QUÉ PASABA: todo lo que se guarda acá se graba con "upsert por id": si el
// id existe, pisa esa fila; si no, crea una nueva. Las pantallas reusan el id
// del plan que tienen abierto. Si se cambia de cliente sin cerrar el plan, el
// id del plan del cliente anterior queda pegado, y al guardar el upsert PISA
// LA FILA DEL OTRO CLIENTE y el plan pasa a tener dueño nuevo.
//
// Medido en la base el 20/11: UN id de plan compartido por TRES clientas
// (Melanie como dueña, con 11 cargas del portal de Vanesa y 6 de Natalia), y
// el mismo patrón en agosto con otras dos. No era un borrado: era un robo de
// fila. Para la clienta que lo perdía, idéntico a un borrado.
//
// POR QUÉ UNA SOLA FUNCIÓN PARA LAS SEIS TABLAS
// Limpiar el id en la pantalla arregla los lugares de hoy. Esta guarda arregla
// también el que alguien agregue el mes que viene: un upsert por id que puede
// cambiar de dueño es una pistola cargada, y el precio de cerrarla es una
// consulta por guardado. Una función y no seis copias, para que el séptimo
// lugar sea una línea y no un olvido.
const verificarDueno = async (tabla, columnaDueno, id, duenoActual, queEs) => {
  if (!id || !duenoActual || !isSupabaseReady) return
  const { data: previo, error } = await supabase.from(tabla)
    .select(`id,${columnaDueno}`).eq('id', id).maybeSingle()
  if (error) throw error
  // Sin fila previa es un alta nueva, que es lo normal: no es un error.
  if (!previo || !previo[columnaDueno]) return
  if (previo[columnaDueno] !== duenoActual) {
    throw new Error(
      `Ese ${queEs} ya pertenece a otro cliente. No se guardó nada.\n\n` +
      `Pasa cuando se guarda, se cambia de cliente y se vuelve a guardar sin ` +
      `empezar uno nuevo. Tocá "Nuevo" y guardalo de nuevo: así se crea con su ` +
      `propio registro y no se le pisa el trabajo al otro cliente.`)
  }
}

export function useGymClients() {
  const [clients, setClients]   = useState([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState(null)
  const [dbMode, setDbMode]     = useState(isSupabaseReady)
  const clientsRef = useRef([])
  useEffect(() => { clientsRef.current = clients }, [clients])

  const fetchClients = useCallback(async () => {
    if (!isSupabaseReady) { setLoading(false); return }
    try {
      const { data, error: e } = await supabase
        .from('gym_clients')
        .select('*')
        .order('created_at', { ascending: false })
      if (e) throw e
      setClients((data || []).map(mapClientFromDB))
      setDbMode(true)
    } catch (e) {
      console.error('DB fetch error:', e.message)
      setError(e.message)
      setDbMode(false)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchClients()
    if (!isSupabaseReady) return
    const ch = supabase.channel('gym_clients_rt_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'gym_clients' },
        payload => {
          if (payload.eventType === 'INSERT')
            setClients(p => [mapClientFromDB(payload.new), ...p])
          if (payload.eventType === 'UPDATE')
            setClients(p => p.map(c => c.id === payload.new.id ? mapClientFromDB(payload.new) : c))
          if (payload.eventType === 'DELETE')
            setClients(p => p.filter(c => c.id !== payload.old.id))
        })
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [fetchClients])

  // IMPORTANTE — fix de sincronización multi-dispositivo (2 devices, ej.
  // clínica + gym al mismo tiempo): antes esto hacía upsert() de un objeto
  // completo que el componente había armado con `{...cliente}` capturado
  // en el momento en que se abrió el formulario/wizard. Si ese formulario
  // quedaba abierto un rato y OTRO dispositivo modificaba ese mismo cliente
  // mientras tanto, al guardar acá se pisaba silenciosamente ese cambio
  // ajeno con la copia vieja. Ahora se mergea sobre el estado local más
  // fresco (que la suscripción realtime mantiene al día en segundos) antes
  // de persistir, así solo se sobreescriben los campos que este dispositivo
  // realmente tocó. Esto reduce la ventana de conflicto de "lo que duró el
  // formulario abierto" a "la latencia de la suscripción realtime" (~1seg).
  // No es un CRDT: si dos dispositivos tocan el MISMO campo en el mismo
  // segundo, gana el último — pero el escenario reportado (se borra info
  // cargada por el otro dispositivo) era mucho más amplio que eso y con
  // esto queda resuelto.
  const saveClient = useCallback(async (client) => {
    const fresh = clientsRef.current.find(x => x.id === client.id)
    const merged = sanearCliente(fresh ? { ...fresh, ...client } : client)
    setClients(prev => fresh ? prev.map(x => x.id === client.id ? merged : x) : [merged, ...prev])
    if (dbMode && isSupabaseReady) {
      const { error: e } = await supabase
        .from('gym_clients')
        .upsert(mapClientToDB(merged), { onConflict: 'id' })
      if (e) throw e
    }
  }, [dbMode])

  const deleteClient = useCallback(async (id) => {
    if (dbMode && isSupabaseReady) {
      const { error: e } = await supabase.from('gym_clients').delete().eq('id', id)
      if (e) throw e
    } else {
      setClients(p => p.filter(c => c.id !== id))
    }
  }, [dbMode])

  const updateClient = useCallback(async (id, updates) => {
    if (dbMode && isSupabaseReady) {
      const { error: e } = await supabase
        .from('gym_clients')
        .update(mapClientUpdatesToDB(updates))
        .eq('id', id)
      if (e) throw e
    } else {
      setClients(p => p.map(c => c.id === id ? { ...c, ...updates } : c))
    }
  }, [dbMode])

  return { clients, loading, error, dbMode, saveClient, deleteClient, updateClient, refetch: fetchClients }
}

// ─── HOOK: Pacientes FisioActiva ──────────────────────────────────────────
export function useFisioPacientes() {
  const [pacientes, setPacientes] = useState([])
  const [loading, setLoading]    = useState(true)
  const [error, setError]        = useState(null)
  const [dbMode, setDbMode]      = useState(isSupabaseReady)
  const pacientesRef = useRef([])
  useEffect(() => { pacientesRef.current = pacientes }, [pacientes])

  const fetchPacientes = useCallback(async () => {
    if (!isSupabaseReady) { setLoading(false); return }
    try {
      const [{ data: pacs, error: e1 }, { data: evals, error: e2 }] = await Promise.all([
        supabase.from('fisio_pacientes').select('*').order('created_at', { ascending: false }),
        supabase.from('fisio_evaluaciones').select('*').order('created_at', { ascending: true }),
      ])
      if (e1) throw e1
      if (e2) throw e2
      const combined = (pacs || []).map(p => ({
        ...mapPacienteFromDB(p),
        evaluaciones: (evals || []).filter(e => e.paciente_id === p.id).map(mapEvalFromDB),
      }))
      setPacientes(combined)
      setDbMode(true)
    } catch (e) {
      console.error('DB fetch pacientes:', e.message)
      setError(e.message)
      setDbMode(false)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchPacientes()
    if (!isSupabaseReady) return
    const ch1 = supabase.channel('fisio_pac_rt_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fisio_pacientes' },
        () => fetchPacientes()).subscribe()
    const ch2 = supabase.channel('fisio_eval_rt_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fisio_evaluaciones' },
        () => fetchPacientes()).subscribe()
    return () => { supabase.removeChannel(ch1); supabase.removeChannel(ch2) }
  }, [fetchPacientes])

  const savePaciente = useCallback(async (p) => {
    const fresh = pacientesRef.current.find(x => x.id === p.id)
    // evaluaciones nunca se tocan acá — las administra saveEvaluacion (upsert por fila).
    // Si p trajera un array de evaluaciones viejo (capturado al abrir el form), no debe pisar el actual.
    const merged = fresh ? { ...fresh, ...p, evaluaciones: fresh.evaluaciones } : { ...p, evaluaciones: p.evaluaciones||[] }
    setPacientes(prev => fresh ? prev.map(x => x.id === p.id ? merged : x) : [merged, ...prev])
    if (dbMode && isSupabaseReady) {
      const { error: e } = await supabase
        .from('fisio_pacientes')
        .upsert(mapPacienteToDB(merged), { onConflict: 'id' })
      if (e) throw e
    }
  }, [dbMode])

  const deletePaciente = useCallback(async (id) => {
    if (dbMode && isSupabaseReady) {
      const { error: e } = await supabase.from('fisio_pacientes').delete().eq('id', id)
      if (e) throw e
    } else {
      setPacientes(p => p.filter(x => x.id !== id))
    }
  }, [dbMode])

  const saveEvaluacion = useCallback(async (pacienteId, eval_) => {
    if (dbMode && isSupabaseReady) {
      const { error: e } = await supabase
        .from('fisio_evaluaciones')
        .upsert(mapEvalToDB(pacienteId, eval_), { onConflict: 'id' })
      if (e) throw e
    } else {
      setPacientes(prev => prev.map(p => {
        if (p.id !== pacienteId) return p
        const exists = p.evaluaciones.find(e => e.id === eval_.id)
        return {
          ...p,
          evaluaciones: exists
            ? p.evaluaciones.map(e => e.id === eval_.id ? eval_ : e)
            : [...p.evaluaciones, eval_]
        }
      }))
    }
  }, [dbMode])

  return { pacientes, loading, error, dbMode, savePaciente, deletePaciente, saveEvaluacion, refetch: fetchPacientes }
}

// ─── MAPPERS: DB → App ────────────────────────────────────────────────────
function mapClientFromDB(r) {
  return {
    id: r.id, nombre: r.nombre||'', apellido: r.apellido||'',
    documento: r.documento||'', celular: r.celular||'',
    nivel: r.nivel||'activa', semaforo: r.semaforo||'pendiente',
    restricciones: r.restricciones||'',
    restricciones_flags: r.restricciones_flags||{impacto:false,overhead:false,cargaAxial:false},
    objetivo: r.objetivo||'', criterios_personalizados: r.criterios_personalizados||[],
    fechaIngreso: r.fecha_ingreso||'', fechaEval: r.fecha_eval||'',
    notasInternas: r.notas_internas||'', screeningCompleto: r.screening_completo||false,
    screening: r.screening||{}, fisio_pacienteId: r.fisio_paciente_id||null,
    screeningHistorial: r.screening_historial||[],
    periodizacion: r.periodizacion||'',
    periodizacionInicio: r.periodizacion_inicio||'',
    periodizacionFin: r.periodizacion_fin||'',
    periodizacionSnapshotInicio: r.periodizacion_snapshot_inicio||null,
    periodizacionesHistorial: r.periodizaciones_historial||[],
    portal_token: r.portal_token||'',
    criterios_avance_estado: r.criterios_avance_estado||{},
    // La otra mitad del bug de la baja: tampoco se leían. Incluso si el
    // upsert los hubiera guardado, al recargar llegaban como undefined y
    // `activo !== false` daba true, así que todos aparecían activos.
    activo: r.activo !== false,
    baja_fecha: r.baja_fecha||'',
    baja_motivo: r.baja_motivo||'',
  }
}
function mapClientToDB(c) {
  return {
    id: c.id, nombre: c.nombre, apellido: c.apellido,
    documento: c.documento||null, celular: c.celular||null,
    nivel: c.nivel||'activa', semaforo: c.semaforo||'pendiente',
    restricciones: c.restricciones||'',
    restricciones_flags: c.restricciones_flags||{impacto:false,overhead:false,cargaAxial:false},
    objetivo: c.objetivo||'', criterios_personalizados: c.criterios_personalizados||[],
    fecha_ingreso: c.fechaIngreso||null, fecha_eval: c.fechaEval||null,
    notas_internas: c.notasInternas||'', screening_completo: c.screeningCompleto||false,
    screening: c.screening||{}, fisio_paciente_id: c.fisio_pacienteId||null,
    screening_historial: c.screeningHistorial||[],
    periodizacion: c.periodizacion||'',
    periodizacion_inicio: c.periodizacionInicio||null,
    periodizacion_fin: c.periodizacionFin||null,
    periodizacion_snapshot_inicio: c.periodizacionSnapshotInicio||null,
    periodizaciones_historial: c.periodizacionesHistorial||[],
    criterios_avance_estado: c.criterios_avance_estado||{},
    // LA BAJA NO SE GUARDABA. Estos tres campos existen en gym_clients con
    // sus tipos correctos (boolean default true, date, text) pero no estaban
    // en el mapper, así que el upsert nunca los mandaba: el estado local se
    // actualizaba, la ficha desaparecía un instante, y al refrescar el cliente
    // volvía activo. Verificado en la base: 74 clientes, 0 dados de baja.
    // Cada baja hecha desde la app se perdió.
    //
    // `!== false` y no `|| true`: un cliente viejo sin el campo tiene que
    // quedar activo, pero un false explícito tiene que viajar como false.
    activo: c.activo !== false,
    baja_fecha: c.baja_fecha || null,       // columna date: '' la rechaza
    baja_motivo: c.baja_motivo || '',
    ...(c.portal_token?{portal_token:c.portal_token}:{}),
  }
}
function mapClientUpdatesToDB(u) {
  const m={}
  if(u.nivel!==undefined)              m.nivel=u.nivel
  if(u.semaforo!==undefined)           m.semaforo=u.semaforo
  if(u.restricciones!==undefined)      m.restricciones=u.restricciones
  if(u.restricciones_flags!==undefined)m.restricciones_flags=u.restricciones_flags
  if(u.fechaEval!==undefined)          m.fecha_eval=u.fechaEval
  if(u.screeningCompleto!==undefined)  m.screening_completo=u.screeningCompleto
  if(u.notasInternas!==undefined)      m.notas_internas=u.notasInternas
  if(u.objetivo!==undefined)           m.objetivo=u.objetivo
  if(u.portal_token!==undefined)       m.portal_token=u.portal_token
  return m
}
function mapPacienteFromDB(r) {
  return {
    id:r.id, nombre:r.nombre||'', apellido:r.apellido||'',
    documento:r.documento||'', celular:r.celular||'', email:r.email||'',
    fechaNac:r.fecha_nac||'', genero:r.genero||'',
    region:r.region||'lumbar', derivadoPor:r.derivado_por||'',
    gym_clienteId:r.gym_cliente_id||null, notas:r.notas||'',
    activo:r.activo!==false, evaluaciones:[],
    sesionesContratadas:r.sesiones_contratadas??'',
  }
}
function mapPacienteToDB(p) {
  return {
    id:p.id, nombre:p.nombre, apellido:p.apellido,
    documento:p.documento||null, celular:p.celular||null, email:p.email||null,
    fecha_nac:p.fechaNac||null, genero:p.genero||null,
    region:p.region||'lumbar', derivado_por:p.derivadoPor||null,
    gym_cliente_id:p.gym_clienteId||null, notas:p.notas||'', activo:p.activo!==false,
    sesiones_contratadas:p.sesionesContratadas===''?null:(p.sesionesContratadas??null),
  }
}
function mapEvalFromDB(r) {
  return { id:r.id, fecha:r.fecha||'', tipo:r.tipo||'inicial',
    region:r.region||'lumbar', evaluador:r.evaluador||'', fase:r.fase||'restaura',
    objetivo:r.objetivo||'', eva_reposo:r.eva_reposo||'',
    diagnosticoPT:r.diagnostico_pt||'', plan:r.plan||'',
    criterios_personalizados:r.criterios_personalizados||[],
    ...(r.data||{}),
  }
}
function mapEvalToDB(pacienteId, ev) {
  const { id,fecha,tipo,region,evaluador,fase,objetivo,eva_reposo,
          diagnosticoPT,plan,criterios_personalizados,...rest } = ev
  return {
    id: id||genId('eval'), paciente_id:pacienteId,
    fecha:fecha||new Date().toISOString().split('T')[0],
    tipo:tipo||'inicial', region:region||'lumbar',
    evaluador:evaluador||null, fase:fase||'restaura',
    objetivo:objetivo||null, eva_reposo:eva_reposo||null,
    diagnostico_pt:diagnosticoPT||null, plan:plan||null,
    criterios_personalizados:criterios_personalizados||[],
    data:{...rest,eva_reposo,objetivo,diagnosticoPT,plan},
  }
}

// ─── HOOK: Ejercicios (base de datos de ejercicios) ──────────────────────
export function useEjercicios(initialExercises=[]) {
  const [exs, setExs]     = useState(initialExercises)
  const [loading, setLoading] = useState(true)
  const [dbMode, setDbMode]   = useState(isSupabaseReady)
  // Si el canal de Realtime no logra suscribirse, esto queda en false y la
  // pantalla puede avisarlo. Antes el .subscribe() no miraba su resultado:
  // el websocket podía no establecerse nunca y nadie se enteraba.
  const [rtOk, setRtOk]       = useState(null)

  const fetchEjercicios = useCallback(async () => {
    if (!isSupabaseReady) {
      setExs(initialExercises)
      setLoading(false)
      return
    }
    try {
      const { data, error } = await supabase
        .from('ejercicios')
        .select('*')
        .order('bloque', { ascending: true })
      if (error) throw error

      if (data && data.length > 0) {
        // DB has exercises — use them
        setExs(data.map(mapEjFromDB))
        setDbMode(true)
      } else {
        // DB empty — seed with initial exercises
        const rows = initialExercises.map(mapEjToDB)
        const { error: insertError } = await supabase
          .from('ejercicios')
          .upsert(rows, { onConflict: 'id' })
        if (insertError) throw insertError
        setExs(initialExercises)
        setDbMode(true)
        console.log('✅ Ejercicios iniciales cargados en Supabase:', rows.length)
      }
    } catch (e) {
      console.error('DB ejercicios error:', e.message)
      setExs(initialExercises)
      setDbMode(false)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchEjercicios()
    if (!isSupabaseReady) return
    const ch = supabase.channel('ejercicios_rt_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ejercicios' },
        payload => {
          // El INSERT dedupe por id: ahora el guardado también actualiza la
          // lista por su cuenta, así que el eco de Realtime llega cuando el
          // ejercicio YA está. Sin este chequeo aparecería dos veces.
          if (payload.eventType === 'INSERT')
            setExs(p => p.some(e => e.id === payload.new.id)
              ? p.map(e => e.id === payload.new.id ? mapEjFromDB(payload.new) : e)
              : [...p, mapEjFromDB(payload.new)])
          if (payload.eventType === 'UPDATE')
            setExs(p => p.map(e => e.id === payload.new.id ? mapEjFromDB(payload.new) : e))
          if (payload.eventType === 'DELETE')
            setExs(p => p.filter(e => e.id !== payload.old.id))
        })
      .subscribe(estado => {
        setRtOk(estado === 'SUBSCRIBED')
        if (estado !== 'SUBSCRIBED')
          console.warn('Realtime ejercicios:', estado, '— la lista se actualiza igual, sin tiempo real')
      })
    return () => supabase.removeChannel(ch)
  }, [fetchEjercicios])

  // Guardar NO puede depender de que vuelva el evento de Realtime.
  //
  // POR QUÉ
  // Antes esta función escribía en Supabase y no tocaba `exs`: la pantalla se
  // actualizaba sólo si llegaba el postgres_changes por websocket. Cuando ese
  // websocket no se establece —red que bloquea wss, pestaña suspendida, canal
  // que falla el subscribe— el ejercicio queda guardado y la lista no cambia.
  // El usuario ve que no pasó nada y vuelve a guardar, y como el id nuevo se
  // genera en cada alta, el segundo intento crea OTRO registro. En la tabla
  // quedaron los duplicados a 3 minutos de distancia que lo prueban:
  // "Face pull isometrico con banda" (04/09 02:34 y 02:37) y "Sentadilla
  // bulgara ipsilateral" (30/05 07:35 y 07:38).
  //
  // Ahora la lista se actualiza DESPUÉS de que la escritura confirmó —nunca se
  // muestra algo que no se guardó— y Realtime pasa a ser confirmación
  // redundante en lugar del único camino.
  const saveEjercicio = useCallback(async (ex) => {
    if (dbMode && isSupabaseReady) {
      const { error } = await supabase
        .from('ejercicios')
        .upsert(mapEjToDB(ex), { onConflict: 'id' })
      if (error) throw error
    }
    setExs(p => p.some(e => e.id === ex.id)
      ? p.map(e => e.id === ex.id ? ex : e)
      : [...p, ex])
  }, [dbMode])

  const deleteEjercicio = useCallback(async (id) => {
    if (dbMode && isSupabaseReady) {
      const { error } = await supabase.from('ejercicios').delete().eq('id', id)
      if (error) throw error
    }
    setExs(p => p.filter(e => e.id !== id))
  }, [dbMode])

  return { exs, loading, dbMode, rtOk, saveEjercicio, deleteEjercicio, setExs }
}

function mapEjFromDB(r) {
  return {
    id: r.id, nombre: r.nombre||'', bloque: r.bloque||'movilidad',
    musculos: r.musculos||'', contraccion: r.contraccion||'',
    patron: r.patron||'', nivel: r.nivel||'Principiante',
    equipo: r.equipo||'', regresion: r.regresion||'', progresion: r.progresion||'',
    mediaUrl: r.media_url||'', mediaTipo: r.media_tipo||'imagen',
    mediaDesc: r.media_desc||'', custom: r.custom||false,
  }
}
function mapEjToDB(e) {
  return {
    id: e.id, nombre: e.nombre, bloque: e.bloque,
    musculos: e.musculos||'', contraccion: e.contraccion||'',
    patron: e.patron||'', nivel: e.nivel||'Principiante',
    equipo: e.equipo||'', regresion: e.regresion||'', progresion: e.progresion||'',
    media_url: e.mediaUrl||'', media_tipo: e.mediaTipo||'imagen',
    media_desc: e.mediaDesc||'', custom: e.custom||false,
  }
}

// ─── HOOK: Tests de Fuerza Máxima ─────────────────────────────────────────
export function useFuerzaTests(clientId) {
  const [tests,setTests]=useState([])
  const [loading,setLoading]=useState(true)
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady||!clientId){setLoading(false);return}
    try{
      const{data,error}=await supabase.from('fuerza_tests').select('*').eq('gym_client_id',clientId).order('fecha',{ascending:false})
      if(error)throw error
      setTests(data||[])
    }catch(e){console.error('fuerza_tests:',e.message)}
    finally{setLoading(false)}
  },[clientId])
  useEffect(()=>{
    fetch()
    if(!isSupabaseReady||!clientId)return
    const ch=supabase.channel('ft_'+clientId+'_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'fuerza_tests',filter:`gym_client_id=eq.${clientId}`},()=>fetch())
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetch,clientId])
  const saveTest=useCallback(async(t)=>{
    if(!clientId) throw new Error('No hay cliente seleccionado')
    const toSave={...t, gym_client_id:clientId}
    if(isSupabaseReady){
      await verificarDueno('fuerza_tests','gym_client_id',t?.id,clientId,'test')
      const{error}=await supabase.from('fuerza_tests').upsert(toSave,{onConflict:'id'})
      if(error) throw error
      await fetch() // refetch to update UI immediately
    } else {
      setTests(p=>p.find(x=>x.id===t.id)?p.map(x=>x.id===t.id?toSave:x):[toSave,...p])
    }
  },[clientId, fetch])
  const deleteTest=useCallback(async(id)=>{
    if(isSupabaseReady)await supabase.from('fuerza_tests').delete().eq('id',id)
    else setTests(p=>p.filter(x=>x.id!==id))
  },[])
  return{tests,loading,saveTest,deleteTest,refetch:fetch}
}

// ─── HOOK: Planes de Periodización ────────────────────────────────────────
export function usePlanesCliente(clientId) {
  const [planes,setPlanes]=useState([])
  const [loading,setLoading]=useState(true)
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady||!clientId){setLoading(false);return}
    try{
      const{data,error}=await supabase.from('planes_periodizacion').select('*').eq('gym_client_id',clientId).order('created_at',{ascending:false})
      if(error)throw error
      setPlanes(data||[])
    }catch(e){console.error('planes:',e.message)}
    finally{setLoading(false)}
  },[clientId])
  useEffect(()=>{
    fetch()
    if(!isSupabaseReady||!clientId)return
    const ch=supabase.channel('planes_'+clientId+'_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'planes_periodizacion',filter:`gym_client_id=eq.${clientId}`},()=>fetch())
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetch,clientId])
  const savePlan=useCallback(async(p)=>{
    if(isSupabaseReady){
      await verificarDueno('planes_periodizacion','gym_client_id',p?.id,clientId,'plan de periodización')
      const{error}=await supabase.from('planes_periodizacion').upsert({...p,gym_client_id:clientId},{onConflict:'id'})
      if(error)throw error
    }
    else setPlanes(p2=>p2.find(x=>x.id===p.id)?p2.map(x=>x.id===p.id?p:x):[p,...p2])
  },[clientId])
  const deletePlan=useCallback(async(id)=>{
    if(isSupabaseReady)await supabase.from('planes_periodizacion').delete().eq('id',id)
    else setPlanes(p=>p.filter(x=>x.id!==id))
  },[])
  return{planes,loading,savePlan,deletePlan,refetch:fetch}
}

// ─── HOOK: Registro de Planes del Constructor (gym_planes) ────────────────
export function useGymPlanes(clientId) {
  const [gymPlanes,setGymPlanes]=useState([])
  const [loading,setLoading]=useState(true)
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady||!clientId){setGymPlanes([]);setLoading(false);return}
    try{
      const{data,error}=await supabase.from('gym_planes').select('*').eq('gym_client_id',clientId).order('created_at',{ascending:false})
      if(error)throw error
      setGymPlanes(data||[])
    }catch(e){console.error('gym_planes:',e.message)}
    finally{setLoading(false)}
  },[clientId])
  useEffect(()=>{
    fetch()
    if(!isSupabaseReady||!clientId)return
    const ch=supabase.channel('gymplanes_'+clientId+'_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'gym_planes',filter:`gym_client_id=eq.${clientId}`},()=>fetch())
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetch,clientId])
  const savePlan=useCallback(async(p)=>{
    if(!clientId)throw new Error('No hay cliente seleccionado')
    const toSave={...p,gym_client_id:clientId,updated_at:new Date().toISOString()}
    if(isSupabaseReady){
      await verificarDueno('gym_planes','gym_client_id',p?.id,clientId,'plan')
      const{error}=await supabase.from('gym_planes').upsert(toSave,{onConflict:'id'})
      if(error)throw error
      await fetch()
    } else setGymPlanes(a=>a.find(x=>x.id===p.id)?a.map(x=>x.id===p.id?toSave:x):[toSave,...a])
    return toSave
  },[clientId,fetch])
  const deletePlan=useCallback(async(id)=>{
    if(isSupabaseReady)await supabase.from('gym_planes').delete().eq('id',id)
    else setGymPlanes(a=>a.filter(x=>x.id!==id))
  },[])
  return{gymPlanes,loading,savePlan,deletePlan,refetch:fetch}
}

// ─── HOOK: Alimentos personalizados (alimentos_custom) ─────────────────────
export function useAlimentosCustom() {
  const [alimentosCustom,setAlimentosCustom]=useState([])
  const [loading,setLoading]=useState(true)
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady){setAlimentosCustom([]);setLoading(false);return}
    try{
      const{data,error}=await supabase.from('alimentos_custom').select('*').order('created_at',{ascending:true})
      if(error)throw error
      setAlimentosCustom((data||[]).map(r=>({
        id:r.id,nombre:r.nombre,categoria:r.categoria,porcion_ref:r.porcion_ref,
        proteinas:r.proteinas,carbos:r.carbos,grasas:r.grasas,fibra:r.fibra,calorias:r.calorias,
        tiene_unidad:r.tiene_unidad||false,nombre_unidad:r.nombre_unidad||'',gramos_por_unidad:r.gramos_por_unidad||null,
        micro1:{nombre:r.micro1_nombre||'',valor:r.micro1_valor||0,unidad:r.micro1_unidad||'mg'},
        micro2:{nombre:r.micro2_nombre||'',valor:r.micro2_valor||0,unidad:r.micro2_unidad||'mg'},
        custom:true,
      })))
    }catch(e){console.error('alimentos_custom:',e.message)}
    finally{setLoading(false)}
  },[])
  useEffect(()=>{
    fetch()
    if(!isSupabaseReady)return
    const ch=supabase.channel('alimcustom_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'alimentos_custom'},()=>fetch())
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetch])
  const saveAlimento=useCallback(async(al)=>{
    const row={
      id:al.id,nombre:al.nombre,categoria:al.categoria,porcion_ref:al.porcion_ref,
      proteinas:al.proteinas,carbos:al.carbos,grasas:al.grasas,fibra:al.fibra,calorias:al.calorias,
      tiene_unidad:!!al.tiene_unidad,nombre_unidad:al.nombre_unidad||'',gramos_por_unidad:al.tiene_unidad?(al.gramos_por_unidad||null):null,
      micro1_nombre:al.micro1?.nombre||'',micro1_valor:al.micro1?.valor||0,micro1_unidad:al.micro1?.unidad||'mg',
      micro2_nombre:al.micro2?.nombre||'',micro2_valor:al.micro2?.valor||0,micro2_unidad:al.micro2?.unidad||'mg',
      updated_at:new Date().toISOString(),
    };
    if(isSupabaseReady){
      const{error}=await supabase.from('alimentos_custom').upsert(row,{onConflict:'id'})
      if(error)throw error
      await fetch()
    }else setAlimentosCustom(p=>[...p,al])
  },[fetch])
  const deleteAlimento=useCallback(async(id)=>{
    if(isSupabaseReady)await supabase.from('alimentos_custom').delete().eq('id',id)
    else setAlimentosCustom(p=>p.filter(a=>a.id!==id))
  },[])
  return{alimentosCustom,loading,saveAlimento,deleteAlimento,refetch:fetch}
}

// ─── HOOK: Ejercicios personalizados de fuerza (fuerza_tests_custom) ──────
export function useCustomTests(clientId) {
  const [customRows,setCustomRows]=useState([])
  const [loading,setLoading]=useState(true)
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady||!clientId){setCustomRows([]);setLoading(false);return}
    try{
      const{data,error}=await supabase.from('fuerza_tests_custom').select('*').eq('gym_client_id',clientId).order('slot',{ascending:true})
      if(error)throw error
      setCustomRows(data||[])
    }catch(e){console.error('fuerza_tests_custom:',e.message)}
    finally{setLoading(false)}
  },[clientId])
  useEffect(()=>{
    fetch()
    if(!isSupabaseReady||!clientId)return
    const ch=supabase.channel('fcustom_'+clientId+'_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'fuerza_tests_custom',filter:`gym_client_id=eq.${clientId}`},()=>fetch())
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetch,clientId])
  // items: array de hasta 3 {nombre,patron,protocolo}. Se asignan a slots ct1/ct2/ct3.
  const saveCustom=useCallback(async(items)=>{
    if(!clientId)return
    const slots=['ct1','ct2','ct3']
    if(isSupabaseReady){
      for(let i=0;i<slots.length;i++){
        const slot=slots[i];const it=items[i]
        const rid=`${clientId}__${slot}`
        if(it&&it.nombre&&it.nombre.trim()){
          await verificarDueno('fuerza_tests_custom','gym_client_id',rid,clientId,'test personalizado')
          await supabase.from('fuerza_tests_custom').upsert({id:rid,gym_client_id:clientId,slot,nombre:it.nombre.trim(),patron:it.patron||'',protocolo:it.protocolo||'',updated_at:new Date().toISOString()},{onConflict:'id'})
        }else{
          await supabase.from('fuerza_tests_custom').delete().eq('id',rid)
        }
      }
      await fetch()
    }else{
      setCustomRows(items.filter(t=>t&&t.nombre).map((t,i)=>({id:`${clientId}__ct${i+1}`,gym_client_id:clientId,slot:'ct'+(i+1),nombre:t.nombre,patron:t.patron||'',protocolo:t.protocolo||''})))
    }
  },[clientId,fetch])
  return{customRows,loading,saveCustom,refetch:fetch}
}

// ─── HOOK: Registros de ejecución real (ejecucion_registros) ──────────────
export function useEjecucion(planId) {
  const [registros,setRegistros]=useState([])
  const [loading,setLoading]=useState(true)
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady||!planId){setRegistros([]);setLoading(false);return}
    try{
      const{data,error}=await supabase.from('ejecucion_registros').select('*').eq('plan_id',planId).order('semana',{ascending:true})
      if(error)throw error
      setRegistros(data||[])
    }catch(e){console.error('ejecucion_registros:',e.message)}
    finally{setLoading(false)}
  },[planId])
  useEffect(()=>{
    fetch()
    if(!isSupabaseReady||!planId)return
    const ch=supabase.channel('ejec_'+planId+'_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'ejecucion_registros',filter:`plan_id=eq.${planId}`},()=>fetch())
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetch,planId])
  return{registros,loading,refetch:fetch}
}

// ─── HOOK: Registro de Planes de Nutrición (gym_planes_nutricion) ─────────
export function useNutricionPlanes(clientId) {
  const [nutriPlanes,setNutriPlanes]=useState([])
  const [loading,setLoading]=useState(true)
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady||!clientId){setNutriPlanes([]);setLoading(false);return}
    try{
      const{data,error}=await supabase.from('gym_planes_nutricion').select('*').eq('gym_client_id',clientId).order('created_at',{ascending:false})
      if(error)throw error
      setNutriPlanes(data||[])
    }catch(e){console.error('gym_planes_nutricion:',e.message)}
    finally{setLoading(false)}
  },[clientId])
  useEffect(()=>{
    fetch()
    if(!isSupabaseReady||!clientId)return
    const ch=supabase.channel('nutriplanes_'+clientId+'_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'gym_planes_nutricion',filter:`gym_client_id=eq.${clientId}`},()=>fetch())
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetch,clientId])
  const savePlan=useCallback(async(p)=>{
    if(!clientId)throw new Error('No hay cliente seleccionado')
    const toSave={...p,gym_client_id:clientId,updated_at:new Date().toISOString()}
    if(isSupabaseReady){
      await verificarDueno('gym_planes_nutricion','gym_client_id',p?.id,clientId,'plan de nutrición')
      const{error}=await supabase.from('gym_planes_nutricion').upsert(toSave,{onConflict:'id'})
      if(error)throw error
      await fetch()
    } else setNutriPlanes(a=>a.find(x=>x.id===p.id)?a.map(x=>x.id===p.id?toSave:x):[toSave,...a])
    return toSave
  },[clientId,fetch])
  const deletePlan=useCallback(async(id)=>{
    if(isSupabaseReady)await supabase.from('gym_planes_nutricion').delete().eq('id',id)
    else setNutriPlanes(a=>a.filter(x=>x.id!==id))
  },[])
  return{nutriPlanes,loading,savePlan,deletePlan,refetch:fetch}
}

// ─── HOOK: Base de conocimiento de la IA (ia_conocimiento) ────────────────
export function useIAConocimiento() {
  const [reglas,setReglas]=useState([])
  const [loading,setLoading]=useState(true)
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady){setLoading(false);return}
    try{
      const{data,error}=await supabase.from('ia_conocimiento').select('*').order('created_at',{ascending:true})
      if(error)throw error
      setReglas(data||[])
    }catch(e){console.error('ia_conocimiento:',e.message)}
    finally{setLoading(false)}
  },[])
  useEffect(()=>{
    fetch()
    if(!isSupabaseReady)return
    const ch=supabase.channel('iaconoc_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'ia_conocimiento'},()=>fetch())
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetch])
  const saveRegla=useCallback(async(r)=>{
    if(isSupabaseReady){const{error}=await supabase.from('ia_conocimiento').upsert(r,{onConflict:'id'});if(error)throw error;await fetch()}
    else setReglas(a=>a.find(x=>x.id===r.id)?a.map(x=>x.id===r.id?r:x):[...a,r])
  },[fetch])
  const deleteRegla=useCallback(async(id)=>{
    if(isSupabaseReady)await supabase.from('ia_conocimiento').delete().eq('id',id)
    else setReglas(a=>a.filter(x=>x.id!==id))
  },[])
  return{reglas,loading,saveRegla,deleteRegla,refetch:fetch}
}

// ─── HOOK: Sesiones Clínicas ──────────────────────────────────────────────
export function useSesionesClinicas(pacienteId) {
  const [sesiones,setSesiones]=useState([])
  const [loading,setLoading]=useState(true)
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady||!pacienteId){setLoading(false);return}
    try{
      const{data,error}=await supabase.from('sesiones_clinicas').select('*').eq('paciente_id',pacienteId).order('fecha',{ascending:false})
      if(error)throw error
      setSesiones(data||[])
    }catch(e){console.error('sesiones_clinicas:',e.message);setSesiones([])}
    finally{setLoading(false)}
  },[pacienteId])
  useEffect(()=>{
    fetch()
    if(!isSupabaseReady||!pacienteId)return
    const ch=supabase.channel('sc_'+pacienteId+'_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'sesiones_clinicas',filter:`paciente_id=eq.${pacienteId}`},()=>fetch())
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetch,pacienteId])
  const saveSesion=useCallback(async(s)=>{
    if(!pacienteId)throw new Error('Sin paciente')
    const toSave={...s,paciente_id:pacienteId}
    if(isSupabaseReady){
      await verificarDueno('sesiones_clinicas','paciente_id',toSave?.id,toSave?.paciente_id,'sesión clínica')
      const{error}=await supabase.from('sesiones_clinicas').upsert(toSave,{onConflict:'id'})
      if(error)throw error
      await fetch()
    }
    else setSesiones(p=>p.find(x=>x.id===s.id)?p.map(x=>x.id===s.id?toSave:x):[toSave,...p])
  },[pacienteId,fetch])
  const deleteSesion=useCallback(async(id)=>{
    if(isSupabaseReady)await supabase.from('sesiones_clinicas').delete().eq('id',id)
    else setSesiones(p=>p.filter(x=>x.id!==id))
  },[])
  return{sesiones,loading,saveSesion,deleteSesion}
}

// ─── HOOK: Todas las sesiones clínicas (todos los pacientes) ──────────────
// Para el dashboard de KPIs, que necesita agregados (sesiones restantes,
// conteos) sin poder llamar useSesionesClinicas por-paciente en un loop
// (eso sí rompería las Reglas de Hooks — cantidad de hooks variable).
export function useTodasSesionesClinicas() {
  const [sesiones,setSesiones]=useState([])
  const [loading,setLoading]=useState(true)
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady){setLoading(false);return}
    try{
      const{data,error}=await supabase.from('sesiones_clinicas').select('*')
      if(error)throw error
      setSesiones(data||[])
    }catch(e){console.error('sesiones_clinicas (todas):',e.message);setSesiones([])}
    finally{setLoading(false)}
  },[])
  useEffect(()=>{
    fetch()
    if(!isSupabaseReady)return
    const ch=supabase.channel('sc_todas_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'sesiones_clinicas'},()=>fetch())
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetch])
  return{sesiones,loading}
}

// ─── HOOK: Protocolos Rehab Custom ────────────────────────────────────────
export function useRehabProtocolos() {
  const [protocolos,setProtocolos]=useState([])
  const [loading,setLoading]=useState(true)
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady){setLoading(false);return}
    try{
      const{data,error}=await supabase.from('rehab_ejercicios_custom').select('*').order('created_at',{ascending:false})
      if(error)throw error
      setProtocolos(data||[])
    }catch(e){console.error('rehab_custom:',e.message);setProtocolos([])}
    finally{setLoading(false)}
  },[])
  useEffect(()=>{
    fetch()
    if(!isSupabaseReady)return
    const ch=supabase.channel('rehab_c_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'rehab_ejercicios_custom'},()=>fetch())
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetch])
  const saveEjercicio=useCallback(async(ej)=>{
    if(isSupabaseReady){const{error}=await supabase.from('rehab_ejercicios_custom').upsert(ej,{onConflict:'id'});if(error)throw error;await fetch()}
    else setProtocolos(p=>p.find(x=>x.id===ej.id)?p.map(x=>x.id===ej.id?ej:x):[ej,...p])
  },[fetch])
  const deleteEjercicio=useCallback(async(id)=>{
    if(isSupabaseReady)await supabase.from('rehab_ejercicios_custom').delete().eq('id',id)
    else setProtocolos(p=>p.filter(x=>x.id!==id))
  },[])
  return{protocolos,loading,saveEjercicio,deleteEjercicio}
}

// ─── HOOK: Configuración del Centro (marca, logo, color) ──────────────────
// Antes esto era un useState local respaldado en localStorage — cambios
// hechos en un dispositivo nunca se veían en otro. Ahora es una fila única
// en Supabase con realtime, igual patrón que gym_clients. Si Supabase no
// está disponible, cae a localStorage como antes (mismo fallback general
// del resto de la app) para no romper el modo local.
const DEFAULT_CONFIG={gymName:'ACTIVA',gymSub:'FITNESS CLUB',logoImg:null,colorPrimary:'#CC0000',colorBg:'#1a1a1a',telAviso:''}
// ── LOS PLAZOS DEL CENTRO VIAJAN CON LA CONFIGURACIÓN ──────────────────────
// Estas cinco columnas existían en centro_config y NUNCA llegaban al código:
// el mapeo sólo pasaba marca y teléfono, así que `config.venc_screening_dias`
// era siempre undefined y hoy.js caía a su valor por defecto. El comentario
// "se pueden cambiar en centro_config sin tocar código" era falso desde que se
// escribió. Se arregla acá, con los dos umbrales nuevos de renovación de plan.
const PLAZOS_CONFIG=['venc_screening_dias','venc_test_dias','aviso_previo_dias','renov_plan_semanas','renov_plan_vencido_semanas'];
function mapConfigFromDB(r){
  const plazos={};
  for(const k of PLAZOS_CONFIG) if(r[k]!=null) plazos[k]=r[k];
  return{gymName:r.gym_name||DEFAULT_CONFIG.gymName,gymSub:r.gym_sub||DEFAULT_CONFIG.gymSub,logoImg:r.logo_img||null,colorPrimary:r.color_primary||DEFAULT_CONFIG.colorPrimary,colorBg:r.color_bg||DEFAULT_CONFIG.colorBg,telAviso:r.tel_aviso||'',...plazos}
}
function mapConfigToDB(c){
  // Sólo se escriben los plazos que tienen valor: mandar null pisaría el valor
  // por defecto de la columna con un vacío explícito.
  const plazos={};
  for(const k of PLAZOS_CONFIG) if(c[k]!=null) plazos[k]=c[k];
  return{id:'default',gym_name:c.gymName,gym_sub:c.gymSub,logo_img:c.logoImg||null,color_primary:c.colorPrimary,color_bg:c.colorBg,tel_aviso:c.telAviso||'',...plazos,updated_at:new Date().toISOString()}
}
function readLocalConfig(){
  try{const saved=localStorage.getItem('activa_brand');return saved?JSON.parse(saved):DEFAULT_CONFIG}
  catch{return DEFAULT_CONFIG}
}
export function useCentroConfig(){
  const [config,setConfig]=useState(readLocalConfig)
  const [dbMode,setDbMode]=useState(isSupabaseReady)

  const fetchConfig=useCallback(async()=>{
    if(!isSupabaseReady)return
    try{
      const{data,error}=await supabase.from('centro_config').select('*').eq('id','default').maybeSingle()
      if(error)throw error
      if(data){setConfig(mapConfigFromDB(data));setDbMode(true)}
      else{
        // no existe la fila todavía (deploy nuevo sin correr la migración de seed) — la creamos con lo que había local
        await supabase.from('centro_config').upsert(mapConfigToDB(readLocalConfig()),{onConflict:'id'})
        setDbMode(true)
      }
    }catch(e){console.error('centro_config fetch:',e.message);setDbMode(false)}
  },[])

  useEffect(()=>{
    fetchConfig()
    if(!isSupabaseReady)return
    const ch=supabase.channel('centro_config_rt_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'centro_config'},
        payload=>{ if(payload.new)setConfig(mapConfigFromDB(payload.new)) })
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetchConfig])

  // Espejo en localStorage: lectura instantánea al abrir la app (sin esperar
  // el fetch a Supabase) y fallback si Supabase no está disponible.
  useEffect(()=>{ try{localStorage.setItem('activa_brand',JSON.stringify(config))}catch{} },[config])

  const saveConfig=useCallback(async(newConfig)=>{
    setConfig(newConfig)
    if(dbMode&&isSupabaseReady){
      const{error}=await supabase.from('centro_config').upsert(mapConfigToDB(newConfig),{onConflict:'id'})
      if(error)throw error
    }
  },[dbMode])

  return{config,saveConfig,dbMode}
}

// ─── HOOK: Plantilla editable de criterios de avance por fase ─────────────
// Antes: FASES_METODO.criterios_avance era texto fijo en el código, y
// checkCriteriosAvance() existía pero nunca se llamaba — no trababa nada.
// Ahora: plantilla editable en Supabase (una fila por fase), sincronizada
// entre dispositivos igual que el resto.
const SEED_CRITERIOS={
  restaura:[{id:'r1',texto:'EVA ≤ 3/10 en movimiento'},{id:'r2',texto:'ROM > 70% del normal'},{id:'r3',texto:'Fuerza ≥ 3/5 MRC'},{id:'r4',texto:'Control motor básico presente'},{id:'r5',texto:'Sin signos inflamatorios activos'}],
  activa:[{id:'a1',texto:'EVA ≤ 2/10'},{id:'a2',texto:'ROM > 85% del normal'},{id:'a3',texto:'Fuerza ≥ 4/5 MRC'},{id:'a4',texto:'Control motor funcional establecido'},{id:'a5',texto:'Y-Balance: asimetría < 6 cm'}],
  potencia:[{id:'p1',texto:'EVA ≤ 2/10'},{id:'p2',texto:'ROM > 90% del normal'},{id:'p3',texto:'Y-Balance: asimetría < 4 cm'},{id:'p4',texto:'FMS ≥ 14/21'},{id:'p5',texto:'Fuerza bilateral: asimetría < 10%'}],
}
export function useCriteriosAvanceTemplate(){
  const [template,setTemplate]=useState(SEED_CRITERIOS)
  const [loading,setLoading]=useState(true)

  const fetchTemplate=useCallback(async()=>{
    if(!isSupabaseReady){setLoading(false);return}
    try{
      const{data,error}=await supabase.from('criterios_avance_template').select('*')
      if(error)throw error
      if(data&&data.length>0){
        const t={}
        data.forEach(r=>{t[r.fase]=r.criterios||[]})
        setTemplate(prev=>({...prev,...t}))
      }
    }catch(e){console.error('criterios_avance_template fetch:',e.message)}
    finally{setLoading(false)}
  },[])

  useEffect(()=>{
    fetchTemplate()
    if(!isSupabaseReady)return
    const ch=supabase.channel('crit_avance_rt_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'criterios_avance_template'},
        payload=>{ if(payload.new)setTemplate(prev=>({...prev,[payload.new.fase]:payload.new.criterios||[]})) })
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetchTemplate])

  const saveFase=useCallback(async(fase,criterios)=>{
    setTemplate(prev=>({...prev,[fase]:criterios}))
    if(isSupabaseReady){
      const{error}=await supabase.from('criterios_avance_template').upsert({fase,criterios,updated_at:new Date().toISOString()},{onConflict:'fase'})
      if(error)throw error
    }
  },[])

  return{template,loading,saveFase}
}

// ─── HOOK: Incidencias de sala (riel de decisión) ─────────────────────────
// Disparo por EVENTO, no por sesión: solo se escribe una fila cuando alguien
// refiere dolor. Es también la fuente de candidatos a evaluación clínica —
// hoy esas molestias se resuelven de palabra y no quedan registradas en
// ningún lado, así que la señal de demanda de fisio más barata que tiene el
// centro se pierde entera.
export function useIncidencias(){
  const [incidencias,setIncidencias]=useState([])
  const [loading,setLoading]=useState(true)
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady){setLoading(false);return}
    try{
      const{data,error}=await supabase.from('gym_incidencias').select('*').order('fecha',{ascending:false}).limit(300)
      if(error)throw error
      setIncidencias(data||[])
    }catch(e){console.error('gym_incidencias:',e.message);setIncidencias([])}
    finally{setLoading(false)}
  },[])
  useEffect(()=>{
    fetch()
    if(!isSupabaseReady)return
    const ch=supabase.channel('incid_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'gym_incidencias'},()=>fetch())
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetch])
  const saveIncidencia=useCallback(async(inc)=>{
    if(isSupabaseReady){
      await verificarDueno('gym_incidencias','gym_client_id',inc?.id,inc?.gym_client_id,'reporte')
      const{error}=await supabase.from('gym_incidencias').upsert(inc,{onConflict:'id'})
      if(error)throw error
      await fetch()
    } else setIncidencias(p=>[inc,...p])
    return inc
  },[fetch])
  // Conducta del profesional sobre una incidencia.
  // Los estados válidos y qué transición se puede hacer desde cada uno están
  // definidos en incidencias.js, no acá: esta función sólo escribe.
  // El trigger de la base mantiene `resuelto` y `derivado_fisio` sincronizados
  // y pone fecha de revisión por defecto a 7 días si es seguimiento.
  const setEstadoIncidencia=useCallback(async(inc,estado,extra={})=>{
    const evento={fecha:new Date().toISOString(),estado,nota:extra.notas_seguimiento||''}
    const historial=[...(Array.isArray(inc.historial)?inc.historial:[]),evento]
    const patch={estado,historial,...extra}
    if(isSupabaseReady){
      const{error}=await supabase.from('gym_incidencias').update(patch).eq('id',inc.id)
      if(error)throw error
      await fetch()
    } else setIncidencias(p=>p.map(x=>x.id===inc.id?{...x,...patch,resuelto:estado==='resuelta'}:x))
  },[fetch])

  // Compatibilidad con el llamado anterior
  const marcarResuelta=useCallback((inc)=>setEstadoIncidencia(inc,'resuelta'),[setEstadoIncidencia])

  // MARCAR UN CRÓNICO CONOCIDO COMO LÍNEA DE BASE
  //
  // Cambiar el estado no alcanza: el disparador de la base consulta
  // `gym_linea_base` para decidir si silencia un reporte, así que sin la fila
  // la incidencia diría "línea de base" en la pantalla y el riel seguiría
  // disparando igual. Las dos cosas van juntas o no van.
  //
  // El basal sale de la propia incidencia, que ya trae zona, naturaleza y
  // estado al parar. La intensidad se deduce de `banda`, que es lo que el riel
  // viejo guardaba y lo que el disparador escribe derivado.
  const marcarLineaBase=useCallback(async(inc,{veredicto,autor,dias=90}={})=>{
    if(!inc.zona) throw new Error('La incidencia no tiene zona: no se puede marcar una línea de base sin saber de qué zona es.')
    const intensidad=({severo:'mucho',moderado:'bastante',leve:'apenas'})[inc.banda]||'apenas'
    const fila={
      id:'lb_'+Date.now()+'_'+Math.random().toString(36).slice(2,7),
      gym_client_id:inc.gym_client_id, zona:inc.zona,
      naturaleza_basal:inc.naturaleza||'muscular',
      intensidad_basal:intensidad,
      ahora_basal:inc.ahora||'se_fue',
      revision_vence:new Date(Date.now()+dias*864e5).toISOString().slice(0,10),
      autor:autor||'sala', veredicto, incidencia_origen:inc.id, activa:true,
    }
    if(isSupabaseReady){
      // onConflict por cliente+zona: volver a marcarla actualiza el basal en
      // lugar de fallar, que es lo que se quiere si el crónico cambió de nivel.
      const{error}=await supabase.from('gym_linea_base').upsert(fila,{onConflict:'gym_client_id,zona'})
      if(error)throw error
    }
    await setEstadoIncidencia(inc,'linea_base',{notas_seguimiento:veredicto,revision_vence:fila.revision_vence})
  },[setEstadoIncidencia])

  return{incidencias,loading,saveIncidencia,marcarResuelta,setEstadoIncidencia,marcarLineaBase,refetch:fetch}
}

// ─── HOOK: Planes clínicos a largo plazo (multi-región) ───────────────────
export function usePlanesClinicos(pacienteId){
  const [planes,setPlanes]=useState([])
  const [loading,setLoading]=useState(true)
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady||!pacienteId){setPlanes([]);setLoading(false);return}
    try{
      const{data,error}=await supabase.from('fisio_planes_clinicos').select('*')
        .eq('paciente_id',pacienteId).order('created_at',{ascending:false})
      if(error)throw error
      setPlanes(data||[])
    }catch(e){console.error('fisio_planes_clinicos:',e.message);setPlanes([])}
    finally{setLoading(false)}
  },[pacienteId])
  useEffect(()=>{fetch()},[fetch])
  const savePlan=useCallback(async(plan)=>{
    const toSave={...plan,paciente_id:pacienteId,updated_at:new Date().toISOString()}
    if(isSupabaseReady){
      await verificarDueno('fisio_planes_clinicos','paciente_id',plan?.id,pacienteId,'plan clínico')
      const{error}=await supabase.from('fisio_planes_clinicos').upsert(toSave,{onConflict:'id'})
      if(error)throw new Error(explicarErrorDeGuardado(error,'el plan clínico'))
      await fetch()
    } else setPlanes(p=>p.find(x=>x.id===plan.id)?p.map(x=>x.id===plan.id?toSave:x):[toSave,...p])
    return toSave
  },[pacienteId,fetch])
  const deletePlan=useCallback(async(id)=>{
    if(isSupabaseReady){await supabase.from('fisio_planes_clinicos').delete().eq('id',id);await fetch()}
    else setPlanes(p=>p.filter(x=>x.id!==id))
  },[fetch])
  return{planes,loading,savePlan,deletePlan,refetch:fetch}
}

// ─── HOOK: Feedback de sesión del portal (RPE percibido) ──────────────────
// Cierra el circuito: el cliente reporta esfuerzo, energía y molestia desde el
// portal; acá entra al motor y al prompt de la IA para armar el plan siguiente.
export function useFeedbackSesiones(clienteId){
  const [feedback,setFeedback]=useState([])
  const [loading,setLoading]=useState(true)
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady||!clienteId){setFeedback([]);setLoading(false);return}
    try{
      const{data,error}=await supabase.from('gym_sesion_feedback').select('*')
        .eq('gym_client_id',clienteId).order('fecha',{ascending:false}).limit(60)
      if(error)throw error
      setFeedback(data||[])
    }catch(e){console.error('gym_sesion_feedback:',e.message);setFeedback([])}
    finally{setLoading(false)}
  },[clienteId])
  useEffect(()=>{fetch()},[fetch])
  return{feedback,loading,refetch:fetch}
}

// ─── HOOK: Metas medibles de UN cliente ──────────────────────────────────
// Una meta sin número de llegada no sirve: no hay barra que se pueda mover.
// Por eso valor_objetivo es obligatorio y el resto se calcula solo.
export function useMetas(clienteId){
  const [metas,setMetas]=useState([])
  const [loading,setLoading]=useState(true)

  // BUG QUE ESTO CORRIGE: al cambiar de cliente, `metas` conservaba las del
  // anterior hasta que volvía la consulta. En una ficha abierta eso se veía
  // como "a todos les aparecen las mismas metas". Se limpia de entrada: mejor
  // un instante vacío que un instante mintiendo con datos de otra persona.
  useEffect(()=>{ setMetas([]); setLoading(true) },[clienteId])

  const fetch=useCallback(async()=>{
    if(!isSupabaseReady||!clienteId){setMetas([]);setLoading(false);return}
    try{
      const{data,error}=await supabase.from('gym_metas').select('*')
        .eq('gym_client_id',clienteId).neq('estado','archivada')
        .order('principal',{ascending:false}).order('created_at',{ascending:true})
      if(error)throw error
      setMetas(data||[])
    }catch(e){console.error('gym_metas:',e.message);setMetas([])}
    finally{setLoading(false)}
  },[clienteId])
  useEffect(()=>{fetch()},[fetch])

  const guardar=useCallback(async(meta)=>{
    if(!isSupabaseReady)throw new Error('Sin conexión a la base')
    if(!clienteId)throw new Error('No hay cliente seleccionado')

    // SEGUNDO BUG, más grave: si el formulario quedaba abierto con la meta de
    // otro cliente y se guardaba desde una ficha distinta, el id se conservaba
    // pero gym_client_id se pisaba con el cliente actual. La meta no se
    // duplicaba: se MUDABA, y desaparecía del cliente original.
    // Una meta que ya tiene dueño no cambia de dueño nunca.
    if(meta.gym_client_id && meta.gym_client_id!==clienteId)
      throw new Error('Esa meta pertenece a otro cliente. Cerrá el editor y volvé a abrirlo desde la ficha correcta.')

    const row={...meta,gym_client_id:clienteId,updated_at:new Date().toISOString()}
    if(!row.id)row.id='meta_'+Date.now()+'_'+Math.random().toString(36).slice(2,7)
    // El índice único deja una sola principal activa: si esta lo es, se bajan
    // las demás ANTES de escribir, si no la base rechaza el insert.
    if(row.principal){
      await supabase.from('gym_metas').update({principal:false})
        .eq('gym_client_id',clienteId).neq('id',row.id)
    }
    const{error}=await supabase.from('gym_metas').upsert(row)
    if(error)throw error
    await fetch()
    return row
  },[clienteId,fetch])

  const borrar=useCallback(async(id)=>{
    const{error}=await supabase.from('gym_metas').delete().eq('id',id)
    if(error)throw error
    await fetch()
  },[fetch])

  return{metas,loading,guardar,borrar,refetch:fetch}
}

// ─── HOOK: Historial de ejecución de UN cliente (todos sus planes) ────────
// Alimenta la carga sugerida desde lo que el cliente realmente levantó en
// cada ejercicio, cuando no hay test del patrón.
export function useEjecucionCliente(clienteId){
  const [historial,setHistorial]=useState([])
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady||!clienteId){setHistorial([]);return}
    try{
      const{data,error}=await supabase.from('ejecucion_registros')
        // `fecha` se agregó el 30/10 y NO es cosmético: es el día que el
        // cliente declara que entrenó, y la regla de reentrada necesita
        // separar las cargas previas al bloqueo de las de la reentrada misma.
        // Sin esta columna el filtro de `sugerirPeso` comparaba contra undefined
        // y dejaba pasar todo: habría aplicado el 60% sobre el 60%.
        .select('ejercicio_id,ejercicio_nombre,peso_real,reps_real,semana,fecha,updated_at')
        .eq('gym_client_id',clienteId).not('peso_real','is',null)
        .order('updated_at',{ascending:false}).limit(400)
      if(error)throw error
      setHistorial(data||[])
    }catch(e){console.error('historial ejecucion:',e.message);setHistorial([])}
  },[clienteId])
  useEffect(()=>{fetch()},[fetch])
  return{historial,refetch:fetch}
}

// ─── HOOK: Pantalla HOY ───────────────────────────────────────────────────
// Dos vistas agregadas + los avisos postergados. Tres consultas en total, en
// lugar de las ~70 que haría recorrer cliente por cliente.
export function useHoy(){
  const [gym,setGym]=useState([])
  const [fisio,setFisio]=useState([])
  const [descartes,setDescartes]=useState([])
  const [reportes,setReportes]=useState([])
  // Puente clínica-gimnasio (30/10). Van en este hook y no en uno aparte para
  // que la bandeja se arme con UNA sola tanda de consultas: si llegaran por
  // separado, la pantalla se pintaría dos veces y el contador de la pestaña
  // diría un número distinto al de la pantalla por un instante.
  const [puente,setPuente]=useState([])
  const [sueltos,setSueltos]=useState([])
  const [cambiosFase,setCambiosFase]=useState([])
  const [planesClinicos,setPlanesClinicos]=useState([])
  const [pacientesFisio,setPacientesFisio]=useState([])
  const [loading,setLoading]=useState(true)
  const fetch=useCallback(async()=>{
    if(!isSupabaseReady){setLoading(false);return}
    try{
      const[g,f,d,r,pc,sv,fh,plc,pac]=await Promise.all([
        supabase.from('hoy_gym').select('*'),
        supabase.from('hoy_fisio').select('*'),
        supabase.from('hoy_descartes').select('*'),
        // Cada reporte de dolor del portal por separado: la vista agregada
        // solo daba el conteo, y con un conteo no se puede hacer nada.
        supabase.from('gym_sesion_feedback')
          .select('id,gym_client_id,dia_id,dia_nombre,semana,fecha,rpe_sesion,energia,dolor,dolor_zona,nota,llegada,molestia,naturaleza,momento,ahora,intensidad')
          .gt('dolor',0).order('fecha',{ascending:false}).limit(120),
        supabase.from('gym_clinica_puente').select('*'),
        supabase.from('fisio_sin_vincular').select('*'),
        // Los cambios de fase de los últimos 14 días. Una bajada automática
        // deja las dos fases iguales, así que la vista del puente deja de
        // mostrarla: sin esta consulta, la app le cambiaría la fase a alguien y
        // nadie se enteraría nunca.
        supabase.from('gym_fase_historial').select('*')
          .gte('fecha',new Date(Date.now()-14*864e5).toISOString())
          .order('fecha',{ascending:false}).limit(60),
        // La transición clínica → sala (19/11). Los planes clínicos activos y
        // sus pacientes, para detectar a quién le está terminando el
        // tratamiento sin ser cliente del gimnasio. Natalia Cabrera estaba en
        // la semana 11 de 12 y nadie lo iba a ver: a un paciente dado de alta
        // no se le abre la ficha.
        supabase.from('fisio_planes_clinicos')
          .select('id,paciente_id,nombre,fecha_inicio,semanas,estado,fases_detalle')
          .eq('estado','activo'),
        supabase.from('fisio_pacientes').select('id,nombre,apellido,activo'),
      ])
      if(g.error)throw g.error; if(f.error)throw f.error
      if(r.error)console.error('hoy/reportes:',r.error.message)
      // Las tres del puente NO tiran la bandeja si fallan: mientras la
      // migración no esté corrida devuelven error y el resto tiene que seguir
      // funcionando igual.
      if(pc.error)console.error('hoy/puente:',pc.error.message)
      if(sv.error)console.error('hoy/sin-vincular:',sv.error.message)
      if(fh.error)console.error('hoy/fase-historial:',fh.error.message)
      if(plc.error)console.error('hoy/planes-clinicos:',plc.error.message)
      if(pac.error)console.error('hoy/pacientes:',pac.error.message)
      setGym(g.data||[]);setFisio(f.data||[]);setDescartes(d.data||[]);setReportes(r.data||[])
      setPuente(pc.data||[]);setSueltos(sv.data||[]);setCambiosFase(fh.data||[])
      setPlanesClinicos(plc.data||[]);setPacientesFisio(pac.data||[])
    }catch(e){console.error('useHoy:',e.message)}
    finally{setLoading(false)}
  },[])
  useEffect(()=>{fetch()},[fetch])
  // Estado de un aviso. `resuelto` y `descartado` lo ocultan por un plazo;
  // `atendido` y `en_proceso` lo dejan a la vista con su marca, porque algo
  // que se está atendiendo y sigue abierto no tiene que desaparecer.
  const marcarItem=useCallback(async(item_key,estado,motivo='')=>{
    const dias={resuelto:30,descartado:90,atendido:0,en_proceso:0}[estado]??7
    const hasta=dias?new Date(Date.now()+dias*864e5).toISOString().slice(0,10):null
    const fila={item_key,estado,hasta,motivo,actualizado_at:new Date().toISOString()}
    setDescartes(p=>[...p.filter(x=>x.item_key!==item_key),fila])
    if(!isSupabaseReady)return
    const{error}=await supabase.from('hoy_descartes').upsert(fila,{onConflict:'item_key'})
    if(error){console.error('marcarItem:',error.message);fetch()}
  },[fetch])
  const quitarMarca=useCallback(async(item_key)=>{
    setDescartes(p=>p.filter(x=>x.item_key!==item_key))
    if(!isSupabaseReady)return
    const{error}=await supabase.from('hoy_descartes').delete().eq('item_key',item_key)
    if(error){console.error('quitarMarca:',error.message);fetch()}
  },[fetch])
  const postergar=useCallback((item_key,dias=7,motivo='')=>marcarItem(item_key,'descartado',motivo),[marcarItem])
  return{gym,fisio,descartes,reportes,puente,sueltos,cambiosFase,planesClinicos,pacientesFisio,loading,refetch:fetch,postergar,marcarItem,quitarMarca}
}

// ─── HOOK: datos de sala para VARIOS clientes a la vez ───────────────────
// Los hooks de tests y planes son por cliente; en sala hay 5 o 6 en paralelo.
// Esto trae todo en dos consultas con `in`, no una por tarjeta.
export function useSalaDatos(ids = []) {
  const [tests,setTests]=useState({})
  const [planes,setPlanes]=useState({})
  const [feedback,setFeedback]=useState({})
  const [lineasBase,setLineasBase]=useState({})
  const [bloqueos,setBloqueos]=useState({})
  const [loading,setLoading]=useState(false)
  const clave=(ids||[]).slice().sort().join(',')
  const fetch=useCallback(async()=>{
    const lista=clave?clave.split(','):[]
    if(!isSupabaseReady||!lista.length){setTests({});setPlanes({});setFeedback({});setLineasBase({});setBloqueos({});return}
    setLoading(true)
    try{
      // Las columnas reales son peso_levantado y reps_realizadas: pedir
      // 'peso,reps' hacía que PostgREST rechazara TODA la consulta.
      // Y al ir las dos en un Promise.all que lanzaba, el error de los tests
      // se llevaba también los planes: en sala no aparecía ninguna de las dos
      // cosas por un solo nombre de columna mal escrito.
      // Ahora cada consulta falla por separado y se informa cuál falló.
      const[t,p,fb,lb,bq]=await Promise.allSettled([
        supabase.from('fuerza_tests')
          .select('gym_client_id,test_id,test_nombre,fecha,rm1_real,rm1_calculado,peso_levantado,reps_realizadas,nivel_resultado,formula')
          .in('gym_client_id',lista).order('fecha',{ascending:false}),
        supabase.from('gym_planes')
          .select('id,gym_client_id,nombre,estado,fecha_inicio,fecha_fin_estimada,periodizacion,num_dias,dias')
          .in('gym_client_id',lista).eq('estado','activo'),
        // Percepción del cliente: es el dato más fresco que tiene el centro
        // (lo carga él mismo al terminar de entrenar) y hasta ahora no se veía
        // en ninguna pantalla.
        supabase.from('gym_sesion_feedback')
          .select('gym_client_id,dia_id,dia_nombre,semana,fecha,rpe_sesion,energia,dolor,dolor_zona,nota,llegada,molestia,naturaleza,momento,ahora,intensidad')
          .in('gym_client_id',lista).order('fecha',{ascending:false}).limit(200),
        // Líneas de base de crónicos conocidos. Sin leerlas, marcar una era
        // una escritura ciega: el riel dejaba de disparar esa zona y en la app
        // no quedaba forma de ver que existía ni de saber cuándo vence su
        // revisión a los 90 días. Un criterio que nadie puede ver es un
        // criterio que nadie va a revisar.
        supabase.from('gym_linea_base')
          .select('gym_client_id,zona,naturaleza_basal,intensidad_basal,ahora_basal,desde,revision_vence,autor,veredicto')
          .in('gym_client_id',lista).eq('activa',true),
        // Cuántas sesiones limpias faltan para que el patrón bloqueado se
        // libere solo. Sin esto el umbral sería un número invisible: quien
        // está en sala vería "patrón sin progresar" sin saber si falta una
        // sesión o siete, que es la diferencia entre esperar y actuar.
        supabase.from('gym_incidencias_bloqueo')
          .select('id,gym_client_id,zona,estado,umbral,sesiones_limpias,faltan')
          .in('gym_client_id',lista),
      ]).then(rs=>rs.map(r=>r.status==='fulfilled'?r.value:{error:r.reason,data:null}))
      if(t.error)console.error('sala/tests:',t.error.message||t.error)
      if(p.error)console.error('sala/planes:',p.error.message||p.error)
      if(fb.error)console.error('sala/feedback:',fb.error.message||fb.error)
      if(lb.error)console.error('sala/lineaBase:',lb.error.message||lb.error)
      if(bq.error)console.error('sala/bloqueo:',bq.error.message||bq.error)
      // Un test por patrón, el más reciente
      const porCli={}
      ;(t.data||[]).forEach(r=>{
        const m=porCli[r.gym_client_id]=porCli[r.gym_client_id]||{}
        if(!m[r.test_id])m[r.test_id]=r
      })
      const pl={}
      ;(p.data||[]).forEach(r=>{
        const act=pl[r.gym_client_id]
        const fi=x=>x.fecha_inicio||''
        // El mismo criterio determinista que el resto de la app: el vigente
        // es el de inicio más reciente que ya empezó.
        const hoy=new Date().toISOString().slice(0,10)
        if(!act) pl[r.gym_client_id]=r
        else if(fi(r)<=hoy && (fi(act)>hoy || fi(r)>fi(act))) pl[r.gym_client_id]=r
      })
      const fbCli={}
      ;(fb.data||[]).forEach(r=>{(fbCli[r.gym_client_id]=fbCli[r.gym_client_id]||[]).push(r)})
      const lbCli={}
      ;(lb.data||[]).forEach(r=>{(lbCli[r.gym_client_id]=lbCli[r.gym_client_id]||[]).push(r)})
      // Por id de incidencia, para que la tarjeta lo encuentre directo.
      const bqId={}
      ;(bq.data||[]).forEach(r=>{bqId[r.id]=r})
      setTests(porCli);setPlanes(pl);setFeedback(fbCli);setLineasBase(lbCli);setBloqueos(bqId)
    }catch(e){console.error('useSalaDatos:',e.message)}
    finally{setLoading(false)}
  },[clave])
  useEffect(()=>{fetch()},[fetch])
  return{tests,planes,feedback,lineasBase,bloqueos,loading,refetch:fetch}
}

// ─── HOOK: Bandas del screening ───────────────────────────────────────────
// Trae `screening_bandas` una vez al arrancar y la aplica sobre ROM_GYM. Si
// la consulta falla o la tabla está vacía, NO se toca nada: quedan los valores
// del código, que son los mismos con los que se sembró la tabla. Nunca deja
// a la app sin referencias.
//
// No devuelve estado porque nadie re-renderiza por esto: las pantallas leen
// ROM_GYM al pintar. El `listo` sirve para no pintar el panel de ROM antes de
// que la tabla llegue, y así evitar que el evaluador lea un valor y lo vea
// cambiar bajo la mano.
// La consulta se hace UNA vez por sesión aunque varios componentes usen el
// hook: el resultado vive en una promesa de módulo. Sin esto, el panel del
// wizard y la pantalla principal pedían la tabla cada uno por su lado.
let promesaBandas=null
function traerBandas(){
  if(promesaBandas) return promesaBandas
  promesaBandas=(async()=>{
    if(!isSupabaseReady) return {listo:true,origen:'codigo',detalle:'sin conexión'}
    try{
      const {data,error}=await supabase.from('screening_bandas').select('*')
      if(error) throw error
      if(!data || !data.length) return {listo:true,origen:'codigo',detalle:'tabla vacía'}
      const r=aplicarBandasDeTabla(data)
      if(r.descartadas.length)
        console.warn('bandas: filas descartadas por incompletas →',r.descartadas.join(', '))
      return {listo:true,origen:'tabla',
        detalle:`${r.aplicadas} aplicadas${r.nuevas?`, ${r.nuevas} nuevas`:''}`,
        version:data[0]?.version||null}
    }catch(e){
      console.error('bandas: no se pudo leer screening_bandas, quedan los valores del código →',e.message)
      return {listo:true,origen:'codigo',detalle:e.message}
    }
  })()
  return promesaBandas
}

export function useBandasScreening(){
  const [estado,setEstado]=useState({listo:false,origen:null,detalle:null})
  useEffect(()=>{
    let vivo=true
    traerBandas().then(r=>{ if(vivo) setEstado(r) })
    return()=>{vivo=false}
  },[])
  return estado
}

// ═══════════════════════════════════════════════════════════════════════════
// LAS TÉCNICAS DE LA SESIÓN, EDITABLES  ·  11/12/2026
// ═══════════════════════════════════════════════════════════════════════════
// Manu: "incluilo como base de ejercicios en la pestaña de fisio. Pero que sea
// editable."
//
// Las 110 técnicas vivían en un archivo de código, así que cada cambio suyo
// pasaba por mí — lo contrario de poder delegar. Ahora viven en la base y el
// archivo queda como semilla.
//
// LO QUE NO PUEDE PASAR: que la clínica deje de andar porque la tabla todavía
// no existe, está vacía, o la consulta falla. En cualquiera de esos casos se
// sigue con el catálogo del código y se dice de dónde salió. Un catálogo que
// desaparece deja al fisio sin con qué preparar el tejido.
export function useTecnicas(){
  const [tecnicas,setTecnicas]=useState([])
  const [loading,setLoading]=useState(true)
  const [origen,setOrigen]=useState('codigo')
  const [problema,setProblema]=useState(null)

  const fetch=useCallback(async()=>{
    if(!isSupabaseReady){setLoading(false);setOrigen('codigo');return}
    try{
      const{data,error}=await supabase.from('fisio_tecnicas').select('*')
        .order('region').order('bloque').order('orden')
      if(error)throw error
      setTecnicas(data||[])
      // Vacía NO es un error: es la tabla recién creada, antes de sembrarla.
      setOrigen((data||[]).length?'base':'codigo')
      setProblema(null)
    }catch(e){
      // La tabla puede no existir todavía. Eso no es una falla de la clínica.
      const falta=/relation .* does not exist|schema cache|PGRST205/i.test(e.message||'')
      setProblema(falta
        ? 'La tabla de técnicas todavía no existe en la base. Se está usando el catálogo del código, que anda igual; para poder editarlas hay que crearla.'
        : `No se pudieron leer las técnicas: ${e.message}. Se sigue con el catálogo del código.`)
      setTecnicas([]);setOrigen('codigo')
    }
    finally{setLoading(false)}
  },[])

  useEffect(()=>{
    fetch()
    if(!isSupabaseReady)return
    const ch=supabase.channel('tecn_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'fisio_tecnicas'},()=>fetch())
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetch])

  const saveTecnica=useCallback(async(t)=>{
    if(!isSupabaseReady)throw new Error('Sin conexión a la base: el cambio no se puede guardar.')
    const fila={...t,updated_at:new Date().toISOString()}
    const{error}=await supabase.from('fisio_tecnicas').upsert(fila,{onConflict:'id'})
    if(error)throw new Error(explicarErrorDeGuardado(error,'fisio_tecnicas'))
    await fetch()
    return fila
  },[fetch])

  // Sembrar: vuelca el catálogo del código a la base, SIN pisar lo que Manu
  // ya editó. Se usa una vez, cuando la tabla está vacía.
  const sembrar=useCallback(async(filas)=>{
    if(!isSupabaseReady)throw new Error('Sin conexión a la base.')
    const{error}=await supabase.from('fisio_tecnicas').upsert(filas,{onConflict:'id',ignoreDuplicates:true})
    if(error)throw new Error(explicarErrorDeGuardado(error,'fisio_tecnicas'))
    await fetch()
    return filas.length
  },[fetch])

  return{tecnicas,loading,origen,problema,saveTecnica,sembrar,refetch:fetch}
}

// ── LOS PROTOCOLOS DE REHABILITACIÓN ───────────────────────────────────────
// Mismo patrón que useTecnicas, y por la misma razón: la base manda cuando
// tiene filas, el código queda de respaldo, y si la tabla no existe todavía la
// clínica funciona igual con la semilla.
export function useProtocolos(){
  const [protocolos,setProtocolos]=useState([])
  const [loading,setLoading]=useState(true)
  const [origen,setOrigen]=useState('codigo')
  const [problema,setProblema]=useState(null)

  const fetch=useCallback(async()=>{
    if(!isSupabaseReady){setLoading(false);setOrigen('codigo');return}
    try{
      const{data,error}=await supabase.from('fisio_protocolos').select('*').order('orden')
      if(error)throw error
      setProtocolos(data||[])
      setOrigen((data||[]).length?'base':'codigo')
      setProblema(null)
    }catch(e){
      const falta=/relation .* does not exist|schema cache|PGRST205/i.test(e.message||'')
      setProblema(falta
        ? 'La tabla de protocolos todavía no existe en la base. Se están usando los protocolos del código, que andan igual; para poder editarlos hay que crearla.'
        : `No se pudieron leer los protocolos: ${e.message}. Se sigue con los del código.`)
      setProtocolos([]);setOrigen('codigo')
    }
    finally{setLoading(false)}
  },[])

  useEffect(()=>{
    fetch()
    if(!isSupabaseReady)return
    const ch=supabase.channel('prot_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'fisio_protocolos'},()=>fetch())
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetch])

  const saveProtocolo=useCallback(async(p)=>{
    if(!isSupabaseReady)throw new Error('Sin conexión a la base: el cambio no se puede guardar.')
    const fila={...p,updated_at:new Date().toISOString()}
    const{error}=await supabase.from('fisio_protocolos').upsert(fila,{onConflict:'id'})
    if(error)throw new Error(explicarErrorDeGuardado(error,'fisio_protocolos'))
    await fetch()
    return fila
  },[fetch])

  const sembrar=useCallback(async(filas)=>{
    if(!isSupabaseReady)throw new Error('Sin conexión a la base.')
    const{error}=await supabase.from('fisio_protocolos').upsert(filas,{onConflict:'id',ignoreDuplicates:true})
    if(error)throw new Error(explicarErrorDeGuardado(error,'fisio_protocolos'))
    await fetch()
    return filas.length
  },[fetch])

  return{protocolos,loading,origen,problema,saveProtocolo,sembrar,refetch:fetch}
}

// ── EL EQUIPAMIENTO DEL GYM ────────────────────────────────────────────────
// Manu, 16/12: "que la IA quede actualizada si mañana se agrega algo".
// Mismo patrón que las técnicas y los protocolos. Lo que sale de acá decide
// qué ejercicios se le ofrecen al motor y a la IA, así que si la tabla no se
// puede leer se sigue con la lista del código: quedarse sin equipamiento
// disponible dejaría al gym sin poder armar ni un plan.
export function useEquipamiento(){
  const [equipamiento,setEquipamiento]=useState([])
  const [loading,setLoading]=useState(true)
  const [origen,setOrigen]=useState('codigo')
  const [problema,setProblema]=useState(null)

  const fetch=useCallback(async()=>{
    if(!isSupabaseReady){setLoading(false);setOrigen('codigo');return}
    try{
      const{data,error}=await supabase.from('gym_equipamiento').select('*').order('orden')
      if(error)throw error
      setEquipamiento(data||[])
      setOrigen((data||[]).length?'base':'codigo')
      setProblema(null)
    }catch(e){
      const falta=/relation .* does not exist|schema cache|PGRST205/i.test(e.message||'')
      setProblema(falta
        ? 'La tabla de equipamiento todavía no existe en la base. Se está usando la lista del código, que anda igual; para poder editarla hay que crearla.'
        : `No se pudo leer el equipamiento: ${e.message}. Se sigue con la lista del código.`)
      setEquipamiento([]);setOrigen('codigo')
    }
    finally{setLoading(false)}
  },[])

  useEffect(()=>{
    fetch()
    if(!isSupabaseReady)return
    const ch=supabase.channel('equip_'+Math.random().toString(36).slice(2,6))
      .on('postgres_changes',{event:'*',schema:'public',table:'gym_equipamiento'},()=>fetch())
      .subscribe()
    return()=>supabase.removeChannel(ch)
  },[fetch])

  const saveEquipo=useCallback(async(e)=>{
    if(!isSupabaseReady)throw new Error('Sin conexión a la base: el cambio no se puede guardar.')
    const fila={...e,updated_at:new Date().toISOString()}
    const{error}=await supabase.from('gym_equipamiento').upsert(fila,{onConflict:'id'})
    if(error)throw new Error(explicarErrorDeGuardado(error,'gym_equipamiento'))
    await fetch()
    return fila
  },[fetch])

  const sembrarEquipamiento=useCallback(async(filas)=>{
    if(!isSupabaseReady)throw new Error('Sin conexión a la base.')
    const{error}=await supabase.from('gym_equipamiento').upsert(filas,{onConflict:'id',ignoreDuplicates:true})
    if(error)throw new Error(explicarErrorDeGuardado(error,'gym_equipamiento'))
    await fetch()
    return filas.length
  },[fetch])

  return{equipamiento,loading,origen,problema,saveEquipo,sembrar:sembrarEquipamiento,refetch:fetch}
}

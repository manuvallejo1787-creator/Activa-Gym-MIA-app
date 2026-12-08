// ═══════════════════════════════════════════════════════════════════════════
// erroresDeGuardado.js — QUE UN GUARDADO FALLADO NO SEA INVISIBLE
// ═══════════════════════════════════════════════════════════════════════════
// Vive en su propio archivo, sin importar nada, por dos motivos: los arneses
// lo pueden probar sin arrastrar el cliente de Supabase, y cualquier pantalla
// lo puede usar sin depender de db.js.
// El 08/12 apareció un guardado que fallaba en silencio desde el primer día:
// la grilla de sesiones mandaba `consultas_por_fase`, una columna que no
// existía. PostgREST rechaza la fila ENTERA con un 400, así que tampoco se
// guardaba `sesiones_plan`. El botón parecía no hacer nada, y nadie podía
// saber por qué.
//
// Esta función traduce los errores que PostgREST devuelve en inglés y en
// jerga a una frase que dice qué pasó y qué hacer. No arregla el error: lo
// hace visible, que es lo que faltaba.
export function explicarErrorDeGuardado(error, tabla = '') {
  // OJO: `String({})` da "[object Object]", así que el atajo de siempre
  // —`error?.message || String(error)`— convertía un error sin mensaje en esa
  // basura y se la mostraba al usuario. Un objeto sin mensaje no tiene texto:
  // hay que tratarlo como vacío, no convertirlo.
  const m = typeof error === 'string' ? error
    : (error && typeof error.message === 'string') ? error.message
    : ''
  // PGRST204 / 42703: la columna no existe.
  const col = m.match(/'([^']+)' column|column "([^"]+)"/)
  if (/column/i.test(m) && /not find|does not exist|schema cache/i.test(m)) {
    const nombre = col ? (col[1] || col[2]) : 'uno de los campos'
    return `No se guardó nada: la base no tiene la columna "${nombre}"${tabla ? ` en ${tabla}` : ''}. ` +
           `Cuando falta una columna se rechaza la fila entera, así que el resto de los cambios tampoco entró. ` +
           `Hay que crear la columna o dejar de mandar ese campo.`
  }
  if (/duplicate key|23505/i.test(m)) return 'No se guardó: ya existe un registro con esa clave.'
  if (/violates row-level security|42501/i.test(m)) return 'No se guardó: la base no permite escribir ahí con este usuario.'
  if (/violates check constraint/i.test(m)) {
    const c = m.match(/constraint "([^"]+)"/)
    return `No se guardó: un valor no cumple la regla ${c ? `"${c[1]}"` : 'de validación'} de la base.`
  }
  if (/Failed to fetch|NetworkError/i.test(m)) return 'No se guardó: no hubo conexión con la base. Probá de nuevo.'
  // Un error vacío o sin mensaje seguía dando "No se guardó: " a secas, que no
  // le dice nada a nadie. Lo encontró el arnés, no un usuario.
  if (!m.trim()) return 'No se guardó, y la base no dijo por qué. Probá de nuevo; si sigue igual, avisame.'
  return `No se guardó: ${m}`
}

// api/claude.js — Función serverless de Vercel
// Hace de intermediario seguro entre la app y la API de Anthropic.
// La API key vive solo acá (variable de entorno ANTHROPIC_API_KEY), nunca en el navegador.

export default async function handler(req, res) {
  // Solo permitir POST
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método no permitido" });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Falta ANTHROPIC_API_KEY en las variables de entorno de Vercel" });
  }

  try {
    const { system, prompt, max_tokens, tarea } = req.body || {};
    if (!prompt) {
      return res.status(400).json({ error: "Falta el prompt" });
    }

    // ── QUÉ MODELO USA CADA TAREA (04/12/2026) ──────────────────────────────
    // Hasta hoy TODO iba a claude-sonnet-4-6, una generación atrás.
    //
    // POR QUÉ NO TODO A OPUS
    // Opus cuesta $5/$25 por millón de tokens contra $2/$10 de Sonnet 5: dos
    // veces y media. En el razonamiento clínico eso es trivial —un plan
    // completo cuesta centavos y se arman pocos por semana— y se paga solo
    // con una hipótesis mejor rankeada. Pero el generador de sesiones del
    // gimnasio corre para 92 clientes y el de nutrición también: mandar eso a
    // Opus multiplica la factura sin mejorar nada, porque armar una rutina
    // desde un catálogo no es razonamiento clínico.
    //
    // La regla: Opus donde hay hipótesis compitiendo y un paciente del otro
    // lado. Sonnet 5 donde hay que elegir bien dentro de reglas ya escritas.
    //
    // POR QUÉ UNA LISTA Y NO EL NOMBRE DEL MODELO DESDE EL NAVEGADOR
    // Si esta función aceptara el `model` que le mande el cliente, cualquiera
    // que abra la consola puede pedir el modelo más caro que exista y pagarlo
    // esta cuenta. La lista blanca cierra esa puerta: el navegador manda el
    // NOMBRE DE LA TAREA, y el modelo lo decide el servidor.
    const MODELOS = {
      razonamiento_clinico: "claude-opus-5",   // hipótesis clínicas, un paciente del otro lado
      analisis_evaluacion:  "claude-opus-5",   // interpreta una evaluación entera
      plan_rehab:           "claude-opus-5",   // elige ejercicios y umbrales de alta
      sesion_gym:           "claude-sonnet-5", // arma rutina desde el catálogo, con reglas dadas
      nutricion:            "claude-sonnet-5",
    };
    const model = MODELOS[tarea] || "claude-sonnet-5";

    // ── PISO DE TOKENS DE SALIDA (04/12/2026) ───────────────────────────────
    // EL ERROR QUE ESTO ARREGLA
    // Al pasar a Opus cambié el modelo y NO revisé que el presupuesto de
    // salida siguiera alcanzando. Opus razona antes de contestar y escribe más
    // largo: con los 3200 tokens que pedía el análisis de evaluación, el JSON
    // volvía cortado a la mitad de una frase y el parseo fallaba. Manu lo veía
    // como "La IA devolvió una respuesta incompleta o cortada" y, desde su
    // lado, como que la IA no corría.
    // Medido en producción: mismo pedido, 6914 caracteres y JSON truncado.
    //
    // El piso lo pone el SERVIDOR y no la pantalla, porque las pantallas
    // viejas siguen pidiendo los números que les alcanzaban con el modelo
    // anterior y no tienen por qué enterarse de que el modelo cambió.
    // Sonnet sube a 6000: el generador de sesiones arma varios bloques con
    // varios ejercicios cada uno, y con 4000 volvía truncado (medido el
    // 04/12: truncado true a los 96 segundos). El arreglo de fondo es que el
    // prompt ya no le pide a la IA el procedimiento de cada ejercicio —eso lo
    // escribe la app sola— pero el piso queda holgado igual: que una sesión
    // larga no se corte no puede depender de que nadie toque el prompt.
    //
    // ── 10/12/2026: EL PISO POR MODELO NO ALCANZA, TIENE QUE SER POR TAREA ──
    // Manu, con el razonador nuevo: "La respuesta se cortó por el límite de
    // tokens (8000 con claude-opus-5)", en una paciente de UNA SOLA región.
    //
    // Volví a cometer el mismo error del 04/12 con otra cara: aquella vez
    // cambié el MODELO sin revisar el presupuesto; esta vez agrandé el PEDIDO
    // —el razonador ahora devuelve análisis Y propuesta de plan, con los
    // criterios de cada fase adentro— y dejé el mismo techo. Y el
    // razonamiento adaptativo se come ese mismo presupuesto antes de empezar
    // a escribir el JSON, así que 8000 se agotan sin llegar a la propuesta.
    //
    // Un piso por MODELO no puede distinguir entre pedirle una sesión y
    // pedirle un plan entero. Por eso el techo pasa a ser por TAREA, que es
    // lo que de verdad determina cuánto hay que escribir.
    const PISO_TAREA = {
      // Análisis + propuesta de plan: por región, fases, objetivos y de 2 a 5
      // criterios por fase, cada uno con su umbral y su porqué.
      razonamiento_clinico: 24000,
      // Desarrolla la propuesta en etapas, ejercicios y dosis completas.
      plan_rehab: 16000,
      analisis_evaluacion: 12000,
    };
    const PISO_MODELO = { "claude-opus-5": 8000, "claude-sonnet-5": 6000 };
    const tokens = Math.max(
      max_tokens || 2000,
      PISO_TAREA[tarea] || 0,
      PISO_MODELO[model] || 2000,
    );

    const anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: tokens,
        system: system || "",
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!anthropicRes.ok) {
      const errText = await anthropicRes.text();
      return res.status(anthropicRes.status).json({ error: `Error de Anthropic: ${errText}` });
    }

    const data = await anthropicRes.json();
    const text = (data.content || []).map((b) => b.text || "").join("");
    // `stop_reason: "max_tokens"` significa que la respuesta se cortó por
    // presupuesto, no que el modelo haya escrito algo mal. Son dos problemas
    // distintos con dos arreglos distintos, y la pantalla no puede
    // distinguirlos mirando el texto: se lo decimos.
    const truncado = data.stop_reason === "max_tokens";
    return res.status(200).json({ text, truncado, modelo: model, tokens_pedidos: tokens });
  } catch (e) {
    return res.status(500).json({ error: `Error del servidor: ${e.message}` });
  }
}

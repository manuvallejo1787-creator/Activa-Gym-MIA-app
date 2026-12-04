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

    const anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: max_tokens || 2000,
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
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(500).json({ error: `Error del servidor: ${e.message}` });
  }
}

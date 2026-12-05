
const MODEL = "gemini-3.6-flash";

const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Use POST." });
  }

  if (!process.env.GEMINI_API_KEY) {
    return json(500, { error: "Missing GEMINI_API_KEY." });
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return json(400, { error: "Invalid request." });
  }

  const {
    messages = [],
    diagnosis = null,
    language = "English",
  } = payload;

  const contents = messages
    .filter(m => m && ["user", "assistant"].includes(m.role)
      && typeof m.content === "string" && m.content.trim())
    .slice(-12)
    .map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content.slice(0, 2000) }],
    }));

  if (!contents.length || contents[contents.length - 1].role !== "user") {
    return json(400, { error: "Please send a message." });
  }

  const prompt = `You are LeafBuddy, a friendly plant-care assistant.
Help users understand plant diseases, pests, watering, soil and treatment.
Use simple language and concise answers under 150 words.
Be honest when uncertain. Do not invent diagnoses.
For chemical products, remind users to follow label directions.
Reply in ${language}.
Recent leaf diagnosis: ${JSON.stringify(diagnosis).slice(0, 2500)}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: prompt }],
          },
          contents,
          generationConfig: {
            maxOutputTokens: 600,
          },
        }),
      }
    );

    const data = await res.json();

    if (!res.ok) {
      return json(502, {
        error: data?.error?.message || "Gemini API error.",
      });
    }

    const reply = (data.candidates?.[0]?.content?.parts || [])
      .map(part => part.text || "")
      .join("")
      .trim();

    return json(200, {
      reply: reply || "Sorry, please try asking again.",
    });

  } catch (err) {
    return json(500, {
      error: err.message || "Chat is unavailable.",
    });
  }
};

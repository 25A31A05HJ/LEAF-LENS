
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
    return json(500, { error: "Server is missing GEMINI_API_KEY." });
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return json(400, { error: "Invalid request." });
  }

  const {
    image,
    mediaType = "image/jpeg",
    language = "English",
  } = payload;

  if (!image || typeof image !== "string") {
    return json(400, { error: "No image received." });
  }

  if (!/^image\/(jpeg|png|webp)$/.test(mediaType)) {
    return json(400, { error: "Use a JPG, PNG or WebP image." });
  }

  const system = `You are an expert plant pathologist helping students and gardeners.
Examine the plant leaf photo and reply with ONE JSON object only (no markdown, no extra text) using exactly this shape:
{
 "is_plant": boolean,
 "plant": string,
 "condition": string,
 "healthy": boolean,
 "confidence": integer 0-100,
 "severity": "none" | "mild" | "moderate" | "severe",
 "summary": string,
 "symptoms": string[],
 "causes": string[],
 "treatment": {
   "immediate": string[],
   "organic": string[],
   "chemical": string[]
 },
 "prevention": string[],
 "see_expert": string
}
Rules: If the image is not a plant or is too blurry, set is_plant=false and explain in summary. Be honest about uncertainty; lower the confidence when unsure. Keep each list item under 25 words and each list to at most 5 items. Mention that chemical products must follow label directions. Write every string value in ${language}, but keep JSON keys and severity values in English.`;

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
          contents: [{
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: mediaType,
                  data: image,
                },
              },
              {
                text: system + "\nDiagnose this leaf. Return the JSON object only.",
              },
            ],
          }],
          generationConfig: {
            responseMimeType: "application/json",
            maxOutputTokens: 1800,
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

    const text = (data.candidates?.[0]?.content?.parts || [])
      .map((part) => part.text || "")
      .join("");

    if (!text) {
      return json(502, { error: "Gemini returned an empty answer." });
    }

    return json(200, { result: JSON.parse(text) });

  } catch (err) {
    return json(500, {
      error: err.message || "Something went wrong while analysing.",
    });
  }
};

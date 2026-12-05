
async function listModels() {
  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models",
      {
        headers: {
          "x-goog-api-key": process.env.GEMINI_API_KEY
        },
        signal: AbortSignal.timeout(20000)
      }
    );

    const data = await response.json();

    console.log("HTTP status:", response.status);

    if (!response.ok) {
      console.log(data.error?.message || data);
      return;
    }

    const models = (data.models || []).filter(model =>
      model.supportedGenerationMethods?.includes("generateContent")
    );

    console.log("Models available for generateContent:");

    models.forEach(model => console.log(model.name));

  } catch (error) {
    console.log("Error:", error.message);
  }
}

listModels();

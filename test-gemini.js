
async function testGemini() {
  try {
    const response = await fetch(
"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          contents: [
            { parts: [{ text: "Reply with OK" }] }
          ]
        }),
        signal: AbortSignal.timeout(20000)
      }
    );

    console.log("HTTP status:", response.status);
    console.log("Response:", await response.text());

  } catch (error) {
    console.log("Connection error:", error.message);
  }
}

testGemini();

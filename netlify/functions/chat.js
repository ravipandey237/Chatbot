exports.handler = async (event) => {
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    console.error("OPENROUTER_API_KEY is missing in the Netlify function environment.");
    return {
      statusCode: 503,
      headers,
      body: JSON.stringify({ error: "Server setup issue: OPENROUTER_API_KEY Netlify function ko nahi mil rahi. Netlify environment variable check karke redeploy karein." })
    };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON request." }) };
  }

  if (!Array.isArray(payload.messages) || payload.messages.length === 0 || payload.messages.length > 40) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid messages. Please start a new chat." }) };
  }

  try {
    const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${key}`,
        "Content-Type": "application/json",
        "X-Title": "Lucknow AI"
      },
      body: JSON.stringify({
        model: typeof payload.model === "string" ? payload.model : "openrouter/free",
        messages: payload.messages,
        temperature: 0.7,
        max_tokens: 900
      })
    });

    const raw = await upstream.text();
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      data = null;
    }

    if (!upstream.ok) {
      const providerMessage =
        data?.error?.message ||
        data?.message ||
        (raw ? raw.slice(0, 700) : "Provider returned an empty error response.");

      console.error("OpenRouter request failed:", upstream.status, providerMessage);

      return {
        statusCode: 502,
        headers,
        body: JSON.stringify({
          error: `OpenRouter error (${upstream.status}): ${String(providerMessage).slice(0, 700)}`
        })
      };
    }

    if (!data) {
      console.error("OpenRouter returned a non-JSON success response.");
      return { statusCode: 502, headers, body: JSON.stringify({ error: "OpenRouter returned an unreadable response. Please try again." }) };
    }

    return { statusCode: 200, headers, body: JSON.stringify(data) };
  } catch (error) {
    console.error("Chat function error:", error?.message || error);
    return {
      statusCode: 502,
      headers,
      body: JSON.stringify({ error: "Server could not reach OpenRouter. Please try again in a moment." })
    };
  }
};

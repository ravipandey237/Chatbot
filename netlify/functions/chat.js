exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: "Method not allowed" }) };
  }
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    return { statusCode: 503, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: "OPENROUTER_API_KEY is not configured in Netlify." }) };
  }
  let payload;
  try { payload = JSON.parse(event.body || "{}"); } catch {
    return { statusCode: 400, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: "Invalid JSON." }) };
  }
  if (!Array.isArray(payload.messages) || payload.messages.length > 40) {
    return { statusCode: 400, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: "Invalid messages." }) };
  }
  try {
    const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "Lucknow AI" },
      body: JSON.stringify({
        model: typeof payload.model === "string" ? payload.model : "openrouter/free",
        messages: payload.messages,
        temperature: 0.7,
        max_tokens: 900
      })
    });
    const data = await upstream.json();
    return { statusCode: upstream.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(data) };
  } catch (error) {
    return { statusCode: 502, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: "AI provider temporarily unavailable." }) };
  }
};

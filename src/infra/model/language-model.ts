export interface LanguageModel {
  complete(input: { model: string; system: string; user: string }): Promise<string>;
}

function requestFor(options: { baseUrl: string; apiKey: string }, input: { model: string; system: string; user: string }): { url: URL; headers: HeadersInit; body: string } {
  const gemini = options.baseUrl.includes("generativelanguage.googleapis.com");
  if (!gemini) {
    return {
      url: new URL("chat/completions", options.baseUrl),
      headers: { Authorization: `Bearer ${options.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: input.model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: input.system },
          { role: "user", content: input.user },
        ],
      }),
    };
  }
  const root = options.baseUrl.replace(/\/openai\/?$/, "/");
  return {
    url: new URL(`models/${input.model}:generateContent`, root),
    headers: { "x-goog-api-key": options.apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: input.system }] },
      contents: [{ role: "user", parts: [{ text: input.user }] }],
      generationConfig: { temperature: 0, responseMimeType: "application/json" },
    }),
  };
}

function textFrom(payload: unknown, gemini: boolean): string {
  if (!gemini) {
    const content = (payload as { choices?: Array<{ message?: { content?: unknown } }> }).choices?.[0]?.message?.content;
    return typeof content === "string" ? content : "";
  }
  const parts = (payload as { candidates?: Array<{ content?: { parts?: Array<{ text?: unknown; thought?: boolean }> } }> }).candidates?.[0]?.content?.parts ?? [];
  return parts.filter((part) => part.thought !== true && typeof part.text === "string").map((part) => part.text).join("");
}

const modelTimeoutMs = 90_000;

export function createLanguageModel(options: { baseUrl: string; apiKey: string }): LanguageModel {
  const gemini = options.baseUrl.includes("generativelanguage.googleapis.com");
  return {
    async complete(input) {
      const request = requestFor(options, input);
      const response = await fetch(request.url, {
        method: "POST",
        headers: request.headers,
        body: request.body,
        signal: AbortSignal.timeout(modelTimeoutMs),
      });
      if (!response.ok) {
        const detail = (await response.text()).replace(/\s+/g, " ").slice(0, 300);
        throw new Error(`The model request failed with status ${response.status}. ${detail}`);
      }
      const content = textFrom(await response.json(), gemini);
      if (content.trim().length === 0) {
        throw new Error("The model response had no text.");
      }
      return content;
    },
  };
}

export function parseModelJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(trimmed);
}

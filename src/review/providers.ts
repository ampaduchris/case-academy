// The two providers a review can use (spec 12.1). The model name is a setting; these are its defaults.
export type ProviderId = "anthropic" | "gemini";

export interface Provider {
  id: ProviderId;
  label: string;
  origin: string;
  defaultModel: string;
}

export const PROVIDERS: Record<ProviderId, Provider> = {
  anthropic: { id: "anthropic", label: "Anthropic", origin: "https://api.anthropic.com", defaultModel: "claude-sonnet-5-5" },
  gemini: { id: "gemini", label: "Google Gemini", origin: "https://generativelanguage.googleapis.com", defaultModel: "gemini-2.5-flash" },
};

export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[];

export interface HttpRequest {
  url: string;
  init: { method: "POST"; headers: Record<string, string>; body: string };
}

/** REQ-153: the key goes only in the authentication header. The URL carries the model name, never the key. */
export function httpRequest(p: Provider, model: string, key: string, system: string, user: string): HttpRequest {
  if (p.id === "anthropic") {
    return {
      url: `${p.origin}/v1/messages`,
      init: {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": key,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({ model, max_tokens: 2000, system, messages: [{ role: "user", content: user }] }),
      },
    };
  }
  return {
    url: `${p.origin}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    init: {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { maxOutputTokens: 2000 },
      }),
    },
  };
}

/** The reply text of a provider's JSON body, or null when it has none. */
export function replyText(p: Provider, body: unknown): string | null {
  const o = body as Record<string, unknown> | null;
  if (!o || typeof o !== "object") return null;
  if (p.id === "anthropic") {
    const c = o["content"];
    const first = Array.isArray(c) ? (c[0] as Record<string, unknown> | undefined) : undefined;
    return typeof first?.["text"] === "string" ? first["text"] : null;
  }
  const cands = o["candidates"];
  const first = Array.isArray(cands) ? (cands[0] as Record<string, unknown> | undefined) : undefined;
  const parts = (first?.["content"] as Record<string, unknown> | undefined)?.["parts"];
  const p0 = Array.isArray(parts) ? (parts[0] as Record<string, unknown> | undefined) : undefined;
  return typeof p0?.["text"] === "string" ? p0["text"] : null;
}

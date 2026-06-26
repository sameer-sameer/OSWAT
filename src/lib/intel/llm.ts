// Optional LLM adapter. Supports OpenAI and Anthropic.
// When no key is configured, the AI assistant falls back to the deterministic
// rule engine — it NEVER hallucinates findings.

export interface LlmConfig {
  provider: "openai" | "anthropic" | "none";
  model: string;
  configured: boolean;
}

export function llmConfig(): LlmConfig {
  if (process.env.ANTHROPIC_API_KEY) {
    return {
      provider: "anthropic",
      model: process.env.ANTHROPIC_MODEL || "claude-opus-4-7",
      configured: true,
    };
  }
  if (process.env.OPENAI_API_KEY) {
    return {
      provider: "openai",
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      configured: true,
    };
  }
  return { provider: "none", model: "local-rule-engine", configured: false };
}

interface ChatRequest {
  system: string;
  user: string;
  temperature?: number;
}

export async function llmChat(req: ChatRequest): Promise<{ text: string; provider: string; model: string }> {
  const cfg = llmConfig();
  if (!cfg.configured) {
    throw new Error("No LLM provider configured (set OPENAI_API_KEY or ANTHROPIC_API_KEY).");
  }

  if (cfg.provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": process.env.ANTHROPIC_API_KEY!,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: cfg.model,
        max_tokens: 1200,
        temperature: req.temperature ?? 0.2,
        system: req.system,
        messages: [{ role: "user", content: req.user }],
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}: ${await res.text()}`);
    const data = await res.json();
    const text = (data.content?.[0]?.text || "").trim();
    return { text, provider: "anthropic", model: cfg.model };
  }

  // openai
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: cfg.model,
      temperature: req.temperature ?? 0.2,
      messages: [
        { role: "system", content: req.system },
        { role: "user", content: req.user },
      ],
    }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const text = (data.choices?.[0]?.message?.content || "").trim();
  return { text, provider: "openai", model: cfg.model };
}

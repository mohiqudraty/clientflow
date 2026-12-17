import "server-only";
import { getServerEnv } from "@/lib/env";

export interface AiCompletionRequest {
  systemPrompt: string;
  userPrompt: string;
}

export type AiCompletionResponse =
  | {
      configured: false;
      provider: string;
      message: string;
    }
  | {
      configured: true;
      provider: string;
      model: string;
      content: string;
    };

export function isAiProviderConfigured(): boolean {
  return Boolean(getServerEnv().AI_API_KEY);
}

/**
 * Provider-abstracted LLM gateway supporting OpenAI, Gemini, and Anthropic.
 * Never fabricates responses when AI_API_KEY is unset.
 */
export async function generateAiCompletion(
  req: AiCompletionRequest
): Promise<AiCompletionResponse> {
  const env = getServerEnv();

  if (!env.AI_API_KEY) {
    return {
      configured: false,
      provider: env.AI_PROVIDER,
      message:
        "AI provider is not configured. Set AI_API_KEY (and AI_PROVIDER / AI_MODEL) in .env to enable AI summaries and draft generation.",
    };
  }

  if (env.AI_PROVIDER === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.AI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: env.AI_MODEL,
        temperature: 0.3,
        messages: [
          { role: "system", content: req.systemPrompt },
          { role: "user", content: req.userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`OpenAI API error (${res.status})`);
    }
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = json.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new Error("OpenAI returned an empty response.");
    }
    return {
      configured: true,
      provider: "openai",
      model: env.AI_MODEL,
      content,
    };
  }

  if (env.AI_PROVIDER === "gemini") {
    const model = env.AI_MODEL || "gemini-2.0-flash";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.AI_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: req.systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: req.userPrompt }] }],
        }),
      }
    );

    if (!res.ok) {
      throw new Error(`Gemini API error (${res.status})`);
    }
    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const content = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!content) {
      throw new Error("Gemini returned an empty response.");
    }
    return {
      configured: true,
      provider: "gemini",
      model,
      content,
    };
  }

  // Anthropic Messages API
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": env.AI_API_KEY,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.AI_MODEL,
      max_tokens: 800,
      system: req.systemPrompt,
      messages: [{ role: "user", content: req.userPrompt }],
    }),
  });

  if (!res.ok) {
    throw new Error(`Anthropic API error (${res.status})`);
  }
  const json = (await res.json()) as {
    content?: { text?: string }[];
  };
  const content = json.content?.[0]?.text?.trim();
  if (!content) {
    throw new Error("Anthropic returned an empty response.");
  }

  return {
    configured: true,
    provider: "anthropic",
    model: env.AI_MODEL,
    content,
  };
}

import { openai as openaiClient } from "@workspace/integrations-openai-ai-server";

export const openai = openaiClient;
export const MODEL = "gpt-5.2";

export async function generateJson<T>(prompt: string, fallback: T): Promise<T> {
  const response = await openai.chat.completions.create({
    model: MODEL,
    max_completion_tokens: 8192,
    messages: [{ role: "user", content: prompt }],
  });
  const raw = response.choices[0]?.message?.content ?? "{}";
  try {
    return JSON.parse(raw) as T;
  } catch {
    const match = raw.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (match) {
      try { return JSON.parse(match[0]) as T; } catch {}
    }
    return fallback;
  }
}

export async function generateText(prompt: string): Promise<string> {
  const response = await openai.chat.completions.create({
    model: MODEL,
    max_completion_tokens: 8192,
    messages: [{ role: "user", content: prompt }],
  });
  return response.choices[0]?.message?.content ?? "";
}

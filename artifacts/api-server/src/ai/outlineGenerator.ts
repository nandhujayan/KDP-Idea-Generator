import { openai } from "@workspace/integrations-openai-ai-server";

const MODEL = "gpt-5.2";

export interface OutlineInput {
  bookIdea: string;
  genre: string;
}

export interface StoryOutline {
  title: string;
  concept: string;
  characters: string;
  conflict: string;
  ending: string;
}

function buildPrompt(idea: string, genre: string): string {
  return `You are a professional fiction author.

Generate 3 unique story outlines for a book based on the following idea.

Idea: ${idea}
Genre: ${genre}

Each outline must include:

title
concept
main characters
main conflict
possible ending

Return ONLY valid JSON in this format:

[
  {
    "title": "",
    "concept": "",
    "characters": "",
    "conflict": "",
    "ending": ""
  }
]`;
}

function safeParseOutlines(raw: string): StoryOutline[] {
  const cleaned = raw.trim();

  // Try direct parse first
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) return parsed as StoryOutline[];
    if (parsed.outlines && Array.isArray(parsed.outlines)) return parsed.outlines as StoryOutline[];
  } catch { /* fall through */ }

  // Try to extract a JSON array from the string
  const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
  if (arrayMatch) {
    try {
      const parsed = JSON.parse(arrayMatch[0]);
      if (Array.isArray(parsed)) return parsed as StoryOutline[];
    } catch { /* fall through */ }
  }

  // Try to extract a JSON object wrapping an array
  const objectMatch = cleaned.match(/\{[\s\S]*\}/);
  if (objectMatch) {
    try {
      const parsed = JSON.parse(objectMatch[0]);
      if (parsed.outlines && Array.isArray(parsed.outlines)) return parsed.outlines as StoryOutline[];
    } catch { /* fall through */ }
  }

  throw new Error("Could not parse outlines from AI response");
}

export async function generateOutlines(input: OutlineInput): Promise<StoryOutline[]> {
  const { bookIdea, genre } = input;

  const response = await openai.chat.completions.create({
    model: MODEL,
    max_completion_tokens: 4096,
    messages: [
      {
        role: "user",
        content: buildPrompt(bookIdea, genre),
      },
    ],
  });

  const raw = response.choices[0]?.message?.content;
  if (!raw) throw new Error("No response from AI");

  const outlines = safeParseOutlines(raw);

  // Validate and normalize each outline
  return outlines.slice(0, 3).map((o, i) => ({
    title: String(o.title ?? `Outline ${i + 1}`).trim(),
    concept: String(o.concept ?? "").trim(),
    characters: String(o.characters ?? "").trim(),
    conflict: String(o.conflict ?? "").trim(),
    ending: String(o.ending ?? "").trim(),
  }));
}

import { Router } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { db, projectsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  GenerateOutlinesBody,
  GenerateStoryBody,
  GenerateMetadataBody,
  GenerateCoverConceptsBody,
  GenerateChaptersBody,
} from "@workspace/api-zod";

const router = Router();

router.post("/generate/outlines", async (req, res) => {
  const parsed = GenerateOutlinesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }
  const { idea, genre, projectId } = parsed.data;

  try {
    const prompt = `You are a creative book development assistant. Generate 3 distinct story outlines for a book based on this idea.

Book Idea: "${idea}"
${genre ? `Genre: ${genre}` : ""}

Return a JSON object with an "outlines" array containing exactly 3 outlines. Each outline must have:
- id: unique string (e.g. "outline-1", "outline-2", "outline-3")
- title: compelling working title
- summary: 2-3 sentence story overview
- genre: specific genre/subgenre
- tone: the emotional tone (e.g. "dark and suspenseful", "warm and hopeful")
- mainCharacter: brief description of protagonist
- conflict: the central conflict

Return ONLY valid JSON, no markdown.`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = response.choices[0]?.message?.content ?? "{}";
    let data: { outlines: unknown[] };
    try {
      data = JSON.parse(raw);
    } catch {
      const match = raw.match(/\{[\s\S]*\}/);
      data = match ? JSON.parse(match[0]) : { outlines: [] };
    }

    if (projectId) {
      await db
        .update(projectsTable)
        .set({
          outlines: JSON.stringify(data.outlines),
          step: "outlines",
          updatedAt: new Date(),
        })
        .where(eq(projectsTable.id, projectId));
    }

    res.json(data);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to generate outlines" });
  }
});

router.post("/generate/story", async (req, res) => {
  const parsed = GenerateStoryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }
  const { outline, idea, projectId } = parsed.data;

  try {
    const prompt = `You are a professional novelist. Write a complete short story based on the following.

Original Idea: "${idea}"
Story Outline: ${outline}

Write a compelling, complete story of approximately 1500-2500 words. Include:
- An engaging opening hook
- Well-developed characters
- Rising action and tension
- A satisfying climax and resolution

Write in a literary, engaging style suitable for Amazon KDP publication. Do NOT include a title — just the story content itself.`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    const story = response.choices[0]?.message?.content ?? "";
    const wordCount = story.split(/\s+/).filter(Boolean).length;

    if (projectId) {
      await db
        .update(projectsTable)
        .set({ story, selectedOutline: outline, step: "story", updatedAt: new Date() })
        .where(eq(projectsTable.id, projectId));
    }

    res.json({ story, wordCount });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to generate story" });
  }
});

router.post("/generate/metadata", async (req, res) => {
  const parsed = GenerateMetadataBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }
  const { idea, outline, genre, projectId } = parsed.data;

  try {
    const prompt = `You are an Amazon KDP publishing expert. Generate optimized metadata for a book.

Book Idea: "${idea}"
Story Outline: ${outline}
${genre ? `Genre: ${genre}` : ""}

Return a JSON object with:
- titles: array of 5 compelling book title options (marketable, memorable, KDP-optimized)
- subtitle: one powerful subtitle that complements the title and includes searchable keywords
- keywords: array of exactly 7 high-traffic Amazon KDP keywords/phrases (2-4 words each, no duplicates)
- description: a compelling 150-200 word book description/blurb optimized for Amazon (hook, story tease, call to action)

Return ONLY valid JSON, no markdown.`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = response.choices[0]?.message?.content ?? "{}";
    let data: { titles: string[]; subtitle: string; keywords: string[]; description: string };
    try {
      data = JSON.parse(raw);
    } catch {
      const match = raw.match(/\{[\s\S]*\}/);
      data = match ? JSON.parse(match[0]) : { titles: [], subtitle: "", keywords: [], description: "" };
    }

    if (projectId) {
      await db
        .update(projectsTable)
        .set({
          keywords: Array.isArray(data.keywords) ? data.keywords.join(", ") : data.keywords,
          description: data.description,
          subtitle: data.subtitle,
          step: "metadata",
          updatedAt: new Date(),
        })
        .where(eq(projectsTable.id, projectId));
    }

    res.json(data);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to generate metadata" });
  }
});

router.post("/generate/cover", async (req, res) => {
  const parsed = GenerateCoverConceptsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }
  const { title, genre, outline, projectId } = parsed.data;

  try {
    const prompt = `You are a professional book cover designer. Generate 3 distinct cover design concepts.

Book Title: "${title}"
${genre ? `Genre: ${genre}` : ""}
Story Outline: ${outline}

Return a JSON object with a "concepts" array of exactly 3 cover concepts. Each concept must have:
- id: unique string (e.g. "cover-1", "cover-2", "cover-3")
- style: design style name (e.g. "Minimalist", "Illustrated", "Photographic", "Abstract")
- description: 2-3 sentence description of the visual concept
- imagePrompt: detailed DALL-E image generation prompt for the cover image (describe the visual scene, style, mood, colors — do NOT include text/typography)
- colorPalette: 3-4 specific color names that form the palette (e.g. "Deep Navy, Burnished Gold, Ivory White")
- typography: font style recommendation (e.g. "Serif display font — elegant and classical")

Return ONLY valid JSON, no markdown.`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = response.choices[0]?.message?.content ?? "{}";
    let data: { concepts: unknown[] };
    try {
      data = JSON.parse(raw);
    } catch {
      const match = raw.match(/\{[\s\S]*\}/);
      data = match ? JSON.parse(match[0]) : { concepts: [] };
    }

    if (projectId) {
      const firstConcept = Array.isArray(data.concepts) && data.concepts.length > 0
        ? (data.concepts[0] as { imagePrompt?: string })?.imagePrompt
        : undefined;
      await db
        .update(projectsTable)
        .set({
          coverPrompt: firstConcept ?? null,
          step: "cover",
          updatedAt: new Date(),
        })
        .where(eq(projectsTable.id, projectId));
    }

    res.json(data);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to generate cover concepts" });
  }
});

router.post("/generate/chapters", async (req, res) => {
  const parsed = GenerateChaptersBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }
  const { outline, idea, chapterCount, projectId } = parsed.data;

  const numChapters = chapterCount ?? 10;

  try {
    const prompt = `You are a professional book editor. Create a detailed chapter breakdown for a book.

Book Idea: "${idea}"
Story Outline: ${outline}
Number of Chapters: ${numChapters}

Return a JSON object with a "chapters" array of exactly ${numChapters} chapters. Each chapter must have:
- number: chapter number (integer)
- title: evocative chapter title
- summary: 2-3 sentence summary of what happens in this chapter
- keyEvents: array of 3-5 key plot events or beats in this chapter (short strings)
- wordCountTarget: target word count for this chapter (integer, typically 2000-4000 for fiction)

Ensure there's a clear narrative arc: setup, rising action, climax, falling action, resolution.

Return ONLY valid JSON, no markdown.`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = response.choices[0]?.message?.content ?? "{}";
    let data: { chapters: unknown[] };
    try {
      data = JSON.parse(raw);
    } catch {
      const match = raw.match(/\{[\s\S]*\}/);
      data = match ? JSON.parse(match[0]) : { chapters: [] };
    }

    if (projectId) {
      await db
        .update(projectsTable)
        .set({
          chapters: JSON.stringify(data.chapters),
          step: "chapters",
          updatedAt: new Date(),
        })
        .where(eq(projectsTable.id, projectId));
    }

    res.json(data);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to generate chapters" });
  }
});

export default router;

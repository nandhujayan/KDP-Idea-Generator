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
  if (!parsed.success) { res.status(400).json({ error: "Invalid request body" }); return; }
  const { idea, genre, projectId } = parsed.data;
  try {
    const prompt = `You are a creative book development assistant. Generate 3 distinct story outlines for a book.

Book Idea: "${idea}"
${genre ? `Genre: ${genre}` : ""}

Return a JSON object with an "outlines" array of exactly 3 outlines. Each must have:
- id: string (e.g. "outline-1")
- title: compelling working title
- summary: 2-3 sentence story overview
- genre: specific genre/subgenre
- tone: emotional tone (e.g. "dark and suspenseful")
- mainCharacter: brief protagonist description
- conflict: central conflict

Return ONLY valid JSON.`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = response.choices[0]?.message?.content ?? "{}";
    let data: { outlines: unknown[] };
    try { data = JSON.parse(raw); }
    catch { const m = raw.match(/\{[\s\S]*\}/); data = m ? JSON.parse(m[0]) : { outlines: [] }; }

    if (projectId) {
      await db.update(projectsTable).set({ outlines: JSON.stringify(data.outlines), step: "outlines", updatedAt: new Date() }).where(eq(projectsTable.id, projectId));
    }
    res.json(data);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Failed to generate outlines" }); }
});

router.post("/generate/story", async (req, res) => {
  const parsed = GenerateStoryBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid request body" }); return; }
  const { outline, idea, projectId } = parsed.data;
  try {
    const prompt = `You are a professional novelist. Write a complete short story.

Original Idea: "${idea}"
Story Outline: ${outline}

Write a compelling story of 1,500-2,500 words. Include an engaging hook, well-developed characters, rising tension, a satisfying climax and resolution. Write in a literary style for Amazon KDP. Do NOT include a title.`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    const story = response.choices[0]?.message?.content ?? "";
    const wordCount = story.split(/\s+/).filter(Boolean).length;

    if (projectId) {
      await db.update(projectsTable).set({ story, selectedOutline: outline, step: "story", updatedAt: new Date() }).where(eq(projectsTable.id, projectId));
    }
    res.json({ story, wordCount });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Failed to generate story" }); }
});

router.post("/generate/metadata", async (req, res) => {
  const parsed = GenerateMetadataBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid request body" }); return; }
  const { idea, outline, genre, projectId } = parsed.data;
  try {
    const prompt = `You are an Amazon KDP publishing expert. Generate optimized metadata.

Book Idea: "${idea}"
Story Outline: ${outline}
${genre ? `Genre: ${genre}` : ""}

Return JSON with:
- titles: array of 5 compelling KDP-optimized title options
- subtitle: powerful subtitle with searchable keywords
- keywords: array of exactly 7 high-traffic Amazon KDP keywords (2-4 words each)
- description: 150-200 word Amazon book description (hook, story tease, call to action)

Return ONLY valid JSON.`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = response.choices[0]?.message?.content ?? "{}";
    let data: { titles: string[]; subtitle: string; keywords: string[]; description: string };
    try { data = JSON.parse(raw); }
    catch { const m = raw.match(/\{[\s\S]*\}/); data = m ? JSON.parse(m[0]) : { titles: [], subtitle: "", keywords: [], description: "" }; }

    if (projectId) {
      await db.update(projectsTable).set({
        keywords: Array.isArray(data.keywords) ? data.keywords.join(", ") : data.keywords,
        description: data.description, subtitle: data.subtitle, step: "metadata", updatedAt: new Date(),
      }).where(eq(projectsTable.id, projectId));
    }
    res.json(data);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Failed to generate metadata" }); }
});

router.post("/generate/chapters", async (req, res) => {
  const parsed = GenerateChaptersBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid request body" }); return; }
  const { outline, idea, chapterCount, projectId } = parsed.data;
  const numChapters = chapterCount ?? 10;
  try {
    const prompt = `You are a professional book editor. Create a detailed chapter breakdown.

Book Idea: "${idea}"
Story Outline: ${outline}
Number of Chapters: ${numChapters}

Return JSON with a "chapters" array of exactly ${numChapters} chapters. Each must have:
- number: integer
- title: evocative chapter title
- summary: 2-3 sentence chapter summary
- keyEvents: array of 3-5 key plot events (short strings)
- wordCountTarget: integer (typically 2000-4000 for fiction)

Ensure clear narrative arc: setup, rising action, climax, falling action, resolution.
Return ONLY valid JSON.`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = response.choices[0]?.message?.content ?? "{}";
    let data: { chapters: unknown[] };
    try { data = JSON.parse(raw); }
    catch { const m = raw.match(/\{[\s\S]*\}/); data = m ? JSON.parse(m[0]) : { chapters: [] }; }

    if (projectId) {
      await db.update(projectsTable).set({ chapters: JSON.stringify(data.chapters), step: "chapters", updatedAt: new Date() }).where(eq(projectsTable.id, projectId));
    }
    res.json(data);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Failed to generate chapters" }); }
});

router.post("/generate/covers", async (req, res) => {
  const parsed = GenerateCoverConceptsBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid request body" }); return; }
  const { title, genre, outline, projectId } = parsed.data;
  try {
    const prompt = `You are a professional book cover designer. Generate 3 distinct cover design concepts.

Book Title: "${title}"
${genre ? `Genre: ${genre}` : ""}
Story Outline: ${outline}

Return JSON with a "concepts" array of exactly 3 cover concepts. Each must have:
- id: string (e.g. "cover-1")
- style: design style name (e.g. "Minimalist", "Illustrated", "Photographic")
- description: 2-3 sentence visual concept description
- imagePrompt: detailed image generation prompt (visual scene, style, mood, colors — no text/typography)
- colorPalette: 3-4 specific color names
- typography: font style recommendation

Return ONLY valid JSON.`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = response.choices[0]?.message?.content ?? "{}";
    let data: { concepts: unknown[] };
    try { data = JSON.parse(raw); }
    catch { const m = raw.match(/\{[\s\S]*\}/); data = m ? JSON.parse(m[0]) : { concepts: [] }; }

    if (projectId) {
      const firstPrompt = Array.isArray(data.concepts) && data.concepts.length > 0
        ? (data.concepts[0] as { imagePrompt?: string })?.imagePrompt : undefined;
      await db.update(projectsTable).set({ coverPrompt: firstPrompt ?? null, step: "cover", updatedAt: new Date() }).where(eq(projectsTable.id, projectId));
    }
    res.json(data);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Failed to generate cover concepts" }); }
});

export default router;

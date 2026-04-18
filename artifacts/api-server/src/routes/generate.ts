import { Router } from "express";
import { generateJson, generateText } from "../ai/openai.js";
import { projectService } from "../services/project.service.js";

const router = Router();

interface OutlineRaw {
  id?: string;
  title: string;
  concept: string;
  characters: string;
  conflict: string;
  ending: string;
  summary?: string;
  tone?: string;
  genre?: string;
  mainCharacter?: string;
}

interface ChapterRaw {
  number?: number;
  chapterNumber?: number;
  title: string;
  summary: string;
  keyEvents?: string[];
  wordCountTarget?: number;
  wordTarget?: number;
}

interface CoverRaw {
  id?: string;
  style: string;
  description?: string;
  imagePrompt?: string;
  prompt?: string;
  colorPalette?: string;
  palette?: string;
  typography: string;
}

router.post("/generate/outlines", async (req, res) => {
  const { idea, genre, projectId } = req.body as { idea?: string; genre?: string | null; projectId?: string | null };
  if (!idea) { res.status(400).json({ error: "idea is required" }); return; }

  const prompt = `You are a creative book development assistant. Generate 3 distinct story outlines for a book.

Book Idea: "${idea}"
${genre ? `Genre: ${genre}` : ""}

Return a JSON object with an "outlines" array of exactly 3 outlines. Each must have:
- title: compelling working title (string)
- concept: 2-3 sentence story overview (string)
- characters: protagonist description (string)
- conflict: central conflict (string)
- ending: resolution type (string)
- genre: specific genre/subgenre (string)
- tone: emotional tone, e.g. "dark and suspenseful" (string)

Return ONLY valid JSON.`;

  try {
    const data = await generateJson<{ outlines: OutlineRaw[] }>(prompt, { outlines: [] });
    const outlines = (data.outlines ?? []).map((o, i) => ({
      id: `outline-${i + 1}`,
      title: o.title ?? "Untitled",
      concept: o.concept ?? o.summary ?? "",
      characters: o.characters ?? o.mainCharacter ?? "",
      conflict: o.conflict ?? "",
      ending: o.ending ?? "",
      genre: o.genre ?? genre ?? "",
      tone: o.tone ?? "",
      summary: o.concept ?? o.summary ?? "",
      mainCharacter: o.characters ?? o.mainCharacter ?? "",
    }));

    if (projectId) {
      await projectService.upsertOutlines(projectId, outlines);
    }

    res.json({ outlines });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to generate outlines" });
  }
});

router.post("/generate/story", async (req, res) => {
  const { outline, idea, projectId } = req.body as { outline?: string; idea?: string; projectId?: string | null };
  if (!outline || !idea) { res.status(400).json({ error: "outline and idea are required" }); return; }

  const prompt = `You are a professional novelist. Write a complete short story.

Original Idea: "${idea}"
Story Outline: ${outline}

Write a compelling story of 1,500-2,500 words. Include an engaging hook, well-developed characters, rising tension, a satisfying climax and resolution. Write in a literary style for Amazon KDP. Do NOT include a title.`;

  try {
    const story = await generateText(prompt);
    const wordCount = story.split(/\s+/).filter(Boolean).length;
    if (projectId) {
      await projectService.upsertStory(projectId, story);
    }
    res.json({ story, wordCount });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to generate story" });
  }
});

router.post("/generate/metadata", async (req, res) => {
  const { idea, outline, genre, projectId } = req.body as { idea?: string; outline?: string; genre?: string | null; projectId?: string | null };
  if (!idea) { res.status(400).json({ error: "idea is required" }); return; }

  const prompt = `You are an Amazon KDP publishing expert. Generate optimized metadata.

Book Idea: "${idea}"
Story Outline: ${outline ?? idea}
${genre ? `Genre: ${genre}` : ""}

Return JSON with:
- titles: array of 5 compelling KDP-optimized title options
- subtitle: powerful subtitle with searchable keywords
- keywords: array of exactly 7 high-traffic Amazon KDP keywords (2-4 words each)
- description: 150-200 word Amazon book description (hook, story tease, call to action)

Return ONLY valid JSON.`;

  try {
    const data = await generateJson<{ titles: string[]; subtitle: string; keywords: string[]; description: string }>(prompt, { titles: [], subtitle: "", keywords: [], description: "" });

    if (projectId) {
      await projectService.upsertMetadata(projectId, {
        titles: data.titles ?? [],
        subtitle: data.subtitle,
        keywords: data.keywords ?? [],
        description: data.description ?? "",
        selectedTitle: data.titles?.[0],
      });
    }
    res.json(data);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to generate metadata" });
  }
});

router.post("/generate/chapters", async (req, res) => {
  const { outline, idea, chapterCount, projectId } = req.body as { outline?: string; idea?: string; chapterCount?: number; projectId?: string | null };
  if (!idea) { res.status(400).json({ error: "idea is required" }); return; }
  const numChapters = chapterCount ?? 10;

  const prompt = `You are a professional book editor. Create a detailed chapter breakdown.

Book Idea: "${idea}"
Story Outline: ${outline ?? idea}
Number of Chapters: ${numChapters}

Return JSON with a "chapters" array of exactly ${numChapters} chapters. Each must have:
- number: integer (1-based)
- title: evocative chapter title
- summary: 2-3 sentence chapter summary
- keyEvents: array of 3-5 key plot events (short strings)
- wordCountTarget: integer (typically 2000-4000 for fiction)

Ensure clear narrative arc. Return ONLY valid JSON.`;

  try {
    const data = await generateJson<{ chapters: ChapterRaw[] }>(prompt, { chapters: [] });
    const chapters = (data.chapters ?? []).map((c, i) => ({
      number: c.number ?? c.chapterNumber ?? i + 1,
      title: c.title ?? `Chapter ${i + 1}`,
      summary: c.summary ?? "",
      keyEvents: c.keyEvents ?? [],
      wordCountTarget: c.wordCountTarget ?? c.wordTarget ?? 2500,
    }));

    if (projectId) {
      await projectService.upsertChapters(projectId, chapters.map((c) => ({
        chapterNumber: c.number,
        title: c.title,
        summary: c.summary,
        keyEvents: c.keyEvents,
        wordTarget: c.wordCountTarget,
      })));
    }
    res.json({ chapters });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to generate chapters" });
  }
});

router.post("/generate/covers", async (req, res) => {
  const { title, genre, outline, projectId } = req.body as { title?: string; genre?: string | null; outline?: string; projectId?: string | null };

  const prompt = `You are a professional book cover designer. Generate 3 distinct cover design concepts.

Book Title: "${title ?? "Untitled"}"
${genre ? `Genre: ${genre}` : ""}
Story Outline: ${outline ?? ""}

Return JSON with a "concepts" array of exactly 3 cover concepts. Each must have:
- style: design style name (e.g. "Minimalist", "Illustrated", "Photographic")
- description: 2-3 sentence visual concept description
- imagePrompt: detailed image generation prompt (visual scene, style, mood — no text)
- colorPalette: 3-4 specific color names
- typography: font style recommendation

Return ONLY valid JSON.`;

  try {
    const data = await generateJson<{ concepts: CoverRaw[] }>(prompt, { concepts: [] });
    const concepts = (data.concepts ?? []).map((c, i) => ({
      id: `cover-${i + 1}`,
      style: c.style ?? "Classic",
      description: c.description ?? "",
      imagePrompt: c.imagePrompt ?? c.prompt ?? "",
      colorPalette: c.colorPalette ?? c.palette ?? "",
      typography: c.typography ?? "",
    }));

    if (projectId) {
      await projectService.upsertCoverConcepts(projectId, concepts.map((c) => ({
        style: c.style,
        prompt: c.imagePrompt,
        palette: c.colorPalette,
        typography: c.typography,
      })));
    }
    res.json({ concepts });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to generate cover concepts" });
  }
});

export default router;

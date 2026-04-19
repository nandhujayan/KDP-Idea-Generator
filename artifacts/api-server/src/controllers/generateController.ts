import type { Request, Response } from "express";
import { generateOutlines, type StoryOutline } from "../ai/outlineGenerator.js";
import { generateStory } from "../ai/storyGenerator.js";
import { generateJson } from "../ai/openai.js";
import { projectService } from "../services/project.service.js";

// ─── Outline Generation ──────────────────────────────────────────────────────

export async function handleGenerateOutlines(req: Request, res: Response): Promise<void> {
  const { projectId, idea, genre } = req.body as {
    projectId?: string;
    idea?: string;
    genre?: string;
  };

  if (!idea || !idea.trim()) {
    res.status(400).json({ error: "idea is required" });
    return;
  }

  try {
    const outlines: StoryOutline[] = await generateOutlines({
      bookIdea: idea.trim(),
      genre: genre?.trim() || "Fiction",
    });

    // Persist to database if a projectId was provided
    if (projectId) {
      await projectService.upsertOutlines(projectId, outlines);
    }

    // Return outlines shaped for the frontend (with generated IDs)
    const response = outlines.map((o, i) => ({
      id: `outline-${i + 1}`,
      title: o.title,
      concept: o.concept,
      summary: o.concept,
      characters: o.characters,
      mainCharacter: o.characters,
      conflict: o.conflict,
      ending: o.ending,
      genre: genre ?? "Fiction",
      tone: "",
    }));

    res.json({ outlines: response });
  } catch (err) {
    req.log.error({ err }, "Failed to generate outlines");
    const message = err instanceof Error ? err.message : "Failed to generate outlines";
    res.status(500).json({ error: message });
  }
}

// ─── Story Generation ─────────────────────────────────────────────────────────

export async function handleGenerateStory(req: Request, res: Response): Promise<void> {
  const { projectId, outlineId } = req.body as {
    projectId?: string;
    outlineId?: string;
  };

  if (!projectId || !projectId.trim()) {
    res.status(400).json({ error: "projectId is required" });
    return;
  }

  if (!outlineId || !outlineId.trim()) {
    res.status(400).json({ error: "outlineId is required" });
    return;
  }

  try {
    // Step 1-4: Fetch outline from DB, build prompt, call OpenAI, receive story
    const generated = await generateStory({ projectId, outlineId });

    // Step 5: Save story to Story table; Step 6: update step to "story_generated"
    await projectService.upsertStory(projectId, generated.content);

    // Step 7-10: Return generated story
    res.json({
      projectId,
      story: generated.content,
      wordCount: generated.wordCount,
      outlineTitle: generated.outlineTitle,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to generate story");

    const message = err instanceof Error ? err.message : "Failed to generate story";

    // Distinguish missing outline (client error) from AI/DB failures (server error)
    if (message.startsWith("Outline not found") || message.startsWith("Outline ")) {
      res.status(404).json({ error: message });
      return;
    }

    if (message.includes("empty story")) {
      res.status(502).json({ error: message });
      return;
    }

    res.status(500).json({ error: "Failed to generate story. Please try again." });
  }
}

// ─── Metadata Generation ─────────────────────────────────────────────────────

export async function handleGenerateMetadata(req: Request, res: Response): Promise<void> {
  const { idea, outline, genre, projectId } = req.body as {
    idea?: string;
    outline?: string;
    genre?: string;
    projectId?: string;
  };

  if (!idea) {
    res.status(400).json({ error: "idea is required" });
    return;
  }

  try {
    const prompt = `You are an Amazon KDP publishing expert. Generate optimized book metadata.

Book Idea: "${idea}"
${outline ? `Story Outline: ${outline}` : ""}
${genre ? `Genre: ${genre}` : ""}

Return ONLY a JSON object with:
- titles: array of 5 compelling, KDP-optimized title options
- subtitle: a powerful subtitle that includes searchable keywords
- keywords: array of exactly 7 high-traffic Amazon KDP search keywords (2-4 words each)
- description: a 150-200 word Amazon book description with a hook, story tease, and call to action`;

    const data = await generateJson<{
      titles: string[];
      subtitle: string;
      keywords: string[];
      description: string;
    }>(prompt, { titles: [], subtitle: "", keywords: [], description: "" });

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
    req.log.error({ err }, "Failed to generate metadata");
    res.status(500).json({ error: "Failed to generate metadata" });
  }
}

// ─── Chapter Generation ───────────────────────────────────────────────────────

export async function handleGenerateChapters(req: Request, res: Response): Promise<void> {
  const { outline, idea, chapterCount, projectId } = req.body as {
    outline?: string;
    idea?: string;
    chapterCount?: number;
    projectId?: string;
  };

  if (!idea) {
    res.status(400).json({ error: "idea is required" });
    return;
  }

  const numChapters = Number(chapterCount) || 10;

  try {
    const prompt = `You are a professional book editor. Create a detailed chapter breakdown.

Book Idea: "${idea}"
${outline ? `Story Outline: ${outline}` : ""}
Number of Chapters: ${numChapters}

Return ONLY a JSON object with a "chapters" array of exactly ${numChapters} chapters. Each must have:
- number: integer (1-based)
- title: evocative chapter title
- summary: 2-3 sentence chapter summary
- keyEvents: array of 3-5 key plot events (short strings)
- wordCountTarget: integer word count goal (2000-4000 for fiction)

Ensure a clear narrative arc: setup → rising action → climax → resolution.`;

    interface ChapterRaw {
      number?: number;
      title?: string;
      summary?: string;
      keyEvents?: string[];
      wordCountTarget?: number;
      wordTarget?: number;
    }

    const data = await generateJson<{ chapters: ChapterRaw[] }>(prompt, { chapters: [] });

    const chapters = (data.chapters ?? []).map((c, i) => ({
      number: c.number ?? i + 1,
      title: c.title ?? `Chapter ${i + 1}`,
      summary: c.summary ?? "",
      keyEvents: c.keyEvents ?? [],
      wordCountTarget: c.wordCountTarget ?? c.wordTarget ?? 2500,
    }));

    if (projectId) {
      await projectService.upsertChapters(
        projectId,
        chapters.map((c) => ({
          chapterNumber: c.number,
          title: c.title,
          summary: c.summary,
          keyEvents: c.keyEvents,
          wordTarget: c.wordCountTarget,
        }))
      );
    }

    res.json({ chapters });
  } catch (err) {
    req.log.error({ err }, "Failed to generate chapters");
    res.status(500).json({ error: "Failed to generate chapters" });
  }
}

// ─── Cover Concept Generation ─────────────────────────────────────────────────

export async function handleGenerateCovers(req: Request, res: Response): Promise<void> {
  const { title, genre, outline, projectId } = req.body as {
    title?: string;
    genre?: string;
    outline?: string;
    projectId?: string;
  };

  try {
    const prompt = `You are a professional book cover designer. Generate 3 distinct cover design concepts.

Book Title: "${title ?? "Untitled"}"
${genre ? `Genre: ${genre}` : ""}
${outline ? `Story Outline: ${outline}` : ""}

Return ONLY a JSON object with a "concepts" array of exactly 3 cover concepts. Each must have:
- style: design style name (e.g. "Minimalist", "Illustrated", "Photographic")
- description: 2-3 sentence visual concept description
- imagePrompt: detailed image generation prompt (scene, style, mood — no text or typography)
- colorPalette: 3-4 specific color names
- typography: font style recommendation`;

    interface CoverRaw {
      style?: string;
      description?: string;
      imagePrompt?: string;
      prompt?: string;
      colorPalette?: string;
      palette?: string;
      typography?: string;
    }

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
      await projectService.upsertCoverConcepts(
        projectId,
        concepts.map((c) => ({
          style: c.style,
          prompt: c.imagePrompt,
          palette: c.colorPalette,
          typography: c.typography,
        }))
      );
    }

    res.json({ concepts });
  } catch (err) {
    req.log.error({ err }, "Failed to generate cover concepts");
    res.status(500).json({ error: "Failed to generate cover concepts" });
  }
}

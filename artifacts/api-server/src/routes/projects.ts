import { Router } from "express";
import { db, projectsTable } from "@workspace/db";
import { eq, desc, sum, count } from "drizzle-orm";
import {
  CreateProjectBody,
  UpdateProjectBody,
  GetProjectParams,
  UpdateProjectParams,
  DeleteProjectParams,
  ExportProjectParams,
  ExportProjectQueryParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/projects/stats", async (req, res) => {
  try {
    const projects = await db.select().from(projectsTable);
    const totalProjects = projects.length;
    const completedProjects = projects.filter((p) => p.step === "export").length;
    const inProgressProjects = projects.filter((p) => p.step !== "export").length;
    let totalWords = 0;
    for (const p of projects) {
      if (p.story) {
        totalWords += p.story.split(/\s+/).filter(Boolean).length;
      }
    }
    res.json({ totalProjects, completedProjects, inProgressProjects, totalWords });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/projects", async (req, res) => {
  try {
    const projects = await db
      .select()
      .from(projectsTable)
      .orderBy(desc(projectsTable.createdAt));
    res.json(
      projects.map((p) => ({
        ...p,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      }))
    );
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/projects", async (req, res) => {
  const parsed = CreateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }
  try {
    const [project] = await db
      .insert(projectsTable)
      .values({ idea: parsed.data.idea, genre: parsed.data.genre ?? null, step: "idea" })
      .returning();
    res.status(201).json({
      ...project,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/projects/:id", async (req, res) => {
  const parsed = GetProjectParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }
  try {
    const [project] = await db
      .select()
      .from(projectsTable)
      .where(eq(projectsTable.id, parsed.data.id));
    if (!project) {
      res.status(404).json({ error: "Project not found" });
      return;
    }
    res.json({
      ...project,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/projects/:id", async (req, res) => {
  const paramsParsed = UpdateProjectParams.safeParse({ id: Number(req.params.id) });
  if (!paramsParsed.success) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }
  const bodyParsed = UpdateProjectBody.safeParse(req.body);
  if (!bodyParsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }
  try {
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    const body = bodyParsed.data;
    if (body.title !== undefined) updateData.title = body.title;
    if (body.subtitle !== undefined) updateData.subtitle = body.subtitle;
    if (body.idea !== undefined) updateData.idea = body.idea;
    if (body.genre !== undefined) updateData.genre = body.genre;
    if (body.step !== undefined) updateData.step = body.step;
    if (body.selectedOutline !== undefined) updateData.selectedOutline = body.selectedOutline;
    if (body.story !== undefined) updateData.story = body.story;
    if (body.keywords !== undefined) updateData.keywords = body.keywords;
    if (body.description !== undefined) updateData.description = body.description;
    if (body.coverPrompt !== undefined) updateData.coverPrompt = body.coverPrompt;
    if (body.coverImageUrl !== undefined) updateData.coverImageUrl = body.coverImageUrl;
    if (body.chapters !== undefined) updateData.chapters = body.chapters;
    if (body.outlines !== undefined) updateData.outlines = body.outlines;

    const [updated] = await db
      .update(projectsTable)
      .set(updateData)
      .where(eq(projectsTable.id, paramsParsed.data.id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Project not found" });
      return;
    }
    res.json({
      ...updated,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/projects/:id", async (req, res) => {
  const parsed = DeleteProjectParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }
  try {
    await db.delete(projectsTable).where(eq(projectsTable.id, parsed.data.id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/projects/:id/export", async (req, res) => {
  const paramsParsed = ExportProjectParams.safeParse({ id: Number(req.params.id) });
  if (!paramsParsed.success) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }
  const queryParsed = ExportProjectQueryParams.safeParse(req.query);
  const format = queryParsed.success ? (queryParsed.data.format ?? "markdown") : "markdown";

  try {
    const [project] = await db
      .select()
      .from(projectsTable)
      .where(eq(projectsTable.id, paramsParsed.data.id));
    if (!project) {
      res.status(404).json({ error: "Project not found" });
      return;
    }

    let chapters: Array<{ number: number; title: string; summary: string; keyEvents: string[]; wordCountTarget: number }> = [];
    try {
      if (project.chapters) chapters = JSON.parse(project.chapters);
    } catch {}

    let content = "";
    const title = project.title ?? "Untitled Book";
    const subtitle = project.subtitle ?? "";

    if (format === "markdown") {
      content = `# ${title}\n`;
      if (subtitle) content += `### ${subtitle}\n`;
      content += `\n---\n\n`;
      if (project.description) content += `## Description\n\n${project.description}\n\n`;
      if (project.keywords) content += `## Keywords\n\n${project.keywords}\n\n`;
      if (project.story) content += `## Story\n\n${project.story}\n\n`;
      if (chapters.length > 0) {
        content += `## Chapter Breakdown\n\n`;
        for (const ch of chapters) {
          content += `### Chapter ${ch.number}: ${ch.title}\n\n`;
          content += `${ch.summary}\n\n`;
          if (ch.keyEvents?.length > 0) {
            content += `**Key Events:**\n`;
            for (const e of ch.keyEvents) content += `- ${e}\n`;
            content += "\n";
          }
          content += `*Target word count: ${ch.wordCountTarget}*\n\n`;
        }
      }
    } else {
      content = `${title}\n`;
      if (subtitle) content += `${subtitle}\n`;
      content += `\n${"=".repeat(40)}\n\n`;
      if (project.description) content += `DESCRIPTION\n\n${project.description}\n\n`;
      if (project.keywords) content += `KEYWORDS\n\n${project.keywords}\n\n`;
      if (project.story) content += `STORY\n\n${project.story}\n\n`;
      if (chapters.length > 0) {
        content += `CHAPTER BREAKDOWN\n\n`;
        for (const ch of chapters) {
          content += `Chapter ${ch.number}: ${ch.title}\n`;
          content += `${ch.summary}\n\n`;
          if (ch.keyEvents?.length > 0) {
            content += `Key Events:\n`;
            for (const e of ch.keyEvents) content += `- ${e}\n`;
            content += "\n";
          }
          content += `Target word count: ${ch.wordCountTarget}\n\n`;
        }
      }
    }

    const ext = format === "markdown" ? "md" : "txt";
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30);
    res.json({ content, format, filename: `${slug}.${ext}` });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

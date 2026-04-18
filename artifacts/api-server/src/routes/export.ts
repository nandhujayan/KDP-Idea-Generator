import { Router } from "express";
import { db, projectsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/export/project/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid project ID" }); return; }

  const format = (req.query.format === "txt" ? "txt" : "markdown") as "txt" | "markdown";

  try {
    const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, id));
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }

    let chapters: Array<{ number: number; title: string; summary: string; keyEvents: string[]; wordCountTarget: number }> = [];
    try { if (project.chapters) chapters = JSON.parse(project.chapters); } catch {}

    let covers: Array<{ style: string; description: string; colorPalette: string; typography: string; imagePrompt: string }> = [];

    const title = project.title ?? "Untitled Book";
    const subtitle = project.subtitle ?? "";
    let content = "";

    if (format === "markdown") {
      content += `# ${title}\n`;
      if (subtitle) content += `### ${subtitle}\n`;
      content += `\n---\n\n`;
      if (project.genre) content += `**Genre:** ${project.genre}\n\n`;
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
          content += `*Target: ${ch.wordCountTarget.toLocaleString()} words*\n\n`;
        }
      }
      if (project.coverPrompt) content += `## Cover Design Prompt\n\n${project.coverPrompt}\n\n`;
    } else {
      content += `${title}\n`;
      if (subtitle) content += `${subtitle}\n`;
      content += `\n${"=".repeat(40)}\n\n`;
      if (project.genre) content += `GENRE: ${project.genre}\n\n`;
      if (project.description) content += `DESCRIPTION\n\n${project.description}\n\n`;
      if (project.keywords) content += `KEYWORDS\n\n${project.keywords}\n\n`;
      if (project.story) content += `STORY\n\n${project.story}\n\n`;
      if (chapters.length > 0) {
        content += `CHAPTER BREAKDOWN\n\n`;
        for (const ch of chapters) {
          content += `Chapter ${ch.number}: ${ch.title}\n${ch.summary}\n\n`;
          if (ch.keyEvents?.length > 0) {
            for (const e of ch.keyEvents) content += `- ${e}\n`;
            content += "\n";
          }
          content += `Target: ${ch.wordCountTarget.toLocaleString()} words\n\n`;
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

import { Router } from "express";
import { projectService } from "../services/project.service.js";

const router = Router();

router.get("/export/project/:id", async (req, res) => {
  const { id } = req.params;
  const format = (req.query.format === "txt" ? "txt" : "markdown") as "txt" | "markdown";

  try {
    const project = await projectService.findById(id);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }

    const title = project.title ?? "Untitled Book";
    const subtitle = project.metadata?.subtitle ?? "";
    const keywords = project.metadata?.keywords ?? [];
    const description = project.metadata?.description ?? "";
    const story = project.story?.content ?? "";
    const chapters = project.chapters;
    const selectedTitle = project.metadata?.titles?.[0] ?? title;

    let content = "";
    if (format === "markdown") {
      content += `# ${selectedTitle}\n`;
      if (subtitle) content += `### ${subtitle}\n`;
      content += `\n---\n\n`;
      if (project.genre) content += `**Genre:** ${project.genre}\n\n`;
      if (description) content += `## Description\n\n${description}\n\n`;
      if (keywords.length > 0) content += `## Keywords\n\n${keywords.join(", ")}\n\n`;
      if (story) content += `## Story\n\n${story}\n\n`;
      if (chapters.length > 0) {
        content += `## Chapter Breakdown\n\n`;
        for (const ch of chapters) {
          content += `### Chapter ${ch.chapterNumber}: ${ch.title}\n\n${ch.summary}\n\n`;
          if (ch.keyEvents?.length > 0) {
            content += `**Key Events:**\n`;
            for (const e of ch.keyEvents) content += `- ${e}\n`;
            content += "\n";
          }
          content += `*Target: ${ch.wordTarget.toLocaleString()} words*\n\n`;
        }
      }
      const selected = project.coverConcepts.find((c) => c.selected) ?? project.coverConcepts[0];
      if (selected) content += `## Cover Design Prompt\n\n${selected.prompt}\n\n`;
    } else {
      content += `${selectedTitle}\n${subtitle ? `${subtitle}\n` : ""}${"=".repeat(40)}\n\n`;
      if (project.genre) content += `GENRE: ${project.genre}\n\n`;
      if (description) content += `DESCRIPTION\n\n${description}\n\n`;
      if (keywords.length > 0) content += `KEYWORDS\n\n${keywords.join(", ")}\n\n`;
      if (story) content += `STORY\n\n${story}\n\n`;
      if (chapters.length > 0) {
        content += `CHAPTER BREAKDOWN\n\n`;
        for (const ch of chapters) {
          content += `Chapter ${ch.chapterNumber}: ${ch.title}\n${ch.summary}\n`;
          if (ch.keyEvents?.length > 0) { for (const e of ch.keyEvents) content += `- ${e}\n`; }
          content += `Target: ${ch.wordTarget.toLocaleString()} words\n\n`;
        }
      }
    }

    const ext = format === "markdown" ? "md" : "txt";
    const slug = selectedTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30);

    await projectService.markExported(id);
    res.json({ content, format, filename: `${slug}.${ext}` });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

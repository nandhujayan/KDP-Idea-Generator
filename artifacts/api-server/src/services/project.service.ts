import { prisma } from "../lib/prisma.js";
import type { Project, Outline, Story, Metadata, Chapter, CoverConcept } from "../lib/prisma.js";

export type ProjectWithRelations = Project & {
  outlines: Outline[];
  story: Story | null;
  metadata: Metadata | null;
  chapters: Chapter[];
  coverConcepts: CoverConcept[];
};

export const projectService = {
  async list(userId?: string): Promise<ProjectWithRelations[]> {
    return prisma.project.findMany({
      where: userId ? { userId } : undefined,
      include: { outlines: true, story: true, metadata: true, chapters: { orderBy: { chapterNumber: "asc" } }, coverConcepts: true },
      orderBy: { updatedAt: "desc" },
    });
  },

  async create(data: { userId: string; idea: string; genre?: string | null }): Promise<ProjectWithRelations> {
    return prisma.project.create({
      data: { userId: data.userId, idea: data.idea, genre: data.genre ?? null, step: "idea" },
      include: { outlines: true, story: true, metadata: true, chapters: true, coverConcepts: true },
    });
  },

  async findById(id: string): Promise<ProjectWithRelations | null> {
    return prisma.project.findUnique({
      where: { id },
      include: { outlines: true, story: true, metadata: true, chapters: { orderBy: { chapterNumber: "asc" } }, coverConcepts: true },
    });
  },

  async update(id: string, data: Partial<Pick<Project, "step" | "title">>): Promise<ProjectWithRelations> {
    return prisma.project.update({
      where: { id },
      data: { ...data, updatedAt: new Date() },
      include: { outlines: true, story: true, metadata: true, chapters: { orderBy: { chapterNumber: "asc" } }, coverConcepts: true },
    });
  },

  async delete(id: string): Promise<void> {
    await prisma.project.delete({ where: { id } });
  },

  async stats(): Promise<{ totalProjects: number; completedProjects: number; inProgressProjects: number; totalWords: number }> {
    const [total, completed, stories] = await Promise.all([
      prisma.project.count(),
      prisma.project.count({ where: { step: "export" } }),
      prisma.story.findMany({ select: { content: true } }),
    ]);
    const totalWords = stories.reduce((sum, s) => sum + s.content.split(/\s+/).filter(Boolean).length, 0);
    return { totalProjects: total, completedProjects: completed, inProgressProjects: total - completed, totalWords };
  },

  async upsertOutlines(projectId: string, outlines: Array<{ title: string; concept: string; characters: string; conflict: string; ending: string }>): Promise<Outline[]> {
    await prisma.outline.deleteMany({ where: { projectId } });
    const created = await prisma.outline.createManyAndReturn({
      data: outlines.map((o) => ({ ...o, projectId })),
    });
    await prisma.project.update({ where: { id: projectId }, data: { step: "outlines", updatedAt: new Date() } });
    return created;
  },

  async selectOutline(projectId: string, outlineId: string): Promise<void> {
    await prisma.outline.updateMany({ where: { projectId }, data: { selected: false } });
    await prisma.outline.update({ where: { id: outlineId }, data: { selected: true } });
  },

  async upsertStory(projectId: string, content: string): Promise<Story> {
    const wordCount = content.split(/\s+/).filter(Boolean).length;
    const story = await prisma.story.upsert({
      where: { projectId },
      update: { content, wordCount },
      create: { projectId, content, wordCount },
    });
    await prisma.project.update({ where: { id: projectId }, data: { step: "story_generated", updatedAt: new Date() } });
    return story;
  },

  async upsertMetadata(projectId: string, data: { titles: string[]; subtitle?: string | null; keywords: string[]; description: string; selectedTitle?: string }): Promise<Metadata> {
    const meta = await prisma.metadata.upsert({
      where: { projectId },
      update: { titles: data.titles, subtitle: data.subtitle ?? null, keywords: data.keywords, description: data.description },
      create: { projectId, titles: data.titles, subtitle: data.subtitle ?? null, keywords: data.keywords, description: data.description },
    });
    await prisma.project.update({ where: { id: projectId }, data: { step: "metadata", title: data.selectedTitle ?? data.titles[0] ?? null, updatedAt: new Date() } });
    return meta;
  },

  async upsertChapters(projectId: string, chapters: Array<{ chapterNumber: number; title: string; summary: string; keyEvents: string[]; wordTarget: number }>): Promise<Chapter[]> {
    await prisma.chapter.deleteMany({ where: { projectId } });
    await prisma.chapter.createMany({ data: chapters.map((c) => ({ ...c, projectId })) });
    const created = await prisma.chapter.findMany({ where: { projectId }, orderBy: { chapterNumber: "asc" } });
    await prisma.project.update({ where: { id: projectId }, data: { step: "chapters", updatedAt: new Date() } });
    return created;
  },

  async upsertCoverConcepts(projectId: string, concepts: Array<{ style: string; prompt: string; palette: string; typography: string }>): Promise<CoverConcept[]> {
    await prisma.coverConcept.deleteMany({ where: { projectId } });
    const created = await prisma.coverConcept.createManyAndReturn({
      data: concepts.map((c) => ({ ...c, projectId })),
    });
    await prisma.project.update({ where: { id: projectId }, data: { step: "cover", updatedAt: new Date() } });
    return created;
  },

  async markExported(projectId: string): Promise<void> {
    await prisma.project.update({ where: { id: projectId }, data: { step: "export", updatedAt: new Date() } });
  },
};

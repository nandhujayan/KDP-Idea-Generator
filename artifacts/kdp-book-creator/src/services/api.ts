import axios from "axios";

const rawBase = import.meta.env.BASE_URL ?? "/";
const BASE_URL = `${rawBase}api`.replace(/\/\/+/g, "/");

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json" },
  timeout: 120000,
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const message =
      err.response?.data?.error ?? err.message ?? "An unexpected error occurred";
    return Promise.reject(new Error(message));
  }
);

export interface PrismaOutline {
  id: string;
  projectId: string;
  title: string;
  concept: string;
  characters: string;
  conflict: string;
  ending: string;
  selected: boolean;
}

export interface PrismaStory {
  id: string;
  projectId: string;
  content: string;
  wordCount: number;
}

export interface PrismaMetadata {
  id: string;
  projectId: string;
  titles: string[];
  subtitle: string | null;
  keywords: string[];
  description: string;
}

export interface PrismaCoverConcept {
  id: string;
  projectId: string;
  style: string;
  prompt: string;
  palette: string;
  typography: string;
  selected: boolean;
}

export interface PrismaChapter {
  id: string;
  projectId: string;
  chapterNumber: number;
  title: string;
  summary: string;
  keyEvents: string[];
  wordTarget: number;
}

export interface Project {
  id: string;
  userId: string;
  idea: string;
  genre: string | null;
  step: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
  outlines: PrismaOutline[];
  story: PrismaStory | null;
  metadata: PrismaMetadata | null;
  chapters: PrismaChapter[];
  coverConcepts: PrismaCoverConcept[];
}

export interface GeneratedOutline {
  id: string;
  title: string;
  concept: string;
  characters: string;
  conflict: string;
  ending: string;
  genre: string;
  tone: string;
  summary: string;
  mainCharacter: string;
}

export interface GeneratedChapter {
  number: number;
  title: string;
  summary: string;
  keyEvents: string[];
  wordCountTarget: number;
}

export interface GeneratedCoverConcept {
  id: string;
  style: string;
  description: string;
  imagePrompt: string;
  colorPalette: string;
  typography: string;
}

export interface ProjectStats {
  totalProjects: number;
  completedProjects: number;
  inProgressProjects: number;
  totalWords: number;
}

export const projectService = {
  list: () => api.get<Project[]>("/projects").then((r) => r.data),
  create: (data: { idea: string; genre?: string | null }) =>
    api.post<Project>("/project/create", data).then((r) => r.data),
  get: (id: string) => api.get<Project>(`/project/${id}`).then((r) => r.data),
  update: (id: string, data: Partial<Pick<Project, "step" | "title">>) =>
    api.patch<Project>(`/project/${id}`, data).then((r) => r.data),
  delete: (id: string) => api.delete(`/project/${id}`).then((r) => r.data),
  stats: () => api.get<ProjectStats>("/projects/stats").then((r) => r.data),
  export: (id: string, format: "markdown" | "txt" = "markdown") =>
    api.get<{ content: string; format: string; filename: string }>(
      `/export/project/${id}?format=${format}`
    ).then((r) => r.data),
};

export const generateService = {
  outlines: (data: { idea: string; genre?: string | null; projectId?: string | null }) =>
    api.post<{ outlines: GeneratedOutline[] }>("/generate/outlines", data).then((r) => r.data),
  story: (data: { outline: string; idea: string; projectId?: string | null }) =>
    api.post<{ story: string; wordCount: number }>("/generate/story", data).then((r) => r.data),
  metadata: (data: { idea: string; outline?: string; genre?: string | null; projectId?: string | null }) =>
    api.post<{ titles: string[]; subtitle: string; keywords: string[]; description: string }>(
      "/generate/metadata", data
    ).then((r) => r.data),
  chapters: (data: { outline?: string; idea: string; chapterCount?: number; projectId?: string | null }) =>
    api.post<{ chapters: GeneratedChapter[] }>("/generate/chapters", data).then((r) => r.data),
  covers: (data: { title?: string; genre?: string | null; outline?: string; projectId?: string | null }) =>
    api.post<{ concepts: GeneratedCoverConcept[] }>("/generate/covers", data).then((r) => r.data),
};

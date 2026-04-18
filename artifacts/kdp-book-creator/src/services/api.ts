import axios from "axios";

const BASE_URL = `${import.meta.env.BASE_URL ?? "/"}api`.replace(/\/+/g, "/");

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

export interface Project {
  id: number;
  idea: string;
  genre: string | null;
  title: string | null;
  subtitle: string | null;
  step: string;
  selectedOutline: string | null;
  outlines: string | null;
  story: string | null;
  keywords: string | null;
  description: string | null;
  coverPrompt: string | null;
  coverImageUrl: string | null;
  chapters: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OutlineOption {
  id: string;
  title: string;
  summary: string;
  genre: string;
  tone: string;
  mainCharacter: string;
  conflict: string;
}

export interface Chapter {
  number: number;
  title: string;
  summary: string;
  keyEvents: string[];
  wordCountTarget: number;
}

export interface CoverConcept {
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
  get: (id: number) => api.get<Project>(`/project/${id}`).then((r) => r.data),
  update: (id: number, data: Partial<Project>) =>
    api.patch<Project>(`/project/${id}`, data).then((r) => r.data),
  delete: (id: number) => api.delete(`/project/${id}`).then((r) => r.data),
  stats: () => api.get<ProjectStats>("/projects/stats").then((r) => r.data),
  export: (id: number, format: "markdown" | "txt" = "markdown") =>
    api.get<{ content: string; format: string; filename: string }>(
      `/export/project/${id}?format=${format}`
    ).then((r) => r.data),
};

export const generateService = {
  outlines: (data: { idea: string; genre?: string | null; projectId?: number | null }) =>
    api.post<{ outlines: OutlineOption[] }>("/generate/outlines", data).then((r) => r.data),
  story: (data: { outline: string; idea: string; projectId?: number | null }) =>
    api.post<{ story: string; wordCount: number }>("/generate/story", data).then((r) => r.data),
  metadata: (data: { idea: string; outline: string; genre?: string | null; projectId?: number | null }) =>
    api.post<{ titles: string[]; subtitle: string; keywords: string[]; description: string }>(
      "/generate/metadata", data
    ).then((r) => r.data),
  chapters: (data: { outline: string; idea: string; chapterCount?: number; projectId?: number | null }) =>
    api.post<{ chapters: Chapter[] }>("/generate/chapters", data).then((r) => r.data),
  covers: (data: { title: string; genre?: string | null; outline: string; projectId?: number | null }) =>
    api.post<{ concepts: CoverConcept[] }>("/generate/covers", data).then((r) => r.data),
};

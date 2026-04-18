import { useState, useEffect, useCallback } from "react";
import { projectService, generateService, type Project, type OutlineOption, type Chapter, type CoverConcept } from "@/services/api";

export function useProject(id: number) {
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await projectService.get(id);
      setProject(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load project");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const update = useCallback(async (data: Partial<Project>) => {
    const updated = await projectService.update(id, data);
    setProject(updated);
    return updated;
  }, [id]);

  return { project, loading, error, refetch: load, update };
}

export function useGenerateOutlines() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(async (data: { idea: string; genre?: string | null; projectId?: number | null }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await generateService.outlines(data);
      return result.outlines;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Generation failed";
      setError(msg);
      throw e;
    } finally {
      setLoading(false);
    }
  }, []);

  return { generate, loading, error };
}

export function useGenerateStory() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(async (data: { outline: string; idea: string; projectId?: number | null }) => {
    setLoading(true);
    setError(null);
    try {
      return await generateService.story(data);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Generation failed";
      setError(msg);
      throw e;
    } finally {
      setLoading(false);
    }
  }, []);

  return { generate, loading, error };
}

export function useGenerateMetadata() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(async (data: { idea: string; outline: string; genre?: string | null; projectId?: number | null }) => {
    setLoading(true);
    setError(null);
    try {
      return await generateService.metadata(data);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Generation failed";
      setError(msg);
      throw e;
    } finally {
      setLoading(false);
    }
  }, []);

  return { generate, loading, error };
}

export function useGenerateChapters() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(async (data: { outline: string; idea: string; chapterCount?: number; projectId?: number | null }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await generateService.chapters(data);
      return result.chapters;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Generation failed";
      setError(msg);
      throw e;
    } finally {
      setLoading(false);
    }
  }, []);

  return { generate, loading, error };
}

export function useGenerateCovers() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(async (data: { title: string; genre?: string | null; outline: string; projectId?: number | null }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await generateService.covers(data);
      return result.concepts;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Generation failed";
      setError(msg);
      throw e;
    } finally {
      setLoading(false);
    }
  }, []);

  return { generate, loading, error };
}

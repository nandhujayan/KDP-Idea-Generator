import { Router } from "express";
import {
  handleGenerateOutlines,
  handleGenerateStory,
  handleGenerateMetadata,
  handleGenerateChapters,
  handleGenerateCovers,
} from "../controllers/generateController.js";

const router = Router();

/**
 * POST /generate/outlines
 * Body: { projectId?: string, idea: string, genre?: string }
 * Calls OpenAI → generates 3 story outlines → saves to Prisma → returns JSON
 */
router.post("/generate/outlines", handleGenerateOutlines);

/**
 * POST /generate/story
 * Body: { projectId?: string, outline: string, idea: string }
 */
router.post("/generate/story", handleGenerateStory);

/**
 * POST /generate/metadata
 * Body: { projectId?: string, idea: string, outline?: string, genre?: string }
 */
router.post("/generate/metadata", handleGenerateMetadata);

/**
 * POST /generate/chapters
 * Body: { projectId?: string, idea: string, outline?: string, chapterCount?: number }
 */
router.post("/generate/chapters", handleGenerateChapters);

/**
 * POST /generate/covers
 * Body: { projectId?: string, title?: string, genre?: string, outline?: string }
 */
router.post("/generate/covers", handleGenerateCovers);

export default router;

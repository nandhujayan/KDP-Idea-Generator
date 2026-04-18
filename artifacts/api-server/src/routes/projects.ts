import { Router } from "express";
import { projectService } from "../services/project.service.js";
import { prisma } from "../lib/prisma.js";

const router = Router();

const GUEST_USER_ID = "guest-user-default";

async function ensureGuestUser() {
  await prisma.user.upsert({
    where: { id: GUEST_USER_ID },
    update: {},
    create: { id: GUEST_USER_ID, email: "guest@kdpbookcreator.local" },
  });
}

router.get("/projects/stats", async (req, res) => {
  try {
    const stats = await projectService.stats();
    res.json(stats);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/projects", async (req, res) => {
  try {
    const projects = await projectService.list();
    res.json(projects);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/project/create", async (req, res) => {
  const { idea, genre } = req.body as { idea?: string; genre?: string | null };
  if (!idea || typeof idea !== "string") {
    res.status(400).json({ error: "idea is required" });
    return;
  }
  try {
    await ensureGuestUser();
    const project = await projectService.create({ userId: GUEST_USER_ID, idea: idea.trim(), genre: genre ?? null });
    res.status(201).json(project);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/project/:id", async (req, res) => {
  try {
    const project = await projectService.findById(req.params.id);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    res.json(project);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/project/:id", async (req, res) => {
  const { step, title } = req.body as { step?: string; title?: string };
  try {
    const updated = await projectService.update(req.params.id, {
      ...(step !== undefined ? { step } : {}),
      ...(title !== undefined ? { title } : {}),
    });
    res.json(updated);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/project/:id", async (req, res) => {
  try {
    await projectService.delete(req.params.id);
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

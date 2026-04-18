import { Router, type IRouter } from "express";
import healthRouter from "./health";
import projectsRouter from "./projects";
import generateRouter from "./generate";
import exportRouter from "./export";

const router: IRouter = Router();

router.use(healthRouter);
router.use(projectsRouter);
router.use(generateRouter);
router.use(exportRouter);

export default router;

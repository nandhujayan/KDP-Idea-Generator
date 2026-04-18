import { Router, type IRouter } from "express";
import healthRouter from "./health";
import projectsRouter from "./projects";
import generateRouter from "./generate";

const router: IRouter = Router();

router.use(healthRouter);
router.use(projectsRouter);
router.use(generateRouter);

export default router;

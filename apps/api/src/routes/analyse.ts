import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { AnalyseRequestSchema } from "@briefready/shared";
import { AppError } from "../lib/errors.js";
import type { AnalyseService } from "../services/analyse.js";

export function createAnalyseRouter(analyseService: AnalyseService): Router {
  const router = Router();

  router.post(
    "/",
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      const parsed = AnalyseRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        const message =
          parsed.error.issues[0]?.message ?? "Invalid request body.";
        next(new AppError(400, "VALIDATION_ERROR", message));
        return;
      }

      try {
        const result = await analyseService.analyse(parsed.data);
        res.json(result);
      } catch (err: unknown) {
        next(err);
      }
    },
  );

  return router;
}

import express, { Express, Request, Response } from "express";
import { Environment, ENVIRONMENT_CHAIN, ServiceConfig } from "../domain/types.js";
import { PromotionService } from "../service/promotionService.js";

const KNOWN_SERVICES = ["checkout-api", "notifications-worker", "web-frontend"];

function isEnvironment(value: string): value is Environment {
  return (ENVIRONMENT_CHAIN as string[]).includes(value);
}

export function createApp(promotionService: PromotionService): Express {
  const app = express();
  app.use(express.json());

  // Dev-friendly CORS: the dashboard (Vite, a different origin/port) needs
  // to call this API directly. Good enough for a local demo; a real
  // deployment would restrict this to the dashboard's actual origin.
  app.use((req: Request, res: Response, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ status: "ok" });
  });

  app.get("/api/services", (_req: Request, res: Response) => {
    res.json({ services: KNOWN_SERVICES });
  });

  app.get("/api/services/:serviceName/pipeline", async (req: Request, res: Response) => {
    const pipeline = await promotionService.getPipeline(req.params.serviceName);
    res.json({ pipeline });
  });

  app.post("/api/services/:serviceName/environments/:environment/deploy", async (req: Request, res: Response) => {
    const { serviceName, environment } = req.params;
    if (!isEnvironment(environment)) {
      res.status(400).json({ error: `Unknown environment "${environment}"` });
      return;
    }
    const config = req.body as Partial<ServiceConfig>;
    if (!config.image || typeof config.replicas !== "number") {
      res.status(400).json({ error: "image and replicas are required" });
      return;
    }
    const fullConfig: ServiceConfig = {
      image: config.image,
      replicas: config.replicas,
      cpuRequest: config.cpuRequest ?? "",
      memoryRequest: config.memoryRequest ?? "",
      env: config.env ?? {},
    };

    const result = await promotionService.deploy(serviceName, environment, fullConfig);
    if (!result.ok) {
      res.status(400).json({ error: "Deploy blocked by guardrails", errors: result.errors });
      return;
    }
    res.status(201).json({ state: result.state });
  });

  app.post("/api/services/:serviceName/promote", async (req: Request, res: Response) => {
    const { serviceName } = req.params;
    const { from, to } = req.body as { from?: string; to?: string };
    if (!from || !to || !isEnvironment(from) || !isEnvironment(to)) {
      res.status(400).json({ error: "from and to must both be valid environments" });
      return;
    }

    const result = await promotionService.promote({ serviceName, from, to });
    if (!result.ok) {
      res.status(409).json({ error: "Promotion blocked", errors: result.errors });
      return;
    }
    res.json({ state: result.state });
  });

  return app;
}

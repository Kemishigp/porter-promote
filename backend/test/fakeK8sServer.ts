/**
 * A minimal stand-in for the Kubernetes API server -- test infrastructure
 * only, never imported by the actual app. It implements just enough of
 * the real apps/v1 Deployment REST surface (verified against the actual
 * paths @kubernetes/client-node's generated client requests -- see
 * `grep -o "'/apis/apps/v1/namespaces/{namespace}/deployments...'" ` in
 * the installed package, which is how these paths were confirmed rather
 * than assumed) for the real client library to talk to over plain HTTP.
 *
 * The point isn't to reimplement Kubernetes -- it's to let
 * realKubernetesClient.faketest.ts exercise the *actual*
 * @kubernetes/client-node request/response code (URL construction,
 * JSON (de)serialization, error handling on a 404) against something
 * that speaks the real protocol shape, the same rigor as running the
 * Blaze project's Postgres repository against pg-mem instead of only a
 * hand-rolled in-memory mock.
 */
import express, { Express } from "express";
import { Server } from "node:http";

export function createFakeK8sServer(): Express {
  const app = express();
  app.use(express.json());

  const deployments = new Map<string, unknown>();
  const key = (namespace: string, name: string) => `${namespace}/${name}`;

  app.get("/apis/apps/v1/namespaces/:namespace/deployments/:name", (req, res) => {
    const found = deployments.get(key(req.params.namespace, req.params.name));
    if (!found) {
      res.status(404).json({
        kind: "Status",
        apiVersion: "v1",
        status: "Failure",
        message: `deployments.apps "${req.params.name}" not found`,
        reason: "NotFound",
        code: 404,
      });
      return;
    }
    res.json(found);
  });

  app.post("/apis/apps/v1/namespaces/:namespace/deployments", (req, res) => {
    const body = req.body as { metadata?: { name?: string } };
    const name = body.metadata?.name;
    if (!name) {
      res.status(400).json({ message: "metadata.name is required" });
      return;
    }
    const withStatus = { ...body, status: { readyReplicas: (body as { spec?: { replicas?: number } }).spec?.replicas ?? 0 } };
    deployments.set(key(req.params.namespace, name), withStatus);
    res.status(201).json(withStatus);
  });

  app.put("/apis/apps/v1/namespaces/:namespace/deployments/:name", (req, res) => {
    const body = req.body as { spec?: { replicas?: number } };
    const withStatus = { ...body, status: { readyReplicas: body.spec?.replicas ?? 0 } };
    deployments.set(key(req.params.namespace, req.params.name), withStatus);
    res.json(withStatus);
  });

  return app;
}

export function listen(app: Express, port: number): Promise<Server> {
  return new Promise((resolve) => {
    const server = app.listen(port, () => resolve(server));
  });
}

export function close(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

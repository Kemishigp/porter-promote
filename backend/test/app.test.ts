import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/api/app.js";
import { createInMemoryKubernetesClient } from "../src/k8s/inMemoryClient.js";
import { PromotionService } from "../src/service/promotionService.js";

function buildTestApp() {
  const service = new PromotionService(createInMemoryKubernetesClient());
  return createApp(service);
}

const VALID_CONFIG = {
  image: "myapp:sha-abc123",
  replicas: 2,
  cpuRequest: "250m",
  memoryRequest: "256Mi",
  env: { NODE_ENV: "production" },
};

test("GET /api/health", async () => {
  const app = buildTestApp();
  const res = await request(app).get("/api/health");
  assert.equal(res.status, 200);
  assert.equal(res.body.status, "ok");
});

test("GET /api/services/:name/pipeline returns an undeployed pipeline for a new service", async () => {
  const app = buildTestApp();
  const res = await request(app).get("/api/services/checkout-api/pipeline");
  assert.equal(res.status, 200);
  assert.equal(res.body.pipeline.environments.length, 3);
});

test("POST deploy then promote through the full chain", async () => {
  const app = buildTestApp();

  const deployRes = await request(app)
    .post("/api/services/checkout-api/environments/dev/deploy")
    .send(VALID_CONFIG);
  assert.equal(deployRes.status, 201);
  assert.equal(deployRes.body.state.environment, "dev");

  const promoteToStaging = await request(app)
    .post("/api/services/checkout-api/promote")
    .send({ from: "dev", to: "staging" });
  assert.equal(promoteToStaging.status, 200);
  assert.equal(promoteToStaging.body.state.lastPromotedFrom, "dev");

  const promoteToProd = await request(app)
    .post("/api/services/checkout-api/promote")
    .send({ from: "staging", to: "prod" });
  assert.equal(promoteToProd.status, 200);
  assert.equal(promoteToProd.body.state.environment, "prod");

  const pipeline = await request(app).get("/api/services/checkout-api/pipeline");
  assert.ok(pipeline.body.pipeline.environments.every((e: { config: unknown }) => e.config !== null));
});

test("deploy is rejected with 400 and specific errors for a bad config", async () => {
  const app = buildTestApp();
  const res = await request(app)
    .post("/api/services/checkout-api/environments/dev/deploy")
    .send({ ...VALID_CONFIG, image: "myapp:latest" });
  assert.equal(res.status, 400);
  assert.ok(res.body.errors.length > 0);
});

test("deploy 400s for an unknown environment", async () => {
  const app = buildTestApp();
  const res = await request(app)
    .post("/api/services/checkout-api/environments/qa/deploy")
    .send(VALID_CONFIG);
  assert.equal(res.status, 400);
});

test("promote 409s when skipping a stage", async () => {
  const app = buildTestApp();
  await request(app).post("/api/services/checkout-api/environments/dev/deploy").send(VALID_CONFIG);
  const res = await request(app).post("/api/services/checkout-api/promote").send({ from: "dev", to: "prod" });
  assert.equal(res.status, 409);
});

test("promote 409s when the source environment has nothing deployed", async () => {
  const app = buildTestApp();
  const res = await request(app).post("/api/services/checkout-api/promote").send({ from: "dev", to: "staging" });
  assert.equal(res.status, 409);
});

test("GET /api/services returns the known service list", async () => {
  const app = buildTestApp();
  const res = await request(app).get("/api/services");
  assert.equal(res.status, 200);
  assert.ok(res.body.services.length > 0);
});

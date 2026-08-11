import { test } from "node:test";
import assert from "node:assert/strict";
import { createInMemoryKubernetesClient } from "../src/k8s/inMemoryClient.js";
import { PromotionService } from "../src/service/promotionService.js";
import { ServiceConfig } from "../src/domain/types.js";

const VALID_CONFIG: ServiceConfig = {
  image: "myapp:sha-abc123",
  replicas: 2,
  cpuRequest: "250m",
  memoryRequest: "256Mi",
  env: { NODE_ENV: "production" },
};

function makeService() {
  return new PromotionService(createInMemoryKubernetesClient());
}

test("getPipeline returns all three environments, undeployed initially", async () => {
  const service = makeService();
  const pipeline = await service.getPipeline("checkout-api");
  assert.equal(pipeline.environments.length, 3);
  assert.deepEqual(
    pipeline.environments.map((e) => e.environment),
    ["dev", "staging", "prod"]
  );
  for (const env of pipeline.environments) {
    assert.equal(env.config, null);
  }
});

test("deploy writes a config directly to an environment", async () => {
  const service = makeService();
  const result = await service.deploy("checkout-api", "dev", VALID_CONFIG);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.state.config, VALID_CONFIG);
    assert.equal(result.state.lastPromotedFrom, null);
  }

  const state = await service.getEnvironmentState("checkout-api", "dev");
  assert.deepEqual(state.config, VALID_CONFIG);
});

test("deploy is blocked by validation guardrails (e.g. unpinned image)", async () => {
  const service = makeService();
  const result = await service.deploy("checkout-api", "dev", { ...VALID_CONFIG, image: "myapp:latest" });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.errors.some((e) => e.includes("pinned")));
  }
});

test("promote copies dev's config into staging and records provenance", async () => {
  const service = makeService();
  await service.deploy("checkout-api", "dev", VALID_CONFIG);

  const result = await service.promote({ serviceName: "checkout-api", from: "dev", to: "staging" });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.state.config, VALID_CONFIG);
    assert.equal(result.state.lastPromotedFrom, "dev");
    assert.equal(result.state.environment, "staging");
  }

  const stagingState = await service.getEnvironmentState("checkout-api", "staging");
  assert.deepEqual(stagingState.config, VALID_CONFIG);
});

test("promote refuses to skip a stage", async () => {
  const service = makeService();
  await service.deploy("checkout-api", "dev", VALID_CONFIG);
  const result = await service.promote({ serviceName: "checkout-api", from: "dev", to: "prod" });
  assert.equal(result.ok, false);
});

test("promote fails cleanly when the source environment has nothing deployed", async () => {
  const service = makeService();
  const result = await service.promote({ serviceName: "checkout-api", from: "dev", to: "staging" });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.errors.some((e) => e.includes("no deployed config")));
  }
});

test("promote to prod enforces prod's stricter guardrails even though the source config was valid for staging", async () => {
  const service = makeService();
  // Valid for staging (1 replica is fine there) but not for prod (needs >= 2).
  await service.deploy("checkout-api", "dev", { ...VALID_CONFIG, replicas: 1 });
  await service.promote({ serviceName: "checkout-api", from: "dev", to: "staging" });

  const result = await service.promote({ serviceName: "checkout-api", from: "staging", to: "prod" });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.errors.some((e) => e.includes("2 replicas")));
  }
});

test("a full dev -> staging -> prod promotion chain succeeds for a valid config", async () => {
  const service = makeService();
  await service.deploy("checkout-api", "dev", VALID_CONFIG);
  const toStaging = await service.promote({ serviceName: "checkout-api", from: "dev", to: "staging" });
  assert.equal(toStaging.ok, true);
  const toProd = await service.promote({ serviceName: "checkout-api", from: "staging", to: "prod" });
  assert.equal(toProd.ok, true);
  if (toProd.ok) {
    assert.equal(toProd.state.lastPromotedFrom, "staging");
  }

  const pipeline = await service.getPipeline("checkout-api");
  for (const env of pipeline.environments) {
    assert.deepEqual(env.config, VALID_CONFIG);
  }
});

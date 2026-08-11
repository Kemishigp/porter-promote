import { test } from "node:test";
import assert from "node:assert/strict";
import { fromK8sDeployment, toK8sDeployment } from "../src/k8s/deploymentMapper.js";
import { ServiceConfig } from "../src/domain/types.js";

const CONFIG: ServiceConfig = {
  image: "myapp:sha-abc123",
  replicas: 3,
  cpuRequest: "250m",
  memoryRequest: "256Mi",
  env: { NODE_ENV: "production", LOG_LEVEL: "info" },
};

test("toK8sDeployment produces a well-formed apps/v1 Deployment shape", () => {
  const deployment = toK8sDeployment("checkout-api", "checkout-api-dev", CONFIG);
  assert.equal(deployment.apiVersion, "apps/v1");
  assert.equal(deployment.kind, "Deployment");
  assert.equal(deployment.metadata?.name, "checkout-api");
  assert.equal(deployment.metadata?.namespace, "checkout-api-dev");
  assert.equal(deployment.spec?.replicas, 3);
  assert.equal(deployment.spec?.template?.spec?.containers?.[0]?.image, "myapp:sha-abc123");
  assert.equal(deployment.spec?.template?.spec?.containers?.[0]?.resources?.requests?.["cpu"], "250m");
});

test("toK8sDeployment omits the promoted-from annotation when not promoting", () => {
  const deployment = toK8sDeployment("checkout-api", "checkout-api-dev", CONFIG);
  assert.equal(deployment.metadata?.annotations, undefined);
});

test("toK8sDeployment sets the promoted-from annotation when given", () => {
  const deployment = toK8sDeployment("checkout-api", "checkout-api-staging", CONFIG, "dev");
  assert.equal(deployment.metadata?.annotations?.["-promote/promoted-from"], "dev");
});

test("fromK8sDeployment is the exact inverse of toK8sDeployment for config fields", () => {
  const deployment = toK8sDeployment("checkout-api", "checkout-api-prod", CONFIG, "staging");
  // Simulate what a real cluster adds: a status block.
  deployment.status = { readyReplicas: 3 };

  const extracted = fromK8sDeployment(deployment);
  assert.deepEqual(extracted.config, CONFIG);
  assert.equal(extracted.readyReplicas, 3);
  assert.equal(extracted.lastPromotedFrom, "staging");
});

test("fromK8sDeployment defaults readyReplicas to 0 when status is missing (brand new rollout)", () => {
  const deployment = toK8sDeployment("checkout-api", "checkout-api-dev", CONFIG);
  const extracted = fromK8sDeployment(deployment);
  assert.equal(extracted.readyReplicas, 0);
});

test("fromK8sDeployment doesn't throw on a Deployment missing our expected container name", () => {
  const deployment = toK8sDeployment("checkout-api", "checkout-api-dev", CONFIG);
  // Simulate a Deployment that wasn't created by this app.
  if (deployment.spec?.template.spec?.containers[0]) {
    deployment.spec.template.spec.containers[0].name = "some-other-container";
  }
  const extracted = fromK8sDeployment(deployment);
  assert.equal(extracted.config.image, "");
  assert.equal(extracted.config.replicas, 3); // replicas comes from spec.replicas, not the container
});

test("round-trips an empty env object correctly", () => {
  const deployment = toK8sDeployment("checkout-api", "checkout-api-dev", { ...CONFIG, env: {} });
  const extracted = fromK8sDeployment(deployment);
  assert.deepEqual(extracted.config.env, {});
});

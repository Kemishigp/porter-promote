/**
 * Runs the real RealKubernetesClient (backed by the actual
 * @kubernetes/client-node library, not a mock of it) against the fake
 * Kubernetes API server in fakeK8sServer.ts. There's no real cluster
 * available in this sandbox to test against -- this is the strongest
 * verification available short of one: it proves the client library
 * calls, URL construction, and JSON (de)serialization in realClient.ts
 * are correct, not just that this app's own logic is internally
 * consistent (which is all InMemoryKubernetesClient-backed tests can show).
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { Server } from "node:http";
import { KubeConfig } from "@kubernetes/client-node";
import { createRealKubernetesClient } from "../src/k8s/realClient.js";
import { KubernetesClient } from "../src/k8s/client.js";
import { ServiceConfig } from "../src/domain/types.js";
import { close, createFakeK8sServer, listen } from "./fakeK8sServer.js";

const PORT = 4299;
let server: Server;
let client: KubernetesClient;

before(async () => {
  server = await listen(createFakeK8sServer(), PORT);

  const kc = new KubeConfig();
  kc.loadFromOptions({
    clusters: [{ name: "fake-cluster", server: `http://localhost:${PORT}`, skipTLSVerify: true }],
    users: [{ name: "fake-user" }],
    contexts: [{ name: "fake-ctx", cluster: "fake-cluster", user: "fake-user" }],
    currentContext: "fake-ctx",
  });
  client = createRealKubernetesClient(kc);
});

after(async () => {
  await close(server);
});

const CONFIG: ServiceConfig = {
  image: "myapp:sha-abc123",
  replicas: 3,
  cpuRequest: "250m",
  memoryRequest: "256Mi",
  env: { NODE_ENV: "production", LOG_LEVEL: "info" },
};

test("getDeployment returns null for a Deployment that doesn't exist (real 404 handling)", async () => {
  const result = await client.getDeployment("checkout-api-dev", "checkout-api");
  assert.equal(result, null);
});

test("applyDeployment creates a Deployment via the real POST path, and the response round-trips through fromK8sDeployment correctly", async () => {
  const snapshot = await client.applyDeployment("checkout-api-dev", "checkout-api", CONFIG);
  assert.deepEqual(snapshot.config, CONFIG);
  assert.equal(snapshot.readyReplicas, 3);
  assert.equal(snapshot.lastPromotedFrom, null);
});

test("getDeployment reads back what was created via the real GET path", async () => {
  const result = await client.getDeployment("checkout-api-dev", "checkout-api");
  assert.deepEqual(result?.config, CONFIG);
});

test("applyDeployment on an existing Deployment goes through the real read-then-PUT (replace) path", async () => {
  const updated: ServiceConfig = { ...CONFIG, replicas: 5 };
  const snapshot = await client.applyDeployment("checkout-api-dev", "checkout-api", updated);
  assert.equal(snapshot.config.replicas, 5);
  assert.equal(snapshot.readyReplicas, 5);

  const reread = await client.getDeployment("checkout-api-dev", "checkout-api");
  assert.equal(reread?.config.replicas, 5);
});

test("the promoted-from annotation round-trips through the real API", async () => {
  await client.applyDeployment("checkout-api-staging", "checkout-api", CONFIG, "dev");
  const result = await client.getDeployment("checkout-api-staging", "checkout-api");
  assert.equal(result?.lastPromotedFrom, "dev");
});

test("environment variables round-trip correctly through the real Deployment container env array", async () => {
  const result = await client.getDeployment("checkout-api-dev", "checkout-api");
  assert.deepEqual(result?.config.env, { NODE_ENV: "production", LOG_LEVEL: "info" });
});

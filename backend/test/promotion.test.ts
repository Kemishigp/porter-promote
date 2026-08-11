import { test } from "node:test";
import assert from "node:assert/strict";
import { canPromote, namespaceFor, validatePromotion } from "../src/domain/promotion.js";
import { ServiceConfig } from "../src/domain/types.js";

function makeConfig(overrides: Partial<ServiceConfig> = {}): ServiceConfig {
  return {
    image: "myapp:sha-abc123",
    replicas: 2,
    cpuRequest: "250m",
    memoryRequest: "256Mi",
    env: {},
    ...overrides,
  };
}

test("namespaceFor combines service name and environment", () => {
  assert.equal(namespaceFor("checkout-api", "dev"), "checkout-api-dev");
});

test("canPromote allows only the next step in the chain", () => {
  assert.equal(canPromote("dev", "staging"), true);
  assert.equal(canPromote("staging", "prod"), true);
});

test("canPromote forbids skipping a stage", () => {
  assert.equal(canPromote("dev", "prod"), false);
});

test("canPromote forbids moving backwards", () => {
  assert.equal(canPromote("staging", "dev"), false);
  assert.equal(canPromote("prod", "staging"), false);
});

test("canPromote forbids promoting from prod (nothing after it)", () => {
  assert.equal(canPromote("prod", "dev"), false);
  assert.equal(canPromote("prod", "staging"), false);
});

test("validatePromotion rejects zero or negative replicas", () => {
  const result = validatePromotion(makeConfig({ replicas: 0 }), "dev");
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("replicas")));
});

test("validatePromotion rejects an untagged or `latest` image at every environment", () => {
  for (const image of ["myapp", "myapp:latest"]) {
    const result = validatePromotion(makeConfig({ image }), "dev");
    assert.equal(result.valid, false, image);
    assert.ok(result.errors.some((e) => e.includes("Image must be pinned")), image);
  }
});

test("validatePromotion allows a missing resource request in dev", () => {
  const result = validatePromotion(makeConfig({ cpuRequest: "", memoryRequest: "" }), "dev");
  assert.equal(result.valid, true);
});

test("validatePromotion requires valid resource requests for staging and prod", () => {
  for (const to of ["staging", "prod"] as const) {
    const missing = validatePromotion(makeConfig({ cpuRequest: "", memoryRequest: "", replicas: 2 }), to);
    assert.equal(missing.valid, false, to);

    const malformed = validatePromotion(makeConfig({ cpuRequest: "lots", memoryRequest: "256Mi", replicas: 2 }), to);
    assert.equal(malformed.valid, false, `${to} malformed cpu`);

    const valid = validatePromotion(makeConfig({ cpuRequest: "250m", memoryRequest: "256Mi", replicas: 2 }), to);
    assert.equal(valid.valid, true, to);
  }
});

test("validatePromotion requires at least 2 replicas for prod specifically", () => {
  const oneReplica = validatePromotion(makeConfig({ replicas: 1 }), "prod");
  assert.equal(oneReplica.valid, false);
  assert.ok(oneReplica.errors.some((e) => e.includes("2 replicas")));

  const twoReplicas = validatePromotion(makeConfig({ replicas: 2 }), "prod");
  assert.equal(twoReplicas.valid, true);
});

test("validatePromotion allows a single replica in staging (only prod requires redundancy)", () => {
  const result = validatePromotion(makeConfig({ replicas: 1 }), "staging");
  assert.equal(result.valid, true);
});

test("validatePromotion accepts common Kubernetes quantity formats", () => {
  for (const cpu of ["250m", "1", "0.5"]) {
    for (const memory of ["256Mi", "1Gi", "512Ki"]) {
      const result = validatePromotion(makeConfig({ cpuRequest: cpu, memoryRequest: memory, replicas: 2 }), "prod");
      assert.equal(result.valid, true, `${cpu} / ${memory}`);
    }
  }
});

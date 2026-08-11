/**
 * Pure promotion logic -- no Kubernetes client, no Express, no I/O. This
 * is the layer that actually decides what "promote to prod" is allowed to
 * mean, which is exactly the kind of judgment call 's posting talks
 * about ("the best implementation is not always the most obvious one").
 */
import { Environment, ENVIRONMENT_CHAIN, PromotionValidationResult, ServiceConfig } from "./types.js";

export function namespaceFor(serviceName: string, environment: Environment): string {
  return `${serviceName}-${environment}`;
}

/** A promotion is only ever allowed to move one step forward in the chain -- never sideways, backwards, or skipping a stage. */
export function canPromote(from: Environment, to: Environment): boolean {
  const fromIndex = ENVIRONMENT_CHAIN.indexOf(from);
  const toIndex = ENVIRONMENT_CHAIN.indexOf(to);
  return fromIndex !== -1 && toIndex === fromIndex + 1;
}

const QUANTITY_PATTERN = /^\d+(\.\d+)?(m|Mi|Gi|Ki|G|M|K)?$/;

function isValidQuantity(value: string): boolean {
  return QUANTITY_PATTERN.test(value.trim());
}

/**
 * Guardrails a real platform would enforce before letting a config reach
 * a given environment -- deliberately stricter the further along the
 * chain you go, since a bad config in dev costs you nothing and a bad
 * config in prod is an incident:
 *
 * - every environment requires a real image tag ("latest" or an empty
 *   tag isn't reproducible or reviewable, so it's rejected everywhere).
 * - staging and prod require resource requests to be set at all --
 *   unbounded resource usage is how one bad service takes down a
 *   shared cluster's other tenants.
 * - prod additionally requires at least 2 replicas, since a single-
 *   replica prod service has no redundancy during a node drain or a
 *   rolling update.
 */
export function validatePromotion(config: ServiceConfig, to: Environment): PromotionValidationResult {
  const errors: string[] = [];

  if (config.replicas < 1) {
    errors.push("replicas must be at least 1.");
  }

  const [, tag] = config.image.split(":");
  if (!tag || tag === "latest") {
    errors.push(
      `Image must be pinned to a specific tag (not "latest" or untagged) -- got "${config.image}". ` +
        `An untagged/latest image can't be reliably rolled back.`
    );
  }

  if (to === "staging" || to === "prod") {
    if (!config.cpuRequest.trim() || !isValidQuantity(config.cpuRequest)) {
      errors.push(`cpuRequest must be a valid Kubernetes quantity (e.g. "250m") to deploy to ${to}.`);
    }
    if (!config.memoryRequest.trim() || !isValidQuantity(config.memoryRequest)) {
      errors.push(`memoryRequest must be a valid Kubernetes quantity (e.g. "256Mi") to deploy to ${to}.`);
    }
  }

  if (to === "prod" && config.replicas < 2) {
    errors.push("prod requires at least 2 replicas for redundancy during rollouts and node drains.");
  }

  return { valid: errors.length === 0, errors };
}
